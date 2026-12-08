import { useEffect, useState } from 'react'
import { useLocation, useNavigate, Navigate } from 'react-router-dom'
import { Check, RefreshCw, X, Hash } from 'lucide-react'
import { parseScore } from '../api.js'
import Backdrop from '../components/Backdrop.jsx'

// green ≥70 · amber 40–69 · red <40
function gradeOf(score) {
  if (score >= 70)
    return { label: 'Strong match', ring: '#34d399', text: 'text-emerald-300', pill: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300' }
  if (score >= 40)
    return { label: 'Needs tuning', ring: '#fbbf24', text: 'text-amber-300', pill: 'border-amber-400/25 bg-amber-400/10 text-amber-300' }
  return { label: 'Low match', ring: '#f87171', text: 'text-red-300', pill: 'border-red-400/25 bg-red-400/10 text-red-300' }
}

const R = 100
const CIRC = 2 * Math.PI * R

export default function Result() {
  const { state } = useLocation()
  const navigate = useNavigate()

  const result = state?.result
  const [progress, setProgress] = useState(0) // eased 0→score for the ring
  const [display, setDisplay] = useState(0) // count-up number

  useEffect(() => {
    if (!result) return
    const score = parseScore(result.matchPercentage)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setProgress(score)
      setDisplay(Math.round(score))
      return
    }
    let raf
    const start = performance.now()
    const dur = 1400
    const tick = (t) => {
      const p = Math.min((t - start) / dur, 1)
      const eased = 1 - Math.pow(1 - p, 3)
      setProgress(eased * score)
      setDisplay(Math.round(eased * score))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [result])

  if (!result) return <Navigate to="/" replace />

  const score = parseScore(result.matchPercentage)
  const grade = gradeOf(score)

  const total = result.totalKeywords ?? []
  const unmatched = result.unMatchedKeywords ?? []
  // shortcut: legacy backend omits matchedKeywords — derive it as total minus unmatched
  const unmatchedSet = new Set(unmatched.map((k) => String(k).toLowerCase()))
  const matched =
    result.matchedKeywords?.length
      ? result.matchedKeywords
      : total.filter((k) => !unmatchedSet.has(String(k).toLowerCase()))

  return (
    <div className="min-h-screen">
      <Backdrop />

      <header className="glass-strong sticky top-0 z-40 border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
          <span className="font-display text-lg font-semibold tracking-tight text-white">
            ResumeMatch <span className="gradient-text">AI</span>
          </span>
          <button
            onClick={() => navigate('/')}
            className="btn-gradient rounded-xl px-4 py-2 text-sm font-semibold text-white"
          >
            New analysis
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 pt-10 sm:px-8">
        <div className="animate-fade-up">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Analysis report</p>
          <h1 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">Your ATS score is in</h1>
          {state?.fileName && <p className="mt-1.5 text-sm text-slate-400">Based on {state.fileName}.</p>}
        </div>

        {/* Score ring + stat */}
        <section className="glass animate-fade-up mt-8 grid grid-cols-1 items-center gap-8 rounded-3xl p-6 sm:p-10 lg:grid-cols-2" style={{ animationDelay: '0.1s' }}>
          <div className="flex flex-col items-center">
            <div className="relative h-[260px] w-[260px]">
              <svg viewBox="0 0 240 240" className="h-full w-full -rotate-90">
                <circle cx="120" cy="120" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="16" />
                <circle
                  cx="120"
                  cy="120"
                  r={R}
                  fill="none"
                  stroke={grade.ring}
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray={CIRC}
                  strokeDashoffset={CIRC - (progress / 100) * CIRC}
                  style={{ filter: `drop-shadow(0 0 12px ${grade.ring}66)`, transition: 'stroke 0.4s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`font-display text-6xl font-bold tabular-nums ${grade.text}`}>{display}</span>
                <span className="text-sm text-slate-500">out of 100</span>
              </div>
            </div>
            <span className={`mt-4 rounded-full border px-3.5 py-1.5 text-sm font-medium ${grade.pill}`}>
              {grade.label}
            </span>
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
              <div className="flex items-center gap-2 text-slate-400">
                <Hash className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-medium uppercase tracking-wider">Total keywords analyzed</span>
              </div>
              <p className="font-display mt-2 text-5xl font-bold text-white tabular-nums">{total.length}</p>
              <p className="mt-2 text-sm text-slate-400">
                <span className="text-emerald-300">{matched.length} matched</span> ·{' '}
                <span className="text-red-300">{unmatched.length} missing</span>
              </p>
            </div>
            <button
              onClick={() => navigate('/')}
              className="btn-gradient flex items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-semibold text-white"
            >
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
              Analyze another resume
            </button>
          </div>
        </section>

        {/* Keyword columns */}
        <section className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="glass animate-fade-up rounded-3xl p-6" style={{ animationDelay: '0.2s' }}>
            <div className="mb-4 flex items-center gap-2 border-b border-white/10 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
                <Check className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-base font-semibold text-white">Matched</h2>
              <span className="ml-auto rounded-md bg-white/5 px-2 py-0.5 text-xs tabular-nums text-slate-400">
                {matched.length}
              </span>
            </div>
            {matched.length ? (
              <ul className="flex flex-wrap gap-2">
                {matched.map((k, i) => (
                  <li
                    key={`${k}-${i}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-300"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {k}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No keywords matched yet — add the missing terms above.</p>
            )}
          </div>

          <div className="glass animate-fade-up rounded-3xl p-6" style={{ animationDelay: '0.3s' }}>
            <div className="mb-4 flex items-center gap-2 border-b border-white/10 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-red-400/15 text-red-300">
                <X className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-base font-semibold text-white">Missing</h2>
              <span className="ml-auto rounded-md bg-white/5 px-2 py-0.5 text-xs tabular-nums text-slate-400">
                {unmatched.length}
              </span>
            </div>
            {unmatched.length ? (
              <ul className="flex flex-wrap gap-2">
                {unmatched.map((k, i) => (
                  <li
                    key={`${k}-${i}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-red-400/25 bg-red-400/10 px-3 py-1.5 text-xs font-medium text-red-300"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    {k}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">Nothing missing — every keyword was found.</p>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-6">
        <p className="text-center text-xs text-slate-500">
          ResumeMatch AI · keyword matching is a heuristic, not a guarantee of interviews.
        </p>
      </footer>
    </div>
  )
}
