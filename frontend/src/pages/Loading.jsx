import { useEffect, useState } from 'react'
import { useLocation, useNavigate, Navigate } from 'react-router-dom'
import { Check, Loader2, X } from 'lucide-react'
import { analyzeResume } from '../api.js'
import Backdrop from '../components/Backdrop.jsx'

const STEPS = ['Extracting PDF text…', 'Detecting keywords…', 'Scoring match…']
const WARMUP_MS = 5000
const STEP_MS = 1400

export default function Loading() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [warming, setWarming] = useState(false)
  const [error, setError] = useState('')

  const file = state?.file
  const desc = state?.desc
  const fileName = state?.fileName

  useEffect(() => {
    if (!file || !desc) return

    // The POST happens while this screen is visible (Render free tier may cold-start).
    const stepTimer = setInterval(() => setStep((s) => (s + 1) % STEPS.length), STEP_MS)
    const warmTimer = setTimeout(() => setWarming(true), WARMUP_MS)
    const stop = () => {
      clearInterval(stepTimer)
      clearTimeout(warmTimer)
    }

    let alive = true
    analyzeResume(file, desc)
      .then((result) => {
        if (alive) navigate('/result', { replace: true, state: { result, fileName } })
      })
      .catch((err) => {
        stop()
        if (alive) setError(err.message || 'Something went wrong while analyzing your resume.')
      })

    return () => {
      alive = false
      stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!file || !desc) return <Navigate to="/" replace />

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <Backdrop />
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500/15">
          <X className="h-7 w-7 text-red-300" aria-hidden="true" />
        </span>
        <h1 className="font-display mt-5 text-2xl font-semibold text-white">Analysis failed</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">{error}</p>
        <button
          onClick={() => navigate('/', { replace: true })}
          className="btn-gradient mt-6 rounded-xl px-6 py-3 text-sm font-semibold text-white"
        >
          Back to home
        </button>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6">
      <Backdrop />

      <div className="glass animate-fade-up w-full max-w-md rounded-3xl p-8 text-center shadow-2xl shadow-black/40 sm:p-10">
        {/* Pulsing spinner */}
        <div className="relative mx-auto h-20 w-20">
          <span className="absolute inset-0 animate-ping rounded-full bg-violet-500/20" aria-hidden="true" />
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-white/10 border-t-violet-400 border-r-cyan-300" />
          <span className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-violet-300" aria-hidden="true" />
          </span>
        </div>

        <h1 className="font-display mt-6 text-xl font-semibold text-white sm:text-2xl">
          Analyzing your resume…
        </h1>
        {fileName && (
          <p className="mt-1.5 inline-block max-w-full truncate rounded-lg bg-white/5 px-3 py-1 text-xs text-slate-400">
            {fileName}
          </p>
        )}

        {/* Cycling steps */}
        <ul className="mt-7 space-y-3 text-left" aria-live="polite">
          {STEPS.map((label, i) => (
            <li key={label} className="flex items-center gap-3">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  i < step
                    ? 'bg-emerald-400/15 text-emerald-300'
                    : i === step
                      ? 'bg-violet-500/20 text-violet-300'
                      : 'bg-white/5 text-slate-600'
                }`}
              >
                {i < step ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : i === step ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                )}
              </span>
              <span
                className={`text-sm ${
                  i === step ? 'font-medium text-white' : i < step ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {label}
              </span>
            </li>
          ))}
        </ul>

        {/* Indeterminate progress bar */}
        <div className="mt-7 h-1.5 w-full overflow-hidden rounded-full bg-white/8">
          <div className="animate-shimmer h-full w-1/4 rounded-full bg-gradient-to-r from-violet-500 via-indigo-400 to-cyan-400" />
        </div>

        <p className="mt-6 min-h-[2.5rem] text-xs leading-relaxed text-slate-500">
          {warming ? (
            <span className="text-amber-300/90">
              Warming up the engine… the service is waking up after idle and can take up to 30s on
              its first request. Hang tight!
            </span>
          ) : (
            'Comparing your experience against every keyword in the job post.'
          )}
        </p>
      </div>
    </div>
  )
}
