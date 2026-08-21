<template>
	<social-feed-layout v-if="!isLoading" title="Compose post" :refreshing="isPosting">
		<template #filters>
			<div class="mt-4 inline-flex flex-wrap gap-2">
				<button
					v-for="platform in availablePlatforms"
					:key="platform.id"
					type="button"
					class="button my-link"
					:class="platformState[platform.id].selected && 'my-active'"
					@click="togglePlatform(platform.id)"
				>
					{{ platform.label }}
				</button>
			</div>

			<p v-if="availablePlatforms.length" class="m-0 mt-3 text-sm text-gray/70">
				Manage connected accounts on the
				<router-link :to="{ name: 'accounts' }" class="text-gray/90 underline-offset-2 hover:underline"
					>Accounts</router-link
				>
				page.
			</p>

			<div v-if="availablePlatforms.length === 0" class="info-card mt-4 p-4">
				<p class="m-0 text-sm text-gray/80">Connect at least one platform to compose a post.</p>
				<router-link :to="{ name: 'accounts' }" class="button my-link mt-3 inline-block">Connect accounts</router-link>
			</div>

			<template v-for="platform in availablePlatforms" :key="`${platform.id}-auth`">
				<template v-if="platformState[platform.id].selected">
					<p v-if="platformState[platform.id].auth.status === 'checking'" class="text-sm text-gray/75">
						Checking {{ platform.label }} credentials…
					</p>
					<p v-else-if="platformState[platform.id].auth.status === 'ok'" class="text-sm text-gray/75">
						{{ platformAuthOkLabel(platform) }}
					</p>
					<div v-else-if="platformState[platform.id].auth.status === 'error'" class="flex flex-col gap-2">
						<p class="m-0 text-sm text-red">{{ platformState[platform.id].auth.error }}</p>
						<router-link
							v-if="platform.connectRoute"
							:to="{ name: platform.connectRoute }"
							class="button my-link w-fit"
							>{{ platform.reconnectLabel || platform.connectLabel }}</router-link
						>
						<a v-else-if="platform.authUrl" :href="platform.authUrl" class="button my-link w-fit">{{
							platform.reconnectLabel
						}}</a>
					</div>
					<p v-else-if="platform.connectRoute || platform.authUrl" class="">
						<router-link
							v-if="platform.connectRoute"
							:to="{ name: platform.connectRoute }"
							class="button my-link"
							>{{ platform.connectLabel }}</router-link
						>
						<a v-else :href="platform.authUrl" class="button my-link">{{ platform.connectLabel }}</a>
					</p>
				</template>
			</template>

			<p v-if="sourceUrl" class="m-0 mt-1.5 font-mono text-sm text-gray/75">
				from
				<a :href="sourceUrl" target="_blank" rel="noopener noreferrer">{{ sourceUrl }}</a
				>
			</p>
		</template>

		<div v-if="loadError">
			<p class="m-0 text-sm text-red">{{ loadError }}</p>
			<router-link :to="{ name: 'mastodon' }" class="button my-link mt-4 inline-block">Back to Mastodon</router-link>
		</div>

		<form v-else-if="availablePlatforms.length" class="flex flex-col gap-4" @submit.prevent="submitPost">
			<label class="flex flex-col gap-2 text-sm text-gray/80">
				<span>Post text</span>
				<textarea
					v-model="draftText"
					rows="8"
					class="w-full resize-y border border-greeny/25 bg-dark-greeny/40 px-3 py-2 text-base leading-snug text-white/90 focus:border-yellow/50 focus:outline-hidden"
				></textarea>
			</label>

			<div class="flex flex-col gap-3">
				<div class="flex flex-wrap items-center gap-3">
					<input
						ref="imageInput"
						type="file"
						accept="image/jpeg,image/png,image/webp,image/gif"
						multiple
						class="hidden"
						@change="onImagesSelected"
					>
					<button
						type="button"
						class="button my-link"
						:disabled="draftImages.length >= maxImages"
						@click="$refs.imageInput.click()"
					>
						Add images
					</button>
					<p class="m-0 text-sm text-gray/70">
						Up to {{ maxImages }} images, {{ maxImageMb }} MB each (JPEG, PNG, WebP, GIF)
					</p>
				</div>

				<p v-if="imageError" class="m-0 text-sm text-red">{{ imageError }}</p>

				<div v-if="draftImages.length" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
					<div
						v-for="(image, index) in draftImages"
						:key="image.id"
						class="overflow-hidden border border-greeny/25 bg-dark-greeny/40"
					>
						<div class="relative aspect-square bg-black/20">
							<img :src="image.previewUrl" :alt="image.alt || 'Selected image'" class="h-full w-full object-cover">
							<button
								type="button"
								class="button my-link absolute top-2 right-2 px-2 py-1 text-xs"
								@click="removeImage(index)"
							>
								remove
							</button>
						</div>
						<label class="flex flex-col gap-1 border-t border-greeny/20 p-2 text-xs text-gray/75">
							<span>Alt text</span>
							<input
								v-model="image.alt"
								type="text"
								class="border border-greeny/25 bg-dark-greeny/40 px-2 py-1 text-sm text-white/90 focus:border-yellow/50 focus:outline-hidden"
								placeholder="Describe the image"
							>
						</label>
					</div>
				</div>
			</div>

			<div class="flex flex-col gap-1 text-sm">
				<p
					v-for="platform in selectedPlatforms"
					:key="`${platform.id}-limit`"
					class="m-0"
					:class="isOverLimit(platform) ? 'text-red' : 'text-gray/70'"
				>
					{{ platform.label }}:
					<span class="font-mono tabular-nums">{{ limitCount(platform) }}</span>
					/ {{ platform.limit.max }} {{ platform.limit.unit }}
				</p>
			</div>

			<p v-if="postError" class="m-0 text-sm text-red">{{ postError }}</p>
			<p v-if="postSuccess" class="m-0 text-sm text-green">{{ postSuccess }}</p>

			<div class="flex flex-wrap gap-3">
				<button type="submit" class="button my-link" :disabled="isPosting || !canSubmit">
					{{ isPosting ? 'Posting…' : submitLabel }}
				</button>
				<router-link :to="cancelRoute" class="button my-link">Cancel</router-link>
				<router-link
					v-for="platform in postedPlatforms"
					:key="`${platform.id}-feed`"
					:to="{ name: platform.feedRoute }"
					class="button my-link"
					>View {{ platform.label }} feed</router-link
				>
			</div>
		</form>
	</social-feed-layout>
	<div v-else class="flex min-h-[50vh] items-center justify-center p-8 text-gray/80">
		<p class="m-0 text-sm">{{ loadingText }}</p>
	</div>
</template>

<script>
import axios from 'axios'
import { defineComponent } from 'vue'

import SocialFeedLayout from '../components/social-feed-layout.vue'
import { BlueskyApiError, createBlueskyPost, verifyBlueskySession } from '../utils/bluesky-api.ts'
import { fetchConnections } from '../utils/connections.ts'

const MASTODON_MAX_CHARS = 500
const MAX_IMAGES = 4
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

const PLATFORMS = [
	{
		id: 'bluesky',
		label: 'Bluesky',
		limit: { type: 'graphemes', max: 300, unit: 'graphemes' },
		feedRoute: 'bluesky',
		connectRoute: 'accounts',
		connectLabel: 'Connect Bluesky',
		reconnectLabel: 'Reconnect Bluesky',
	},
	{
		id: 'mastodon',
		label: 'Mastodon',
		limit: { type: 'chars', max: MASTODON_MAX_CHARS, unit: 'characters' },
		createPost: '/api/mastodon/create-post',
		verify: '/api/mastodon/verify',
		feedRoute: 'mastodon',
		authUrl: '/auth/mastodon/authorize',
		connectRoute: 'accounts',
		connectLabel: 'Connect Mastodon',
		reconnectLabel: 'Reconnect Mastodon',
	},
]

function emptyAuthCheck() {
	return { status: 'idle', error: null }
}

function createPlatformState() {
	return Object.fromEntries(
		PLATFORMS.map((platform) => [
			platform.id,
			{ selected: false, auth: emptyAuthCheck(), profile: null, posted: false },
		])
	)
}

function stripHtml(html) {
	const doc = new DOMParser().parseFromString(html, 'text/html')
	return doc.body.textContent?.trim() ?? ''
}

function countGraphemes(text) {
	const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' })
	return [...segmenter.segment(text)].length
}

function readFileAsBase64(file) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader()
		reader.onload = () => {
			const result = reader.result
			if (typeof result !== 'string') {
				reject(new Error('Could not read image'))
				return
			}
			const commaIndex = result.indexOf(',')
			resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result)
		}
		reader.onerror = () => reject(reader.error || new Error('Could not read image'))
		reader.readAsDataURL(file)
	})
}

export default defineComponent({
	name: 'social-compose-page',

	components: {
		SocialFeedLayout,
	},

	data() {
		return {
			platforms: PLATFORMS,
			platformState: createPlatformState(),
			connections: null,
			draftText: '',
			draftImages: [],
			sourceUrl: null,
			maxImages: MAX_IMAGES,
			maxImageMb: MAX_IMAGE_BYTES / (1024 * 1024),
			isLoading: true,
			isPosting: false,
			loadingText: 'Loading…',
			loadError: null,
			postError: null,
			postSuccess: null,
			imageError: null,
			redirectTimer: null,
			nextImageId: 1,
		}
	},

	computed: {
		graphemeCount() {
			return countGraphemes(this.draftText)
		},

		charCount() {
			return this.draftText.length
		},

		selectedPlatforms() {
			return PLATFORMS.filter(
				(platform) => this.platformState[platform.id].selected && this.isPlatformConnected(platform.id)
			)
		},

		availablePlatforms() {
			return PLATFORMS.filter((platform) => this.isPlatformConnected(platform.id))
		},

		postedPlatforms() {
			return PLATFORMS.filter((platform) => this.platformState[platform.id].posted)
		},

		canSubmit() {
			const hasContent = Boolean(this.draftText.trim()) || this.draftImages.length > 0
			const selected = this.selectedPlatforms
			const platformsReady = selected.every((platform) => this.platformState[platform.id].auth.status === 'ok')
			const platformsChecking = selected.some((platform) => this.platformState[platform.id].auth.status === 'checking')
			const anyOverLimit = selected.some((platform) => this.isOverLimit(platform))
			return (
				hasContent && selected.length > 0 && platformsReady && !platformsChecking && !anyOverLimit && !this.imageError
			)
		},

		submitLabel() {
			const labels = this.selectedPlatforms.map((platform) => platform.label)
			if (labels.length === 0) return 'Post'
			if (labels.length === 1) return `Post to ${labels[0]}`
			return `Post to ${labels.slice(0, -1).join(', ')} & ${labels.at(-1)}`
		},

		cancelRoute() {
			return this.sourceUrl ? { name: 'mastodon' } : { name: 'index' }
		},
	},

	async mounted() {
		await Promise.all([this.loadAuth(), this.loadPrefill()])
		await this.verifySelectedPlatforms()
	},

	beforeUnmount() {
		clearTimeout(this.redirectTimer)
		this.revokeImagePreviews()
	},

	methods: {
		isPlatformConnected(id) {
			return Boolean(this.connections?.[id]?.connected)
		},

		platformAuthOkLabel(platform) {
			const { profile } = this.platformState[platform.id]
			if (platform.id === 'bluesky' && profile) {
				return `${platform.label} connected as ${profile.handle}`
			}
			if (platform.id === 'mastodon' && profile) {
				return `${platform.label} connected as @${profile.acct}@${profile.instance}`
			}
			return `${platform.label} credentials valid`
		},

		limitCount(platform) {
			return platform.limit.type === 'graphemes' ? this.graphemeCount : this.charCount
		},

		isOverLimit(platform) {
			if (!this.platformState[platform.id].selected) return false
			return this.limitCount(platform) > platform.limit.max
		},

		togglePlatform(id) {
			const selectedCount = this.selectedPlatforms.length
			const state = this.platformState[id]
			if (state.selected && selectedCount <= 1) return

			state.selected = !state.selected
			if (state.selected) {
				this.verifyPlatform(id)
			} else {
				state.auth = emptyAuthCheck()
			}
		},

		revokeImagePreviews() {
			for (const image of this.draftImages) {
				URL.revokeObjectURL(image.previewUrl)
			}
		},

		removeImage(index) {
			const image = this.draftImages[index]
			if (!image) return
			URL.revokeObjectURL(image.previewUrl)
			this.draftImages.splice(index, 1)
			this.imageError = null
		},

		async onImagesSelected(event) {
			const input = event.target
			const files = [...(input.files || [])]
			input.value = ''

			if (!files.length) return

			this.imageError = null
			const remainingSlots = this.maxImages - this.draftImages.length
			if (remainingSlots <= 0) {
				this.imageError = `At most ${this.maxImages} images allowed.`
				return
			}

			const selectedFiles = files.slice(0, remainingSlots)
			if (files.length > remainingSlots) {
				this.imageError = `Only ${remainingSlots} more image${remainingSlots === 1 ? '' : 's'} can be added.`
			}

			for (const file of selectedFiles) {
				if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
					this.imageError = 'Only JPEG, PNG, WebP, and GIF images are supported.'
					continue
				}

				if (file.size > MAX_IMAGE_BYTES) {
					this.imageError = `Each image must be ${this.maxImageMb} MB or smaller.`
					continue
				}

				try {
					const data = await readFileAsBase64(file)
					this.draftImages.push({
						id: this.nextImageId++,
						file,
						previewUrl: URL.createObjectURL(file),
						mimeType: file.type,
						data,
						alt: '',
					})
				} catch {
					this.imageError = 'Could not read one of the selected images.'
				}
			}
		},

		buildImagePayload() {
			return this.draftImages.map((image) => ({
				data: image.data,
				mimeType: image.mimeType,
				alt: image.alt.trim(),
			}))
		},

		updatePlatformProfile(id, data) {
			const state = this.platformState[id]
			if (id === 'bluesky' && (data.handle || data.did)) {
				state.profile = { handle: data.handle, did: data.did }
				return
			}
			if (id === 'mastodon' && data.acct) {
				state.profile = { acct: data.acct, instance: data.instance }
			}
		},

		async verifyPlatform(id) {
			const platform = PLATFORMS.find((entry) => entry.id === id)
			if (!platform) return false

			const state = this.platformState[id]
			state.auth = { status: 'checking', error: null }

			if (id === 'bluesky') {
				try {
					const profile = await verifyBlueskySession()
					if (profile) {
						state.auth = { status: 'ok', error: null }
						this.updatePlatformProfile(id, profile)
						return true
					}

					state.auth = { status: 'error', error: 'Bluesky session expired — reconnect your profile' }
					return false
				} catch (error) {
					const message = error instanceof BlueskyApiError ? error.message : 'Credentials check failed.'
					state.auth = { status: 'error', error: message }
					return false
				}
			}

			try {
				const response = await axios.get(platform.verify)
				if (response.data?.ok) {
					state.auth = { status: 'ok', error: null }
					this.updatePlatformProfile(id, response.data)
					return true
				}

				const error = response.data?.error || 'Credentials check failed.'
				state.auth = { status: 'error', error }
				if (platform.authUrl) state.profile = null
				return false
			} catch (error) {
				const message = error?.response?.data?.error || 'Credentials check failed.'
				state.auth = { status: 'error', error: message }
				if (platform.authUrl) state.profile = null
				return false
			}
		},

		async verifySelectedPlatforms() {
			await Promise.all(this.selectedPlatforms.map((platform) => this.verifyPlatform(platform.id)))
		},

		authFailuresForSelectedPlatforms() {
			return this.selectedPlatforms
				.filter((platform) => this.platformState[platform.id].auth.status !== 'ok')
				.map((platform) => this.platformState[platform.id].auth.error || `${platform.label} credentials invalid.`)
		},

		async loadAuth() {
			this.connections = await fetchConnections()
			const connections = this.connections

			if (connections?.bluesky?.connected) {
				this.updatePlatformProfile('bluesky', { handle: connections.bluesky.handle })
				this.platformState.bluesky.selected = true
			}
			if (connections?.mastodon?.connected) {
				this.updatePlatformProfile('mastodon', {
					acct: connections.mastodon.acct,
					instance: connections.mastodon.instance,
				})
				this.platformState.mastodon.selected = true
			}
		},

		async loadPrefill() {
			const statusId = this.$route.query.mastodonId
			const instance = this.$route.query.mastodonInstance

			if (!statusId || !instance) {
				this.isLoading = false
				return
			}

			this.loadingText = 'Loading Mastodon post…'
			this.platformState.mastodon.selected = false

			try {
				const response = await axios.get(`https://${instance}/api/v1/statuses/${statusId}`)
				this.draftText = stripHtml(response.data.content)
				this.sourceUrl = response.data.url
				this.isLoading = false
			} catch (error) {
				console.error(error)
				this.loadError = 'Could not load Mastodon post.'
				this.isLoading = false
			}
		},

		async submitPost() {
			if (this.selectedPlatforms.length === 0) {
				this.postError = 'Select at least one platform.'
				return
			}

			this.postError = null
			this.postSuccess = null
			for (const platform of PLATFORMS) {
				this.platformState[platform.id].posted = false
			}

			await this.verifySelectedPlatforms()
			const authFailures = this.authFailuresForSelectedPlatforms()
			if (authFailures.length > 0) {
				this.postError = authFailures.join(' ')
				return
			}

			this.isPosting = true

			const text = this.draftText.trim()
			const images = this.buildImagePayload()
			const requests = this.selectedPlatforms.map((platform) => {
				if (platform.id === 'bluesky') {
					return {
						platform,
						promise: createBlueskyPost({ text, images }),
					}
				}

				return {
					platform,
					promise: axios.post(platform.createPost, { text, images }),
				}
			})

			const results = await Promise.allSettled(requests.map((request) => request.promise))
			const failures = []

			results.forEach((result, index) => {
				const { platform } = requests[index]
				if (result.status === 'fulfilled') {
					this.platformState[platform.id].posted = true
					return
				}

				const message =
					result.reason instanceof BlueskyApiError
						? result.reason.message
						: result.reason?.response?.data?.error || `Failed to post to ${platform.label}.`
				failures.push(message)
			})

			this.isPosting = false

			if (failures.length === results.length) {
				this.postError = failures.join(' ')
				return
			}

			if (failures.length > 0) {
				this.postError = failures.join(' ')
			}

			if (failures.length === 0) {
				this.revokeImagePreviews()
				this.draftImages = []
				this.draftText = ''
			}

			const labels = this.postedPlatforms.map((platform) => platform.label)
			this.postSuccess = `Posted to ${labels.join(' and ')} successfully.`

			clearTimeout(this.redirectTimer)
			const redirectRoute = this.postedPlatforms[0]?.feedRoute || 'index'
			this.redirectTimer = setTimeout(() => {
				this.$router.push({ name: redirectRoute })
			}, 5000)
		},
	},
})
</script>
