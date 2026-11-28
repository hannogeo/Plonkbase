// Vercel function: turn a maps.app.goo.gl share link into its final Google Maps
// URL. The keyless thumbnail is built client-side from that URL.

const ALLOWED_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl'])
const TIMEOUT_MS = 8000

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return
  }

  let target
  try {
    target = new URL((req.query && req.query.url) || '')
    if (target.protocol !== 'https:' || !ALLOWED_HOSTS.has(target.hostname.toLowerCase())) {
      res.status(400).json({ error: 'invalid url' })
      return
    }
  } catch {
    res.status(400).json({ error: 'missing or invalid url' })
    return
  }

  try {
    const response = await fetch(target.toString(), {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    let finalUrl = response.url || target.toString()

    // Some short links answer with an HTML page instead of a redirect.
    if (!/google\.com\/maps|maps\.google\.com/i.test(finalUrl)) {
      const body = (await response.text().catch(() => '')).replace(/&amp;/g, '&')
      const match = body.match(/https?:\/\/(?:www\.)?google\.com\/maps[^\s"'<>]+/i)
        || body.match(/https?:\/\/maps\.google\.com[^\s"'<>]+/i)
      if (match) finalUrl = match[0]
    }

    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800')
    res.status(200).json({ finalUrl })
  } catch {
    res.status(502).json({ error: 'resolve failed' })
  }
}
