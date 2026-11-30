import { useState } from 'react'
import { addDays, fromKey, shortDate, todayKey } from '../dates'
import {
  bests,
  fmtMiles,
  formatPace,
  formatRunTime,
  paceByDay,
  paceOf,
  parseDuration,
  runsBetween,
  sortRuns,
  totals,
  weekStart,
  weeklyMiles,
  weekStreak,
} from '../runs'
import { actions, useAppState } from '../store'
import type { Point } from '../trends'
import type { Run } from '../types'
import { BarChart, LineChart } from './Charts'
import { Icon } from './Icon'
import { GoalEditor } from './GoalEditor'

const ranges = [
  { id: '1M', days: 30 },
  { id: '3M', days: 91 },
  { id: '1Y', days: 365 },
  { id: 'All', days: 0 },
] as const
type Range = (typeof ranges)[number]

const LIST_ROWS = 8

/** Pace axis ticks land on clock-friendly steps: 10s, 15s, 30s, 1 min, 2 min. */
const paceStep = (rough: number) => [10, 15, 30, 60, 120, 300].find((s) => s >= rough) ?? 600

const longDate = (key: string) =>
  fromKey(key).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })

/** Average of the last `n` values up to each point, to smooth out easy-day vs hard-day swings. */
function rolling(points: Point[], n = 5): Point[] {
  return points.map((p, i) => {
    const vals = points.slice(Math.max(0, i - n + 1), i + 1).map((x) => x.value!)
    return { key: p.key, value: vals.reduce((a, b) => a + b, 0) / vals.length }
  })
}

export function Runs() {
  const state = useAppState()
  const runs = state.runs
  const [range, setRange] = useState<Range>(ranges[1])
  const [editing, setEditing] = useState<Run | null>(null)
  const [showAll, setShowAll] = useState(false)

  const today = todayKey()
  const sorted = sortRuns(runs)
  const earliest = sorted.at(-1)?.date ?? today
  const start = range.days ? addDays(today, -(range.days - 1)) : earliest
  const inRange = runsBetween(runs, start, today)
  const sum = totals(inRange)
  const thisWeek = totals(runsBetween(runs, weekStart(today), today))
  const weekGoal = state.goals.weeklyMiles
  const weekly = weeklyMiles(runs, start)
  const pacePts = paceByDay(runs, start)
  const paceTrend = rolling(pacePts)
  const best = bests(runs)
  const streak = weekStreak(runs)

  const half = Math.floor(inRange.length / 2)
  const byDate = sortRuns(inRange).reverse()
  const earlyPace = half >= 2 ? totals(byDate.slice(0, half)).pace : undefined
  const latePace = half >= 2 ? totals(byDate.slice(-half)).pace : undefined
  const paceDelta = earlyPace !== undefined && latePace !== undefined ? latePace - earlyPace : undefined

  return (
    <>
      <RunForm key={editing?.id ?? 'new'} run={editing} onDone={() => setEditing(null)} />

      {runs.length === 0 ? (
        <p className="muted empty">Log your first run above and your mileage, pace trends and personal bests will show up here.</p>
      ) : (
        <>
          <section className="card metric runs">
            <div className="metric-head">
              <span className="metric-icon"><Icon name="run" size={18} /></span>
              <h3>This week</h3>
              <GoalEditor
                label="Weekly goal"
                value={weekGoal}
                suffix="mi"
                decimal
                onSave={(v) => actions.setGoals({ weeklyMiles: v })}
              />
            </div>
            <div className="metric-stats">
              <div className="big-stat">
                <strong>{fmtMiles(thisWeek.miles)}</strong>
                <span>{weekGoal ? `of ${fmtMiles(weekGoal)} mi` : 'miles'}</span>
              </div>
              {streak > 1 && (
                <span className="chip neutral"><Icon name="flame" size={12} /> {streak}-week streak</span>
              )}
            </div>
            {weekGoal ? (
              <div className="progress run-progress">
                <div style={{ width: `${Math.min(100, (thisWeek.miles / weekGoal) * 100)}%` }} />
              </div>
            ) : null}
            <div className="pace-strip">
              <div><strong>{thisWeek.count}</strong><span>{thisWeek.count === 1 ? 'run' : 'runs'}</span></div>
              <div><strong>{thisWeek.seconds ? formatRunTime(thisWeek.seconds) : '—'}</strong><span>time</span></div>
              <div><strong>{thisWeek.pace ? formatPace(thisWeek.pace) : '—'}</strong><span>avg pace /mi</span></div>
            </div>
          </section>

          <div className="segmented range">
            {ranges.map((r) => (
              <button key={r.id} className={range.id === r.id ? 'active' : ''} onClick={() => setRange(r)}>
                {r.id}
              </button>
            ))}
          </div>

          <section className="card">
            <div className="stat-grid">
              <div><strong>{fmtMiles(sum.miles)}</strong><span>miles</span></div>
              <div><strong>{sum.count}</strong><span>{sum.count === 1 ? 'run' : 'runs'}</span></div>
              <div><strong>{sum.pace ? formatPace(sum.pace) : '—'}</strong><span>avg pace /mi</span></div>
              <div><strong>{sum.seconds ? formatRunTime(sum.seconds) : '—'}</strong><span>total time</span></div>
              <div><strong>{sum.count ? fmtMiles(sum.miles / sum.count) : '—'}</strong><span>avg run (mi)</span></div>
              <div><strong>{weekly.length ? fmtMiles(sum.miles / weekly.length) : '—'}</strong><span>mi per week</span></div>
            </div>
          </section>

          <section className="card metric runs">
            <div className="metric-head">
              <span className="metric-icon"><Icon name="chart" size={18} /></span>
              <h3>Weekly mileage</h3>
            </div>
            <BarChart
              points={weekly}
              goal={weekGoal}
              color="var(--run)"
              format={(v) => `${fmtMiles(v)} mi`}
              axisFormat={(v) => `${v}`}
              dateLabel={(key) => `Week of ${shortDate(key)}`}
              emptyText="No runs in this range"
            />
            <p className="muted small">Each bar is one week, Monday to Sunday.{weekGoal ? ' Solid bars hit your weekly goal.' : ''}</p>
          </section>

          <section className="card metric runs">
            <div className="metric-head">
              <span className="metric-icon"><Icon name="timer" size={18} /></span>
              <h3>Pace</h3>
              {paceDelta !== undefined && Math.abs(paceDelta) >= 1 && (
                <span className={`chip ${paceDelta < 0 ? 'down' : 'up'}`}>
                  {paceDelta < 0 ? '▼' : '▲'} {formatPace(Math.abs(paceDelta))} {paceDelta < 0 ? 'faster' : 'slower'}
                </span>
              )}
            </div>
            <LineChart
              points={pacePts}
              trend={paceTrend}
              color="var(--run)"
              format={(v) => `${formatPace(v)} /mi`}
              axisFormat={formatPace}
              stepFor={paceStep}
              emptyText="No runs in this range"
            />
            <p className="muted small">
              Dots are your pace on each run; the line is the average of your last 5. Lower is faster.
              {paceDelta !== undefined && ' The chip compares your recent runs to earlier ones in this range.'}
            </p>
          </section>

          <section className="card">
            <h3>Personal bests</h3>
            <div className="bests">
              {best.fastest && (
                <div className="best">
                  <span className="best-icon"><Icon name="flame" size={16} /></span>
                  <div>
                    <strong>{formatPace(paceOf(best.fastest))} /mi</strong>
                    <span>Fastest pace · {fmtMiles(best.fastest.miles)} mi on {shortDate(best.fastest.date)}</span>
                  </div>
                </div>
              )}
              {best.longest && (
                <div className="best">
                  <span className="best-icon"><Icon name="trend" size={16} /></span>
                  <div>
                    <strong>{fmtMiles(best.longest.miles)} mi</strong>
                    <span>Longest run · {formatRunTime(best.longest.seconds)} on {shortDate(best.longest.date)}</span>
                  </div>
                </div>
              )}
              {best.bestWeek && (
                <div className="best">
                  <span className="best-icon"><Icon name="calendar" size={16} /></span>
                  <div>
                    <strong>{fmtMiles(best.bestWeek.miles)} mi</strong>
                    <span>Biggest week · week of {shortDate(best.bestWeek.start)}</span>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="card">
            <h3>All runs</h3>
            <div className="table-wrap">
              <table className="log-table run-table">
                <thead>
                  <tr>
                    <th className="sticky">Date</th>
                    <th>Miles</th>
                    <th>Time</th>
                    <th>Pace</th>
                  </tr>
                </thead>
                <tbody>
                  {(showAll ? sorted : sorted.slice(0, LIST_ROWS)).map((r) => (
                    <tr
                      key={r.id}
                      className={`run-row ${editing?.id === r.id ? 'selected' : ''} ${r.id === best.fastest?.id || r.id === best.longest?.id ? 'pb' : ''}`}
                      onClick={() => {
                        setEditing(r)
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      }}
                    >
                      <th className="sticky date-cell">
                        {shortDate(r.date)}
                        {r.note && <span className="run-note">{r.note}</span>}
                      </th>
                      <td><strong>{fmtMiles(r.miles)}</strong></td>
                      <td>{formatRunTime(r.seconds)}</td>
                      <td className={r.id === best.fastest?.id ? 'best' : ''}><strong>{formatPace(paceOf(r))}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-foot">
              <span className="muted small">Tap a run to edit or delete it.</span>
              {sorted.length > LIST_ROWS && (
                <button className="link small" onClick={() => setShowAll(!showAll)}>
                  {showAll ? 'Show less' : `Show all ${sorted.length}`}
                </button>
              )}
            </div>
          </section>
        </>
      )}
    </>
  )
}

function RunForm({ run, onDone }: { run: Run | null; onDone: () => void }) {
  const today = todayKey()
  const [date, setDate] = useState(run?.date ?? today)
  const [miles, setMiles] = useState(run ? String(run.miles) : '')
  const [time, setTime] = useState(run ? formatRunTime(run.seconds) : '')
  const [note, setNote] = useState(run?.note ?? '')
  const [saved, setSaved] = useState(false)
  const [tried, setTried] = useState(false)

  const mi = parseFloat(miles)
  const validMiles = Number.isFinite(mi) && mi > 0 && mi < 200
  const seconds = parseDuration(time)
  const pace = validMiles && seconds ? seconds / mi : undefined
  const canSave = validMiles && !!seconds && !!date && date <= today

  const save = () => {
    setTried(true)
    if (!canSave) return
    actions.saveRun({ id: run?.id, date, miles: Math.round(mi * 100) / 100, seconds: seconds!, note: note.trim() || undefined })
    if (run) return onDone()
    setMiles('')
    setTime('')
    setNote('')
    setTried(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 1600)
  }

  return (
    <section className={`card run-form ${run ? 'editing' : ''}`}>
      <div className="block-head">
        <h3>{run ? 'Edit run' : 'Log a run'}</h3>
        <input
          className="date-input"
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Run date"
        />
      </div>
      <div className="log-fields">
        <label className="log-field run">
          <span><Icon name="run" size={16} /> Distance</span>
          <div className="input-suffix">
            <input inputMode="decimal" placeholder="3.1" value={miles} onChange={(e) => setMiles(e.target.value)} />
            <em>mi</em>
          </div>
        </label>
        <label className="log-field run">
          <span><Icon name="timer" size={16} /> Time</span>
          <div className="input-suffix">
            <input inputMode="text" placeholder="28:30" value={time} onChange={(e) => setTime(e.target.value)} />
            <em>{time && !time.includes(':') && seconds ? 'min' : ''}</em>
          </div>
        </label>
      </div>
      <div className={`pace-preview ${pace ? 'ready' : ''}`}>
        {pace ? (
          <>
            <span className="pace-label">Avg pace</span>
            <strong>{formatPace(pace)}<em> /mi</em></strong>
            <span className="muted">{(mi / (seconds! / 3600)).toFixed(1)} mph · {formatRunTime(seconds!)}</span>
          </>
        ) : (
          <span className="muted small">
            Enter time as minutes:seconds (28:30), hours:minutes:seconds (1:05:30), or just minutes (45).
          </span>
        )}
      </div>
      {tried && !canSave && (
        <p className="form-error small">
          {!validMiles ? 'Enter the distance in miles.' : !seconds ? 'Enter a time like 28:30.' : 'Pick a date that isn’t in the future.'}
        </p>
      )}
      <input placeholder="Note (optional), e.g. easy run, hills, race" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="row">
        <button className={`btn grow ${saved ? 'saved' : ''}`} onClick={save}>
          {saved ? <><Icon name="check" size={18} /> Saved</> : run ? 'Save changes' : 'Save run'}
        </button>
        {run && (
          <>
            <button className="btn ghost" onClick={onDone}>Cancel</button>
            <button
              className="btn ghost danger"
              onClick={() => {
                if (!confirm(`Delete your ${fmtMiles(run.miles)} mi run from ${longDate(run.date)}?`)) return
                actions.deleteRun(run.id)
                onDone()
              }}
            >
              Delete
            </button>
          </>
        )}
      </div>
    </section>
  )
}