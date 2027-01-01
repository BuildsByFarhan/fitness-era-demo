// clock, lane labels and stacked sign on a phone: node late.mjs
import { chromium } from 'playwright-core'
import { createServer } from 'http'; import { readFileSync } from 'fs'
const srv = createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(readFileSync('hosted/index.html')) }).listen(4171)
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
for (const w of [320, 360]) {
  const p = await b.newPage({ viewport: { width: w, height: 620 }, hasTouch: true, isMobile: true })
  p.on('pageerror', e => console.log('ERR', e.message))
  await p.goto('http://localhost:4171/'); await p.waitForTimeout(1500)
  await p.evaluate(() => scrollTo({ top: document.querySelector('.day').getBoundingClientRect().top + scrollY - 110, behavior: 'instant' })); await p.waitForTimeout(1500)
  for (const t of [390, 630, 1350]) {
    await p.evaluate(t => { const i = document.querySelector('#time'); i.value = t; i.dispatchEvent(new Event('input', { bubbles: true })) }, t); await p.waitForTimeout(500)
    const c = await p.evaluate(() => { const e = document.querySelector('#clock'), r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); return [e.textContent, Math.round(q.right), Math.round(e.getBoundingClientRect().height)] })
    console.log(w, c.join(' | ')); await p.screenshot({ path: `/tmp/s/t${w}-${t}.png` })
  }
  await p.evaluate(() => scrollTo({ top: document.querySelector('#join').getBoundingClientRect().top + scrollY - 80, behavior: 'instant' })); await p.fill('#name', 'Ayesha'); await p.waitForTimeout(2500); await p.screenshot({ path: `/tmp/s/t${w}-n.png` })
  await p.close()
}
await b.close(); srv.close()
