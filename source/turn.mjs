// rotate with the 3D running: node turn.mjs
import { chromium } from 'playwright-core'
import { createServer } from 'http'; import { readFileSync } from 'fs'
const srv = createServer((q, r) => { try { const u = q.url; r.writeHead(200, { 'content-type': u.endsWith('js') ? 'text/javascript' : u === '/' ? 'text/html' : '' }); r.end(readFileSync('web' + (u === '/' ? '/index.html' : u))) } catch { r.end() } }).listen(0)
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
for (const [w, h] of [[360, 640], [1366, 657]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => console.log('ERR', e.message))
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForTimeout(4000)
  for (const s of ['.stage', '.rack', '#name']) for (const [a, c] of [[h, w], [w, h]]) {
    await p.setViewportSize({ width: a, height: c }); await p.waitForTimeout(500); await p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo({ top: s === '.stage' ? 0 : r.top + scrollY - innerHeight * .7, behavior: 'instant' }) }, s); await p.waitForTimeout(1500)
    console.log(s, `${a}x${c}`, await p.evaluate(() => { const c = document.querySelector('#gl'), r = c.getBoundingClientRect(), q = c.parentElement.getBoundingClientRect(); return [c.parentElement.id, [r.width, r.height, q.width, q.height].map(Math.round).join('/'), 'buffer ratio ' + (c.width / c.height / (r.width / r.height)).toFixed(2)].join(' ') }))
    await p.screenshot({ path: `/tmp/s/turn-${w}-${s.replace(/\W/g, '')}-${a}.png` })
  }
  await p.close()
}
await b.close(); srv.close()
