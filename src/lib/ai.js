// Yapay zekâ katmanı: Google Gemini.
// API key, GitHub Actions secret'ı GEMINI_API_KEY'den gelir: build sırasında
// VITE_GEMINI_API_KEY olarak koda gömülür. (Lokalde: .env.local içine VITE_GEMINI_API_KEY=...)
// Kullanıcıdan key istenmez, ayar ekranı yoktur.

const KEY = import.meta.env.VITE_GEMINI_API_KEY || ''
const BASE = 'https://generativelanguage.googleapis.com/v1beta'
const VARSAYILAN_MODEL = 'gemini-3.5-flash-lite'
const MODEL_CACHE = 'memurol:model'

// Uygulamanın geri kalanı bu nesneyi "ai" olarak taşır.
export const AI = { model: VARSAYILAN_MODEL }
export const AI_YOK = 'Yapay zekâ şu an kullanılamıyor. Kural tabanlı uygunluk kontrolü çalışmaya devam ediyor.'

export const isConfigured = () => Boolean(KEY)

// ---- Günlük kullanım sınırı: kullanıcı (tarayıcı) başına günde 10 istek ----
// Not: Statik sitede IP görülemez; bu sınır tarayıcıda tutulur.
export const GUNLUK_LIMIT = 10
const HAK_KEY = 'memurol:ai-hak'
const bugun = () => new Date().toISOString().slice(0, 10)
function hakOku() {
  try {
    const h = JSON.parse(localStorage.getItem(HAK_KEY) || '{}')
    return h.gun === bugun() ? h : { gun: bugun(), kullanilan: 0 }
  } catch {
    return { gun: bugun(), kullanilan: 0 }
  }
}
export const kalanHak = () => Math.max(0, GUNLUK_LIMIT - hakOku().kullanilan)
function hakKullan() {
  const h = hakOku()
  h.kullanilan += 1
  try { localStorage.setItem(HAK_KEY, JSON.stringify(h)) } catch { /* yoksay */ }
  window.dispatchEvent(new Event('memurol-ai'))
}
export const LIMIT_MESAJI = `Bugünkü ${GUNLUK_LIMIT} yapay zekâ hakkını kullandın. Yarın yenilenir; kural tabanlı uygunluk kontrolü çalışmaya devam ediyor.`
export const providerLabel = () => `Gemini · ${aktifModel()}`

function aktifModel() {
  try {
    return localStorage.getItem(MODEL_CACHE) || VARSAYILAN_MODEL
  } catch {
    return VARSAYILAN_MODEL
  }
}

/**
 * Yapay zekâya soru sorar ve metin cevabı döner.
 *  - prompt: tek seferlik soru
 *  - messages: sohbet geçmişi [{ role: 'user' | 'assistant', content }]
 *  - json: true verilirse model JSON üretmeye zorlanır
 */
export async function askAI(_ai, { system, prompt, messages, json = false }) {
  if (!KEY) throw new Error(AI_YOK)
  if (kalanHak() <= 0) throw new Error(LIMIT_MESAJI)
  const msgs = messages || [{ role: 'user', content: prompt }]
  hakKullan()
  try {
    return await cagir(aktifModel(), { system, msgs, json })
  } catch (e) {
    // Model kapatıldıysa / bulunamadıysa: hesaptaki uygun bir flash modeline geç ve bir kez daha dene.
    if (!e.modelHatasi) throw e
    const yeni = await uygunModelBul()
    if (!yeni || yeni === aktifModel()) throw e
    try { localStorage.setItem(MODEL_CACHE, yeni) } catch { /* yoksay */ }
    return cagir(yeni, { system, msgs, json })
  }
}

async function cagir(model, { system, msgs, json }) {
  let res
  try {
    res = await fetch(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: msgs.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { temperature: 0.3, ...(json ? { responseMimeType: 'application/json' } : {}) },
      }),
    })
  } catch {
    throw new Error('Yapay zekâ sunucusuna bağlanılamadı. İnternet bağlantını kontrol et.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = data?.error?.message || String(res.status)
    const err = new Error(`Yapay zekâ hatası: ${msg}`)
    err.modelHatasi = res.status === 404 || /no longer available|not found|not supported|deprecated/i.test(msg)
    throw err
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || ''
  if (!text) throw new Error('Yapay zekâ boş cevap döndü. Tekrar dene.')
  return text
}

// generateContent destekleyen modeller arasından en yeni "flash-lite" (yoksa "flash") modelini seçer.
async function uygunModelBul() {
  try {
    const res = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': KEY } })
    const data = await res.json()
    const adlar = (data.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
      .filter((n) => /^gemini-[\d.]+-flash/.test(n) && !/preview|exp|tts|image|live|audio/.test(n))
    const surum = (n) => parseFloat(n.match(/^gemini-([\d.]+)/)[1])
    adlar.sort((a, b) => surum(b) - surum(a) || (b.includes('lite') - a.includes('lite')))
    return adlar[0] || null
  } catch {
    return null
  }
}

/** Model cevabından JSON'u güvenli şekilde ayıklar (```json bloklarını da temizler). */
export function parseJSON(text) {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1))
    throw new Error('Yapay zekânın cevabı okunamadı. Tekrar dene.')
  }
}
