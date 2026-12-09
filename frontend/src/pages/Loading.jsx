import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, Navigate } from 'react-router-dom'
import { Check, Loader2, X } from 'lucide-react'
import { analyzeResume } from '../api.js'
import { gsap, useGSAP, prefersReducedMotion } from '../lib/gsap.js'

const STEPS = ['Extracting PDF text…', 'Detecting keywords…', 'Scoring match…']
const WARMUP_MS = 5000
const STEP_MS = 1400

export default function Loading() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const rootRef = useRef(null)
  const [step, setStep] = useState(0)
  const [warming, setWarming] = useState(false)
  const [error, setError] = useState('')

  const file = state?.file
  const desc = state?.desc
  const fileName = state?.fileName

  useEffect(() => {
    if (!file || !desc) return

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
  }, [])

  useGSAP(
    () => {
      if (!file || !desc || prefersReducedMotion()) return
      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .from('[data-load-card]', { y: 36, autoAlpha: 0, duration: 0.7 })
        .from('[data-load-step]', { x: -14, autoAlpha: 0, stagger: 0.12, duration: 0.5 }, '-=0.25')
        .from('[data-load-bar]', { scaleX: 0, transformOrigin: 'left center', duration: 0.7 }, '-=0.35')
        .from('[data-load-note]', { autoAlpha: 0, duration: 0.5 }, '-=0.3')
    },
    { scope: rootRef },
  )

  return (
    <div ref={rootRef} className="flex min-h-screen flex-col items-center justify-center px-6 bg-gray-50">
      {!file || !desc ? (
        <Navigate to="/" replace />
      ) : error ? (
        <div data-load-card className="flex flex-col items-center text-center bg-white p-8 rounded-3xl border border-gray-200 shadow-xl max-w-md w-full">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
            <X className="h-7 w-7 text-red-500" aria-hidden="true" />
          </span>
          <h1 className="font-display mt-5 text-2xl font-semibold text-[#0b0d14]">Analysis failed</h1>
          <p className="mt-2 max-w-md text-sm text-gray-600">{error}</p>
          <button
            onClick={() => navigate('/', { replace: true })}
            className="mt-6 cursor-pointer rounded-xl bg-[#0b0d14] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-black"
          >
            Back to home
          </button>
        </div>
      ) : (
        <div data-load-card className="bg-white w-full max-w-md rounded-3xl p-8 text-center shadow-xl shadow-gray-200/50 border border-gray-200 sm:p-10">
          {/* Pulsing spinner */}
          <div className="relative mx-auto h-20 w-20">
            <span className="absolute inset-0 animate-ping rounded-full bg-gray-100" aria-hidden="true" />
            <span className="absolute inset-0 animate-spin rounded-full border-2 border-gray-100 border-t-[#0b0d14]" />
            <span className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-[#0b0d14]" aria-hidden="true" />
            </span>
          </div>

          <h1 className="font-display mt-6 text-xl font-semibold text-[#0b0d14] sm:text-2xl">
            Analyzing your resume…
          </h1>
          {fileName && (
            <p className="mt-1.5 inline-block max-w-full truncate rounded-lg bg-gray-100 px-3 py-1 text-xs text-gray-500">
              {fileName}
            </p>
          )}

          {/* Cycling steps */}
          <ul className="mt-7 space-y-3 text-left" aria-live="polite">
            {STEPS.map((label, i) => (
              <li
                key={label}
                data-load-step
                className="flex items-center gap-3"
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                    i < step
                      ? 'bg-emerald-50 text-emerald-600'
                      : i === step
                        ? 'bg-gray-100 text-[#0b0d14]'
                        : 'bg-gray-50 text-gray-300'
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
                    i === step ? 'font-medium text-[#0b0d14]' : i < step ? 'text-emerald-600' : 'text-gray-400'
                  }`}
                >
                  {label}
                </span>
              </li>
            ))}
          </ul>

          {/* Indeterminate progress bar */}
          <div data-load-bar className="mt-7 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
            <div className="animate-shimmer h-full w-1/4 rounded-full bg-gradient-to-r from-gray-300 via-[#0b0d14] to-gray-300" />
          </div>

          <p data-load-note className="mt-6 min-h-[2.5rem] text-xs leading-relaxed text-gray-500">
            {warming ? (
              <span className="text-amber-600 font-medium">
                Warming up the engine… the service is waking up after idle and can take up to 30s on
                its first request. Hang tight!
              </span>
            ) : (
              'Comparing your experience against every keyword in the job post.'
            )}
          </p>
        </div>
      )}
    </div>
  )
}