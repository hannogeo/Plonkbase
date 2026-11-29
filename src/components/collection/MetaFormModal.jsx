import { useState, useEffect } from 'react'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import MapEditor from './MapEditor'
import StreetViewPane from './StreetViewPane'
import { resolveStreetViewUrl } from '../../lib/streetview'
import { hasMapContent } from '../../lib/geo'

const MAX_EXAMPLES = 3
const MAX_CHARS = 1000
const URL_PATTERN = /^https:\/\/maps\.app\.goo\.gl\/.+/

function MetaForm({ onSubmit, initialText, initialMapData, initialExamples, initialStreetViewIndex, submitLabel, externalError }) {
  const [text, setText] = useState(initialText || '')
  const [mapData, setMapData] = useState(initialMapData || null)
  const [useMap, setUseMap] = useState(!!initialMapData)
  const [examples, setExamples] = useState(initialExamples || [])
  const [streetViewIndex, setStreetViewIndex] = useState(initialStreetViewIndex ?? 0)
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedIndex = examples.length > 0
    ? Math.min(Math.max(streetViewIndex, 0), examples.length - 1)
    : 0
  const selectedUrl = examples[selectedIndex]?.url?.trim() || null

  useEffect(() => {
    setPreview(null)
    if (!selectedUrl || !URL_PATTERN.test(selectedUrl)) return
    let cancelled = false
    resolveStreetViewUrl(selectedUrl).then((resolved) => {
      if (!cancelled) setPreview(resolved)
    })
    return () => { cancelled = true }
  }, [selectedUrl])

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
    if (index < streetViewIndex) setStreetViewIndex(streetViewIndex - 1)
    else if (index === streetViewIndex) setStreetViewIndex(0)
  }

  function getValidExamples() {
    return examples
      .filter((e) => e.url.trim())
      .map((e, i) => ({
        title: e.title.trim() || `Example ${i + 1}`,
        url: e.url.trim(),
      }))
  }

  // Map the chosen raw example index to its position among non-empty links.
  function getStreetViewIndexForSave() {
    let validIndex = 0
    for (let i = 0; i < examples.length; i++) {
      if (!examples[i].url.trim()) continue
      if (i === streetViewIndex) return validIndex
      validIndex++
    }
    return 0
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const validExamples = getValidExamples()
    if (!text.trim()) {
      setError('Description is required')
      return
    }
    if (!(useMap && hasMapContent(mapData))) {
      setError('Add a pin or select an area')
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
      await onSubmit({
        text: text.trim(),
        mapData: useMap ? mapData : null,
        examples: validExamples.length > 0 ? validExamples : null,
        streetViewIndex: getStreetViewIndexForSave(),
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
        <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-1.5 uppercase tracking-wider flex items-center gap-1">
          Description
          <span className="text-[var(--color-danger)]">*</span>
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
          <label className="text-xs font-medium text-[var(--color-ink-muted)] uppercase tracking-wider flex items-center gap-1">
            Map
            <span className="text-[var(--color-danger)]">*</span>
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
            Add map
          </button>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-[var(--color-ink-muted)] uppercase tracking-wider flex items-center gap-1">
            Street View examples
            <span className="text-[var(--color-danger)]">*</span>
          </label>
          <span className="text-[11px] text-[var(--color-ink-faint)] tabular-nums">
            {examples.length}/{MAX_EXAMPLES}
          </span>
        </div>
        {examples.length > 0 && (
          <div className="space-y-2 mb-3">
            {examples.map((ex, i) => (
              <div key={i} className="flex items-center gap-2">
                {examples.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setStreetViewIndex(i)}
                    title="Show this link on the card"
                    aria-label={`Show example ${i + 1} on the card`}
                    className="shrink-0 w-5 h-8 flex items-center justify-center rounded text-[var(--color-ink-faint)] hover:text-[var(--color-accent)] transition-colors cursor-pointer"
                  >
                    <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${i === streetViewIndex ? 'border-[var(--color-accent)]' : 'border-[var(--color-border-hover)]'}`}>
                      {i === streetViewIndex && <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-accent)]" />}
                    </span>
                  </button>
                )}
                <input
                  type="text"
                  value={ex.title}
                  onChange={(e) => updateExample(i, 'title', e.target.value.slice(0, 50))}
                  placeholder={`Example ${i + 1}`}
                  className="w-32 shrink-0 px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors"
                />
                <input
                  type="url"
                  value={ex.url}
                  onChange={(e) => updateExample(i, 'url', e.target.value)}
                  placeholder="https://maps.app.goo.gl/..."
                  className="flex-1 min-w-0 px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors"
                />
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
        {examples.length > 1 && (
          <p className="text-[11px] text-[var(--color-ink-faint)] mb-2">
            Select a link to show it on the card.
          </p>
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
            Add Street View link
          </button>
        )}
      </div>

      {examples.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-medium text-[var(--color-ink-muted)] uppercase tracking-wider">
              Card preview
            </label>
            <span className="text-[11px] text-[var(--color-ink-faint)] tabular-nums">
              Example {selectedIndex + 1}
            </span>
          </div>
          <div
            className="mx-auto flex overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-surface-sunken)]"
            style={{ width: '100%', maxWidth: 499, aspectRatio: '856 / 480' }}
          >
            <div className="flex-1 min-w-0 h-full flex items-center justify-center border-r border-[var(--color-border)] bg-[var(--color-surface-sunken)]">
              <span className="eyebrow text-[var(--color-ink-faint)]">Map</span>
            </div>
            <div className="flex-1 min-w-0 h-full">
              {selectedUrl && URL_PATTERN.test(selectedUrl) ? (
                <StreetViewPane
                  thumbUrl={preview?.thumbUrl}
                  fallbackThumbUrl={preview?.fallbackThumbUrl}
                  embedUrl={preview?.embedUrl}
                  linkUrl={selectedUrl}
                  title={examples[selectedIndex].title || 'Street View'}
                  loading={!preview}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center px-3 text-center text-[11px] text-[var(--color-ink-faint)]">
                  Enter a Street View link to see the preview
                </div>
              )}
            </div>
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--color-ink-faint)]">
            The selected link is shown on the right half of the meta card.
          </p>
        </div>
      )}

      <Button
        type="submit"
        disabled={loading || !text.trim() || !(useMap && hasMapContent(mapData)) || validCount === 0}
        className="w-full"
      >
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