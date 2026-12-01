import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { VidyaHandle } from './Vidya'
import type { Lang } from './lessons'
import { pickVoice, say, stopAll, type Spoken } from './voice'

/** One speaking turn at a time: a new `begin()` or `stop()` makes every earlier turn stale. */
export function useVidyaVoice(vidya: RefObject<VidyaHandle | null>, lang: Lang, voiceOn: boolean) {
  const turn = useRef(0)
  const current = useRef<Spoken | null>(null)
  const [caption, setCaption] = useState('')
  const stop = useCallback(() => {
    turn.current++
    current.current?.cancel()
    stopAll()
    vidya.current?.speak(null)
    vidya.current?.pointAt(null)
  }, [vidya])
  const begin = useCallback(() => { stop(); return turn.current }, [stop])
  const live = useCallback((my: number) => turn.current === my, [])
  const speak = useCallback(async (text: string, my: number) => {
    const voice = voiceOn ? await pickVoice(lang) : null
    if (turn.current !== my) return
    setCaption(text)
    const sp = say(text, { voice, lang, muted: !voiceOn })
    current.current = sp
    vidya.current?.speak(sp)
    await sp.done
    if (turn.current === my) vidya.current?.speak(null)
  }, [lang, voiceOn, vidya])
  // leaving, or changing the language or voice, never leaves the old voice running
  useEffect(() => stop, [lang, voiceOn, stop])
  return { begin, live, speak, stop, caption, setCaption }
}
