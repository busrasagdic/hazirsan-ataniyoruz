# MemurOl — Yapay Zeka Destekli Kamu İlanı Eşleştirici

Kamu personel alım ilanlarını kişinin profiline (eğitim, bölüm, KPSS, yaş, il tercihi) göre değerlendiren ve yapay zeka ile yorumlayan bir web uygulaması.

**Canlı:** https://busrasagdic.github.io/memurol/

![MemurOl ekran görüntüsü](docs/screenshot.png)

## Özellikler

- **Profil:** Eğitim düzeyi, bölüm, KPSS puan türü ve puanı, doğum yılı, tercih edilen iller. Veriler tarayıcıda (LocalStorage) saklanır.
- **Uygunluk kontrolü:** Her ilan için eğitim, bölüm, KPSS, yaş, son başvuru tarihi ve il kontrolleri yapılır. Sonuç *Uygun / Kontrol et / Uygun değil* olarak ve yüzde puanla gösterilir. Yapay zeka olmadan da çalışır.
- **AI ile ilan ekleme:** İlan metni yapıştırılır; yapay zeka kurum, kadro, eğitim, bölüm, KPSS, yaş sınırı ve tarihi çıkarıp formu doldurur.
- **AI değerlendirme:** Her ilan kartında "AI ile değerlendir" butonu, profil ile ilanı karşılaştırıp sade bir yorum yazar.
- **AI Asistan:** Profili ve kayıtlı ilanları bilen sohbet asistanı ("Bana en uygun 3 ilan hangisi?").
- **Günlük resmî ilan verisi:** GitHub Actions her gün kamuilan.sbb.gov.tr'deki ilanları ve PDF'lerini toplar, Gemini ile şartları çıkarır; sitede yalnızca son 30 günün ilanları tutulur.
- **Kullanım sınırı:** Her kullanıcı (tarayıcı) günde en fazla 10 yapay zekâ isteği gönderebilir.

## Kullanılan teknolojiler

| Alan | Teknoloji |
| --- | --- |
| Arayüz | React 19 + Vite |
| Stil | Tailwind CSS 4 |
| Veri | LocalStorage (sunucu yok) |
| Yapay zeka | Google Gemini API (gemini-3.5-flash-lite, otomatik model yedeği) |
| Veri toplama | Python (requests, BeautifulSoup, pypdf) + GitHub Actions zamanlayıcı |
| Yayın | GitHub Pages + GitHub Actions |

## Kurulum (lokalde çalıştırma)

```bash
git clone https://github.com/busrasagdic/memurol.git
cd memurol
npm install
cp .env.example .env.local   # içine kendi Gemini key'ini yaz (isteğe bağlı)
npm run dev
```

Tarayıcıda `http://localhost:5173/memurol/` adresini aç.

## GitHub Pages'e yayınlama

1. **Settings → Secrets and variables → Actions → New repository secret**
   Ad: `GEMINI_API_KEY`, değer: Google AI Studio'dan alınan key.
2. **Settings → Pages → Build and deployment → Source:** `GitHub Actions` seç.
3. `main` dalına push et. `.github/workflows/deploy.yml` projeyi derleyip yayınlar.

> Ücretsiz GitHub hesabında Pages yalnızca **public** repolarda çalışır.

### Gemini key güvenliği

GitHub Pages statik bir site olduğu için build sırasında koda giren key, yayınlanan JavaScript dosyasında görülebilir. Bu yüzden:

- [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials) üzerinden key'e **HTTP referrer kısıtlaması** ekle: `https://busrasagdic.github.io/*`
- Key'i sadece **Generative Language API** ile sınırla.
- Bu proje için ayrı bir key kullan; gerekirse yenile.



## Günlük ilan toplama

`.github/workflows/deploy.yml` her gün 06:15'te (TR) `scraper/scrape.py` dosyasını çalıştırır:

1. kamuilan.sbb.gov.tr ana sayfasındaki ilan akışını okur (kurum, başlık, yayın ve son başvuru tarihi).
2. Son 30 günde yayımlanan **yeni** ilanların PDF'ini indirip metne çevirir.
3. `GEMINI_API_KEY` ile eğitim, bölüm, KPSS türü, asgari puan, yaş sınırı ve kontenjanı çıkarır (Gemini yoksa basit kurallarla).
4. `public/data/ilanlar.json` dosyasını günceller, 30 günden eski ilanları siler ve siteyi yeniden yayınlar.

Toplama yalnızca zamanlanmış çalışmada veya Actions sekmesinden elle başlatılır; site ziyaretçileri tetikleyemez. Elle çalıştırmak için: **Actions → Topla ve yayınla → Run workflow**.

## Kullanım sınırı

Yapay zekâ özellikleri (ilan değerlendirme, metinden çıkarma, asistan) kullanıcı başına günde 10 istekle sınırlıdır. Statik sitede ziyaretçinin IP adresi görülemediği için sınır tarayıcıda tutulur; IP bazlı kesin sınır için sunucu tarafında bir proxy (ör. Supabase Edge Function) gerekir.

## Proje yapısı

```
src/
  App.jsx                  Sekmeler ve uygulama durumu
  components/
    Listings.jsx           İlan listesi, uygunluk halkası, AI değerlendirme
    AddListing.jsx         Metinden AI ile ilan çıkarma + form
    Assistant.jsx          AI sohbet asistanı
    Profile.jsx            Profil formu
    ui.jsx                 Ortak AI bileşenleri (buton, kart, yükleniyor)
  lib/
    ai.js                  Gemini çağrıları, model yedeği, günlük kullanım sınırı
    prompts.js             Yapay zeka istemleri
    eligibility.js         Kural tabanlı uygunluk kontrolü
    storage.js             LocalStorage yardımcıları
  data/sampleListings.js   Kurgusal örnek ilanlar (veri yoksa gösterilir)
scraper/scrape.py          Günlük ilan toplayıcı
public/data/ilanlar.json   Son 30 günün ilanları (otomatik güncellenir)
```

## Yapay zeka geliştirme sürecinde nasıl kullanıldı?

| Aşama | Kullanım |
| --- | --- |
| Planlama | Uygulama fikri, ekranlar (İlanlar, Asistan, İlan Ekle, Profil, Ayarlar) ve veri modeli (profil/ilan alanları) yapay zeka ile birlikte planlandı. |
| Bileşen üretimi | React bileşenlerinin ilk taslakları yapay zekaya yazdırıldı, sonra gözden geçirilip düzenlendi. |
| İstem tasarımı | İlandan JSON çıkarma ve uygunluk yorumu istemleri yapay zeka ile denenerek iyileştirildi (uydurma bilgi yasağı, sabit JSON şeması). |
| Hata ayıklama | Örnek: Asistan sekmesinde mesaj gönderince sayfanın boşalması. Neden: `useEffect` içinde `scrollIntoView` sonucunun döndürülmesi; düzeltildi. |
| Stil | Tailwind sınıfları ve AI bileşenlerinin (mor-pembe degrade, "düşünüyor" animasyonu) tasarımı için öneri alındı. |
| Dokümantasyon | Bu README'nin taslağı yapay zeka ile hazırlandı. |

## Uyarı

Örnek ilanlar **kurgusaldır**. Uygulamanın sonuçları bilgilendirme amaçlıdır; başvuru öncesi resmi ilan metni, [kamuilan.sbb.gov.tr](https://kamuilan.sbb.gov.tr) ve [ÖSYM](https://www.osym.gov.tr) duyuruları kontrol edilmelidir.
