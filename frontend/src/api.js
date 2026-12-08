const API_URL = import.meta.env.VITE_API_URL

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

// Backend may send a number (83.33) or a legacy string ("83.33% of keywords matched").
export function parseScore(matchPercentage) {
  const n = typeof matchPercentage === 'number' ? matchPercentage : parseFloat(matchPercentage)
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), 100) : 0
}
