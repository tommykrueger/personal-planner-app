import { describe, expect, it } from 'vitest'
import { addMonths, isCalendarMonth, monthGrid, weekdayIndex } from './date'

describe('Kalenderdaten', () => {
  it('beginnt die Woche am Montag', () => {
    expect(weekdayIndex('2027-01-04')).toBe(0)
    expect(weekdayIndex('2027-01-10')).toBe(6)
  })

  it('füllt Monate über den Jahreswechsel zu vollen Wochen auf', () => {
    const grid = monthGrid('2027-01')
    expect(grid[0]?.[0]).toBe('2026-12-28')
    expect(grid.at(-1)?.[6]).toBe('2027-01-31')
    expect(monthGrid('2026-12').at(-1)?.[6]).toBe('2027-01-03')
  })

  it.each([
    ['2027-02', 28, 4],
    ['2028-02', 29, 5],
    ['2100-02', 28, 4],
    ['2027-04', 30, 5],
    ['2027-08', 31, 6],
  ])('zeigt für %s genau %i Monatstage in %i Wochen', (month, days, weeks) => {
    const grid = monthGrid(month)
    const dates = grid.flat()

    expect(grid).toHaveLength(weeks)
    expect(grid.every((week) => week.length === 7)).toBe(true)
    expect(new Set(dates).size).toBe(dates.length)
    expect(dates.filter((date) => date.startsWith(month))).toHaveLength(days)
  })

  it('wechselt Monate über Jahresgrenzen', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(isCalendarMonth('2027-12')).toBe(true)
    expect(isCalendarMonth('2027-13')).toBe(false)
  })
})
