import accountsPage from './pages/accounts.vue'
import blueskyCallbackPage from './pages/bluesky-callback.vue'
import blueskyPage from './pages/bluesky.vue'
import indexPage from './pages/index.vue'
import mastodonPage from './pages/mastodon.vue'
import page404Page from './pages/page-404.vue'
import socialComposePage from './pages/social-compose.vue'
import socialDeckPage from './pages/social-deck.vue'

export const routes = [
	{
		path: '/',
		name: 'index',
		component: indexPage,
		meta: {
			isWideLayout: true,
		},
	},
	{
		path: '/accounts',
		name: 'accounts',
		component: accountsPage,
	},
	{
		path: '/auth/bluesky/callback',
		name: 'bluesky-callback',
		component: blueskyCallbackPage,
	},
	{
		path: '/bluesky',
		name: 'bluesky',
		component: blueskyPage,
	},
	{
		path: '/social/compose',
		name: 'social-compose',
		component: socialComposePage,
	},
	{
		path: '/social/deck',
		name: 'social-deck',
		component: socialDeckPage,
		meta: {
			isWideLayout: true,
		},
	},
	{
		path: '/mastodon',
		name: 'mastodon',
		component: mastodonPage,
	},
	{
		path: '/:pathMatch(.*)*',
		name: 'page404',
		component: page404Page,
	},
]
