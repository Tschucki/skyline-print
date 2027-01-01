import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // manifold-3d findet seine WASM-Datei relativ zum eigenen Modul
  optimizeDeps: { exclude: ['manifold-3d'] },
  worker: { format: 'es' },
  server: { port: 5190 },
})
