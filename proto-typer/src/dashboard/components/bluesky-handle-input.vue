<template>
	<div ref="root" class="relative flex flex-col gap-1">
		<label class="flex flex-col gap-1 text-sm text-gray/80">
			<span class="flex items-center justify-between gap-2">
				<span>{{ label }}</span>
				<button
					v-if="recentHandles.length > 0"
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
				autocomplete="username"
				:placeholder="placeholder"
				:aria-expanded="showSuggestions ? 'true' : 'false'"
				:aria-controls="listboxId"
				role="combobox"
				:aria-autocomplete="showSuggestions ? 'list' : 'none'"
				class="border border-greeny/25 bg-dark-greeny/40 px-3 py-2 text-white/90 focus:border-yellow/50 focus:outline-hidden"
				@input="onInput"
				@focus="onFocus"
				@blur="onBlur"
				@keydown="onKeydown"
			>
		</label>

		<ul
			v-if="showSuggestions"
			:id="listboxId"
			role="listbox"
			class="absolute top-full z-20 mt-1 max-h-56 w-full overflow-y-auto border border-greeny/25 bg-dark-greeny shadow-lg"
		>
			<li
				v-for="(handle, index) in recentHandles"
				:key="handle"
				role="option"
				:aria-selected="index === activeIndex"
				class="cursor-pointer px-3 py-2 text-sm text-white/90 hover:bg-white/10"
				:class="index === activeIndex && 'bg-white/10'"
				@mousedown.prevent="selectRecent(handle)"
			>
				{{ handle }}
			</li>
		</ul>
	</div>
</template>

<script>
import { defineComponent } from 'vue'

import { normalizeBlueskyHandle } from '../utils/bluesky-handle.ts'
import { clearRecentBlueskyHandles, getRecentBlueskyHandles } from '../utils/recent-accounts.ts'

let nextInputId = 0

export default defineComponent({
	name: 'bluesky-handle-input',

	props: {
		modelValue: {
			type: String,
			default: '',
		},
		label: {
			type: String,
			default: 'Handle',
		},
		placeholder: {
			type: String,
			default: 'you.bsky.social',
		},
	},

	emits: ['update:modelValue'],

	data() {
		return {
			inputId: `bluesky-handle-${++nextInputId}`,
			listboxId: `bluesky-handle-list-${nextInputId}`,
			recentHandles: [],
			showSuggestions: false,
			activeIndex: -1,
			blurTimer: null,
		}
	},

	beforeUnmount() {
		clearTimeout(this.blurTimer)
	},

	mounted() {
		this.loadRecentHandles()
	},

	methods: {
		loadRecentHandles() {
			this.recentHandles = getRecentBlueskyHandles()
		},

		onInput(event) {
			this.$emit('update:modelValue', event.target.value)
			this.updateSuggestions()
		},

		onFocus() {
			clearTimeout(this.blurTimer)
			this.loadRecentHandles()
			this.updateSuggestions()
		},

		onBlur() {
			this.blurTimer = setTimeout(() => {
				this.showSuggestions = false
				this.activeIndex = -1
				const normalized = normalizeBlueskyHandle(this.modelValue)
				if (normalized && normalized !== this.modelValue) {
					this.$emit('update:modelValue', normalized)
				}
			}, 150)
		},

		updateSuggestions() {
			const query = this.modelValue.trim().toLowerCase()
			this.recentHandles = getRecentBlueskyHandles().filter((handle) =>
				query ? handle.toLowerCase().includes(query) : true
			)
			this.showSuggestions = this.recentHandles.length > 0
			this.activeIndex = this.recentHandles.length > 0 ? 0 : -1
		},

		selectRecent(handle) {
			this.$emit('update:modelValue', handle)
			this.showSuggestions = false
			this.activeIndex = -1
		},

		clearRecent() {
			clearRecentBlueskyHandles()
			this.recentHandles = []
			this.showSuggestions = false
			this.activeIndex = -1
		},

		onKeydown(event) {
			if (!this.showSuggestions || this.recentHandles.length === 0) {
				if (event.key === 'Enter') {
					const normalized = normalizeBlueskyHandle(this.modelValue)
					if (normalized && normalized !== this.modelValue) {
						this.$emit('update:modelValue', normalized)
					}
				}
				return
			}

			if (event.key === 'ArrowDown') {
				event.preventDefault()
				this.activeIndex = Math.min(this.activeIndex + 1, this.recentHandles.length - 1)
				return
			}

			if (event.key === 'ArrowUp') {
				event.preventDefault()
				this.activeIndex = Math.max(this.activeIndex - 1, 0)
				return
			}

			if (event.key === 'Enter' && this.activeIndex >= 0) {
				event.preventDefault()
				this.selectRecent(this.recentHandles[this.activeIndex])
				return
			}

			if (event.key === 'Escape') {
				this.showSuggestions = false
				this.activeIndex = -1
			}
		},
	},
})
</script>
