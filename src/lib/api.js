const API_BASE = '/api'

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`
  const headers = {
    'Content-Type': 'application/json',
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

export const api = {
  // Fire Departments
  getFireDepts: () => request('/fire-depts'),
  loginFireDept: (login_id, password) =>
    request('/auth/fire-dept/login', {
      method: 'POST',
      body: JSON.stringify({ login_id, password }),
    }),

  // Citizen
  registerCitizen: (data) =>
    request('/auth/citizen/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  loginCitizen: (identifier, password) =>
    request('/auth/citizen/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),

  // Houses
  getHouses: (params = {}) => {
    const searchParams = new URLSearchParams()
    if (params.dept_id) searchParams.set('dept_id', params.dept_id)
    if (params.status) searchParams.set('status', params.status)
    if (params.search) searchParams.set('search', params.search)
    const qs = searchParams.toString()
    return request(`/houses${qs ? `?${qs}` : ''}`)
  },
  getHouse: (id) => request(`/houses/${encodeURIComponent(id)}`),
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

  // Alerts & Phone Reminders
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

  // Stored Records & Live Data Lookup
  lookupStoredRecords: (params = {}) => {
    const searchParams = new URLSearchParams()
    if (params.table) searchParams.set('table', params.table)
    if (params.dept_id) searchParams.set('dept_id', params.dept_id)
    if (params.search) searchParams.set('search', params.search)
    const qs = searchParams.toString()
    return request(`/records/lookup${qs ? `?${qs}` : ''}`)
  },
}
