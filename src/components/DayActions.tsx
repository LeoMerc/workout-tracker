import { useState } from 'react'
import { actions, useAppState } from '../store'
import type { Day, Exercise } from '../types'
import { WorkoutPicker } from './WorkoutPicker'

export function DayActions({
  programId,
  week,
  dayIdx,
  day,
  onOpenSession,
}: {
  programId: string
  week: number
  dayIdx: number
  day: Day
  onOpenSession: () => void
}) {
  const [choosing, setChoosing] = useState(false)
  const state = useAppState()
  const active = state.sessions.find((s) => s.id === state.activeSessionId && !s.finishedAt)
  const isActiveHere = active && active.programId === programId && active.week === week && active.day === dayIdx

  if (day.kind === 'rest') {
    return (
      <button className="btn" onClick={() => actions.completeWithoutLogging(programId, week, dayIdx, false)}>
        ✓ Mark rest day done
      </button>
    )
  }

  const start = (selection?: Exercise[]) => {
    if (active && !isActiveHere && !confirm('You have an unfinished workout. Discard it and start this one?')) return
    actions.startSession(programId, week, dayIdx, selection)
    setChoosing(false)
    onOpenSession()
  }

  return (
    <div className="row">
      <button className="btn" onClick={() => {
        if (!isActiveHere && programId === 'push-pull-legs' && day.exercises.length) setChoosing(true)
        else start()
      }}>
        {isActiveHere ? 'Resume workout' : 'Start workout'}
      </button>
      {choosing && <WorkoutPicker day={day} onCancel={() => setChoosing(false)} onContinue={start} />}
      {day.optional && !isActiveHere && (
        <button className="btn ghost" onClick={() => actions.completeWithoutLogging(programId, week, dayIdx, true)}>
          Skip (optional)
        </button>
      )}
    </div>
  )
}
