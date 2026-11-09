import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { httpFetch } from '../http.ts'
import { createApp } from '../app.ts'
import { tangledProvider } from './tangled.ts'

const ISO_MONTH = /^\d{4}-\d{2}$/

describe('tangledProvider (integration, hits api.tangled.org)', () => {
	it('fetches real monthly activity for frytg.digital', async () => {
		const months = await tangledProvider.fetchStats('frytg.digital')

		// bobbin covers the last 12 calendar months up to today
		assert.equal(months.length, 12)

		const currentMonth = new Date().toISOString().slice(0, 7)
		for (const month of months) {
			assert.match(month.month, ISO_MONTH)
			assert.ok(month.month <= currentMonth, `future month leaked into results: ${month.month}`)
			assert.ok(month.level >= 0 && month.level <= 4, `level out of range: ${month.level}`)
			assert.ok(Number.isInteger(month.commits) && month.commits >= 0)
		}

		const sorted = [...months].sort((a, b) => a.month.localeCompare(b.month))
		assert.deepEqual(months, sorted, 'months are not sorted ascending')

		// the profile has commits in the last year, so at least some days must be active
		assert.ok(
			months.some((month) => month.commits > 0 && month.level > 0),
			'expected at least one active month',
		)
	})

	it('matches SVG and JSON monthly totals against the live upstream response', { timeout: 20000 }, async () => {
		const lookup = await httpFetch(
			'https://api.tangled.org/xrpc/org.tangled.actor.searchActorsTypeahead?q=frytg.digital&limit=10',
		)
		assert.ok(lookup.ok)
		const { actors } = (await lookup.json()) as { actors: { did: string; handle: string }[] }
		const actor = actors.find((item) => item.handle === 'frytg.digital')
		assert.ok(actor)
		const upstream = await httpFetch(
			`https://api.tangled.org/xrpc/org.tangled.actor.getProfileActivity?actor=${encodeURIComponent(actor.did)}&months=12`,
		)
		assert.ok(upstream.ok)
		const raw = (await upstream.json()) as { months: { start: string; commits: number }[] }
		const app = createApp()
		const jsonResponse = await app.request('/data/tangled/frytg.digital')
		assert.equal(jsonResponse.status, 200)
		const months = (await jsonResponse.json()) as { month: string; commits: number; level: number }[]
		assert.equal(months.length, 12)
		for (const month of months) {
			const original = raw.months.find((item) => item.start.startsWith(month.month))
			assert.equal(month.commits, original?.commits ?? 0, month.month)
		}
		const svgResponse = await app.request('/tangled/frytg.digital/default-auto')
		assert.equal(svgResponse.status, 200)
		const svg = await svgResponse.text()
		assert.equal(svg.match(/<rect /g)?.length, 12)
		for (const month of months) {
			assert.ok(svg.includes(`data-month="${month.month}" data-count="${month.commits}"`))
		}
		assert.ok(!svg.includes('data-date='))
	})

	it('returns no months for a nonexistent handle (bobbin typeahead finds no exact match)', async () => {
		const months = await tangledProvider.fetchStats('this-handle-does-not-exist-zzz123.invalid')
		assert.deepEqual(months, [])
	})
})
