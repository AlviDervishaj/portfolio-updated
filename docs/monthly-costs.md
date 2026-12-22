# Portfolio monthly budget

December 2026 · USD estimates before taxes and domain renewal

| Service | Typical | Busy | Assumptions |
| --- | ---: | ---: | --- |
| [Vercel](https://vercel.com/pricing) | $20 | $20 | One Pro seat within included usage |
| [Neon](https://neon.com/pricing) | $0 | $33.55 | Free at 50 CU-hours and 0.5 GB, or Launch at 300 × $0.106 plus 5 GB × $0.35 |
| [Resend](https://resend.com/pricing) | $0 | $0 | 300 or up to 2,790 sends over 31 days, dedicated quota |
| [Umami](https://umami.is/pricing) | $0 | $20 | 20k events on Hobby or 500k on Pro |
| [Better Auth](https://better-auth.com/pricing) | $0 | $20 | Starter or optional infrastructure Pro |
| [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/) | $0 | $0 | 2 GB standard within free operations |
| Total | $20 | $93.55 | No additional egress, backup or hosting overages |

Best case is $0 if eligible for [personal Hobby hosting](https://vercel.com/legal/terms) and within all free quotas. Eleven typical months plus one busy month average $26.13/month assuming upgrades last one month. Add domain renewal divided by 12. This table models optional upgrades. The latest dashboard checks showed Vercel Hobby, Neon Free, Resend Free and Better Auth Starter.

Free plans may stop serving requests. Paid usage has no finite ceiling in this model. No provider settings were changed.

The shared email budget stops ordinary sends at 80 attempts in a rolling day and allows password recovery through 90. Legitimate requests can be delayed. Other apps sharing the account can consume quota.

## Neon after the PostgreSQL migration

The [Free plan](https://neon.com/pricing) includes 100 CU-hours, 1 GB storage and 5 GB egress per project each month. The previous account snapshot showed 1.94 CU-hours and 0.06 GB across two projects in December to date. That is a partial month before migration.

[Scale to zero](https://neon.com/docs/introduction/scale-to-zero) follows five idle minutes on Free. At 0.25 CU, 100 CU-hours buys 400 awake hours. Twenty isolated, short requests per day, each waking a sleeping database for five minutes, add roughly 12.92 CU-hours in 31 days. Requests overlapping existing activity cost less idle time. Sustained load can raise compute size.

| Scenario for one project | CU-hours | Monthly Neon cost |
| --- | ---: | ---: |
| Best case, all activity fits Free | Up to 100 | $0 |
| Launch at 0.25 CU continuously for 744 hours | 186 | $20.07 |
| Launch stress case at 2 CU continuously for 744 hours | 1,488 | $158.08 |

Launch examples use $0.106 per CU-hour and 1 GB-month at $0.35. They model total database usage after a voluntary upgrade, including the existing application. No paid upgrade was made. Free can suspend compute on quota exhaustion. Additional compute, other projects, storage, history and transfer can raise paid bills beyond the stress example.

## Limiter overhead

One database call per fixed or rolling check. A view check and post update share one statement. Denied fixed requests at capacity skip the counter update. Expired rows stop counting immediately. About one in sixteen accepted checks also prunes up to 64 fixed rows and 256 events using indexed expiry and skipped row locks. Expired rows can remain during idle periods.

A local sample of 10,000 counters and 10,000 events used about 5.5 MiB including indexes. This measures table size, excluding write history and other database activity. Monitor actual compute, storage and egress after rollout.
