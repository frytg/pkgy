export type PostImage = {
	data: string
	mimeType: string
	alt?: string
}

export type ParsedPostImage = {
	buffer: Buffer
	mimeType: string
	alt: string
}

export const POST_IMAGE_MAX_COUNT = 4
export const POST_IMAGE_MAX_BYTES = 5 * 1024 * 1024

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

const IMAGE_EXTENSIONS: Record<string, string> = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp',
	'image/gif': 'gif',
}

/** Suggested multipart filename for an allowed post image MIME type. */
export const postImageFilename = (mimeType: string): string => {
	const ext = IMAGE_EXTENSIONS[mimeType] ?? 'bin'
	return `image.${ext}`
}

/** Validate and decode base64 post images for Mastodon/X uploads. */
export const parsePostImages = (
	images: PostImage[] | undefined
): { ok: true; images: ParsedPostImage[] } | { ok: false; error: string } => {
	if (!images?.length) {
		return { ok: true, images: [] }
	}

	if (images.length > POST_IMAGE_MAX_COUNT) {
		return { ok: false, error: `At most ${POST_IMAGE_MAX_COUNT} images allowed` }
	}

	const parsed: ParsedPostImage[] = []

	for (const image of images) {
		const mimeType = image.mimeType?.trim().toLowerCase()
		if (!mimeType || !ALLOWED_MIME_TYPES.has(mimeType)) {
			return { ok: false, error: 'Unsupported image type' }
		}

		const data = image.data?.trim()
		if (!data) {
			return { ok: false, error: 'Image data is required' }
		}

		let buffer: Buffer
		try {
			buffer = Buffer.from(data, 'base64')
		} catch {
			return { ok: false, error: 'Invalid image data' }
		}

		if (buffer.byteLength === 0) {
			return { ok: false, error: 'Image data is empty' }
		}

		if (buffer.byteLength > POST_IMAGE_MAX_BYTES) {
			return { ok: false, error: `Each image must be ${POST_IMAGE_MAX_BYTES / (1024 * 1024)} MB or smaller` }
		}

		parsed.push({
			buffer,
			mimeType,
			alt: image.alt?.trim() || '',
		})
	}

	return { ok: true, images: parsed }
}
