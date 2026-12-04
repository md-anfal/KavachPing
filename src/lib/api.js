const API_BASE = '/api'
const TOKEN_KEY = 'kavachping.auth.token.v1'
const SESSION_KEY = 'kavachping.auth.session.v1'

export function saveAuthSession(token, session) {
  try {
    if (token) window.sessionStorage.setItem(TOKEN_KEY, token)
    if (session) window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    /* ignore storage errors */
  }
}

export function loadAuthSession() {
  try {
    const token = window.sessionStorage.getItem(TOKEN_KEY)
    const raw = window.sessionStorage.getItem(SESSION_KEY)
    if (!token || !raw) return null
    return { token, session: JSON.parse(raw) }
  } catch {
    return null
  }
}

export function clearAuthSession() {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY)
    window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
}

export function getAuthToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`
  const token = getAuthToken()
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  }

  const response = await fetch(url, {
    ...options,
    headers,
  })

  let json = {}
  try {
    json = await response.json()
  } catch {
    json = {}
  }

  if (!response.ok) {
    const errorMsg = json.error || `Request failed with status ${response.status}`
    const error = new Error(errorMsg)
    error.status = response.status
    error.code = json.code
    throw error
  }

  return json
}

export function subscribeStream(deptId, handlers = {}) {
  const token = getAuthToken()
  const qs = new URLSearchParams()
  if (deptId) qs.set('dept_id', deptId)
  if (token) qs.set('token', token)

  const source = new EventSource(`${API_BASE}/stream?${qs.toString()}`)

  const events = [
    'esp32_telemetry',
    'landslide_alert',
    'house_status',
    'house_registered',
    'house_updated',
    'house_deleted',
    'phone_dispatch',
    'alert_broadcast',
  ]
  for (const name of events) {
    source.addEventListener(name, (ev) => {
      try {
        const data = JSON.parse(ev.data)
        handlers[name]?.(data)
        handlers.any?.(name, data)
      } catch {
        /* ignore malformed SSE payload */
      }
    })
  }

  return () => source.close()
}

export const api = {
  getHealth: () => request('/health'),
  getFireDepts: () => request('/fire-depts'),
  getNodeDirectory: () => request('/nodes/directory'),

  loginFireDept: async (login_id, password) => {
    const res = await request('/auth/fire-dept/login', {
      method: 'POST',
      body: JSON.stringify({ login_id, password }),
    })
    if (res.token && res.session) saveAuthSession(res.token, res.session)
    return res
  },

  registerCitizen: async (data) => {
    const res = await request('/auth/citizen/register', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    if (res.token && res.session) saveAuthSession(res.token, res.session)
    return res
  },

  loginCitizen: async (identifier, password) => {
    const res = await request('/auth/citizen/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    })
    if (res.token && res.session) saveAuthSession(res.token, res.session)
    return res
  },

  getHouses: (params = {}) => {
    const searchParams = new URLSearchParams()
    if (params.dept_id) searchParams.set('dept_id', params.dept_id)
    if (params.status) searchParams.set('status', params.status)
    if (params.search) searchParams.set('search', params.search)
    const qs = searchParams.toString()
    return request(`/houses${qs ? `?${qs}` : ''}`)
  },

  getHouse: (id) => request(`/houses/${encodeURIComponent(id)}`),

  updateHouse: (id, data) =>
    request(`/houses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteHouse: (id) =>
    request(`/houses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  updateHouseStatus: (id, data) =>
    request(`/houses/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateReminderSettings: (id, data) =>
    request(`/houses/${encodeURIComponent(id)}/reminder-settings`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getRecipients: (deptId) =>
    request(`/recipients${deptId ? `?dept_id=${encodeURIComponent(deptId)}` : ''}`),

  addRecipient: (data) =>
    request('/recipients', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteRecipient: (id) =>
    request(`/recipients/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  testRecipients: () =>
    request('/recipients/test', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  getNotificationLogs: () => request('/notifications/logs'),
  getNotificationConfig: () => request('/notifications/config'),
  saveNotificationConfig: (data) =>
    request('/notifications/config', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  triggerEsp32Event: (data) =>
    request('/esp32/event', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  triggerEsp32Heartbeat: (data) =>
    request('/esp32/heartbeat', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getAlerts: (params = {}) => {
    const searchParams = new URLSearchParams()
    if (params.dept_id) searchParams.set('dept_id', params.dept_id)
    if (params.house_id) searchParams.set('house_id', params.house_id)
    const qs = searchParams.toString()
    return request(`/alerts${qs ? `?${qs}` : ''}`)
  },

  sendAlert: (data) =>
    request('/alerts', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  acknowledgeAlert: (alertId, data) =>
    request(`/alerts/${encodeURIComponent(alertId)}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  lookupStoredRecords: (params = {}) => {
    const searchParams = new URLSearchParams()
    if (params.table) searchParams.set('table', params.table)
    if (params.dept_id) searchParams.set('dept_id', params.dept_id)
    if (params.search) searchParams.set('search', params.search)
    const qs = searchParams.toString()
    return request(`/records/lookup${qs ? `?${qs}` : ''}`)
  },
}
