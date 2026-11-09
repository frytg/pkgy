import assert from 'node:assert/strict'
import { after, describe, it } from 'node:test'
import { setHttpFetch } from '../http.ts'
import { monthsToDayCounts, tangledProvider } from './tangled.ts'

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

describe('monthsToDayCounts', () => {
	it('gives every day of a month that month’s total, sorted ascending', () => {
		const days = monthsToDayCounts(
			[
				{ start: '2026-03-01T00:00:00.000000Z', commits: 4 },
				{ start: '2026-02-01T00:00:00.000000Z', commits: 2 },
			],
			'2026-03-31',
			2,
		)
		assert.equal(days.length, 28 + 31)
		assert.deepEqual(days[0], { date: '2026-02-01', count: 2 })
		assert.deepEqual(days.at(-1), { date: '2026-03-31', count: 4 })
	})

	it('stops the current month at today', () => {
		const days = monthsToDayCounts([{ start: '2026-11-01T00:00:00.000000Z', commits: 9 }], '2026-11-09', 1)
		assert.equal(days.length, 9)
		assert.equal(days.at(-1)?.date, '2026-11-09')
	})

	it('fills months bobbin left out with zeros, so the window has no gaps', () => {
		// window Dec 2025 – Feb 2026 crosses a year boundary; only January has activity
		const days = monthsToDayCounts([{ start: '2026-01-01T00:00:00.000000Z', commits: 3 }], '2026-02-28', 3)
		assert.equal(days.length, 31 + 31 + 28)
		assert.deepEqual(days[0], { date: '2025-12-01', count: 0 })
		assert.deepEqual(days[31], { date: '2026-01-01', count: 3 })
		assert.deepEqual(days.at(-1), { date: '2026-02-28', count: 0 })
	})

	it('covers 12 months by default', () => {
		const days = monthsToDayCounts([], '2026-11-09')
		assert.equal(days[0]?.date, '2025-12-01')
		assert.equal(days.at(-1)?.date, '2026-11-09')
	})
})

describe('tangledProvider (stubbed bobbin)', () => {
	after(() => setHttpFetch(globalThis.fetch.bind(globalThis)))

	it('resolves a handle to its DID and fetches 12 months of activity', async () => {
		// 4 commits -> quartile bucket size 1 -> every day of the current month lands on level 4
		const { stub, requested } = stubBobbin({ 'acme.example': DID }, 4)
		setHttpFetch(stub)

		const days = await tangledProvider.fetchStats('@Acme.example')

		const activity = requested.find((u) => u.pathname.endsWith('getProfileActivity'))
		assert.equal(activity?.searchParams.get('actor'), DID)
		assert.equal(activity?.searchParams.get('months'), '12')

		const currentMonth = new Date().toISOString().slice(0, 7)
		for (const day of days) {
			assert.equal(day.level, day.date.startsWith(currentMonth) ? 4 : 0, `unexpected level on ${day.date}`)
		}
	})

	it('skips the typeahead when given a DID', async () => {
		const { stub, requested } = stubBobbin({}, 1)
		setHttpFetch(stub)

		await tangledProvider.fetchStats(DID)

		assert.ok(!requested.some((u) => u.pathname.endsWith('searchActorsTypeahead')))
	})

	it('returns no days when bobbin has no activity months for the DID', async () => {
		const stub: typeof globalThis.fetch = async () => Response.json({ months: [], truncated: false })
		setHttpFetch(stub)

		assert.deepEqual(await tangledProvider.fetchStats(DID), [])
	})

	it('returns no days when no account has that exact handle', async () => {
		const { stub, requested } = stubBobbin({ 'acme.example.other': DID }, 5)
		setHttpFetch(stub)

		assert.deepEqual(await tangledProvider.fetchStats('acme.example'), [])
		assert.ok(!requested.some((u) => u.pathname.endsWith('getProfileActivity')))
	})
})
