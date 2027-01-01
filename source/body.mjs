// plan figure: node body.mjs <w> <h> <out>
import { chromium } from 'playwright-core'
import { createServer } from 'http'; import { readFileSync } from 'fs'
const [, , w, h, out] = process.argv, port = 4300 + +w % 500
const srv = createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(readFileSync('hosted/index.html')) }).listen(port)
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 800 })
await p.addInitScript(()=>{window.__hq=true});p.on('pageerror', e => console.log('ERR', e.message))
await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(2000)
await p.evaluate(s => { const e = document.querySelector(s); scrollTo({ top: e.getBoundingClientRect().top + scrollY - (innerWidth < 761 ? 300 : 110), behavior: 'instant' }) }, +w < 761 ? '.rack' : '.fees-grid')
await p.waitForTimeout(1200)
for (const v of ['1 month', '3 months', '12 months']) {
  await p.evaluate(v => { const i = document.querySelector(`input[name=plan][value="${v}"]`); i.checked = true; i.dispatchEvent(new Event('input', { bubbles: true })) }, v)
  await p.waitForTimeout(2600); await p.screenshot({ path: `/tmp/s/${out}-${v.split(' ')[0]}.png` })
}
await b.close(); srv.close()
