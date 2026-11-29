import { TileLayer } from 'react-leaflet'

// Google Maps tiles pulled directly into Leaflet (no API key).
// `subdomains="0123"` maps to mt0..mt3.google.com.
export default function MapTileLayer({ maxZoom = 21 }) {
  return (
    <TileLayer
      attribution='&copy; <a href="https://www.google.com/maps">Google</a>'
      url="https://mt{s}.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}"
      subdomains="0123"
      updateWhenZooming={false}
      maxZoom={maxZoom}
    />
  )
}
