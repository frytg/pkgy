<template>
  <div class="max-w-2xl w-full mx-auto px-4 pt-8 pb-12">
    <p class="m-0 text-xs uppercase tracking-widest text-gray/70">Social</p>
    <h1 class="mt-1 mb-2 text-2xl font-bold lowercase">Accounts</h1>
    <p class="m-0 text-sm text-gray/80">
      Connect social profiles to use the deck and compose.
    </p>

    <privacy-note class="mt-6" />

    <div class="mt-8 flex flex-col gap-6">
      <section class="border border-greeny/25 p-4">
        <h2 class="mt-0 mb-3 text-lg font-bold">Bluesky</h2>
        <p
          v-if="connections.bluesky?.connected"
          class="m-0 text-sm text-gray/80"
        >
          Connected as {{ connections.bluesky.handle }} (<span
            class="font-mono text-gray/50"
            >{{ connections.bluesky.did }}</span
          >)
        </p>
        <div v-else class="flex flex-col gap-3">
          <p v-if="blueskyError" class="m-0 text-sm text-red">
            {{ blueskyError }}
          </p>
          <bluesky-handle-input v-model="blueskyHandle" />
          <p class="m-0 text-xs lowercase text-gray/70">
            your handle is your identity on the ATmosphere — for example
            you.bsky.social or a custom domain on your own PDS. need an account?
            <a
              :href="euroskyAccountsUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="m-0"
            >
              create one at eurosky </a
            >.
          </p>
          <button
            type="button"
            class="button my-link w-fit"
            :class="!canConnectBluesky && 'pointer-events-none opacity-50'"
            :disabled="blueskyConnecting"
            @click="onBlueskyConnectClick"
          >
            {{ blueskyConnecting ? "Redirecting…" : "Connect Bluesky" }}
          </button>
        </div>
        <a
          v-if="connections.bluesky?.connected"
          href="#"
          class="button my-link mt-3 inline-block"
          @click.prevent="onBlueskyDisconnect"
        >
          Disconnect
        </a>
      </section>

      <section class="border border-greeny/25 p-4">
        <h2 class="mt-0 mb-3 text-lg font-bold">Mastodon</h2>
        <p
          v-if="connections.mastodon?.connected"
          class="m-0 text-sm text-gray/80"
        >
          Connected as @{{ connections.mastodon.acct }}@{{
            connections.mastodon.instance
          }}
        </p>
        <div v-else class="flex flex-col gap-3">
          <p v-if="mastodonError" class="m-0 text-sm text-red">
            {{ mastodonError }}
          </p>
          <mastodon-instance-input
            v-model="mastodonInstance"
            @validation-change="onMastodonValidationChange"
          />
          <p class="m-0 text-xs lowercase text-gray/70">
            enter the hostname of your mastodon instance (the server where your
            account lives). don't have one?
            <a
              :href="instancesSocialUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="m-0"
            >
              find an instance </a
            >.
          </p>
          <a
            :href="mastodonAuthUrl"
            class="button my-link w-fit"
            :class="!canConnectMastodon && 'pointer-events-none opacity-50'"
            @click="onMastodonConnectClick"
          >
            Connect Mastodon
          </a>
        </div>
        <a
          v-if="connections.mastodon?.connected"
          href="/auth/mastodon/disconnect"
          class="button my-link mt-3 inline-block"
        >
          Disconnect
        </a>
        <p
          v-if="mastodonRevokeUrl"
          class="m-0 mt-2 text-sm lowercase text-gray/70"
        >
          <a
            :href="mastodonRevokeUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="m-0"
          >
            revoke access on mastodon
          </a>
        </p>
      </section>
    </div>
  </div>
</template>

<script>
import { defineComponent } from 'vue'

import BlueskyHandleInput from '../components/bluesky-handle-input.vue'
import { EUROSKY_ACCOUNTS_URL, INSTANCES_SOCIAL_URL } from '../../constants.ts'
import MastodonInstanceInput from '../components/mastodon-instance-input.vue'
import PrivacyNote from '../components/privacy-note.vue'
import { isValidBlueskyHandle, normalizeBlueskyHandle } from '../utils/bluesky-handle.ts'
import { mastodonAuthErrorMessage, normalizeMastodonInstance } from '../utils/mastodon-instance.ts'
import {
	addRecentBlueskyHandle,
	addRecentMastodonInstance,
	getRecentBlueskyHandles,
	getRecentMastodonInstances,
} from '../utils/recent-accounts.ts'
import { startBlueskySignIn } from '../utils/bluesky-oauth.ts'
import { disconnectBluesky } from '../utils/bluesky-api.ts'
import { fetchConnections } from '../utils/connections.ts'

const blueskyAuthErrorMessage = (code) => {
	const messages = {
		'bluesky-authorize-failed': 'Could not start Bluesky sign-in.',
		'failed-bluesky-auth': 'Bluesky sign-in failed. Try again.',
	}
	return messages[code] || 'Bluesky connection failed.'
}

export default defineComponent({
	name: 'accounts-page',

	components: {
		BlueskyHandleInput,
		MastodonInstanceInput,
		PrivacyNote,
	},

	data: () => ({
		euroskyAccountsUrl: EUROSKY_ACCOUNTS_URL,
		instancesSocialUrl: INSTANCES_SOCIAL_URL,
		connections: {
			bluesky: { connected: false },
			mastodon: { connected: false },
		},
		blueskyHandle: '',
		blueskyError: null,
		blueskyConnecting: false,
		mastodonInstance: '',
		mastodonError: null,
		mastodonInstanceValid: false,
		mastodonInstanceChecking: false,
	}),

	computed: {
		normalizedBlueskyHandle() {
			return normalizeBlueskyHandle(this.blueskyHandle)
		},

		canConnectBluesky() {
			const handle = this.normalizedBlueskyHandle
			return Boolean(handle && isValidBlueskyHandle(handle))
		},

		normalizedMastodonInstance() {
			return normalizeMastodonInstance(this.mastodonInstance)
		},

		canConnectMastodon() {
			return this.mastodonInstanceValid && !this.mastodonInstanceChecking
		},

		mastodonAuthUrl() {
			const instance = this.normalizedMastodonInstance
			if (!instance) return '/auth/mastodon/authorize'
			return `/auth/mastodon/authorize?instance=${encodeURIComponent(instance)}`
		},

		mastodonRevokeUrl() {
			const instance = this.connections.mastodon?.instance
			if (!this.connections.mastodon?.connected || !instance) return null
			return `https://${instance}/oauth/authorized_applications`
		},
	},

	async mounted() {
		this.prefillRecentAccounts()
		this.readAuthErrorsFromRoute()
		await this.loadConnections()
	},

	methods: {
		prefillRecentAccounts() {
			const [recentBluesky] = getRecentBlueskyHandles()
			if (recentBluesky) {
				this.blueskyHandle = recentBluesky
			}

			const [recentMastodon] = getRecentMastodonInstances()
			if (recentMastodon) {
				this.mastodonInstance = recentMastodon
			}
		},

		onMastodonValidationChange({ valid, checking }) {
			this.mastodonInstanceValid = valid
			this.mastodonInstanceChecking = checking
		},

		readAuthErrorsFromRoute() {
			const errorCode = this.$route.query.error
			if (typeof errorCode !== 'string') return

			const mastodonMessage = mastodonAuthErrorMessage(errorCode)
			if (mastodonMessage !== 'Connection failed.') {
				this.mastodonError = mastodonMessage
			} else {
				this.blueskyError = blueskyAuthErrorMessage(errorCode)
			}

			this.$router.replace({
				query: { ...this.$route.query, error: undefined },
			})
		},

		async onBlueskyConnectClick() {
			if (!this.canConnectBluesky) {
				this.blueskyError = this.normalizedBlueskyHandle
					? 'Enter a valid handle (for example you.bsky.social).'
					: 'Enter your Bluesky handle to connect.'
				return
			}

			addRecentBlueskyHandle(this.normalizedBlueskyHandle)
			this.blueskyError = null
			this.blueskyConnecting = true

			try {
				await startBlueskySignIn(this.normalizedBlueskyHandle)
			} catch {
				this.blueskyConnecting = false
				this.blueskyError = 'Could not start Bluesky sign-in.'
			}
		},

		onMastodonConnectClick(event) {
			if (!this.canConnectMastodon) {
				event.preventDefault()
				if (this.mastodonInstanceChecking) {
					this.mastodonError = 'Checking instance…'
				} else if (this.normalizedMastodonInstance) {
					this.mastodonError =
						this.mastodonInstanceValid === false
							? 'That hostname is not a reachable Mastodon instance.'
							: 'Enter a valid instance hostname (for example mastodon.social).'
				} else {
					this.mastodonError = 'Enter a Mastodon instance hostname to connect.'
				}
			} else {
				addRecentMastodonInstance(this.normalizedMastodonInstance)
				this.mastodonError = null
			}
		},

		async loadConnections() {
			this.connections = await fetchConnections()
		},

		async onBlueskyDisconnect() {
			try {
				await disconnectBluesky()
				this.connections = {
					...this.connections,
					bluesky: { connected: false },
				}
			} catch {
				this.blueskyError = 'Could not disconnect Bluesky.'
			}
		},
	},
})
</script>
