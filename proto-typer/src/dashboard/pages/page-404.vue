<template>
	<div class="index">
		<div class="text-center my-5">
			<h1 class="mt-4 mb-4 text-center lowercase">Error 404 :(</h1>
			<router-link :to="{ name: 'index' }" class="button my-link mt-4 inline-block">Back home</router-link>
		</div>
	</div>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
	name: 'page-404',
})
</script>
