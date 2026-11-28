import { useState, useEffect } from 'react'

export default function StreetViewPane({ thumbUrl, fallbackThumbUrl, embedUrl, linkUrl, title, loading }) {
  const [imageFailed, setImageFailed] = useState(false)
  const [currentSrc, setCurrentSrc] = useState(thumbUrl)
  const [iframeLoaded, setIframeLoaded] = useState(false)

  // The link is resolved after render, so thumbUrl can arrive later.
  useEffect(() => {
    setCurrentSrc(thumbUrl)
    setImageFailed(false)
  }, [thumbUrl])

  function handleError() {
    if (fallbackThumbUrl && currentSrc !== fallbackThumbUrl) {
      setCurrentSrc(fallbackThumbUrl)
      return
    }
    setImageFailed(true)
  }

  // A retired panorama returns a valid JPEG that is just one flat colour.
  // Sample the decoded image and switch to the coordinates-based URL in that case.
  function handleLoad(event) {
    if (!fallbackThumbUrl || currentSrc === fallbackThumbUrl) return
    try {
      const canvas = document.createElement('canvas')
      canvas.width = 8
      canvas.height = 8
      const context = canvas.getContext('2d')
      if (!context) return
      context.drawImage(event.currentTarget, 0, 0, 8, 8)
      const { data } = context.getImageData(0, 0, 8, 8)
      let uniform = true
      for (let i = 4; i < data.length; i += 4) {
        if (data[i] !== data[0] || data[i + 1] !== data[1] || data[i + 2] !== data[2]) {
          uniform = false
          break
        }
      }
      if (uniform) setCurrentSrc(fallbackThumbUrl)
    } catch {
      // Cross-origin canvas access can be blocked; keep the image as-is.
    }
  }

  if (thumbUrl && !imageFailed) {
    const image = (
      <img
        src={currentSrc}
        alt={title || 'Street View'}
        loading="lazy"
        crossOrigin="anonymous"
        onError={handleError}
        onLoad={handleLoad}
        className="w-full h-full object-cover"
      />
    )
    return (
      <div className="relative w-full h-full bg-[var(--color-surface-sunken)]">
        {linkUrl ? (
          <a
            href={linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open in Street View"
            className="block w-full h-full cursor-pointer"
          >
            {image}
          </a>
        ) : image}
      </div>
    )
  }

  if (embedUrl) {
    return (
      <div className="relative w-full h-full bg-[var(--color-surface-sunken)]">
        {!iframeLoaded && (
          <div className="absolute inset-0 z-10 flex items-center justify-center text-xs text-[var(--color-ink-faint)] bg-[var(--color-surface-sunken)]">
            Loading Street View…
          </div>
        )}
        <iframe
          src={embedUrl}
          title={title || 'Street View'}
          loading="lazy"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
          onLoad={() => setIframeLoaded(true)}
          className="w-full h-full border-0"
        />
      </div>
    )
  }

  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-4 text-center bg-[var(--color-surface-sunken)]">
      <span className="text-xs text-[var(--color-ink-faint)]">
        {loading ? 'Loading Street View…' : 'Street View unavailable'}
      </span>
      {linkUrl && (
        <a
          href={linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-[var(--color-accent-ink)] hover:underline"
        >
          Open in Street View
        </a>
      )}
    </div>
  )
}
