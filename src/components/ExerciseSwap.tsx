import { useEffect, useRef, useState } from 'react'
import { formatTarget } from '../format'
import { pushPullLegs } from '../programs/pushPullLegs'
import { workoutChoices } from '../programs/workoutChoices'
import type { Exercise } from '../types'

const pullUps: Exercise = {
  id: 'pull-ups',
  name: 'Pull-ups',
  sets: 2,
  target: '6-10',
  measure: 'reps',
  bodyweight: true,
}

const alternatives = [
  pullUps,
  ...pushPullLegs.weeks.flatMap((week) => week.days.flatMap(workoutChoices)),
]

export function ExerciseSwap({ exercise, onSwap }: {
  exercise: Exercise
  onSwap: (replacement: Exercise) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const search = query.toLowerCase().replace(/[^a-z0-9]/g, '')
  const choices = alternatives.filter((choice) =>
    choice.name !== exercise.name && choice.name.toLowerCase().replace(/[^a-z0-9]/g, '').includes(search),
  )

  useEffect(() => {
    const element = dialog.current
    if (!open || !element) return
    element.showModal()
    return () => element.close()
  }, [open])

  return (
    <>
      <button className="btn ghost small" type="button" onClick={() => { setQuery(''); setOpen(true) }}>
        Swap exercise
      </button>
      {open && (
        <dialog className="workout-picker" ref={dialog} aria-label="Swap exercise" onCancel={() => setOpen(false)}>
          <header className="workout-picker-head">
            <p className="eyebrow">{exercise.name}</p>
            <h2>Swap exercise</h2>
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
            {choices.map((choice) => (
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
