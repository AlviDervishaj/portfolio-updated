import type { QueryClient } from '@tanstack/react-query'
import {
	createRootRouteWithContext,
	type ErrorComponentProps,
	HeadContent,
	Scripts,
	useRouter,
} from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { SITE_DESCRIPTION } from '#/constants/seo'
import { USER } from '#/constants/user'
import { env } from '#/env.ts'
import Footer from '../components/Footer'
import Header from '../components/Header'
import displayFont from '../fonts/space-grotesk-latin-700-normal.woff?url'
import appCss from '../styles.css?url'

const TanStackDevtools = import.meta.env.DEV
	? (await import('@tanstack/react-devtools')).TanStackDevtools
	: () => null

const TanStackRouterDevtoolsPanel = import.meta.env.DEV
	? (await import('@tanstack/react-router-devtools')).TanStackRouterDevtoolsPanel
	: () => null

const TanStackQueryDevtools = import.meta.env.DEV
	? (await import('../integrations/tanstack-query/devtools')).default
	: null

interface MyRouterContext {
	queryClient: QueryClient
}

const THEME_INIT_SCRIPT = `(function(){try{var stored=window.localStorage.getItem('theme');var mode=(stored==='light'||stored==='dark'||stored==='auto')?stored:'dark';var prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;var resolved=mode==='auto'?(prefersDark?'dark':'light'):mode;var root=document.documentElement;root.classList.remove('light','dark');root.classList.add(resolved);if(mode==='auto'){root.removeAttribute('data-theme')}else{root.setAttribute('data-theme',mode)}root.style.colorScheme=resolved;}catch(e){}})();`

function RootErrorComponent({ error }: Readonly<ErrorComponentProps>) {
	return (
		<main className="mx-auto max-w-300 px-6 py-32 text-center">
			<span className="mb-8 block font-mono text-[clamp(4rem,15vw,10rem)] font-bold leading-none text-accent-strong opacity-20">
				500
			</span>
			<p className="mb-4 font-mono text-[0.75rem] uppercase tracking-[0.15em] text-muted-foreground">
				An unexpected error occurred
			</p>
			<p className="mb-8 font-mono text-mono-lg text-muted-foreground opacity-60">
				{error instanceof Error ? error.message : 'An unexpected error occurred.'}
			</p>
			<a href="/" className="ghost-btn">
				<ArrowLeft aria-hidden="true" className="size-4" />
				Back home
			</a>
		</main>
	)
}

function NotFound() {
	return (
		<main className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
			<span className="font-mono text-[clamp(4rem,15vw,10rem)] font-bold leading-none text-accent-strong opacity-20">
				404
			</span>
			<p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">
				Page not found
			</p>
			<a
				href="/"
				className="mt-4 font-mono text-xs uppercase tracking-widest text-foreground underline underline-offset-4 hover:text-accent-strong"
			>
				<ArrowLeft aria-hidden="true" className="size-4" />
				Back home
			</a>
		</main>
	)
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
	head: () => ({
		meta: [
			{ name: 'theme-color', content: '#050C17' },
			{ charSet: 'utf-8' },
			{ name: 'viewport', content: 'width=device-width, initial-scale=1' },
			{ title: `${USER.FULL_NAME} — ${USER.POSITION}` },
			{ name: 'description', content: SITE_DESCRIPTION },
			{ property: 'og:site_name', content: USER.FULL_NAME },
			{ property: 'og:type', content: 'website' },
			{
				property: 'og:image',
				content: `${env.VITE_APP_URL}/api/og?title=${encodeURIComponent(USER.FULL_NAME)}&type=page`,
			},
			{ name: 'twitter:card', content: 'summary_large_image' },
			{
				name: 'twitter:image',
				content: `${env.VITE_APP_URL}/api/og?title=${encodeURIComponent(USER.FULL_NAME)}&type=page`,
			},
		],
		links: [
			{
				rel: 'preload',
				as: 'font',
				type: 'font/woff',
				crossOrigin: 'anonymous',
				href: displayFont,
			},
			{ rel: 'stylesheet', href: appCss },
			{
				rel: 'alternate',
				type: 'application/rss+xml',
				title: `Writing - ${USER.FULL_NAME}`,
				href: '/api/rss',
			},
			// Favicons
			{ rel: 'icon', type: 'image/png', sizes: '32x32', href: '/person/favicon-32x32.png' },
			{ rel: 'icon', type: 'image/png', sizes: '16x16', href: '/person/favicon-16x16.png' },
			{ rel: 'apple-touch-icon', sizes: '180x180', href: '/person/apple-touch-icon.png' },
			{ rel: 'manifest', href: '/person/site.webmanifest' },
		],
		scripts: [
			{
				type: 'application/ld+json',
				children: JSON.stringify({
					'@context': 'https://schema.org',
					'@type': 'Person',
					name: USER.FULL_NAME,
					url: env.VITE_APP_URL,
					email: USER.EMAIL,
					jobTitle: USER.POSITION,
					sameAs: [USER.GITHUB_URL, USER.X_URL],
				}),
			},
		],
	}),
	errorComponent: RootErrorComponent,
	notFoundComponent: NotFound,
	shellComponent: RootDocument,
})

function RootDocument({ children }: Readonly<{ children: React.ReactNode }>) {
	const nonce = useRouter().options.ssr?.nonce
	return (
		<html lang="en" className="dark" suppressHydrationWarning>
			<head>
				<script
					nonce={nonce}
					// biome-ignore lint/security/noDangerouslySetInnerHtml: static inline script to prevent theme flash before hydration
					dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
				/>
				<HeadContent />
				{(import.meta.env.SSR
					? env.TURNSTILE_ENABLED === 'true'
					: !!document.querySelector('meta[name="turnstile-site-key"]')) && (
					<meta name="turnstile-site-key" content={env.VITE_TURNSTILE_SITE_KEY} />
				)}
				{env.VITE_UMAMI_URL && env.VITE_UMAMI_WEBSITE_ID && (
					<script
						nonce={nonce}
						defer
						src={`${env.VITE_UMAMI_URL}/script.js`}
						data-website-id={env.VITE_UMAMI_WEBSITE_ID}
					/>
				)}
			</head>
			<body
				className="font-sans antialiased wrap-anywhere selection:bg-acid selection:text-on-acid"
				suppressHydrationWarning
			>
				<Header />
				{children}
				<Footer />
				{import.meta.env.DEV && (
					<TanStackDevtools
						config={{ position: 'bottom-right' }}
						plugins={[
							{ name: 'Tanstack Router', render: <TanStackRouterDevtoolsPanel /> },
							...(TanStackQueryDevtools ? [TanStackQueryDevtools] : []),
						]}
					/>
				)}
				<Scripts />
			</body>
		</html>
	)
}
