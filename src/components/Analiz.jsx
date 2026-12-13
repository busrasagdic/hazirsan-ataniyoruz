import { useEffect, useRef } from 'react'
import { ilanKadrolari } from '../lib/eligibility'
import { Dot, SparkleIcon, StatusBadge } from './ui'

const GOSTERILEN = 8

export default function Analiz({ sonuclar, profil, onTumu }) {
  const kutu = useRef(null)
  useEffect(() => {
    kutu.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const uygun = sonuclar.filter((s) => s.sonuc.genel === 'uygun')
  const olasi = sonuclar.filter((s) => s.sonuc.genel === 'kontrol-et')
  const liste = [...uygun, ...olasi]
  const kadroSayisi = sonuclar.reduce((t, s) => t + ilanKadrolari(s.ilan).length, 0)
  const eksik = [
    !profil.bolum && 'bölümünü',
    (!profil.kpssTuru || !profil.kpssPuani) && 'KPSS puanını',
    !profil.dogumYili && 'doğum yılını',
  ].filter(Boolean)

  return (
    <section ref={kutu} className="max-w-2xl scroll-mt-4 rounded-xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-fuchsia-50 p-5" aria-live="polite">
      <div className="mono-label flex items-center gap-2 text-violet-700">
        <SparkleIcon className="h-4 w-4" /> Yapay zekâ analizi
      </div>
      <p className="mt-3 font-serif text-2xl leading-snug">
        {uygun.length
          ? `${uygun.length} ilan sana uygun, ${olasi.length} ilan uygun olabilir.`
          : olasi.length
            ? `${olasi.length} ilan sana uygun olabilir.`
            : 'Şu an profiline uyan ilan bulunamadı.'}
      </p>
      <p className="mt-1 text-sm text-slate-500">
        {sonuclar.length} ilandaki {kadroSayisi} kadronun şartları profilinle karşılaştırıldı.
        {eksik.length > 0 && ` Daha net sonuç için ${eksik.join(', ')} de ekle.`}
      </p>

      <ul className="mt-4 divide-y divide-slate-200">
        {liste.slice(0, GOSTERILEN).map(({ ilan, sonuc }) => (
          <li key={ilan.id} className="py-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3>{sonuc.kadro?.ad || ilan.baslik || ilan.kadro}</h3>
              <StatusBadge durum={sonuc.genel} />
            </div>
            <p className="text-sm text-slate-600">
              {ilan.kurum}
              {ilan.il && ` · ${ilan.il}`}
              {ilan.sonBasvuru && ` · Son başvuru ${new Date(ilan.sonBasvuru).toLocaleDateString('tr-TR')}`}
            </p>
            <ul className="mt-2 space-y-1">
              {sonuc.kontroller
                .filter((k) => k.durum !== 'uygun' || ['Eğitim', 'Bölüm', 'KPSS'].includes(k.baslik))
                .map((k) => (
                  <li key={k.baslik} className="flex gap-2 text-sm">
                    <Dot durum={k.durum} />
                    <span>
                      <span className="font-medium">{k.baslik}:</span> <span className="text-slate-600">{k.aciklama}</span>
                    </span>
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <p className="max-w-sm text-xs text-slate-400">
          Şartlar resmî ilan metinlerinden yapay zekâ (Gemini) ile çıkarıldı. Başvurudan önce resmî ilanı kontrol et.
        </p>
        <button className="btn-ghost" onClick={onTumu}>
          {liste.length > GOSTERILEN ? `${liste.length} ilanın tümünü gör →` : 'İlanlara git →'}
        </button>
      </div>
    </section>
  )
}
