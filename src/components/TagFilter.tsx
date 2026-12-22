import { TagBadge } from '#/components/TagBadge.tsx'
import type { Tag } from '#/db/schema.ts'

type TagFilterProps = {
	tags: Tag[]
	activeTag: string | null
	onChange: (slug: string | null) => void
}

export function TagFilter({ tags, activeTag, onChange }: Readonly<TagFilterProps>) {
	if (tags.length === 0) return null

	return (
		<div className="flex flex-wrap items-center gap-2">
			<button
				type="button"
				onClick={() => onChange(null)}
				aria-pressed={activeTag === null}
				className="journal-tag"
			>
				All
			</button>
			{tags.map((tag) => (
				<TagBadge
					key={tag.id}
					tag={tag}
					active={activeTag === tag.slug}
					onClick={() => onChange(activeTag === tag.slug ? null : tag.slug)}
				/>
			))}
		</div>
	)
}
