import { useState, useEffect, useRef } from 'react'
import { Download, Link2, Loader2, CheckCircle2, AlertCircle, Trash2, History, Film, Music, Sparkles } from 'lucide-react'

type FormatOpt = { id: string; label: string; format: string }
type Info = {
  url: string
  title: string
  thumbnail: string | null
  duration: number | null
  uploader: string | null
  platform: string
  filesize: number | null
  options: FormatOpt[]
  ffmpeg: boolean
}
type Job = {
  id: string
  status: 'queued' | 'downloading' | 'done' | 'error'
  progress: number
  speed: string
  eta: string
  filename: string | null
  error: string | null
  filesize?: number
}
type HistItem = { id: string; url: string; title: string; filename: string; size: number; createdAt: number; status: string }

const PLATFORMS = ['Instagram', 'TikTok', 'Facebook', 'X', 'Terabox', 'Pinterest', 'Reddit']

function fmtDuration(s: number | null) {
  if (!s) return ''
  const m = Math.floor(s / 60), sec = Math.floor(s % 60)
  return `${m}:${String(sec).padStart(2, '0')}`
}
function fmtSize(b: number | null) {
  if (!b) return ''
  if (b < 1024) return b + ' B'
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB'
  if (b < 1024 * 1024 * 1024) return (b / 1024 / 1024).toFixed(1) + ' MB'
  return (b / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}

const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')

export default function App() {
  const [url, setUrl] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [info, setInfo] = useState<Info | null>(null)
  const [extractError, setExtractError] = useState<string | null>(null)
  const [format, setFormat] = useState('best')
  const [job, setJob] = useState<Job | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [history, setHistory] = useState<HistItem[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const pollRef = useRef<number | null>(null)

  useEffect(() => {
    fetchHistory()
  }, [])

  async function fetchHistory() {
    try {
      const r = await fetch(`${API_BASE}/api/history`)
      const d = await r.json()
      setHistory(d.items || [])
    } catch {}
  }

  async function handleExtract(e?: React.FormEvent) {
    e?.preventDefault()
    if (!url.trim()) return
    setExtracting(true)
    setExtractError(null)
    setInfo(null)
    setJob(null)
    try {
      const r = await fetch(`${API_BASE}/api/extract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Extraction failed')
      setInfo(d)
      setFormat(d.options?.[0]?.id === 'best' ? 'best' : d.options?.[0]?.id)
    } catch (err: any) {
      setExtractError(err.message || 'Failed')
    } finally {
      setExtracting(false)
    }
  }

  async function handleDownload() {
    if (!info) return
    setDownloading(true)
    setJob(null)
    try {
      const sel = info.options.find((o) => o.id === format)
      const r = await fetch(`${API_BASE}/api/download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: info.url, format: sel?.format || 'best', title: info.title }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Download failed to start')
      // poll
      const jobId = d.jobId
      if (pollRef.current) window.clearInterval(pollRef.current)
      pollRef.current = window.setInterval(async () => {
        try {
          const rr = await fetch(`${API_BASE}/api/jobs/${jobId}`)
          const jj = await rr.json()
          setJob({ id: jobId, ...jj })
          if (jj.status === 'done' || jj.status === 'error') {
            if (pollRef.current) window.clearInterval(pollRef.current)
            pollRef.current = null
            setDownloading(false)
            fetchHistory()
            if (jj.status === 'done') {
              // auto trigger download
              window.location.href = `${API_BASE}/api/file/${jobId}`
            }
          }
        } catch {}
      }, 1000)
    } catch (err: any) {
      setJob({ id: '', status: 'error', progress: 0, speed: '', eta: '', filename: null, error: err.message })
      setDownloading(false)
    }
  }

  async function deleteHistory(id: string) {
    try {
      await fetch(`${API_BASE}/api/history/${id}`, { method: 'DELETE' })
      setHistory((h) => h.filter((x) => x.id !== id))
    } catch {}
  }

  return (
    <div className="min-h-screen">
      <header className="max-w-5xl mx-auto px-4 pt-6 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-brand flex items-center justify-center text-white shadow">
            <Download size={18} />
          </div>
          <div>
            <div className="font-bold text-lg leading-none">Vexo</div>
            <div className="text-xs text-slate-500">Any video. One link.</div>
          </div>
        </div>
        <button
          onClick={() => setShowHistory((s) => !s)}
          className="flex items-center gap-2 text-sm px-3 py-2 rounded-lg hover:bg-white/60 transition"
        >
          <History size={16} /> History
        </button>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
            Download any video, <span className="text-brand">free & fast</span>
          </h1>
          <p className="text-slate-500 mt-2">Paste a link from Instagram, TikTok, Facebook, X, Terabox and more.</p>
        </div>

        <form onSubmit={handleExtract} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-3 flex gap-2">
          <div className="flex-1 flex items-center gap-2 px-2">
            <Link2 size={18} className="text-slate-400 shrink-0" />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste video link here..."
              className="w-full outline-none text-sm md:text-base bg-transparent"
            />
          </div>
          <button
            type="submit"
            disabled={extracting || !url.trim()}
            className="bg-brand hover:bg-brand-dark text-white font-semibold px-5 py-2.5 rounded-xl disabled:opacity-50 transition flex items-center gap-2"
          >
            {extracting ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {extracting ? 'Fetching' : 'Get video'}
          </button>
        </form>

        <div className="flex flex-wrap gap-2 mt-4 justify-center">
          {PLATFORMS.map((p) => (
            <span key={p} className="text-xs px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600">{p}</span>
          ))}
        </div>

        {extractError && (
          <div className="mt-6 bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 flex items-start gap-2">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <div className="text-sm">{extractError}</div>
          </div>
        )}

        {info && (
          <div className="mt-6 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="flex flex-col md:flex-row gap-4 p-4">
              {info.thumbnail && (
                <img src={info.thumbnail} alt="" className="w-full md:w-44 h-44 object-cover rounded-xl bg-slate-100" />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-brand uppercase">{info.platform}</div>
                <h2 className="font-bold text-lg leading-snug mt-1 line-clamp-2">{info.title}</h2>
                <div className="text-sm text-slate-500 mt-1 flex flex-wrap gap-3">
                  {info.uploader && <span>{info.uploader}</span>}
                  {info.duration ? <span>{fmtDuration(info.duration)}</span> : null}
                  {info.filesize ? <span>~{fmtSize(info.filesize)}</span> : null}
                </div>

                <div className="mt-4">
                  <div className="text-xs font-semibold text-slate-500 mb-2">Quality</div>
                  <div className="flex flex-wrap gap-2">
                    {info.options.map((o) => (
                      <button
                        key={o.id}
                        onClick={() => setFormat(o.id)}
                        className={`text-sm px-3 py-1.5 rounded-lg border transition ${
                          format === o.id
                            ? 'bg-brand text-white border-brand'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-brand'
                        }`}
                      >
                        {o.id === 'audio' ? <Music size={13} className="inline mr-1" /> : <Film size={13} className="inline mr-1" />}
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={handleDownload}
                  disabled={downloading}
                  className="mt-4 w-full md:w-auto bg-brand hover:bg-brand-dark text-white font-semibold px-6 py-2.5 rounded-xl disabled:opacity-50 transition flex items-center justify-center gap-2"
                >
                  {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                  {downloading ? 'Downloading...' : 'Download'}
                </button>
              </div>
            </div>

            {job && (
              <div className="border-t border-slate-100 p-4">
                {job.status === 'downloading' || job.status === 'queued' ? (
                  <>
                    <div className="flex items-center justify-between text-sm mb-2">
                      <span className="text-slate-600">Downloading… {job.progress?.toFixed(0)}%</span>
                      <span className="text-slate-400 text-xs">{job.speed} {job.eta ? `· ETA ${job.eta}` : ''}</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-brand transition-all" style={{ width: `${job.progress || 0}%` }} />
                    </div>
                  </>
                ) : job.status === 'done' ? (
                  <div className="flex items-center gap-2 text-green-700 text-sm">
                    <CheckCircle2 size={18} />
                    <span>Done — {job.filename} ({fmtSize(job.filesize || 0)})</span>
                    <a href={`${API_BASE}/api/file/${job.id}`} className="ml-auto text-brand font-semibold hover:underline">Download again</a>
                  </div>
                ) : job.status === 'error' ? (
                  <div className="flex items-start gap-2 text-red-700 text-sm">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    <span>{job.error}</span>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}

        {showHistory && (
          <div className="mt-8">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-lg">Recent downloads</h3>
              <span className="text-xs text-slate-400">{history.length} items</span>
            </div>
            {history.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-slate-400 text-sm">No downloads yet.</div>
            ) : (
              <div className="space-y-2">
                {history.map((h) => (
                  <div key={h.id} className="bg-white rounded-xl border border-slate-200 p-3 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                      <Film size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{h.title}</div>
                      <div className="text-xs text-slate-400">{fmtSize(h.size)} · {new Date(h.createdAt).toLocaleString()}</div>
                    </div>
                    <a href={`${API_BASE}/api/file/${h.id}`} className="text-brand text-sm font-semibold hover:underline">Save</a>
                    <button onClick={() => deleteHistory(h.id)} className="text-slate-400 hover:text-red-600 transition">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="text-center text-xs text-slate-400 py-6">
        Powered by yt-dlp · Files auto-deleted after 24h
      </footer>
    </div>
  )
}
