import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'

// Fits pins and/or selected areas. Areas carry their own bbox, so the map can fit
// before the boundary geometry has loaded.
export default function FitBounds({ markers, areas, fitKey, maxZoom = 8 }) {
  const map = useMap()
  const lastKey = useRef(null)

  useEffect(() => {
    // With a fitKey, only refit when it changes (the editor doesn't want the map
    // jumping every time another area is clicked).
    if (fitKey !== undefined && lastKey.current === fitKey) return
    lastKey.current = fitKey

    const points = []
    for (const marker of markers || []) points.push([marker.lat, marker.lng])
    for (const area of areas || []) {
      if (!area.bbox) continue
      points.push([area.bbox[0], area.bbox[1]], [area.bbox[2], area.bbox[3]])
    }

    if (points.length === 0) return
    if (points.length === 1) {
      map.setView(points[0], 5)
      return
    }

    map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom })
  }, [markers, areas, fitKey, map, maxZoom])

  return null
}
