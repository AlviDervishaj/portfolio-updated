import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowUpRight, ChevronDown, Eye, Heart, MessageSquare, Rss } from 'lucide-react'
import { useState } from 'react'
import { NewsletterSignup } from '#/components/NewsletterSignup.tsx'
import { TagFilter } from '#/components/TagFilter.tsx'
import { USER } from '#/constants/user'
import { env } from '#/env.ts'
import { i18next } from '#/lib/i18n'
import { getPostsServerFn } from '#/server/posts.ts'
import { getPostsByTagServerFn, getTagsServerFn } from '#/server/tags.ts'
import type { PostSortStrategy, PostsPage } from '#/services/posts.ts'

const BLOG_DESCRIPTION = i18next.t('portfolio.writing')

export const Route = createFileRoute('/blog/')({
	component: BlogPage,
	head: () => ({
		meta: [
			{ title: `Blog — ${USER.FULL_NAME}` },
			{ name: 'description', content: BLOG_DESCRIPTION },
			{ property: 'og:title', content: `Blog — ${USER.FULL_NAME}` },
			{ property: 'og:description', content: BLOG_DESCRIPTION },
			{ property: 'og:url', content: `${env.VITE_APP_URL}/blog` },
			{ property: 'og:image', content: `${env.VITE_APP_URL}/api/og?title=Blog&type=page` },
			{ name: 'twitter:card', content: 'summary_large_image' },
		],
		links: [{ rel: 'canonical', href: `${env.VITE_APP_URL}/blog` }],
	}),
	validateSearch: (search: Record<string, unknown>): { tag?: string; sort?: PostSortStrategy } => ({
		tag: typeof search.tag === 'string' && search.tag.trim() ? search.tag : undefined,
		sort: search.sort === 'likes' || search.sort === 'comments' ? search.sort : undefined,
	}),
	loaderDeps: ({ search }) => search,
	loader: async ({ deps }) => {
		const [posts, tagsResult] = await Promise.all([
			fetchPage(deps.tag, deps.sort),
			getTagsServerFn(),
		])
		return { posts, tags: tagsResult.success ? tagsResult.data : [] }
	},
	pendingComponent: BlogPageSkeleton,
})

const SORT_OPTIONS: { label: string; value: PostSortStrategy }[] = [
	{ label: 'Latest', value: 'date' },
	{ label: 'Most Liked', value: 'likes' },
	{ label: 'Most Discussed', value: 'comments' },
]

function fetchPage(tag: string | undefined, strategy: PostSortStrategy = 'date', cursor?: string) {
	return tag
		? getPostsByTagServerFn({ data: { tagSlug: tag, strategy, cursor } })
		: getPostsServerFn({ data: { strategy, cursor } })
}

function BlogPageSkeleton() {
	return (
		<main className="journal" aria-busy="true" aria-label="Loading articles">
			<div className="skeleton mb-12 h-20 w-1/2 rounded-xl" />
			<div className="skeleton h-72 rounded-2xl" />
		</main>
	)
}

function BlogPage() {
	const { posts, tags } = Route.useLoaderData()
	const { tag, sort } = Route.useSearch()
	const navigate = Route.useNavigate()
	return (
		<main className="journal">
			<header className="journal-head">
				<div>
					<h1>
						Writing<span className="text-acid">.</span>
					</h1>
					<p>{BLOG_DESCRIPTION}</p>
				</div>
				<a href="/api/rss" className="feed-link">
					<Rss size={16} aria-hidden="true" /> RSS feed
				</a>
			</header>
			<div className="journal-tools">
				<div className="min-w-0">
					{tags.length > 0 && (
						<TagFilter
							tags={tags}
							activeTag={tag ?? null}
							onChange={(value) =>
								navigate({ search: { tag: value ?? undefined, sort }, resetScroll: false })
							}
						/>
					)}
				</div>
				<label className="article-sort">
					Sort by
					<select
						value={sort ?? 'date'}
						onChange={(e) =>
							navigate({
								search: {
									tag,
									sort: SORT_OPTIONS.find((opt) => opt.value === e.target.value)?.value,
								},
								resetScroll: false,
							})
						}
					>
						{SORT_OPTIONS.map((opt) => (
							<option key={opt.value} value={opt.value}>
								{opt.label}
							</option>
						))}
					</select>
				</label>
			</div>
			<ArticleList key={JSON.stringify([tag, sort])} first={posts} />
			<section className="journal-news">
				<NewsletterSignup />
			</section>
		</main>
	)
}

function ArticleList({ first }: { first: PostsPage }) {
	const { tag, sort } = Route.useSearch()
	const [extra, setExtra] = useState<PostsPage[]>([])
	const [loading, setLoading] = useState(false)
	const [failed, setFailed] = useState(false)
	const cursor = (extra.at(-1) ?? first).nextCursor
	const items = [first, ...extra].flatMap((page) => page.items)
	async function loadMore() {
		if (loading || !cursor) return
		setLoading(true)
		setFailed(false)
		try {
			const page = await fetchPage(tag, sort, cursor)
			setExtra((prev) => [...prev, page])
		} catch {
			setFailed(true)
		} finally {
			setLoading(false)
		}
	}
	if (!items.length)
		return (
			<section className="py-16 text-center">
				<h2 className="mb-5 font-display text-2xl">
					{tag ? 'No articles on this topic yet.' : 'No articles yet.'}
				</h2>
				{tag && (
					<Link to="/blog" className="ghost-btn">
						All articles
					</Link>
				)}
			</section>
		)
	return (
		<>
			<p aria-live="polite" className="journal-count">
				{cursor ? `Showing ${items.length} of ` : ''}
				{first.totalCount} {first.totalCount === 1 ? 'article' : 'articles'}
			</p>
			<div className="journal-list">
				{items.map((post, index) => (
					<Link
						key={post.id}
						to="/blog/$slug"
						params={{ slug: post.slug }}
						className="journal-story"
					>
						<div className="journal-date">
							{index === 0 && (
								<span>
									{sort === 'likes'
										? 'Most liked'
										: sort === 'comments'
											? 'Most discussed'
											: 'Latest'}
								</span>
							)}
							{post.publishedAt && (
								<time dateTime={new Date(post.publishedAt).toISOString()}>
									{new Date(post.publishedAt).toLocaleDateString('en-US', {
										month: 'short',
										day: 'numeric',
										year: 'numeric',
										timeZone: 'UTC',
									})}
								</time>
							)}
						</div>
						<h2>{post.title}</h2>
						<p>{post.excerpt}</p>
						<div className="journal-foot">
							<span>
								<Heart aria-hidden="true" />
								{post.likeCount}
								<span className="sr-only"> likes</span>
							</span>
							<span>
								<MessageSquare aria-hidden="true" />
								{post.commentCount}
								<span className="sr-only"> comments</span>
							</span>
							<span>
								<Eye aria-hidden="true" />
								{post.viewCount}
								<span className="sr-only"> views</span>
							</span>
							<strong>
								Read<span className="hidden sm:inline"> article</span>{' '}
								<ArrowUpRight aria-hidden="true" />
							</strong>
						</div>
					</Link>
				))}
			</div>
			{cursor && (
				<div className="mt-10 text-center">
					{failed && <p role="alert">Couldn’t load more articles. Please try again.</p>}
					<button
						type="button"
						className="ghost-btn rounded-lg"
						onClick={loadMore}
						disabled={loading}
					>
						{loading ? 'Loading…' : 'Load more'}
						<ChevronDown size={16} aria-hidden="true" />
					</button>
				</div>
			)}
		</>
	)
}
