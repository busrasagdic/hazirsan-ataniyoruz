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
- **İki AI sağlayıcısı:** Google Gemini (API key) veya Ollama (yerel model). Ayarlar ekranından seçilir.

## Kullanılan teknolojiler

| Alan | Teknoloji |
| --- | --- |
| Arayüz | React 19 + Vite |
| Stil | Tailwind CSS 4 |
| Veri | LocalStorage (sunucu yok) |
| Yapay zeka | Google Gemini API, Ollama |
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

Kullanıcılar isterse Ayarlar ekranından kendi key'lerini de girebilir (yerleşik key yerine kullanılır, sadece kendi tarayıcılarında saklanır).

### Ollama kurulumu (isteğe bağlı)

```bash
ollama pull llama3.2
# GitHub Pages sitesinin yerel Ollama'ya erişebilmesi için:
launchctl setenv OLLAMA_ORIGINS "https://busrasagdic.github.io"   # macOS
setx OLLAMA_ORIGINS "https://busrasagdic.github.io"               # Windows
```

Ollama'yı yeniden başlat, uygulamada **Yapay Zeka Ayarları → Ollama** seç.

## Proje yapısı

```
src/
  App.jsx                  Sekmeler ve uygulama durumu
  components/
    Listings.jsx           İlan listesi, uygunluk halkası, AI değerlendirme
    AddListing.jsx         Metinden AI ile ilan çıkarma + form
    Assistant.jsx          AI sohbet asistanı
    Profile.jsx            Profil formu
    Settings.jsx           Gemini / Ollama ayarları
    ui.jsx                 Ortak AI bileşenleri (buton, kart, yükleniyor)
  lib/
    ai.js                  Gemini ve Ollama'yı tek arayüzle çağırır
    prompts.js             Yapay zeka istemleri
    eligibility.js         Kural tabanlı uygunluk kontrolü
    storage.js             LocalStorage yardımcıları
  data/sampleListings.js   Kurgusal örnek ilanlar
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
