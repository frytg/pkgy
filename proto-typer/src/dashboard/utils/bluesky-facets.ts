const TRAILING_PUNCTUATION_REGEX = /\p{P}+$/gu
const HTTPS_LINK_REGEX = /(^|\s|\()(https:\/\/\S+)/gim
const TAG_REGEX =
	// biome-ignore lint/suspicious/noMisleadingCharacterClass: matches Bluesky hashtag rules
	/(^|\s)[#＃]((?!\ufe0f)[^\s\u00AD\u2060\u200A\u200B\u200C\u200D\u20e2]*[^\d\s\p{P}\u00AD\u2060\u200A\u200B\u200C\u200D\u20e2]+[^\s\u00AD\u2060\u200A\u200B\u200C\u200D\u20e2]*)?/gu

type FacetFeature =
	| { $type: 'app.bsky.richtext.facet#link'; uri: string }
	| { $type: 'app.bsky.richtext.facet#tag'; tag: string }

export type RichTextFacet = {
	index: { byteStart: number; byteEnd: number }
	features: FacetFeature[]
}

const utf16IndexToUtf8Index = (text: string, index: number): number => {
	return new TextEncoder().encode(text.slice(0, index)).length
}

const detectLinkFacets = (text: string): RichTextFacet[] => {
	const facets: RichTextFacet[] = []
	const linkRe = new RegExp(HTTPS_LINK_REGEX.source, HTTPS_LINK_REGEX.flags)

	for (let match = linkRe.exec(text); match; match = linkRe.exec(text)) {
		let uri = match[2]
		const start = text.indexOf(uri, match.index)
		let end = start + uri.length

		if (/[.,;:!?]$/.test(uri)) {
			uri = uri.slice(0, -1)
			end--
		}
		if (/[)]$/.test(uri) && !uri.includes('(')) {
			uri = uri.slice(0, -1)
			end--
		}

		facets.push({
			index: {
				byteStart: utf16IndexToUtf8Index(text, start),
				byteEnd: utf16IndexToUtf8Index(text, end),
			},
			features: [{ $type: 'app.bsky.richtext.facet#link', uri }],
		})
	}

	return facets
}

const detectTagFacets = (text: string): RichTextFacet[] => {
	const facets: RichTextFacet[] = []
	const tagRe = new RegExp(TAG_REGEX.source, TAG_REGEX.flags)

	for (let match = tagRe.exec(text); match; match = tagRe.exec(text)) {
		const leading = match[1]
		let tag = match[2]
		if (!tag) continue

		tag = tag.trim().replace(TRAILING_PUNCTUATION_REGEX, '')
		if (tag.length === 0 || tag.length > 64) continue

		const index = match.index + leading.length
		facets.push({
			index: {
				byteStart: utf16IndexToUtf8Index(text, index),
				byteEnd: utf16IndexToUtf8Index(text, index + 1 + tag.length),
			},
			features: [{ $type: 'app.bsky.richtext.facet#tag', tag }],
		})
	}

	return facets
}

/** Detect link and hashtag facets in post text for Bluesky rich-text encoding. */
export const detectFacets = (text: string): RichTextFacet[] | undefined => {
	const facets = [...detectLinkFacets(text), ...detectTagFacets(text)]
	if (facets.length === 0) {
		return undefined
	}

	return facets.sort((a, b) => a.index.byteStart - b.index.byteStart)
}
