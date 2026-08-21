import { resolve } from 'node:path'
import process from 'node:process'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const isLocal = process.env.IS_LOCAL === 'true'
const baseHost = isLocal ? 'http://localhost:5173' : ''

export default defineConfig({
	base: `${baseHost}/dist/`,

	build: {
		target: 'baseline-widely-available',
		outDir: './dist/',
		emptyOutDir: true,
		assetsDir: 'assets',
		assetsInlineLimit: 64,
		publicDir: '/dist',
		manifest: 'manifest.json',
		sourcemap: isLocal,
		chunkSizeWarningLimit: 2000,
		cssCodeSplit: false,
		rollupOptions: {
			input: resolve(import.meta.dirname, './src/dashboard/vue.ts'),
		},
	},

	devSourcemap: isLocal,

	plugins: [tailwindcss(), vue()],
})
