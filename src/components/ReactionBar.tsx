import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Heart, ThumbsDown } from 'lucide-react'
import type React from 'react'

import {
	getReactionStateServerFn,
	removeReactionServerFn,
	upsertReactionServerFn,
} from '#/server/reactions.ts'
import type { ReactionState } from '#/services/reactions.ts'

type Props = {
	viewerId: string
	postId: string
	initialLikeCount: number
	initialDislikeCount: number
}

export default function ReactionBar({
	postId,
	initialLikeCount,
	initialDislikeCount,
	viewerId,
}: Props) {
	const queryClient = useQueryClient()
	const queryKey = ['reactions', postId, viewerId]

	const { data } = useQuery({
		queryKey,
		queryFn: async () => {
			const result = await getReactionStateServerFn({ data: { postId } })
			if (!result.success) throw new Error(result.error)
			return result.data
		},
		initialData: {
			liked: false,
			disliked: false,
			likeCount: initialLikeCount,
			dislikeCount: initialDislikeCount,
		} satisfies ReactionState,
		initialDataUpdatedAt: 0,
		staleTime: 30_000,
	})

	const mutation = useMutation({
		mutationFn: async (action: { type: 'like' | 'dislike' | 'remove' }) => {
			if (action.type === 'remove') {
				const result = await removeReactionServerFn({ data: { postId } })
				if (!result.success) throw new Error(result.error)
				return result.data
			}
			const result = await upsertReactionServerFn({ data: { postId, type: action.type } })
			if (!result.success) throw new Error(result.error)
			return result.data
		},
		onMutate: async (action) => {
			await queryClient.cancelQueries({ queryKey })
			const previous = queryClient.getQueryData<ReactionState>(queryKey)

			queryClient.setQueryData<ReactionState>(queryKey, (old) => {
				if (!old) return old

				const liked = action.type === 'like'
				const disliked = action.type === 'dislike'
				return {
					liked,
					disliked,
					likeCount: old.likeCount + Number(liked) - Number(old.liked),
					dislikeCount: old.dislikeCount + Number(disliked) - Number(old.disliked),
				}
			})
			return { previous }
		},
		onError: (_err, _action, context) => {
			if (context?.previous) {
				queryClient.setQueryData(queryKey, context.previous)
			}
		},
		onSuccess: (state) => {
			queryClient.setQueryData(queryKey, state)
		},
	})

	function handleReaction(type: 'like' | 'dislike') {
		const isActive = type === 'like' ? data.liked : data.disliked
		if (isActive) {
			mutation.mutate({ type: 'remove' })
		} else {
			mutation.mutate({ type })
		}
	}

	const isDisabled = mutation.isPending

	return (
		<div className="flex flex-wrap items-center gap-3">
			<ReactionButton
				icon={<Heart className="size-4" />}
				label="Like"
				count={data.likeCount}
				active={data.liked}
				disabled={isDisabled}
				onClick={() => handleReaction('like')}
			/>
			<ReactionButton
				icon={<ThumbsDown className="size-4" />}
				label="Dislike"
				count={data.dislikeCount}
				active={data.disliked}
				disabled={isDisabled}
				onClick={() => handleReaction('dislike')}
			/>

			<span className="font-mono text-mono-xs uppercase tracking-mono text-muted-foreground">
				{mutation.isError ? 'Couldn’t update reaction. Try again.' : ''}
			</span>
		</div>
	)
}

type ReactionButtonProps = {
	icon: React.ReactNode
	label: string
	count: number
	active: boolean
	disabled: boolean
	onClick: () => void
}

function ReactionButton({ icon, label, count, active, disabled, onClick }: ReactionButtonProps) {
	const base =
		'inline-flex items-center gap-2 px-4 py-2 border font-mono text-[0.72rem] tracking-mono-sm transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-60'
	const variant = active
		? 'border-acid bg-acid text-on-acid'
		: 'border-line-strong bg-transparent text-muted-foreground hover:border-accent-strong-border hover:bg-accent-strong-dim hover:text-foreground'

	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			aria-label={label}
			aria-pressed={active}
			className={`${base} ${variant}`}
		>
			<span aria-hidden="true" className="flex items-center">
				{icon}
			</span>
			<span>{count}</span>
		</button>
	)
}
