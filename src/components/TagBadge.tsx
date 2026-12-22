import { Link } from '@tanstack/react-router'
import type { Tag } from '#/db/schema.ts'

type TagBadgeProps = {
	tag: Tag
	asLink?: boolean
	active?: boolean
	onClick?: () => void
}

export function TagBadge({
	tag,
	asLink = false,
	active = false,
	onClick,
}: Readonly<TagBadgeProps>) {
	if (asLink) {
		return (
			<Link to="/blog" search={{ tag: tag.slug }} className="journal-tag" onClick={onClick}>
				{tag.name}
			</Link>
		)
	}

	return (
		<button type="button" aria-pressed={active} className="journal-tag" onClick={onClick}>
			{tag.name}
		</button>
	)
}
