'use client'

import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useState } from 'react'
import { savePostServerFn, unsavePostServerFn } from '#/server/savedPosts.ts'

type BookmarkButtonProps = {
	postId: string
	initialIsSaved: boolean
	isAuthenticated: boolean
	slug: string
}

export function BookmarkButton({
	postId,
	initialIsSaved,
	isAuthenticated,
	slug,
}: Readonly<BookmarkButtonProps>) {
	const [isSaved, setIsSaved] = useState(initialIsSaved)
	const [failed, setFailed] = useState(false)
	const [pending, setPending] = useState(false)

	async function handleToggle() {
		if (!isAuthenticated || pending) return
		setFailed(false)
		setPending(true)
		const optimisticState = !isSaved
		setIsSaved(optimisticState)
		try {
			const save = optimisticState ? savePostServerFn : unsavePostServerFn
			const result = await save({ data: { postId } })
			if (!result.success) throw new Error(result.error)
		} catch {
			setFailed(true)
			setIsSaved(!optimisticState)
		} finally {
			setPending(false)
		}
	}

	if (!isAuthenticated)
		return (
			<a className="save-article" href={`/sign-in?article=${encodeURIComponent(slug)}`}>
				<Bookmark aria-hidden="true" size={16} />
				Sign in to save
			</a>
		)
	return (
		<div>
			<button
				type="button"
				className="save-article"
				aria-pressed={isSaved}
				disabled={pending}
				onClick={handleToggle}
				aria-label={isSaved ? 'Remove bookmark' : 'Bookmark this post'}
			>
				{isSaved ? (
					<BookmarkCheck aria-hidden="true" size={16} />
				) : (
					<Bookmark aria-hidden="true" size={16} />
				)}
				{isSaved ? 'Saved' : 'Save'}
			</button>
			{failed && (
				<p role="alert" className="text-sm">
					Couldn’t update bookmark. Try again.
				</p>
			)}
		</div>
	)
}
