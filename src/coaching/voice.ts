import { useCallback, useEffect, useState } from 'react'
import { repositories } from '../storage/database'

const KEY = 'coach.voice'

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export function say(text: string) {
  if (!canSpeak()) return
  window.speechSynthesis.cancel()
  const line = new SpeechSynthesisUtterance(text)
  line.lang = 'en-US'
  line.rate = 1.05
  window.speechSynthesis.speak(line)
}

export function useVoice() {
  const [on, setOn] = useState(false)
  useEffect(() => { void repositories.settings.get(KEY).then((record) => setOn(record?.value === true)).catch(() => undefined) }, [])
  const toggle = useCallback(() => setOn((current) => {
    void repositories.settings.put({ key: KEY, value: !current }).catch(() => undefined)
    if (current && canSpeak()) window.speechSynthesis.cancel()
    return !current
  }), [])
  return [on, toggle] as const
}
