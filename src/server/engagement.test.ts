// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createCommentServerFn } from './comments'
import { removeReactionServerFn, upsertReactionServerFn } from './reactions'

const { session, write, limit } = vi.hoisted(() => ({
	session: vi.fn(),
	write: vi.fn(),
	limit: vi.fn(),
}))
vi.mock('#/lib/auth.ts', () => ({ auth: { api: { getSession: session } } }))
vi.mock('#/lib/rateLimit.ts', () => ({ buildRateLimitKey: () => 'test', checkRateLimit: limit }))
vi.mock('#/services/comments.ts', () => ({ createComment: write }))
vi.mock('#/services/reactions.ts', () => ({ setReaction: write, getReactionState: vi.fn() }))
vi.mock('@tanstack/react-start/server', () => ({ getRequestHeader: () => '' }))
vi.mock('@tanstack/react-start', () => ({
	createServerFn: () => ({ validator: () => ({ handler: (run: unknown) => run }) }),
}))

it.each([
	null,
	{ user: { id: 'reader', emailVerified: false } },
])('blocks guest and unverified writes before rate limiting or database work: %j', async (viewer) => {
	vi.clearAllMocks()
	session.mockResolvedValue(viewer)
	const postId = crypto.randomUUID()
	const comment = { postId, id: crypto.randomUUID(), content: 'Test' }
	const results = await Promise.all([
		createCommentServerFn({ data: comment }),
		createCommentServerFn({ data: { ...comment, parentId: crypto.randomUUID() } }),
		upsertReactionServerFn({ data: { postId, type: 'like' } }),
		upsertReactionServerFn({ data: { postId, type: 'dislike' } }),
		removeReactionServerFn({ data: { postId } }),
	])
	expect(results.every((result) => !result.success)).toBe(true)
	expect(write).not.toHaveBeenCalled()
	expect(limit).not.toHaveBeenCalled()
})
