import { createFileRoute, type ErrorComponentProps, Link, notFound } from '@tanstack/react-router'
import { ArrowLeft, Clock, Eye, Heart, MessageSquare } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { BookmarkButton } from '#/components/BookmarkButton.tsx'
import CommentsSection from '#/components/CommentsSection.tsx'
import { ComponentErrorBoundary } from '#/components/ComponentErrorBoundary.tsx'
import { EmailVerification } from '#/components/EmailVerification'
import { PostViewTracker } from '#/components/PostViewTracker.tsx'
import ReactionBar from '#/components/ReactionBar.tsx'
import ScrollProgress from '#/components/ScrollProgress.tsx'
import { ShareBar } from '#/components/ShareBar.tsx'
import { TagBadge } from '#/components/TagBadge.tsx'
import { SITE_NAME } from '#/constants/seo'
import { USER } from '#/constants/user'
import type { Tag } from '#/db/schema.ts'
import { env } from '#/env.ts'
import { authClient } from '#/lib/auth-client.ts'
import type { TocEntry } from '#/lib/mdx.ts'
import { getPostBySlugServerFn } from '#/server/posts.ts'
import { getIsPostSavedServerFn } from '#/server/savedPosts.ts'
import { getTagsForPostServerFn } from '#/server/tags.ts'

type PostPageData = {
	post: {
		id: string
		slug: string
		title: string
		excerpt: string
		content: string
		coverImageKey: string | null
		status: string
		likeCount: number
		dislikeCount: number
		commentCount: number
		viewCount: number
		publishedAt: Date | string | null
		createdAt: Date | string
		updatedAt: Date | string
	}
	html: string
	readingTimeMinutes: number
	toc: TocEntry[]
	coverImageUrl: string | null
}

function toIsoString(value: Date | string | null | undefined): string {
	if (!value) return ''
	if (value instanceof Date) return value.toISOString()
	return value
}

export const Route = createFileRoute('/blog/$slug')({
	component: PostPage,
	errorComponent: PostPageError,
	head: ({ loaderData }) => {
		if (!loaderData) return { meta: [{ title: 'Post Not Found' }] }
		const { post } = loaderData as PostPageData & { tags: Tag[]; isSaved: boolean }
		const ogImageUrl = `${env.VITE_APP_URL}/api/og?title=${encodeURIComponent(post.title)}&type=article`
		const postUrl = `${env.VITE_APP_URL}/blog/${post.slug}`
		const publishedAt = toIsoString(post.publishedAt)
		const updatedAt = toIsoString(post.updatedAt)
		return {
			meta: [
				{ title: `${post.title} — ${USER.FULL_NAME}` },
				{ name: 'description', content: post.excerpt },
				{ property: 'og:title', content: post.title },
				{ property: 'og:description', content: post.excerpt },
				{ property: 'og:type', content: 'article' },
				{ property: 'og:url', content: postUrl },
				{ property: 'og:site_name', content: SITE_NAME },
				{ property: 'og:image', content: ogImageUrl },
				{ property: 'article:published_time', content: publishedAt },
				{ property: 'article:modified_time', content: updatedAt },
				{ property: 'article:author', content: USER.FULL_NAME },
				{ name: 'twitter:card', content: 'summary_large_image' },
				{ name: 'twitter:image', content: ogImageUrl },
			],
			links: [{ rel: 'canonical', href: postUrl }],
			scripts: [
				{
					type: 'application/ld+json',
					children: JSON.stringify({
						'@context': 'https://schema.org',
						'@type': 'BlogPosting',
						headline: post.title,
						description: post.excerpt,
						author: {
							'@type': 'Person',
							name: USER.FULL_NAME,
							url: env.VITE_APP_URL,
						},
						datePublished: publishedAt,
						dateModified: updatedAt,
						url: postUrl,
						image: ogImageUrl,
					}),
				},
			],
		}
	},
	loader: async ({ params }) => {
		const result = await getPostBySlugServerFn({ data: { slug: params.slug } })
		if (!result) throw notFound()
		const [tagsResult, savedResult] = await Promise.all([
			getTagsForPostServerFn({ data: { postId: result.post.id } }),
			getIsPostSavedServerFn({ data: { postId: result.post.id } }),
		])
		const tags = tagsResult.success ? tagsResult.data : []
		const isSaved = savedResult.success ? savedResult.data : false
		return { ...result, tags, isSaved }
	},
	notFoundComponent: PostNotFound,
	pendingComponent: PostPageSkeleton,
})

function PostPageError({ error }: Readonly<ErrorComponentProps>) {
	return (
		<main className="mx-auto max-w-300 px-6 py-32 text-center">
			<span className="mb-8 block font-mono text-[clamp(4rem,15vw,10rem)] font-bold leading-none text-acid opacity-20">
				err
			</span>
			<p className="mb-3 font-mono text-[0.75rem] uppercase tracking-[0.15em] text-muted-foreground">
				Something went wrong loading this post
			</p>
			{error instanceof Error && error.message && (
				<p className="mb-10 font-mono text-mono-sm tracking-mono-sm text-muted-foreground opacity-60">
					{error.message}
				</p>
			)}
			<Link to="/blog" className="ghost-btn">
				<ArrowLeft aria-hidden="true" className="size-4" />
				Back to writing
			</Link>
		</main>
	)
}

function PostNotFound() {
	return (
		<main className="mx-auto max-w-300 px-6 py-32 text-center">
			<span className="mb-8 block font-mono text-[clamp(4rem,15vw,10rem)] font-bold leading-none text-acid opacity-20">
				404
			</span>
			<p className="mb-8 font-mono text-[0.75rem] uppercase tracking-[0.15em] text-muted-foreground">
				Post not found
			</p>
			<Link to="/blog" className="ghost-btn">
				<ArrowLeft aria-hidden="true" className="size-4" />
				Back to writing
			</Link>
		</main>
	)
}

function PostPageSkeleton() {
	return (
		<main className="mx-auto max-w-300 px-6 py-24">
			<div className="mx-auto max-w-[72ch]">
				<div className="skeleton mb-8 h-4 w-1/5 rounded-sm" />
				<div className="skeleton mb-6 h-16 w-[90%] rounded-sm" />
				<div className="skeleton mb-16 h-4 w-2/5 rounded-sm" />
				{[1, 2, 3, 4, 5].map((i) => (
					<div
						key={i}
						className="skeleton mb-3 h-4 rounded-sm"
						style={{ width: `${60 + (i % 3) * 15}%` }}
					/>
				))}
			</div>
		</main>
	)
}

function TableOfContents({ entries }: Readonly<{ entries: TocEntry[] }>) {
	const [activeId, setActiveId] = useState<string>('')
	const headingElementsRef = useRef<HTMLElement[]>([])

	useEffect(() => {
		headingElementsRef.current = entries
			.map((entry) => document.getElementById(entry.id))
			.filter((el): el is HTMLElement => el !== null)

		const visibleIds = new Set<string>()

		const observer = new IntersectionObserver(
			(observations) => {
				for (const obs of observations) {
					if (obs.isIntersecting) {
						visibleIds.add(obs.target.id)
					} else {
						visibleIds.delete(obs.target.id)
					}
				}

				const firstVisible = headingElementsRef.current.find((el) => visibleIds.has(el.id))
				if (firstVisible) setActiveId(firstVisible.id)
			},
			{ rootMargin: '-64px 0px -60% 0px', threshold: 0 },
		)

		for (const el of headingElementsRef.current) {
			observer.observe(el)
		}

		return () => observer.disconnect()
	}, [entries])

	if (entries.length === 0) return null

	return (
		<nav aria-label="Table of contents" className="reader-toc">
			<p className="mb-4 font-mono text-mono-xs uppercase tracking-mono-lg text-muted-foreground">
				Contents
			</p>
			<ul className="m-0 flex list-none flex-col gap-2 p-0">
				{entries.map((entry) => {
					const isActive = activeId === entry.id
					return (
						<li
							key={entry.id}
							style={
								entry.depth > 2 ? { paddingLeft: `${(entry.depth - 2) * 0.75}rem` } : undefined
							}
						>
							<a
								href={`#${entry.id}`}
								aria-current={isActive ? 'location' : undefined}
								className={`block rounded-md px-3 py-2 text-sm leading-relaxed no-underline transition-colors duration-150 ${
									isActive
										? 'bg-acid-dim font-medium text-acid'
										: 'font-normal text-muted-foreground hover:text-foreground'
								}`}
							>
								{entry.text}
							</a>
						</li>
					)
				})}
			</ul>
		</nav>
	)
}

function PostPage() {
	const loaderData = Route.useLoaderData() as
		| (PostPageData & { tags: Tag[]; isSaved: boolean })
		| undefined
	const { data: session } = authClient.useSession()
	if (!loaderData) return null
	const { post, html, readingTimeMinutes, toc, coverImageUrl, tags, isSaved } = loaderData

	const publishedDate = post.publishedAt
		? new Date(post.publishedAt).toLocaleDateString('en-US', {
				year: 'numeric',
				month: 'long',
				day: 'numeric',
				timeZone: 'UTC',
			})
		: null

	return (
		<>
			<PostViewTracker postId={post.id} />
			<ScrollProgress />
			<main className="reader">
				<article>
					<header className="reader-heading">
						<div className="reader-actions">
							<Link
								to="/blog"
								className="inline-flex items-center gap-2 font-mono text-mono-sm uppercase tracking-[0.15em] text-muted-foreground no-underline transition-colors duration-150 hover:text-acid"
							>
								<ArrowLeft aria-hidden="true" className="size-4" />
								All articles
							</Link>
							<BookmarkButton
								key={post.id}
								slug={post.slug}
								postId={post.id}
								initialIsSaved={isSaved}
								isAuthenticated={!!session?.user}
							/>
						</div>

						<div className="reader-intro">
							{tags.length > 0 && (
								<div className="mb-6 flex flex-wrap gap-2">
									{tags.map((tag) => (
										<TagBadge key={tag.id} tag={tag} asLink />
									))}
								</div>
							)}
							<h1>{post.title}</h1>
							<p>{post.excerpt}</p>
							<div className="reader-meta">
								<strong>{USER.FULL_NAME}</strong>
								{publishedDate && <span>{publishedDate}</span>}
								<span>
									<Clock />
									{readingTimeMinutes} min read
								</span>
								<span>
									<Heart />
									{post.likeCount}
									<span className="sr-only"> likes</span>
								</span>
								<span>
									<Eye />
									{post.viewCount}
									<span className="sr-only"> views</span>
								</span>
								<a href="#comments">
									<MessageSquare />
									Discussion
								</a>
							</div>
						</div>
						{coverImageUrl && (
							<figure className="m-0 mt-12">
								<img
									src={coverImageUrl}
									alt={post.title}
									className="block aspect-video w-full rounded-2xl border border-line-strong object-cover"
								/>
							</figure>
						)}
					</header>
					<div className={toc.length ? 'reader-grid' : 'reader-grid single'}>
						{toc.length > 0 && (
							<aside>
								<details className="lg:hidden">
									<summary className="cursor-pointer rounded-lg border border-line-strong px-4 py-3 text-acid">
										On this page
									</summary>
									<nav aria-label="Article sections" className="grid gap-3 p-4">
										{toc.map((entry) => (
											<a href={`#${entry.id}`} key={entry.id}>
												{entry.text}
											</a>
										))}
									</nav>
								</details>
								<div className="hidden lg:block">
									<TableOfContents entries={toc} />
								</div>
							</aside>
						)}
						<div className="min-w-0">
							<div
								className="prose"
								// biome-ignore lint/security/noDangerouslySetInnerHtml: trusted HTML generated on the server from MDX pipeline
								dangerouslySetInnerHTML={{ __html: html }}
							/>

							<div id="reactions" className="reader-feedback">
								<ComponentErrorBoundary fallback={null}>
									{session?.user.emailVerified ? (
										<ReactionBar
											viewerId={session.user.id}
											postId={post.id}
											initialLikeCount={post.likeCount}
											initialDislikeCount={post.dislikeCount}
										/>
									) : session?.user ? (
										<EmailVerification
											callbackURL={`/blog/${encodeURIComponent(post.slug)}#comments`}
										/>
									) : (
										<a
											className="inline-flex items-center gap-2 text-acid"
											href={`/sign-in?discussion=${encodeURIComponent(post.slug)}`}
										>
											<Heart size={18} /> Sign in to react
										</a>
									)}
								</ComponentErrorBoundary>
							</div>

							<div className="reader-share">
								<ShareBar url={`${env.VITE_APP_URL}/blog/${post.slug}`} title={post.title} />
							</div>

							<div id="comments" className="mt-10 border-t border-line-strong pt-10">
								<ComponentErrorBoundary
									fallback={
										<p className="font-mono text-mono-sm text-muted-foreground">
											Comments are temporarily unavailable.
										</p>
									}
								>
									<CommentsSection
										key={post.id}
										slug={post.slug}
										postId={post.id}
										verified={session?.user.emailVerified === true}
										currentUserId={session?.user?.id}
										currentUserName={session?.user?.name}
									/>
								</ComponentErrorBoundary>
							</div>
						</div>
					</div>
				</article>
			</main>
		</>
	)
}
