import type { Day, Exercise, ExerciseGroup } from '../types'

export const exerciseGroupLabels: Record<ExerciseGroup, string> = {
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
  core: 'Core',
}

const pullUps: Exercise = {
  id: 'pull-ups',
  name: 'Pull-ups',
  sets: 2,
  target: '6-10',
  measure: 'reps',
  bodyweight: true,
}

const assistedPullUps: Exercise = {
  ...pullUps,
  id: 'assisted-pull-ups',
  name: 'Assisted Pull-ups',
  bodyweight: false,
  assisted: true,
}

const pressOptions = [
  [['Bench Press', 'Barbell'], ['Dumbbell Bench Press', 'Dumbbells'], ['Machine Chest Press', 'Machine']],
  [['Incline Dumbbell Press', 'Dumbbells'], ['Incline Machine Press', 'Machine'], ['Incline Barbell Press', 'Barbell']],
  [['Shoulder Press', 'Dumbbells'], ['Machine Shoulder Press', 'Machine'], ['Barbell Shoulder Press', 'Barbell']],
  [['Decline Press', 'Barbell'], ['Decline Dumbbell Press', 'Dumbbells']],
] as const

export function nextEquipment(exercise: Exercise) {
  for (const options of pressOptions) {
    const index = options.findIndex(([name]) => name === exercise.name)
    if (index < 0) continue
    const [name, equipment] = options[(index + 1) % options.length]
    return { exercise: { ...exercise, name }, current: options[index][1], equipment }
  }
}

export function workoutChoices(day: Day): Exercise[] {
  if (day.exerciseGroup === 'pull') return [...day.exercises, pullUps, assistedPullUps]
  if (day.exerciseGroup !== 'push') return day.exercises
  const decline: Exercise = { id: 'decline-press', name: 'Decline Press', sets: 3, target: '8-12', measure: 'reps' }
  const dips: Exercise = { id: 'assisted-dip', name: 'Assisted Dip', sets: 3, target: '10-15', measure: 'reps', assisted: true }
  return [...day.exercises.slice(0, 2), decline, ...day.exercises.slice(2), dips]
}
