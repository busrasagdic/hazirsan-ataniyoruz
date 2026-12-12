import { useEffect, useRef, useState } from 'react'
import { AI_YOK, askAI, isConfigured, providerLabel } from '../lib/ai'
import { egitimAdi } from '../lib/eligibility'
import { AiButton, ErrorBox, SparkleIcon } from './ui'

const ONERILER = [
  'Bana en uygun 3 ilan hangisi, neden?',
  'Son başvurusu en yakın ilanlar hangileri?',
  'Uygun olmadığım ilanlar için ne yapabilirim?',
  'Zabıt kâtibi başvurusu için nasıl hazırlanmalıyım?',
]

// Profil ve ilanları bağlam olarak alan sohbet asistanı.
export default function Assistant({ ai, profil, sonuclar }) {
  const [mesajlar, setMesajlar] = useState([])
  const [girdi, setGirdi] = useState('')
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState('')
  const sonRef = useRef(null)

  useEffect(() => {
    sonRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [mesajlar, yukleniyor])

  const system = `Sen "Hazırsan Atanıyoruz" uygulamasının asistanısın: Türkiye'de kamu ilanlarına başvurmak isteyen adaylara yardım eden, samimi ve net bir asistan.
Türkçe, kısa paragraflar ve gerektiğinde madde işaretleriyle cevap ver. Bilmediğin tarih/puan bilgisini uydurma; resmi kaynağı (ÖSYM, kamuilan.sbb.gov.tr, kurum sitesi) kontrol etmesini öner.

ADAY PROFİLİ:
- Eğitim: ${egitimAdi(profil.egitim) || 'belirtilmemiş'}, Bölüm: ${profil.bolum || '-'}
- KPSS: ${profil.kpssTuru || '-'} ${profil.kpssPuani || ''}
- Doğum yılı: ${profil.dogumYili || '-'}, Tercih illeri: ${profil.iller || '-'}

KAYITLI İLANLAR VE UYGULAMANIN HESAPLADIĞI UYGUNLUK:
${sonuclar
  .slice(0, 40)
  .map(
    ({ ilan, sonuc }, i) =>
      `${i + 1}. ${ilan.baslik || ilan.kadro} — ${ilan.kurum} (${ilan.il || '-'}), son başvuru ${ilan.sonBasvuru || '-'}: ${sonuc.genel} (%${sonuc.puan}). ` +
      sonuc.kontroller.filter((k) => k.durum !== 'uygun').map((k) => `${k.baslik}: ${k.aciklama}`).join('; ')
  )
  .join('\n') || 'Kayıtlı ilan yok.'}`

  async function gonder(metin) {
    const soru = (metin ?? girdi).trim()
    if (!soru || yukleniyor) return
    if (!isConfigured()) return setHata(AI_YOK)
    const yeni = [...mesajlar, { role: 'user', content: soru }]
    setMesajlar(yeni)
    setGirdi('')
    setHata('')
    setYukleniyor(true)
    try {
      const cevap = await askAI(ai, { system, messages: yeni })
      setMesajlar([...yeni, { role: 'assistant', content: cevap }])
    } catch (e) {
      setHata(e.message)
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <div className="flex h-[calc(100vh-13rem)] min-h-[28rem] flex-col overflow-hidden rounded-2xl border border-violet-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-slate-900 bg-slate-900 px-5 py-3 text-slate-50">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
            <SparkleIcon />
          </span>
          <div>
            <div className="font-serif text-xl leading-tight">Hazırsan Atanıyoruz <em>Asistan</em></div>
            <div className="text-xs text-white/80">Profilini ve {sonuclar.length} ilanı biliyor</div>
          </div>
        </div>
        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs">{isConfigured() ? providerLabel() : 'AI kapalı'}</span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto bg-gradient-to-b from-violet-50/50 to-white p-5">
        {!mesajlar.length && (
          <div className="mx-auto max-w-md pt-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-200">
              <SparkleIcon className="h-6 w-6" />
            </div>
            <h2>Merhaba{profil.ad ? ` ${profil.ad}` : ''}! Ne sormak istersin?</h2>
            <p className="mt-1 text-sm text-slate-500">İlanlar, uygunluk ve başvuru hazırlığı hakkında sorabilirsin.</p>
            <div className="mt-4 grid gap-2">
              {ONERILER.map((o) => (
                <button key={o} onClick={() => gonder(o)} className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-left text-sm text-violet-800 hover:bg-violet-50">
                  {o}
                </button>
              ))}
            </div>
          </div>
        )}

        {mesajlar.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-slate-900 px-4 py-2 text-sm text-slate-50">{m.content}</div>
            </div>
          ) : (
            <div key={i} className="flex gap-2">
              <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white">
                <SparkleIcon className="h-3.5 w-3.5" />
              </span>
              <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tl-sm border border-violet-100 bg-white px-4 py-2 text-sm leading-relaxed text-slate-700 shadow-sm">
                {temizle(m.content)}
              </div>
            </div>
          )
        )}

        {yukleniyor && (
          <div className="flex gap-2">
            <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white">
              <SparkleIcon className="h-3.5 w-3.5 animate-pulse" />
            </span>
            <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm border border-violet-100 bg-white px-4 py-3">
              {[0, 150, 300].map((d) => (
                <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-violet-400" style={{ animationDelay: `${d}ms` }} />
              ))}
            </div>
          </div>
        )}
        {hata && <ErrorBox>{hata}</ErrorBox>}
        <div ref={sonRef} />
      </div>

      <form
        className="flex gap-2 border-t border-slate-100 p-3"
        onSubmit={(e) => {
          e.preventDefault()
          gonder()
        }}
      >
        <input className="input" placeholder="Bir şey sor…" value={girdi} onChange={(e) => setGirdi(e.target.value)} />
        <AiButton type="submit" loading={yukleniyor} disabled={!girdi.trim()}>
          Gönder
        </AiButton>
        {mesajlar.length > 0 && (
          <button type="button" className="btn-ghost" onClick={() => setMesajlar([])}>
            Temizle
          </button>
        )}
      </form>
    </div>
  )
}

// Basit Markdown işaretlerini (**kalın**, # başlık) sadeleştirir; düz metin gösteriyoruz.
function temizle(t) {
  return t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#{1,6}\s*/gm, '').replace(/^\s*[*-]\s+/gm, '• ')
}
