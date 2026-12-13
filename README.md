<p align="center">
  <a href="https://busrasagdic.github.io/hazirsan-ataniyoruz/"><img src="docs/logo.svg" width="88" alt="Büşra Sağdıç logosu"></a>
</p>

<h1 align="center">Hazırsan Atanıyoruz</h1>

<p align="center">
  Kamu personel alım ilanlarını profiline göre değerlendiren ücretsiz web uygulaması.
</p>

<p align="center">
  <a href="https://busrasagdic.github.io/hazirsan-ataniyoruz/"><strong>Uygulamayı aç</strong></a>
  ·
  <a href="https://busrasagdic.github.io/">Portfolyo</a>
</p>

![Hazırsan Atanıyoruz ekran görüntüsü](docs/screenshot.png)

## Neden?

Kamu ilanları uzun ve resmî metinlerdir. Aday; eğitim, bölüm, KPSS türü, puan, yaş ve tarih şartlarını her ilan için tek tek kontrol etmek zorunda kalır. Hazırsan Atanıyoruz bu kontrolü profiline bakarak yapar ve sana uyan ilanları öne çıkarır.

## Nasıl çalışır?

1. **Profilini gir.** Eğitim düzeyi, bölüm, KPSS türü ve puanı, doğum yılı, tercih ettiğin iller.
2. **İlanlara bak.** Son 30 günün resmî ilanları uygunluk puanına göre sıralanır.
3. **Sonucu gör.** Her ilan *Uygun*, *Kontrol et* veya *Uygun değil* olarak işaretlenir; hangi şartın neden uyduğu ya da uymadığı ilanın detayında yazar.

## Özellikler

- Eğitim, bölüm, KPSS, yaş, son başvuru tarihi ve il kontrolü
- Kurum, kadro veya ile göre arama ve uygunluk filtreleri
- [kamuilan.sbb.gov.tr](https://kamuilan.sbb.gov.tr) üzerinden günlük ilan toplama
- Üyelik yok; profil bilgileri yalnızca senin tarayıcında saklanır
- İsteğe bağlı: Gemini anahtarıyla lokalde çalıştırıldığında ilan bazında yapay zeka yorumu

## Teknolojiler

| Alan | Kullanılan |
| --- | --- |
| Arayüz | React 19, Vite |
| Stil | Tailwind CSS 4 |
| Veri saklama | LocalStorage |
| İlan toplama | Python (requests, BeautifulSoup, pypdf), GitHub Actions |
| Yapay zeka | Google Gemini API |
| Yayın | GitHub Pages |

## Kurulum

```bash
git clone https://github.com/busrasagdic/hazirsan-ataniyoruz.git
cd hazirsan-ataniyoruz
npm install
npm run dev
```

Ardından `http://localhost:5173/hazirsan-ataniyoruz/` adresini aç.

Yapay zeka yorumunu denemek istersen `.env.example` dosyasını `.env.local` adıyla kopyala ve kendi Gemini anahtarını yaz. Bu adım olmadan da uygulama çalışır.

## İlan verisi

`scraper/scrape.py` her gün GitHub Actions ile çalışır:

1. Kamu İlan Portalı'ndaki ilan akışını okur.
2. Yeni ilanların PDF'lerinden eğitim, bölüm, KPSS, yaş ve kontenjan bilgilerini çıkarır.
3. Sonucu `public/data/ilanlar.json` dosyasına yazar ve 30 günden eski ilanları siler.

Bu adımda kullanılan `GEMINI_API_KEY`, GitHub Actions secret olarak saklanır; koda ve yayınlanan siteye eklenmez.

## Proje yapısı

```
src/
  App.jsx             Sekmeler ve uygulama durumu
  components/         Profil, ilan listesi ve ortak arayüz parçaları
  lib/eligibility.js  Uygunluk kuralları
  lib/ai.js           Gemini bağlantısı
  lib/storage.js      LocalStorage yardımcıları
scraper/scrape.py     Günlük ilan toplayıcı
public/data/          Toplanan ilanlar
```

## Yapay zeka kullanımı

Geliştirme sürecinde planlama, ilk kod taslakları, istem tasarımı ve hata ayıklama adımlarında yapay zekadan destek alındı.

## Uyarı

Sonuçlar bilgilendirme amaçlıdır. Başvurudan önce resmî ilan metnini ve [ÖSYM](https://www.osym.gov.tr) duyurularını kontrol et.

---

Hazırlayan: [Büşra Sağdıç](https://busrasagdic.github.io/)
