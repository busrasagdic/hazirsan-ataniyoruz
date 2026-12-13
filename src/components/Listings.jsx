import { useState } from 'react'
import { explainMatch } from '../lib/prompts'
import { egitimAdi } from '../lib/eligibility'
import { AI_YOK, isConfigured, providerLabel } from '../lib/ai'
import { AiButton, AiResult, AiThinking, Dot, ErrorBox, StatusBadge } from './ui'

// kamuilan ilan linkleri (ilanDetay.aspx?kod=…) her sayfa açılışında yeniden
// şifreleniyor; saklanan link kısa sürede 404 olur. Bu yüzden ana sayfayı açıp
// tarayıcının metin vurgulama (#:~:text=) özelliğiyle ilgili kuruma kaydırıyoruz.
const kamuilanMi = (ilan) => ilan.kaynak === 'kamuilan.sbb.gov.tr'
const parca = (s) => encodeURIComponent(s.trim()).replace(/-/g, '%2D').replace(/,/g, '%2C')
function resmiLink(ilan) {
  if (!kamuilanMi(ilan)) return ilan.kaynakUrl || ''
  if (!ilan.kurum) return 'https://kamuilan.sbb.gov.tr/'
  // Aynı kurumun birden çok ilanı olabilir: başlığın ilk kelimeleri "sonek" olarak eklenir.
  const baslik = (ilan.baslik || '').replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' ')
  const sonek = baslik ? `,-${parca(baslik)}` : ''
  return `https://kamuilan.sbb.gov.tr/#:~:text=${parca(ilan.kurum)}${sonek}`
}

const FILTRELER = [
  { id: 'hepsi', ad: 'Tüm ilanlar' },
  { id: 'uygun', ad: 'Sana uygun' },
  { id: 'kontrol-et', ad: 'Uygun olabilir' },
  { id: 'uygun-degil', ad: 'Uygun değil' },
]

export default function Listings({ sonuclar, profil, ai, onSil, veri, onGizliSifirla }) {
  const [filtre, setFiltre] = useState('hepsi')
  const [ara, setAra] = useState('')
  const [adet, setAdet] = useState(20)

  const sayilar = sonuclar.reduce((acc, s) => ({ ...acc, [s.sonuc.genel]: (acc[s.sonuc.genel] || 0) + 1 }), {})
  const gorunen = sonuclar.filter(
    ({ ilan, sonuc }) =>
      (filtre === 'hepsi' || sonuc.genel === filtre) &&
      `${ilan.kurum} ${ilan.baslik || ''} ${ilan.kadro} ${ilan.il}`.toLocaleLowerCase('tr').includes(ara.toLocaleLowerCase('tr'))
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
        <p className="mono-label text-slate-500">
          {veri.durum === 'hazir' && <>Kaynak: kamuilan.sbb.gov.tr · Son 30 gün · {veri.ilanlar.length} ilan</>}
          {veri.durum === 'yukleniyor' && 'Güncel ilanlar yükleniyor…'}
          {(veri.durum === 'hata' || veri.durum === 'bos') && 'Güncel ilan verisi henüz yok — örnek ilanlar gösteriliyor'}
        </p>
        {veri.guncelleme && (
          <p className="mono-label text-slate-400">
            Son güncelleme: {new Date(veri.guncelleme).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        )}
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Stat ad="Sana uygun" sayi={sayilar.uygun || 0} renk="text-emerald-600" secili={filtre === 'uygun'} onClick={() => setFiltre('uygun')} />
        <Stat ad="Uygun olabilir" sayi={sayilar['kontrol-et'] || 0} renk="text-amber-600" secili={filtre === 'kontrol-et'} onClick={() => setFiltre('kontrol-et')} />
        <Stat ad="Uygun değil" sayi={sayilar['uygun-degil'] || 0} renk="text-red-600" secili={filtre === 'uygun-degil'} onClick={() => setFiltre('uygun-degil')} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input className="input max-w-xs" placeholder="Kurum, kadro veya il ara…" value={ara} onChange={(e) => setAra(e.target.value)} />
        <div className="flex gap-1">
          {FILTRELER.map((f) => (
            <button
              key={f.id}
              onClick={() => setFiltre(f.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                filtre === f.id ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
              }`}
            >
              {f.ad}
            </button>
          ))}
        </div>
      </div>

      {!gorunen.length && veri.durum !== 'yukleniyor' && (
        <div className="card text-center text-sm text-slate-500">
          {filtre === 'uygun' ? (
            <>
              Şu an tüm şartlarını karşıladığın ilan yok.{' '}
              {(sayilar['kontrol-et'] || 0) > 0 && (
                <button className="font-medium text-slate-900 underline" onClick={() => setFiltre('kontrol-et')}>
                  Kontrol edilmesi gereken {sayilar['kontrol-et']} ilana bak
                </button>
              )}
            </>
          ) : (
            'Bu filtreye uyan ilan yok.'
          )}
        </div>
      )}

      {gorunen.slice(0, adet).map(({ ilan, sonuc }) => (
        <ListingCard key={ilan.id} ilan={ilan} sonuc={sonuc} profil={profil} ai={ai} onSil={onSil} />
      ))}

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {gorunen.length > adet && (
          <button className="btn-ghost" onClick={() => setAdet((a) => a + 20)}>
            Daha fazla göster ({gorunen.length - adet})
          </button>
        )}
        {onGizliSifirla && (
          <button className="btn text-slate-400 hover:text-slate-800" onClick={onGizliSifirla}>Gizlenen ilanları geri getir</button>
        )}
      </div>
    </div>
  )
}

function Stat({ ad, sayi, renk, secili, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`card py-4 text-left transition hover:border-slate-400 ${secili ? 'border-slate-900 ring-1 ring-slate-900' : ''}`}
    >
      <div className={`font-serif text-5xl leading-none ${renk}`}>{sayi}</div>
      <div className="mono-label mt-2 text-slate-500">{ad}</div>
    </button>
  )
}

function ListingCard({ ilan, sonuc, profil, ai, onSil }) {
  const [acik, setAcik] = useState(false)
  const [yorum, setYorum] = useState('')
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState('')

  async function aiDegerlendir() {
    setAcik(true)
    if (!isConfigured()) return setHata(AI_YOK)
    setYukleniyor(true)
    setHata('')
    try {
      setYorum(await explainMatch(ai, profil, ilan, sonuc))
    } catch (e) {
      setHata(e.message)
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <article className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3>{ilan.baslik || ilan.kadro}</h3>
            <StatusBadge durum={sonuc.genel} />
            {ilan.iptal && <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] uppercase text-red-700">iptal</span>}
            {ilan.ornek && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-500">örnek</span>}
            {ilan.aiIle && <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] uppercase text-violet-700">AI ile eklendi</span>}
          </div>
          <p className="text-sm text-slate-600">
            {ilan.kurum}
            {ilan.il && ` · ${ilan.il}`}
            {ilan.kontenjan ? ` · ${ilan.kontenjan} kişi` : ''}
          </p>
          {ilan.kadrolar?.length > 0 && sonuc.kadro && (
            <p className="mt-1 text-sm">
              <span className="font-medium">{sonuc.genel === 'uygun-degil' ? 'En yakın kadro:' : 'Sana uyan kadro:'}</span> {sonuc.kadro.ad}
              {sonuc.digerKadrolar.length > 0 && <span className="text-slate-500"> (+{sonuc.digerKadrolar.length} kadro)</span>}
            </p>
          )}
          {ilan.ozet && <p className="mt-1 text-sm text-slate-500">{ilan.ozet}</p>}
        </div>
        <Halka puan={sonuc.puan} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        {(sonuc.kadro?.egitim || []).map((e) => (
          <Etiket key={e}>{egitimAdi(e)}</Etiket>
        ))}
        {sonuc.kadro?.kpss?.length > 0 && <Etiket>{sonuc.kadro.kpss.join(' / ')}{sonuc.kadro.minPuan ? ` ≥ ${sonuc.kadro.minPuan}` : ''}</Etiket>}
        {ilan.yayin && <Etiket>Yayın: {new Date(ilan.yayin).toLocaleDateString('tr-TR')}</Etiket>}
        {ilan.sonBasvuru && <Etiket>Son: {new Date(ilan.sonBasvuru).toLocaleDateString('tr-TR')}</Etiket>}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-ghost" onClick={() => setAcik((a) => !a)}>
          {acik ? 'Detayı gizle' : 'Uygunluk detayı'}
        </button>
        {isConfigured() && (
          <AiButton onClick={aiDegerlendir} loading={yukleniyor}>
            {yorum ? 'Yeniden değerlendir' : 'AI ile değerlendir'}
          </AiButton>
        )}
        {resmiLink(ilan) && (
          <a
            className="btn-ghost"
            href={resmiLink(ilan)}
            target="_blank"
            rel="noopener noreferrer"
            title={kamuilanMi(ilan) ? 'kamuilan.sbb.gov.tr açılır, ilan vurgulanır; kurum adı panoya kopyalanır' : undefined}
            onClick={() => { if (kamuilanMi(ilan) && ilan.kurum) navigator.clipboard?.writeText(ilan.kurum).catch(() => {}) }}
          >
            Resmî ilan ↗
          </a>
        )}
        <button className="btn ml-auto text-slate-400 hover:text-red-600" onClick={() => onSil(ilan.id)}>
          {ilan.kaynak ? 'Gizle' : 'Sil'}
        </button>
      </div>

      {acik && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <ul className="space-y-2">
            {sonuc.kontroller.map((k) => (
              <li key={k.baslik} className="flex gap-2 text-sm">
                <Dot durum={k.durum} />
                <span>
                  <span className="font-medium">{k.baslik}:</span> <span className="text-slate-600">{k.aciklama}</span>
                </span>
              </li>
            ))}
          </ul>
          <div>
            {yukleniyor && <AiThinking text="İlan profilinle karşılaştırılıyor…" />}
            {!yukleniyor && hata && <ErrorBox>{hata}</ErrorBox>}
            {!yukleniyor && !hata && yorum && <AiResult footer={providerLabel()}>{yorum}</AiResult>}
            {isConfigured() && !yukleniyor && !hata && !yorum && (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-violet-200 p-4 text-center text-sm text-violet-500">
                "AI ile değerlendir"e bas; yapay zeka bu ilanı profiline göre yorumlasın.
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  )
}

function Etiket({ children }) {
  return <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">{children}</span>
}

// Uygunluk yüzdesini gösteren küçük halka grafik.
function Halka({ puan }) {
  const r = 18
  const c = 2 * Math.PI * r
  const renk = puan >= 80 ? '#059669' : puan >= 50 ? '#d97706' : '#dc2626'
  return (
    <div className="relative h-12 w-12 shrink-0" title={`Kontrollerin %${puan}'i uygun`}>
      <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="#e2e8f0" strokeWidth="5" />
        <circle cx="22" cy="22" r={r} fill="none" stroke={renk} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(puan / 100) * c} ${c}`} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold">{puan}</span>
    </div>
  )
}
