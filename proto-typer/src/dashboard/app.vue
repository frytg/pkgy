<template>
	<div class="m-0 flex min-h-dvh flex-col" v-if="isPageReady && config">
		<navigation class="flex justify-center" v-if="!$route.meta?.hideNavigation" />

		<router-view
			class="mx-auto my-3 md:my-5 flex-1 px-2 lg:px-5"
			:class="{
				'max-w-full': $route.meta?.isWideLayout,
				'max-w-(--breakpoint-2xl)': !$route.meta?.isWideLayout,
			}"
		></router-view>

		<app-footer />
	</div>

	<div v-else class="w-full h-full flex flex-col items-center justify-center gap-8 p-8">
		<h3 class="text-center">Loading…</h3>
	</div>
</template>

<script>
import axios from 'axios'
import { defineComponent } from 'vue'

import AppFooter from './components/app-footer.vue'
import Navigation from './components/navigation.vue'

import './style/index.css'

export default defineComponent({
	name: 'ProtoTyperApp',

	components: {
		AppFooter,
		Navigation,
	},

	data: () => ({
		config: null,
		isPageReady: false,
	}),

	async mounted() {
		setTimeout(() => {
			const error = this.$route.query.error
			if (!error || this.$route.name === 'accounts') return
			window.alert(error)
		}, 1e3)

		await this.fetchConfig()
	},

	methods: {
		async fetchConfig() {
			try {
				const response = await axios.get(`/ext-api/config?path=${encodeURIComponent(this.$route.path)}`)
				this.config = response.data
				this.isPageReady = true
			} catch {
				this.isPageReady = true
			}
		},
	},
})
</script>
