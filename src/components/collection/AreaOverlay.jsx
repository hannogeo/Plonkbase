import { useEffect, useRef, useState } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import { areaKey, loadCountries, loadSubdivisionIndex, loadSubdivisions } from '../../lib/geo'

const COUNTRIES = 'countries'
const MIN_SUBDIVISION_ZOOM = 4
const MAX_VISIBLE_COUNTRIES = 12

function themeColors() {
  const style = getComputedStyle(document.documentElement)
  return {
    accent: style.getPropertyValue('--color-accent').trim() || '#c8492b',
    border: style.getPropertyValue('--color-border-hover').trim() || '#c9bfab',
  }
}

function styleFor({ selected, hovered, colors }) {
  if (selected) {
    return { color: colors.accent, weight: 1.8, opacity: 0.95, fillColor: colors.accent, fillOpacity: 0.42 }
  }
  if (hovered) {
    return { color: colors.accent, weight: 1.3, opacity: 0.9, fillColor: colors.accent, fillOpacity: 0.2 }
  }
  return { color: colors.border, weight: 0.8, opacity: 0.5, fillColor: colors.border, fillOpacity: 0.05 }
}

// Saved areas may come from an older boundary source. Codes can change between
// sources, so fall back to name + country when deciding what to highlight.
function areaAliases(area) {
  const level = area.level || 'country'
  const aliases = [areaKey(area)]
  if (area.name) {
    const country = area.countryCode || area.country || ''
    aliases.push(`name:${level}:${area.name.toLowerCase()}:${country.toLowerCase()}`)
  }
  return aliases
}

function namesMatch(a, b) {
  const x = (a || '').toLowerCase()
  const y = (b || '').toLowerCase()
  return x === y || x.startsWith(y) || y.startsWith(x)
}

function isSelectedArea(area, selected) {
  if (areaAliases(area).some((key) => selected.has(key))) return true
  const level = area.level || 'country'
  const country = (area.countryCode || area.country || '').toLowerCase()
  for (const key of selected) {
    if (!key.startsWith('name:')) continue
    const [, keyLevel, name, keyCountry] = key.split(':')
    if (keyLevel !== level || !namesMatch(name, area.name)) continue
    if (keyCountry && country && keyCountry !== country) continue
    return true
  }
  return false
}

function hasCoordinates(value) {
  if (!Array.isArray(value)) return false
  if (typeof value[0] === 'number') return value.length >= 2
  return value.some(hasCoordinates)
}

function areaFromFeature(feature, level, layer) {
  const props = feature.properties || {}
  const bounds = layer.getBounds()
  const bbox = [bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()]
  if (level === 'country') return { level, code: props.code, name: props.name, bbox }
  return {
    level,
    code: props.code,
    name: props.name,
    countryCode: props.country,
    countryName: props.countryName,
    bbox,
  }
}

function createLayer(data, source, ctx) {
  const { interactive, colors, selectedRef, toggleRef, filter } = ctx

  return L.geoJSON(data, {
    interactive,
    bubblingMouseEvents: false,
    filter: (feature) => hasCoordinates(feature.geometry?.coordinates) && (!filter || filter(feature)),
    style: () => styleFor({ selected: false, hovered: false, colors }),
    onEachFeature: (feature, featureLayer) => {
      featureLayer._area = areaFromFeature(feature, source.level, featureLayer)
      if (!interactive) return

      featureLayer.on('mouseover', () => {
        featureLayer._hovered = true
        featureLayer.setStyle(styleFor({
          selected: isSelectedArea(featureLayer._area, selectedRef.current),
          hovered: true,
          colors,
        }))
      })

      featureLayer.on('mouseout', () => {
        featureLayer._hovered = false
        featureLayer.setStyle(styleFor({
          selected: isSelectedArea(featureLayer._area, selectedRef.current),
          hovered: false,
          colors,
        }))
      })

      featureLayer.on('click', () => {
        toggleRef.current?.(featureLayer._area)
      })
    },
  })
}

/**
 * Draws boundary polygons on the current map.
 *
 * mode="display"  static highlights for saved areas (meta cards, homepage mockups)
 * mode="select"   clickable layer for the meta editor: hover previews, click toggles
 */
export default function AreaOverlay({
  mode = 'display',
  level = 'country',
  areas = [],
  onToggle,
}) {
  const map = useMap()
  const [index, setIndex] = useState(null)
  const [visible, setVisible] = useState([])

  const layersRef = useRef(new Map())
  const sourcesRef = useRef([])
  const colorsRef = useRef(null)
  const selectedRef = useRef(new Set())
  const toggleRef = useRef(onToggle)
  const restyleRef = useRef(() => {})

  if (!colorsRef.current) colorsRef.current = themeColors()
  toggleRef.current = onToggle

  const selectedKeys = areas.flatMap(areaAliases)
  const selectedSignature = selectedKeys.join('|')
  selectedRef.current = new Set(selectedKeys)

  function restyle() {
    const colors = colorsRef.current
    for (const entry of layersRef.current.values()) {
      entry.layer.eachLayer((featureLayer) => {
        if (!featureLayer._area) return
        featureLayer.setStyle(styleFor({
          selected: isSelectedArea(featureLayer._area, selectedRef.current),
          hovered: featureLayer._hovered,
          colors,
        }))
      })
    }
  }
  restyleRef.current = restyle

  const sources = []
  if (mode === 'display') {
    if (areas.some((area) => (area.level || 'country') === 'country')) {
      sources.push({ key: COUNTRIES, level: 'country', load: loadCountries })
    }
    const countryCodes = [...new Set(
      areas.filter((area) => area.level === 'subdivision').map((area) => area.countryCode).filter(Boolean)
    )]
    for (const code of countryCodes) {
      sources.push({ key: `adm1:${code}`, level: 'subdivision', load: () => loadSubdivisions(code) })
    }
  } else if (level === 'country') {
    sources.push({ key: COUNTRIES, level: 'country', load: loadCountries })
  } else {
    for (const code of visible) {
      sources.push({ key: `adm1:${code}`, level: 'subdivision', load: () => loadSubdivisions(code) })
    }
  }

  sourcesRef.current = sources
  // Cards only draw the selected shapes, so their layers are rebuilt when the
  // selection changes. The editor keeps every feature clickable.
  const signature = `${mode}:${sources.map((source) => source.key).join('|')}${mode === 'display' ? `:${selectedSignature}` : ''}`

  useEffect(() => {
    let cancelled = false
    const wanted = new Map(sourcesRef.current.map((source) => [source.key, source]))

    for (const [key, entry] of layersRef.current) {
      if (!wanted.has(key)) {
        map.removeLayer(entry.layer)
        layersRef.current.delete(key)
      }
    }

    for (const [key, source] of wanted) {
      if (layersRef.current.has(key)) continue
      source.load().then((data) => {
        if (cancelled || !data || layersRef.current.has(key)) return
        const layer = createLayer(data, source, {
          map,
          interactive: mode === 'select',
          colors: colorsRef.current,
          selectedRef,
          toggleRef,
          filter: mode === 'display'
            ? (feature) => {
                const p = feature.properties || {}
                return isSelectedArea({
                  level: source.level,
                  code: p.code,
                  name: p.name,
                  countryCode: p.country,
                }, selectedRef.current)
              }
            : undefined,
        })
        layer.addTo(map)
        layer.bringToFront()
        layersRef.current.set(key, { layer })
        restyleRef.current()
      })
    }

    return () => { cancelled = true }
  }, [signature, map, mode])

  useEffect(() => {
    const layers = layersRef.current
    return () => {
      for (const entry of layers.values()) map.removeLayer(entry.layer)
      layers.clear()
    }
  }, [map])

  useEffect(() => {
    restyleRef.current()
  }, [selectedSignature])

  // Pointer events can be missed when the map moves or the user leaves it.
  // Clear hover styling explicitly so polygons don't stay tinted.
  useEffect(() => {
    const clearHover = () => {
      let changed = false
      for (const entry of layersRef.current.values()) {
        entry.layer.eachLayer((featureLayer) => {
          if (featureLayer._hovered) {
            featureLayer._hovered = false
            changed = true
          }
        })
      }
      if (changed) restyleRef.current()
    }
    map.on('mouseout zoomstart movestart', clearHover)
    return () => map.off('mouseout zoomstart movestart', clearHover)
  }, [map])

  // Country bounding boxes, used to load only the subdivisions currently in view.
  useEffect(() => {
    if (mode !== 'select' || level !== 'subdivision') return
    let cancelled = false
    loadSubdivisionIndex().then((data) => {
      if (!cancelled && data) setIndex(data)
    })
    return () => { cancelled = true }
  }, [mode, level])

  useEffect(() => {
    if (mode !== 'select' || level !== 'subdivision' || !index) {
      setVisible((prev) => (prev.length ? [] : prev))
      return
    }

    function update() {
      if (map.getZoom() < MIN_SUBDIVISION_ZOOM) {
        setVisible((prev) => (prev.length ? [] : prev))
        return
      }
      const bounds = map.getBounds()
      const south = bounds.getSouth()
      const west = bounds.getWest()
      const north = bounds.getNorth()
      const east = bounds.getEast()
      const candidates = []
      for (const [code, box] of Object.entries(index)) {
        if (box[2] < south || box[0] > north) continue
        if (box[3] < west || box[1] > east) continue
        const overlap = (Math.min(north, box[2]) - Math.max(south, box[0])) *
          (Math.min(east, box[3]) - Math.max(west, box[1]))
        candidates.push({ code, overlap })
      }
      // Big countries win the limited slots, so zooming to the US doesn't fill
      // the queue with small Caribbean countries alphabetically first.
      candidates.sort((a, b) => b.overlap - a.overlap)
      const codes = candidates.slice(0, MAX_VISIBLE_COUNTRIES).map((entry) => entry.code)
      setVisible((prev) => (prev.join('|') === codes.join('|') ? prev : codes))
    }

    map.on('moveend', update)
    map.on('zoomend', update)
    update()
    return () => {
      map.off('moveend', update)
      map.off('zoomend', update)
    }
  }, [mode, level, index, map])

  return null
}
