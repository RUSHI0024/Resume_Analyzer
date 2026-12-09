import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileText, History, LogOut, Plus, X } from 'lucide-react'
import ScanForm from '../components/ScanForm.jsx'
import { fetchHistory } from '../api.js'
import { supabase } from '../lib/supabaseClient.js'
import { useSession } from '../lib/useSession.js'

// green ≥70 · amber 40–69 · red <40 (matches the result page)
function grade(score) {
  if (score >= 70) return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (score >= 40) return 'border-amber-200 bg-amber-50 text-amber-700'
  return 'border-red-200 bg-red-50 text-red-700'
}

const TABS = [
  { id: 'new', label: 'New Scan', icon: Plus },
  { id: 'history', label: 'Scan History', icon: History },
]

export default function Dashboard() {
  const navigate = useNavigate()
  const session = useSession()
  const email = session?.user?.email ?? ''

  const [tab, setTab] = useState('new')
  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!email) return
    let cancelled = false
    setLoading(true)
    setError('')
    fetchHistory(email)
      .then((rows) => {
        if (!cancelled) setScans(Array.isArray(rows) ? rows : [])
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [email])

  const signOut = async () => {
    // Navigate before signing out; otherwise ProtectedRoute sees no session first
    // and bounces the visitor to /login instead of the landing page.
    navigate('/', { replace: true })
    await supabase.auth.signOut()
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
          <button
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
          <span className="hidden text-sm text-gray-500 sm:block">{email}</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pt-8 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-gray-500">Dashboard</p>
            <h1 className="font-display mt-2 text-3xl font-bold text-[#0b0d14] sm:text-4xl">
              {tab === 'new' ? 'Scan a resume' : 'Your scan history'}
            </h1>
          </div>

          <div className="flex rounded-xl border border-gray-200 bg-white p-1">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  tab === id ? 'bg-[#0b0d14] text-white' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'new' ? (
          <div className="mt-8">
            <ScanForm
              onAnalyze={(file, desc) =>
                navigate('/loading', { state: { file, desc, fileName: file.name } })
              }
            />
            <p className="mt-3 text-center text-xs text-gray-500">
              Signed in, so this scan is saved to your history automatically.
            </p>
          </div>
        ) : (
          <section className="mt-8">
            {loading ? (
              <p className="rounded-2xl border border-gray-200 bg-white px-5 py-8 text-center text-sm text-gray-500">
                Loading your scans…
              </p>
            ) : error ? (
              <p role="alert" className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-5 py-8 text-sm text-red-700">
                <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : scans.length === 0 ? (
              <p className="rounded-2xl border border-gray-200 bg-white px-5 py-10 text-center text-sm text-gray-500">
                No scans yet. Run one from the New Scan tab and it will show up here.
              </p>
            ) : (
              <ul className="space-y-4">
                {scans.map((scan) => {
                  const score = Number(scan.matchPercentage) || 0
                  const missing = scan.unmatchedKeywords ?? []
                  return (
                    <li key={scan.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#0b0d14]">
                            {scan.fileName || 'Untitled resume'}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {scan.createdAt ? new Date(scan.createdAt).toLocaleString() : '—'}
                          </p>
                        </div>
                        <span className={`rounded-full border px-3 py-1.5 text-sm font-semibold tabular-nums ${grade(score)}`}>
                          {score.toFixed(2)}%
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            navigate('/result', {
                              state: {
                                fileName: scan.fileName,
                                fromHistory: true, // viewing a saved scan must not save it again
                                result: {
                                  totalKeywords: scan.totalKeywords ?? [],
                                  matchedKeywords: scan.matchedKeywords ?? [],
                                  unMatchedKeywords: scan.unmatchedKeywords ?? [],
                                  matchPercentage: scan.matchPercentage,
                                },
                              },
                            })
                          }
                          className="cursor-pointer rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0b0d14] transition-colors hover:border-gray-400 hover:bg-gray-50"
                        >
                          View Details
                        </button>
                      </div>

                      {missing.length > 0 && (
                        <ul className="mt-4 flex flex-wrap gap-2">
                          {missing.slice(0, 12).map((k, i) => (
                            <li
                              key={`${k}-${i}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-medium text-red-700"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                              {k}
                            </li>
                          ))}
                          {missing.length > 12 && (
                            <li className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600">
                              +{missing.length - 12} more
                            </li>
                          )}
                        </ul>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}
      </main>

      {/* Bottom-left account bar */}
      <div className="fixed bottom-4 left-4 right-4 z-40 sm:right-auto">
        <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white/95 px-4 py-2.5 shadow-lg shadow-gray-200/60 backdrop-blur-md">
          <span className="max-w-[55vw] truncate text-xs text-gray-600 sm:max-w-[16rem]">{email}</span>
          <button
            type="button"
            onClick={signOut}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0b0d14] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-black"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}
