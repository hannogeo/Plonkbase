import { MapContainer, Marker, useMapEvents } from 'react-leaflet'
import MapTileLayer from './MapTileLayer'
import AreaOverlay from './AreaOverlay'
import FitBounds from './FitBounds'
import L from 'leaflet'
import { areaKey, mapDataMode } from '../../lib/geo'

const PIN_COLORS = ['#e53935', '#1e88e5', '#43a047', '#8e24aa', '#00897b', '#f4511e', '#3949ab', '#7cb342', '#d81b60', '#6d4c41']

function createPinIcon(color) {
  return L.divIcon({
    html: `<svg width="25" height="34" viewBox="0 0 25 34" xmlns="http://www.w3.org/2000/svg">
      <path d="M12.5 0C5.6 0 0 5.6 0 12.5C0 22.5 12.5 34 12.5 34S25 22.5 25 12.5C25 5.6 19.4 0 12.5 0Z" fill="${color}"/>
      <circle cx="12.5" cy="12" r="4.5" fill="white"/>
    </svg>`,
    className: 'map-pin-remove',
    iconSize: [25, 34],
    iconAnchor: [12.5, 34],
  })
}

const pinIcons = PIN_COLORS.map((color) => createPinIcon(color))

const MAX_PINS = 10

function ClickHandler({ onAddMarker }) {
  useMapEvents({
    click(e) {
      onAddMarker(e.latlng)
    },
  })
  return null
}

function Segmented({ value, options, onChange }) {
  return (
    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-sunken)]">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
            value === option.value
              ? 'bg-[var(--color-surface-raised)] text-[var(--color-ink)] shadow-sm'
              : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export default function MapEditor({ value, onChange }) {
  const mode = mapDataMode(value)
  const level = value?.areaLevel === 'subdivision' ? 'subdivision' : 'country'
  const markers = value?.markers || []
  const areas = value?.areas || []

  function addMarker(latlng) {
    if (markers.length >= MAX_PINS) return
    onChange({ mode: 'pins', markers: [...markers, { lat: latlng.lat, lng: latlng.lng }] })
  }

  function removeMarker(index) {
    onChange({ mode: 'pins', markers: markers.filter((_, i) => i !== index) })
  }

  function switchMode(next) {
    if (next === mode) return
    if (next === 'pins') onChange({ mode: 'pins', markers: [] })
    else onChange({ mode: 'areas', areaLevel: 'country', areas: [] })
  }

  function switchLevel(next) {
    if (next === level) return
    onChange({ mode: 'areas', areaLevel: next, areas: [] })
  }

  function toggleArea(area) {
    const key = areaKey(area)
    const exists = areas.some((item) => areaKey(item) === key)
    const next = exists ? areas.filter((item) => areaKey(item) !== key) : [...areas, area]
    onChange({ mode: 'areas', areaLevel: level, areas: next })
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          value={mode}
          onChange={switchMode}
          options={[{ value: 'pins', label: 'Pins' }, { value: 'areas', label: 'Areas' }]}
        />
        {mode === 'areas' && (
          <Segmented
            value={level}
            onChange={switchLevel}
            options={[{ value: 'country', label: 'Countries' }, { value: 'subdivision', label: 'Subdivisions' }]}
          />
        )}
      </div>

      <div className="h-[280px] rounded-md overflow-hidden border border-[var(--color-border)]">
        <MapContainer
          center={[0, 0]}
          zoom={2}
          fadeAnimation={false}
          style={{ height: '100%', width: '100%' }}
          className="z-0 collection-map editor-map"
        >
          <MapTileLayer />
          <FitBounds
            markers={mode === 'pins' ? markers : []}
            areas={mode === 'areas' ? areas : []}
            fitKey={`${mode}:${level}`}
          />
          {mode === 'pins' && <ClickHandler onAddMarker={addMarker} />}
          {mode === 'pins' && markers.map((marker, i) => (
            <Marker
              key={i}
              position={[marker.lat, marker.lng]}
              icon={pinIcons[i]}
              title="Click to remove pin"
              alt="Pin. Click to remove."
              riseOnHover
              eventHandlers={{
                click: (e) => {
                  if (e.originalEvent) L.DomEvent.stop(e.originalEvent)
                  removeMarker(i)
                },
              }}
            />
          ))}
          {mode === 'areas' && (
            <AreaOverlay
              mode="select"
              level={level}
              areas={areas}
              onToggle={toggleArea}
            />
          )}
        </MapContainer>
      </div>

      <p className="text-[11px] text-[var(--color-ink-faint)]">
        {mode === 'pins'
          ? `Click the map to place a pin. Click a pin to remove it. ${markers.length >= MAX_PINS ? 'Maximum of ' + MAX_PINS + ' pins reached.' : (MAX_PINS - markers.length) + ' left.'}`
          : level === 'country'
            ? 'Click a country to select it. Click it again to remove it.'
            : 'Click a subdivision to select it. Click it again to remove it. Zoom in to show them.'}
      </p>

      {mode === 'areas' && (
        <p className="text-[10px] text-[var(--color-ink-faint)]">
          Boundaries from{' '}
          <a
            href="/geo/ATTRIBUTION.md"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-[var(--color-ink-muted)]"
          >
            geoBoundaries
          </a>
          .
        </p>
      )}

    </div>
  )
}
