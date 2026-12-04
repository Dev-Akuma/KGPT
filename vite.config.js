import { Buffer } from 'node:buffer'
import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const apiHandlers = {
  '/api/chat': () => import('./api/chat.js'),
  '/api/memory/embed': () => import('./api/memory/embed.js'),
  '/api/memory/extract': () => import('./api/memory/extract.js'),
  '/api/memory/migrate': () => import('./api/memory/migrate.js'),
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  process.env.OPENROUTER_API_KEY ||= env.OPENROUTER_API_KEY

  return {
    plugins: [
      react(),
      {
        name: 'local-api-routes',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const pathname = new URL(req.url || '/', 'http://localhost').pathname
            const loadHandler = apiHandlers[pathname]

            if (!loadHandler) {
              next()
              return
            }

            res.status = (statusCode) => {
              res.statusCode = statusCode
              return res
            }
            res.json = (body) => {
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify(body))
              return res
            }

            try {
              if (!req.body && req.method === 'POST') {
                const chunks = []
                for await (const chunk of req) {
                  chunks.push(chunk)
                }

                const body = Buffer.concat(chunks).toString('utf8')
                try {
                  req.body = body ? JSON.parse(body) : {}
                } catch {
                  res.status(400).json({ error: 'Invalid JSON request body.' })
                  return
                }
              }

              const { default: handler } = await loadHandler()
              await handler(req, res)
            } catch (error) {
              console.error(`Local API route failed (${pathname}):`, error)
              if (!res.headersSent) {
                res.statusCode = 500
                res.setHeader('Content-Type', 'application/json; charset=utf-8')
                res.end(JSON.stringify({ error: 'Internal server error' }))
              } else {
                res.end()
              }
            }
          })
        },
      },
    ],
    server: {
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      },
      watch: {
        usePolling: true,
      },
    },
  }
})
