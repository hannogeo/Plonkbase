import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import MapEditor from './MapEditor'
import StreetViewPane from './StreetViewPane'
import { resolveStreetViewUrl } from '../../lib/streetview'
import { hasMapContent } from '../../lib/geo'

const MAX_EXAMPLES = 3
const MAX_CHARS = 1000
const URL_PATTERN = /^https:\/\/maps\.app\.goo\.gl\/.+/

function defaultPosition(metas, editingId) {
  if (!editingId) return 'end'
  const index = metas.findIndex((meta) => meta.id === editingId)
  if (index < 0 || index === metas.length - 1) return 'end'
  return metas[index + 1].id
}

function metaLabel(meta) {
  const text = (meta.text || '').replace(/\s+/g, ' ').trim()
  return text.length > 48 ? text.slice(0, 48) + '…' : (text || 'Untitled meta')
}

function PositionSelect({ value, onChange, options, editingId }) {
  const ref = useRef(null)
  const popupRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState(null)
  const selected = options.find((option) => option.value === value) || options[0]

  useEffect(() => {
    if (!open) return
    function handleClick(e) {
      if (ref.current?.contains(e.target) || popupRef.current?.contains(e.target)) return
      setOpen(false)
    }
    function handleKey(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  function toggle() {
    if (open) {
      setOpen(false)
      return
    }
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const header = 36
    const margin = 8
    const wanted = Math.min(options.length * 36, 256)
    const below = window.innerHeight - rect.bottom
    const above = rect.top
    const capFor = (space) => Math.max(96, Math.min(256, space - header - margin))
    const belowCap = capFor(below)
    const aboveCap = capFor(above)
    const dropUp = belowCap < wanted && aboveCap > belowCap
    setPos({
      top: dropUp ? undefined : rect.bottom + 4,
      bottom: dropUp ? window.innerHeight - rect.top + 4 : undefined,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)),
      width: rect.width,
      maxHeight: dropUp ? aboveCap : belowCap,
    })
    setOpen(true)
  }

  function pick(next) {
    onChange(next)
    setOpen(false)
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="h-[38px] w-full px-3 text-sm bg-[var(--color-surface)] border border-[var(--color-border)] rounded-md text-[var(--color-ink)] flex items-center justify-between gap-2 hover:border-[var(--color-border-hover)] focus:outline-none focus:border-[var(--color-ink)] transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-1.5 py-0.5 rounded font-mono text-[9px] uppercase tracking-wider bg-[var(--color-border)]/50 text-[var(--color-ink-muted)]">
            {selected.kind === 'end' ? 'End' : 'Before'}
          </span>
          <span className="truncate">{selected.label}</span>
        </span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`text-[var(--color-ink-faint)] transition-transform shrink-0 ${open ? 'rotate-180' : ''}`}
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {open && pos && createPortal(
        <div
          ref={popupRef}
          role="listbox"
          className="fixed z-[70] bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-md shadow-lg overflow-hidden"
          style={{ top: pos.top, bottom: pos.bottom, left: pos.left, width: pos.width }}
        >
          <div className="eyebrow px-3 py-2 border-b border-[var(--color-border)]">
            {editingId ? 'Move' : 'Place'}
          </div>
          <div className="overflow-y-auto py-1" style={{ maxHeight: pos.maxHeight }}>
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={option.value === value}
                onClick={() => pick(option.value)}
                className={`w-full text-left px-3 py-1.5 text-sm flex items-center gap-2 transition-colors cursor-pointer ${option.value === value
                  ? 'bg-[var(--color-border)]/40 text-[var(--color-ink)]'
                  : 'text-[var(--color-ink)] hover:bg-[var(--color-border)]/30'}`}
              >
                <span className="w-11 shrink-0 font-mono text-[9px] uppercase tracking-wider text-[var(--color-ink-faint)]">
                  {option.kind === 'end' ? 'End' : 'Before'}
                </span>
                <span className="flex-1 truncate">{option.label}</span>
                {option.value === value && (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[var(--color-accent-ink)]">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                )}
              </button>
            ))}
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

function StatusToggle({ draft, onChange }) {
  return (
    <div className="flex h-[38px] w-full items-center gap-0.5 p-0.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)]">
      {[{ value: false, label: 'Published' }, { value: true, label: 'Draft' }].map((option) => (
        <button
          key={option.label}
          type="button"
          onClick={() => onChange(option.value)}
          title={option.value ? 'Only you can see draft metas' : 'Everyone can see published metas'}
          className={`h-full flex-1 px-2 text-xs font-medium rounded transition-colors cursor-pointer ${draft === option.value
            ? 'bg-[var(--color-surface-raised)] text-[var(--color-ink)] shadow-sm'
            : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function MetaForm({ onSubmit, onClose, initialText, initialMapData, initialExamples, initialStreetViewIndex, submitLabel, externalError, metas = [], editingId, initialDraft, allowDraft }) {
  const [text, setText] = useState(initialText || '')
  const [mapData, setMapData] = useState(initialMapData || null)
  const [examples, setExamples] = useState(initialExamples?.length ? initialExamples : [{ title: '', url: '' }])
  const [streetViewIndex, setStreetViewIndex] = useState(initialStreetViewIndex ?? 0)
  const [preview, setPreview] = useState(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [position, setPosition] = useState(() => defaultPosition(metas, editingId))
  const [draft, setDraft] = useState(!!initialDraft)
  const [error, setError] = useState('')

  const selectedIndex = examples.length > 0
    ? Math.min(Math.max(streetViewIndex, 0), examples.length - 1)
    : 0
  const selectedUrl = examples[selectedIndex]?.url?.trim() || null

  useEffect(() => {
    setPreview(null)
    setPreviewLoading(Boolean(selectedUrl && URL_PATTERN.test(selectedUrl)))
    if (!selectedUrl || !URL_PATTERN.test(selectedUrl)) return
    let cancelled = false
    resolveStreetViewUrl(selectedUrl)
      .then((resolved) => {
        if (!cancelled) {
          setPreview(resolved)
          setPreviewLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) setPreviewLoading(false)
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
    if (!hasMapContent(mapData)) {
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
        mapData,
        examples: validExamples.length > 0 ? validExamples : null,
        streetViewIndex: getStreetViewIndexForSave(),
        position,
        draft,
      })
    } catch (err) {
      setError(err.message)
    }
    setLoading(false)
  }

  const showErr = error || externalError
  const validCount = getValidExamples().length
  const positionOptions = [
    { value: 'end', label: 'At the end', kind: 'end' },
    ...metas.map((meta) => ({
      value: meta.id,
      label: metaLabel(meta),
      kind: 'before',
    })).filter((option) => option.value !== editingId),
  ]

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {showErr && (
        <div className="shrink-0 text-sm text-[var(--color-danger)] bg-[var(--color-danger)]/5 border border-[var(--color-danger)]/20 px-3 py-2 rounded-md">
          {showErr}
        </div>
      )}

      <div className="grid min-h-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="min-w-0 space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <label className="block text-xs font-medium text-[var(--color-ink-muted)] uppercase tracking-wider">
                Description
                <span className="text-[var(--color-danger)]"> *</span>
              </label>
              <span className={'text-[11px] tabular-nums ' + (text.length > MAX_CHARS * 0.9 ? 'text-[var(--color-danger)]' : 'text-[var(--color-ink-faint)]')}>
                {text.length}/{MAX_CHARS}
              </span>
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, MAX_CHARS))}
              placeholder="What's the meta?"
              rows={3}
              className="w-full px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors resize-none leading-relaxed"
            />
          </div>

          <div>
            <div className="mb-2">
              <label className="block text-xs font-medium text-[var(--color-ink-muted)] uppercase tracking-wider">
                Map
                <span className="text-[var(--color-danger)]"> *</span>
              </label>
            </div>
            <MapEditor value={mapData} onChange={setMapData} />
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <label className="block text-xs font-medium text-[var(--color-ink-muted)] uppercase tracking-wider">
                Street View examples
                <span className="text-[var(--color-danger)]"> *</span>
              </label>
              <span className="text-[11px] text-[var(--color-ink-faint)] tabular-nums">
                {examples.length}/{MAX_EXAMPLES}
              </span>
            </div>
            {examples.length > 0 ? (
              <div className="space-y-2">
                {examples.map((ex, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    {examples.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setStreetViewIndex(i)}
                        title="Show this link on the card"
                        aria-label={'Show example ' + (i + 1) + ' on the card'}
                        className="shrink-0 w-5 h-8 flex items-center justify-center rounded text-[var(--color-ink-faint)] hover:text-[var(--color-accent)] transition-colors cursor-pointer"
                      >
                        <span className={'w-3.5 h-3.5 rounded-full border flex items-center justify-center ' + (i === streetViewIndex ? 'border-[var(--color-accent)]' : 'border-[var(--color-border-hover)]')}>
                          {i === streetViewIndex && <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-accent)]" />}
                        </span>
                      </button>
                    )}
                    <input
                      type="text"
                      value={ex.title}
                      onChange={(e) => updateExample(i, 'title', e.target.value.slice(0, 50))}
                      placeholder="Example name"
                      className="w-40 shrink-0 px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors"
                    />
                    <input
                      type="url"
                      value={ex.url}
                      onChange={(e) => updateExample(i, 'url', e.target.value)}
                      placeholder="https://maps.app.goo.gl/..."
                      className="min-w-0 flex-1 px-3 py-2 text-sm bg-transparent border border-[var(--color-border)] rounded-md text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-ink)] transition-colors"
                    />
                    {examples.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeExample(i)}
                        title="Remove link"
                        className="shrink-0 w-7 h-8 flex items-center justify-center rounded text-[var(--color-ink-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger)]/5 transition-colors cursor-pointer"
                      >
                        &times;
                      </button>
                    )}
                  </div>
                ))}
                <div className="flex min-h-5 items-center justify-between gap-3 pt-0.5">
                  {examples.length > 1 ? (
                    <p className="text-[11px] text-[var(--color-ink-faint)]">
                      Select a link to show it on the card.
                    </p>
                  ) : <span />}
                  {examples.length < MAX_EXAMPLES && (
                    <button
                      type="button"
                      onClick={addExample}
                      className="inline-flex items-center rounded-md border border-[var(--color-accent-soft)] bg-[var(--color-accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-accent)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent-hover)] transition-colors cursor-pointer"
                    >
                      + Add
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={addExample}
                className="w-full flex items-center justify-center gap-2 py-5 border border-dashed border-[var(--color-border)] rounded-md text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-border-hover)] hover:bg-[var(--color-surface-raised)] transition-colors cursor-pointer"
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
              <div className="mb-2">
                <label className="block text-xs font-medium text-[var(--color-ink-muted)] uppercase tracking-wider">
                  Card preview
                </label>
              </div>
              <div
                className="mx-auto flex overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-surface-sunken)]"
                style={{ width: '100%', maxWidth: 460, aspectRatio: '856 / 480' }}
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
                      loading={previewLoading}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center px-3 text-center text-[11px] text-[var(--color-ink-faint)]">
                      Enter a Street View link to see the preview
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-4 border-t border-[var(--color-border)] pt-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
          <div className="sm:w-80">
            <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-2 uppercase tracking-wider">
              {editingId ? 'Move to' : 'Add at'}
            </label>
            <PositionSelect
              value={position}
              onChange={setPosition}
              options={positionOptions}
              editingId={editingId}
            />
          </div>
          {allowDraft && (
            <div className="sm:w-52">
              <label className="block text-xs font-medium text-[var(--color-ink-muted)] mb-2 uppercase tracking-wider">
                Status
              </label>
              <StatusToggle draft={draft} onChange={setDraft} />
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={loading || !text.trim() || !hasMapContent(mapData) || validCount === 0}
          >
            {loading ? 'Saving...' : submitLabel || 'Save'}
          </Button>
        </div>
      </div>
    </form>
  )
}

export default function MetaFormModal({ open, onClose, onSubmit, title, initialText, initialMapData, initialExamples, initialStreetViewIndex, submitLabel, error: externalError, formKey, metas = [], editingId, initialDraft, allowDraft }) {
  return (
    <Modal open={open} onClose={onClose} title={title} extraWide dense>
      <div key={formKey || 'add'}>
        <MetaForm
          onSubmit={onSubmit}
          onClose={onClose}
          initialText={initialText}
          initialMapData={initialMapData}
          initialExamples={initialExamples}
          initialStreetViewIndex={initialStreetViewIndex}
          submitLabel={submitLabel}
          externalError={externalError}
          metas={metas}
          editingId={editingId}
          initialDraft={initialDraft}
          allowDraft={allowDraft}
        />
      </div>
    </Modal>
  )
}