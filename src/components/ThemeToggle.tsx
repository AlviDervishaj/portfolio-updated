import { useEffect, useState } from 'react'

type ThemeMode = 'light' | 'dark' | 'auto'

function readPreference() {
	try {
		return window.localStorage.getItem('theme')
	} catch {
		return null
	}
}
function getInitialMode(): ThemeMode {
	if (typeof window === 'undefined') {
		return 'dark'
	}

	const stored = readPreference()
	if (stored === 'light' || stored === 'dark' || stored === 'auto') {
		return stored
	}

	return 'dark'
}

function applyThemeMode(mode: ThemeMode) {
	const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
	const resolved = mode === 'auto' ? (prefersDark ? 'dark' : 'light') : mode

	document.documentElement.classList.remove('light', 'dark')
	document.documentElement.classList.add(resolved)

	if (mode === 'auto') {
		document.documentElement.removeAttribute('data-theme')
	} else {
		document.documentElement.setAttribute('data-theme', mode)
	}

	document.documentElement.style.colorScheme = resolved
}

export default function ThemeToggle() {
	const [mode, setMode] = useState<ThemeMode>('dark')

	useEffect(() => {
		const initialMode = getInitialMode()
		setMode(initialMode)
		applyThemeMode(initialMode)
	}, [])

	useEffect(() => {
		if (mode !== 'auto') {
			return
		}

		const media = window.matchMedia('(prefers-color-scheme: dark)')
		const onChange = () => applyThemeMode('auto')

		media.addEventListener('change', onChange)
		return () => {
			media.removeEventListener('change', onChange)
		}
	}, [mode])

	function toggleMode() {
		const nextMode: ThemeMode = mode === 'light' ? 'dark' : mode === 'dark' ? 'auto' : 'light'
		setMode(nextMode)
		applyThemeMode(nextMode)
		try {
			window.localStorage.setItem('theme', nextMode)
		} catch {
			/* Session only */
		}
	}

	const label =
		mode === 'auto'
			? 'Theme mode: auto (system). Click to switch to light mode.'
			: `Theme mode: ${mode}. Click to switch mode.`

	return (
		<button
			type="button"
			onClick={toggleMode}
			aria-label={label}
			title={label}
			className="rounded-full border border-[var(--line-strong)] bg-[var(--secondary)] px-3 py-1.5 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-[var(--foreground)] transition hover:-translate-y-0.5 hover:border-[var(--accent-strong-border)] hover:bg-[var(--hover-surface)]"
		>
			{mode === 'auto' ? 'Auto' : mode === 'dark' ? 'Dark' : 'Light'}
		</button>
	)
}
