import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, FileText, Gauge, ScanSearch, Upload, X, Sparkles } from 'lucide-react'
import Backdrop from '../components/Backdrop.jsx'

const FEATURES = [
  { icon: FileText, title: 'PDFBox extraction', text: 'Pulls every line of text from your PDF, exactly like a real ATS parser.' },
  { icon: ScanSearch, title: 'NLP keyword matching', text: 'OpenNLP finds the terms that actually matter in the job description.' },
  { icon: Gauge, title: 'Instant ATS score', text: 'A percentage plus the exact keywords you are missing right now.' },
]

const isPdf = (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')

export default function Landing() {
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [desc, setDesc] = useState('')
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')

  const pickFile = (f) => {
    if (!f) return
    if (!isPdf(f)) {
      setError('Only PDF files are supported.')
      return
    }
    setError('')
    setFile(f)
  }

  const submit = (e) => {
    e.preventDefault()
    if (!file) return setError('Add your resume PDF first.')
    if (!desc.trim()) return setError('Paste the job description before analyzing.')
    setError('')
    navigate('/loading', { state: { file, desc: desc.trim(), fileName: file.name } })
  }

  return (
    <div className="min-h-screen">
      <Backdrop />

      <header className="glass-strong sticky top-0 z-40 border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-cyan-400 shadow-lg shadow-violet-600/40">
              <Sparkles className="h-4.5 w-4.5 text-white" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-white">
              ResumeMatch <span className="gradient-text">AI</span>
            </span>
          </div>
          <span className="hidden rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-400 sm:inline">
            Powered by PDFBox + OpenNLP
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 pt-16 sm:px-8 md:pt-24">
        {/* Hero */}
        <section className="animate-fade-up mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-medium text-violet-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            AI-powered ATS scoring
          </span>
          <h1 className="font-display mt-6 text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl md:text-6xl">
            Will your resume <span className="gradient-text">survive the ATS</span>?
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
            Upload your resume, paste the job description, and instantly see your match score plus
            every keyword you are missing — before a recruiter ever sees it.
          </p>
        </section>

        {/* Upload card */}
        <section className="animate-fade-up mx-auto mt-12 max-w-4xl" style={{ animationDelay: '0.12s' }}>
          <form onSubmit={submit} className="glass rounded-3xl p-6 shadow-2xl shadow-black/40 sm:p-8">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Dropzone */}
              <div>
                <label htmlFor="resume-file" className="mb-2 block text-sm font-medium text-slate-300">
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
                      ? 'border-cyan-300 bg-cyan-400/10 shadow-[0_0_40px_rgba(34,211,238,0.25)]'
                      : file
                        ? 'border-emerald-400/50 bg-emerald-400/5'
                        : 'border-white/20 bg-white/[0.03] hover:border-violet-400/70 hover:bg-violet-500/5 hover:shadow-[0_0_36px_rgba(139,92,246,0.22)]'
                  }`}
                >
                  {file ? (
                    <>
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-400/15">
                        <FileText className="h-6 w-6 text-emerald-300" aria-hidden="true" />
                      </span>
                      <p className="mt-3 max-w-full truncate px-2 text-sm font-medium text-white">{file.name}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        {(file.size / 1024).toFixed(1)} KB · ready to analyze
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setFile(null)
                        }}
                        className="mt-3 inline-flex items-center gap-1 text-xs text-slate-400 underline-offset-2 hover:text-red-300 hover:underline"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-violet-500/25 to-cyan-400/25">
                        <Upload className="h-6 w-6 text-violet-300" aria-hidden="true" />
                      </span>
                      <p className="mt-3 text-sm font-medium text-white">
                        Drop your resume here, or <span className="text-violet-300">browse</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-400">PDF only · parsed securely in memory</p>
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
                <label htmlFor="job-description" className="mb-2 block text-sm font-medium text-slate-300">
                  Job description
                </label>
                <textarea
                  id="job-description"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="Paste the job title, responsibilities, and required skills…"
                  rows={9}
                  className="min-h-[13rem] w-full resize-none rounded-2xl border border-white/12 bg-white/[0.04] p-4 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-violet-400/70 focus:bg-white/[0.06] focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="mt-4 flex items-center gap-2 text-sm text-red-300">
                <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            )}

            <button
              type="submit"
              className="btn-gradient mt-6 flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-semibold text-white"
            >
              Analyze Resume
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </form>
        </section>

        {/* Feature strip */}
        <section className="animate-fade-up mt-14 grid grid-cols-1 gap-4 sm:grid-cols-3" style={{ animationDelay: '0.24s' }}>
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="glass flex items-start gap-3.5 rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-1">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/30 to-cyan-400/30">
                <Icon className="h-5 w-5 text-cyan-300" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-sm font-semibold text-white">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{text}</p>
              </div>
            </div>
          ))}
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
