import { useState, useEffect } from 'react'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import MapEditor from './MapEditor'
import { resolveStreetViewUrl } from '../../lib/streetview'

const MAX_EXAMPLES = 3
const MAX_CHARS = 1000
const URL_PATTERN = /^https:\/\/maps\.app\.goo\.gl\/.+/

function MetaForm({ onSubmit, initialText, initialMapData, initialExamples, initialStreetViewIndex, submitLabel, externalError }) {
  const [text, setText] = useState(initialText || '')
  const [mapData, setMapData] = useState(initialMapData || null)
  const [useMap, setUseMap] = useState(!!initialMapData)
  const [examples, setExamples] = useState(initialExamples || [])
  const [streetViewIndex, setStreetViewIndex] = useState(initialStreetViewIndex ?? 0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Picker state for the selected Street View example
  const [svResolved, setSvResolved] = useState(null) // { panoid, lat, lng }
  const [svHeading, setSvHeading] = useState(0)
  const [svPitch, setSvPitch] = useState(0)
  const [svFov, setSvFov] = useState(75)
  const [svResolving, setSvResolving] = useState(false)

  useEffect(() => {
    if (examples.length === 0) return
    if (streetViewIndex > examples.length - 1) {
      setStreetViewIndex(examples.length - 1)
    }
  }, [examples.length, streetViewIndex])

  // Resolve the selected SV example and seed picker values
  useEffect(() => {
    const ex = examples[streetViewIndex]
    if (!ex || !ex.url || !URL_PATTERN.test(ex.url)) {
      setSvResolved(null)
      return
    }
    let cancelled = false
    setSvResolving(true)
    resolveStreetViewUrl(ex.url).then((resolved) => {
      if (cancelled) return
      setSvResolving(false)
      if (!resolved) {
        setSvResolved(null)
        return
      }
      setSvResolved({ panoid: resolved.panoid, lat: resolved.lat, lng: resolved.lng })
      // Seed picker from stored params if present, else default to 0 pitch (level)
      setSvHeading(ex.heading ?? resolved.heading ?? 0)
      setSvPitch(ex.pitch ?? 0)
      setSvFov(ex.fov ?? resolved.fov ?? 75)
    })
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streetViewIndex, examples[streetViewIndex]?.url])

  function updateExample(index, field, value) {
    const updated = [...examples]
    updated[index] = { ...updated[index], [field]: value }
    setExamples(updated)
  }

  function addExample() {
    if (examples.length >= MAX_EXAMPLES) return
    setExamples([...examples, { title: '', url: '' }])
  }

  function removeExample(index) {
    setExamples(examples.filter((_, i) => i !== index))
    if (index === streetViewIndex) setStreetViewIndex(0)
    else if (index < streetViewIndex) setStreetViewIndex(streetViewIndex - 1)
  }

  function getValidExamples() {
    return examples
      .filter((e) => e.url.trim())
      .map((e, i) => ({
        title: e.title.trim() || `Example ${i + 1}`,
        url: e.url.trim(),
      }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const validExamples = getValidExamples()
    if (!text.trim()) {
      setError('Description is required')
      return
    }
    if (!(useMap && mapData)) {
      setError('A map is required')
      return
    }
    if (validExamples.length === 0) {
      setError('Add at least one Street View example link')
      return
    }
    for (const ex of validExamples) {
      if (!URL_PATTERN.test(ex.url)) {
        setError('Example links must be from maps.app.goo.gl')
        return
      }
    }

    setLoading(true)
    setError('')
    try {
      // Resolve the SV example and apply picker params
      const svIdx = Math.min(streetViewIndex, validExamples.length - 1)
      const resolved = await resolveStreetViewUrl(validExamples[svIdx].url)
      const exWithParams = validExamples.map((ex, i) => {
        if (i !== svIdx) return ex
        const zoomFactor = Math.max(0, Math.min(4, (93.45191850432671 - svFov) / 23.593191040721845))
        const embedUrl = resolved
          ? `https://www.google.com/maps/embed?pb=!4v1!6m8!1m7!1s${encodeURIComponent(resolved.panoid)}!2m2!1d${resolved.lat}!2d${resolved.lng}!3f${svHeading}!4f${svPitch}!5f${zoomFactor}`
          : null
        return {
          ...ex,
          heading: svHeading,
          pitch: svPitch,
          fov: svFov,
          panoid: resolved ? resolved.panoid : ex.panoid,
          lat: resolved ? resolved.lat : ex.lat,
          lng: resolved ? resolved.lng : ex.lng,
          embedUrl,
        }
      })
      await onSubmit({
        text: text.trim(),
        mapData: useMap ? mapData : null,
        examples: exWithParams.length > 0 ? exWithParams : null,
        streetViewIndex: svIdx,
      })
    } catch (err) {
      setError(err.message)
    }
    setLoading(false)
  }

  const showErr = error || externalError
  const validCount = getValidExamples().length

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {showErr && (
        <div className="text-sm text-[var(--color-danger)] bg-[var(--color-danger)]/5 border border-[var(--color-danger)]/20 px-3 py-2 rounded-md">
          {showErr}
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-1.5 uppercase tracking-wider">
          Description (required)
        </label>
        <div className="relative">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX_CHARS))}
            placeholder="What's the meta?"
            rows={4}
            className="w-full px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors resize-none leading-relaxed"
          />
          <span className={`absolute bottom-2.5 right-2 pointer-events-none text-[11px] tabular-nums ${text.length > MAX_CHARS * 0.9 ? 'text-[var(--color-danger)]' : 'text-[var(--color-ink-faint)]'}`}>
            {text.length}/{MAX_CHARS}
          </span>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-[var(--color-ink-muted)] uppercase tracking-wider">
            Map (required)
          </label>
        </div>
        {useMap ? (
          <div className="space-y-2">
            <MapEditor value={mapData} onChange={setMapData} />
            <button
              type="button"
              onClick={() => { setUseMap(false); setMapData(null) }}
              className="text-xs font-medium text-[var(--color-danger)] hover:text-[var(--color-danger-hover)] cursor-pointer transition-colors"
            >
              Remove map
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setUseMap(true)}
            className="w-full flex items-center justify-center gap-2 py-6 border border-dashed border-[var(--color-border)] rounded-md text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-border-hover)] hover:bg-[var(--color-surface-raised)] transition-colors cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
            Add map (required)
          </button>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-[var(--color-ink-muted)] uppercase tracking-wider">
            Street View examples (required)
          </label>
          <span className="text-[11px] text-[var(--color-ink-faint)] tabular-nums">
            {examples.length}/{MAX_EXAMPLES}
          </span>
        </div>
        {examples.length > 0 && (
          <div className="space-y-2 mb-3">
            {examples.map((ex, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="text"
                  value={ex.title || ''}
                  onChange={(e) => updateExample(i, 'title', e.target.value.slice(0, 50))}
                  placeholder={`Example ${i + 1}`}
                  className="w-32 shrink-0 px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors"
                />
                <input
                  type="url"
                  value={ex.url || ''}
                  onChange={(e) => updateExample(i, 'url', e.target.value)}
                  placeholder="https://maps.app.goo.gl/..."
                  className="flex-1 min-w-0 px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setStreetViewIndex(i)}
                  title="Show this example as Street View"
                  className={`shrink-0 w-8 h-8 flex items-center justify-center rounded text-[10px] font-semibold border transition-colors cursor-pointer ${
                    streetViewIndex === i
                      ? 'border-[var(--color-accent)] text-[var(--color-surface)] bg-[var(--color-accent)]'
                      : 'border-[var(--color-border)] text-[var(--color-ink-faint)] hover:text-[var(--color-ink)] hover:border-[var(--color-border-hover)]'
                  }`}
                >
                  {streetViewIndex === i ? '✓' : 'SV'}
                </button>
                <button
                  type="button"
                  onClick={() => removeExample(i)}
                  className="shrink-0 w-8 h-8 flex items-center justify-center rounded text-[var(--color-ink-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger)]/5 transition-colors cursor-pointer"
                >
                  &times;
                </button>
              </div>
            ))}
          </div>
        )}
        {examples.length > 0 && examples.length < MAX_EXAMPLES && (
          <button
            type="button"
            onClick={addExample}
            className="text-xs text-[var(--color-ink-faint)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
          >
            + Add
          </button>
        )}
        {examples.length === 0 && (
          <button
            type="button"
            onClick={addExample}
            className="w-full flex items-center justify-center gap-2 py-4 border border-dashed border-[var(--color-border)] rounded-md text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-border-hover)] hover:bg-[var(--color-surface-raised)] transition-colors cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
              <polyline points="15 3 21 3 21 9"/>
              <line x1="10" y1="14" x2="21" y2="3"/>
            </svg>
            Add Street View link (required)
          </button>
        )}

        {/* Interactive pano setup for the selected SV example */}
        {examples.length > 0 && examples[streetViewIndex] && URL_PATTERN.test(examples[streetViewIndex].url || '') && (
          <div className="mt-3 p-3 border border-[var(--color-border)] rounded-md bg-[var(--color-surface-sunken)] space-y-3">
            <div className="flex items-center justify-between">
              <span className="eyebrow">Adjust view</span>
              {svResolving && <span className="text-[10px] text-[var(--color-ink-faint)]">Resolving…</span>}
            </div>
            <div className="h-48 rounded-md overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface)]">
              {svResolved && svResolved.panoid ? (
                <iframe
                  src={`https://www.google.com/maps/embed?pb=!4v1!6m8!1m7!1s${svResolved.panoid}!2m2!1d${svResolved.lat}!2d${svResolved.lng}!3f${svHeading}!4f${svPitch}!5f${Math.max(0, Math.min(4, (93.45191850432671 - svFov) / 23.593191040721845))}`}
                  title="Street View preview"
                  className="w-full h-full border-0"
                  loading="lazy"
                  allowFullScreen
                  referrerPolicy="no-referrer-when-downgrade"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-[var(--color-ink-faint)]">
                  {svResolving ? 'Resolving…' : 'Enter a valid link above'}
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-medium text-[var(--color-ink-muted)] uppercase tracking-wider mb-1">Heading</label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    value={svHeading}
                    onChange={(e) => setSvHeading(parseFloat(e.target.value))}
                    min={0} max={360} step={1}
                    className="flex-1 h-2 accent-[var(--color-accent)]"
                  />
                  <span className="w-16 text-right text-xs text-[var(--color-ink-muted)] tabular-nums">{Math.round(svHeading)}°</span>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-medium text-[var(--color-ink-muted)] uppercase tracking-wider mb-1">Pitch</label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    value={svPitch}
                    onChange={(e) => setSvPitch(parseFloat(e.target.value))}
                    min={-90} max={90} step={1}
                    className="flex-1 h-2 accent-[var(--color-accent)]"
                  />
                  <span className="w-16 text-right text-xs text-[var(--color-ink-muted)] tabular-nums">{Math.round(svPitch)}°</span>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-medium text-[var(--color-ink-muted)] uppercase tracking-wider mb-1">FOV</label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    value={svFov}
                    onChange={(e) => setSvFov(parseFloat(e.target.value))}
                    min={10} max={120} step={1}
                    className="flex-1 h-2 accent-[var(--color-accent)]"
                  />
                  <span className="w-16 text-right text-xs text-[var(--color-ink-muted)] tabular-nums">{Math.round(svFov)}°</span>
                </div>
              </div>
            </div>
            <p className="text-[10px] text-[var(--color-ink-faint)]">
              Drag sliders to adjust the view. The preview updates live.
            </p>
          </div>
        )}
      </div>

      <Button type="submit" disabled={loading || !text.trim() || !(useMap && mapData) || validCount === 0} className="w-full">
        {loading ? 'Saving...' : submitLabel || 'Save'}
      </Button>
    </form>
  )
}

export default function MetaFormModal({ open, onClose, onSubmit, title, initialText, initialMapData, initialExamples, initialStreetViewIndex, submitLabel, error: externalError, formKey }) {
  return (
    <Modal open={open} onClose={onClose} title={title} wide>
      <div key={formKey || 'add'}>
        <MetaForm
          onSubmit={onSubmit}
          initialText={initialText}
          initialMapData={initialMapData}
          initialExamples={initialExamples}
          initialStreetViewIndex={initialStreetViewIndex}
          submitLabel={submitLabel}
          externalError={externalError}
        />
      </div>
    </Modal>
  )
}
