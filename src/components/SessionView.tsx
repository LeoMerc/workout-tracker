import { useEffect, useRef, useState } from 'react'
import { dayLabel, formatDuration, formatRest, formatSet, formatTarget, valueUnit, weekLabel } from '../format'
import { getProgram, getSessionDay } from '../programs'
import { actions, lastPerformance, useAppState } from '../store'
import { restTimer, setTiming } from '../timer'
import type { Day, Exercise, LogField, Session, SetEntry, Unit } from '../types'
import { formatSeconds, sessionTiming } from '../workoutStats'
import { CardioTimer } from './CardioTimer'
import { BlockList, CircuitBanner } from './DayContent'
import { Icon } from './Icon'
import { IntervalTimer } from './IntervalTimer'
import { EquipmentSwap } from './WorkoutPicker'
import { ExerciseSwap } from './ExerciseSwap'

const resultLabels: Record<LogField, { label: string; placeholder: string; numeric: boolean }> = {
  cal: { label: 'Total calories', placeholder: 'e.g. 180', numeric: true },
  rpm: { label: 'Average RPM', placeholder: 'e.g. 68', numeric: true },
  time: { label: 'Time', placeholder: 'e.g. 12:30', numeric: false },
}

export function SessionView({ session, onClose }: { session: Session; onClose: () => void }) {
  const state = useAppState()
  const program = getProgram(session.programId)
  const day = getSessionDay(session)
  const [timerBlock, setTimerBlock] = useState<number | null>(null)
  const elapsed = useElapsed(session.startedAt)
  if (!day) return <button className="btn ghost small" onClick={onClose}>‹ Back</button>
  const sets = Object.values(session.sets).flat()
  const setsDone = sets.filter((set) => set.done).length
  const cardioBlock = day.blocks?.find((block) => block.cardioMinutes)
  const cardio = cardioBlock?.cardioMinutes ? (
    <CardioTimer session={session} minutes={cardioBlock.cardioMinutes} guidance={cardioBlock.lines} />
  ) : (
    <>
      {day.goal && <p className="muted">{day.goal}</p>}
      <BlockList day={day} baseline={state.baseline} onStartTimer={setTimerBlock} />
      {!!day.log?.length && (
        <section className="card">
          <h3>Results</h3>
          <div className="field-row">
            {day.log.map((field) => (
              <label key={field}>
                {field === 'time' && day.exercises.length ? 'Cardio time' : resultLabels[field].label}
                <input
                  inputMode={resultLabels[field].numeric ? 'numeric' : 'text'}
                  placeholder={resultLabels[field].placeholder}
                  value={session.results?.[field] ?? ''}
                  onChange={(ev) => actions.setResult(session.id, field, ev.target.value)}
                />
              </label>
            ))}
          </div>
          {day.kind === 'test' && (
            <p className="muted small">Finishing this test updates your baseline, so every target in the program uses your new numbers.</p>
          )}
        </section>
      )}
    </>
  )

  const finish = () => {
    restTimer.stop()
    actions.finishSession(session.id)
    onClose()
  }
  const discard = () => {
    if (!confirm('Discard this workout? Nothing will be saved.')) return
    restTimer.stop()
    actions.discardSession(session.id)
    onClose()
  }

  return (
    <main className="page session">
      <header className="session-head">
        <div className="session-head-row">
          <button className="session-back" onClick={onClose}><Icon name="back" size={17} /> Back</button>
          <span className="session-elapsed"><Icon name="timer" size={17} /> {formatDuration(elapsed)}</span>
        </div>
        {sets.length > 0 && (
          <div className="session-progress">
            <progress className="session-progress-bar" value={setsDone} max={sets.length} aria-label="Sets completed" />
            <span>{setsDone}/{sets.length} sets</span>
          </div>
        )}
      </header>
      <div className="session-identity">
        <h1>{day.title}</h1>
        <p>{program.name} · {weekLabel(program.weeks[session.week], session.week)} · {dayLabel(day, session.day)}</p>
      </div>
      <SessionPace session={session} />
      {day.video && (
        <p><a href={day.video} target="_blank" rel="noreferrer">▶ Watch the demo video</a></p>
      )}

      {day.blocksFirst && cardio}

      {day.kind === 'strength' && (
        <StrengthLog key={session.id} session={session} day={day} unit={state.settings.unit} focused={!!program.repeat} />
      )}

      {day.kind === 'circuit' && <CircuitLog session={session} day={day} unit={state.settings.unit} />}

      {!day.blocksFirst && cardio}

      <section className="card">
        <label>
          Notes
          <textarea
            rows={3}
            placeholder="How did it feel? Anything to change next time?"
            value={session.note ?? ''}
            onChange={(ev) => actions.setNote(session.id, ev.target.value)}
          />
        </label>
      </section>

      <div className="row session-actions">
        <button className="btn" onClick={finish}>Finish workout</button>
        <button className="btn ghost danger" onClick={discard}>Discard</button>
      </div>

      {timerBlock !== null && (
        <IntervalTimer day={day} startBlock={timerBlock} baseline={state.baseline} onClose={() => setTimerBlock(null)} />
      )}
    </main>
  )
}

function useElapsed(since: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  return now - since
}

/** Suggested values for a set: the previous set this session, otherwise the same set last time. */
function suggestion(sets: SetEntry[], setIdx: number, last?: SetEntry[]): SetEntry | undefined {
  const prev = sets[setIdx - 1]
  if (prev && (prev.weight || prev.value)) return prev
  return last?.[setIdx] ?? last?.[last.length - 1]
}

function SetRow({
  label,
  set,
  hint,
  exercise,
  unit,
  explicitSuggestion,
  current,
  onChange,
  onDone,
}: {
  label: string
  set: SetEntry
  hint?: SetEntry
  exercise: Exercise
  unit: Unit
  explicitSuggestion?: boolean
  current?: boolean
  onChange: (patch: Partial<SetEntry>) => void
  onDone: () => void
}) {
  const toggle = () => {
    if (set.done) {
      return onChange({ done: false, doneAt: undefined, restSec: undefined, restPlanned: undefined, workSec: undefined })
    }
    onChange({
      done: true,
      weight: set.weight || (!explicitSuggestion && hint?.weight) || '',
      value: set.value || (!explicitSuggestion && hint?.value) || '',
      doneAt: Date.now(),
      ...setTiming(),
    })
    onDone()
  }
  const weight = exercise.bodyweight ? '' : hint?.weight ?? ''
  const value = hint?.value ?? ''
  const unitLabel = exercise.perSide ? 'reps/side' : valueUnit[exercise.measure]
  const valueLabel = exercise.measure === 'time' ? 'Seconds' : exercise.perSide ? 'Reps per side' : unitLabel
  const suggested = value || weight
    ? formatSet({ weight, value, done: false }, exercise.measure, unit)
    : ''
  const suggestedRepsUnit = weight ? '' : ' reps'
  const suggestedSide = exercise.perSide ? ' per side' : ''
  const suggestedLabel = suggested && value && exercise.measure === 'reps'
    ? `${suggested}${suggestedRepsUnit}${suggestedSide}`
    : suggested

  return (
    <div
      className={`set-row${set.done ? ' done' : ''}${current ? ' current-set' : ''}${exercise.bodyweight ? ' bodyweight' : ''}`}
      tabIndex={current ? -1 : undefined}
      role={current ? 'group' : undefined}
      aria-label={current ? `Current set ${label}` : undefined}
    >
      <span className="set-label">{label}</span>
      {!exercise.bodyweight && (
        <label className="set-input">
          <input
            aria-label={`${exercise.assisted ? 'Assistance' : 'Weight'} (${unit})`}
            inputMode="decimal"
            placeholder={weight || '—'}
            value={set.weight}
            onChange={(ev) => onChange({ weight: ev.target.value })}
          />
          <span>{unit}</span>
        </label>
      )}
      <label className="set-input">
        <input
          aria-label={valueLabel}
          inputMode="numeric"
          placeholder={hint?.value || exercise.target.match(/^[\d-]+/)?.[0] || ''}
          value={set.value}
          onChange={(ev) => onChange({ value: ev.target.value })}
        />
        <span>{unitLabel}</span>
      </label>
      <button className="set-check" onClick={toggle} aria-label={set.done ? 'Mark set incomplete' : 'Mark set done'}>
        <Icon name="check" size={20} />
      </button>
      {explicitSuggestion && current && suggestedLabel && (
        <button
          className="link small set-use-last"
          onClick={() => onChange({ ...(exercise.bodyweight ? {} : { weight }), value })}
        >
          Use {suggestedLabel}
        </button>
      )}
      {set.done && <SetTimingLine set={set} />}
    </div>
  )
}

function SetTimingLine({ set }: { set: SetEntry }) {
  const parts: string[] = []
  if (set.workSec !== undefined) parts.push(`Set took ${formatSeconds(set.workSec)}`)
  if (set.restSec !== undefined && set.restPlanned) {
    const over = set.restSec - set.restPlanned
    const note = Math.abs(over) < 5 ? 'on plan' : over > 0 ? `${formatSeconds(over)} over` : `${formatSeconds(-over)} short`
    parts.push(`rested ${formatSeconds(set.restSec)} (${note})`)
  }
  if (!parts.length) return null
  return <p className="set-timing">{parts.join(' · ')}</p>
}

function SessionPace({ session }: { session: Session }) {
  const t = sessionTiming(session)
  if (!t.timedSets && t.avgRest === undefined) return null
  return (
    <div className="pace-strip">
      <div><strong>{t.avgSet !== undefined ? formatSeconds(t.avgSet) : '—'}</strong><span>avg set</span></div>
      <div><strong>{t.avgRest !== undefined ? formatSeconds(t.avgRest) : '—'}</strong><span>avg rest</span></div>
      <div><strong>{t.avgPlanned !== undefined ? formatSeconds(t.avgPlanned) : '—'}</strong><span>planned rest</span></div>
    </div>
  )
}

function LastTime({ exercise, last, unit }: { exercise: Exercise; last?: SetEntry[]; unit: Unit }) {
  if (!last) return null
  return (
    <p className="last-time">
      Last time: {last.map((s) => formatSet(s, exercise.measure, unit)).join(', ')}
    </p>
  )
}

function StrengthLog({ session, day, unit, focused }: { session: Session; day: Day; unit: Unit; focused: boolean }) {
  const [selectedExercise, setSelectedExercise] = useState<number | null>()
  const [linkEditor, setLinkEditor] = useState<number | null>(null)
  const exerciseList = useRef<HTMLDivElement>(null)
  const checkedExercise = useRef<number | null>(null)
  const pairs = session.supersets ?? []
  const hasPending = (index: number) => session.sets[index]?.some((set) => !set.done)
  const partnerOf = (index: number) => pairs.find((pair) => pair.includes(index))?.find((member) => member !== index)
  const firstPending = day.exercises.findIndex((_, index) => hasPending(index))
  let pendingExercise = firstPending
  if (pairs.length) {
    let lastExercise = -1
    let lastCompleted = 0
    day.exercises.forEach((_, index) => {
      for (const set of session.sets[index] ?? []) {
        if (set.done && set.doneAt && set.doneAt > lastCompleted) {
          lastCompleted = set.doneAt
          lastExercise = index
        }
      }
    })
    const partner = partnerOf(lastExercise)
    if (partner !== undefined) {
      if (hasPending(partner)) pendingExercise = partner
      else if (hasPending(lastExercise)) pendingExercise = lastExercise
    }
  }
  const expandedExercise = selectedExercise === undefined ? pendingExercise : selectedExercise

  useEffect(() => {
    if (checkedExercise.current === null) return
    const target = exerciseList.current?.querySelector<HTMLElement>('.current-set')
      ?? exerciseList.current?.querySelector<HTMLButtonElement>(`[data-exercise-index="${checkedExercise.current}"]`)
    checkedExercise.current = null
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'nearest' })
  }, [session.sets])

  function onSetDone(exerciseIndex: number) {
    checkedExercise.current = exerciseIndex
    const partner = partnerOf(exerciseIndex)
    if (partner !== undefined && hasPending(partner)) {
      setSelectedExercise(partner)
      return
    }
    if (session.sets[exerciseIndex].filter((set) => !set.done).length === 1) {
      setSelectedExercise(undefined)
    }
  }

  const exercises = day.exercises.map((exercise, i) => (
    <StrengthExercise
      key={`${exercise.id}-${i}-${exercise.name}`}
      session={session}
      exercise={exercise}
      exIdx={i}
      unit={unit}
      focused={focused ? {
        expanded: i === expandedExercise,
        group: day.exerciseGroup,
        isCurrent: i === pendingExercise,
        onToggle: () => setSelectedExercise(i === expandedExercise ? null : i),
        onSetDone: () => onSetDone(i),
        linkedExercise: day.exercises[partnerOf(i) ?? -1]?.name,
        linkEditorOpen: linkEditor === i,
        onToggleLink: () => setLinkEditor(linkEditor === i ? null : i),
        supersetOptions: hasPending(i) && partnerOf(i) === undefined ? day.exercises.flatMap((candidate, index) =>
          index !== i && partnerOf(index) === undefined && hasPending(index) ? [{ index, name: candidate.name }] : [],
        ) : [],
        onLink: (partner) => {
          actions.linkSuperset(session.id, i, partner)
          setSelectedExercise(i)
          setLinkEditor(null)
        },
        onUnlink: () => {
          actions.unlinkSuperset(session.id, i)
          setLinkEditor(null)
        },
        onSwap: (replacement) => {
          const sets = session.sets[i] ?? []
          if (sets.some((set) => !set.done && (set.weight || set.value))
            && !confirm('Replace this exercise and clear entered values for unfinished sets?')) return
          actions.swapExercise(session.id, i, replacement)
          setLinkEditor(null)
          setSelectedExercise(sets.some((set) => set.done) ? i + 1 : i)
        },
      } : undefined}
    />
  ))
  if (!focused) return exercises
  return (
    <div className="strength-log" ref={exerciseList}>
      {exercises.map((exercise, index) => {
        const pair = pairs.find((candidate) => candidate.includes(index))
        if (!pair) return exercise
        const [first, second] = pair
        if (index !== Math.min(first, second)) return null
        return (
          <section className="superset-card" key={`superset-${first}-${second}`}>
            <header className="superset-head">
              <h3>Superset</h3>
            </header>
            {exercises[first]}
            {exercises[second]}
          </section>
        )
      })}
    </div>
  )
}

interface ExerciseFocus {
  expanded: boolean
  group?: Day['exerciseGroup']
  isCurrent: boolean
  onToggle: () => void
  onSetDone: () => void
  supersetOptions: { index: number; name: string }[]
  linkedExercise?: string
  linkEditorOpen: boolean
  onToggleLink: () => void
  onLink: (partner: number) => void
  onUnlink: () => void
  onSwap: (replacement: Exercise) => void
}

function StrengthExercise({
  session,
  exercise,
  exIdx,
  unit,
  focused,
}: {
  session: Session
  exercise: Exercise
  exIdx: number
  unit: Unit
  focused?: ExerciseFocus
}) {
  const sets = session.sets[exIdx] ?? []
  const title = (
    <>
      <span className="ex-name">
        {exercise.group && <span className="badge">{exercise.group}</span>}
        {exercise.name}
      </span>
      <span className="ex-meta">
        {formatTarget(exercise, false)}
        {exercise.rest && <> · Rest {formatRest(exercise.rest)}</>}
        {exercise.rpe && <> · RPE {exercise.rpe}</>}
      </span>
    </>
  )

  if (!focused) {
    return (
      <section className="card exercise">
        <div className="exercise-heading">{title}</div>
        <StrengthSets session={session} exercise={exercise} exIdx={exIdx} unit={unit} />
      </section>
    )
  }

  const done = sets.filter((set) => set.done)
  const complete = sets.length > 0 && done.length === sets.length
  const summary = done.map((set) => formatSet(set, exercise.measure, unit)).filter(Boolean).join(' · ')
  return (
    <section className={`card exercise exercise-focused${focused.isCurrent ? ' current' : ''}${complete ? ' complete' : ''}`}>
      <div className="exercise-card-head">
        <button
          className="exercise-toggle"
          data-exercise-index={exIdx}
          aria-expanded={focused.expanded}
          aria-controls={`${exercise.id}-${exIdx}-sets`}
          onClick={focused.onToggle}
        >
          <span className="exercise-heading">
            {title}
            {complete && !focused.expanded && summary && <span className="exercise-summary">{summary}</span>}
          </span>
          <span className="exercise-status">{complete ? '✓ ' : ''}{done.length}/{sets.length}</span>
          <Icon name="chevron" size={17} className={`exercise-chevron${focused.expanded ? ' open' : ''}`} />
        </button>
        {(focused.linkedExercise || focused.supersetOptions.length > 0) && (
          <button
            type="button"
            className={`exercise-link-button${focused.linkedExercise ? ' linked' : ''}`}
            aria-label={`Superset link for ${exercise.name}`}
            aria-expanded={focused.linkEditorOpen}
            aria-controls={`superset-link-${exIdx}`}
            onClick={focused.onToggleLink}
          >
            <span aria-hidden="true">🔗</span>
          </button>
        )}
      </div>
      {focused.linkEditorOpen && (focused.linkedExercise || focused.supersetOptions.length > 0) && (
        <div className="exercise-link-panel" id={`superset-link-${exIdx}`}>
          {focused.linkedExercise ? (
            <>
              <p>Linked to <strong>{focused.linkedExercise}</strong></p>
              <button className="btn ghost small" type="button" onClick={focused.onUnlink}>Unlink</button>
            </>
          ) : (
            <label className="superset-picker">
              Pair with
              <select value="" onChange={(event) => {
                if (event.target.value) focused.onLink(Number(event.target.value))
              }}>
                <option value="" disabled>Choose an exercise</option>
                {focused.supersetOptions.map((option) => <option key={option.index} value={option.index}>{option.name}</option>)}
              </select>
            </label>
          )}
        </div>
      )}
      {focused.expanded && (
        <div className="exercise-detail" id={`${exercise.id}-${exIdx}-sets`}>
          <StrengthSets session={session} exercise={exercise} exIdx={exIdx} unit={unit} focused={focused} />
        </div>
      )}
    </section>
  )
}

function StrengthSets({
  session,
  exercise,
  exIdx,
  unit,
  focused,
}: {
  session: Session
  exercise: Exercise
  exIdx: number
  unit: Unit
  focused?: ExerciseFocus
}) {
  const state = useAppState()
  const sets = session.sets[exIdx] ?? []
  const pendingSet = sets.findIndex((set) => !set.done)
  const last = lastPerformance(state, exercise.name, session.id)
  const [showNotes, setShowNotes] = useState(false)
  return (
    <>
      {exercise.notes && (
        <button className="link small" onClick={() => setShowNotes((show) => !show)}>
          {showNotes ? 'Hide how-to' : 'How to do it'}
        </button>
      )}
      {showNotes && <p className="ex-notes">{exercise.notes}</p>}
      {exercise.assisted && <p className="muted small">Enter the amount of assistance.</p>}
      {focused && pendingSet >= 0 && (
        <div className="row">
          <ExerciseSwap exercise={exercise} group={focused.group} onSwap={focused.onSwap} />
          <EquipmentSwap exercise={exercise} onSwap={focused.onSwap} />
        </div>
      )}
      {!focused && <LastTime exercise={exercise} last={last} unit={unit} />}

      {sets.map((set, i) => (
        <SetRow
          key={i}
          label={`${i + 1}`}
          set={set}
          hint={suggestion(sets, i, last)}
          exercise={exercise}
          unit={unit}
          explicitSuggestion={!!focused}
          current={!!focused && i === pendingSet}
          onChange={(patch) => actions.updateSet(session.id, exIdx, i, patch)}
          onDone={() => {
            if (exercise.restSec) restTimer.start(exercise.restSec, `Rest · ${exercise.name}`)
            focused?.onSetDone()
          }}
        />
      ))}
      <div className="row">
        <button className="btn ghost small" onClick={() => actions.addSet(session.id, exIdx)}>+ Set</button>
        {sets.length > 0 && (
          <button className="btn ghost small" onClick={() => actions.removeSet(session.id, exIdx)}>− Set</button>
        )}
      </div>
    </>
  )
}

function CircuitLog({ session, day, unit }: { session: Session; day: Day; unit: Unit }) {
  const state = useAppState()
  const rounds = Math.max(...day.exercises.map((_, i) => session.sets[i]?.length ?? 0))
  const lasts = day.exercises.map((e) => lastPerformance(state, e.name, session.id))

  return (
    <>
      <CircuitBanner day={day} />
      <section className="card">
        {day.exercises.map((e, i) => (
          <div key={e.id} className="circuit-ex">
            <div className="ex-name">{e.name} <span className="muted">· {e.target}</span></div>
            {e.notes && <div className="ex-notes">{e.notes}</div>}
            <LastTime exercise={e} last={lasts[i]} unit={unit} />
          </div>
        ))}
      </section>
      {Array.from({ length: rounds }, (_, r) => (
        <section key={r} className="card">
          <h3>Round {r + 1}</h3>
          {day.exercises.map((e, i) => {
            const sets = session.sets[i] ?? []
            const set = sets[r]
            if (!set) return null
            const isLast = i === day.exercises.length - 1
            return (
              <SetRow
                key={e.id}
                label={e.name}
                set={set}
                hint={suggestion(sets, r, lasts[i])}
                exercise={e}
                unit={unit}
                onChange={(patch) => actions.updateSet(session.id, i, r, patch)}
                onDone={() => {
                  if (e.restSec) restTimer.start(e.restSec, `Rest · ${e.name}`)
                  else if (isLast && day.roundRestSec && r < rounds - 1) {
                    restTimer.start(day.roundRestSec, `Rest before round ${r + 2}`)
                  }
                }}
              />
            )
          })}
        </section>
      ))}
      <div className="row">
        <button className="btn ghost small" onClick={() => day.exercises.forEach((_, i) => actions.addSet(session.id, i))}>
          + Round
        </button>
      </div>
    </>
  )
}
