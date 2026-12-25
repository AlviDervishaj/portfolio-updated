import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, ArrowUpRight, ChevronDown, Diamond, Github, Twitter } from 'lucide-react'
import { NewsletterSignup } from '#/components/NewsletterSignup.tsx'
import { PROJECTS } from '#/constants/projects'
import { SITE_DESCRIPTION } from '#/constants/seo'
import { USER } from '#/constants/user'
import { env } from '#/env.ts'
import { i18next } from '#/lib/i18n'

export const Route = createFileRoute('/')({
	component: HomePage,
	validateSearch: (input: Record<string, unknown>): { newsletter?: keyof typeof notices } => {
		const v = input.newsletter
		return typeof v === 'string' && Object.hasOwn(notices, v)
			? { newsletter: v as keyof typeof notices }
			: {}
	},
	head: () => ({
		meta: [
			{ title: `${USER.FULL_NAME} — ${USER.POSITION}` },
			{ name: 'description', content: SITE_DESCRIPTION },
			{ property: 'og:title', content: `${USER.FULL_NAME} — ${USER.POSITION}` },
			{ property: 'og:description', content: SITE_DESCRIPTION },
			{ property: 'og:url', content: env.VITE_APP_URL },
			{ property: 'og:image', content: `${env.VITE_APP_URL}/api/og?title=Portfolio&type=page` },
			{ name: 'twitter:card', content: 'summary_large_image' },
		],
		links: [{ rel: 'canonical', href: env.VITE_APP_URL }],
	}),
})

const FEATURED_PROJECTS = PROJECTS.filter((project) => project.featured)

const TICKER_ITEMS = [
	'TypeScript',
	'React',
	'TanStack Start',
	'PostgreSQL',
	'Drizzle ORM',
	'Tailwind CSS',
	'BetterAuth',
	'Node.js',
	'Bun',
	'Cloudflare R2',
	'Resend',
	'Neon',
	'Zod',
	'Biome',
]
const TICKER_TRACK_ITEMS = [
	...TICKER_ITEMS.map((item) => ({ id: `ticker-a-${item}`, item })),
	...TICKER_ITEMS.map((item) => ({ id: `ticker-b-${item}`, item })),
]

function HeroSection() {
	return (
		<section className="relative mx-auto flex min-h-[calc(100svh-65px)] max-w-[1200px] flex-col justify-between overflow-hidden px-6 pb-12 pt-16">
			<svg
				aria-hidden="true"
				className="ice-field"
				viewBox="0 0 800 600"
				fill="none"
				stroke="currentColor"
				strokeWidth="0.8"
			>
				{Array.from({ length: 32 }, (_, i) => {
					const y = i * 14
					return (
						<path
							key={y}
							d={`M0 ${140 + y} L210 ${230 + y * 0.8} L410 ${80 + y} L502 ${132 + y * 0.72} L675 ${-40 + y * 0.92} L810 ${62 + y}`}
						/>
					)
				})}
			</svg>
			<div className="animate-fade-in flex items-center gap-2 font-mono text-mono-md uppercase tracking-mono-lg text-muted-foreground">
				<span
					aria-hidden="true"
					className="animate-blink inline-block size-1.5 rounded-full bg-acid shadow-[0_0_8px_var(--acid)]"
				/>
				{i18next.t('portfolio.availability')}
			</div>

			<div className="mt-12 flex flex-col gap-6">
				<h1 className="animate-fade-up m-0 font-display hero-name font-bold leading-[0.9] tracking-display-tighter">
					{USER.FIRST_NAME.toUpperCase()}
					<br />
					<span className="text-stroke animate-fade-up delay-100">
						{USER.LAST_NAME.toUpperCase()}
					</span>
				</h1>

				<div className="animate-fade-up delay-200 flex flex-wrap items-center gap-6">
					<p className="m-0 font-mono text-[clamp(0.75rem,1.5vw,0.9rem)] uppercase tracking-[0.06em] text-muted-foreground">
						{i18next.t('portfolio.tagline')}
					</p>
					<span aria-hidden="true" className="block h-px flex-1 min-w-[60px] bg-line-strong" />
					<span className="font-mono text-mono-md uppercase tracking-mono text-muted-foreground">
						{i18next.t('portfolio.start')}
					</span>
				</div>
			</div>

			<div className="animate-fade-up delay-300 mt-16 flex flex-wrap gap-4 max-sm:flex-col max-sm:[&>a]:justify-center">
				<Link to="/contact" className="acid-btn">
					{i18next.t('portfolio.cta')}
					<ArrowRight aria-hidden="true" className="size-4" />
				</Link>
				<a href="#work" className="ghost-btn">
					View work
					<ChevronDown aria-hidden="true" className="size-4" />
				</a>
			</div>

			<div className="animate-fade-up delay-500 absolute bottom-12 right-6 hidden items-center gap-3 font-mono text-mono-xs uppercase tracking-mono-lg text-muted-foreground [writing-mode:vertical-rl] sm:flex">
				<span aria-hidden="true" className="block h-[60px] w-px bg-line-strong" />
				Scroll
			</div>
		</section>
	)
}

function TickerSection() {
	return (
		<div className="overflow-hidden border-y border-line-strong bg-acid py-4">
			<div className="ticker-wrap">
				<div className="ticker-track animate-marquee gap-0">
					{TICKER_TRACK_ITEMS.map(({ id, item }) => (
						<span
							key={id}
							className="inline-flex items-center gap-8 whitespace-nowrap px-8 font-mono text-mono-lg font-medium uppercase tracking-mono-md text-on-acid"
						>
							{item}
							<Diamond aria-hidden="true" className="size-2.5 opacity-40" />
						</span>
					))}
				</div>
			</div>
		</div>
	)
}

function WorkSection() {
	return (
		<section id="work" className="mx-auto max-w-[1200px] px-6 py-32">
			<div className="flex flex-col gap-3 border-b border-line-strong pb-8 sm:flex-row sm:items-end sm:justify-between">
				<h2 className="m-0 font-display text-[clamp(2rem,5vw,3.5rem)] font-bold tracking-display-tight">
					Selected Work
				</h2>
				<span className="font-mono text-mono-md uppercase tracking-mono-md text-muted-foreground">
					{FEATURED_PROJECTS.length} projects
				</span>
			</div>

			<div>
				{FEATURED_PROJECTS.map((project, index) => (
					<a
						key={project.id}
						href={`/projects#${project.id}`}
						className="project-row block py-10 no-underline"
					>
						<div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-[3rem_1fr_4rem]">
							<span className="pl-3 pt-2 font-mono text-[0.72rem] tracking-mono text-muted-foreground">
								{String(index + 1).padStart(2, '0')}
							</span>

							<div className="flex min-w-0 flex-col gap-3">
								<h3 className="m-0 font-display text-[clamp(1.5rem,3.5vw,2.5rem)] font-bold leading-none tracking-display-tight">
									{project.name}
								</h3>

								<p className="m-0 max-w-[60ch] text-sm text-muted-foreground">
									{i18next.t(project.description)}
								</p>

								<div className="flex flex-wrap gap-2">
									{project.stack.map((tag) => (
										<span
											key={tag}
											className="border border-line-strong px-2.5 py-1 font-mono text-mono-xs uppercase tracking-mono-md text-muted-foreground"
										>
											{tag}
										</span>
									))}
								</div>
							</div>

							<ArrowUpRight
								aria-hidden="true"
								className="project-arrow hidden size-6 pr-6 pt-1 text-acid sm:block"
							/>
						</div>
					</a>
				))}
			</div>
		</section>
	)
}

function AboutTeaser() {
	return (
		<section className="mx-auto max-w-[1200px] border-t border-line-strong px-6 py-32">
			<div className="flex flex-col gap-10 sm:flex-row sm:items-end sm:justify-between">
				<p className="m-0 max-w-[22ch] font-display text-[clamp(1.75rem,4vw,3rem)] font-bold leading-[1.15] tracking-display-tight">
					{i18next.t('portfolio.offer')}
				</p>

				<Link to="/about" className="ghost-btn w-full shrink-0 justify-center sm:w-auto">
					More about me
					<ArrowRight aria-hidden="true" className="size-4" />
				</Link>
			</div>
		</section>
	)
}

function ContactSection() {
	return (
		<section className="relative overflow-hidden border-t border-line-strong">
			<span
				aria-hidden="true"
				className="absolute right-6 top-0 block h-24 w-px bg-acid opacity-55"
			/>

			<div className="mx-auto max-w-[1200px] px-6 py-36">
				<div className="mb-10 inline-flex items-center gap-3 font-mono text-mono-lg uppercase tracking-[0.22em] text-muted-foreground">
					<span aria-hidden="true" className="inline-block size-[0.55rem] rotate-45 bg-acid" />
					Let's talk
					<span aria-hidden="true" className="inline-block h-px w-10 bg-line-strong" />
				</div>

				<h2 className="mb-8 mt-0 font-display text-[clamp(3rem,10vw,9rem)] font-bold leading-[0.88] tracking-display-tighter text-foreground">
					HAVE AN
					<br />
					<span className="text-stroke-heavy">IDEA?</span>
				</h2>

				<p className="mb-14 mt-0 max-w-[38ch] font-sans text-[clamp(1rem,1.6vw,1.15rem)] leading-[1.55] text-muted-foreground">
					{i18next.t('portfolio.offer')}
				</p>

				<div className="mb-16 flex flex-wrap items-center gap-3">
					<Link to="/contact" className="acid-btn w-full justify-center text-[0.75rem] sm:w-auto">
						{i18next.t('portfolio.cta')}
						<ArrowUpRight aria-hidden="true" className="size-4" />
					</Link>

					<a
						href={USER.GITHUB_URL}
						target="_blank"
						rel="noreferrer"
						aria-label="GitHub"
						className="ghost-btn justify-center px-[1.1rem] py-3.5"
					>
						<Github aria-hidden="true" className="size-4" />
					</a>

					<a
						href={USER.X_URL}
						target="_blank"
						rel="noreferrer"
						aria-label="X (Twitter)"
						className="ghost-btn justify-center px-[1.1rem] py-3.5"
					>
						<Twitter aria-hidden="true" className="size-4" />
					</a>
				</div>

				<div className="flex flex-wrap items-center gap-6 border-t border-line-strong pt-8 font-mono text-mono-md uppercase tracking-mono-md text-muted-foreground">
					<span className="inline-flex items-center gap-2">
						<span aria-hidden="true" className="relative inline-block size-2 rounded-full bg-acid">
							<span
								aria-hidden="true"
								className="animate-blink-slow absolute inset-0 rounded-full bg-acid opacity-55"
							/>
						</span>
						{i18next.t('portfolio.availability')}
					</span>
					<span aria-hidden="true">·</span>
					<span>{USER.LOCATION}</span>
					<span aria-hidden="true">·</span>
					<span>{i18next.t('portfolio.reply')}</span>
				</div>
			</div>
		</section>
	)
}

function NewsletterSection() {
	return (
		<section className="border-t border-line-strong">
			<div className="mx-auto max-w-[1200px] px-6 py-24">
				<div className="max-w-[480px]">
					<p className="mb-2 font-mono text-mono-xs uppercase tracking-mono-lg text-muted-foreground">
						Stay updated
					</p>
					<p className="mb-6 font-display text-[clamp(1.5rem,4vw,2.5rem)] font-bold tracking-display-tight">
						{i18next.t('portfolio.newsletter')}
					</p>
					<NewsletterSignup compact />
				</div>
			</div>
		</section>
	)
}

const notices = {
	confirmed: ['You’re on the list.', 'Look out for the next note from Alvi.'],
	unsubscribed: [
		'You’re unsubscribed.',
		'You won’t receive future newsletters. Changed your mind? Sign up again below.',
	],
	invalid: [
		'This link is no longer valid.',
		'Use the link in your most recent newsletter email or request a new confirmation below.',
	],
	unavailable: [
		'We couldn’t check your link.',
		'Try opening the link in your email again in a few minutes.',
	],
}
function HomePage() {
	const status = Route.useSearch().newsletter
	if (status) {
		const [heading, copy] = notices[status]
		return (
			<main aria-labelledby="newsletter-result" className="mx-auto max-w-2xl px-5 py-24">
				<div className="border border-line-strong bg-acid-dim p-6 sm:p-12">
					<p className="font-mono text-xs uppercase tracking-widest text-acid">
						Newsletter / shunger.dev
					</p>
					<h1 id="newsletter-result" className="my-6 font-display text-4xl font-bold">
						{heading}
					</h1>
					<p aria-live="polite" className="mb-8 leading-relaxed text-muted-foreground">
						{copy}
					</p>
					{(status === 'unsubscribed' || status === 'invalid') && <NewsletterSignup compact />}
					<div className="mt-8 flex flex-wrap gap-6">
						<Link to="/" search={{}} className="text-acid">
							Back home
						</Link>
						<Link to="/blog">Read the blog →</Link>
					</div>
				</div>
			</main>
		)
	}
	return (
		<>
			<HeroSection />
			<TickerSection />
			<WorkSection />
			<AboutTeaser />
			<NewsletterSection />
			<ContactSection />
		</>
	)
}
