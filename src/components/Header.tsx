import { Link, useNavigate } from '@tanstack/react-router'
import {
	Bookmark,
	ChevronDown,
	ChevronRight,
	Diamond,
	LayoutDashboard,
	LogOut,
	Mail,
	Menu,
	Settings,
	ShieldCheck,
	X,
} from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useState } from 'react'
import SlidingNav from '#/components/SlidingNav'

import { AUTH_SIGN_IN_LABEL, AUTH_SIGN_OUT_LABEL } from '#/constants/auth.ts'
import { USER } from '#/constants/user'
import { authClient } from '#/lib/auth-client.ts'
import ThemeToggle from './ThemeToggle'

const NAV_LINKS = [
	{ to: '/' as const, label: 'Home' },
	{ to: '/about' as const, label: 'About' },
	{ to: '/blog' as const, label: 'Blog' },
	{ to: '/now' as const, label: 'Now' },
	{ to: '/projects' as const, label: 'Projects' },
	{ to: '/contact' as const, label: 'Contact' },
]

export default function Header() {
	const navigate = useNavigate()
	const { data: session } = authClient.useSession()
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

	async function handleSignOut() {
		await authClient.signOut()
		setMobileMenuOpen(false)
		navigate({ to: '/' })
	}

	return (
		<header className="sticky top-0 z-50 border-b border-line-strong bg-[color-mix(in_srgb,var(--background)_82%,transparent)] backdrop-blur-md">
			<div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
				<Link
					to="/"
					className="flex shrink-0 items-center gap-2 font-mono text-[0.8rem] tracking-[0.04em]"
				>
					<Diamond aria-hidden="true" className="size-4 text-acid" />
					{USER.SITE_NAME}
				</Link>

				<SlidingNav
					aria-label="Main navigation"
					className="hidden items-center gap-1 lg:gap-3 min-[900px]:flex"
				>
					{NAV_LINKS.map(({ to, label }) => (
						<Link
							key={to}
							to={to}
							className="nav-item"
							activeOptions={{ exact: to === '/', includeSearch: false }}
							onClick={() => setMobileMenuOpen(false)}
						>
							{label}
						</Link>
					))}
				</SlidingNav>

				<div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
					<div className={session?.user ? 'flex' : 'hidden min-[900px]:flex'}>
						{session?.user ? (
							<UserMenu
								key={session.session.id}
								isAdmin={session.isAdmin === true}
								verified={session.user.emailVerified}
								onOpen={() => setMobileMenuOpen(false)}
								name={session.user.name}
								onSignOut={handleSignOut}
							/>
						) : (
							<Link
								to="/sign-in"
								className="nav-item"
								activeOptions={{ includeSearch: false }}
								onClick={() => setMobileMenuOpen(false)}
							>
								{AUTH_SIGN_IN_LABEL}
							</Link>
						)}
					</div>
					<ThemeToggle />
					<button
						type="button"
						onClick={() => setMobileMenuOpen((prev) => !prev)}
						aria-expanded={mobileMenuOpen}
						aria-label="Toggle navigation menu"
						className="min-[900px]:hidden inline-flex items-center justify-center rounded-md border border-line-strong p-2 text-foreground"
					>
						{mobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
					</button>
				</div>
			</div>

			{mobileMenuOpen && (
				<div className="border-t border-line-strong bg-[color-mix(in_srgb,var(--background)_92%,transparent)] px-6 py-4 min-[900px]:hidden">
					<nav className="flex flex-col gap-1">
						{NAV_LINKS.map(({ to, label }) => (
							<Link
								key={to}
								to={to}
								className="nav-item w-full"
								activeOptions={{ exact: to === '/', includeSearch: false }}
								onClick={() => setMobileMenuOpen(false)}
							>
								{label}
							</Link>
						))}
						{!session?.user && (
							<Link
								to="/sign-in"
								className="nav-item w-full"
								activeOptions={{ includeSearch: false }}
								onClick={() => setMobileMenuOpen(false)}
							>
								{AUTH_SIGN_IN_LABEL}
							</Link>
						)}
					</nav>
				</div>
			)}
		</header>
	)
}

type UserMenuProps = {
	isAdmin: boolean
	verified: boolean
	name: string
	onOpen: () => void
	onSignOut: () => void
}

function UserMenu({ name, verified, isAdmin, onOpen, onSignOut }: UserMenuProps) {
	const parts = name.trim().split(/\s+/)
	const initials =
		parts
			.slice(0, 2)
			.map((part) => Array.from(part)[0])
			.join('')
			.toUpperCase() || '?'
	const links = [
		...(isAdmin ? [{ to: '/admin', label: 'Admin dashboard', icon: LayoutDashboard }] : []),
		...(!verified
			? [{ to: '/settings/profile', label: 'Verify email', icon: Mail, hash: 'verify-email' }]
			: []),
		{ to: '/settings/saved', label: 'Saved articles', icon: Bookmark },
		{ to: '/settings/profile', label: 'Account settings', icon: Settings },
	]
	return (
		<DropdownMenu.Root
			modal={false}
			onOpenChange={(open) => {
				if (open) onOpen()
			}}
		>
			<DropdownMenu.Trigger className="account-trigger" aria-label={name}>
				<span aria-hidden="true" className="account-avatar">
					{initials}
				</span>
				<span className="hidden max-w-24 truncate min-[900px]:inline">{parts[0]}</span>
				<ChevronDown aria-hidden="true" size={16} className="hidden min-[900px]:block" />
			</DropdownMenu.Trigger>
			<DropdownMenu.Portal>
				<DropdownMenu.Content
					align="end"
					sideOffset={12}
					collisionPadding={12}
					className="account-menu"
					aria-label="Profile"
				>
					<DropdownMenu.Label className="account-identity">
						<span aria-hidden="true" className="account-avatar">
							{initials}
						</span>
						<div className="min-w-0">
							<strong className="block truncate">{name}</strong>
							<span>
								{verified ? <ShieldCheck size={16} /> : <Mail size={16} />}
								{isAdmin ? 'Verified admin' : verified ? 'Email verified' : 'Email not verified'}
							</span>
						</div>
					</DropdownMenu.Label>
					{links.map(({ to, label, icon: Icon, ...rest }) => (
						<DropdownMenu.Item key={label} asChild>
							<Link
								to={to}
								hash={'hash' in rest ? rest.hash : undefined}
								className="account-action"
							>
								<Icon aria-hidden="true" />
								{label}
								<ChevronRight aria-hidden="true" />
							</Link>
						</DropdownMenu.Item>
					))}
					<DropdownMenu.Separator className="account-rule" />
					<DropdownMenu.Item className="account-action signout" onSelect={onSignOut}>
						<LogOut aria-hidden="true" />
						{AUTH_SIGN_OUT_LABEL}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Portal>
		</DropdownMenu.Root>
	)
}
