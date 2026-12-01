import { useEffect, useState } from 'react'
import { formatClock } from '../format'
import { actions } from '../store'
import type { Block, Session } from '../types'

export function CardioTimer({
  guidance,
  minutes: [minimum, maximum],
  session,
}: {
  guidance: string[]
  minutes: NonNullable<Block['cardioMinutes']>
  session: Session
}) {
  const { id, cardioTimer: timer } = session
  const [minutes, setMinutes] = useState(timer ? timer.targetSeconds / 60 : minimum)
  const [now, setNow] = useState(Date.now)
  const remaining = timer
    ? Math.min(timer.targetSeconds, Math.max(0, timer.targetSeconds - Math.floor((now - timer.startedAt) / 1000)))
    : minutes * 60

  useEffect(() => {
    if (!timer) return
    const tick = () => {
      const currentTime = Date.now()
      if (currentTime - timer.startedAt >= timer.targetSeconds * 1000) {
        actions.stopCardio(id, timer.startedAt)
      } else {
        setNow(currentTime)
      }
    }
    tick()
    const interval = window.setInterval(tick, 250)
    return () => window.clearInterval(interval)
  }, [id, timer])

  const logged = session.results?.time
  return (
    <section className="card cardio-timer">
      <div className="cardio-timer-head">
        <h3>Cardio</h3>
        <span className="muted small" role="status">{timer ? 'Timer running' : logged ? 'Time logged' : ''}</span>
      </div>
      <ul className="cardio-timer-guide">
        {guidance.map((line) => <li key={line}>{line}</li>)}
      </ul>
      <div className="cardio-timer-clock" role="timer" aria-label="Cardio time remaining">
        {formatClock(remaining)}
      </div>
      <div className="cardio-timer-actions">
        <label className="cardio-timer-target">
          Target duration
          <select value={minutes} disabled={!!timer} onChange={(event) => setMinutes(Number(event.target.value))}>
            {Array.from({ length: maximum - minimum + 1 }, (_, index) => minimum + index).map((minute) => (
              <option key={minute} value={minute}>{minute} min</option>
            ))}
          </select>
        </label>
        {timer ? (
          <button className="btn secondary" onClick={() => actions.stopCardio(id, timer.startedAt)}>Stop and save</button>
        ) : (
          <button className="btn" onClick={() => actions.startCardio(id, minutes * 60)}>Start cardio</button>
        )}
      </div>
      <label className="cardio-timer-result">
        Cardio time
        <input
          placeholder="e.g. 18:30"
          value={logged ?? ''}
          disabled={!!timer}
          onChange={(event) => actions.setResult(id, 'time', event.target.value)}
        />
      </label>
    </section>
  )
}
