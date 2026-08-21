import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import { html } from '@hono/hono/html'

import config from '../config.ts'

const { title, useHmr, assets } = config

const source = 'vue-index'
const VUE_FILE_PATH = 'src/dashboard/vue.ts'

export default (c: Context) => {
	try {
		return c.html(
			html`<html lang="en" class="dark">
	<head>
		<title>${title}</title>
		<meta charset="utf-8" />
		<meta name="referrer" content="same-origin" />
		<meta http-equiv="X-UA-Compatible" content="IE=edge" />
		<meta name="viewport" content="width=device-width,initial-scale=1" />

		${
			useHmr
				? html`<script type="module" src="http://localhost:5173/dist/${VUE_FILE_PATH}"></script>`
				: html`<link rel="stylesheet" href="/dist/${assets['style.css'].file}" />
				<script type="module" src="/dist/${assets[VUE_FILE_PATH].file}"></script>`
		}

		<meta name="mobile-web-app-capable" content="yes" />
		<meta name="apple-mobile-web-app-status-bar-style" content="default" />
		<meta name="apple-mobile-web-app-title" content=${title} />
		<meta name="theme-color" content="#181D16" />
	</head>
	<body>
		<div id="dashboard-mount" />
	</body>
</html>`,
			200,
			{ 'Content-Type': 'text/html' }
		)
	} catch (error) {
		logger.error({ message: 'vue index failed', source, error })
		return c.text('Server error in vue-index', 500)
	}
}
