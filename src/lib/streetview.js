// Resolve maps.app.goo.gl Street View links into keyless thumbnail + embed URLs.
// Google's own share links carry a ready-made thumbnail URL in their `!6s` data
// field. When it exists we reuse it verbatim (only the pixel size is reduced), so
// yaw / pitch / field of view match the shared link exactly. Links without one
// fall back to the view tokens (`y`, `h`, `t`) in the resolved Maps URL.
// No API key or billing account is involved in any of these requests.

const cache = new Map()
const pending = new Map()
const MAX_CACHE = 100
const MAX_CONCURRENT = 3
const RETRY_DELAY_MS = 500
const waiters = []
let active = 0

function enqueue(task) {
  return new Promise((resolve, reject) => {
    waiters.push({ task, resolve, reject })
    drain()
  })
}

function drain() {
  while (active < MAX_CONCURRENT && waiters.length > 0) {
    const job = waiters.shift()
    active += 1
    job.task()
      .then(job.resolve, job.reject)
      .finally(() => {
        active -= 1
        drain()
      })
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function resolveWithRetry(shortUrl) {
  try {
    return await resolveUrl(shortUrl)
  } catch {
    await delay(RETRY_DELAY_MS)
    return await resolveUrl(shortUrl)
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function decode(value) {
  try { return decodeURIComponent(value) } catch { return value }
}

function numberOr(value, fallback) {
  const n = Number(value)
  return value != null && value !== '' && Number.isFinite(n) ? n : fallback
}

export async function resolveStreetViewUrl(shortUrl) {
  if (!shortUrl) return null
  if (cache.has(shortUrl)) return cache.get(shortUrl)
  if (pending.has(shortUrl)) return pending.get(shortUrl)

  const task = enqueue(() => resolveWithRetry(shortUrl))
    .then((result) => {
      // A null here means the link has no usable pano. Transient failures
      // throw above and are deliberately not cached.
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value)
      cache.set(shortUrl, result)
      pending.delete(shortUrl)
      return result
    })
    .catch(() => {
      pending.delete(shortUrl)
      return null
    })

  pending.set(shortUrl, task)
  return task
}

async function resolveUrl(shortUrl) {
  try {
    const res = await fetch(`/api/resolve-streetview?url=${encodeURIComponent(shortUrl)}`, {
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) throw new Error(`resolve failed: ${res.status}`)
    const data = await res.json()
    const finalUrl = data && data.finalUrl
    if (!finalUrl) return null

    const embedded = extractEmbeddedThumb(finalUrl)
    const panoid = embedded ? embedded.panoid : extractPanoid(finalUrl)
    const coords = extractCoords(finalUrl)
    if (!panoid && !coords) return null

    const heading = embedded && embedded.yaw != null ? embedded.yaw : extractHeading(finalUrl)
    const pitch = embedded && embedded.pitch != null ? embedded.pitch : extractPitch(finalUrl)
    const urlFov = findFov(finalUrl)
    const fov = embedded && embedded.fov != null ? embedded.fov : (urlFov ?? 75)
    // Some new share links resolve to a coordinate-only Maps URL with no pano
    // id. Those can still show a nearby Street View frame from the coordinates.
    const coordsThumbUrl = coords
      ? buildCoordsThumbUrl({ lat: coords.lat, lng: coords.lng, heading, pitch, fov })
      : null
    // Google sometimes embeds a thumbnail without thumbfov. In that case the
    // endpoint renders its own wide default, so carry over the shared link's FOV.
    const embeddedThumbUrl = embedded
      ? resizeThumbUrl(embedded.url, 640, embedded.fov == null ? urlFov : null)
      : null
    const panoThumbUrl = panoid ? buildThumbUrl({ panoid, heading, pitch, fov }) : null
    const thumbUrl = embeddedThumbUrl || panoThumbUrl || coordsThumbUrl
    // Some older share links point at a retired panorama: the pano-id thumbnail
    // comes back as a blank image. A coordinates-based request still finds the
    // nearest live panorama, so keep it as a fallback.
    const fallbackThumbUrl = coordsThumbUrl && coordsThumbUrl !== thumbUrl ? coordsThumbUrl : null
    const embedUrl = panoid && coords ? buildEmbedUrl({ panoid, heading, pitch, fov, coords }) : null

    return {
      thumbUrl,
      fallbackThumbUrl,
      embedUrl,
      panoid: panoid || null,
      lat: coords ? coords.lat : null,
      lng: coords ? coords.lng : null,
      heading: clamp(numberOr(heading, 0), 0, 360),
      pitch: clamp(numberOr(pitch, 0), -90, 90),
      fov: clamp(numberOr(fov, 75), 20, 120),
    }
  } catch (err) {
    throw new Error('Street View resolve failed', { cause: err })
  }
}

// Google often embeds its own finished thumbnail URL inside the Maps link as
// `!6shttps:%2F%2F...thumbnail%3Fpanoid%3D...`. Prefer that over recomputing
// the view: it is the exact frame the person shared.
export function extractEmbeddedThumb(url) {
  if (!url) return null
  const match = url.match(/!6s([^!\s"'<>]+)/i)
  if (!match) return null

  // Google may encode the thumbnail's ? as %3F or leave it raw. Decode first,
  // then read the query so panoid/yaw/pitch survive either form.
  const thumbUrl = decode(match[1])
  // Google also serves these from streetviewpixels-pa.clients6.google.com.
  if (!/^https?:\/\/streetviewpixels-pa\.(?:googleapis|clients6\.google)\.com\/v1\/thumbnail/i.test(thumbUrl)) return null

  const params = new URLSearchParams(thumbUrl.split('?')[1] || '')
  const panoid = params.get('panoid')
  if (!panoid) return null

  return {
    url: thumbUrl,
    panoid,
    yaw: params.has('yaw') ? numberOr(params.get('yaw'), null) : null,
    pitch: params.has('pitch') ? numberOr(params.get('pitch'), null) : null,
    fov: params.has('thumbfov') ? numberOr(params.get('thumbfov'), null) : null,
  }
}

function resizeThumbUrl(url, maxWidth = 640, addFov = null) {
  try {
    const parsed = new URL(url)
    const w = numberOr(parsed.searchParams.get('w'), 0)
    const h = numberOr(parsed.searchParams.get('h'), 0)
    if (w > 0 && h > 0 && w > maxWidth) {
      const scale = maxWidth / w
      parsed.searchParams.set('w', String(Math.round(w * scale)))
      parsed.searchParams.set('h', String(Math.round(h * scale)))
    }
    if (addFov != null) {
      parsed.searchParams.set('thumbfov', String(Math.round(clamp(addFov, 20, 120))))
    } else if (parsed.searchParams.has('thumbfov')) {
      const raw = parsed.searchParams.get('thumbfov')
      const value = Number(raw)
      if (Number.isFinite(value)) parsed.searchParams.set('thumbfov', String(Math.round(value)))
    }
    return parsed.toString()
  } catch {
    return url
  }
}

export function buildThumbUrl({ panoid, heading = 0, pitch = 0, fov = 90 }) {
  const url = new URL('https://streetviewpixels-pa.googleapis.com/v1/thumbnail')
  url.searchParams.set('panoid', panoid)
  url.searchParams.set('cb_client', 'maps_sv.tactile')
  url.searchParams.set('w', '640')
  url.searchParams.set('h', '480')
  url.searchParams.set('yaw', String(heading))
  url.searchParams.set('pitch', String(pitch))
  // The endpoint rejects fractional FOV values (e.g. 46.2 -> HTTP 400).
  url.searchParams.set('thumbfov', String(Math.round(clamp(numberOr(fov, 90), 20, 120))))
  return url.toString()
}

export function buildCoordsThumbUrl({ lat, lng, heading = 0, pitch = 0, fov = 90 }) {
  const url = new URL('https://streetviewpixels-pa.googleapis.com/v1/thumbnail')
  url.searchParams.set('cb_client', 'maps_sv.tactile')
  url.searchParams.set('ll', `${lat},${lng}`)
  url.searchParams.set('w', '640')
  url.searchParams.set('h', '480')
  url.searchParams.set('yaw', String(heading))
  url.searchParams.set('pitch', String(pitch))
  // The endpoint rejects fractional FOV values (e.g. 46.2 -> HTTP 400).
  url.searchParams.set('thumbfov', String(Math.round(clamp(numberOr(fov, 90), 20, 120))))
  return url.toString()
}

function buildEmbedUrl({ panoid, heading, pitch, fov, coords }) {
  if (!panoid || !coords) return null
  const zoom = clamp((93.45191850432671 - numberOr(fov, 75)) / 23.593191040721845, 0, 4)
  return `https://www.google.com/maps/embed?pb=!4v1!6m8!1m7!1s${encodeURIComponent(panoid)}!2m2!1d${coords.lat}!2d${coords.lng}!3f${numberOr(heading, 0)}!4f${numberOr(pitch, 0)}!5f${zoom}`
}

export function extractCoords(url) {
  if (!url) return null
  const patterns = [
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&]center=(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&]ll=(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&]cbll=(-?\d+\.\d+),(-?\d+\.\d+)/,
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
  ]
  for (const pattern of patterns) {
    const match = url.match(pattern)
    if (match) return { lat: match[1], lng: match[2] }
  }
  return null
}

export function extractHeading(url) {
  if (!url) return '0'
  const embed = url.match(/!3f(-?\d+(?:\.\d+)?)/)
  if (embed) return embed[1]
  const heading = url.match(/,(-?\d+(?:\.\d+)?)h(?:,|$|\/|\?)/)
  if (heading) return heading[1]
  const cbp = url.match(/cbp=\d+,(-?\d+(?:\.\d+)?)/)
  if (cbp) return cbp[1]
  return '0'
}

// Maps URLs store tilt as `t`, where 90 is level. Google's thumbnail API uses
// pitch where 0 is level, positive looks up. The old implementation used -t,
// which pointed a level view straight at the ground.
export function extractPitch(url) {
  if (!url) return 0
  const embed = url.match(/!4f(-?\d+(?:\.\d+)?)/)
  if (embed) return numberOr(embed[1], 0)
  const tilt = url.match(/,(-?\d+(?:\.\d+)?)t(?:,|$|\/|\?)/)
  if (tilt) return clamp(90 - numberOr(tilt[1], 90), -90, 90)
  return 0
}

function findFov(url) {
  if (!url) return null
  const embed = url.match(/!5f(-?\d+(?:\.\d+)?)/)
  if (embed) {
    return clamp(93.45191850432671 - 23.593191040721845 * numberOr(embed[1], 0.7820865974627469), 20, 120)
  }
  const zoom = url.match(/,(-?\d+(?:\.\d+)?)y(?:,|$|\/|\?)/)
  if (zoom) return clamp(numberOr(zoom[1], 75), 20, 120)
  return null
}

export function extractFov(url) {
  return findFov(url) ?? 75
}

export function extractPanoid(url) {
  if (!url) return null
  const svIndex = url.indexOf('!1e1')
  const scoped = svIndex >= 0 ? url.slice(svIndex) : url
  const match = scoped.match(/!1s([^!]+)/)
  if (match && match[1]) return decode(match[1])
  const param = url.match(/[?&]panoid=([^&]+)/)
  if (param && param[1]) return decode(param[1])
  return null
}
