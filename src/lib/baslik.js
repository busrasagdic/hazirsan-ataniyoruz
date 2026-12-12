// İlan şartları (PDF) henüz işlenmemişse, ilan başlığından KESİN bilinen
// şartları çıkarır. Emin olunmayan hiçbir şart eklenmez; ilan "Kontrol et"
// olarak kalır.
import { normalize } from './eligibility'

const LISANS_VE_USTU = ['lisans', 'yukseklisans', 'doktora']

const KURALLAR = [
  // 2547 sayılı Kanun: öğretim üyesi kadrosu doktora ister.
  { re: /ogretim uyesi/, egitim: ['doktora'], kpss: 'KPSS şartı yok', not: 'Öğretim üyesi kadrosu doktora (veya sanatta yeterlik) ister; KPSS değil YÖK kriterleri uygulanır.' },
  // Öğretim görevlisi / araştırma görevlisi: en az lisans + ALES.
  { re: /ogretim elemani|ogretim gorevlisi|arastirma gorevlisi/, egitim: LISANS_VE_USTU, kpss: 'KPSS şartı yok', not: 'En az lisans ve ALES ister; çoğu kadroda yüksek lisans da aranır.' },
  // A grubu kariyer meslek giriş kadroları: 4 yıllık lisans.
  { re: /uzman yardimcisi|mufettis yardimcisi|denetci yardimcisi|kontrolor/, egitim: LISANS_VE_USTU, not: 'Kariyer meslek giriş kadrosu: en az 4 yıllık lisans ister; genelde KPSS A grubu puanı veya özel sınav kullanılır.' },
]

const IPTAL = /\biptal\b|iptali/
const DUZELTME = /duzeltme/

export function basliktanSart(ilan) {
  if (ilan.islendi !== false) return ilan
  const b = normalize(ilan.baslik || ilan.kadro || '')
  const ek = { ...ilan, tahmin: true }
  if (IPTAL.test(b) && !DUZELTME.test(b)) return { ...ek, duyuru: 'iptal' }
  if (DUZELTME.test(b)) ek.duyuru = 'duzeltme'
  const k = KURALLAR.find((r) => r.re.test(b))
  if (!k) return ek
  return {
    ...ek,
    egitimDuzeyleri: ilan.egitimDuzeyleri?.length ? ilan.egitimDuzeyleri : k.egitim,
    kpssTuru: ilan.kpssTuru || k.kpss || '',
    ozet: ilan.ozet || k.not,
  }
}
