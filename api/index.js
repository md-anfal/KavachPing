import { handleApiRequest } from '../server/api.js'

export default async function handler(req, res) {
  try {
    const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
    const routedPath = parsed.searchParams.get('__path')
    if (routedPath !== null) {
      parsed.searchParams.delete('__path')
      const qs = parsed.searchParams.toString()
      req.url = `/api/${routedPath}${qs ? `?${qs}` : ''}`
    }
    await handleApiRequest(req, res)
  } catch (err) {
    console.error('Vercel API Exception:', err)
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'Internal Server Error' }))
  }
}
