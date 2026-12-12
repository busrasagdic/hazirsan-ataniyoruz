import { useState } from 'react'
import { analyzeListing } from '../lib/prompts'
import { EGITIM_SEVIYELERI, KPSS_TURLERI } from '../lib/eligibility'
import { isConfigured } from '../lib/ai'
import { ORNEK_ILAN_METNI } from '../data/sampleListings'
import { AiButton, AiThinking, ErrorBox, SparkleIcon } from './ui'

const BOS = {
  kurum: '', kadro: '', il: '', kontenjan: '', egitimDuzeyleri: [], bolumler: '',
  kpssTuru: 'P93', minPuan: '', yasSiniri: '', sonBasvuru: '', ozet: '', kaynakUrl: '',
}

export default function AddListing({ ai, onEkle, onAyarlar }) {
  const [metin, setMetin] = useState('')
  const [form, setForm] = useState(BOS)
  const [aiIle, setAiIle] = useState(false)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState('')

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function analizEt() {
    if (!isConfigured(ai)) return onAyarlar()
    setYukleniyor(true)
    setHata('')
    try {
      const r = await analyzeListing(ai, metin)
      setForm({
        ...BOS,
        ...r,
        egitimDuzeyleri: (r.egitimDuzeyleri || []).filter((e) => EGITIM_SEVIYELERI.some((x) => x.id === e)),
        bolumler: (r.bolumler || []).join(', '),
        kpssTuru: KPSS_TURLERI.includes(r.kpssTuru) ? r.kpssTuru : 'KPSS şartı yok',
        kontenjan: r.kontenjan ?? '',
        minPuan: r.minPuan ?? '',
        yasSiniri: r.yasSiniri ?? '',
        sonBasvuru: r.sonBasvuru || '',
      })
      setAiIle(true)
    } catch (e) {
      setHata(e.message)
    } finally {
      setYukleniyor(false)
    }
  }

  function kaydet(e) {
    e.preventDefault()
    onEkle({
      ...form,
      id: crypto.randomUUID(),
      aiIle,
      metin,
      kontenjan: form.kontenjan ? Number(form.kontenjan) : null,
      minPuan: form.minPuan ? Number(form.minPuan) : null,
      yasSiniri: form.yasSiniri ? Number(form.yasSiniri) : null,
      bolumler: form.bolumler.split(',').map((b) => b.trim()).filter(Boolean),
    })
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Sol: AI ile metinden çıkarma */}
      <section className="relative overflow-hidden rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-fuchsia-50 p-5">
        <div className="mb-1 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white">
            <SparkleIcon />
          </span>
          <h2 className="font-semibold">İlan metnini yapıştır, AI doldursun</h2>
        </div>
        <p className="mb-3 text-sm text-slate-600">
          kamuilan.sbb.gov.tr veya kurum sitesindeki ilan metnini kopyala. Yapay zeka eğitim, bölüm, KPSS, yaş ve tarih bilgilerini çıkarır.
        </p>
        <textarea
          className="input min-h-64 bg-white/80 font-mono text-xs"
          placeholder="İlan metnini buraya yapıştır…"
          value={metin}
          onChange={(e) => setMetin(e.target.value)}
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <AiButton onClick={analizEt} loading={yukleniyor} disabled={!metin.trim()}>
            Metni analiz et
          </AiButton>
          <button className="btn text-violet-700 hover:bg-violet-100" onClick={() => setMetin(ORNEK_ILAN_METNI)}>
            Örnek metin koy
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {yukleniyor && <AiThinking text="İlan okunuyor, alanlar çıkarılıyor…" />}
          {hata && <ErrorBox>{hata}</ErrorBox>}
          {aiIle && !yukleniyor && (
            <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
              ✓ Alanlar dolduruldu. Sağdaki formu kontrol edip kaydet — yapay zeka hata yapabilir.
            </div>
          )}
        </div>
      </section>

      {/* Sağ: elle düzenlenebilir form */}
      <form onSubmit={kaydet} className="card space-y-3">
        <h2 className="font-semibold">İlan bilgileri</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Alan ad="Kurum"><input required className="input" value={form.kurum} onChange={set('kurum')} /></Alan>
          <Alan ad="Kadro / Unvan"><input required className="input" value={form.kadro} onChange={set('kadro')} /></Alan>
          <Alan ad="İl"><input className="input" value={form.il} onChange={set('il')} /></Alan>
          <Alan ad="Kontenjan"><input type="number" className="input" value={form.kontenjan} onChange={set('kontenjan')} /></Alan>
        </div>

        <Alan ad="Kabul edilen eğitim düzeyleri">
          <div className="flex flex-wrap gap-2">
            {EGITIM_SEVIYELERI.map((e) => {
              const secili = form.egitimDuzeyleri.includes(e.id)
              return (
                <button
                  type="button"
                  key={e.id}
                  onClick={() =>
                    setForm({
                      ...form,
                      egitimDuzeyleri: secili ? form.egitimDuzeyleri.filter((x) => x !== e.id) : [...form.egitimDuzeyleri, e.id],
                    })
                  }
                  className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ${
                    secili ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-600 ring-slate-300'
                  }`}
                >
                  {e.ad}
                </button>
              )
            })}
          </div>
        </Alan>

        <Alan ad="Bölümler (virgülle; şart yoksa boş bırak)">
          <input className="input" value={form.bolumler} onChange={set('bolumler')} placeholder="Adalet, Hukuk" />
        </Alan>

        <div className="grid gap-3 sm:grid-cols-3">
          <Alan ad="KPSS türü">
            <select className="input" value={form.kpssTuru} onChange={set('kpssTuru')}>
              {KPSS_TURLERI.map((k) => <option key={k}>{k}</option>)}
            </select>
          </Alan>
          <Alan ad="Asgari puan"><input type="number" step="0.01" className="input" value={form.minPuan} onChange={set('minPuan')} /></Alan>
          <Alan ad="Üst yaş sınırı"><input type="number" className="input" value={form.yasSiniri} onChange={set('yasSiniri')} /></Alan>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Alan ad="Son başvuru"><input type="date" className="input" value={form.sonBasvuru} onChange={set('sonBasvuru')} /></Alan>
          <Alan ad="İlan bağlantısı"><input type="url" className="input" value={form.kaynakUrl} onChange={set('kaynakUrl')} placeholder="https://…" /></Alan>
        </div>

        <Alan ad="Kısa özet"><textarea className="input" rows={2} value={form.ozet} onChange={set('ozet')} /></Alan>

        <div className="flex gap-2 pt-1">
          <button className="btn-primary" type="submit">İlanı kaydet</button>
          <button className="btn-ghost" type="button" onClick={() => { setForm(BOS); setAiIle(false) }}>Temizle</button>
        </div>
      </form>
    </div>
  )
}

function Alan({ ad, children }) {
  return (
    <label className="block">
      <span className="label">{ad}</span>
      {children}
    </label>
  )
}
