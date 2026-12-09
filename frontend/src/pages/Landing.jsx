import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, FileText, Gauge, ScanSearch, Upload, X, Check } from 'lucide-react'
import heroBg from '../images/bg.jpg'
import { gsap, useGSAP, prefersReducedMotion } from '../lib/gsap.js'
import { supabase } from '../lib/supabaseClient.js'
import { useSession } from '../lib/useSession.js'

const FEATURES = [
  { icon: FileText, title: 'PDFBox extraction', text: 'Pulls every line of text from your PDF, exactly like a real ATS parser.' },
  { icon: ScanSearch, title: 'NLP keyword matching', text: 'OpenNLP finds the terms that actually matter in the job description.' },
  { icon: Gauge, title: 'Instant ATS score', text: 'A percentage plus the exact keywords you are missing right now.' },
]

const HERO_CHECKS = ['ATS Resume Checker', 'Job scan & Match Score', 'NLP Keyword Matching']

const isPdf = (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')

export default function Landing() {
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const rootRef = useRef(null)
  const [file, setFile] = useState(null)
  const [desc, setDesc] = useState('')
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const session = useSession()

  useGSAP(
    () => {
      if (prefersReducedMotion()) return

      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .from('[data-site-header]', { y: -20, autoAlpha: 0, duration: 0.6 })
        .from('[data-hero-title]', { y: 40, autoAlpha: 0, duration: 0.8 }, '-=0.25')
        .from('[data-hero-desc]', { y: 24, autoAlpha: 0, duration: 0.6 }, '-=0.4')
        .from('[data-hero-cta]', { y: 20, autoAlpha: 0, duration: 0.55 }, '-=0.3')
        .from('[data-hero-checks] li', { y: 12, autoAlpha: 0, stagger: 0.1, duration: 0.45 }, '-=0.25')

      gsap.from('[data-reveal]', {
        y: 44,
        autoAlpha: 0,
        duration: 0.85,
        ease: 'power3.out',
        scrollTrigger: { trigger: '[data-reveal]', start: 'top 88%', once: true },
      })
      gsap.from('[data-feature]', {
        y: 40,
        autoAlpha: 0,
        stagger: 0.12,
        duration: 0.8,
        ease: 'power3.out',
        scrollTrigger: { trigger: '[data-features]', start: 'top 88%', once: true },
      })
    },
    { scope: rootRef },
  )

  const pickFile = (f) => {
    if (!f) return
    if (!isPdf(f)) {
      setError('Only PDF files are supported.')
      return
    }
    setError('')
    setFile(f)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!file) return setError('Add your resume PDF first.')
    if (!desc.trim()) return setError('Paste the job description before analyzing.')

    // Stops at the form instead of /loading, so the chosen file is not lost.
    const { data } = await supabase.auth.getSession()
    if (!data.session) return setError('Please log in to analyze your resume.')

    setError('')
    navigate('/loading', { state: { file, desc: desc.trim(), fileName: file.name } })
  }

  return (
    <div
      ref={rootRef}
      className="min-h-screen w-full flex flex-col bg-gray-100"
    >
      {/* TRANSPARENT HEADER: Floats over the hero, scrolls away naturally */}
      <header data-site-header className="absolute top-0 left-0 w-full z-20">
        <div className="flex w-full items-center justify-between px-4 py-4 sm:px-6 max-w-7xl mx-auto">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex cursor-pointer items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0b0d14]">
              <FileText className="h-4 w-4 text-white" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-[#0b0d14]">
              Resume Analyzer
            </span>
          </button>
          <nav className="flex items-center gap-2.5" aria-label="Account">
            {session === undefined ? null : session ? (
              <button
                type="button"
                onClick={() => supabase.auth.signOut()}
                className="cursor-pointer rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-[#0b0d14] transition-colors duration-200 hover:border-gray-400 hover:bg-gray-50"
              >
                Sign Out
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="cursor-pointer rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-[#0b0d14] transition-colors duration-200 hover:border-gray-400 hover:bg-gray-50"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="cursor-pointer rounded-full bg-[#0b0d14] px-4 py-2 text-sm font-semibold text-white transition-colors duration-200 hover:bg-black"
                >
                  Sign up
                </button>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* HERO SECTION with Background Image */}
      <section className="relative min-h-screen flex flex-col items-center justify-center py-16 text-center overflow-hidden">
        
        {/* 1. The Topographic Background Image */}
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat bg-fixed z-0" 
          style={{ backgroundImage: `url(${heroBg})` }} 
        />
        
        {/* 2. White Overlay (Keeps the light theme and ensures text is readable) */}
        <div className="absolute inset-0 bg-white/75 backdrop-blur-[2px] z-0" />

        {/* 3. Hero Content (Sits on top of the background) */}
        <div className="relative z-10 w-full max-w-4xl px-4 flex flex-col items-center">
          <div className="max-w-3xl">
            <h1
              data-hero-title
              className="font-display text-4xl font-bold leading-[1.12] tracking-tight text-[#0b0d14] sm:text-5xl md:text-6xl"
            >
              You're qualified.
              <br />
              Your resume just doesn't use{' '}
              <span className="rounded-[0.35rem] bg-yellow-300 px-2 pb-0.5 text-[#0b0d14] underline decoration-yellow-400 decoration-wavy underline-offset-4">
                their keywords
              </span>
              .
            </h1>
            <p data-hero-desc className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-gray-600 sm:text-lg">
              A filter drops it before a person ever sees it. Resume Analyzer flags the skills and
              keywords a job description wants and writes them into your experience in your voice,
              so you land more interviews.
            </p>
          </div>

          <button
            data-hero-cta
            type="button"
            onClick={() => document.getElementById('analyze')?.scrollIntoView({ behavior: 'smooth' })}
            className="mt-9 flex cursor-pointer items-center gap-2 rounded-2xl bg-[#0b0d14] px-7 py-4 text-base font-semibold text-white transition-colors duration-200 hover:bg-black shadow-lg shadow-gray-300/50"
          >
            Get started for free
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>

          <ul data-hero-checks className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 text-sm text-gray-700">
            {HERO_CHECKS.map((label) => (
              <li key={label} className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* UPLOAD CARD (Clean white background) */}
      <section id="analyze" data-reveal className="mx-auto max-w-4xl w-full px-4 pb-20 pt-14">
        <p className="mx-auto max-w-2xl text-center text-base leading-relaxed text-gray-600 sm:text-lg">
          Upload your resume and paste the job description — you'll get your ATS score and the
          keywords you are missing in seconds.
        </p>
        <form
          onSubmit={submit}
          className="mt-8 rounded-3xl border border-gray-200 bg-white p-6 shadow-xl shadow-gray-200/60 backdrop-blur-xl sm:p-8"
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Dropzone */}
            <div>
              <label htmlFor="resume-file" className="mb-2 block text-sm font-medium text-gray-700">
                Resume (PDF)
              </label>
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragging(true)
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragging(false)
                  pickFile(e.dataTransfer.files?.[0])
                }}
                onClick={() => inputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    inputRef.current?.click()
                  }
                }}
                className={`flex min-h-[13rem] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-200 ${
                  dragging
                    ? 'border-[#0b0d14] bg-gray-100 shadow-[0_0_40px_rgba(0,0,0,0.08)]'
                    : file
                      ? 'border-emerald-500/60 bg-emerald-50'
                      : 'border-gray-300 bg-gray-50 hover:border-gray-400 hover:bg-gray-100'
                }`}
              >
                {file ? (
                  <>
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
                      <FileText className="h-6 w-6 text-emerald-600" aria-hidden="true" />
                    </span>
                    <p className="mt-3 max-w-full truncate px-2 text-sm font-medium text-[#0b0d14]">{file.name}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {(file.size / 1024).toFixed(1)} KB · ready to analyze
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setFile(null)
                      }}
                      className="mt-3 inline-flex cursor-pointer items-center gap-1 text-xs text-gray-500 underline-offset-2 hover:text-red-600 hover:underline"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                    </button>
                  </>
                ) : (
                  <>
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
                      <Upload className="h-6 w-6 text-gray-600" aria-hidden="true" />
                    </span>
                    <p className="mt-3 text-sm font-medium text-[#0b0d14]">
                      Drop your resume here, or <span className="underline underline-offset-2">browse</span>
                    </p>
                    <p className="mt-1 text-xs text-gray-500">PDF only · parsed securely in memory</p>
                  </>
                )}
                <input
                  ref={inputRef}
                  id="resume-file"
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => pickFile(e.target.files?.[0])}
                />
              </div>
            </div>

            {/* Job description */}
            <div className="flex flex-col">
              <label htmlFor="job-description" className="mb-2 block text-sm font-medium text-gray-700">
                Job description
              </label>
              <textarea
                id="job-description"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Paste the job title, responsibilities, and required skills…"
                rows={9}
                className="min-h-[13rem] w-full resize-none rounded-2xl border border-gray-300 bg-white p-4 text-sm leading-relaxed text-gray-900 placeholder:text-gray-400 focus:border-[#0b0d14] focus:outline-none focus:ring-2 focus:ring-gray-200 transition-all"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-4 flex items-center gap-2 text-sm text-red-600">
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}

          <button
            type="submit"
            className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#0b0d14] px-6 py-4 text-base font-semibold text-white transition-colors duration-200 hover:bg-black shadow-lg shadow-gray-300/50"
          >
            Analyze Resume
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </form>
      </section>

      {/* Feature strip (Clean white background) */}
      <section data-features className="mx-auto max-w-4xl w-full px-4 pb-20 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div
            key={title}
            data-feature
            className="flex items-start gap-3.5 rounded-2xl border border-gray-200 bg-white p-5 shadow-lg shadow-gray-200/50 transition-transform duration-200 hover:-translate-y-1"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100">
              <Icon className="h-5 w-5 text-gray-700" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0b0d14]">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-600">{text}</p>
            </div>
          </div>
        ))}
      </section>

      <footer className="w-full border-t border-gray-200 py-6">
        <p className="text-center text-xs text-gray-500">
          Resume Analyzer · keyword matching is a heuristic, not a guarantee of interviews.
        </p>
      </footer>
    </div>
  )
}