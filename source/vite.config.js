import { defineConfig } from 'vite'
// WEB=1 builds separate files for hosting (page first, 3D after); otherwise one bundle that single.py packs into an offline file
const web = !!process.env.WEB
export default defineConfig({ base: './', build: { outDir: web ? 'dist-web' : 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 900, modulePreload: false, rollupOptions: { output: { inlineDynamicImports: !web } } } })
