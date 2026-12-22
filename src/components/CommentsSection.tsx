import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowRight, ChevronDown, CornerDownLeft, MessageSquareText } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MAX_COMMENT_LENGTH } from '#/constants/content.ts'
import {
	createCommentServerFn,
	deleteCommentServerFn,
	getCommentsServerFn,
} from '#/server/comments.ts'
import type { CommentWithReplies } from '#/services/comments.ts'

type Props = {
	verified: boolean
	slug: string
	postId: string
	currentUserId?: string
	currentUserName?: string
}

function commentsQueryKey(postId: string) {
	return ['comments', postId]
}

export default function CommentsSection({
	verified,
	slug,
	postId,
	currentUserId,
	currentUserName,
}: Readonly<Props>) {
	const [replyingTo, setReplyingTo] = useState<string | null>(null)
	const [allComments, setAllComments] = useState<CommentWithReplies[]>([])
	const [nextCursor, setNextCursor] = useState<string | null>(null)
	const [loadingMore, setLoadingMore] = useState(false)

	const { data: page, isError } = useQuery({
		queryKey: commentsQueryKey(postId),
		queryFn: async () => {
			const result = await getCommentsServerFn({ data: { postId } })
			if (!result.success) throw new Error(result.error)

			return result.data
		},
		staleTime: 60_000,
	})

	useEffect(() => {
		if (page) {
			setAllComments(page.items)
			setNextCursor(page.nextCursor)
		}
	}, [page])

	async function loadMoreComments() {
		if (!nextCursor || loadingMore) return
		setLoadingMore(true)
		try {
			const result = await getCommentsServerFn({
				data: { postId, cursor: nextCursor },
			})
			if (result.success) {
				setAllComments((prev) => [...prev, ...result.data.items])
				setNextCursor(result.data.nextCursor)
			}
		} finally {
			setLoadingMore(false)
		}
	}

	const createMutation = useMutation({
		mutationFn: async (vars: { id: string; content: string; parentId?: string }) => {
			const result = await createCommentServerFn({
				data: { id: vars.id, postId, content: vars.content, parentId: vars.parentId },
			})
			if (!result.success) throw new Error(result.error)
			return result.data
		},
		onSuccess: (newComment, vars) => {
			if (vars.parentId) {
				setAllComments((prev) =>
					prev.map((c) =>
						c.id === vars.parentId ? { ...c, replies: [...c.replies, newComment] } : c,
					),
				)
			} else {
				setAllComments((prev) => [...prev, newComment])
			}
			setReplyingTo(null)
		},
	})

	const deleteMutation = useMutation({
		mutationFn: async (vars: { commentId: string }) => {
			const result = await deleteCommentServerFn({
				data: { commentId: vars.commentId },
			})
			if (!result.success) throw new Error(result.error)
			return vars.commentId
		},
		onSuccess: (deletedId) => {
			setAllComments((prev) =>
				prev
					.map((c) => ({
						...c,
						replies: c.replies.filter((r) => r.id !== deletedId),
						...(c.id === deletedId ? { deletedAt: new Date() } : {}),
					}))
					.filter((c) => !(c.id === deletedId && c.replies.length === 0)),
			)
		},
	})

	const totalVisible = allComments.reduce(
		(n, c) => n + Number(!c.deletedAt) + c.replies.filter((r) => !r.deletedAt).length,
		0,
	)
	const empty = page && !isError && totalVisible === 0 && !nextCursor
	return (
		<div>
			<h3 className="mb-6 flex items-center gap-3 font-display text-[1.625rem] font-bold tracking-tight">
				Discussion
				{totalVisible > 0 && (
					<span className="rounded-full border border-line-strong px-2.5 py-0.5 font-mono text-sm font-normal text-acid">
						{totalVisible}
						{nextCursor ? '+' : ''}
					</span>
				)}
			</h3>
			{currentUserId && !verified ? (
				<a className="text-acid underline" href="#verify-email">
					Verify your email to join the discussion
				</a>
			) : currentUserId ? (
				<CommentForm
					onSubmit={(content, id) => createMutation.mutateAsync({ id, content })}
					isSubmitting={createMutation.isPending && !replyingTo}
					placeholder={empty ? 'Start the conversation…' : 'Share your thoughts…'}
				/>
			) : (
				<div className="discussion-invite">
					<span className="discussion-icon">
						<MessageSquareText aria-hidden="true" />
					</span>
					<div>
						<h4 className="font-display text-lg font-bold sm:text-xl">
							{empty ? 'Start the conversation' : 'Join the conversation'}
						</h4>
						<p className="mt-1 text-sm leading-relaxed text-muted-foreground">
							Sign in or create an account to leave a comment.
						</p>
					</div>
					<a
						className="discussion-login"
						href={`/sign-in?discussion=${encodeURIComponent(slug)}`}
						aria-label="Sign in to comment"
					>
						Sign in <ArrowRight aria-hidden="true" size={18} />
					</a>
				</div>
			)}
			{isError && (
				<p role="alert" className="mt-6 text-muted-foreground">
					Comments are temporarily unavailable.
				</p>
			)}
			{!page && !isError && (
				<div className="mt-10 flex flex-col gap-6">
					{[1, 2, 3].map((i) => (
						<div key={i} className="flex flex-col gap-2">
							<div className="skeleton h-3 w-1/4 rounded-sm" />
							<div className="skeleton h-4 w-full rounded-sm" />
							<div className="skeleton h-4 w-3/4 rounded-sm" />
						</div>
					))}
				</div>
			)}

			<div className="mt-10 flex flex-col">
				{allComments.map((comment) => (
					<CommentThread
						key={comment.id}
						comment={comment}
						currentUserId={currentUserId}
						currentUserName={verified ? currentUserName : undefined}
						replyingTo={replyingTo}
						setReplyingTo={setReplyingTo}
						onReply={(content, parentId, id) =>
							createMutation.mutateAsync({ id, content, parentId })
						}
						onDelete={(commentId) => deleteMutation.mutate({ commentId })}
						isReplySubmitting={createMutation.isPending && replyingTo !== null}
						isDeleting={deleteMutation.isPending}
					/>
				))}
			</div>

			{nextCursor && (
				<div className="mt-8 flex justify-center">
					<button
						type="button"
						onClick={loadMoreComments}
						disabled={loadingMore}
						className="ghost-btn disabled:opacity-50"
					>
						{loadingMore ? 'Loading...' : 'Load more comments'}
						{!loadingMore && <ChevronDown aria-hidden="true" className="size-4" />}
					</button>
				</div>
			)}
		</div>
	)
}

type CommentThreadProps = {
	comment: CommentWithReplies
	currentUserId?: string
	currentUserName?: string
	replyingTo: string | null
	setReplyingTo: (id: string | null) => void
	onReply: (content: string, parentId: string, id: string) => Promise<unknown>
	onDelete: (commentId: string) => void
	isReplySubmitting: boolean
	isDeleting: boolean
}

function CommentThread({
	comment,
	currentUserId,
	currentUserName,
	replyingTo,
	setReplyingTo,
	onReply,
	onDelete,
	isReplySubmitting,
	isDeleting,
}: Readonly<CommentThreadProps>) {
	const isOwn = currentUserId === comment.authorId

	return (
		<div className="border-t border-line-strong py-6">
			<CommentBubble
				id={comment.id}
				authorName={comment.authorName}
				content={comment.content}
				createdAt={comment.createdAt}
				deletedAt={comment.deletedAt}
				isOwn={isOwn}
				onDelete={isOwn ? () => onDelete(comment.id) : undefined}
				isDeleting={isDeleting}
			/>

			{comment.replies.length > 0 && (
				<div className="mt-4 flex flex-col gap-4 border-l border-line-strong pl-8">
					{comment.replies.map((reply) => (
						<CommentBubble
							key={reply.id}
							id={reply.id}
							authorName={reply.authorName}
							content={reply.content}
							createdAt={reply.createdAt}
							deletedAt={reply.deletedAt}
							isOwn={currentUserId === reply.authorId}
							onDelete={currentUserId === reply.authorId ? () => onDelete(reply.id) : undefined}
							isDeleting={isDeleting}
						/>
					))}
				</div>
			)}

			{currentUserId && currentUserName && !comment.deletedAt && (
				<div className="mt-3">
					{replyingTo === comment.id ? (
						<CommentForm
							onSubmit={(content, id) => onReply(content, comment.id, id)}
							onCancel={() => setReplyingTo(null)}
							isSubmitting={isReplySubmitting}
							placeholder={`Reply to ${comment.authorName}...`}
							compact
						/>
					) : (
						<button
							type="button"
							onClick={() => setReplyingTo(comment.id)}
							className="inline-flex cursor-pointer items-center gap-1 border-none bg-transparent p-0 font-mono text-mono-xs uppercase tracking-[0.12em] text-muted-foreground transition-colors duration-150 hover:text-acid"
						>
							<CornerDownLeft aria-hidden="true" className="size-3" />
							Reply
						</button>
					)}
				</div>
			)}
		</div>
	)
}

type CommentBubbleProps = {
	id: string
	authorName: string
	content: string
	createdAt: Date
	deletedAt: Date | null
	isOwn: boolean
	onDelete?: () => void
	isDeleting: boolean
}

function CommentBubble({
	authorName,
	content,
	createdAt,
	deletedAt,
	isOwn,
	onDelete,
	isDeleting,
}: Readonly<CommentBubbleProps>) {
	const formattedDate = new Date(createdAt).toLocaleDateString('en-US', {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
	})

	return (
		<div className="flex gap-3">
			<span aria-hidden="true" className="discussion-icon size-10 font-display text-sm">
				{deletedAt
					? '–'
					: authorName
							.trim()
							.split(/\s+/)
							.slice(0, 2)
							.map((word) => word[0])
							.join('')
							.toUpperCase()}
			</span>
			<div className="min-w-0 flex-1">
				<div className="mb-2 flex items-center justify-between gap-2">
					<div className="flex flex-wrap items-baseline gap-x-3 text-sm">
						<span className={isOwn ? 'font-medium text-acid' : 'font-medium text-foreground'}>
							{authorName}
						</span>
						<span className="text-xs text-muted-foreground">{formattedDate}</span>
					</div>

					{isOwn && onDelete && !deletedAt && (
						<button
							type="button"
							onClick={onDelete}
							disabled={isDeleting}
							aria-label="Delete comment"
							className="cursor-pointer border-none bg-transparent p-0 font-mono text-[0.6rem] uppercase tracking-mono text-muted-foreground transition-colors duration-150 hover:text-[oklch(0.577_0.245_27.325)] disabled:opacity-50"
						>
							Delete
						</button>
					)}
				</div>

				{deletedAt ? (
					<p className="m-0 text-sm italic text-muted-foreground">[deleted]</p>
				) : (
					<p className="m-0 whitespace-pre-wrap wrap-break-word text-[0.9375rem] leading-[1.65] text-foreground">
						{content}
					</p>
				)}
			</div>
		</div>
	)
}

type CommentFormProps = {
	onSubmit: (content: string, id: string) => Promise<unknown>
	onCancel?: () => void
	isSubmitting: boolean
	disabled?: boolean
	placeholder?: string
	compact?: boolean
}

function CommentForm({
	onSubmit,
	onCancel,
	isSubmitting,
	disabled = false,
	placeholder,
	compact,
}: Readonly<CommentFormProps>) {
	const editor = useRef<HTMLTextAreaElement>(null)
	useEffect(() => {
		if (!compact && window.location.hash === '#comments')
			editor.current?.focus({ preventScroll: true })
	}, [compact])
	const [value, setValue] = useState('')
	const requestId = useRef<string | null>(null)
	const [failed, setFailed] = useState(false)
	const remaining = MAX_COMMENT_LENGTH - value.length
	const isOverLimit = remaining < 0

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault()
		const trimmed = value.trim()
		if (disabled || !trimmed || isOverLimit || isSubmitting) return
		requestId.current ??= crypto.randomUUID()
		setFailed(false)
		try {
			await onSubmit(trimmed, requestId.current)
			requestId.current = null
			setValue('')
		} catch {
			setFailed(true)
		}
	}

	return (
		<form onSubmit={handleSubmit} className="flex flex-col gap-3">
			{failed && <p role="alert">Couldn’t post your comment. Please try again.</p>}
			<textarea
				ref={editor}
				value={value}
				onChange={(e) => {
					requestId.current = null
					setFailed(false)
					setValue(e.target.value)
				}}
				placeholder={placeholder ?? 'Write a comment...'}
				aria-label={compact ? 'Reply' : 'Comment'}
				rows={compact ? 3 : 4}
				className="w-full resize-y border border-line-strong bg-transparent px-4 py-3.5 font-sans text-[0.9rem] leading-[1.6] text-foreground outline-none transition-colors duration-150 focus:border-acid-border"
				disabled={disabled || isSubmitting}
			/>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<span
					className={
						isOverLimit
							? 'font-mono text-mono-xs tracking-mono text-[oklch(0.577_0.245_27.325)]'
							: 'font-mono text-mono-xs tracking-mono text-muted-foreground'
					}
				>
					{remaining}
				</span>

				<div className="flex items-center gap-2">
					{onCancel && (
						<button
							type="button"
							onClick={onCancel}
							className="cursor-pointer border-none bg-transparent px-3 py-2 font-mono text-mono-sm uppercase tracking-mono text-muted-foreground"
						>
							Cancel
						</button>
					)}
					<button
						type="submit"
						disabled={disabled || !value.trim() || isOverLimit || isSubmitting}
						className="acid-btn px-4 py-2 text-mono-sm disabled:opacity-50"
					>
						{isSubmitting ? 'Posting...' : 'Post'}
					</button>
				</div>
			</div>
		</form>
	)
}
