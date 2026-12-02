import { useEffect, useRef, useState } from 'react'
import { formatTarget } from '../format'
import { nextEquipment, workoutChoices } from '../programs/workoutChoices'
import type { Day, Exercise } from '../types'

export function EquipmentSwap({ exercise, onSwap }: {
  exercise: Exercise
  onSwap: (replacement: Exercise) => void
}) {
  const swap = nextEquipment(exercise)
  if (!swap) return null
  return (
    <button
      type="button"
      className="btn ghost small equipment-swap"
      aria-label={`Swap equipment for ${exercise.name} to ${swap.equipment}`}
      onClick={() => onSwap(swap.exercise)}
    >
      {swap.current} · Swap
    </button>
  )
}

export function WorkoutPicker({ day, onCancel, onContinue }: {
  day: Day
  onCancel: () => void
  onContinue: (exercises: Exercise[]) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [choices, setChoices] = useState(() => {
    const defaults = new Set(day.exercises.map((exercise) => exercise.id))
    return workoutChoices(day).map((exercise) => ({ exercise, selected: defaults.has(exercise.id) }))
  })
  const selected = choices.filter((choice) => choice.selected).map((choice) => choice.exercise)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog className="workout-picker" ref={dialog} aria-labelledby="workout-picker-title" onCancel={onCancel}>
      <header className="workout-picker-head">
        <p className="eyebrow">{day.title}</p>
        <h2 id="workout-picker-title">Choose exercises</h2>
      </header>
      <div className="workout-picker-list">
        {choices.map(({ exercise, selected }) => (
          <div className="workout-choice" key={exercise.id}>
            <label>
              <input
                type="checkbox"
                checked={selected}
                onChange={(event) => {
                  const checked = event.target.checked
                  setChoices((rows) => rows.map((row) => row.exercise.id === exercise.id ? { ...row, selected: checked } : row))
                }}
              />
              <span><strong>{exercise.name}</strong><small>{formatTarget(exercise, false)}</small></span>
            </label>
            <EquipmentSwap
              exercise={exercise}
              onSwap={(replacement) => setChoices((rows) => rows.map((row) =>
                row.exercise.id === exercise.id ? { ...row, exercise: replacement } : row,
              ))}
            />
          </div>
        ))}
      </div>
      <footer className="workout-picker-footer">
        <span aria-live="polite">{selected.length} selected</span>
        <button className="btn ghost small" onClick={onCancel}>Cancel</button>
        <button className="btn small" disabled={!selected.length} onClick={() => onContinue(selected)}>Continue</button>
      </footer>
    </dialog>
  )
}
