import { useEffect, useRef, useState } from 'react'
import type { Inspection } from '../../storage/inspection'

const LIMIT_S = 15
const DNF_S = 17
/** The calls a judge makes. */
const CALLS = [8, 12]

let audio: AudioContext | undefined
function tone(pitch: number) {
  audio ??= new AudioContext()
  const { currentTime } = audio
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.12, currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, currentTime + 0.25)
  const wave = audio.createOscillator()
  wave.frequency.value = pitch
  wave.connect(gain).connect(audio.destination)
  wave.start()
  wave.stop(currentTime + 0.25)
}

export type InspectionView = { text: string; call?: string; mood: 'calm' | 'soon' | 'late' }

export function readInspectionAt(seconds: number, hasPenalties: boolean): InspectionView {
  const left = Math.max(0, Math.ceil(LIMIT_S - seconds))
  const mood = seconds >= CALLS[1] ? 'late' : seconds >= CALLS[0] ? 'soon' : 'calm'
  if (seconds > LIMIT_S && hasPenalties) return { text: seconds > DNF_S ? 'DNF' : '+2', mood }
  const call = CALLS.filter((at) => seconds >= at).at(-1)
  return { text: String(left), call: call && seconds < LIMIT_S ? `${call} seconds` : undefined, mood }
}

/** What the big number says between the scramble and the first turn. `since` is when inspection began, on the wall clock. */
export function useInspectionClock(since: number | undefined, { hasPenalties, hasSound }: Inspection): InspectionView | undefined {
  const [now, setNow] = useState(Date.now())
  const called = useRef(0)
  useEffect(() => {
    called.current = 0
    if (since === undefined) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(timer)
  }, [since])
  const seconds = since === undefined ? 0 : Math.max(0, (now - since) / 1000)
  useEffect(() => {
    const due = CALLS.filter((at) => seconds >= at).length
    if (hasSound && due > called.current) tone(due === 1 ? 660 : 880)
    called.current = due
  }, [seconds, hasSound])
  return since === undefined ? undefined : readInspectionAt(seconds, hasPenalties)
}
