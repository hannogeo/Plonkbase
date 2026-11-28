import { useState, useEffect, useRef } from 'react'
import { MapContainer, Marker } from 'react-leaflet'
import MapTileLayer from './MapTileLayer'
import { resolveStreetViewUrl } from '../../lib/streetview'
import L from 'leaflet'
import FitBounds from './FitBounds'
import ConfirmDialog from '../ui/ConfirmDialog'

const PIN_COLORS = ['#e53935', '#1e88e5', '#43a047']

function createPinIcon(color) {
  return L.divIcon({
    html: `<svg width="25" height="34" viewBox="0 0 25 34" xmlns="http://www.w3.org/2000/svg">
      <path d="M12.5 0C5.6 0 0 5.6 0 12.5C0 22.5 12.5 34 12.5 34S25 22.5 25 12.5C25 5.6 19.4 0 12.5 0Z" fill="${color}"/>
      <circle cx="12.5" cy="12" r="4.5" fill="white"/>
    </svg>`,
    className: '',
    iconSize: [25, 34],
    iconAnchor: [12.5, 34],
  })
}

const pinIcons = PIN_COLORS.map((c) => createPinIcon(c))

function highlightText(text, term) {
  if (!term) return text
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'))
  return parts.map((part, i) =>
    part.toLowerCase() === term.toLowerCase()
      ? <mark key={i} className="bg-[var(--color-ink)] text-[var(--color-surface)] rounded px-0.5">{part}</mark>
      : part
  )
}

export default function MetaCard({ meta, index, onEdit, onDelete, highlight }) {
  const [showConfirm, setShowConfirm] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)

  const examples = meta.examples || []
  const svIndex = typeof meta.streetViewIndex === 'number' ? meta.streetViewIndex : 0
  const svExample = examples.length > 0 ? examples[Math.min(svIndex, examples.length - 1)] : null

  // Build static thumbnail URL from stored params (no iframe, no interaction)
  function buildThumbUrl(ex) {
    if (!ex || !ex.panoid) return null
    const heading = ex.heading ?? 0
    const pitch = ex.pitch ?? 0
    const fov = ex.fov ?? 90
    return `https://streetviewpixels-pa.googleapis.com/v1/thumbnail?panoid=${encodeURIComponent(ex.panoid)}&cb_client=maps_sv.tactile.gps&w=640&h=480&yaw=${heading}&pitch=${pitch}&thumbfov=${fov}`
  }

  // Build embedUrl from stored params (fallback for old metas without thumb)
  function buildEmbedUrl(ex) {
    if (!ex) return null
    if (ex.embedUrl) return ex.embedUrl
    if (ex.panoid && ex.lat && ex.lng) {
      const heading = ex.heading ?? 0
      const pitch = ex.pitch ?? 0
      const fov = ex.fov ?? 75
      const zoomFactor = Math.max(0, Math.min(4, (93.45191850432671 - fov) / 23.593191040721845))
      return `https://www.google.com/maps/embed?pb=!4v1!6m8!1m7!1s${encodeURIComponent(ex.panoid)}!2m2!1d${ex.lat}!2d${ex.lng}!3f${heading}!4f${pitch}!5f${zoomFactor}`
    }
    return null
  }

  const svExampleUrl = svExample ? svExample.url : null
  const svExampleHasThumb = svExample ? !!buildThumbUrl(svExample) : false

  const [resolvedThumbUrl, setResolvedThumbUrl] = useState(null)
  const [resolvedEmbedUrl, setResolvedEmbedUrl] = useState(null)
  const [iframeLoaded, setIframeLoaded] = useState(false)

  useEffect(() => {
    setResolvedThumbUrl(null)
    setResolvedEmbedUrl(null)
    setIframeLoaded(false)
    if (!svExample || buildThumbUrl(svExample)) return
    let cancelled = false
    resolveStreetViewUrl(svExample.url).then((u) => {
      if (!cancelled && u) {
        setResolvedEmbedUrl(u.embedUrl)
        setResolvedThumbUrl(u.thumbUrl)
      }
    })
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svExampleUrl, svExampleHasThumb])

  const thumbUrl = svExample ? (buildThumbUrl(svExample) || resolvedThumbUrl) : null
  const embedUrl = svExample ? (buildEmbedUrl(svExample) || resolvedEmbedUrl) : null
  const menuRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return
    function handleClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [menuOpen])

  useEffect(() => {
    if (!expanded) return
    function handleKey(e) {
      if (e.key === 'Escape') setExpanded(false)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [expanded])

  function renderMap() {
    return (
      <>
        <MapTileLayer />
        <FitBounds markers={meta.mapData.markers} />
        {meta.mapData.markers?.map((m, i) => (
          <Marker key={i} position={[m.lat, m.lng]} icon={pinIcons[i]} />
        ))}
      </>
    )
  }

  return (
    <>
      <div className="group relative bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-lg p-5">
        <div className="flex items-start gap-4">
          <span className="text-xs text-[var(--color-ink-faint)] tabular-nums pt-0.5 shrink-0 w-6 text-right">
            {index}
          </span>
          <div className="flex-1 min-w-0 space-y-3">
            {meta.text && (
              <p className="text-sm text-[var(--color-ink)] whitespace-pre-wrap break-words leading-relaxed">
                {highlight ? highlightText(meta.text, highlight) : meta.text}
              </p>
            )}

            {meta.mapData && (
              <div className="relative rounded-md overflow-hidden border border-[var(--color-border)]">
                {!expanded && (
                  svExample ? (
                    <div className="flex h-[480px]">
                      <div className="relative flex-1 min-w-0">
                        <MapContainer
                          center={[0, 0]}
                          zoom={2}
                          style={{ height: '100%', width: '100%' }}
                          scrollWheelZoom={true}
                          dragging={true}
                          doubleClickZoom={false}
                          touchZoom={true}
                          className="collection-map"
                        >
                          {renderMap()}
                        </MapContainer>
                        <button
                          onClick={() => setExpanded(true)}
                          className="absolute top-2 right-2 z-[5] w-7 h-7 flex items-center justify-center rounded bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)] shadow-sm transition-colors cursor-pointer"
                          title="Expand map"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M15 3h6v6"/>
                            <path d="M9 21H3v-6"/>
                            <path d="M21 3l-7 7"/>
                            <path d="M3 21l7-7"/>
                          </svg>
                        </button>
                      </div>
                      <div className="flex-1 min-w-0 border-l border-[var(--color-border)] bg-[var(--color-surface-sunken)] relative">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={svExample.title || 'Street View'}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : embedUrl ? (
                          <>
                            {!iframeLoaded && (
                              <div className="absolute inset-0 flex items-center justify-center text-xs text-[var(--color-ink-faint)] bg-[var(--color-surface-sunken)] z-10">
                                Loading Street View…
                              </div>
                            )}
                            <iframe
                              key={`${meta.id}-${embedUrl}`}
                              src={embedUrl}
                              title={svExample.title || 'Street View'}
                              loading="lazy"
                              allowFullScreen
                              referrerPolicy="no-referrer-when-downgrade"
                              className="w-full h-full border-0"
                              onLoad={() => setIframeLoaded(true)}
                            />
                          </>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-[var(--color-ink-faint)]">
                            Loading Street View…
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="relative h-[480px]">
                      <MapContainer
                        center={[0, 0]}
                        zoom={2}
                        style={{ height: '100%', width: '100%' }}
                        scrollWheelZoom={true}
                        dragging={true}
                        doubleClickZoom={false}
                        touchZoom={true}
                        className="collection-map"
                      >
                        {renderMap()}
                      </MapContainer>
                      <button
                        onClick={() => setExpanded(true)}
                        className="absolute top-2 right-2 z-[5] w-7 h-7 flex items-center justify-center rounded bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)] shadow-sm transition-colors cursor-pointer"
                        title="Expand map"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M15 3h6v6"/>
                          <path d="M9 21H3v-6"/>
                          <path d="M21 3l-7 7"/>
                          <path d="M3 21l7-7"/>
                        </svg>
                      </button>
                    </div>
                  )
                )}
              </div>
            )}

            {meta.examples && meta.examples.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                {meta.examples.map((ex, i) => (
                  <a
                    key={i}
                    href={ex.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 opacity-50">
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                      <polyline points="15 3 21 3 21 9"/>
                      <line x1="10" y1="14" x2="21" y2="3"/>
                    </svg>
                    <span className="truncate">{ex.title}</span>
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="relative shrink-0" ref={menuRef}>
            {onEdit && (
              <>
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  className="opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center rounded text-[var(--color-ink-faint)] hover:text-[var(--color-ink)] hover:bg-[var(--color-border)]/40 transition-all cursor-pointer"
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                    <circle cx="8" cy="3" r="1.5"/>
                    <circle cx="8" cy="8" r="1.5"/>
                    <circle cx="8" cy="13" r="1.5"/>
                  </svg>
                </button>

                {menuOpen && (
                  <div className="absolute right-0 top-full mt-1 bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-md shadow-sm py-1 min-w-[120px] z-20">
                    <button
                      onClick={() => { setMenuOpen(false); onEdit(meta) }}
                      className="w-full text-left px-3 py-2 text-sm text-[var(--color-ink)] hover:bg-[var(--color-border)]/30 transition-colors cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => { setMenuOpen(false); setShowConfirm(true) }}
                      className="w-full text-left px-3 py-2 text-sm text-[var(--color-danger)] hover:bg-[var(--color-danger)]/5 transition-colors cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {expanded && (
        <div
          className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/40 p-6 sm:p-10 animate-overlay-in"
          onClick={() => setExpanded(false)}
        >
          <div
            className="relative w-full max-w-6xl h-[80vh] rounded-lg overflow-hidden border border-[var(--color-border)] shadow-2xl bg-[var(--color-surface)] animate-map-pop-in flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {meta.text && (
              <div className="px-4 py-3 border-b border-[var(--color-border)] text-sm text-[var(--color-ink)] whitespace-pre-wrap break-words">
                {meta.text}
              </div>
            )}
            <div className="flex-1 min-h-0 flex">
              <div className="relative flex-1 min-w-0">
                <MapContainer
                  center={[0, 0]}
                  zoom={2}
                  style={{ height: '100%', width: '100%' }}
                  scrollWheelZoom={true}
                  dragging={true}
                  doubleClickZoom={true}
                  touchZoom={true}
                  className="collection-map"
                >
                  {renderMap()}
                </MapContainer>
              </div>
              {svExample && (
                <div className="flex-1 min-w-0 border-l border-[var(--color-border)] bg-[var(--color-surface-sunken)] relative">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={svExample.title || 'Street View'}
                      className="w-full h-full object-cover"
                    />
                  ) : embedUrl ? (
                    <>
                      {!iframeLoaded && (
                        <div className="absolute inset-0 flex items-center justify-center text-xs text-[var(--color-ink-faint)] bg-[var(--color-surface-sunken)] z-10">
                          Loading Street View…
                        </div>
                      )}
                      <iframe
                        key={`${meta.id}-${embedUrl}`}
                        src={embedUrl}
                        title={svExample.title || 'Street View'}
                        allowFullScreen
                        referrerPolicy="no-referrer-when-downgrade"
                        className="w-full h-full border-0"
                        onLoad={() => setIframeLoaded(true)}
                      />
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[var(--color-ink-faint)]">
                      Loading Street View…
                    </div>
                  )}
                </div>
              )}
            </div>
            <button
              onClick={() => setExpanded(false)}
              className="absolute top-3 right-3 z-[10000] w-8 h-8 flex items-center justify-center rounded-md bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)] shadow-sm transition-colors cursor-pointer"
              title="Close"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>
      )}

      {onDelete && (
        <ConfirmDialog
          open={showConfirm}
          onClose={() => setShowConfirm(false)}
          onConfirm={() => onDelete(meta.id)}
          title="Delete meta"
          message="Remove this meta? Can't be undone."
        />
      )}
    </>
  )
}
