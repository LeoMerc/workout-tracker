import type { Block } from '../types'
import { buildExercises, buildProgram, ex } from './build'

function timedCardio(lines: string[], cardioMinutes: NonNullable<Block['cardioMinutes']>): Block {
  return { title: 'Cardio', lines, cardioMinutes }
}

const inclineTreadmill = timedCardio(['15–20 min on the incline treadmill', '2 mph at 10–15% incline'], [15, 20])
const bodyweight = { bodyweight: true }

export const pushPullLegs = buildProgram({
  id: 'push-pull-legs',
  name: 'Push, Pull, Legs + Cardio',
  summary: 'Three lifting days with cardio and a fourth day for cardio and core.',
  repeat: true,
  guidelines: [
    'Do cardio after lifting on Days 1–3 and before core on Day 4.',
    'Plan for about 55–70 minutes on lifting days, including cardio.',
  ],
  glossary: [{ term: 'Reps per side', meaning: 'Complete the listed reps on each side in every set.' }],
  weeks: [
    {
      label: 'Weekly routine',
      days: [
        {
          title: 'Push + Cardio',
          exerciseGroup: 'push',
          kind: 'strength',
          exercises: [
            ex('Bench Press', 3, '6-10'),
            ex('Incline Dumbbell Press', 3, '8-12'),
            ex('Shoulder Press', 2, '8-12'),
            ex('Lateral Raises', 3, '12-15'),
            ex('Triceps Pushdown', 3, '10-15'),
            ex('Overhead Triceps Extension', 2, '10-15'),
          ],
          blocks: [inclineTreadmill],
          log: ['time'],
        },
        {
          title: 'Pull + Cardio',
          exerciseGroup: 'pull',
          kind: 'strength',
          exercises: [
            ex('Lat Pulldown', 3, '8-12'),
            ex('Seated Cable Row', 3, '8-12'),
            ex('Chest-Supported Row', 2, '8-12'),
            ex('Face Pull', 2, '12-15'),
            ex('Dumbbell Curl', 3, '10-15'),
            ex('Hammer Curl', 2, '10-15'),
          ],
          blocks: [inclineTreadmill],
          log: ['time'],
        },
        {
          title: 'Legs + Cardio',
          exerciseGroup: 'legs',
          kind: 'strength',
          exercises: [
            ex('Leg Press', 3, '8-12'),
            ex('Leg Extension', 2, '10-15'),
            ex('Leg Curl', 3, '10-15'),
            ex('Glute Bridges', 3, '10-15'),
            ex('Calf Raises', 3, '10-15'),
          ],
          blocks: [timedCardio(['10–15 min at an easy pace', '5–10% treadmill incline'], [10, 15])],
          log: ['time'],
        },
        {
          title: 'Cardio + Core',
          exerciseGroup: 'core',
          kind: 'strength',
          revision: 2,
          blocksFirst: true,
          blocks: [timedCardio(['25–35 min on an incline treadmill, bike, elliptical, or similar machine'], [25, 35])],
          log: ['time'],
          exercises: [
            ex('Plank', 1, '20-30 sec', undefined, undefined, bodyweight),
            ex('Side Plank (Left)', 1, '20-30 sec', undefined, undefined, bodyweight),
            ex('Side Plank (Right)', 1, '20-30 sec', undefined, undefined, bodyweight),
            ex('Leg Raises', 3, '10-15', undefined, undefined, bodyweight),
          ],
        },
      ],
    },
  ],
})

const coreDay = pushPullLegs.weeks[0].days[3]

/** Original ordering for sessions saved before Day 4 was revised. */
export const originalCoreDay = {
  ...coreDay,
  revision: undefined,
  exercises: buildExercises(coreDay.id, [
    ex('Dead Bugs', 2, '8-10 reps per side', undefined, undefined, { bodyweight: true, perSide: true }),
    ex('Bird Dogs', 2, '8-10 reps per side', undefined, undefined, { bodyweight: true, perSide: true }),
    ex('Pallof Press', 2, '10-12 reps per side', undefined, undefined, { perSide: true }),
    ex('Plank', 2, '20-30 sec', undefined, undefined, bodyweight),
  ]),
}
