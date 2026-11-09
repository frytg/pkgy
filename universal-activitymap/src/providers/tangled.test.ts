import assert from 'node:assert/strict'
import { after, describe, it } from 'node:test'
import { setHttpFetch } from '../http.ts'
import { tangledProvider, toActivityMonths } from './tangled.ts'
import { createApp } from '../app.ts'

const DID = 'did:plc:acme0000000000000000000'

/**
 * Builds a fetch stub that answers bobbin queries from fixed fixtures and records requested URLs.
 * @param handles - handle → DID pairs the typeahead knows
 * @param commits - commits for the current UTC month
 * @returns the stub and the list of requested URLs
 */
const stubBobbin = (handles: Record<string, string>, commits: number) => {
	const requested: URL[] = []
	const monthStart = `${new Date().toISOString().slice(0, 7)}-01T00:00:00.000000Z`

	const stub: typeof globalThis.fetch = async (input) => {
		const url = new URL(String(input))
		requested.push(url)
		if (url.pathname.endsWith('/org.tangled.actor.searchActorsTypeahead')) {
			const actors = Object.entries(handles).map(([handle, did]) => ({ handle, did }))
			return Response.json({ actors })
		}
		if (url.pathname.endsWith('/org.tangled.actor.getProfileActivity')) {
			return Response.json({ months: [{ start: monthStart, commits }], truncated: false })
		}
		return new Response('not found', { status: 404 })
	}

	return { stub, requested }
}

describe('toActivityMonths', () => {
	it('keeps monthly totals exactly once, sorted ascending', () => {
		const months = toActivityMonths(
			[
				{ start: '2026-03-01T00:00:00.000000Z', commits: 4 },
				{ start: '2026-02-01T00:00:00.000000Z', commits: 2 },
			],
			'2026-03-31',
			2,
		)
		assert.deepEqual(months, [
			{ month: '2026-02', commits: 2, level: 2 },
			{ month: '2026-03', commits: 4, level: 4 },
		])
		assert.equal(
			months.reduce((sum, month) => sum + month.commits, 0),
			6,
		)
	})

	it('keeps the current month-to-date total without extrapolating', () => {
		const months = toActivityMonths([{ start: '2026-11-01T00:00:00.000000Z', commits: 9 }], '2026-11-09', 1)
		assert.deepEqual(months, [{ month: '2026-11', commits: 9, level: 3 }])
	})

	it('fills months bobbin left out with zeros, so the window has no gaps', () => {
		// window Dec 2025 – Feb 2026 crosses a year boundary; only January has activity
		const months = toActivityMonths([{ start: '2026-01-01T00:00:00.000000Z', commits: 3 }], '2026-02-28', 3)
		assert.deepEqual(months, [
			{ month: '2025-12', commits: 0, level: 0 },
			{ month: '2026-01', commits: 3, level: 3 },
			{ month: '2026-02', commits: 0, level: 0 },
		])
	})

	it('covers 12 months by default', () => {
		const months = toActivityMonths([], '2026-11-09')
		assert.equal(months.length, 12)
		assert.equal(months[0]?.month, '2025-12')
		assert.equal(months.at(-1)?.month, '2026-11')
		assert.ok(months.every((month) => month.commits === 0 && month.level === 0))
	})

	it('excludes out-of-window months from totals and intensity levels', () => {
		const months = toActivityMonths(
			[
				{ start: '2023-12-01T00:00:00Z', commits: 1000 },
				{ start: '2024-02-01T00:00:00Z', commits: 4 },
				{ start: '2024-03-01T00:00:00Z', commits: 1000 },
			],
			'2024-02-29',
			2,
		)
		assert.deepEqual(months, [
			{ month: '2024-01', commits: 0, level: 0 },
			{ month: '2024-02', commits: 4, level: 4 },
		])
	})
})

describe('tangledProvider (stubbed bobbin)', () => {
	after(() => setHttpFetch(globalThis.fetch.bind(globalThis)))

	it('resolves a handle to its DID and fetches 12 months of activity', async () => {
		// Four commits appear once, in the current month, rather than once per day.
		const { stub, requested } = stubBobbin({ 'acme.example': DID }, 4)
		setHttpFetch(stub)

		const months = await tangledProvider.fetchStats('@Acme.example')

		const activity = requested.find((u) => u.pathname.endsWith('getProfileActivity'))
		assert.equal(activity?.searchParams.get('actor'), DID)
		assert.equal(activity?.searchParams.get('months'), '12')

		const currentMonth = new Date().toISOString().slice(0, 7)
		assert.equal(months.length, 12)
		assert.equal(
			months.reduce((sum, month) => sum + month.commits, 0),
			4,
		)
		for (const month of months) {
			assert.equal(month.level, month.month === currentMonth ? 4 : 0, `unexpected level on ${month.month}`)
		}
	})

	it('serves honest monthly SVG and JSON through the actual app routes', async () => {
		const { stub } = stubBobbin({ 'acme.example': DID }, 2)
		setHttpFetch(stub)
		const app = createApp()
		const svgResponse = await app.request('/tangled/acme.example/default-auto?style=round')
		assert.equal(svgResponse.status, 200)
		const svg = await svgResponse.text()
		assert.equal(svg.match(/<rect /g)?.length, 12)
		assert.ok(svg.includes('Monthly commits'))
		assert.ok(!svg.includes('data-date='))
		assert.ok(!svg.includes('>Mon</text>'))
		assert.ok(svg.includes('data-count="2"'))
		assert.ok(svg.includes('rx="5" ry="5"'))
		assert.ok(svg.includes('prefers-color-scheme: dark'))

		const jsonResponse = await app.request('/data/tangled/acme.example')
		assert.equal(jsonResponse.status, 200)
		const data = await jsonResponse.json()
		assert.deepEqual(data, await tangledProvider.fetchStats('acme.example'))
		assert.equal(jsonResponse.headers.get('cache-control'), 'public, max-age=3600')
	})

	it('slices monthly charts by months, without changing their levels', async () => {
		const { stub } = stubBobbin({ 'acme.example': DID }, 4)
		setHttpFetch(stub)
		const response = await createApp().request('/tangled/acme.example?months=1')
		assert.equal(response.status, 200)
		const svg = await response.text()
		assert.equal(svg.match(/<rect /g)?.length, 1)
		assert.ok(svg.includes('data-level="4"'))
		assert.ok(svg.includes(`data-month="${new Date().toISOString().slice(0, 7)}"`))
	})

	it('rejects weekly slicing and invalid monthly windows before making requests', async () => {
		const { stub, requested } = stubBobbin({}, 4)
		setHttpFetch(stub)
		const app = createApp()
		for (const query of ['weeks=4', 'months=0', 'months=13', 'months=1.5', 'months=2junk', 'months=']) {
			const response = await app.request(`/tangled/acme.example?${query}`)
			assert.equal(response.status, 400, query)
		}
		assert.equal(requested.length, 0)
	})

	it('returns 404 for unknown actors on both routes and 502 for upstream failures', async () => {
		const { stub } = stubBobbin({}, 0)
		setHttpFetch(stub)
		const app = createApp()
		for (const path of ['/tangled/acme.example', '/data/tangled/acme.example']) {
			assert.equal((await app.request(path)).status, 404)
		}
		setHttpFetch(async () => new Response('unavailable', { status: 503 }))
		for (const path of ['/tangled/acme.example', '/data/tangled/acme.example']) {
			assert.equal((await app.request(path)).status, 502)
		}
	})

	it('skips the typeahead when given a DID', async () => {
		const { stub, requested } = stubBobbin({}, 1)
		setHttpFetch(stub)

		await tangledProvider.fetchStats(DID)

		assert.ok(!requested.some((u) => u.pathname.endsWith('searchActorsTypeahead')))
	})

	it('returns no months when bobbin has no activity months for the DID', async () => {
		const stub: typeof globalThis.fetch = async () => Response.json({ months: [], truncated: false })
		setHttpFetch(stub)

		assert.deepEqual(await tangledProvider.fetchStats(DID), [])
	})

	it('returns no months when no account has that exact handle', async () => {
		const { stub, requested } = stubBobbin({ 'acme.example.other': DID }, 5)
		setHttpFetch(stub)

		assert.deepEqual(await tangledProvider.fetchStats('acme.example'), [])
		assert.ok(!requested.some((u) => u.pathname.endsWith('getProfileActivity')))
	})
})
