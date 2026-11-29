const cache = new Map()

function loadJson(url) {
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url)
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null)
    )
  }
  return cache.get(url)
}

export function loadCountries() {
  return loadJson('/geo/countries.geojson')
}

export function loadSubdivisionIndex() {
  return loadJson('/geo/adm1/index.json')
}

export function loadSubdivisions(countryCode) {
  if (!countryCode) return Promise.resolve(null)
  return loadJson(`/geo/adm1/${countryCode}.geojson`)
}

// Old metas only have `markers`, so anything that isn't explicitly "areas" is pins.
export function mapDataMode(mapData) {
  return mapData?.mode === 'areas' ? 'areas' : 'pins'
}

export function areaKey(area) {
  return `${area.level || 'country'}:${area.code}`
}

export function areaLabel(area) {
  if (!area) return ''
  if (area.level === 'subdivision' && area.countryName) return `${area.name}, ${area.countryName}`
  return area.name
}

export function hasMapContent(mapData) {
  if (!mapData) return false
  if (mapDataMode(mapData) === 'areas') return (mapData.areas?.length || 0) > 0
  return (mapData.markers?.length || 0) > 0
}

// Searchable text for a meta's selected areas.
export function areasText(mapData) {
  return (mapData?.areas || []).map(areaLabel).join(' ')
}
