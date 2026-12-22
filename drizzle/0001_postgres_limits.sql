CREATE TABLE IF NOT EXISTS "rate_limit_events" (
	"key" text NOT NULL,
	"reservation" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "rate_limit_events_key_reservation_pk" PRIMARY KEY("key","reservation")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"hits" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "rate_events_expiry" ON "rate_limit_events" USING btree ("expires_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "rate_limits_expiry" ON "rate_limits" USING btree ("expires_at");
--> statement-breakpoint
-- Bound cleanup work to active traffic. Never wake a sleeping database for a sweep.
CREATE OR REPLACE FUNCTION prune_rate_limits() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF random() < 0.0625 THEN
    DELETE FROM rate_limits WHERE key IN (
      SELECT key FROM rate_limits WHERE expires_at <= now()
      ORDER BY expires_at LIMIT 64 FOR UPDATE SKIP LOCKED
    );
    DELETE FROM rate_limit_events WHERE (key, reservation) IN (
      SELECT key, reservation FROM rate_limit_events WHERE expires_at <= now()
      ORDER BY expires_at LIMIT 256 FOR UPDATE SKIP LOCKED
    );
  END IF;
END
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION take_rate_limit(bucket text, maximum integer, seconds integer)
RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  -- Avoid a row lock and WAL for repeated requests after the limit.
  IF EXISTS (SELECT FROM rate_limits WHERE key = bucket AND hits >= maximum AND expires_at > now()) THEN
    RETURN false;
  END IF;
  INSERT INTO rate_limits AS r (key, hits, expires_at)
  VALUES (bucket, 1, now() + make_interval(secs => seconds))
  ON CONFLICT (key) DO UPDATE SET
    hits = CASE WHEN r.expires_at <= now() THEN 1 ELSE r.hits + 1 END,
    expires_at = CASE WHEN r.expires_at <= now() THEN excluded.expires_at ELSE r.expires_at END
  WHERE r.expires_at <= now() OR r.hits < maximum;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM prune_rate_limits();
  RETURN true;
END
$$;
--> statement-breakpoint
-- Lock overlapping buckets in a consistent order, then check in caller order.
-- VOLATILE functions get a fresh READ COMMITTED snapshot after lock waits.
CREATE OR REPLACE FUNCTION reserve_rate_limits(limits jsonb, token uuid)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  lock_id bigint;
  rule record;
  at_time timestamptz;
BEGIN
  FOR lock_id IN SELECT DISTINCT hashtextextended(value->>0, 0)
    FROM jsonb_array_elements(limits) ORDER BY 1
  LOOP
    PERFORM pg_advisory_xact_lock(lock_id);
  END LOOP;
  at_time := clock_timestamp();
  -- A retried statement with the same reservation must never grant a second send.
  IF EXISTS (SELECT FROM rate_limit_events
             WHERE key = limits->0->>0 AND reservation = token) THEN
    RETURN 1;
  END IF;
  FOR rule IN SELECT * FROM jsonb_array_elements(limits) WITH ORDINALITY LOOP
    IF (SELECT count(*) FROM rate_limit_events
        WHERE key = rule.value->>0 AND expires_at > at_time)
        >= (rule.value->>1)::integer THEN
      RETURN rule.ordinality;
    END IF;
  END LOOP;
  INSERT INTO rate_limit_events (key, reservation, expires_at)
    SELECT value->>0, token, at_time + make_interval(secs => (value->>2)::integer)
    FROM jsonb_array_elements(limits);
  PERFORM prune_rate_limits();
  RETURN 0;
END
$$;
