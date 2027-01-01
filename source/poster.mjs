// stills of the first 3D view, shown while the real one loads: node poster.mjs (serves dist-web)
import { chromium } from 'playwright-core'
import { createServer } from 'http'; import { readFileSync } from 'fs'; import { extname } from 'path'
const mt = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' }
const srv = createServer((q, r) => { try { const p = 'dist-web' + (q.url === '/' ? '/index.html' : q.url); const b = readFileSync(p); r.writeHead(200, { 'content-type': mt[extname(p)] || '' }); r.end(b) } catch { r.writeHead(404); r.end() } }).listen(4180)
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
for (const [n, w, h, d] of [['tall', 390, 760, 2], ['wide', 1440, 810, 1]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: d, hasTouch: w < 800, isMobile: w < 800 })
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => /error|3d/.test(m.type() + m.text()) && console.log(m.text().slice(0, 200)))
  await p.addInitScript(() => { window.__hq = true }); await p.goto('http://localhost:4180/'); await p.waitForFunction(() => document.documentElement.classList.contains('gl-on'), null, { timeout: 40000 }); await p.waitForTimeout(1500)
  // the other two places the 3D appears
  for (const [sec, view, m] of [['.fees-grid', '#view3', 'body'], ['#join', '#view2', 'sign']]) {
    await p.evaluate(([s, v]) => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo({ top: r.top + scrollY - 90, behavior: 'instant' }) }, [sec, view]); await p.waitForTimeout(3500)
    const t = await p.addStyleTag({ content: 'body *{visibility:hidden!important}#gl{visibility:visible!important}' })
    const clip = await p.evaluate(v => { const r = document.querySelector(v).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, innerHeight - r.y) } }, view)
    await p.screenshot({ path: `/tmp/s/${m}-${n === 'tall' ? 'phone' : 'wide'}.png`, clip }); await t.evaluate(e => e.remove())
  }
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(2500)
  await p.addStyleTag({ content: 'body *{visibility:hidden!important}#gl{visibility:visible!important}.stage::after,.stage::before,.view::after,.view::before{display:none!important}' })
  await p.waitForTimeout(500); const clip = await p.evaluate(() => { const r = document.querySelector('#view').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height } }); console.log(n, JSON.stringify(clip)); await p.screenshot({ path: `/tmp/s/first-${n}.png`, clip }); await p.close()
}
await b.close(); srv.close()
