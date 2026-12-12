// Yapay zeka katmanı: iki sağlayıcıyı aynı fonksiyonla kullanırız.
//  - Gemini: Google AI Studio'dan alınan API key ile (bulutta çalışır)
//  - Ollama: Kendi bilgisayarında çalışan yerel model (ücretsiz, internetsiz)
//
// Gemini key iki yerden gelebilir:
//  1) GitHub Actions secret'ı GEMINI_API_KEY → build sırasında VITE_GEMINI_API_KEY olarak gömülür
//     (lokalde: .env.local dosyasına VITE_GEMINI_API_KEY=... yaz)
//  2) Kullanıcının Ayarlar ekranına kendi girdiği key (LocalStorage) — varsa bu öncelikli.

export const BUILTIN_GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY || ''

export const DEFAULT_AI_SETTINGS = {
  provider: 'gemini', // 'gemini' | 'ollama'
  geminiKey: '', // boşsa yerleşik (GitHub secret) key kullanılır
  geminiModel: 'gemini-2.5-flash',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'llama3.2',
}

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta'

/** Kullanılacak Gemini key: kullanıcının girdiği, yoksa yerleşik olan. */
export const geminiKey = (s) => s.geminiKey || BUILTIN_GEMINI_KEY

export function isConfigured(s) {
  if (s.provider === 'gemini') return Boolean(geminiKey(s) && s.geminiModel)
  return Boolean(s.ollamaUrl && s.ollamaModel)
}

export function providerLabel(s) {
  return s.provider === 'gemini' ? `Gemini · ${s.geminiModel}` : `Ollama · ${s.ollamaModel}`
}

/**
 * Yapay zekaya soru sorar ve metin cevabı döner.
 *  - prompt: tek seferlik soru
 *  - messages: sohbet geçmişi [{ role: 'user' | 'assistant', content }] (asistan ekranı için)
 *  - json: true verilirse model JSON üretmeye zorlanır
 */
export async function askAI(settings, { system, prompt, messages, json = false }) {
  if (!isConfigured(settings)) {
    throw new Error('Yapay zeka ayarlı değil. "Yapay Zeka Ayarları" sekmesinden Gemini key ya da Ollama modelini gir.')
  }
  const msgs = messages || [{ role: 'user', content: prompt }]
  return settings.provider === 'gemini'
    ? askGemini(settings, { system, msgs, json })
    : askOllama(settings, { system, msgs, json })
}

async function askGemini(s, { system, msgs, json }) {
  const url = `${GEMINI_BASE}/models/${encodeURIComponent(s.geminiModel)}:generateContent`
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    // Gemini'de asistan rolünün adı "model"dir.
    contents: msgs.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    generationConfig: { temperature: 0.3, ...(json ? { responseMimeType: 'application/json' } : {}) },
  }
  const res = await safeFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey(s) },
    body: JSON.stringify(body),
  }, 'Gemini')
  const data = await res.json()
  if (!res.ok) throw new Error(`Gemini hatası: ${data?.error?.message || res.status}`)
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || ''
  if (!text) throw new Error('Gemini boş cevap döndü (içerik filtresine takılmış olabilir).')
  return text
}

async function askOllama(s, { system, msgs, json }) {
  const base = s.ollamaUrl.replace(/\/+$/, '')
  const res = await safeFetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: s.ollamaModel,
      stream: false,
      ...(json ? { format: 'json' } : {}),
      options: { temperature: 0.3 },
      messages: [{ role: 'system', content: system }, ...msgs],
    }),
  }, 'Ollama')
  const data = await res.json()
  if (!res.ok) throw new Error(`Ollama hatası: ${data?.error || res.status}`)
  return data?.message?.content || ''
}

/** Kullanılabilir modelleri listeler (Ayarlar ekranındaki "Modelleri getir" butonu). */
export async function listModels(s) {
  if (s.provider === 'gemini') {
    if (!geminiKey(s)) throw new Error('Önce Gemini API key gir.')
    const res = await safeFetch(`${GEMINI_BASE}/models?pageSize=200`, {
      headers: { 'x-goog-api-key': geminiKey(s) },
    }, 'Gemini')
    const data = await res.json()
    if (!res.ok) throw new Error(`Gemini hatası: ${data?.error?.message || res.status}`)
    return (data.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
  }
  const base = s.ollamaUrl.replace(/\/+$/, '')
  const res = await safeFetch(`${base}/api/tags`, {}, 'Ollama')
  const data = await res.json()
  return (data.models || []).map((m) => m.name)
}

// fetch ağ hatası verirse (CORS, sunucu kapalı vb.) anlaşılır bir mesaj üretir.
async function safeFetch(url, options, name) {
  try {
    return await fetch(url, options)
  } catch {
    if (name === 'Ollama') {
      throw new Error(
        'Ollama\'ya ulaşılamadı. Ollama açık mı? GitHub Pages üzerinden kullanıyorsan ' +
          'OLLAMA_ORIGINS ayarını yapman gerekir (README\'deki "Ollama kurulumu" bölümüne bak).'
      )
    }
    throw new Error(`${name} sunucusuna bağlanılamadı. İnternet bağlantını kontrol et.`)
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
    throw new Error('Yapay zekanın cevabı JSON olarak okunamadı. Tekrar dene ya da farklı bir model seç.')
  }
}
