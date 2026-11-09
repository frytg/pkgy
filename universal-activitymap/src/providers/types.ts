/**
 * A single day of activity, normalized across providers.
 */
export interface ActivityDay {
	/** ISO date in `YYYY-MM-DD` format. */
	date: string
	/** Intensity bucket from 0 (none) to 4 (max), mapped onto the theme colors. */
	level: number
}

/**
 * A source of activity data (github, gitlab, strava, ...).
 * Providers are registered in `src/providers/index.ts` and get a router mounted at `/<name>`.
 */
export interface DailyActivityProvider {
	/** URL path segment and registry key, e.g. `github`. */
	name: string
	/** Daily is the default for existing providers. */
	granularity?: 'day'
	/**
	 * Fetches and normalizes activity stats for a user.
	 * @param username - provider-specific user identifier
	 * @returns days sorted ascending by date
	 */
	fetchStats: (username: string) => Promise<ActivityDay[]>
}

/** A calendar month's measured commit total, not an estimate of daily activity. */
export interface ActivityMonth {
	/** UTC calendar month in `YYYY-MM` format. */
	month: string
	/** Actual commits reported for this month, month-to-date for the current month. */
	commits: number
	/** Intensity bucket from 0 (none) to 4 (max). */
	level: number
}

/** A provider whose source only supports monthly commit totals. */
export interface MonthlyActivityProvider {
	name: string
	granularity: 'month'
	/**
	 * Fetches monthly totals without inventing daily activity.
	 * @param username - provider-specific user identifier
	 * @returns months sorted ascending
	 */
	fetchStats: (username: string) => Promise<ActivityMonth[]>
}

/** Providers declare their source granularity so routers select the correct chart. */
export type ActivityProvider = DailyActivityProvider | MonthlyActivityProvider
