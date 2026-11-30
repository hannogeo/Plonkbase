import { useEffect } from 'react'

// Hiding the page scrollbar otherwise makes the content jump a few pixels to
// the right. Reserve the same width on the body while an overlay is open.
export function useBodyScrollLock(locked) {
  useEffect(() => {
    if (!locked) return

    const body = document.body
    const previousOverflow = body.style.overflow
    const previousPaddingRight = body.style.paddingRight
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth

    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`
    body.style.overflow = 'hidden'

    return () => {
      body.style.overflow = previousOverflow
      body.style.paddingRight = previousPaddingRight
    }
  }, [locked])
}
