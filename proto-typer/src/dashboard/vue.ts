import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'

import App from './app.vue'
import { routes } from './vue-routes.ts'

const router = createRouter({
	history: createWebHistory(),
	routes,
})

createApp(App).use(router).mount('#dashboard-mount')
