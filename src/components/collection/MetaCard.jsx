import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { MapContainer, Marker } from 'react-leaflet'
import MapTileLayer from './MapTileLayer'
import AreaOverlay from './AreaOverlay'
import StreetViewPane from './StreetViewPane'
import { resolveStreetViewUrl } from '../../lib/streetview'
import L from 'leaflet'
import FitBounds from './FitBounds'
import ConfirmDialog from '../ui/ConfirmDialog'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'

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
  const menuRef = useRef(null)
  const cardRef = useRef(null)

  const examples = meta.examples || []
  const savedIndex = Number.isInteger(meta.streetViewIndex) ? meta.streetViewIndex : 0
  const svExample = examples.length > 0
    ? examples[Math.min(Math.max(savedIndex, 0), examples.length - 1)]
    : null
  const svUrl = svExample?.url || null
  const [svResolved, setSvResolved] = useState(null)
  const [svLoading, setSvLoading] = useState(false)
  const [svNearViewport, setSvNearViewport] = useState(false)

  useEffect(() => {
    if (!svUrl || svNearViewport) return
    const el = cardRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setSvNearViewport(true)
      return
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setSvNearViewport(true)
        observer.disconnect()
      }
    }, { rootMargin: '600px 0px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [svUrl, svNearViewport])

  useEffect(() => {
    if (!svUrl || !svNearViewport) {
      setSvResolved(null)
      setSvLoading(false)
      return
    }
    setSvResolved(null)
    setSvLoading(true)
    let cancelled = false
    resolveStreetViewUrl(svUrl)
      .then((resolved) => {
        if (!cancelled) {
          setSvResolved(resolved)
          setSvLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) setSvLoading(false)
      })
    return () => { cancelled = true }
  }, [svUrl, svNearViewport])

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

  useBodyScrollLock(expanded)

  useEffect(() => {
    if (!expanded) return
    function handleKey(e) {
      if (e.key === 'Escape') setExpanded(false)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [expanded])

  const areas = meta.mapData.areas || []

  function renderMap() {
    return (
      <>
        <MapTileLayer />
        <FitBounds markers={meta.mapData.markers} areas={areas} />
        {areas.length > 0 && <AreaOverlay areas={areas} />}
        {meta.mapData.markers?.map((m, i) => (
          <Marker key={i} position={[m.lat, m.lng]} icon={pinIcons[i]} />
        ))}
      </>
    )
  }

  return (
    <>
      <div ref={cardRef} data-meta-id={meta.id} className="group relative bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-lg p-5">
        <div className="flex items-start gap-4">
          <span className="text-xs text-[var(--color-ink-faint)] tabular-nums pt-0.5 shrink-0 w-6 text-right">
            {index}
          </span>
          <div className="flex-1 min-w-0 space-y-3">
            {(meta.text || meta.draft === true) && (
              <div className="flex flex-wrap items-start gap-2">
                {meta.draft === true && (
                  <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-sunken)] font-mono text-[10px] uppercase tracking-wider text-[var(--color-ink-muted)]">
                    Draft
                  </span>
                )}
                {meta.text && (
                  <p className="min-w-0 flex-1 text-sm text-[var(--color-ink)] whitespace-pre-wrap break-words leading-relaxed">
                    {highlight ? highlightText(meta.text, highlight) : meta.text}
                  </p>
                )}
              </div>
            )}

            {meta.mapData && (
              <div className={`relative rounded-md overflow-hidden border border-[var(--color-border)] ${svExample ? 'h-[480px]' : 'h-[360px]'}`}>
                {!expanded && (
                  <div className="flex h-full">
                    <div className="relative flex-1 min-w-0 h-full">
                      <MapContainer
                        center={[0, 0]}
                        zoom={2}
                        fadeAnimation={false}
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
                    {svExample && (
                      <div className="flex-1 min-w-0 h-full border-l border-[var(--color-border)]">
                        <StreetViewPane
                          key={svResolved?.thumbUrl || svUrl}
                          thumbUrl={svResolved?.thumbUrl}
                          fallbackThumbUrl={svResolved?.fallbackThumbUrl}
                          embedUrl={svResolved?.embedUrl}
                          linkUrl={svUrl}
                          title={svExample.title || 'Street View'}
                          loading={svLoading}
                        />
                      </div>
                    )}
                  </div>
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
                  <div className="absolute right-0 top-full mt-1 w-36 bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-md shadow-lg py-1 z-[10000] animate-menu-in">
                    <button
                      onClick={() => { onEdit(meta); setMenuOpen(false) }}
                      className="w-full px-3 py-2 text-left text-sm text-[var(--color-ink)] hover:bg-[var(--color-surface-sunken)]"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => { setShowConfirm(true); setMenuOpen(false) }}
                      className="w-full px-3 py-2 text-left text-sm text-[var(--color-danger)] hover:bg-[var(--color-surface-sunken)]"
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

      {expanded && createPortal(
        <div
          className="fixed inset-0 h-dvh z-[9000] bg-black/40 backdrop-blur-sm animate-overlay-in"
          onClick={() => setExpanded(false)}
        >
          <div className="w-full h-full flex items-center justify-center p-4 sm:p-8">
            <div
              className="relative w-full max-w-6xl h-[80dvh] max-h-[90dvh] rounded-lg overflow-hidden border border-[var(--color-border)] shadow-2xl bg-[var(--color-surface)] animate-map-pop-in flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex-1 min-h-0">
                <MapContainer
                  center={[0, 0]}
                  zoom={2}
                  fadeAnimation={false}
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
              <button
                onClick={() => setExpanded(false)}
                className="absolute top-2 right-2 z-[10000] w-7 h-7 flex items-center justify-center rounded-md bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)] shadow-sm transition-colors cursor-pointer"
                title="Close"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <ConfirmDialog
        open={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={() => onDelete?.(meta.id)}
        title="Delete meta?"
        message="This meta will be removed from the collection."
      />
    </>
  )
}