// Tüm veriler tarayıcının LocalStorage'ında tutulur. Sunucu yoktur.
import { useEffect, useState } from 'react'

const PREFIX = 'memurol:'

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
