# -*- coding: utf-8 -*-
"""
kamuilan.sbb.gov.tr ilan toplayıcı.

python scraper/scrape.py --topla
    Portala erişebilen bir bilgisayarda çalışır. Son 30 günün yeni ilanlarını okur,
    PDF metinlerini scraper/bekleyen.json dosyasına yazar. Yapay zeka kullanmaz.

python scraper/scrape.py
    GitHub Actions'ta çalışır. Bekleyen metinleri Gemini'ye okutup kadro kadro şartları
    çıkarır, public/data/ilanlar.json dosyasını günceller ve eski ilanları siler.

Daha önce işlenmiş ilanlar tekrar işlenmez (Gemini isteği harcanmaz).
"""
import datetime as dt
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

import requests
from bs4 import BeautifulSoup
from pypdf import PdfReader

BASE = "https://kamuilan.sbb.gov.tr/"
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "data", "ilanlar.json")
BEKLEYEN = os.path.join(os.path.dirname(__file__), "bekleyen.json")
GUN = 30
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
UA = {"User-Agent": "HazirsanAtaniyoruz/1.0 (+https://busrasagdic.github.io/hazirsan-ataniyoruz/; gunluk ilan ozeti)"}
AYLAR = {"ocak": 1, "şubat": 2, "mart": 3, "nisan": 4, "mayıs": 5, "haziran": 6, "temmuz": 7,
         "ağustos": 8, "eylül": 9, "ekim": 10, "kasım": 11, "aralık": 12}
EGITIM = ["ortaogretim", "onlisans", "lisans", "yukseklisans", "doktora"]
KPSS = ["P3", "P93", "P94", "P1", "P2"]
BUGUN = dt.date.today()
OTURUM = requests.Session()
OTURUM.headers.update({**UA, "Referer": BASE})


def log(*a):
    print(*a, flush=True)


def kucuk(s):
    return s.replace("I", "ı").replace("İ", "i").lower()


def tarih(gun, ay_adi, ref=BUGUN):
    """'12', 'Aralık' → date. Yıl, bugüne göre en yakın geçmiş/gelecek olarak tahmin edilir."""
    ay = AYLAR.get(kucuk(ay_adi.strip()))
    if not ay:
        return None
    for yil in (ref.year, ref.year - 1, ref.year + 1):
        try:
            d = dt.date(yil, ay, int(gun))
        except ValueError:
            continue
        if abs((d - ref).days) <= 200:
            return d
    return None


def liste_oku():
    r = OTURUM.get(BASE, timeout=60)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    ilanlar = []
    for li in soup.select("#nav2 > li"):
        t = li.select_one("time")
        if not t:
            continue
        gun = (t.find("h4").get_text(strip=True) if t.find("h4") else "")
        ay = (t.find("h3").get_text(strip=True) if t.find("h3") else "")
        yayin = tarih(gun, ay)
        if not yayin:
            continue
        for a in li.select("a.xx"):
            kurum = a.select_one(".alt_p1")
            p2 = a.select_one(".alt_p2")
            if not kurum or not p2:
                continue
            em = p2.find("em")
            aralik = em.get_text(" ", strip=True) if em else ""
            if em:
                em.extract()
            baslik = p2.get_text(" ", strip=True)
            m = re.search(r"(\d{1,2})\s+(\w+)\s*-\s*(\d{1,2})\s+(\w+)", aralik)
            bas = tarih(m.group(1), m.group(2), yayin) if m else None
            son = tarih(m.group(3), m.group(4), yayin) if m else None
            href = requests.compat.urljoin(BASE, a.get("href", ""))
            kid = hashlib.sha1(f"{kurum.get_text(strip=True)}|{baslik}|{yayin}".encode()).hexdigest()[:12]
            ilanlar.append({
                "id": kid,
                "kurum": kurum.get_text(" ", strip=True),
                "baslik": baslik,
                "yayin": yayin.isoformat(),
                "baslangic": bas.isoformat() if bas else "",
                "sonBasvuru": son.isoformat() if son else "",
                "kaynakUrl": href,
                "iptal": "İPTAL" in baslik.upper(),
            })
    return ilanlar


def ocr(icerik):
    """Taranmış (resim) PDF'lerde metni tesseract ile okur; araçlar yoksa boş döner."""
    if not (shutil.which("pdftoppm") and shutil.which("tesseract")):
        return ""
    with tempfile.TemporaryDirectory() as d:
        pdf = os.path.join(d, "i.pdf")
        with open(pdf, "wb") as f:
            f.write(icerik)
        subprocess.run(["pdftoppm", "-r", "200", "-l", "8", "-png", pdf, os.path.join(d, "s")], check=True)
        dil = "tur" if "tur" in subprocess.run(["tesseract", "--list-langs"], capture_output=True, text=True).stdout.split() else "eng"
        return "\n".join(
            subprocess.run(["tesseract", os.path.join(d, n), "-", "-l", dil], capture_output=True, text=True).stdout
            for n in sorted(os.listdir(d)) if n.endswith(".png"))


def pdf_metni(url):
    r = OTURUM.get(url, timeout=90)
    r.raise_for_status()
    if not r.content.startswith(b"%PDF"):
        return ""
    parcalar = []
    for p in PdfReader(io.BytesIO(r.content)).pages[:15]:
        try:
            parcalar.append(p.extract_text() or "")
        except Exception as e:
            log("  sayfa okunamadı:", e)
    metin = "\n".join(parcalar)
    if len(metin.strip()) < 400:
        metin = ocr(r.content) or metin
    return re.sub(r"[ \t]+", " ", metin).strip()


PROMPT = """Aşağıda bir kamu personel alım ilanının metni var. SADECE metne dayan, uydurma.
İlandaki her kadroyu/pozisyonu ayrı yaz ve şu JSON'u döndür:
{
 "ozet": string,                // ilanın 1-2 cümlelik sade özeti
 "il": string,                  // tek il ise adı, birden çoksa "Çeşitli", yoksa ""
 "kontenjan": number|null,      // toplam alınacak kişi
 "kadrolar": [{
   "ad": string,                // örn. "Büro Personeli", "Dr. Öğr. Üyesi - Anatomi"
   "adet": number|null,
   "egitim": string[],          // kabul edilen mezuniyetler: "ortaogretim","onlisans","lisans","yukseklisans","doktora"
   "bolumler": string[],        // kabul edilen bölüm/program adları, en fazla 20; "herhangi bir bölüm" ise []
   "kpss": string[],            // istenen puan türleri: "P3","P93","P94","P1","P2"; KPSS istenmiyorsa []
   "kpssGerekli": boolean|null, // KPSS puanı isteniyor mu; metinden anlaşılmıyorsa null
   "minPuan": number|null,      // asgari KPSS puanı
   "yasSiniri": number|null,    // üst yaş sınırı
   "ekSartlar": string[]        // diğer zorunlu şartlar (ALES, yabancı dil, deneyim, belge, cinsiyet, askerlik...), en fazla 5, kısa
 }]
}
Kurallar:
- En fazla 30 kadro yaz. Şartları aynı olan kadroları tek satırda birleştir.
- "egitim" için yalnız istenen düzeyi yaz; metin "en az lisans" diyorsa "lisans","yukseklisans","doktora" yaz.
- Her ilanda geçen genel şartları (vatandaşlık, 657 sayılı Kanun 48. madde, sabıka, sağlık) ekSartlar'a yazma.

KURUM: {kurum}
BAŞLIK: {baslik}
METİN:
\"\"\"{metin}\"\"\"
"""


def gemini(kurum, baslik, metin):
    global MODEL
    body = {
        "contents": [{"role": "user", "parts": [{"text": PROMPT.replace("{kurum}", kurum).replace("{baslik}", baslik).replace("{metin}", metin[:40000])}]}],
        "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
    }
    for deneme in range(4):
        r = requests.post(f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
                          headers={"x-goog-api-key": GEMINI_KEY, "Content-Type": "application/json"},
                          json=body, timeout=180)
        if r.status_code in (429, 500, 503):
            time.sleep(20 * (deneme + 1))
            continue
        if r.status_code == 404 or (r.status_code >= 400 and "no longer available" in r.text):
            yeni = model_bul()
            if yeni and yeni != MODEL:
                log("  model değişti:", MODEL, "->", yeni)
                MODEL = yeni
                continue
        r.raise_for_status()
        t = "".join(p.get("text", "") for p in r.json()["candidates"][0]["content"]["parts"])
        t = re.sub(r"```(json)?", "", t).strip()
        return json.loads(t[t.find("{"): t.rfind("}") + 1])
    raise RuntimeError(f"Gemini yanıt vermedi ({r.status_code})")


def model_bul():
    r = requests.get("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200",
                     headers={"x-goog-api-key": GEMINI_KEY}, timeout=60)
    if not r.ok:
        return None
    adlar = [m["name"].split("/")[-1] for m in r.json().get("models", [])
             if "generateContent" in m.get("supportedGenerationMethods", [])]
    adlar = [n for n in adlar if re.match(r"^gemini-[\d.]+-flash", n) and not re.search(r"preview|exp|tts|image|live|audio", n)]
    adlar.sort(key=lambda n: (float(re.match(r"^gemini-([\d.]+)", n).group(1)), "lite" in n), reverse=True)
    return adlar[0] if adlar else None


def sayi(v, tip=int):
    try:
        return tip(v) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


def temizle(d):
    kadrolar = []
    for k in (d.get("kadrolar") or [])[:30]:
        kpss = [x for x in (k.get("kpss") or []) if x in KPSS]
        gerekli = k.get("kpssGerekli")
        kadrolar.append({
            "ad": str(k.get("ad") or "")[:120],
            "adet": sayi(k.get("adet")),
            "egitim": [e for e in (k.get("egitim") or []) if e in EGITIM],
            "bolumler": [str(b)[:90] for b in (k.get("bolumler") or [])][:20],
            "kpss": kpss,
            "kpssGerekli": True if kpss else (gerekli if isinstance(gerekli, bool) else None),
            "minPuan": sayi(k.get("minPuan"), float),
            "yasSiniri": sayi(k.get("yasSiniri")),
            "ekSartlar": [str(x)[:160] for x in (k.get("ekSartlar") or [])][:5],
        })
    return {"ozet": str(d.get("ozet") or "")[:400], "il": str(d.get("il") or "")[:40],
            "kontenjan": sayi(d.get("kontenjan")), "kadrolar": kadrolar}


def oku(yol, bos):
    if not os.path.exists(yol):
        return bos
    with open(yol, encoding="utf-8") as f:
        return json.load(f)


def yaz(yol, veri):
    os.makedirs(os.path.dirname(os.path.abspath(yol)), exist_ok=True)
    with open(yol, "w", encoding="utf-8") as f:
        json.dump(veri, f, ensure_ascii=False, indent=1)
        f.write("\n")


def topla():
    sinir = BUGUN - dt.timedelta(days=GUN)
    islenmis = {i["id"] for i in oku(OUT, {}).get("ilanlar", []) if i.get("kadrolar")}
    liste = [i for i in liste_oku() if dt.date.fromisoformat(i["yayin"]) >= sinir]
    if not liste:
        sys.exit("Hiç ilan okunamadı; sayfa yapısı değişmiş olabilir.")
    onceki = {i["id"]: i for i in oku(BEKLEYEN, [])}
    sonuc = []
    for i in liste:
        metin = onceki.get(i["id"], {}).get("metin", "")
        if not metin and not i["iptal"] and i["id"] not in islenmis:
            try:
                metin = pdf_metni(i["kaynakUrl"])
            except Exception as e:
                log("✗", i["kurum"], e)
            time.sleep(1.5)  # kaynağa nazik ol
        log(f"{len(metin):6} harf  {i['kurum'][:45]} | {i['baslik'][:50]}")
        sonuc.append({**i, "metin": metin})
    yaz(BEKLEYEN, sonuc)
    log(f"{len(sonuc)} ilan, {sum(bool(i['metin']) for i in sonuc)} metin yazıldı")


def isle():
    sinir = (BUGUN - dt.timedelta(days=GUN)).isoformat()
    eski = {i["id"]: i for i in oku(OUT, {}).get("ilanlar", [])}
    bekleyen = oku(BEKLEYEN, [])
    if bekleyen and not GEMINI_KEY:
        sys.exit("GEMINI_API_KEY tanımlı değil.")
    sonuc = dict(eski)
    kalan, yeni = [], 0
    for i in bekleyen:
        metin = i.pop("metin", "")
        kayit = {**eski.get(i["id"], {}), **i, "kaynak": "kamuilan.sbb.gov.tr"}
        if metin and not kayit.get("kadrolar"):
            try:
                kayit.update(temizle(gemini(i["kurum"], i["baslik"], metin)))
                kayit["islendi"] = bool(kayit["kadrolar"])
                yeni += 1
                log(f"✓ {len(kayit['kadrolar']):2} kadro  {i['kurum'][:45]} | {i['baslik'][:50]}")
            except Exception as e:
                log("✗", i["kurum"], "|", e)
            if not kayit.get("kadrolar"):
                kalan.append({**i, "metin": metin})
            time.sleep(4)  # ücretsiz kotayı zorlamamak için
        kayit.setdefault("islendi", False)
        for k in ("egitimDuzeyleri", "bolumler", "kpssTuru", "minPuan", "yasSiniri", "kadro"):
            kayit.pop(k, None)
        sonuc[i["id"]] = kayit
    ilanlar = [i for i in sonuc.values() if i["yayin"] >= sinir]
    if len(ilanlar) == len(eski) and not bekleyen:
        log("Yeni ilan yok.")
        return
    ilanlar.sort(key=lambda x: (x["yayin"], x["kurum"]), reverse=True)
    onceki = oku(OUT, {})
    yaz(OUT, {"guncelleme": dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes") if bekleyen else onceki.get("guncelleme", ""),
              "kaynak": BASE, "gun": GUN, "ilanlar": ilanlar})
    yaz(BEKLEYEN, kalan)
    log(f"Yazıldı: {len(ilanlar)} ilan; {yeni} yeni işlendi; {len(kalan)} bekliyor")


if __name__ == "__main__":
    topla() if "--topla" in sys.argv else isle()
