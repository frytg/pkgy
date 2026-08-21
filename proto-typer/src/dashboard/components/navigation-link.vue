<template>
	<button
		ref="link"
		type="button"
		class="tag my-link font-bold m-0 lowercase"
		@click="$router.push({ name: target })"
		:class="{
			'my-active': $route.name === target,
			'shrink-0 whitespace-nowrap snap-start': nowrap,
			relative: badge,
		}"
	>
		<slot></slot>
		<span
			v-if="badge"
			class="absolute -top-1.5 -right-1 min-w-4 h-4 px-0.5 text-[10px] leading-4 font-bold text-dark-greeny bg-yellow rounded-full text-center pointer-events-none"
			aria-hidden="true"
		>
			{{ badge > 99 ? '99+' : badge }}
		</span>
	</button>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
	name: 'navigation-link',

	props: {
		target: {
			type: String,
			required: true,
		},
		nowrap: {
			type: Boolean,
			default: false,
		},
		badge: {
			type: Number,
			default: undefined,
		},
	},

	watch: {
		'$route.name'() {
			this.scrollIfActive()
		},
	},

	mounted() {
		this.scrollIfActive()
	},

	methods: {
		scrollIfActive() {
			if (this.$route.name !== this.target) return
			this.$refs.link?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
		},
	},
})
</script>
