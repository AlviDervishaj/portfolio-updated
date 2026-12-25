import {
	createFileRoute,
	type ErrorComponentProps,
	Link,
	Outlet,
	redirect,
} from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import SlidingNav from '#/components/SlidingNav'
import { USER } from '#/constants/user'
import { adminHasAccessServerFn } from '#/server/admin.ts'

const ADMIN_NAV: { to: string; label: string }[] = [
	{ to: '/admin/posts', label: 'Posts' },
	{ to: '/admin/tags', label: 'Tags' },
	{ to: '/admin/analytics', label: 'Analytics' },
	{ to: '/admin/comments', label: 'Comments' },
	{ to: '/admin/newsletter', label: 'Newsletter' },
]

export const Route = createFileRoute('/admin')({
	component: AdminLayout,
	errorComponent: AdminErrorComponent,
	head: () => ({
		meta: [{ name: 'robots', content: 'noindex,nofollow' }, { title: `Admin — ${USER.FULL_NAME}` }],
	}),
	loader: async () => {
		const isAuthorized = await adminHasAccessServerFn()
		if (!isAuthorized) throw redirect({ to: '/sign-in' })
		return { isAuthorized }
	},
})

function AdminLayout(): React.ReactElement {
	return (
		<main className="mx-auto max-w-[1400px] px-6 py-24">
			<header className="mb-10 border-b border-line-strong pb-6">
				<p className="mb-2 font-mono text-mono-xs uppercase tracking-mono-lg text-muted-foreground">
					Admin
				</p>
				<h1 className="m-0 font-display text-[clamp(1.5rem,4vw,2.5rem)] font-bold tracking-display-tight">
					{USER.FULL_NAME}
				</h1>
			</header>

			<SlidingNav aria-label="Admin sections" className="mb-10 flex flex-wrap gap-2">
				{ADMIN_NAV.map(({ to, label }) => (
					<Link key={to} to={to} activeOptions={{ includeSearch: false }} className="nav-item">
						{label}
					</Link>
				))}
			</SlidingNav>

			<Outlet />
		</main>
	)
}

function AdminErrorComponent({ error }: ErrorComponentProps): React.ReactElement {
	const message = error instanceof Error ? error.message : 'Something went wrong'

	return (
		<main className="mx-auto max-w-[1400px] px-6 py-24 text-center">
			<p className="mb-4 font-mono text-[0.75rem] uppercase tracking-[0.15em] text-muted-foreground">
				Admin error
			</p>
			<p className="mb-8 font-mono text-mono-lg text-muted-foreground opacity-60">{message}</p>
			<a href="/" className="ghost-btn">
				<ArrowLeft aria-hidden="true" className="size-4" />
				Back home
			</a>
		</main>
	)
}
