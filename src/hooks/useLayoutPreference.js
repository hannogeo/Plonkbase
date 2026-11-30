import { useCallback, useState } from 'react'

const STORAGE_KEY = 'plonkbase:layout:v2'
const LAYOUTS = ['list', 'cards']

export function useLayoutPreference() {
  const [layout, setLayoutState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return LAYOUTS.includes(saved) ? saved : 'list'
    } catch {
      return 'list'
    }
  })

  const setLayout = useCallback((next) => {
    if (!LAYOUTS.includes(next)) return
    setLayoutState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage can be unavailable in private browsing.
    }
  }, [])

  return [layout, setLayout]
}
