import { useMemo, useState } from 'react'
import { useStoredState } from './lib/storage'
import { DEFAULT_AI_SETTINGS, isConfigured, providerLabel } from './lib/ai'
import { checkEligibility } from './lib/eligibility'
import { ornekIlanlar } from './data/sampleListings'
import Profile from './components/Profile'
import Listings from './components/Listings'
import AddListing from './components/AddListing'
import Settings from './components/Settings'
import Assistant from './components/Assistant'
import { SparkleIcon } from './components/ui'

const BOS_PROFIL = { ad: '', egitim: '', bolum: '', kpssTuru: '', kpssPuani: '', dogumYili: '', iller: '' }

const SEKMELER = [
  { id: 'ilanlar', ad: 'İlanlar' },
  { id: 'asistan', ad: 'AI Asistan', ai: true },
  { id: 'ekle', ad: 'İlan Ekle' },
  { id: 'profil', ad: 'Profilim' },
  { id: 'ayarlar', ad: 'Yapay Zeka Ayarları' },
]

export default function App() {
  const [sekme, setSekme] = useState('ilanlar')
  const [profil, setProfil] = useStoredState('profil', BOS_PROFIL)
  const [ilanlar, setIlanlar] = useStoredState('ilanlar', ornekIlanlar())
  const [ai, setAi] = useStoredState('ai', DEFAULT_AI_SETTINGS)

  // Her ilan için uygunluk sonucunu hesapla, en uygundan başlayarak sırala.
  const sonuclar = useMemo(() => {
    const sira = { uygun: 0, 'kontrol-et': 1, 'uygun-degil': 2 }
    return ilanlar
      .map((ilan) => ({ ilan, sonuc: checkEligibility(profil, ilan) }))
      .sort((a, b) => sira[a.sonuc.genel] - sira[b.sonuc.genel] || b.sonuc.puan - a.sonuc.puan)
  }, [ilanlar, profil])

  const profilBos = !profil.egitim
  const aiHazir = isConfigured(ai)

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-9 w-9" />
            <div>
              <h1 className="text-lg font-bold leading-tight">MemurOl</h1>
              <p className="text-xs text-slate-500">Kamu ilanlarını profiline göre eşleştir</p>
            </div>
          </div>
          <button
            onClick={() => setSekme('ayarlar')}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              aiHazir ? 'bg-violet-50 text-violet-700 ring-1 ring-violet-200' : 'bg-amber-50 text-amber-700'
            }`}
          >
            {aiHazir ? `AI: ${providerLabel(ai)}` : 'AI ayarlanmadı'}
          </button>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4">
          {SEKMELER.map((s) => (
            <button
              key={s.id}
              onClick={() => setSekme(s.id)}
              className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
                sekme === s.id ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {s.ai && <SparkleIcon className="h-3.5 w-3.5 text-fuchsia-600" />}
                {s.ad}
              </span>
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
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
            onSil={(id) => setIlanlar((l) => l.filter((x) => x.id !== id))}
            onOrnekleriYukle={() => setIlanlar((l) => [...l.filter((x) => !x.ornek), ...ornekIlanlar()])}
            onAyarlar={() => setSekme('ayarlar')}
          />
        )}
        {sekme === 'asistan' && (
          <Assistant ai={ai} profil={profil} sonuclar={sonuclar} onAyarlar={() => setSekme('ayarlar')} />
        )}
        {sekme === 'ekle' && (
          <AddListing
            ai={ai}
            onEkle={(ilan) => {
              setIlanlar((l) => [ilan, ...l])
              setSekme('ilanlar')
            }}
            onAyarlar={() => setSekme('ayarlar')}
          />
        )}
        {sekme === 'profil' && <Profile profil={profil} onChange={setProfil} />}
        {sekme === 'ayarlar' && <Settings ayarlar={ai} onChange={setAi} />}
      </main>

      <footer className="mx-auto max-w-5xl px-4 pb-8 text-xs text-slate-400">
        Veriler yalnızca bu tarayıcıda saklanır. Sonuçlar bilgilendirme amaçlıdır; başvuru öncesi resmi ilan metnini kontrol edin.
      </footer>
    </div>
  )
}
