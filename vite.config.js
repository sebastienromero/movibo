import { defineConfig } from 'vite'
import { resolve } from 'path'

export default defineConfig({
  // Modifié pour correspondre à la racine de Cloudflare Pages (movibo.pages.dev)
  base: '/', 
  // Publier uniquement les images, les règles Pages et les tuiles préparées.
  publicDir: 'static',
  server: { proxy: { '/api/bici/': 'http://127.0.0.1:8794' } },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        blog: resolve(__dirname, 'blog.html'),
        transmilenio: resolve(__dirname, 'transmilenio.html'),
        bici: resolve(__dirname, 'bici.html'),
        pistes: resolve(__dirname, 'pistes.html'),
        sitp: resolve(__dirname, 'sitp.html'),
      },
    },
  },
})
