type BlueskyFacetFeature =
	| { $type: 'app.bsky.richtext.facet#link'; uri: string }
	| { $type: 'app.bsky.richtext.facet#mention'; did: string }
	| { $type: 'app.bsky.richtext.facet#tag'; tag: string }

type BlueskyFacet = {
	index: { byteStart: number; byteEnd: number }
	features: BlueskyFacetFeature[]
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

const escapeHtml = (text: string): string => {
	return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

const escapeAttr = (text: string): string => {
	return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
}

const facetLink = (feature: BlueskyFacetFeature, segment: string): string | null => {
	const label = escapeHtml(segment)

	if (feature.$type === 'app.bsky.richtext.facet#link') {
		return `<a href="${escapeAttr(feature.uri)}" target="_blank" rel="noopener noreferrer">${label}</a>`
	}

	if (feature.$type === 'app.bsky.richtext.facet#mention') {
		return `<a href="https://bsky.app/profile/${escapeAttr(feature.did)}" target="_blank" rel="noopener noreferrer">${label}</a>`
	}

	if (feature.$type === 'app.bsky.richtext.facet#tag') {
		return `<a href="https://bsky.app/hashtag/${encodeURIComponent(feature.tag)}" target="_blank" rel="noopener noreferrer">${label}</a>`
	}

	return null
}

/** Render Bluesky post text with facet links, mentions, and hashtags as safe HTML. */
export const renderBlueskyFacets = (text: string, facets?: BlueskyFacet[] | null): string => {
	if (!facets?.length) {
		return escapeHtml(text)
	}

	const bytes = encoder.encode(text)
	const sorted = [...facets].sort((a, b) => a.index.byteStart - b.index.byteStart)
	let html = ''
	let byteCursor = 0

	for (const facet of sorted) {
		const { byteStart, byteEnd } = facet.index
		if (byteEnd <= byteStart || byteStart < byteCursor) {
			continue
		}

		if (byteStart > byteCursor) {
			html += escapeHtml(decoder.decode(bytes.slice(byteCursor, byteStart)))
		}

		const segment = decoder.decode(bytes.slice(byteStart, byteEnd))
		const feature = facet.features?.[0]
		const linked = feature ? facetLink(feature, segment) : null
		html += linked ?? escapeHtml(segment)
		byteCursor = byteEnd
	}

	if (byteCursor < bytes.length) {
		html += escapeHtml(decoder.decode(bytes.slice(byteCursor)))
	}

	return html
}
