import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages adresi: https://<kullanici>.github.io/memurol/
// Bu yüzden "base" repo adıyla aynı olmalı. Repo adını değiştirirsen burayı da değiştir.
export default defineConfig({
  base: '/memurol/',
  plugins: [react(), tailwindcss()],
})
