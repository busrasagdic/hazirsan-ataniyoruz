// Küçük, tekrar kullanılan arayüz parçaları.

export function SparkleIcon({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2l1.8 5.4L19 9.2l-5.2 1.8L12 16.4l-1.8-5.4L5 9.2l5.2-1.8L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13zM5 14l.7 2 2 .7-2 .7L5 19.4l-.7-2-2-.7 2-.7L5 14z" />
    </svg>
  )
}

// Yapay zeka butonları: mor-pembe degrade, belirgin ama sade.
export function AiButton({ children, loading, className = '', ...props }) {
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      className={`btn bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm shadow-violet-200 hover:from-violet-700 hover:to-fuchsia-700 ${className}`}
    >
      {loading ? <Spinner /> : <SparkleIcon />}
      {children}
    </button>
  )
}

export function Spinner() {
  return <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
}

// AI cevabı yüklenirken gösterilen "düşünüyor" iskeleti.
export function AiThinking({ text = 'Yapay zeka düşünüyor…' }) {
  return (
    <div className="rounded-xl border border-violet-100 bg-violet-50/60 p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-medium text-violet-700">
        <SparkleIcon className="h-4 w-4 animate-pulse" /> {text}
      </div>
      <div className="space-y-2">
        <div className="h-2.5 w-11/12 animate-pulse rounded bg-violet-200/70" />
        <div className="h-2.5 w-9/12 animate-pulse rounded bg-violet-200/70" />
        <div className="h-2.5 w-10/12 animate-pulse rounded bg-violet-200/70" />
      </div>
    </div>
  )
}

// AI'dan gelen metni gösteren kart.
export function AiResult({ title = 'Yapay zeka değerlendirmesi', children, footer }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-fuchsia-50 p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-violet-800">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white">
          <SparkleIcon className="h-3.5 w-3.5" />
        </span>
        {title}
      </div>
      <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{children}</div>
      {footer && <div className="mt-3 text-xs text-slate-400">{footer}</div>}
    </div>
  )
}

export function ErrorBox({ children }) {
  return <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{children}</div>
}

const DURUM = {
  uygun: { ad: 'Uygun', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', nokta: 'bg-emerald-500' },
  'kontrol-et': { ad: 'Kontrol et', cls: 'bg-amber-50 text-amber-700 ring-amber-200', nokta: 'bg-amber-500' },
  'uygun-degil': { ad: 'Uygun değil', cls: 'bg-red-50 text-red-700 ring-red-200', nokta: 'bg-red-500' },
  uyari: { ad: 'Dikkat', cls: 'bg-amber-50 text-amber-700 ring-amber-200', nokta: 'bg-amber-500' },
}

export function StatusBadge({ durum }) {
  const d = DURUM[durum] || DURUM.uyari
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${d.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${d.nokta}`} />
      {d.ad}
    </span>
  )
}

export function Dot({ durum }) {
  return <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${(DURUM[durum] || DURUM.uyari).nokta}`} />
}
