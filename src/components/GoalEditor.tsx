import { useState } from 'react'
import { Icon } from './Icon'

export function GoalEditor({ label, value, suffix, decimal, onSave }: {
  label: string
  value?: number
  suffix: string
  decimal?: boolean
  onSave: (v: number | undefined) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  if (editing) {
    const commit = () => {
      const n = decimal ? parseFloat(draft) : parseInt(draft.replace(/[^\d]/g, ''), 10)
      onSave(Number.isFinite(n) && n > 0 ? n : undefined)
      setEditing(false)
    }
    return (
      <div className="goal-edit">
        <input
          autoFocus
          inputMode={decimal ? 'decimal' : 'numeric'}
          value={draft}
          placeholder={suffix}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
        />
        <button className="btn small" onClick={commit}>Set</button>
      </div>
    )
  }

  return (
    <button
      className="goal-pill"
      onClick={() => {
        setDraft(value?.toString() ?? '')
        setEditing(true)
      }}
    >
      <Icon name="target" size={14} />
      {value ? `${label}: ${value.toLocaleString()} ${suffix}` : `Set ${label.toLowerCase()}`}
    </button>
  )
}
