import { httpFetch } from '../http.ts'
import { type DayCount, toActivityDays } from './levels.ts'
import type { ActivityMonth, MonthlyActivityProvider } from './types.ts'

const USER_AGENT = 'universal-activitymap'

/** Tangled's public bobbin (appview) API, see https://tangled.org/docs/api/bobbin/ */
const BOBBIN_URL = 'https://api.tangled.org/xrpc'

/** Bobbin caps `getProfileActivity` at 12 calendar months, the current month included. */
const ACTIVITY_MONTHS = 12

/** Page size for the handle typeahead; the exact handle is usually the first hit. */
const TYPEAHEAD_LIMIT = 10

/** One calendar month from `org.tangled.actor.getProfileActivity` (only the fields used here). */
export interface BobbinActivityMonth {
	/** Month start as an ISO timestamp, e.g. `2026-10-01T00:00:00.000000Z`. */
	start: string
	/** Commits pushed in that month. */
	commits: number
}

interface ProfileActivityResponse {
	months: BobbinActivityMonth[]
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
 * Keeps each monthly total exactly once and fills omitted months with zero commits.
 * @param months - bobbin activity months, in any order
 * @param today - last date to include as `YYYY-MM-DD` (UTC)
 * @param windowMonths - calendar months to cover, the current month included
 * @returns monthly totals and levels sorted ascending, without gaps
 */
export const toActivityMonths = (
	months: BobbinActivityMonth[],
	today: string,
	windowMonths: number = ACTIVITY_MONTHS,
): ActivityMonth[] => {
	const commitsByMonth = new Map(months.map((m) => [m.start.slice(0, 7), m.commits]))
	const cursor = new Date(`${today.slice(0, 7)}-01`)
	cursor.setUTCMonth(cursor.getUTCMonth() - (windowMonths - 1))

	const counts: DayCount[] = []
	for (let i = 0; i < windowMonths; i++) {
		const date = cursor.toISOString().slice(0, 7)
		counts.push({ date, count: commitsByMonth.get(date) ?? 0 })
		cursor.setUTCMonth(cursor.getUTCMonth() + 1)
	}
	return toActivityDays(counts).map(({ date, level }) => ({
		month: date,
		commits: commitsByMonth.get(date) ?? 0,
		level,
	}))
}

/**
 * Fetches the last 12 months of tangled commit activity from bobbin.
 * Bobbin only exposes monthly totals; daily dates cannot be recovered from them.
 * @param actor - tangled handle (e.g. `frytg.digital`) or DID
 * @returns monthly totals sorted ascending, empty when no activity was found
 * @throws when bobbin responds with a non-2xx status
 */
const fetchTangledStats = async (actor: string): Promise<ActivityMonth[]> => {
	const did = await resolveDid(actor)
	if (!did) return []

	const { months } = await queryBobbin<ProfileActivityResponse>('org.tangled.actor.getProfileActivity', {
		actor: did,
		months: String(ACTIVITY_MONTHS),
	})

	// unknown DIDs answer with no months at all; keep that as "no data" instead of a blank year
	if (months.length === 0) return []

	const today = new Date().toISOString().slice(0, 10)
	return toActivityMonths(months, today)
}

export const tangledProvider: MonthlyActivityProvider = {
	name: 'tangled',
	granularity: 'month',
	fetchStats: fetchTangledStats,
}
