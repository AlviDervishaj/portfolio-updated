import { type ComponentPropsWithoutRef, useLayoutEffect, useRef } from 'react'

export default function SlidingNav({
	children,
	className = '',
	...props
}: ComponentPropsWithoutRef<'nav'>) {
	const ref = useRef<HTMLElement>(null)
	useLayoutEffect(() => {
		const nav = ref.current
		if (!nav) return
		function position() {
			if (!nav) return
			const active = nav.querySelector<HTMLElement>('a[aria-current="page"]')
			if (!active?.offsetWidth) {
				nav.removeAttribute('data-positioned')
				return
			}
			nav.style.setProperty('--left', `${active.offsetLeft}px`)
			nav.style.setProperty('--top', `${active.offsetTop}px`)
			nav.style.setProperty('--width', `${active.offsetWidth}px`)
			nav.style.setProperty('--height', `${active.offsetHeight}px`)
			nav.setAttribute('data-positioned', '')
		}
		position()
		const changes = new MutationObserver(position)
		changes.observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] })
		const resize = new ResizeObserver(position)
		resize.observe(nav)
		for (const link of nav.querySelectorAll('a')) resize.observe(link)
		return () => {
			changes.disconnect()
			resize.disconnect()
		}
	}, [])
	return (
		<nav {...props} className={`sliding-nav ${className}`} ref={ref}>
			{children}
		</nav>
	)
}
