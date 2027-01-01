// pictures with any browser: node look.mjs <chrome> <out> <w> <h> <mode: gl|wait|nogl|fail> points... ("3" story step, "#id" section)
import { chromium } from 'playwright-core'
import { createServer } from 'http'; import { readFileSync } from 'fs'; import { extname } from 'path'
const [, , exe, out, w, h, mode, ...pts] = process.argv
const mt = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' }
const srv = createServer((q, r) => { try { const u = q.url.split('?')[0], b = readFileSync((process.env.ROOT || 'web') + (u === '/' ? '/index.html' : u)); r.writeHead(200, { 'content-type': mt[extname(u) || '.html'] || '' }); r.end(b) } catch { r.writeHead(404); r.end() } }).listen(0)
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=' + (/old/.test(exe) ? 'swiftshader' : 'angle'), '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 1000, isMobile: +w < 1000 })
p.on('pageerror', e => console.log('ERR', e.message.slice(0, 300))); p.on('console', m => /error|warning/.test(m.type()) && !/GPU stall|404/.test(m.text()) && console.log(m.type(), m.text().slice(0, 300)))
if (!process.env.PACE) await p.addInitScript(() => { window.__hq = true })
if (mode === 'wait') await p.route('**/scene-*.js', () => { }); if (mode === 'fail') await p.route('**/*.bin', r => r.abort())
if (mode === 'nogl') await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a) } })
await p.goto(`http://localhost:${srv.address().port}/`, { waitUntil: mode === 'wait' ? 'commit' : 'load' }); await p.waitForTimeout(mode === 'gl' ? 6000 : 2500)
console.log(out, b.version(), await p.evaluate(() => { scrollTo(100, 0); const x = scrollX; scrollTo(0, 0); return document.documentElement.className + ' | sideways scroll ' + x }))
for (const t of pts) {
  await p.evaluate(t => { const e = document.querySelector(/^\d/.test(t) ? '.story' : t); scrollTo(0, /^\d/.test(t) ? +t / 7 * (e.offsetHeight - 2 * innerHeight) : e.getBoundingClientRect().top + scrollY - 86) }, t)
  await p.waitForTimeout(mode === 'gl' ? 2500 : 900); await p.screenshot({ path: `/tmp/s/${out}-${t.replace(/\W/g, '_')}.png` })
}
await b.close(); srv.close()
