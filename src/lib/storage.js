// Tüm veriler tarayıcının LocalStorage'ında tutulur. Sunucu yoktur.
import { useEffect, useState } from 'react'

const PREFIX = 'hazirsan-ataniyoruz:'
const ESKI_PREFIX = 'memurol:'

try {
  for (const k of Object.keys(localStorage).filter((x) => x.startsWith(ESKI_PREFIX))) {
    const yeni = PREFIX + k.slice(ESKI_PREFIX.length)
    if (localStorage.getItem(yeni) === null) localStorage.setItem(yeni, localStorage.getItem(k))
    localStorage.removeItem(k)
  }
} catch {
  // LocalStorage kapalıysa taşınacak veri de yoktur.
}

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Gizli sekme vb. durumlarda kayıt yapılamayabilir; uygulama yine çalışır.
  }
}

// useState gibi çalışır ama değeri LocalStorage'a da yazar.
export function useStoredState(key, fallback) {
  const [value, setValue] = useState(() => load(key, fallback))
  useEffect(() => {
    save(key, value)
  }, [key, value])
  return [value, setValue]
}
