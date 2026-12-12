import { EGITIM_SEVIYELERI, KPSS_TURLERI } from '../lib/eligibility'

export default function Profile({ profil, onChange, uygunSayisi, olasiSayisi, onDevam }) {
  const set = (k) => (e) => onChange({ ...profil, [k]: e.target.value })

  return (
    <div className="card max-w-2xl space-y-4">
      <div>
        <h2>Profilim</h2>
        <p className="text-sm text-slate-500">Bilgiler sadece bu tarayıcıda saklanır, hiçbir sunucuya gönderilmez (AI değerlendirmesi hariç).</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">Ad (isteğe bağlı)</span>
          <input className="input" value={profil.ad} onChange={set('ad')} />
        </label>
        <label className="block">
          <span className="label">Doğum yılı</span>
          <input type="number" className="input" value={profil.dogumYili} onChange={set('dogumYili')} placeholder="2001" />
        </label>
        <label className="block">
          <span className="label">Eğitim düzeyi</span>
          <select className="input" value={profil.egitim} onChange={set('egitim')}>
            <option value="">Seç…</option>
            {EGITIM_SEVIYELERI.map((e) => <option key={e.id} value={e.id}>{e.ad}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="label">Bölüm</span>
          <input className="input" value={profil.bolum} onChange={set('bolum')} placeholder="Adalet" />
        </label>
        <label className="block">
          <span className="label">KPSS puan türü</span>
          <select className="input" value={profil.kpssTuru} onChange={set('kpssTuru')}>
            <option value="">Yok / bilmiyorum</option>
            {KPSS_TURLERI.filter((k) => k !== 'KPSS şartı yok').map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="label">KPSS puanı</span>
          <input type="number" step="0.01" className="input" value={profil.kpssPuani} onChange={set('kpssPuani')} placeholder="82" />
        </label>
      </div>

      <label className="block">
        <span className="label">Tercih ettiğin iller (virgülle)</span>
        <input className="input" value={profil.iller} onChange={set('iller')} placeholder="Konya, Ankara" />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <p className="text-xs text-slate-400">Değişiklikler otomatik kaydedilir.</p>
        <button className="btn-primary" onClick={onDevam} disabled={!profil.egitim}>
          {!profil.egitim
            ? 'Önce eğitim düzeyini seç'
            : uygunSayisi > 0
              ? `İlanları gör · ${uygunSayisi} tanesi sana uygun →`
              : `İlanları gör · ${olasiSayisi} ilan sana uygun olabilir →`}
        </button>
      </div>
    </div>
  )
}
