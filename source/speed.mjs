// loading times on a throttled phone-like connection: node speed.mjs <port> <folder> [name]
import { chromium } from 'playwright-core'
import { createServer } from 'http'; import { readFileSync } from 'fs'; import { extname } from 'path'; import { gzipSync } from 'zlib'
const [, , port, dir, name] = process.argv
const mt = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' }
const srv = createServer((q, r) => { try { const e = extname(q.url) || '.html', b = readFileSync(dir + (q.url === '/' ? '/index.html' : q.url)), z = /html|js/.test(e); r.writeHead(200, { 'content-type': mt[e] || '', ...(z ? { 'content-encoding': 'gzip' } : {}) }); r.end(z ? gzipSync(b) : b) } catch { r.writeHead(404); r.end() } }).listen(+port)
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: 360, height: 620 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
p.on('pageerror', e => console.log('ERR', e.message))
const c = await p.context().newCDPSession(p); await c.send('Network.enable')
await c.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 75e4 / 8 })
await p.addInitScript(() => { window.__l = 0; new PerformanceObserver(l => l.getEntries().forEach(e => window.__l = e.startTime)).observe({ type: 'largest-contentful-paint', buffered: true }) })
await p.goto(`http://localhost:${port}/`, { waitUntil: 'commit' })
if (name) { await p.waitForTimeout(1800); await p.screenshot({ path: `/tmp/s/${name}-early.png` }) }
await p.waitForFunction(() => window.__fe?.room && (!document.querySelector('.poster') || document.documentElement.classList.contains('gl-on')), null, { timeout: 50000 })
console.log(dir, JSON.stringify(await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { firstPaint: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime), largest: Math.round(window.__l), load: Math.round(n.loadEventEnd), live3d: Math.round(performance.now()), kb: Math.round(performance.getEntriesByType('resource').concat(n).reduce((a, r) => a + r.transferSize, 0) / 1024) } })))
if (name) { await p.waitForTimeout(1500); await p.screenshot({ path: `/tmp/s/${name}-live.png` }) }
await b.close(); srv.close()
