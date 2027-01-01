import { defineConfig } from 'vite'
export default defineConfig({ base: './', build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 900, modulePreload: false, rollupOptions: { output: { inlineDynamicImports: true } } } })
