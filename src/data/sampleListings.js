// KURGUSAL örnek ilanlar: uygulamayı denemek için. Gerçek ilan değildir.
// Gerçek ilanlar için: https://kamuilan.sbb.gov.tr ve https://www.osym.gov.tr

function gunSonra(n) {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

export function ornekIlanlar() {
  return [
    {
      id: 'ornek-1',
      ornek: true,
      kurum: 'Örnek İl Adalet Komisyonu',
      kadro: 'Zabıt Kâtibi',
      il: 'Konya',
      kontenjan: 12,
      egitimDuzeyleri: ['onlisans', 'lisans'],
      bolumler: ['Adalet', 'Hukuk'],
      kpssTuru: 'P93',
      minPuan: 70,
      yasSiniri: 35,
      sonBasvuru: gunSonra(14),
      ozet: 'Adalet ön lisans veya hukuk mezunları için zabıt kâtibi alımı; klavye sınavı yapılacak.',
      metin: '',
    },
    {
      id: 'ornek-2',
      ornek: true,
      kurum: 'Örnek İcra Dairesi',
      kadro: 'İcra Kâtibi',
      il: 'Ankara',
      kontenjan: 5,
      egitimDuzeyleri: ['onlisans'],
      bolumler: ['Adalet'],
      kpssTuru: 'P93',
      minPuan: 75,
      yasSiniri: 35,
      sonBasvuru: gunSonra(6),
      ozet: 'Adalet MYO mezunları için icra kâtibi alımı.',
      metin: '',
    },
    {
      id: 'ornek-3',
      ornek: true,
      kurum: 'Örnek Belediyesi',
      kadro: 'Büro Personeli',
      il: 'Konya',
      kontenjan: 3,
      egitimDuzeyleri: ['ortaogretim', 'onlisans', 'lisans'],
      bolumler: [],
      kpssTuru: 'KPSS şartı yok',
      minPuan: null,
      yasSiniri: null,
      sonBasvuru: gunSonra(2),
      ozet: 'Sözleşmeli büro personeli; sözlü mülakat ile alım.',
      metin: '',
    },
    {
      id: 'ornek-4',
      ornek: true,
      kurum: 'Örnek Üniversitesi',
      kadro: 'Memur (Lisans)',
      il: 'İzmir',
      kontenjan: 4,
      egitimDuzeyleri: ['lisans'],
      bolumler: ['İktisat', 'İşletme', 'Kamu Yönetimi'],
      kpssTuru: 'P3',
      minPuan: 70,
      yasSiniri: null,
      sonBasvuru: gunSonra(20),
      ozet: 'Lisans mezunları için 4/B sözleşmeli memur alımı.',
      metin: '',
    },
  ]
}

// "Metinden ekle" ekranında denemek için kurgusal bir ilan metni.
export const ORNEK_ILAN_METNI = `ÖRNEK SAĞLIK MÜDÜRLÜĞÜ (KURGUSAL)
SÖZLEŞMELİ PERSONEL ALIM İLANI

Müdürlüğümüz bünyesinde Kayseri ilinde istihdam edilmek üzere 657 sayılı Kanunun 4/B maddesine göre 8 (sekiz) adet Tıbbi Sekreter alınacaktır.

Başvuru şartları:
- Tıbbi Dokümantasyon ve Sekreterlik ön lisans programından mezun olmak,
- 2024 KPSS (B) grubu KPSSP93 puan türünden en az 65 puan almış olmak,
- Başvuru tarihinin son günü itibarıyla 35 yaşını doldurmamış olmak.

Başvurular 15 Ocak 2027 tarihinde sona erecektir.`
