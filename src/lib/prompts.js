// Yapay zekaya gönderilen istemler (prompt'lar) burada toplanır.
import { askAI, parseJSON } from './ai'
import { EGITIM_SEVIYELERI, KPSS_TURLERI } from './eligibility'

const SYSTEM = `Sen Türkiye'deki kamu personel alım ilanları konusunda uzman bir asistansın.
Sadece sana verilen metne dayan; metinde olmayan bilgiyi uydurma. Türkçe yaz.`

/** Yapıştırılan ham ilan metnini, uygulamanın anlayacağı alanlara çevirir. */
export async function analyzeListing(settings, ilanMetni) {
  const prompt = `Aşağıdaki kamu ilanı metnini oku ve SADECE şu JSON nesnesini döndür:
{
  "kurum": string,
  "kadro": string,                 // örn. "Zabıt Kâtibi"
  "il": string,                    // bilinmiyorsa ""
  "kontenjan": number | null,
  "egitimDuzeyleri": string[],     // izin verilen değerler: ${EGITIM_SEVIYELERI.map((e) => `"${e.id}"`).join(', ')}
  "bolumler": string[],            // bölüm şartı yoksa []
  "kpssTuru": string,              // izin verilen değerler: ${KPSS_TURLERI.map((k) => `"${k}"`).join(', ')}
  "minPuan": number | null,        // metinde asgari puan yoksa null
  "yasSiniri": number | null,      // üst yaş sınırı yoksa null
  "sonBasvuru": string,            // YYYY-AA-GG, yoksa ""
  "ozet": string                   // 1-2 cümlelik sade özet
}

İLAN METNİ:
"""
${ilanMetni}
"""`
  const text = await askAI(settings, { system: SYSTEM, prompt, json: true })
  return parseJSON(text)
}

/** Profil + ilan + kural sonuçlarına bakıp sade bir değerlendirme yazar. */
export async function explainMatch(settings, profil, ilan, sonuc) {
  const prompt = `Bir adayın bir kamu ilanına uygunluğunu değerlendir.

ADAY PROFİLİ:
${JSON.stringify(profilOzet(profil), null, 2)}

İLAN:
${JSON.stringify(ilanOzet(ilan), null, 2)}

KURAL TABANLI KONTROL SONUÇLARI (uygulama hesapladı, bunları doğru kabul et):
${sonuc.kontroller.map((k) => `- ${k.baslik}: ${k.durum} — ${k.aciklama}`).join('\n')}

Şu başlıklarla, en fazla 150 kelimelik Markdown'sız düz metin yaz:
Genel değerlendirme: (1-2 cümle)
Dikkat edilecekler: (madde madde, en fazla 3)
Önerilen adım: (1 cümle)
Kesin hüküm verme; adayın resmi ilan metnini ve ÖSYM/kurum duyurusunu kontrol etmesini hatırlat.`
  return askAI(settings, { system: SYSTEM, prompt })
}

function profilOzet(p) {
  return {
    egitim: p.egitim,
    bolum: p.bolum,
    kpssTuru: p.kpssTuru,
    kpssPuani: p.kpssPuani,
    yas: p.dogumYili ? new Date().getFullYear() - Number(p.dogumYili) : null,
    tercihIller: p.iller,
  }
}

function ilanOzet(i) {
  const { metin, id, ornek, ...rest } = i
  return rest
}
