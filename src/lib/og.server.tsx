import { initWasm, Resvg } from '@resvg/resvg-wasm'
import wasm from '@resvg/resvg-wasm/index_bg.wasm?url&inline'
import satori from 'satori'
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH, SITE_NAME } from '#/constants/seo'
import { USER } from '#/constants/user'
import bodyFont from '#/fonts/space-grotesk-latin-400-normal.woff?inline'
import displayFont from '#/fonts/space-grotesk-latin-700-normal.woff?inline'

function decode(uri: string) {
	return Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64')
}

const displayFontData = decode(displayFont)
const bodyFontData = decode(bodyFont)
let ready: Promise<void> | undefined
type OgType = 'article' | 'page'

function buildOgTemplate(title: string, type: OgType) {
	const label = type === 'article' ? 'Blog Post' : 'Portfolio'
	return (
		<div
			style={{
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
				width: OG_IMAGE_WIDTH,
				height: OG_IMAGE_HEIGHT,
				backgroundColor: '#050C17',
				backgroundImage: 'linear-gradient(135deg, #09344A, #050C17 74%)',
				padding: '64px 72px',
				fontFamily: 'SpaceGrotesk',
				color: '#edfaff',
			}}
		>
			<span style={{ color: '#66C5E6', fontSize: 28 }}>{USER.SITE_NAME}</span>
			<h1
				style={{
					fontSize: title.length > 95 ? 46 : title.length > 50 ? 56 : 84,
					fontWeight: 700,
					margin: 0,
					lineHeight: 1.08,
					letterSpacing: '-0.035em',
					wordBreak: 'break-word',
				}}
			>
				{title}
			</h1>
			<div
				style={{
					display: 'flex',
					gap: 24,
					fontSize: 22,
					letterSpacing: '0.1em',
					textTransform: 'uppercase',
				}}
			>
				<span style={{ color: '#66C5E6' }}>{label}</span>
				<span>{USER.FULL_NAME}</span>
			</div>
		</div>
	)
}

export async function handleOgRequest(request: Request): Promise<Response> {
	const url = new URL(request.url)
	const title = url.searchParams.get('title')?.slice(0, 180) || SITE_NAME
	const typeParam = url.searchParams.get('type') ?? 'page'
	const type: OgType = typeParam === 'article' ? 'article' : 'page'

	ready ??= initWasm(decode(wasm)).catch((error) => {
		ready = undefined
		throw error
	})
	await ready

	const svg = await satori(buildOgTemplate(title, type), {
		width: OG_IMAGE_WIDTH,
		height: OG_IMAGE_HEIGHT,
		fonts: [
			{ name: 'SpaceGrotesk', data: displayFontData, weight: 700, style: 'normal' },
			{ name: 'SpaceGrotesk', data: bodyFontData, weight: 400, style: 'normal' },
		],
	})

	const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: OG_IMAGE_WIDTH } })
	try {
		const rendered = resvg.render()
		try {
			const png = new Uint8Array(rendered.asPng())

			return new Response(png, {
				headers: {
					'Content-Type': 'image/png',
					'Cache-Control': 'public, max-age=86400, s-maxage=86400, immutable',
				},
			})
		} finally {
			rendered.free()
		}
	} finally {
		resvg.free()
	}
}
