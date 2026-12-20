import { useSyncExternalStore } from 'react'
import { formatClock } from './format'
import { getProgram, getSessionDay, programs } from './programs'
import { resetSetTiming } from './timer'
import type { AppState, Baseline, DailyEntry, Exercise, LogField, Run, Session, SetEntry, Unit } from './types'

const STORAGE_KEY = 'workout-tracker:v1'

function defaultState(): AppState {
  return {
    version: 2,
    activeProgramId: programs[0].id,
    progress: {},
    sessions: [],
    baseline: {},
    daily: {},
    goals: { steps: 10000 },
    runs: [],
    settings: { unit: 'lb' },
  }
}

type SavedState = Omit<AppState, 'version'> & { version: 1 | 2 }

function isSavedState(value: unknown): value is SavedState {
  const v = value as SavedState
  return !!v && (v.version === 1 || v.version === 2) && Array.isArray(v.sessions) && typeof v.progress === 'object'
}

function restore(saved: SavedState): AppState {
  const defaults = defaultState()
  return {
    ...defaults,
    ...saved,
    version: defaults.version,
    activeProgramId: saved.version === 1 ? defaults.activeProgramId : saved.activeProgramId,
  }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (isSavedState(parsed)) return restore(parsed)
    }
  } catch {
    // Corrupt storage falls through to a fresh state.
  }
  return defaultState()
}

let state = load()
const listeners = new Set<() => void>()

function setState(next: AppState) {
  state = next
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

function update(fn: (s: AppState) => AppState) {
  setState(fn(state))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, () => state)
}

const emptySet = (): SetEntry => ({ weight: '', value: '', done: false })

function patchSession(id: string, fn: (s: Session) => Session) {
  update((s) => ({ ...s, sessions: s.sessions.map((x) => (x.id === id ? fn(x) : x)) }))
}

function saveCardioTime(session: Session, now: number): Session {
  const timer = session.cardioTimer
  if (!timer) return session
  const elapsed = Math.floor((now - timer.startedAt) / 1000)
  const seconds = Math.max(0, Math.min(elapsed, timer.targetSeconds))
  return {
    ...session,
    cardioTimer: undefined,
    results: { ...session.results, time: formatClock(seconds) },
  }
}

export function getProgress(s: AppState, programId: string) {
  return s.progress[programId] ?? { week: 0, day: 0 }
}

export function nextPosition(programId: string, week: number, day: number) {
  const program = getProgram(programId)
  if (day + 1 < program.weeks[week].days.length) return { week, day: day + 1 }
  if (week + 1 < program.weeks.length) return { week: week + 1, day: 0 }
  if (program.repeat) return { week: 0, day: 0 }
  return { week, day }
}

export const actions = {
  startSession(programId: string, week: number, day: number, exercises?: Exercise[]): string {
    const active = state.sessions.find((x) => x.id === state.activeSessionId && !x.finishedAt)
    if (active && active.programId === programId && active.week === week && active.day === day) {
      return active.id
    }
    resetSetTiming()
    const dayDef = getProgram(programId).weeks[week].days[day]
    const session: Session = {
      id: crypto.randomUUID(),
      programId,
      week,
      day,
      dayRevision: dayDef.revision,
      exercises,
      startedAt: Date.now(),
      sets: Object.fromEntries(
        (exercises ?? dayDef.exercises).map((e, i) => [i, Array.from({ length: e.sets }, emptySet)]),
      ),
    }
    update((s) => ({
      ...s,
      // Starting a new workout replaces any unfinished one.
      sessions: [...s.sessions.filter((x) => x.finishedAt || x.id !== s.activeSessionId), session],
      activeSessionId: session.id,
    }))
    return session.id
  },

  linkSuperset(sessionId: string, first: number, second: number) {
    patchSession(sessionId, (session) => {
      const pairs = session.supersets ?? []
      if (session.finishedAt || first === second || pairs.some((pair) => pair.includes(first) || pair.includes(second))) return session
      if (![first, second].every((index) => session.sets[index]?.some((set) => !set.done))) return session
      return { ...session, supersets: [...pairs, [first, second]] }
    })
  },

  unlinkSuperset(sessionId: string, index: number) {
    patchSession(sessionId, (session) => ({
      ...session,
      supersets: session.supersets?.filter((pair) => !pair.includes(index)),
    }))
  },

  swapExercise(sessionId: string, index: number, exercise: Exercise) {
    patchSession(sessionId, (session) => {
      const exercises = getSessionDay(session)?.exercises
      const current = exercises?.[index]
      if (!exercises || !current || session.finishedAt) return session
      const sets = session.sets[index] ?? []
      const completed = sets.filter((set) => set.done)
      const pendingCount = sets.length - completed.length
      if (!pendingCount || current.name === exercise.name) return session

      const rows = exercises.map((exercise, i) => ({ exercise, sets: session.sets[i] ?? [] }))
      const replacement = {
        exercise: { ...exercise, sets: pendingCount },
        sets: Array.from({ length: pendingCount }, emptySet),
      }
      const previous = { exercise: { ...current, sets: completed.length }, sets: completed }
      rows.splice(index, 1, ...(completed.length ? [previous, replacement] : [replacement]))

      return {
        ...session,
        exercises: rows.map((row) => row.exercise),
        supersets: completed.length
          ? session.supersets?.map(([first, second]) => [first >= index ? first + 1 : first, second >= index ? second + 1 : second])
          : session.supersets,
        sets: Object.fromEntries(rows.map((row, i) => [i, row.sets])),
      }
    })
  },

  updateSet(sessionId: string, exIdx: number, setIdx: number, patch: Partial<SetEntry>) {
    patchSession(sessionId, (x) => ({
      ...x,
      sets: {
        ...x.sets,
        [exIdx]: x.sets[exIdx].map((set, i) => (i === setIdx ? { ...set, ...patch } : set)),
      },
    }))
  },

  addSet(sessionId: string, exIdx: number) {
    patchSession(sessionId, (x) => ({
      ...x,
      sets: { ...x.sets, [exIdx]: [...(x.sets[exIdx] ?? []), emptySet()] },
    }))
  },

  removeSet(sessionId: string, exIdx: number) {
    patchSession(sessionId, (x) => ({
      ...x,
      sets: { ...x.sets, [exIdx]: x.sets[exIdx].slice(0, -1) },
    }))
  },

  setNote(sessionId: string, note: string) {
    patchSession(sessionId, (x) => ({ ...x, note }))
  },

  setResult(sessionId: string, field: LogField, value: string) {
    patchSession(sessionId, (x) => ({ ...x, results: { ...x.results, [field]: value } }))
  },

  startCardio(sessionId: string, targetSeconds: number) {
    patchSession(sessionId, (session) => {
      if (session.finishedAt || session.cardioTimer) return session
      return { ...session, cardioTimer: { startedAt: Date.now(), targetSeconds } }
    })
  },

  stopCardio(sessionId: string, startedAt: number) {
    patchSession(sessionId, (session) =>
      session.cardioTimer?.startedAt === startedAt ? saveCardioTime(session, Date.now()) : session,
    )
  },

  finishSession(sessionId: string) {
    update((s) => {
      const session = s.sessions.find((x) => x.id === sessionId)
      if (!session) return s
      const finishedAt = Date.now()
      const day = getSessionDay(session)
      let baseline = s.baseline
      if (day?.kind === 'test') {
        const cal = Number(session.results?.cal)
        const rpm = Number(session.results?.rpm)
        baseline = {
          cal: cal > 0 ? cal : baseline.cal,
          rpm: rpm > 0 ? rpm : baseline.rpm,
          time: session.results?.time || baseline.time,
        }
      }
      return {
        ...s,
        baseline,
        sessions: s.sessions.map((x) => (x.id === sessionId ? { ...saveCardioTime(x, finishedAt), finishedAt } : x)),
        activeSessionId: undefined,
        progress: {
          ...s.progress,
          [session.programId]: nextPosition(session.programId, session.week, session.day),
        },
      }
    })
  },

  /** Rest days and skipped optional sessions: record them as done and move on. */
  completeWithoutLogging(programId: string, week: number, day: number, skipped: boolean) {
    const now = Date.now()
    const session: Session = { id: crypto.randomUUID(), programId, week, day, startedAt: now, finishedAt: now, sets: {}, skipped }
    update((s) => ({
      ...s,
      sessions: [...s.sessions, session],
      progress: { ...s.progress, [programId]: nextPosition(programId, week, day) },
    }))
  },

  setBaseline(baseline: Baseline) {
    update((s) => ({ ...s, baseline }))
  },

  /** Pass `undefined` for a field to clear it. Days with nothing left are removed. */
  setDaily(date: string, patch: Partial<DailyEntry>) {
    update((s) => {
      const entry = { ...s.daily[date], ...patch }
      const daily = { ...s.daily }
      if (entry.weight === undefined && entry.steps === undefined) delete daily[date]
      else daily[date] = entry
      return { ...s, daily }
    })
  },

  saveRun(run: Omit<Run, 'id'> & { id?: string }) {
    const saved: Run = { ...run, id: run.id ?? crypto.randomUUID() }
    update((s) => ({ ...s, runs: [...s.runs.filter((r) => r.id !== saved.id), saved] }))
  },

  deleteRun(id: string) {
    update((s) => ({ ...s, runs: s.runs.filter((r) => r.id !== id) }))
  },

  setGoals(patch: Partial<AppState['goals']>) {
    update((s) => ({ ...s, goals: { ...s.goals, ...patch } }))
  },

  discardSession(sessionId: string) {
    update((s) => ({
      ...s,
      sessions: s.sessions.filter((x) => x.id !== sessionId),
      activeSessionId: s.activeSessionId === sessionId ? undefined : s.activeSessionId,
    }))
  },

  setProgress(programId: string, week: number, day: number) {
    update((s) => ({ ...s, progress: { ...s.progress, [programId]: { week, day } } }))
  },

  setActiveProgram(programId: string) {
    update((s) => ({ ...s, activeProgramId: programId }))
  },

  setUnit(unit: Unit) {
    update((s) => ({ ...s, settings: { ...s.settings, unit } }))
  },

  exportJson(): string {
    return JSON.stringify(state, null, 2)
  },

  importJson(json: string) {
    const parsed = JSON.parse(json)
    if (!isSavedState(parsed)) throw new Error('That file is not a workout backup.')
    setState(restore(parsed))
  },

  resetAll() {
    setState(defaultState())
  },
}

export function finishedSessions(s: AppState): Session[] {
  return s.sessions.filter((x) => x.finishedAt).sort((a, b) => b.finishedAt! - a.finishedAt!)
}

export function isDayDone(s: AppState, programId: string, week: number, day: number): boolean {
  const program = getProgram(programId)
  const lastWeek = program.weeks.length - 1
  const lastDay = program.weeks[lastWeek].days.length - 1
  const cycleEnd = program.repeat
    ? s.sessions.findLastIndex((x) => x.finishedAt && x.programId === programId && x.week === lastWeek && x.day === lastDay)
    : -1
  return s.sessions.some((x, i) => i > cycleEnd && x.finishedAt && x.programId === programId && x.week === week && x.day === day)
}

/** Sets from the most recent finished session that included an exercise with this name. */
export function lastPerformance(s: AppState, exerciseName: string, excludeId?: string): SetEntry[] | undefined {
  for (const session of finishedSessions(s)) {
    if (session.id === excludeId) continue
    const day = getSessionDay(session)
    if (!day) continue
    const done = day.exercises.flatMap((exercise, i) =>
      exercise.name === exerciseName ? (session.sets[i] ?? []).filter((set) => set.done && (set.weight || set.value)) : [],
    )
    if (done.length) return done
  }
  return undefined
}
