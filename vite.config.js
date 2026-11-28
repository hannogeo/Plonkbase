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
        if (!url) { res.statusCode = 400; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ error: 'missing url' })); return }
        try {
          const r = await fetch(url, { redirect: 'follow' })
          let finalUrl = r.url || url
          if (finalUrl === url || !/google\.com\/maps|maps\.google\.com/i.test(finalUrl)) {
            const text = await r.text().catch(() => '')
            const m = text.match(/https?:\/\/(?:www\.)?google\.com\/maps[^\s"'<>]+/i)
              || text.match(/https?:\/\/maps\.google\.com[^\s"'<>]+/i)
            if (m) finalUrl = m[0]
          }
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ finalUrl }))
        } catch (e) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: e && e.message ? e.message : 'resolve failed' }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), resolveStreetViewMiddleware()],
})
