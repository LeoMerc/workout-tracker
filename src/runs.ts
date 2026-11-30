import { addDays, dayRange, fromKey, toKey, todayKey } from './dates'
import type { Point } from './trends'
import type { Run } from './types'

/**
 * Parses a run time. "32:15" is minutes:seconds, "1:05:30" is hours:minutes:seconds,
 * and a plain number like "45" or "45.5" is minutes.
 */
export function parseDuration(text: string): number | undefined {
  const t = text.trim()
  if (!t) return undefined
  if (/^\d+(\.\d+)?$/.test(t)) {
    const min = parseFloat(t)
    return min > 0 ? Math.round(min * 60) : undefined
  }
  const parts = t.split(':')
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return undefined
  const nums = parts.map(Number)
  if (nums.slice(1).some((n) => n >= 60)) return undefined
  const [h, m, s] = nums.length === 3 ? nums : [0, ...nums]
  const total = h * 3600 + m * 60 + s
  return total > 0 ? total : undefined
}

/** "1:05:30" or "32:15". */
export function formatRunTime(seconds: number): string {
  const s = Math.round(seconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** Seconds per mile as "9:42". */
export function formatPace(secPerMile: number): string {
  const s = Math.round(secPerMile)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export const paceOf = (r: Pick<Run, 'miles' | 'seconds'>) => r.seconds / r.miles

export const fmtMiles = (mi: number) => String(Number(mi.toFixed(mi >= 100 ? 0 : mi >= 10 ? 1 : 2)))

/** Most recent first. */
export const sortRuns = (runs: Run[]) =>
  [...runs].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))

/** Monday of the week containing `key`. */
export function weekStart(key: string): string {
  const d = fromKey(key)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return toKey(d)
}

export function runsBetween(runs: Run[], start: string, end: string): Run[] {
  return runs.filter((r) => r.date >= start && r.date <= end)
}

export interface RunTotals {
  count: number
  miles: number
  seconds: number
  /** Overall pace: total time ÷ total miles, so long runs count for more than short ones. */
  pace?: number
}

export function totals(runs: Run[]): RunTotals {
  const miles = runs.reduce((n, r) => n + r.miles, 0)
  const seconds = runs.reduce((n, r) => n + r.seconds, 0)
  return { count: runs.length, miles, seconds, pace: miles > 0 ? seconds / miles : undefined }
}

/** Miles per week (Monday to Sunday) from the week containing `start` through the current week. */
export function weeklyMiles(runs: Run[], start: string, end = todayKey()): Point[] {
  const points: Point[] = []
  for (let w = weekStart(start); w <= end; w = addDays(w, 7)) {
    const miles = runsBetween(runs, w, addDays(w, 6)).reduce((n, r) => n + r.miles, 0)
    points.push({ key: w, value: miles })
  }
  return points
}

/** One point per day you ran, with that day's overall pace. */
export function paceByDay(runs: Run[], start: string, end = todayKey()): Point[] {
  const inRange = runsBetween(runs, start, end)
  return dayRange(start, end).flatMap((key): Point[] => {
    const day = inRange.filter((r) => r.date === key)
    return day.length ? [{ key, value: totals(day).pace }] : []
  })
}

export interface Bests {
  fastest?: Run
  longest?: Run
  bestWeek?: { start: string; miles: number }
}

export function bests(runs: Run[]): Bests {
  if (!runs.length) return {}
  const fastest = runs.reduce((a, b) => (paceOf(b) < paceOf(a) ? b : a))
  const longest = runs.reduce((a, b) => (b.miles > a.miles ? b : a))
  const weeks = new Map<string, number>()
  for (const r of runs) weeks.set(weekStart(r.date), (weeks.get(weekStart(r.date)) ?? 0) + r.miles)
  const [start, miles] = [...weeks].reduce((a, b) => (b[1] > a[1] ? b : a))
  return { fastest, longest, bestWeek: { start, miles } }
}

/** Consecutive weeks with at least one run, ending this week (or last week, if you haven't run yet this week). */
export function weekStreak(runs: Run[]): number {
  const weeks = new Set(runs.map((r) => weekStart(r.date)))
  let w = weekStart(todayKey())
  if (!weeks.has(w)) w = addDays(w, -7)
  let streak = 0
  while (weeks.has(w)) {
    streak++
    w = addDays(w, -7)
  }
  return streak
}
