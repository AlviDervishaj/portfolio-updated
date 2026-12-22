import { useEffect, useRef } from 'react'
import type { ChallengeAction } from '#/lib/turnstile.server'

type WidgetAPI = {
	render: (node: HTMLElement, options: Record<string, unknown>) => string
	remove: (id: string) => void
}
declare global {
	interface Window {
		turnstile?: WidgetAPI
	}
}
let loading: Promise<WidgetAPI> | undefined
function load() {
	if (window.turnstile) return Promise.resolve(window.turnstile)
	if (!loading)
		loading = new Promise<WidgetAPI>((resolve, reject) => {
			const script = document.createElement('script')
			function fail() {
				clearTimeout(timer)
				script.remove()
				loading = undefined
				reject(new Error('Challenge unavailable'))
			}
			const timer = setTimeout(fail, 12000)
			script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
			script.async = true
			script.onerror = fail
			script.onload = () => {
				clearTimeout(timer)
				if (window.turnstile) resolve(window.turnstile)
				else fail()
			}
			document.head.append(script)
		})
	return loading
}

// Only load Cloudflare on submission. Each attempt owns one widget and one token.
export function useTurnstile(action: ChallengeAction) {
	const host = useRef<HTMLDivElement>(null)
	const cancel = useRef<() => void>(() => {})
	useEffect(() => () => cancel.current(), [])
	async function challenge() {
		const config = document.querySelector<HTMLMetaElement>('meta[name="turnstile-site-key"]')
		if (!config) return undefined
		cancel.current()
		const api = await load()
		const node = host.current
		if (!node || !config.content) throw new Error('Challenge unavailable')
		return new Promise<string>((resolve, reject) => {
			let id: string | undefined
			let finished = false
			// Keep the full 300px challenge visible inside narrow form columns.
			const observer = new ResizeObserver(([entry]) => {
				const width = entry.contentRect.width
				if (width > 0) node.style.zoom = String(Math.min(1, width / 300))
			})
			if (node.parentElement) observer.observe(node.parentElement)
			function finish(token?: string) {
				if (finished) return
				finished = true
				observer.disconnect()
				clearTimeout(timer)
				cancel.current = () => {}
				if (id !== undefined) api.remove(id)
				if (token) resolve(token)
				else reject(new Error('Verification failed'))
			}
			const fail = () => {
				finish()
				return true
			}
			const timer = setTimeout(fail, 120000)
			cancel.current = fail
			try {
				id = api.render(node, {
					sitekey: config.content,
					action,
					theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
					size: 'normal',
					appearance: 'interaction-only',
					retry: 'never',
					'response-field': false,
					callback: finish,
					'error-callback': fail,
					'expired-callback': fail,
					'timeout-callback': fail,
				})
				if (finished) api.remove(id)
			} catch {
				fail()
			}
		})
	}
	async function authOptions() {
		const token = await challenge()
		return token ? { fetchOptions: { headers: { 'x-captcha-response': token } } } : {}
	}
	return {
		challenge,
		authOptions,
		widget: (
			<div className="w-full min-w-0 [&:has(>div:empty)]:hidden" aria-live="polite">
				<div ref={host} className="mb-4 w-[300px]" />
			</div>
		),
	}
}
