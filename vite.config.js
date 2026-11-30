import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { handleApiRequest } from './server/api.js'

function kavachPingApiPlugin() {
  return {
    name: 'kavachping-api-plugin',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.startsWith('/api')) {
          handleApiRequest(req, res).catch((err) => {
            console.error('API Middleware Exception:', err)
            res.statusCode = 500
            res.end(JSON.stringify({ error: err.message }))
          })
        } else {
          next()
        }
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.startsWith('/api')) {
          handleApiRequest(req, res).catch((err) => {
            console.error('API Middleware Exception:', err)
            res.statusCode = 500
            res.end(JSON.stringify({ error: err.message }))
          })
        } else {
          next()
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), kavachPingApiPlugin()],
  server: { host: '127.0.0.1', port: 5173, strictPort: false },
  preview: { host: '127.0.0.1' },
})
