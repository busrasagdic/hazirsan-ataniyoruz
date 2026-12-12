# -*- coding: utf-8 -*-
"""
kamuilan.sbb.gov.tr ilan toplayıcı (günde bir kez GitHub Actions ile çalışır).

1. Ana sayfadaki zaman akışından (ul#nav2) ilanları okur: kurum, başlık, yayın günü, başvuru tarihleri.
2. Son 30 günde yayımlanan her yeni ilanın PDF'ini indirip metne çevirir.
3. PDF metninden şartları çıkarır: GEMINI_API_KEY varsa Gemini ile, yoksa basit kurallarla.
4. public/data/ilanlar.json dosyasını yazar (sadece son 30 gün; eski ilanlar silinir).

Daha önce işlenmiş ilanlar tekrar işlenmez (Gemini isteği harcanmaz).
"""
import datetime as dt
import hashlib
import io
import json
import os
import re
import sys
import time

import requests
from bs4 import BeautifulSoup
from pypdf import PdfReader

BASE = "https://kamuilan.sbb.gov.tr/"
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "data", "ilanlar.json")
GUN = 30
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
UA = {"User-Agent": "HazirsanAtaniyoruz/1.0 (+https://busrasagdic.github.io/hazirsan-ataniyoruz/; gunluk ilan ozeti)"}
AYLAR = {"ocak": 1, "şubat": 2, "mart": 3, "nisan": 4, "mayıs": 5, "haziran": 6, "temmuz": 7,
         "ağustos": 8, "eylül": 9, "ekim": 10, "kasım": 11, "aralık": 12}
EGITIM = ["ortaogretim", "onlisans", "lisans", "yukseklisans"]
KPSS = ["P3", "P93", "P94", "P1", "P2", "KPSS şartı yok"]
BUGUN = dt.date.today()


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
    r = requests.get(BASE, headers=UA, timeout=60)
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


def pdf_metni(url):
    r = requests.get(url, headers=UA, timeout=90)
    r.raise_for_status()
    if not r.content.startswith(b"%PDF"):
        return ""
    reader = PdfReader(io.BytesIO(r.content))
    parcalar = []
    for p in reader.pages[:15]:
        try:
            parcalar.append(p.extract_text() or "")
        except Exception:
            pass
    return re.sub(r"[ \t]+", " ", "\n".join(parcalar)).strip()


PROMPT = """Aşağıda bir kamu personel alım ilanının PDF metni var. SADECE metne dayanarak şu JSON'u döndür, uydurma:
{
 "kadro": string,             // kısa: "Sözleşmeli Personel (Büro, Mühendis...)" gibi
 "il": string,                // tek il ise adı, birden çoksa "Çeşitli", yoksa ""
 "kontenjan": number|null,
 "egitimDuzeyleri": string[], // sadece şunlar: "ortaogretim","onlisans","lisans","yukseklisans"
 "bolumler": string[],        // en fazla 12 bölüm adı; bölüm şartı yoksa []
 "kpssTuru": string,          // sadece şunlardan biri: "P3","P93","P94","P1","P2","KPSS şartı yok"
 "minPuan": number|null,
 "yasSiniri": number|null,    // üst yaş sınırı
 "ozet": string               // 1-2 cümle, sade Türkçe
}
Birden fazla eğitim düzeyi/puan türü varsa: eğitim düzeylerinin hepsini yaz, kpssTuru olarak en sık geçeni yaz.

KURUM: {kurum}
BAŞLIK: {baslik}
METİN:
\"\"\"{metin}\"\"\"
"""


def gemini(kurum, baslik, metin):
    global MODEL
    body = {
        "contents": [{"role": "user", "parts": [{"text": PROMPT.replace("{kurum}", kurum).replace("{baslik}", baslik).replace("{metin}", metin[:14000])}]}],
        "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
    }
    for deneme in range(3):
        r = requests.post(f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
                          headers={"x-goog-api-key": GEMINI_KEY, "Content-Type": "application/json"},
                          json=body, timeout=120)
        if r.status_code == 429:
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
    raise RuntimeError("Gemini kota/hata")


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


def kural_ile(metin):
    """Gemini yoksa/başarısızsa basit kurallarla çıkarım."""
    k = kucuk(metin)
    egitim = []
    if re.search(r"ortaöğretim|lise mezunu", k): egitim.append("ortaogretim")
    if re.search(r"ön ?lisans", k): egitim.append("onlisans")
    if re.search(r"(?<!ön )(?<!önlisans )lisans", k.replace("ön lisans", "").replace("önlisans", "").replace("yüksek lisans", "")): egitim.append("lisans")
    if "yüksek lisans" in k: egitim.append("yukseklisans")
    turler = re.findall(r"kpss\s*-?\s*p\s*(94|93|3|1|2)\b", k)
    kpss = ("P" + max(set(turler), key=turler.count)) if turler else ("KPSS şartı yok" if "kpss" not in k else "")
    yas = re.search(r"(\d{2})\s*yaşını\s*(doldurmamış|bitirmemiş)", k)
    puan = re.search(r"en az\s*(\d{2}(?:[.,]\d+)?)\s*(?:\(.*?\)\s*)?puan", k)
    return {"egitimDuzeyleri": egitim, "kpssTuru": kpss, "yasSiniri": int(yas.group(1)) if yas else None,
            "minPuan": float(puan.group(1).replace(",", ".")) if puan else None, "bolumler": [], "il": "", "kontenjan": None,
            "kadro": "", "ozet": ""}


def temizle(d):
    d["egitimDuzeyleri"] = [e for e in (d.get("egitimDuzeyleri") or []) if e in EGITIM]
    if d.get("kpssTuru") not in KPSS:
        d["kpssTuru"] = ""
    d["bolumler"] = [str(b)[:80] for b in (d.get("bolumler") or [])][:12]
    for k in ("kontenjan", "yasSiniri"):
        try:
            d[k] = int(d[k]) if d.get(k) not in (None, "") else None
        except (TypeError, ValueError):
            d[k] = None
    try:
        d["minPuan"] = float(d["minPuan"]) if d.get("minPuan") not in (None, "") else None
    except (TypeError, ValueError):
        d["minPuan"] = None
    return d


def main():
    sinir = BUGUN - dt.timedelta(days=GUN)
    eski = {}
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as f:
            eski = {i["id"]: i for i in json.load(f).get("ilanlar", [])}
    liste = [i for i in liste_oku() if dt.date.fromisoformat(i["yayin"]) >= sinir]
    log(f"Ana sayfada son {GUN} günde {len(liste)} ilan; önceden işlenmiş: {sum(i['id'] in eski for i in liste)}")

    sonuc, yeni_sayisi = [], 0
    for i in liste:
        if i["id"] in eski and eski[i["id"]].get("islendi"):
            sonuc.append({**eski[i["id"]], **{k: i[k] for k in ("kaynakUrl", "sonBasvuru", "baslangic", "iptal")}})
            continue
        yeni_sayisi += 1
        kayit = {**i, "kadro": i["baslik"], "il": "", "kontenjan": None, "egitimDuzeyleri": [], "bolumler": [],
                 "kpssTuru": "", "minPuan": None, "yasSiniri": None, "ozet": "", "islendi": False, "kaynak": "kamuilan.sbb.gov.tr"}
        try:
            metin = "" if i["iptal"] else pdf_metni(i["kaynakUrl"])
            if metin:
                cikti = None
                if GEMINI_KEY:
                    try:
                        cikti = gemini(i["kurum"], i["baslik"], metin)
                        time.sleep(4)  # ücretsiz kotayı zorlamamak için
                    except Exception as e:
                        log("  gemini hatası:", e)
                cikti = cikti or kural_ile(metin)
                cikti = temizle(cikti)
                kayit.update({k: v for k, v in cikti.items() if v not in (None, "", [])})
                kayit["islendi"] = True
            log(("✓ " if kayit["islendi"] else "· ") + f"{i['kurum']} — {i['baslik'][:60]}")
        except Exception as e:
            log("✗", i["kurum"], e)
        time.sleep(1.5)  # kaynağa nazik ol
        sonuc.append(kayit)

    sonuc.sort(key=lambda x: (x["yayin"], x["kurum"]), reverse=True)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"guncelleme": dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes"),
                   "kaynak": BASE, "gun": GUN, "ilanlar": sonuc}, f, ensure_ascii=False, indent=1)
    log(f"Yazıldı: {len(sonuc)} ilan ({yeni_sayisi} yeni işlendi)")
    if not sonuc and not eski:
        sys.exit("Hiç ilan okunamadı — sayfa yapısı değişmiş olabilir.")


if __name__ == "__main__":
    main()
