import { httpFetch } from '../http.ts'
import { type DayCount, toActivityDays } from './levels.ts'
import type { ActivityDay, ActivityProvider } from './types.ts'

const USER_AGENT = 'universal-activitymap'

/** Tangled's public bobbin (appview) API, see https://tangled.org/docs/api/bobbin/ */
const BOBBIN_URL = 'https://api.tangled.org/xrpc'

/** Bobbin caps `getProfileActivity` at 12 calendar months, the current month included. */
const ACTIVITY_MONTHS = 12

/** Page size for the handle typeahead; the exact handle is usually the first hit. */
const TYPEAHEAD_LIMIT = 10

/** One calendar month from `org.tangled.actor.getProfileActivity` (only the fields used here). */
export interface ActivityMonth {
	/** Month start as an ISO timestamp, e.g. `2026-10-01T00:00:00.000000Z`. */
	start: string
	/** Commits pushed in that month. */
	commits: number
}

interface ProfileActivityResponse {
	months: ActivityMonth[]
}

interface TypeaheadResponse {
	actors: { did: string; handle: string }[]
}

/**
 * Calls a bobbin XRPC query and parses the JSON body.
 * @param method - XRPC method NSID, e.g. `org.tangled.actor.getProfileActivity`
 * @param params - query parameters
 * @returns parsed response body
 * @throws when bobbin responds with a non-2xx status
 */
const queryBobbin = async <T>(method: string, params: Record<string, string>): Promise<T> => {
	const url = `${BOBBIN_URL}/${method}?${new URLSearchParams(params)}`
	const response = await httpFetch(url, { headers: { 'user-agent': USER_AGENT } })
	if (!response.ok) {
		throw new Error(`failed loading data from tangled: ${url} -> ${response.status}`)
	}
	return (await response.json()) as T
}

/**
 * Resolves a tangled handle to its DID via bobbin's typeahead (exact, case-insensitive match).
 * DIDs pass through unchanged, since `getProfileActivity` only accepts DIDs.
 * @param actor - handle (optionally `@`-prefixed) or DID
 * @returns the DID, or `undefined` when no tangled account has that handle
 */
const resolveDid = async (actor: string): Promise<string | undefined> => {
	if (actor.startsWith('did:')) return actor

	const handle = actor.replace(/^@/, '').toLowerCase()
	const { actors } = await queryBobbin<TypeaheadResponse>('org.tangled.actor.searchActorsTypeahead', {
		q: handle,
		limit: String(TYPEAHEAD_LIMIT),
	})
	return actors.find((a) => a.handle.toLowerCase() === handle)?.did
}

/**
 * Spreads monthly commit totals over every day of a gap-free window of calendar months ending
 * today, so each day carries its month's total. Bobbin leaves out months without activity, and
 * the SVG grid places days by index, so those months are filled with zero counts.
 * @param months - bobbin activity months, in any order
 * @param today - last date to include as `YYYY-MM-DD` (UTC)
 * @param windowMonths - calendar months to cover, the current month included
 * @returns per-day counts sorted ascending by date, without gaps
 */
export const monthsToDayCounts = (
	months: ActivityMonth[],
	today: string,
	windowMonths: number = ACTIVITY_MONTHS,
): DayCount[] => {
	const commitsByMonth = new Map(months.map((m) => [m.start.slice(0, 7), m.commits]))
	const cursor = new Date(`${today.slice(0, 7)}-01`)
	cursor.setUTCMonth(cursor.getUTCMonth() - (windowMonths - 1))

	const days: DayCount[] = []
	for (let date = cursor.toISOString().slice(0, 10); date <= today; date = cursor.toISOString().slice(0, 10)) {
		days.push({ date, count: commitsByMonth.get(date.slice(0, 7)) ?? 0 })
		cursor.setUTCDate(cursor.getUTCDate() + 1)
	}
	return days
}

/**
 * Fetches the last 12 months of tangled commit activity from bobbin.
 * Bobbin only exposes monthly totals, so every day of a month shares that month's level.
 * @param actor - tangled handle (e.g. `frytg.digital`) or DID
 * @returns days sorted ascending by date, empty for unknown actors
 * @throws when bobbin responds with a non-2xx status
 */
const fetchTangledStats = async (actor: string): Promise<ActivityDay[]> => {
	const did = await resolveDid(actor)
	if (!did) return []

	const { months } = await queryBobbin<ProfileActivityResponse>('org.tangled.actor.getProfileActivity', {
		actor: did,
		months: String(ACTIVITY_MONTHS),
	})

	// unknown DIDs answer with no months at all; keep that as "no data" instead of a blank year
	if (months.length === 0) return []

	const today = new Date().toISOString().slice(0, 10)
	return toActivityDays(monthsToDayCounts(months, today))
}

export const tangledProvider: ActivityProvider = {
	name: 'tangled',
	fetchStats: fetchTangledStats,
}
