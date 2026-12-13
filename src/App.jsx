import { useEffect, useMemo, useState } from 'react'
import { useStoredState } from './lib/storage'
import { AI as ai, isConfigured, kalanHak, GUNLUK_LIMIT } from './lib/ai'
import { checkEligibility } from './lib/eligibility'
import { basliktanSart } from './lib/baslik'
import { ornekIlanlar } from './data/sampleListings'
import Profile from './components/Profile'
import Listings from './components/Listings'
import Analiz from './components/Analiz'
import { SparkleIcon } from './components/ui'

const BOS_PROFIL = { ad: '', egitim: '', bolum: '', kpssTuru: '', kpssPuani: '', dogumYili: '', iller: '' }

const SEKMELER = [
  { id: 'profil', ad: 'Profilim' },
  { id: 'ilanlar', ad: 'İlanlar' },
]

// Daha önce profil doldurulduysa uygulama doğrudan ilanlarla açılır.
function profilKayitliMi() {
  try {
    return Boolean(JSON.parse(localStorage.getItem('hazirsan-ataniyoruz:profil') || '{}').egitim)
  } catch {
    return false
  }
}

export default function App() {
  const [sekme, setSekme] = useState(() => (profilKayitliMi() ? 'ilanlar' : 'profil'))
  const [profil, setProfil] = useStoredState('profil', BOS_PROFIL)
  // Kullanıcının kendi eklediği ilanlar (tarayıcıda) + her gün otomatik toplanan resmî ilanlar
  const [benim, setBenim] = useStoredState('benim-ilanlarim', [])
  const [gizli, setGizli] = useStoredState('gizli-ilanlar', [])
  const [veri, setVeri] = useState({ durum: 'yukleniyor', ilanlar: [], guncelleme: '' })
  const [analiz, setAnaliz] = useState(false)
  const [, setTik] = useState(0) // AI hakkı değişince rozeti yenilemek için

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/ilanlar.json?v=${new Date().toISOString().slice(0, 10)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setVeri({ durum: d.ilanlar?.length ? 'hazir' : 'bos', ilanlar: d.ilanlar || [], guncelleme: d.guncelleme }))
      .catch(() => setVeri({ durum: 'hata', ilanlar: [], guncelleme: '' }))
    const f = () => setTik((t) => t + 1)
    window.addEventListener('hazirsan-ataniyoruz-ai', f)
    return () => window.removeEventListener('hazirsan-ataniyoruz-ai', f)
  }, [])

  // Resmî veri gelmezse örnek (kurgusal) ilanlar gösterilir.
  const resmi = veri.durum === 'hazir' ? veri.ilanlar.map(basliktanSart) : veri.durum === 'yukleniyor' ? [] : ornekIlanlar()
  const ilanlar = useMemo(() => [...benim, ...resmi].filter((i) => !gizli.includes(i.id)), [benim, resmi, gizli])

  // Her ilan için uygunluk sonucunu hesapla, en uygundan başlayarak sırala.
  const sonuclar = useMemo(() => {
    const sira = { uygun: 0, 'kontrol-et': 1, 'uygun-degil': 2 }
    return ilanlar
      .map((ilan) => ({ ilan, sonuc: checkEligibility(profil, ilan) }))
      .sort((a, b) => sira[a.sonuc.genel] - sira[b.sonuc.genel] || b.sonuc.puan - a.sonuc.puan)
  }, [ilanlar, profil])

  const profilBos = !profil.egitim
  const aiHazir = isConfigured(ai)
  const hak = kalanHak()

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="relative border-b border-slate-200">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto max-w-5xl px-4 pt-5">
          <div className="flex items-center justify-between gap-3">
            <a href="https://busrasagdic.github.io/" className="font-serif text-lg italic text-slate-500 hover:text-slate-900">
              ← Büşra Sağdıç
            </a>
            {aiHazir && (
            <span
                lang="en"
                className={`mono-label inline-flex items-center gap-1.5 rounded-full border px-3 py-1 ${
                  aiHazir ? 'border-violet-200 bg-violet-50 text-violet-700' : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                <SparkleIcon className="h-3 w-3" />
                {aiHazir ? `AI · ${hak}/${GUNLUK_LIMIT} hak` : 'AI kapalı'}
              </span>
            )}
          </div>

          <div className="pb-6 pt-10 sm:pt-14">
            <p className="mono-label text-slate-500">Kamu ilanı eşleştirici · Yapay zekâ destekli</p>
            <h1 className="mt-1 font-serif text-6xl leading-[0.9] tracking-tight sm:text-8xl">
              Hazırsan <em>Atanıyoruz</em>
            </h1>
            <p className="mt-3 max-w-md text-sm text-slate-500">
              {aiHazir
                ? 'Kamu ilanlarını eğitim, bölüm, KPSS, yaş ve il tercihine göre değerlendir; yapay zekâya yorumlat.'
                : 'Profilini bir kez gir; kamu ilanlarını eğitim, bölüm, KPSS, yaş ve il tercihine göre senin için filtreleyelim.'}
            </p>
          </div>

          <nav className="-mb-px flex gap-5 overflow-x-auto sm:gap-8" aria-label="Bölümler">
            {SEKMELER.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setSekme(s.id)}
                className={`whitespace-nowrap border-b-2 pb-3 font-serif text-xl italic transition ${
                  sekme === s.id ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-400 hover:text-slate-800'
                }`}
              >
                <span className="mr-1 align-[3px] font-mono text-[9px] not-italic">{String(i + 1).padStart(2, '0')}.</span>
                {s.ad}
                {s.ai && <SparkleIcon className="ml-1 inline h-3.5 w-3.5 align-[2px] text-violet-600" />}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {profilBos && sekme === 'ilanlar' && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            Uygunluk hesaplamak için önce{' '}
            <button className="font-semibold underline" onClick={() => setSekme('profil')}>
              profilini doldur
            </button>
            .
          </div>
        )}

        {sekme === 'ilanlar' && (
          <Listings
            sonuclar={sonuclar}
            profil={profil}
            ai={ai}
            veri={veri}
            onSil={(id) => (benim.some((x) => x.id === id) ? setBenim((l) => l.filter((x) => x.id !== id)) : setGizli((g) => [...g, id]))}
            onGizliSifirla={gizli.length ? () => setGizli([]) : null}
          />
        )}
        {sekme === 'profil' && (
          <div className="space-y-4">
            <Profile profil={profil} onChange={setProfil} hazir={veri.durum !== 'yukleniyor'} onAnaliz={() => setAnaliz(true)} />
            {analiz && !profilBos && <Analiz sonuclar={sonuclar} profil={profil} onTumu={() => setSekme('ilanlar')} />}
          </div>
        )}
      </main>

      <footer className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-6 text-xs text-slate-400">
        <span>Veriler yalnızca bu tarayıcıda saklanır. Sonuçlar bilgilendirme amaçlıdır; başvuru öncesi resmi ilan metnini kontrol edin.</span>
        <a className="mono-label hover:text-slate-900" href="https://github.com/busrasagdic/hazirsan-ataniyoruz">Kaynak kod ↗</a>
      </footer>
    </div>
  )
}
