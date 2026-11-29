import { useState, useEffect, useCallback } from 'react'

const LOAD_TIMEOUT_MS = 6000

// Google sometimes answers with a valid JPEG that is a single flat colour.
// Sampling a small grid catches that case without trusting HTTP status alone.
function isBlankImage(image) {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 16
    canvas.height = 12
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return false
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
    const min = [255, 255, 255]
    const max = [0, 0, 0]
    for (let i = 0; i < data.length; i += 4) {
      for (let channel = 0; channel < 3; channel++) {
        min[channel] = Math.min(min[channel], data[i + channel])
        max[channel] = Math.max(max[channel], data[i + channel])
      }
    }
    return max.every((value, channel) => value - min[channel] <= 8)
  } catch {
    // Canvas access can be blocked by CORS. The image still rendered, so keep it.
    return false
  }
}

export default function StreetViewPane({ thumbUrl, fallbackThumbUrl, embedUrl, linkUrl, title, loading }) {
  const [currentSrc, setCurrentSrc] = useState(thumbUrl)
  const [imageStatus, setImageStatus] = useState(thumbUrl ? 'pending' : 'failed')
  const [triedFallback, setTriedFallback] = useState(false)
  const [iframeLoaded, setIframeLoaded] = useState(false)
  const [iframeFailed, setIframeFailed] = useState(false)

  // The link is resolved after render, so thumbUrl can arrive later.
  useEffect(() => {
    setCurrentSrc(thumbUrl)
    setTriedFallback(false)
    setImageStatus(thumbUrl ? 'pending' : 'failed')
  }, [thumbUrl])

  const failImage = useCallback(() => {
    if (fallbackThumbUrl && currentSrc !== fallbackThumbUrl && !triedFallback) {
      setTriedFallback(true)
      setCurrentSrc(fallbackThumbUrl)
      setImageStatus('pending')
      return
    }
    setImageStatus('failed')
  }, [fallbackThumbUrl, currentSrc, triedFallback])

  function handleLoad(event) {
    if (isBlankImage(event.currentTarget)) {
      failImage()
      return
    }
    setImageStatus('ready')
  }

  // A missing onLoad/onError would otherwise leave the spinner up forever.
  useEffect(() => {
    if (!currentSrc || imageStatus !== 'pending') return
    const timer = setTimeout(failImage, LOAD_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [currentSrc, imageStatus, failImage])

  useEffect(() => {
    if (!embedUrl || iframeLoaded) return
    const timer = setTimeout(() => setIframeFailed(true), LOAD_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [embedUrl, iframeLoaded])

  if (thumbUrl && imageStatus !== 'failed') {
    const image = (
      <img
        src={currentSrc}
        alt={title || 'Street View'}
        loading="lazy"
        crossOrigin="anonymous"
        onError={failImage}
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
        {(loading || imageStatus === 'pending') && (
          <div className="absolute inset-0 z-10 flex items-center justify-center text-xs text-[var(--color-ink-faint)] bg-[var(--color-surface-sunken)]">
            Loading Street View…
          </div>
        )}
      </div>
    )
  }

  if (embedUrl && !iframeFailed) {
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
