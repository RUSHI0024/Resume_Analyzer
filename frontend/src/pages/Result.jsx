import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, Navigate } from 'react-router-dom'
import { Check, RefreshCw, X, Hash, LayoutDashboard } from 'lucide-react'
import { parseScore, saveScan } from '../api.js'
import { gsap, useGSAP, prefersReducedMotion } from '../lib/gsap.js'
import { useSession } from '../lib/useSession.js'

// green ≥70 · amber 40–69 · red <40
function gradeOf(score) {
  if (score >= 70)
    return { label: 'Strong match', ring: '#10b981', text: 'text-emerald-600', pill: 'border-emerald-200 bg-emerald-50 text-emerald-700' }
  if (score >= 40)
    return { label: 'Needs tuning', ring: '#f59e0b', text: 'text-amber-600', pill: 'border-amber-200 bg-amber-50 text-amber-700' }
  return { label: 'Low match', ring: '#ef4444', text: 'text-red-600', pill: 'border-red-200 bg-red-50 text-red-700' }
}

const R = 100
const CIRC = 2 * Math.PI * R

export default function Result() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const rootRef = useRef(null)
  const scoreNumRef = useRef(null)
  const ringRef = useRef(null)

  const result = state?.result

  const session = useSession()
  const email = session?.user?.email ?? ''
  const savedRef = useRef(false)
  const [toast, setToast] = useState('')

  const score = result ? parseScore(result.matchPercentage) : 0
  const grade = gradeOf(score)
  const total = result?.totalKeywords ?? []
  const unmatched = result?.unMatchedKeywords ?? []
  const unmatchedSet = new Set(unmatched.map((k) => String(k).toLowerCase()))
  const matched = result?.matchedKeywords?.length
    ? result.matchedKeywords
    : total.filter((k) => !unmatchedSet.has(String(k).toLowerCase()))

  useGSAP(
    () => {
      if (!result || !rootRef.current) return
      const score = parseScore(result.matchPercentage)
      const setRing = (v) => {
        if (scoreNumRef.current) scoreNumRef.current.textContent = String(Math.round(v))
        if (ringRef.current) ringRef.current.style.strokeDashoffset = String(CIRC - (v / 100) * CIRC)
      }

      if (prefersReducedMotion()) {
        setRing(score)
      } else {
        const proxy = { v: 0 }
        gsap.to(proxy, { v: score, duration: 1.4, delay: 0.5, ease: 'power3.out', onUpdate: () => setRing(proxy.v) })
      }

      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .from('[data-result-head]', { y: 30, autoAlpha: 0, duration: 0.7 })
        .from('[data-result-score]', { y: 44, autoAlpha: 0, duration: 0.8 }, '-=0.4')
        .from('[data-result-col]', { y: 40, autoAlpha: 0, stagger: 0.12, duration: 0.7 }, '-=0.45')
    },
    { scope: rootRef, dependencies: [result] },
  )

  // Signed-in users get the scan saved; guests and history views do not.
  useEffect(() => {
    if (!result || !email || savedRef.current || state?.fromHistory) return
    savedRef.current = true
    saveScan({
      email,
      fileName: state?.fileName ?? '',
      matchPercentage: score,
      totalKeywords: total,
      matchedKeywords: matched,
      unmatchedKeywords: unmatched,
    }).catch(() => {
      setToast('This analysis was not saved to your history.')
      setTimeout(() => setToast(''), 6000)
    })
  }, [result, email, state, score, total, matched, unmatched])

  if (!result) return <Navigate to="/" replace />

  return (
    <div ref={rootRef} className="min-h-screen bg-gray-50">
      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
          <span className="font-display text-lg font-semibold tracking-tight text-[#0b0d14]">
            Resume Analyzer
          </span>
          <button
            onClick={() => navigate(email ? '/dashboard' : '/')}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#0b0d14] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-black"
          >
            {email ? <LayoutDashboard className="h-4 w-4" aria-hidden="true" /> : null}
            {email ? 'Back to Dashboard' : 'Back to home'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 pt-10 sm:px-8">
        <div data-result-head>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-gray-500">Analysis report</p>
          <h1 className="font-display mt-2 text-3xl font-bold text-[#0b0d14] sm:text-4xl">Your ATS score is in</h1>
          {state?.fileName && <p className="mt-1.5 text-sm text-gray-600">Based on {state.fileName}.</p>}
        </div>

        {/* Score ring + stat */}
        <section data-result-score className="mt-8 grid grid-cols-1 items-center gap-8 rounded-3xl p-6 sm:p-10 lg:grid-cols-2 bg-white border border-gray-200 shadow-lg shadow-gray-200/50">
          <div className="flex flex-col items-center">
            <div className="relative h-[260px] w-[260px]">
              <svg viewBox="0 0 240 240" className="h-full w-full -rotate-90">
                <circle cx="120" cy="120" r={R} fill="none" stroke="#f3f4f6" strokeWidth="16" />
                <circle
                  ref={ringRef}
                  cx="120"
                  cy="120"
                  r={R}
                  fill="none"
                  stroke={grade.ring}
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray={CIRC}
                  strokeDashoffset={CIRC}
                  style={{ filter: `drop-shadow(0 4px 6px ${grade.ring}33)`, transition: 'stroke 0.4s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span ref={scoreNumRef} className={`font-display text-6xl font-bold tabular-nums ${grade.text}`}>
                  0
                </span>
                <span className="text-sm text-gray-500">out of 100</span>
              </div>
            </div>
            <span className={`mt-4 rounded-full border px-3.5 py-1.5 text-sm font-medium ${grade.pill}`}>
              {grade.label}
            </span>
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6">
              <div className="flex items-center gap-2 text-gray-500">
                <Hash className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-medium uppercase tracking-wider">Total keywords analyzed</span>
              </div>
              <p className="font-display mt-2 text-5xl font-bold text-[#0b0d14] tabular-nums">{total.length}</p>
              <p className="mt-2 text-sm text-gray-600">
                <span className="text-emerald-600 font-medium">{matched.length} matched</span> ·{' '}
                <span className="text-red-600 font-medium">{unmatched.length} missing</span>
              </p>
            </div>
            <button
              onClick={() => navigate('/')}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#0b0d14] px-6 py-4 text-base font-semibold text-white transition-colors hover:bg-black shadow-lg shadow-gray-300/50"
            >
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
              Analyze another resume
            </button>
          </div>
        </section>

        {/* Keyword columns */}
        <section className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div data-result-col className="bg-white rounded-3xl p-6 border border-gray-200 shadow-sm">
            <div className="mb-4 flex items-center gap-2 border-b border-gray-100 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <Check className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-base font-semibold text-[#0b0d14]">Matched</h2>
              <span className="ml-auto rounded-md bg-gray-100 px-2 py-0.5 text-xs tabular-nums text-gray-600">
                {matched.length}
              </span>
            </div>
            {matched.length ? (
              <ul className="flex flex-wrap gap-2">
                {matched.map((k, i) => (
                  <li
                    key={`${k}-${i}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {k}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">No keywords matched yet — add the missing terms above.</p>
            )}
          </div>

          <div data-result-col className="bg-white rounded-3xl p-6 border border-gray-200 shadow-sm">
            <div className="mb-4 flex items-center gap-2 border-b border-gray-100 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-red-50 text-red-600">
                <X className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-base font-semibold text-[#0b0d14]">Missing</h2>
              <span className="ml-auto rounded-md bg-gray-100 px-2 py-0.5 text-xs tabular-nums text-gray-600">
                {unmatched.length}
              </span>
            </div>
            {unmatched.length ? (
              <ul className="flex flex-wrap gap-2">
                {unmatched.map((k, i) => (
                  <li
                    key={`${k}-${i}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    {k}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">Nothing missing — every keyword was found.</p>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-gray-200 py-6 bg-white mt-auto">
        <p className="text-center text-xs text-gray-500">
          Resume Analyzer · keyword matching is a heuristic, not a guarantee of interviews.
        </p>
      </footer>

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  )
}