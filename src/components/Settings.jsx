import { useState } from 'react'
import { askAI, BUILTIN_GEMINI_KEY, DEFAULT_AI_SETTINGS, listModels } from '../lib/ai'
import { AiButton, ErrorBox, SparkleIcon } from './ui'

export default function Settings({ ayarlar, onChange }) {
  const [modeller, setModeller] = useState([])
  const [durum, setDurum] = useState({ yukleniyor: false, mesaj: '', hata: '' })
  const set = (k) => (e) => onChange({ ...ayarlar, [k]: e.target.value })
  const gemini = ayarlar.provider === 'gemini'
  const origin = typeof window !== 'undefined' ? window.location.origin : ''

  async function modelleriGetir() {
    setDurum({ yukleniyor: true, mesaj: '', hata: '' })
    try {
      const m = await listModels(ayarlar)
      setModeller(m)
      setDurum({ yukleniyor: false, mesaj: `${m.length} model bulundu.`, hata: '' })
    } catch (e) {
      setDurum({ yukleniyor: false, mesaj: '', hata: e.message })
    }
  }

  async function test() {
    setDurum({ yukleniyor: true, mesaj: '', hata: '' })
    try {
      const cevap = await askAI(ayarlar, {
        system: 'Kısa ve Türkçe cevap ver.',
        prompt: 'Bağlantı testi: tek cümleyle kendini tanıt.',
      })
      setDurum({ yukleniyor: false, mesaj: `✓ Çalışıyor: ${cevap.trim()}`, hata: '' })
    } catch (e) {
      setDurum({ yukleniyor: false, mesaj: '', hata: e.message })
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <SaglayiciKart
          secili={gemini}
          onClick={() => onChange({ ...ayarlar, provider: 'gemini' })}
          baslik="Google Gemini"
          aciklama="Bulutta çalışır, hızlı. API key ile."
          rozet={BUILTIN_GEMINI_KEY ? 'Hazır key var' : null}
        />
        <SaglayiciKart
          secili={!gemini}
          onClick={() => onChange({ ...ayarlar, provider: 'ollama' })}
          baslik="Ollama (yerel)"
          aciklama="Kendi bilgisayarında, ücretsiz ve gizli."
        />
      </div>

      <div className="card space-y-4">
        {gemini ? (
          <>
            {BUILTIN_GEMINI_KEY ? (
              <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
                ✓ GitHub Actions'taki <code className="font-mono">GEMINI_API_KEY</code> kullanılıyor. Ek bir şey girmen gerekmiyor.
              </div>
            ) : (
              <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                Yerleşik key yok. Aşağıya kendi Gemini API key'ini gir —{' '}
                <a className="underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                  Google AI Studio'dan ücretsiz al
                </a>
                .
              </div>
            )}
            <label className="block">
              <span className="label">{BUILTIN_GEMINI_KEY ? 'Kendi key\'in (isteğe bağlı, yerleşik key yerine kullanılır)' : 'Gemini API key'}</span>
              <input type="password" className="input font-mono" value={ayarlar.geminiKey} onChange={set('geminiKey')} placeholder="AIza…" autoComplete="off" />
            </label>
            <ModelSecimi value={ayarlar.geminiModel} onChange={set('geminiModel')} modeller={modeller} />
          </>
        ) : (
          <>
            <label className="block">
              <span className="label">Ollama adresi</span>
              <input className="input font-mono" value={ayarlar.ollamaUrl} onChange={set('ollamaUrl')} />
            </label>
            <ModelSecimi value={ayarlar.ollamaModel} onChange={set('ollamaModel')} modeller={modeller} />
            <details className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              <summary className="cursor-pointer font-medium text-slate-800">Ollama'yı bu siteye bağlama</summary>
              <p className="mt-2">Ollama varsayılan olarak başka sitelerden gelen isteklere izin vermez. Bir kez şu ayarı yap ve Ollama'yı yeniden başlat:</p>
              <p className="mt-2 font-medium">macOS:</p>
              <pre className="mt-1 overflow-x-auto rounded bg-slate-900 p-2 text-xs text-slate-100">launchctl setenv OLLAMA_ORIGINS "{origin}"</pre>
              <p className="mt-2 font-medium">Windows (PowerShell):</p>
              <pre className="mt-1 overflow-x-auto rounded bg-slate-900 p-2 text-xs text-slate-100">setx OLLAMA_ORIGINS "{origin}"</pre>
              <p className="mt-2 font-medium">Linux / terminal:</p>
              <pre className="mt-1 overflow-x-auto rounded bg-slate-900 p-2 text-xs text-slate-100">OLLAMA_ORIGINS="{origin}" ollama serve</pre>
              <p className="mt-2">Model indirmek için: <code className="font-mono">ollama pull llama3.2</code></p>
            </details>
          </>
        )}

        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={modelleriGetir} disabled={durum.yukleniyor}>Modelleri getir</button>
          <AiButton onClick={test} loading={durum.yukleniyor}>Bağlantıyı test et</AiButton>
          <button className="btn ml-auto text-slate-400 hover:text-slate-700" onClick={() => onChange({ ...DEFAULT_AI_SETTINGS })}>
            Varsayılana dön
          </button>
        </div>
        {durum.mesaj && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{durum.mesaj}</div>}
        {durum.hata && <ErrorBox>{durum.hata}</ErrorBox>}
      </div>
    </div>
  )
}

function SaglayiciKart({ secili, onClick, baslik, aciklama, rozet }) {
  return (
    <button
      onClick={onClick}
      className={`relative rounded-2xl border p-4 text-left transition ${
        secili ? 'border-violet-400 bg-gradient-to-br from-violet-50 to-fuchsia-50 ring-2 ring-violet-200' : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <div className="flex items-center gap-2 font-serif text-2xl">
        <SparkleIcon className={`h-4 w-4 ${secili ? 'text-violet-600' : 'text-slate-400'}`} />
        {baslik}
      </div>
      <p className="mt-1 text-sm text-slate-500">{aciklama}</p>
      {rozet && <span className="absolute right-3 top-3 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">{rozet}</span>}
    </button>
  )
}

function ModelSecimi({ value, onChange, modeller }) {
  return (
    <label className="block">
      <span className="label">Model</span>
      <input className="input font-mono" list="model-listesi" value={value} onChange={onChange} />
      <datalist id="model-listesi">
        {modeller.map((m) => <option key={m} value={m} />)}
      </datalist>
      <span className="mt-1 block text-xs text-slate-400">"Modelleri getir" ile hesabında/bilgisayarında olanları listeleyebilirsin.</span>
    </label>
  )
}
