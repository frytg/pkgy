import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { renderChart } from './svg.ts'
import { THEMES } from './themes.ts'

const theme = THEMES.default ?? { cells: [] }

describe('renderChart', () => {
	it('renders an svg with one rect per day', () => {
		const days = [
			{ date: '2025-01-05', level: 0 },
			{ date: '2025-01-06', level: 2 },
			{ date: '2025-01-07', level: 4 },
		]
		const svg = renderChart(days, theme)

		assert.ok(svg.startsWith('<svg'))
		assert.ok(svg.endsWith('</svg>'))
		assert.equal(svg.match(/<rect /g)?.length, 3)
		assert.ok(svg.includes('data-date="2025-01-06"'))
	})

	it('puts each day in its weekday row, even when the window does not start on a Sunday', () => {
		// 2025-12-01 is a Monday (row 1), 2025-12-07 the following Sunday (row 0 of the next column)
		const days = Array.from({ length: 7 }, (_, i) => ({ date: `2025-12-0${i + 1}`, level: 1 }))
		const svg = renderChart(days, theme)

		/**
		 * Reads a cell's position from the rendered svg.
		 * @param date - cell date
		 * @returns x/y attributes of the cell
		 */
		const position = (date: string) => {
			const match = new RegExp(`<rect x="(\\d+)" y="(\\d+)"[^>]*data-date="${date}"`).exec(svg)
			return { x: Number(match?.[1]), y: Number(match?.[2]) }
		}

		const monday = position('2025-12-01')
		const tuesday = position('2025-12-02')
		const sunday = position('2025-12-07')
		assert.equal(monday.y, 20 + 12, 'Monday belongs in row 1')
		assert.equal(tuesday.y, 20 + 24, 'Tuesday belongs in row 2')
		assert.equal(sunday.y, 20, 'Sunday belongs in row 0')
		assert.equal(sunday.x, monday.x + 12, 'Sunday starts the next week column')
	})

	it('renders no style block for static themes', () => {
		const svg = renderChart([{ date: '2025-01-06', level: 1 }], theme)
		assert.ok(!svg.includes('<style>'))
	})

	it('maps levels onto theme colors with clamping', () => {
		const svg = renderChart([{ date: '2025-01-06', level: 99 }], theme)
		assert.ok(svg.includes(`fill:${theme.cells[4]}`))
	})

	it('renders weekday and month labels', () => {
		const svg = renderChart([{ date: '2025-03-01', level: 1 }], theme)
		assert.ok(svg.includes('>Mon</text>'))
		assert.ok(svg.includes('>Mar</text>'))
	})

	describe('auto themes', () => {
		it('embeds a prefers-color-scheme override per level', () => {
			const auto = THEMES['default-auto']
			assert.ok(auto?.dark)
			const svg = renderChart([{ date: '2025-01-06', level: 2 }], auto)

			assert.ok(svg.includes('<style>@media (prefers-color-scheme: dark) {'))
			for (const [i, color] of auto.dark.cells.entries()) {
				assert.ok(svg.includes(`rect[data-level="${i}"]{fill:${color} !important;}`))
			}
			assert.ok(svg.includes(`text{fill:${auto.dark.text} !important;}`))
		})

		it('keeps the light colors inline so light mode is unaffected', () => {
			const auto = THEMES['default-auto']
			assert.ok(auto?.dark)
			const svg = renderChart([{ date: '2025-01-06', level: 2 }], auto)
			assert.ok(svg.includes(`style="fill:${auto.cells[2]};"`))
		})

		it('gives every auto theme a dark override', () => {
			for (const name of ['default-auto', 'bluesky-auto', 'mastodon-auto']) {
				assert.ok(THEMES[name]?.dark, `${name} should have a dark block`)
			}
		})
	})

	describe('styles', () => {
		it('defaults to the rounded rect (rx=2)', () => {
			const svg = renderChart([{ date: '2025-01-06', level: 1 }], theme)
			assert.ok(svg.includes('rx="2" ry="2"'))
		})

		it('renders square corners with style=square', () => {
			const svg = renderChart([{ date: '2025-01-06', level: 1 }], theme, { style: 'square' })
			assert.ok(svg.includes('rx="0" ry="0"'))
		})

		it('renders fully rounded corners with style=round', () => {
			const svg = renderChart([{ date: '2025-01-06', level: 1 }], theme, { style: 'round' })
			assert.ok(svg.includes('rx="5" ry="5"'))
		})
	})
})
