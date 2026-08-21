import undici from 'undici'

import { postImageFilename } from '../shared/post-images.ts'

const X_MEDIA_UPLOAD = 'https://api.x.com/2/media/upload'

type XMediaUploadResponse = {
	data?: {
		id?: string
		media_key?: string
	}
}

const mediaCategory = (mimeType: string): string => {
	return mimeType === 'image/gif' ? 'tweet_gif' : 'tweet_image'
}

/** Upload image bytes to X and return the media id, or `null` on failure. */
export const uploadXMedia = async (accessToken: string, buffer: Buffer, mimeType: string): Promise<string | null> => {
	// undici.fetch requires undici.FormData — global FormData uploads an empty body.
	const formData = new undici.FormData()
	formData.append('media', new Blob([buffer], { type: mimeType }), postImageFilename(mimeType))
	formData.append('media_type', mimeType)
	formData.append('media_category', mediaCategory(mimeType))

	const uploadRes = await undici.fetch(X_MEDIA_UPLOAD, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${accessToken}`,
		},
		body: formData,
	})

	if (!uploadRes.ok) {
		return null
	}

	const uploadBody = (await uploadRes.json()) as XMediaUploadResponse
	return uploadBody.data?.id || null
}
