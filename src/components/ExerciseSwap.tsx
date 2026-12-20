import { useEffect, useRef, useState } from 'react'
import { formatTarget } from '../format'
import { pushPullLegs } from '../programs/pushPullLegs'
import { exerciseGroupLabels, workoutChoices } from '../programs/workoutChoices'
import type { Exercise, ExerciseGroup } from '../types'

const alternatives = pushPullLegs.weeks.flatMap((week) =>
  week.days.flatMap((day) => workoutChoices(day).map((exercise) => ({ exercise, group: day.exerciseGroup }))),
)

type GroupFilter = ExerciseGroup | 'all'

export function ExerciseSwap({ exercise, group, onSwap }: {
  exercise: Exercise
  group?: ExerciseGroup
  onSwap: (replacement: Exercise) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<GroupFilter>(group ?? 'all')
  const search = query.toLowerCase().replace(/[^a-z0-9]/g, '')
  const choices = alternatives.filter(({ exercise: choice, group: choiceGroup }) =>
    (filter === 'all' || filter === choiceGroup)
    && choice.name !== exercise.name
    && choice.name.toLowerCase().replace(/[^a-z0-9]/g, '').includes(search),
  )

  useEffect(() => {
    const element = dialog.current
    if (!open || !element) return
    element.showModal()
    return () => element.close()
  }, [open])

  return (
    <>
      <button className="btn ghost small" type="button" onClick={() => {
        setQuery('')
        setFilter(group ?? 'all')
        setOpen(true)
      }}>
        Swap exercise
      </button>
      {open && (
        <dialog className="workout-picker" ref={dialog} aria-label="Swap exercise" onCancel={() => setOpen(false)}>
          <header className="workout-picker-head">
            <p className="eyebrow">{exercise.name}</p>
            <h2>Swap exercise</h2>
            <label className="exercise-swap-filter">
              Exercise group
              <select value={filter} onChange={(event) => setFilter(event.target.value as GroupFilter)}>
                {Object.entries(exerciseGroupLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
                <option value="all">All groups</option>
              </select>
            </label>
            <input
              className="exercise-swap-search"
              type="search"
              aria-label="Find an exercise"
              placeholder="Find an exercise"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </header>
          <div className="workout-picker-list">
            {choices.map(({ exercise: choice }) => (
              <button
                type="button"
                key={choice.id}
                className="exercise-swap-choice"
                onClick={() => {
                  setOpen(false)
                  onSwap(choice)
                }}
              >
                <strong>{choice.name}</strong>
                <span>{formatTarget(choice, true)}</span>
              </button>
            ))}
            {!choices.length && <p className="muted">No matching exercises.</p>}
          </div>
          <footer className="workout-picker-footer">
            <button className="btn ghost small" type="button" onClick={() => setOpen(false)}>Cancel</button>
          </footer>
        </dialog>
      )}
    </>
  )
}
