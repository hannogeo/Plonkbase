import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function resolveStreetViewMiddleware() {
  return {
    name: 'resolve-streetview-dev',
    configureServer(server) {
      server.middlewares.use('/api/resolve-streetview', async (req, res) => {
        const u = new URL(req.url, 'http://localhost')
        const url = u.searchParams.get('url') || ''
        res.setHeader('Access-Control-Allow-Origin', '*')
        if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return }
        let target
        try {
          target = new URL(url)
        } catch {
          target = null
        }
        if (!target || target.protocol !== 'https:' || !['maps.app.goo.gl', 'goo.gl'].includes(target.hostname.toLowerCase())) {
          res.statusCode = 400
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'missing or invalid url' }))
          return
        }
        try {
          const r = await fetch(target.toString(), { redirect: 'follow', signal: AbortSignal.timeout(8000) })
          let finalUrl = r.url || target.toString()
          if (!/google\.com\/maps|maps\.google\.com/i.test(finalUrl)) {
            const text = (await r.text().catch(() => '')).replace(/&amp;/g, '&')
            const m = text.match(/https?:\/\/(?:www\.)?google\.com\/maps[^\s"'<>]+/i)
              || text.match(/https?:\/\/maps\.google\.com[^\s"'<>]+/i)
            if (m) finalUrl = m[0]
          }
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Cache-Control', 'public, max-age=86400')
          res.end(JSON.stringify({ finalUrl }))
        } catch {
          res.statusCode = 502
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'resolve failed' }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), resolveStreetViewMiddleware()],
})
