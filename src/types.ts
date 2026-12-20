export type Measure = 'reps' | 'time' | 'distance'

export interface Exercise {
  id: string
  name: string
  /** Number of sets (or rounds, for circuit days). */
  sets: number
  /** Human-readable target, e.g. "8-10", "6-8 each side", "45-60 sec". */
  target: string
  measure: Measure
  bodyweight?: boolean
  assisted?: boolean
  perSide?: boolean
  /** Rest as written in the plan, e.g. "45-60" or "20 before A2". */
  rest?: string
  /** Rest used by the timer, in seconds. */
  restSec?: number
  rpe?: string
  notes?: string
  /** Superset label, e.g. "A1". */
  group?: string
}

export type SegmentKind = 'work' | 'easy' | 'rest'

/** One timed step of an interval round. Labels may contain pace/calorie tokens (see targets.ts). */
export interface Segment {
  seconds: number
  label: string
  kind: SegmentKind
}

export interface Block {
  title: string
  lines: string[]
  /** Range of selectable durations for steady cardio, in minutes. */
  cardioMinutes?: readonly [minimum: number, maximum: number]
  /** If present, the block can be run with the interval timer. */
  rounds?: number
  segments?: Segment[]
  /** Rest after the whole block, before the next one. */
  restAfter?: number
}

export type LogField = 'cal' | 'rpm' | 'time'

export type DayKind = 'strength' | 'circuit' | 'cardio' | 'test' | 'rest'

export type ExerciseGroup = 'push' | 'pull' | 'legs' | 'core'

export interface Day {
  id: string
  /** Increment when the exercise order changes for a day with existing logs. */
  revision?: number
  /** Shown instead of "Day N", e.g. "Day 8" for calendar-style programs. */
  label?: string
  title: string
  kind: DayKind
  exerciseGroup?: ExerciseGroup
  optional?: boolean
  rpe?: string
  /** Circuit days only: rest between rounds, as written. */
  roundRest?: string
  roundRestSec?: number
  video?: string
  goal?: string
  exercises: Exercise[]
  blocks?: Block[]
  blocksFirst?: boolean
  log?: LogField[]
}

export interface Week {
  label?: string
  days: Day[]
}

export interface Program {
  id: string
  name: string
  author?: string
  summary: string
  equipment?: string
  /** Programs that use pace/calorie targets need a baseline test. */
  usesBaseline?: boolean
  /** Start over at the first workout after the final day. */
  repeat?: boolean
  guidelines: string[]
  glossary: { term: string; meaning: string }[]
  weeks: Week[]
}

export interface SetEntry {
  weight: string
  value: string
  done: boolean
  /** When the set was checked off. */
  doneAt?: number
  /** Seconds of rest actually taken before this set (from the rest timer starting to it ending or being skipped). */
  restSec?: number
  /** Planned rest before this set, in seconds. */
  restPlanned?: number
  /** Seconds from the end of that rest until this set was checked off. */
  workSec?: number
}

export interface Session {
  id: string
  programId: string
  week: number
  day: number
  /** Day definition used when the session's positional set list was initialized. */
  dayRevision?: number
  startedAt: number
  finishedAt?: number
  /** Exercise selection and variants saved for this session. */
  exercises?: Exercise[]
  /** Keyed by exercise index within the session workout. */
  sets: Record<number, SetEntry[]>
  /** Pairs of exercise indexes within this session. */
  supersets?: [number, number][]
  /** Cardio results, keyed by LogField. */
  results?: Partial<Record<LogField, string>>
  cardioTimer?: { startedAt: number; targetSeconds: number }
  skipped?: boolean
  note?: string
}

export interface Baseline {
  /** Total calories in the 10-minute max test. */
  cal?: number
  /** Average RPM in the 10-minute max test. */
  rpm?: number
  /** 50-calorie (or 100) time, as entered, e.g. "2:35". */
  time?: string
}

export type Unit = 'lb' | 'kg'

export type Tab = 'today' | 'program' | 'track' | 'history' | 'settings'
export type TrackView = 'body' | 'runs'

export interface DailyEntry {
  weight?: number
  steps?: number
}

export interface Run {
  id: string
  /** Local date, "YYYY-MM-DD". */
  date: string
  miles: number
  seconds: number
  note?: string
}

export interface AppState {
  version: 2
  activeProgramId: string
  progress: Record<string, { week: number; day: number }>
  sessions: Session[]
  activeSessionId?: string
  baseline: Baseline
  /** Keyed by local date, "YYYY-MM-DD". */
  daily: Record<string, DailyEntry>
  goals: { steps?: number; weight?: number; weeklyMiles?: number }
  runs: Run[]
  settings: { unit: Unit }
}
