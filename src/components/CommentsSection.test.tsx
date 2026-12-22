import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import CommentsSection from './CommentsSection'

const { mutate } = vi.hoisted(() => ({ mutate: vi.fn() }))
vi.mock('@tanstack/react-query', () => ({
	useQuery: vi.fn().mockReturnValue({ data: { items: [], nextCursor: null } }),
	useMutation: () => ({ mutate, mutateAsync: mutate, isPending: false }),
}))
vi.mock('#/server/comments.ts', () => ({
	createCommentServerFn: vi.fn(),
	deleteCommentServerFn: vi.fn(),
	getCommentsServerFn: vi.fn(),
}))

afterEach(() => {
	cleanup()
	window.history.replaceState(null, '', '/')
	vi.clearAllMocks()
})

it('invites guests and focuses the editor after sign-in, preserving retries', async () => {
	const { rerender } = render(<CommentsSection verified={false} slug="why-go" postId="post" />)
	expect(screen.getByRole('link', { name: 'Sign in to comment' }).getAttribute('href')).toBe(
		'/sign-in?discussion=why-go',
	)
	expect(screen.queryByRole('textbox')).toBeNull()
	expect(screen.getByText('Start the conversation')).toBeTruthy()
	expect(screen.queryByText(/No comments yet/)).toBeNull()
	window.history.replaceState(null, '', '/blog/why-go#comments')
	rerender(<CommentsSection verified slug="why-go" postId="post" currentUserId="user" />)
	expect(screen.queryByText('Sign in to comment')).toBeNull()
	expect(screen.queryByText(/Respectful disagreement|moderated as needed/)).toBeNull()
	const input = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Comment' })
	expect(document.activeElement).toBe(input)
	expect(input.disabled).toBe(false)
	fireEvent.change(input, { target: { value: 'Hello' } })
	expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Post' }).disabled).toBe(false)
	mutate.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({})
	fireEvent.click(screen.getByRole('button', { name: 'Post' }))
	await screen.findByRole('alert')
	expect(input.value).toBe('Hello')
	fireEvent.click(screen.getByRole('button', { name: 'Post' }))
	await screen.findByDisplayValue('')
	expect(mutate.mock.calls[0]).toEqual(mutate.mock.calls[1])
	expect(mutate).toHaveBeenCalledWith({ id: expect.any(String), content: 'Hello' })
})

it('does not steal focus from an article opened normally', () => {
	render(<CommentsSection verified slug="why-go" postId="post" currentUserId="user" />)
	expect(document.activeElement).not.toBe(screen.getByRole('textbox'))
})

it('asks unverified accounts to verify before commenting', () => {
	render(<CommentsSection verified={false} slug="why-go" postId="post" currentUserId="user" />)
	expect(screen.queryByRole('textbox')).toBeNull()
	expect(screen.getByRole('link', { name: /Verify your email/ }).getAttribute('href')).toBe(
		'#verify-email',
	)
})
