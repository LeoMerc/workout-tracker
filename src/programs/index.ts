import type { Day, Program, Session } from '../types'
import { bikeBeastVol1, bikeBeastVol2 } from './bikeBeast'
import { kettlebellShred } from './kettlebellShred'
import { originalCoreDay, pushPullLegs } from './pushPullLegs'

export const programs: Program[] = [pushPullLegs, kettlebellShred, bikeBeastVol1, bikeBeastVol2]

export function getProgram(id: string): Program {
  return programs.find((p) => p.id === id) ?? programs[0]
}

export function getSessionDay(session: Session): Day | undefined {
  const day = getProgram(session.programId).weeks[session.week]?.days[session.day]
  if (!session.exercises && session.dayRevision === undefined && day?.id === originalCoreDay.id) return originalCoreDay
  return day && session.exercises ? { ...day, exercises: session.exercises } : day
}
