<template>
	<div ref="root" class="flex flex-col gap-1">
		<label v-if="label" class="flex flex-col gap-1 text-sm text-gray/80">
			<span class="flex items-center justify-between gap-2">
				<span>{{ label }}</span>
				<button
					v-if="recentInstances.length > 0"
					type="button"
					class="button my-link m-0 px-2 py-0.5 text-xs lowercase"
					@mousedown.prevent
					@click="clearRecent"
				>
					clear recent
				</button>
			</span>
			<input
				:id="inputId"
				ref="input"
				:value="modelValue"
				type="text"
				autocomplete="off"
				:placeholder="placeholder"
				class="border border-greeny/25 bg-dark-greeny/40 px-3 py-2 text-white/90 focus:border-yellow/50 focus:outline-hidden"
				@input="onInput"
				@focus="onFocus"
				@blur="onBlur"
				@keydown="onKeydown"
			>
		</label>
		<input
			v-else
			:id="inputId"
			ref="input"
			:value="modelValue"
			type="text"
			autocomplete="off"
			:placeholder="placeholder"
			class="border border-greeny/25 bg-dark-greeny/40 px-3 py-2 text-white/90 focus:border-yellow/50 focus:outline-hidden"
			@input="onInput"
			@focus="onFocus"
			@blur="onBlur"
			@keydown="onKeydown"
		>

		<div v-if="visibleRecentInstances.length > 0" class="mt-2 flex flex-col gap-1">
			<p class="m-0 text-xs lowercase text-gray/70">recent</p>
			<div class="flex flex-wrap gap-2">
				<button
					v-for="instance in visibleRecentInstances"
					:key="instance"
					type="button"
					class="button my-link m-0 px-2 py-1 text-xs lowercase"
					@click="selectInstance(instance)"
				>
					{{ instance }}
				</button>
			</div>
		</div>

		<div v-if="showPeerSuggestions" class="mt-2 flex flex-col gap-1">
			<p class="m-0 text-xs lowercase text-gray/70">instances</p>
			<p v-if="isSearching" class="m-0 text-xs text-gray/70">Searching instances…</p>
			<p v-else-if="searchError" class="m-0 text-xs text-red">{{ searchError }}</p>
			<p v-else-if="peerSuggestions.length === 0" class="m-0 text-xs text-gray/70">
				No matches. Press Enter to use your custom hostname.
			</p>
			<div v-else class="flex flex-wrap gap-2">
				<button
					v-for="peer in peerSuggestions"
					:key="peer"
					type="button"
					class="button my-link m-0 px-2 py-1 text-xs lowercase"
					@click="selectInstance(peer)"
				>
					{{ peer }}
				</button>
			</div>
		</div>

		<p v-if="validationStatus === 'checking'" class="m-0 text-xs text-gray/70">Checking instance…</p>
		<p v-else-if="validationStatus === 'valid'" class="m-0 text-xs text-green">
			{{ validatedHost }} is a Mastodon server
		</p>
		<p v-else-if="validationStatus === 'invalid' && validationError" class="m-0 text-xs text-red">
			{{ validationError }}
		</p>
	</div>
</template>

<script>
import axios from 'axios'
import { defineComponent } from 'vue'

import { isValidMastodonInstanceHost, normalizeMastodonInstance } from '../utils/mastodon-instance.ts'
import { clearRecentMastodonInstances, getRecentMastodonInstances } from '../utils/recent-accounts.ts'

const SEARCH_DEBOUNCE_MS = 300
const VALIDATION_DEBOUNCE_MS = 300
const MIN_QUERY_LENGTH = 2

let nextInputId = 0
let validationRequestId = 0

export default defineComponent({
	name: 'mastodon-instance-input',

	props: {
		modelValue: {
			type: String,
			default: '',
		},
		label: {
			type: String,
			default: 'Instance',
		},
		placeholder: {
			type: String,
			default: 'mastodon.social',
		},
	},

	emits: ['update:modelValue', 'validation-change'],

	data() {
		return {
			peerSuggestions: [],
			isSearching: false,
			searchError: null,
			showPeerSuggestions: false,
			searchTimer: null,
			blurTimer: null,
			validationTimer: null,
			validationStatus: 'idle',
			validationError: null,
			validatedHost: null,
			recentInstances: [],
			inputId: `mastodon-instance-${++nextInputId}`,
		}
	},

	computed: {
		visibleRecentInstances() {
			const query = this.modelValue.trim().toLowerCase()
			return this.recentInstances.filter((instance) => (query ? instance.toLowerCase().includes(query) : true))
		},
	},

	mounted() {
		this.loadRecentInstances()
		if (this.modelValue.trim()) {
			this.queueValidation(this.modelValue)
		}
	},

	beforeUnmount() {
		clearTimeout(this.searchTimer)
		clearTimeout(this.blurTimer)
		clearTimeout(this.validationTimer)
	},

	methods: {
		loadRecentInstances() {
			this.recentInstances = getRecentMastodonInstances()
		},

		clearRecent() {
			clearRecentMastodonInstances()
			this.recentInstances = []
		},

		emitValue(value) {
			this.$emit('update:modelValue', value)
		},

		emitValidationChange() {
			this.$emit('validation-change', {
				valid: this.validationStatus === 'valid',
				checking: this.validationStatus === 'checking',
				host: this.validatedHost,
			})
		},

		setValidationIdle() {
			this.validationStatus = 'idle'
			this.validationError = null
			this.validatedHost = null
			this.emitValidationChange()
		},

		setValidationInvalid(error) {
			this.validationStatus = 'invalid'
			this.validationError = error
			this.validatedHost = null
			this.emitValidationChange()
		},

		onInput(event) {
			const value = event.target.value
			this.emitValue(value)
			this.queueSearch(value)
			this.queueValidation(value)
		},

		onFocus() {
			clearTimeout(this.blurTimer)
			this.loadRecentInstances()
			this.queueSearch(this.modelValue)
		},

		onBlur() {
			this.blurTimer = setTimeout(() => {
				this.showPeerSuggestions = false
				const normalized = normalizeMastodonInstance(this.modelValue)
				if (normalized && normalized !== this.modelValue) {
					this.emitValue(normalized)
					this.queueValidation(normalized)
					return
				}
				this.queueValidation(this.modelValue)
			}, 150)
		},

		onKeydown(event) {
			if (event.key === 'Enter') {
				const normalized = normalizeMastodonInstance(this.modelValue)
				if (normalized && normalized !== this.modelValue) {
					this.emitValue(normalized)
					this.queueValidation(normalized)
				}
			}
		},

		queueSearch(rawValue) {
			clearTimeout(this.searchTimer)
			const query = normalizeMastodonInstance(rawValue) || rawValue.trim()

			if (query.length < MIN_QUERY_LENGTH) {
				this.peerSuggestions = []
				this.searchError = null
				this.isSearching = false
				this.showPeerSuggestions = false
				return
			}

			this.showPeerSuggestions = true
			this.searchTimer = setTimeout(() => {
				this.fetchPeerSuggestions(query)
			}, SEARCH_DEBOUNCE_MS)
		},

		queueValidation(rawValue) {
			clearTimeout(this.validationTimer)

			const host = normalizeMastodonInstance(rawValue)
			if (!host) {
				if (rawValue.trim()) {
					this.setValidationInvalid('Enter a valid instance hostname (for example mastodon.social).')
				} else {
					this.setValidationIdle()
				}
				return
			}

			if (!isValidMastodonInstanceHost(host)) {
				this.setValidationInvalid('Enter a valid instance hostname (for example mastodon.social).')
				return
			}

			this.validationStatus = 'checking'
			this.validationError = null
			this.validatedHost = null
			this.emitValidationChange()

			this.validationTimer = setTimeout(() => {
				this.validateInstance(host)
			}, VALIDATION_DEBOUNCE_MS)
		},

		async validateInstance(host) {
			const requestId = ++validationRequestId
			this.validationStatus = 'checking'
			this.validationError = null
			this.validatedHost = null
			this.emitValidationChange()

			try {
				const response = await axios.get('/ext-api/mastodon/instance', {
					params: { host },
				})

				if (requestId !== validationRequestId) return

				if (response.data?.host) {
					this.validationStatus = 'valid'
					this.validatedHost = response.data.host
					this.validationError = null
				} else {
					this.setValidationInvalid(response.data?.error || 'Not a Mastodon instance.')
					return
				}
			} catch (error) {
				if (requestId !== validationRequestId) return
				this.setValidationInvalid(error?.response?.data?.error || 'Could not reach that instance.')
				return
			}

			this.emitValidationChange()
		},

		async fetchPeerSuggestions(query) {
			this.isSearching = true
			this.searchError = null

			try {
				const response = await axios.get('/ext-api/mastodon/peers', {
					params: { q: query },
				})

				if (Array.isArray(response.data)) {
					const recent = new Set(this.recentInstances)
					this.peerSuggestions = response.data.filter((peer) => !recent.has(peer))
				} else {
					this.peerSuggestions = []
					this.searchError = response.data?.error || 'Instance search failed.'
				}
			} catch (error) {
				this.peerSuggestions = []
				this.searchError = error?.response?.data?.error || 'Instance search failed.'
			}

			this.isSearching = false
		},

		selectInstance(instance) {
			this.emitValue(instance)
			this.showPeerSuggestions = false
			this.peerSuggestions = []
			this.queueValidation(instance)
		},
	},
})
</script>
