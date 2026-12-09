const API_URL = import.meta.env.VITE_API_URL

// Everything except /check-resume lives under the same base host.
const API_BASE = (API_URL || '').replace(/\/check-resume\/?$/, '')

// Posts the resume + job description to the Spring Boot analyzer.
export async function analyzeResume(file, description) {
  if (!API_URL) throw new Error('VITE_API_URL is not configured.')

  const form = new FormData()
  form.append('file', file)
  form.append('desc', description)

  const res = await fetch(API_URL, { method: 'POST', body: form })
  if (!res.ok) throw new Error(`Analysis failed (HTTP ${res.status}).`)

  const data = await res.json()
  if (!Array.isArray(data?.totalKeywords)) throw new Error('Unexpected response from server.')
  return data
}

// Persists one scan for a signed-in user.
export async function saveScan(payload) {
  const res = await fetch(`${API_BASE}/save-scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`Could not save this scan (HTTP ${res.status}).`)
  return res.json()
}

// Newest first. Unknown email returns an empty list.
export async function fetchHistory(email) {
  const res = await fetch(`${API_BASE}/history?email=${encodeURIComponent(email)}`)
  if (!res.ok) throw new Error(`Could not load history (HTTP ${res.status}).`)
  return res.json()
}

// Backend may send a number (83.33) or a legacy string ("83.33% of keywords matched").
export function parseScore(matchPercentage) {
  const n = typeof matchPercentage === 'number' ? matchPercentage : parseFloat(matchPercentage)
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), 100) : 0
}
