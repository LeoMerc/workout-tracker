import { useState } from 'react'
import { addDays, toKey, todayKey } from '../dates'
import { blockDuration, dayLabel, plural, weekLabel } from '../format'
import { getProgram, getSessionDay } from '../programs'
import { getProgress, isDayDone, useAppState } from '../store'
import { latest, trendChange } from '../trends'
import { fmtMiles, formatPace, paceOf, weekStart as runWeekStart, runsBetween, sortRuns, totals } from '../runs'
import type { Baseline, Day, Tab, TrackView } from '../types'
import { BaselineCard } from './BaselineCard'
import { Ring } from './Charts'
import { DailyLog } from './DailyLog'
import { DayActions } from './DayActions'
import { DayContent } from './DayContent'
import { Icon } from './Icon'

const routineDays = [
  { label: 'Push', tone: 'push' },
  { label: 'Pull', tone: 'pull' },
  { label: 'Legs', tone: 'legs' },
  { label: 'Cardio + Core', tone: 'core' },
]

function dayMeta(day: Day): string {
  if (day.kind === 'rest') return 'Recovery'
  if (day.kind === 'strength') {
    const exercises = plural(day.exercises.length, 'exercise')
    const minutes = day.blocks?.find((block) => block.cardioMinutes)?.cardioMinutes
    return minutes ? `${exercises} · ${minutes[0]}–${minutes[1]} min cardio` : exercises
  }
  if (day.kind === 'circuit') return `${day.exercises[0]?.sets ?? 0} rounds · ${plural(day.exercises.length, 'exercise')}`
  const secs = (day.blocks ?? []).reduce((sum, b) => sum + blockDuration(b), 0)
  return secs ? `${Math.round(secs / 60)} min on the clock` : plural(day.blocks?.length ?? 0, 'part')
}

export function Today({ onOpenSession, onGoTo }: {
  onOpenSession: () => void
  onGoTo: (tab: Tab, trackView?: TrackView) => void
}) {
  const state = useAppState()
  const [now] = useState(() => new Date())
  const program = getProgram(state.activeProgramId)
  const { week, day } = getProgress(state, program.id)
  const weekDef = program.weeks[week]
  const dayDef = weekDef.days[day]
  const isWeeklyRoutine = program.id === 'push-pull-legs'

  const active = state.sessions.find((s) => s.id === state.activeSessionId && !s.finishedAt)
  const activeProgram = active && getProgram(active.programId)
  const activeDay = active && getSessionDay(active)
  const scheduledWorkoutActive = active?.programId === program.id && active.week === week && active.day === day

  const workoutDays = program.weeks.flatMap((w, wi) =>
    w.days.map((d, di) => ({ d, wi, di })).filter(({ d }) => d.kind !== 'rest'),
  )
  const doneDays = workoutDays.filter(({ wi, di }) => isDayDone(state, program.id, wi, di))
  const doneCount = doneDays.length
  const allDone = doneCount === workoutDays.length

  const today = todayKey()
  const weight = latest(state.daily, 'weight')
  const weekChange = trendChange(state.daily, 7)
  const steps = state.daily[today]?.steps ?? 0
  const stepGoal = state.goals.steps ?? 0
  const weekStart = addDays(today, -6)
  const workoutsThisWeek = state.sessions.filter(
    (s) =>
      s.finishedAt &&
      !s.skipped &&
      getProgram(s.programId).weeks[s.week]?.days[s.day]?.kind !== 'rest' &&
      toKey(new Date(s.finishedAt)) >= weekStart,
  ).length
  const runWeek = totals(runsBetween(state.runs, runWeekStart(today), today))
  const lastRun = sortRuns(state.runs)[0]

  return (
    <>
      <header className="page-head today-head">
        <h1>Today</h1>
        <time className="today-date" dateTime={toKey(now)}>
          {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </time>
      </header>

      {activeDay && activeProgram && !scheduledWorkoutActive && (
        <button type="button" className="resume-banner" onClick={onOpenSession}>
          <span className="resume-icon"><Icon name="play" size={16} /></span>
          <span className="resume-text">
            <strong>Workout in progress</strong>
            <span>{activeDay.title} · {activeProgram.name}</span>
          </span>
          <Icon name="chevron" size={20} />
        </button>
      )}

      <div className={`today-plan${isWeeklyRoutine ? ' has-routine' : ''}`}>
        <section className="hero" aria-labelledby="today-workout-heading">
          <div className="hero-top">
            <span className="hero-icon">
              <Icon name={program.usesBaseline ? 'bike' : 'dumbbell'} size={22} />
            </span>
            <p className="hero-eyebrow">{scheduledWorkoutActive ? 'Workout in progress' : 'Up next'}</p>
            <span className="hero-day">
              {!isWeeklyRoutine && `${weekLabel(weekDef, week)} · `}{dayLabel(dayDef, day)}
              {dayDef.optional && ' · Optional'}
            </span>
          </div>
          <div className="hero-copy">
            <h2 id="today-workout-heading" className="hero-title">{dayDef.title}</h2>
            <p className="hero-meta">{!isWeeklyRoutine && `${program.name} · `}{dayMeta(dayDef)}</p>
            {allDone && <p className="hero-meta">You finished every workout in this program.</p>}
          </div>
          <div className="hero-footer">
            <DayActions programId={program.id} week={week} dayIdx={day} day={dayDef} onOpenSession={onOpenSession} />
            <div className="hero-progress">
              <span>{doneCount} of {workoutDays.length} complete</span>
              <progress value={doneCount} max={workoutDays.length} aria-label="Workout program progress" />
            </div>
          </div>
        </section>

        {isWeeklyRoutine ? (
          <WeeklyRoutine
            programId={program.id}
            week={week}
            days={weekDef.days}
            nextDay={day}
            doneDays={doneDays.filter(({ wi }) => wi === week).map(({ di }) => di)}
            baseline={state.baseline}
            onOpenSession={onOpenSession}
          />
        ) : dayDef.kind !== 'rest' && (
          <details className="card preview">
            <summary>
              <span>See the workout</span>
              <Icon name="chevron" size={18} className="summary-chevron" />
            </summary>
            <DayContent day={dayDef} baseline={state.baseline} />
          </details>
        )}
      </div>

      <section className="today-activity" aria-labelledby="today-activity-heading">
        <h2 id="today-activity-heading">Activity</h2>
        <div className="tiles">
          <button type="button" className="tile weight" onClick={() => onGoTo('track', 'body')}>
            <span className="tile-label">
              <span className="tile-icon"><Icon name="scale" size={17} /></span>
              Weight
            </span>
            <strong>{weight?.value !== undefined ? weight.value.toFixed(1) : '—'}</strong>
            <span className="tile-sub">
              {weekChange === undefined
                ? (weight?.value === undefined ? 'Log weight' : state.settings.unit)
                : `${weekChange > 0 ? '+' : ''}${weekChange.toFixed(1)} ${state.settings.unit} this week`}
            </span>
          </button>
          <button type="button" className="tile steps" onClick={() => onGoTo('track', 'body')}>
            <span className="tile-label">
              <Ring value={steps} max={stepGoal} size={30} stroke={2.5} color="var(--steps)">
                <Icon name="steps" size={14} />
              </Ring>
              Steps
            </span>
            <strong>{steps.toLocaleString()}</strong>
            <span className="tile-sub">{stepGoal ? `of ${stepGoal.toLocaleString()} today` : 'Today'}</span>
          </button>
          <button type="button" className="tile workouts" onClick={() => onGoTo('history')}>
            <span className="tile-label">
              <span className="tile-icon"><Icon name="dumbbell" size={17} /></span>
              Workouts
            </span>
            <strong>{workoutsThisWeek}</strong>
            <span className="tile-sub">Last 7 days</span>
          </button>
        </div>
      </section>

      <button type="button" className="run-card" onClick={() => onGoTo('track', 'runs')}>
        <span className="run-card-icon"><Icon name="run" size={22} /></span>
        <span className="run-card-text">
          <strong>{runWeek.count ? `${fmtMiles(runWeek.miles)} mi this week` : 'Running'}</strong>
          <span>
            {lastRun
              ? `Last run: ${fmtMiles(lastRun.miles)} mi at ${formatPace(paceOf(lastRun))} /mi`
              : 'Mileage and pace'}
          </span>
        </span>
        <span className="run-card-cta"><Icon name="plus" size={16} /> Log run</span>
      </button>

      <DailyLog />

      {program.usesBaseline && <BaselineCard />}
    </>
  )
}

function WeeklyRoutine({
  programId,
  week,
  days,
  nextDay,
  doneDays,
  baseline,
  onOpenSession,
}: {
  programId: string
  week: number
  days: Day[]
  nextDay: number
  doneDays: number[]
  baseline: Baseline
  onOpenSession: () => void
}) {
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const preview = selectedDay === null ? undefined : days[selectedDay]

  return (
    <section className="card weekly-routine" aria-labelledby="weekly-routine-heading">
      <div className="weekly-routine-head">
        <h2 id="weekly-routine-heading">Weekly routine</h2>
      </div>
      <div className="weekly-routine-days">
        {days.map((workout, index) => {
          const { label, tone } = routineDays[index] ?? { label: workout.title }
          const next = index === nextDay
          const done = doneDays.includes(index)
          const status = [next && 'Next', done && 'Done'].filter(Boolean).join(' · ')
          return (
            <button
              type="button"
              className="weekly-routine-day"
              key={workout.id}
              data-tone={tone}
              data-next={next || undefined}
              data-done={done || undefined}
              aria-controls="weekly-routine-preview"
              aria-expanded={selectedDay === index}
              onClick={() => setSelectedDay(selectedDay === index ? null : index)}
            >
              <span className="weekly-routine-dot" aria-hidden="true" />
              <span className="weekly-routine-label">{label}</span>
              <span className="weekly-routine-status">{status || dayLabel(workout, index)}</span>
            </button>
          )
        })}
      </div>
      <div id="weekly-routine-preview" className={preview ? 'weekly-routine-preview' : undefined} hidden={!preview}>
        {preview && selectedDay !== null && (
          <>
            <div className="weekly-routine-preview-head">
              <h3>{preview.title}</h3>
            </div>
            <DayContent day={preview} baseline={baseline} />
            {selectedDay !== nextDay && (
              <DayActions programId={programId} week={week} dayIdx={selectedDay} day={preview} onOpenSession={onOpenSession} />
            )}
          </>
        )}
      </div>
    </section>
  )
}
