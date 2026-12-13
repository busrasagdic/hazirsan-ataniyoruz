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

// İlanda kadrolar yoksa (örnek veya elle eklenen ilan) ilanın kendisi tek kadro sayılır.
export function ilanKadrolari(ilan) {
  if (ilan.kadrolar?.length) return ilan.kadrolar
  const kpss = ilan.kpssTuru && ilan.kpssTuru !== 'KPSS şartı yok' ? [ilan.kpssTuru] : []
  return [{
    ad: ilan.kadro || ilan.baslik || '',
    egitim: ilan.egitimDuzeyleri || [],
    bolumler: ilan.bolumler || [],
    kpss,
    kpssGerekli: kpss.length ? true : ilan.tahmin && !ilan.kpssTuru ? null : false,
    minPuan: ilan.minPuan,
    yasSiniri: ilan.yasSiniri,
    ekSartlar: [],
  }]
}

const egitimListesi = (l) => EGITIM_SEVIYELERI.filter((e) => l.includes(e.id)).map((e) => e.ad).join(', ')

const SIRA = { uygun: 0, 'kontrol-et': 1, 'uygun-degil': 2 }

// Önce uygunluk durumu, sonra bölümü birebir arayan ilanlar, sonra puan.
export const sirala = (a, b) =>
  SIRA[a.genel] - SIRA[b.genel] || Number(b.bolumEslesti) - Number(a.bolumEslesti) || b.puan - a.puan

function genelDurum(kontroller) {
  if (kontroller.some((k) => k.durum === 'uygun-degil')) return 'uygun-degil'
  return kontroller.some((k) => k.durum === 'uyari') ? 'kontrol-et' : 'uygun'
}

const kisalt = (liste, n = 6) => liste.slice(0, n).join(', ') + (liste.length > n ? ` ve ${liste.length - n} bölüm daha` : '')

function kadroKontrol(profil, kadro, tahmin, bugun) {
  const kontroller = []
  const ekle = (baslik, durum, aciklama) => kontroller.push({ baslik, durum, aciklama })

  const izinli = kadro.egitim || []
  if (!izinli.length) ekle('Eğitim', 'uyari', tahmin ? 'Eğitim şartı resmî ilanda (PDF) yazıyor; kontrol et.' : 'İlanda eğitim şartı belirtilmemiş.')
  else if (!profil.egitim) ekle('Eğitim', 'uyari', 'Profilinde eğitim düzeyi yok.')
  else if (izinli.includes(profil.egitim)) ekle('Eğitim', 'uygun', `${egitimAdi(profil.egitim)} kabul ediliyor.`)
  else ekle('Eğitim', 'uygun-degil', `İstenen: ${egitimListesi(izinli)}. Senin: ${egitimAdi(profil.egitim)}.`)

  const bolumler = kadro.bolumler || []
  if (!bolumler.length) {
    if (tahmin) ekle('Bölüm', 'uyari', 'Bölüm şartı resmî ilanda yazıyor; kontrol et.')
    else ekle('Bölüm', 'uygun', 'Bölüm şartı yok.')
  } else if (!profil.bolum) ekle('Bölüm', 'uyari', `Profilinde bölüm yok. İstenen: ${kisalt(bolumler)}.`)
  else {
    const b = normalize(profil.bolum)
    const eslesen = bolumler.find((x) => normalize(x) === b) || bolumler.find((x) => normalize(x).includes(b) || b.includes(normalize(x)))
    if (eslesen) ekle('Bölüm', 'uygun', `"${eslesen}" ile eşleşiyor.`)
    else ekle('Bölüm', 'uygun-degil', `İstenen: ${kisalt(bolumler)}.`)
  }

  const kpss = kadro.kpss || []
  if (kadro.kpssGerekli === false) ekle('KPSS', 'uygun', 'KPSS puanı istenmiyor.')
  else if (!kpss.length) ekle('KPSS', 'uyari', 'KPSS puan türü resmî ilanda yazıyor; kontrol et.')
  else if (!profil.kpssTuru || !profil.kpssPuani) ekle('KPSS', 'uyari', `${kpss.join(' / ')} puanı isteniyor; profilinde puan yok.`)
  else if (!kpss.includes(profil.kpssTuru)) ekle('KPSS', 'uygun-degil', `İstenen tür ${kpss.join(' / ')}, seninki ${profil.kpssTuru}.`)
  else if (kadro.minPuan && Number(profil.kpssPuani) < Number(kadro.minPuan)) ekle('KPSS', 'uygun-degil', `En az ${kadro.minPuan} gerekli, seninki ${profil.kpssPuani}.`)
  else ekle('KPSS', 'uygun', `${profil.kpssTuru}: ${profil.kpssPuani}${kadro.minPuan ? ` (asgari ${kadro.minPuan})` : ''}.`)

  if (!kadro.yasSiniri && tahmin) ekle('Yaş', 'uyari', 'Yaş sınırı varsa resmî ilanda yazıyor; kontrol et.')
  else if (!kadro.yasSiniri) ekle('Yaş', 'uygun', 'Üst yaş sınırı belirtilmemiş.')
  else if (!profil.dogumYili) ekle('Yaş', 'uyari', `Üst sınır ${kadro.yasSiniri}; profilinde doğum yılı yok.`)
  else {
    const yas = bugun.getFullYear() - Number(profil.dogumYili)
    ekle('Yaş', yas <= kadro.yasSiniri ? 'uygun' : 'uygun-degil', `Yaklaşık ${yas} yaş, sınır ${kadro.yasSiniri}.`)
  }
  return kontroller
}

export function checkEligibility(profil, ilan, bugun = new Date()) {
  // tahmin: şartlar PDF'ten değil, yalnızca ilan başlığından biliniyor (bkz. lib/baslik.js)
  const tahmin = !!ilan.tahmin

  if (ilan.iptal || ilan.duyuru === 'iptal') {
    return {
      kontroller: [{ baslik: 'Duyuru', durum: 'uygun-degil', aciklama: 'Bu bir iptal duyurusu; bu ilana başvuru alınmıyor.' }],
      puan: 0,
      genel: 'uygun-degil',
      bolumEslesti: false,
      kadro: null,
      digerKadrolar: [],
    }
  }

  const ortak = []
  if (ilan.duyuru === 'duzeltme') {
    ortak.push({ baslik: 'Duyuru', durum: 'uyari', aciklama: 'Düzeltme duyurusu; asıl ilanla birlikte okunmalı.' })
  }
  if (!ilan.sonBasvuru) {
    ortak.push({ baslik: 'Tarih', durum: 'uyari', aciklama: 'Son başvuru tarihi belirtilmemiş.' })
  } else {
    const kalanGun = Math.ceil((new Date(ilan.sonBasvuru + 'T23:59:59') - bugun) / 86400000)
    ortak.push(
      kalanGun < 0
        ? { baslik: 'Tarih', durum: 'uygun-degil', aciklama: 'Başvuru süresi dolmuş.' }
        : { baslik: 'Tarih', durum: kalanGun <= 3 ? 'uyari' : 'uygun', aciklama: `${kalanGun} gün kaldı.` }
    )
  }

  // Her kadro ayrı değerlendirilir; ilanın sonucu adaya en uygun kadronun sonucudur.
  const adaylar = ilanKadrolari(ilan)
    .map((kadro) => {
      const temel = [...kadroKontrol(profil, kadro, tahmin, bugun), ...ortak]
      const puan = Math.round((temel.filter((k) => k.durum === 'uygun').length / temel.length) * 100)
      const kontroller = kadro.ekSartlar?.length
        ? [...temel, { baslik: 'Ek şart', durum: 'uyari', aciklama: kadro.ekSartlar.join('; ') }]
        : temel
      const bolumEslesti = Boolean(kadro.bolumler?.length) && temel.some((k) => k.baslik === 'Bölüm' && k.durum === 'uygun')
      return { kadro, kontroller, puan, bolumEslesti, genel: genelDurum(kontroller) }
    })
    .sort(sirala)

  const enIyi = adaylar[0]
  const kontroller = [...enIyi.kontroller]

  // İl tercihi yalnızca bilgi verir, eleme yapmaz.
  const iller = (profil.iller || '').split(',').map(normalize).filter(Boolean)
  if (iller.length && ilan.il && ilan.il !== 'Çeşitli') {
    const tercih = iller.includes(normalize(ilan.il))
    kontroller.push({
      baslik: 'İl',
      durum: tercih ? 'uygun' : 'uyari',
      aciklama: tercih ? `${ilan.il} tercihlerin arasında.` : `${ilan.il} tercih ettiğin iller arasında değil.`,
    })
  }

  return {
    kontroller,
    puan: enIyi.puan,
    genel: enIyi.genel,
    bolumEslesti: enIyi.bolumEslesti,
    kadro: enIyi.kadro,
    digerKadrolar: adaylar.slice(1).filter((a) => a.genel !== 'uygun-degil').map((a) => a.kadro.ad),
  }
}
