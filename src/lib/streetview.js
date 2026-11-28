// Resolve a shortened Google Maps link to a frameable, interactive Street View URL.
// Uses a server-side redirect resolver (Vercel function in prod, Vite middleware in dev).
// The embed uses Google's (unofficial but stable) Share->Embed `pb=` format, which works
// without an API key and supports heading + pitch.

export async function resolveStreetViewUrl(shortUrl) {
  if (!shortUrl) return null
  try {
    const res = await fetch(`/api/resolve-streetview?url=${encodeURIComponent(shortUrl)}`)
    if (!res.ok) return null
    const data = await res.json()
    const finalUrl = data && data.finalUrl
    if (!finalUrl) return null
    const coords = extractCoords(finalUrl)
    const panoid = extractPanoid(finalUrl)
    if (!coords || !panoid) return null
    const heading = extractHeading(finalUrl)
    const rawT = extractRawPitch(finalUrl)
    // pb= embed pitch: 0 = level, positive = up. The Maps URL `t` is positive = down
    // (Android tilt convention), so negate it for the initial seed.
    const pitch = Math.max(-90, Math.min(90, -(parseFloat(rawT || '0'))))
    const yMatch = finalUrl.match(/,(-?\d+(?:\.\d+)?)y(?:,|$|\/|\?)/)
    const fov = yMatch ? parseFloat(yMatch[1]) : 75
    const embedUrl = `https://www.google.com/maps/embed?pb=!4v1!6m8!1m7!1s${encodeURIComponent(panoid)}!2m2!1d${coords.lat}!2d${coords.lng}!3f${heading}!4f${pitch}!5f${Math.max(0, Math.min(4, (93.45191850432671 - fov) / 23.593191040721845))}`
    // Static thumbnail URL (non-interactive, exact view)
    const thumbUrl = `https://streetviewpixels-pa.googleapis.com/v1/thumbnail?panoid=${encodeURIComponent(panoid)}&cb_client=maps_sv.tactile.gps&w=640&h=480&yaw=${heading}&pitch=${pitch}&thumbfov=${fov}`
    return { embedUrl, thumbUrl, panoid, lat: coords.lat, lng: coords.lng, heading: parseFloat(heading) || 0, pitch, fov }
  } catch {
    return null
  }
}

export function extractCoords(url) {
  if (!url) return null
  const m = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
  if (m) return { lat: m[1], lng: m[2] }
  const q = url.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/)
  if (q) return { lat: q[1], lng: q[2] }
  const c = url.match(/center=(-?\d+\.\d+),(-?\d+\.\d+)/)
  if (c) return { lat: c[1], lng: c[2] }
  const ll = url.match(/ll=(-?\d+\.\d+),(-?\d+\.\d+)/)
  if (ll) return { lat: ll[1], lng: ll[2] }
  const cbll = url.match(/cbll=(-?\d+\.\d+),(-?\d+\.\d+)/)
  if (cbll) return { lat: cbll[1], lng: cbll[2] }
  return null
}

export function extractHeading(url) {
  if (!url) return '0'
  const h = url.match(/,(-?\d+(?:\.\d+)?)h(?:,|$|\/|\?)/)
  if (h) return h[1]
  const cbpFull = url.match(/cbp=(\d+),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
  if (cbpFull) return cbpFull[2]
  return '0'
}

// Raw pitch/tilt value (t) as it appears in the Google Maps URL, passed straight
// through to the embed's !4f token.
export function extractRawPitch(url) {
  if (!url) return '0'
  const t = url.match(/,(-?\d+(?:\.\d+)?)t(?:,|$|\/|\?)/)
  if (t) return t[1]
  return '0'
}

export function extractPanoid(url) {
  if (!url) return null
  const m = url.match(/!1s([^!]+)/)
  if (m && m[1]) return decodeURIComponent(m[1])
  const p = url.match(/panoid=([^&]+)/)
  if (p && p[1]) return decodeURIComponent(p[1])
  return null
}
