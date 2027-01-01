// does a weak graphics chip stay usable: node pace.mjs <cpu slowdown>
import { chromium } from 'playwright-core'
import { createServer } from 'http'; import { readFileSync } from 'fs'
const srv = createServer((q, r) => { try { const u = q.url; r.writeHead(200, { 'content-type': u.endsWith('js') ? 'text/javascript' : u === '/' ? 'text/html' : '' }); r.end(readFileSync('web' + (u === '/' ? '/index.html' : u))) } catch { r.end() } }).listen(0)
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
p.on('pageerror', e => console.log('ERR', e.message))
const c = await p.context().newCDPSession(p); if (+process.argv[2] > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: +process.argv[2] })
await p.goto(`http://localhost:${srv.address().port}/`)
const t0 = Date.now(), fps = () => p.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; const d = performance.now() - t; d > 2000 ? r((n / d * 1000).toFixed(1) + ' fps, canvas ' + document.querySelector('#gl').width + ', ' + document.documentElement.className) : requestAnimationFrame(f) }; requestAnimationFrame(f) }))
for (let i = 0; i < 9; i++) { console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', await fps()); if (i === 5) await p.evaluate(() => scrollTo(0, 1500)) }
await p.screenshot({ path: '/tmp/s/pace.png' }); await p.evaluate(() => { const r = document.querySelector('#join').getBoundingClientRect(); scrollTo(0, r.top + scrollY - 86) }); await p.evaluate(() => { const e = document.querySelector('#name'); e.value = 'Osama'; e.dispatchEvent(new Event('input', { bubbles: true })) }); await p.waitForTimeout(2500); await p.screenshot({ path: '/tmp/s/pace2.png' })
await b.close(); srv.close()
