export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return
  }

  const url = (req.query && req.query.url) || ''
  if (!url) {
    res.status(400).json({ error: 'missing url' })
    return
  }

  try {
    const r = await fetch(url, { redirect: 'follow' })
    let finalUrl = r.url || url

    // Some short links return an HTML page instead of a 302; try to extract a
    // Google Maps URL from the body as a fallback.
    if (finalUrl === url || !/google\.com\/maps|maps\.google\.com/i.test(finalUrl)) {
      const text = await r.text().catch(() => '')
      const m = text.match(/https?:\/\/(?:www\.)?google\.com\/maps[^\s"'<>]+/i)
        || text.match(/https?:\/\/maps\.google\.com[^\s"'<>]+/i)
      if (m) finalUrl = m[0]
    }

    res.status(200).json({ finalUrl })
  } catch (e) {
    res.status(500).json({ error: e && e.message ? e.message : 'resolve failed' })
  }
}
