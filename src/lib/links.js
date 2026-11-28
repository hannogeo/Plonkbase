export const SOCIAL_PLATFORMS = [
  { key: 'twitch', label: 'Twitch', placeholder: 'Username' },
  { key: 'youtube', label: 'YouTube', placeholder: 'Username' },
  { key: 'geoguessr', label: 'GeoGuessr', placeholder: 'User ID' },
  { key: 'website', label: 'Website', placeholder: 'https://yoursite.com' },
]

const KEYS = SOCIAL_PLATFORMS.map((p) => p.key)

function normalizeUrl(value, { allowBareDomain = false } = {}) {
  const trimmed = (value || '').trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^www\./i.test(trimmed)) return `https://${trimmed}`
  // A pasted link without the scheme, e.g. twitch.tv/name.
  if (/^[^\s]+\.[^\s]+\//.test(trimmed)) return `https://${trimmed}`
  // Bare domains only make sense for the custom website field.
  if (allowBareDomain && /^[^\s]+\.[^\s]+$/.test(trimmed)) return `https://${trimmed}`
  return ''
}

function normalizeHandle(value) {
  let handle = (value || '').trim()
  if (!handle) return ''
  handle = handle.replace(/^@/, '')
  if (handle.includes('/')) handle = handle.split('/').filter(Boolean).pop() || ''
  const cleaned = handle.replace(/[^A-Za-z0-9_.-]/g, '')
  return cleaned === handle ? cleaned : ''
}

export function normalizeSocialValue(key, value) {
  const trimmed = (value || '').trim()
  if (!trimmed) return ''
  if (key === 'website') return normalizeUrl(trimmed, { allowBareDomain: true })
  const url = normalizeUrl(trimmed)
  if (url) return url
  return normalizeHandle(trimmed)
}

export function buildSocialUrl(key, value) {
  if (!value) return ''
  const url = normalizeUrl(value, { allowBareDomain: key === 'website' })
  if (url) return url
  const handle = normalizeHandle(value)
  if (!handle) return ''
  if (key === 'twitch') return `https://www.twitch.tv/${handle}`
  if (key === 'youtube') return `https://www.youtube.com/@${handle}`
  if (key === 'geoguessr') return `https://www.geoguessr.com/user/${handle}`
  return ''
}

export function cleanLinks(links) {
  const next = {}
  for (const key of KEYS) {
    const value = normalizeSocialValue(key, links?.[key])
    if (value) next[key] = value
  }
  return next
}
