/**
 * Server-Sent Events (SSE) Real-Time Stream Hub
 * Broadcasts live ESP32 telemetry, landslide alarms, and phone dispatch confirmations
 * to connected Fire Command & Citizen portals without polling delay.
 */

const clients = new Set()

export function addSseClient(req, res, filter = {}) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'Access-Control-Allow-Origin': '*',
  })

  const client = { res, filter }
  clients.add(client)

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, ts: Date.now() })}\n\n`)

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n')
    } catch {
      clearInterval(heartbeat)
      clients.delete(client)
    }
  }, 25000)

  req.on('close', () => {
    clearInterval(heartbeat)
    clients.delete(client)
  })
}

export function broadcastSse(eventName, data, scope = {}) {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`
  for (const client of clients) {
    // Enforce department isolation on SSE stream when client specifies a deptId
    if (scope.deptId && client.filter.deptId && client.filter.deptId !== scope.deptId) {
      continue
    }
    try {
      client.res.write(payload)
    } catch {
      clients.delete(client)
    }
  }
}
