// every control, as a visitor would use it: node touch.mjs <chrome> <w> <h> <mode gl|wait|nogl> [url]
import { chromium } from 'playwright-core'
import { createServer } from 'http'; import { readFileSync } from 'fs'; import { extname } from 'path'
const [, , exe, w, h, mode, live] = process.argv, tag = `${w}x${h} ${mode}`, mob = +w < 1000
const mt = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' }
const srv = createServer((q, r) => { try { const u = q.url.split('?')[0], b = readFileSync('web' + (u === '/' ? '/index.html' : u)); r.writeHead(200, { 'content-type': mt[extname(u) || '.html'] || '' }); r.end(b) } catch { r.writeHead(404); r.end() } }).listen(0)
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=' + (/old/.test(exe) ? 'swiftshader' : 'angle'), '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: mob, isMobile: mob }); p.setDefaultTimeout(9000)
let bad = 0, n = 0; const ok = (c, m, x = '') => { n++; if (!c) { bad++; console.log(`  FAIL ${tag}: ${m} ${x}`) } }
p.on('pageerror', e => ok(false, 'script error', e.message))
await p.addInitScript(() => { window.__hq = true })
if (mode === 'wait') await p.route('**/scene-*.js', () => { })
if (mode === 'nogl') await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a) } })
await p.goto(live || `http://localhost:${srv.address().port}/`, { waitUntil: 'commit' }); await p.waitForFunction(() => document.querySelector('#msg')?.textContent)
if (mode === 'gl') await p.waitForFunction(() => document.documentElement.classList.contains('gl-on'), null, { timeout: 40000 }); else await p.waitForTimeout(800)
const ev = (f, a) => p.evaluate(f, a), wait = t => p.waitForTimeout(t)
const at = async s => { const [q, i] = s.split(' >> nth='); return ev(([q, i]) => { const e = document.querySelectorAll(q)[i]; let r = e.getBoundingClientRect(); if (!e.closest('.nav') && (r.top < (innerHeight > innerWidth && e.closest('.fees,.join') ? innerHeight * .31 + 120 : 90) || r.bottom > innerHeight)) { scrollTo({ top: r.top + scrollY - innerHeight * .6, behavior: 'instant' }); r = e.getBoundingClientRect() } return [r.left + r.width / 2, r.top + r.height / 2] }, [q, +(i || 0)]) }
const press = async s => { await at(s); await wait(160); const [x, y] = await at(s); mob ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y); await wait(60) }
const shown = s => ev(s => document.querySelector(s).getClientRects().length > 0, s)
const type = async (s, v) => { await ev(s => { const e = document.querySelector(s); e.focus(); e.select() }, s); await p.keyboard.press('Backspace'); if (v) await p.keyboard.insertText(v) }
const pick = (s, v) => ev(([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })) }, [s, v])
const top = s => ev(s => Math.round(document.querySelector(s).getBoundingClientRect().top - document.querySelector('.nav').getBoundingClientRect().bottom), s)
const to = async (s, at = .6) => { await ev(([s, at]) => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo({ top: r.top + scrollY - innerHeight * at, behavior: 'instant' }) }, [s, at]); await wait(250) }
const settled = async () => { let a = -1; for (let i = 0; i < 25; i++) { const y = await ev(() => scrollY); if (y === a) return; a = y; await wait(200) } }
// links land where they should
const nav = (await shown('.menu')) ? async h => { await press('.menu summary'); ok(await ev(() => document.querySelector('.menu').open), 'menu opens'); await press(`.menu a[href="${h}"]`) } : h => press(`.nav nav a[href="${h}"]`)
for (const s of ['#hours', '#fees', '#coaches']) { await nav(s); await settled(); const t = await top(s); ok(Math.abs(t) < 12, `menu link ${s} lands`, t) }
ok(!(await ev(() => document.querySelector('.menu').open)), 'menu closes after choosing')
await press('.nav > .btn'); await settled(); ok(Math.abs(await top('#join')) < 12, 'Free trial lands', await top('#join'))
await press('.brand'); await settled(); ok(await ev(() => scrollY) < 5, 'logo returns to top')
await press('.hero .link'); await settled(); ok(Math.abs(await top('#fees')) < 12, 'See the fees lands', await top('#fees'))
await p.goBack(); await settled()
await ev(() => scrollTo({ top: 0, behavior: 'instant' })); await wait(300); await press('.hero .btn'); await settled(); ok(Math.abs(await top('#join')) < 12, 'Book a free trial lands')
if (await shown('.menu')) { await press('.menu summary'); await p.keyboard.press('Escape'); ok(!(await ev(() => document.querySelector('.menu').open)), 'Escape closes menu'); await press('.menu summary'); await p.mouse.click(20, +h - 20); ok(!(await ev(() => document.querySelector('.menu').open)), 'tap outside closes menu') }
await wait(1500); await settled()
// story steps, down and up
for (const dir of [1, -1]) for (let i = 0; i <= 6; i++) { const k = dir > 0 ? i : 6 - i; await ev(k => { const e = document.querySelector('.story'); scrollTo({ top: k / 7 * (e.offsetHeight - 2 * innerHeight) + 2, behavior: 'instant' }) }, k + .1); await wait(260); const on = await ev(() => [...document.querySelectorAll('.panel')].findIndex(x => x.classList.contains('on'))); ok(on === (k === 0 ? 0 : k), `story step ${k}`, on) }
// slider by drag and by keys
await to('#time', .6); const bx = await ev(() => { const r = document.querySelector('#time').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height } })
await p.mouse.move(bx.x + bx.width * .8, bx.y + bx.height / 2)
for (const f of [.1, .4, .97]) { await p.mouse.click(bx.x + 28 + (bx.width - 56) * f, bx.y + bx.height / 2); const v = await ev(() => [+document.querySelector('#time').value, document.querySelector('#clock').textContent, document.querySelector('#when').value, document.querySelector('#v-ladies').textContent]); ok(Math.abs((v[0] - 390) / 960 - f) < .04 && v[2] == v[0], `slider at ${f}`, v.join()); const c = await ev(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('#clock')); return r.getBoundingClientRect().right }); ok(c <= +w, 'clock fits', c) }
await ev(() => document.querySelector('#time').focus()); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Home'); ok(await ev(() => document.querySelector('#time').value) === '390', 'slider keys')
// plates
for (const v of ['1 month', '12 months', '3 months']) { const i = ['1 month', '3 months', '12 months'].indexOf(v); await ev(i => document.querySelectorAll(".rack label")[i].scrollIntoView({ block: "center", behavior: "instant" }), i); await wait(900); { const [x, y] = await ev(i => { const r = document.querySelectorAll('.rack label')[i].querySelector('.disc').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, i); ok(y > 0 && y < +h, 'plate can be brought on screen', y); mob ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y); await wait(60) }; const t = await ev(() => [document.querySelector('#take').textContent, document.querySelector('#after').textContent, document.querySelector('#plan2').value]); if (t[2] !== v) console.log(await ev(i => { const r = document.querySelectorAll('.rack label')[i].getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return JSON.stringify([r.left, r.top, r.width, r.height, e?.className || e?.tagName, innerHeight]) }, i)); ok(t[0] === 'Continue with ' + v && t[1] === 'After ' + v && t[2] === v, 'plate ' + v, t.join()) }
await to('#take'); await press('#take'); await settled(); ok(Math.abs(await top('#join')) < 12, 'Continue lands')
// form
for (const name of ['Osama', 'Muhammad Abdullah', 'عثمان', 'Al', '<b>x', '']) { await type('#name', name); await wait(220); const m = await ev(() => document.querySelector('#msg').textContent); ok(name ? m.includes(`I'm ${name}.`) : !m.includes("I'm ."), 'name ' + name, m.slice(0, 50)); ok(await ev(() => document.documentElement.scrollWidth <= innerWidth), 'name fits ' + name) }
await type('#name', 'Osama')
const seen = await ev(() => { const r = document.querySelector('#name').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e?.id }); ok(seen === 'name', 'name field not covered', seen)
for (let i = 0; i < 6; i++) { await press('.chips label >> nth=' + i); const c = await ev(i => { const e = document.querySelectorAll('.chips input')[i]; return [e.checked, document.querySelector('#msg').textContent.includes(e.value)] }, i); ok(c[0], 'choice ' + i); ok(c[1], 'choice in message ' + i) }
await pick('#when', '1290'); ok(!(await ev(() => document.querySelector('#warn').hidden)), 'ladies closed warning'); await to('#warn button'); await press('#warn button'); ok(await ev(() => document.querySelector('#warn').hidden && document.querySelector('#when').value !== '1290'), 'warning fix')
await pick('#plan2', '1 month'); ok(await ev(() => document.querySelector('input[name=plan][value="1 month"]').checked), 'plan list moves the plate')
const href = decodeURIComponent(await ev(() => document.querySelector('#send').href)); ok(href.startsWith('https://wa.me/?text=') && href.includes('Osama') && href.includes('1-month'), 'WhatsApp text', href)
// nothing covers a control
const cov = await ev(async () => { const out = []; scrollTo({ top: 0, behavior: 'instant' }); await new Promise(r => setTimeout(r, 500)); for (const e of document.querySelectorAll('main a,main button,main select,main input[type=text],main input[type=range],.chips span,.disc,footer a')) { if (e.closest('.panel:not(.on)') || !e.getClientRects().length || e.closest('.view')) continue; if (!e.closest('.story')) scrollTo({ top: e.getBoundingClientRect().top + scrollY - innerHeight * .65, behavior: 'instant' }); else scrollTo({ top: 0, behavior: 'instant' }); await new Promise(r => setTimeout(r, e.matches('.disc') ? 1500 : 60)); const r = e.getBoundingClientRect(); if (getComputedStyle(e).visibility === 'hidden') continue; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (t !== e && !e.contains(t) && !t?.contains(e) && !(e.matches('.disc,.chips span') && t?.closest('label') === e.closest('label'))) out.push((e.id || e.textContent.trim().slice(0, 20)) + ' covered by ' + (t?.className || t?.tagName)) } return out }); ok(!cov.length, 'covered controls', cov.join(' | '))
// photos swipe, sound
await to('.shelf', .3); const sl = await ev(() => { const e = document.querySelector('.shelf'); e.scrollTo({ left: 9999, behavior: 'instant' }); return [e.scrollLeft, e.scrollWidth - e.clientWidth] }); ok(Math.abs(sl[0] - sl[1]) < 2, 'photo strip scrolls', sl.join())
ok(await ev(() => [...document.images].filter(i => i.complete && i.getClientRects().length && !i.naturalWidth).length === 0), 'images load')
await ev(() => scrollTo({ top: 0, behavior: 'instant' })); await wait(300); if (mode !== 'nogl') for (const x of ['Sound on', 'Sound off']) { await press('#sound'); ok((await ev(() => document.querySelector('#sound').textContent)) === x, x) }
// turn the phone round halfway down, and back
for (const [s, home] of [['.rack', 'view3'], ['#name', 'view2']]) { await to(s, .7); await wait(500); await p.setViewportSize({ width: +h, height: +w }); await wait(900); ok(await ev(() => document.documentElement.scrollWidth <= innerWidth), 'turned: no sideways overflow'); if (mode === 'gl') { await to(s, .7); await wait(900); const c = await ev(() => { const c = document.querySelector('#gl'), r = c.getBoundingClientRect(), q = c.parentElement.getBoundingClientRect(); return [c.parentElement.id, Math.abs(r.width - c.parentElement.clientWidth) < 2 && Math.abs(r.height - c.parentElement.clientHeight) < 2] }); ok(c[1], 'turned: 3D fills its frame', c.join()) } await p.setViewportSize({ width: +w, height: +h }); await wait(500) }
// reload halfway
await to('#fees', .2); await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => document.querySelector('#msg')?.textContent); await wait(mode === 'gl' ? 7000 : 800); ok(await ev(() => document.documentElement.scrollWidth <= innerWidth), 'reload halfway')
console.log(`${tag} ${b.version().split('.')[0]}: ${n - bad} of ${n} passed`)
await b.close(); srv.close()
