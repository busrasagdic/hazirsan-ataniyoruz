// Kural tabanlı uygunluk kontrolü. Yapay zeka OLMADAN da çalışır.
// Her kontrol: { baslik, durum: 'uygun' | 'uyari' | 'uygun-degil', aciklama }

export const EGITIM_SEVIYELERI = [
  { id: 'ortaogretim', ad: 'Ortaöğretim (Lise)' },
  { id: 'onlisans', ad: 'Ön Lisans' },
  { id: 'lisans', ad: 'Lisans' },
  { id: 'yukseklisans', ad: 'Yüksek Lisans' },
  { id: 'doktora', ad: 'Doktora' },
]

export const KPSS_TURLERI = ['P3', 'P93', 'P94', 'P1', 'P2', 'KPSS şartı yok']

export const egitimAdi = (id) => EGITIM_SEVIYELERI.find((e) => e.id === id)?.ad || id

// Türkçe karakterleri sadeleştirip küçük harfe çevirir: "Adalet MYO" -> "adalet myo"
export function normalize(s = '') {
  return s
    .toLocaleLowerCase('tr')
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i')
    .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/â/g, 'a')
    .trim()
}

export function checkEligibility(profil, ilan, bugun = new Date()) {
  const kontroller = []
  // tahmin: şartlar PDF'ten değil, yalnızca ilan başlığından biliniyor (bkz. lib/baslik.js)
  const tahmin = !!ilan.tahmin

  if (ilan.duyuru === 'iptal') {
    return {
      kontroller: [{ baslik: 'Duyuru', durum: 'uygun-degil', aciklama: 'Bu bir iptal duyurusu; bu ilana başvuru alınmıyor.' }],
      puan: 0,
      genel: 'uygun-degil',
    }
  }
  if (ilan.duyuru === 'duzeltme') {
    kontroller.push({ baslik: 'Duyuru', durum: 'uyari', aciklama: 'Düzeltme duyurusu; asıl ilanla birlikte okunmalı.' })
  }

  // 1) Eğitim düzeyi
  const izinli = ilan.egitimDuzeyleri || []
  if (!izinli.length) {
    kontroller.push({ baslik: 'Eğitim', durum: 'uyari', aciklama: tahmin ? 'Eğitim şartı resmî ilanda (PDF) yazıyor; kontrol et.' : 'İlanda eğitim şartı belirtilmemiş.' })
  } else if (!profil.egitim) {
    kontroller.push({ baslik: 'Eğitim', durum: 'uyari', aciklama: 'Profilinde eğitim düzeyi yok.' })
  } else if (izinli.includes(profil.egitim)) {
    kontroller.push({ baslik: 'Eğitim', durum: 'uygun', aciklama: `${egitimAdi(profil.egitim)} kabul ediliyor.` })
  } else {
    kontroller.push({
      baslik: 'Eğitim',
      durum: 'uygun-degil',
      aciklama: `İstenen: ${izinli.map(egitimAdi).join(', ')}. Senin: ${egitimAdi(profil.egitim)}.`,
    })
  }

  // 2) Bölüm
  const bolumler = ilan.bolumler || []
  if (!bolumler.length) {
    kontroller.push({ baslik: 'Bölüm', durum: 'uygun', aciklama: 'Bölüm şartı yok.' })
  } else if (!profil.bolum) {
    kontroller.push({ baslik: 'Bölüm', durum: 'uyari', aciklama: 'Profilinde bölüm yok.' })
  } else {
    const b = normalize(profil.bolum)
    const eslesen = bolumler.find((x) => normalize(x).includes(b) || b.includes(normalize(x)))
    kontroller.push(
      eslesen
        ? { baslik: 'Bölüm', durum: 'uygun', aciklama: `"${eslesen}" ile eşleşiyor.` }
        : { baslik: 'Bölüm', durum: 'uygun-degil', aciklama: `İstenen bölümler: ${bolumler.join(', ')}.` }
    )
  }

  // 3) KPSS türü ve puan
  if (!ilan.kpssTuru && tahmin) {
    kontroller.push({ baslik: 'KPSS', durum: 'uyari', aciklama: 'KPSS puan türü ve taban puan resmî ilanda yazıyor; kontrol et.' })
  } else if (!ilan.kpssTuru || ilan.kpssTuru === 'KPSS şartı yok') {
    kontroller.push({ baslik: 'KPSS', durum: 'uygun', aciklama: 'KPSS şartı yok (sözlü/kura ile alım olabilir).' })
  } else if (!profil.kpssTuru || !profil.kpssPuani) {
    kontroller.push({ baslik: 'KPSS', durum: 'uyari', aciklama: `${ilan.kpssTuru} puanı isteniyor; profilinde puan yok.` })
  } else if (profil.kpssTuru !== ilan.kpssTuru) {
    kontroller.push({ baslik: 'KPSS', durum: 'uygun-degil', aciklama: `İstenen tür ${ilan.kpssTuru}, seninki ${profil.kpssTuru}.` })
  } else if (ilan.minPuan && Number(profil.kpssPuani) < Number(ilan.minPuan)) {
    kontroller.push({ baslik: 'KPSS', durum: 'uygun-degil', aciklama: `En az ${ilan.minPuan} gerekli, seninki ${profil.kpssPuani}.` })
  } else {
    kontroller.push({ baslik: 'KPSS', durum: 'uygun', aciklama: `${ilan.kpssTuru}: ${profil.kpssPuani}${ilan.minPuan ? ` (asgari ${ilan.minPuan})` : ''}.` })
  }

  // 4) Yaş
  if (!ilan.yasSiniri && tahmin) {
    kontroller.push({ baslik: 'Yaş', durum: 'uyari', aciklama: 'Yaş sınırı varsa resmî ilanda yazıyor; kontrol et.' })
  } else if (!ilan.yasSiniri) {
    kontroller.push({ baslik: 'Yaş', durum: 'uygun', aciklama: 'Üst yaş sınırı belirtilmemiş.' })
  } else if (!profil.dogumYili) {
    kontroller.push({ baslik: 'Yaş', durum: 'uyari', aciklama: `Üst sınır ${ilan.yasSiniri}; profilinde doğum yılı yok.` })
  } else {
    const yas = bugun.getFullYear() - Number(profil.dogumYili)
    kontroller.push(
      yas <= ilan.yasSiniri
        ? { baslik: 'Yaş', durum: 'uygun', aciklama: `Yaklaşık ${yas} yaş, sınır ${ilan.yasSiniri}.` }
        : { baslik: 'Yaş', durum: 'uygun-degil', aciklama: `Yaklaşık ${yas} yaş, sınır ${ilan.yasSiniri}.` }
    )
  }

  // 5) Son başvuru tarihi
  if (!ilan.sonBasvuru) {
    kontroller.push({ baslik: 'Tarih', durum: 'uyari', aciklama: 'Son başvuru tarihi belirtilmemiş.' })
  } else {
    const son = new Date(ilan.sonBasvuru + 'T23:59:59')
    const kalanGun = Math.ceil((son - bugun) / 86400000)
    kontroller.push(
      kalanGun < 0
        ? { baslik: 'Tarih', durum: 'uygun-degil', aciklama: 'Başvuru süresi dolmuş.' }
        : { baslik: 'Tarih', durum: kalanGun <= 3 ? 'uyari' : 'uygun', aciklama: `${kalanGun} gün kaldı.` }
    )
  }

  // 6) İl tercihi (sadece bilgi amaçlı, eleme yapmaz)
  const iller = (profil.iller || '').split(',').map(normalize).filter(Boolean)
  if (iller.length && ilan.il) {
    const tercih = iller.includes(normalize(ilan.il))
    kontroller.push({
      baslik: 'İl',
      durum: tercih ? 'uygun' : 'uyari',
      aciklama: tercih ? `${ilan.il} tercihlerin arasında.` : `${ilan.il} tercih ettiğin iller arasında değil.`,
    })
  }

  const engel = kontroller.some((k) => k.durum === 'uygun-degil')
  const uyari = kontroller.some((k) => k.durum === 'uyari')
  const puan = Math.round((kontroller.filter((k) => k.durum === 'uygun').length / kontroller.length) * 100)

  return {
    kontroller,
    puan,
    genel: engel ? 'uygun-degil' : uyari ? 'kontrol-et' : 'uygun',
  }
}
