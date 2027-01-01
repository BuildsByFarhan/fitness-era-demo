import Lenis from 'lenis'
import { PLATES } from './plates.js'
import binUrl from './athlete.bin?url'
import { sound } from './sound.js'

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const root = document.documentElement; root.classList.add('js')
const still = matchMedia('(prefers-reduced-motion:reduce)').matches
const fine = matchMedia('(pointer:fine)').matches

// ── timings. Main hours are the gym's own from Google Maps; ladies slots are samples.
const OPEN = 390, CLOSE = 1380, LADIES = [[600, 780], [960, 1140]]
const label = m => { const h = Math.floor(m / 60), n = m % 60; return `${h % 12 || 12}:${String(n).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}` }
const pct = m => (m - OPEN) / (CLOSE - OPEN)
const fillLane = (el, slots) => slots.forEach(([a, b]) => { const i = document.createElement('i'); i.style.transform = `translateX(${pct(a) * 100}%) scaleX(${pct(b) - pct(a)})`; el.append(i) })
fillLane($('#lane-main'), [[OPEN, CLOSE]]); fillLane($('#lane-ladies'), LADIES)
{
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]))
  const m = +p.hour * 60 + +p.minute, sun = p.weekday === 'Sun'
  const next = p.weekday === 'Sat' || sun ? 'Monday' : 'tomorrow'
  $('#now').textContent = sun ? 'Closed today. Opens Monday at 6:30 am.' : m < OPEN ? 'Opens today at 6:30 am. Closed on Sunday.' : m < CLOSE ? 'Open right now, until 11 pm. Closed on Sunday.' : `Closed for the night. Opens ${next} at 6:30 am.`
}

const time = $('#time'), form = $('#form'), when = $('#when'), plan2 = $('#plan2'), val = n => document.querySelector(`input[name=${n}]:checked`)?.value || ''
for (let m = OPEN; m <= +time.max; m += 30) when.add(new Option(label(m), m))
const inLadies = m => LADIES.some(([a, b]) => m >= a && m < b)
const nearest = m => { let best = 0; for (let t = OPEN; t <= +time.max; t += 30) if (inLadies(t) && (!best || Math.abs(t - m) < Math.abs(best - m))) best = t; return best }
// the slider and plates up the page, and the two lists in the form, are the same two answers
function link(e) {
  const t = e.target
  if (t === time) when.value = time.value
  if (t === when && when.value) time.value = when.value
  if (t.name === 'plan') plan2.value = t.value
  if (t === plan2 && plan2.value) document.querySelector(`input[name=plan][value="${plan2.value}"]`).checked = true
  sync()
}
function sync() {
  const m = +time.value, lad = inLadies(m)
  $('#clock').textContent = label(m); time.setAttribute('aria-valuetext', label(m))
  $('.lanes').style.setProperty('--x', pct(m)); $('#clock').style.setProperty('--x', pct(m))
  $('#v-main').textContent = 'Main floor: open'
  $('#v-ladies').textContent = `Ladies section: ${lad ? 'open' : 'closed'}`
  const plan = val('plan'); $('#take').textContent = `Continue with ${plan}`
  const name = $('#name').value.trim(), area = val('area'), goal = val('goal'), at = +when.value
  const shut = area === 'ladies section' && at && !inLadies(at), w = $('#warn'); w.hidden = !shut
  if (shut) { w.children[0].textContent = `The ladies section is closed at ${label(at)} (sample timings).`; w.children[1].textContent = `Use ${label(nearest(at))}` }
  const text = `Assalam o alaikum! ${name ? `I'm ${name}. ` : ''}I'd like a free trial at Fitness Era, ${area}${at ? `, around ${label(at)}` : ''}.${goal ? ` My goal is to ${goal}.` : ''}${plan2.value ? ` I'm looking at the ${plan2.value.replace(/ months?/, '-month')} plan.` : ''}`
  $('#msg').textContent = text
  const a = $('#send'); a.href = a.href.split('?')[0] + '?text=' + encodeURIComponent(text)
}
document.addEventListener('input', link)
$('#warn button').addEventListener('click', () => { when.value = nearest(+when.value); time.value = when.value; sync() })
$('#take').addEventListener('click', () => { plan2.value = val('plan'); sync() })
const menu = $('.menu'); document.addEventListener('click', e => { if (!e.target.closest('.menu summary')) menu.open = false })
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.firstElementChild.focus() } })
 form.addEventListener('submit', e => e.preventDefault())
sync()

// keep what was typed if the preview page refreshes to a new version
const hot = window.claude?.hot
hot?.snapshot?.(() => ({ name: $('#name').value, time: time.value, when: when.value, plan2: plan2.value, picks: ['plan', 'area', 'goal'].map(n => [n, val(n)]) }))
hot?.ready?.(d => { if (!d?.picks) return; $('#name').value = d.name; time.value = d.time; when.value = d.when; plan2.value = d.plan2; d.picks.forEach(([n, v]) => { const e = $$(`input[name=${n}]`).find(x => x.value === v); if (e) e.checked = true }); sync() })

// ── the 3D room
const view = $('#view'), view2 = $('#view2'), view3 = $('#view3'), logoImg = $('.brand img'), story = $('.story'), panels = $$('.panel'), cv = $('#gl')
let room = null, ready3d = false
function boot(createScene, bin) {
try {
  room = createScene(cv, { still, logoImg, bin, onTooSlow: () => { room.run(false); root.classList.add('no-gl') }, onStrike: i => sound.strike(i), onLand: i => { if (home === view) sound.clank(PLATES[i].n); const p = panels[i + 1]; if (!p || still) return; p.classList.remove('hit'); void p.offsetWidth; p.classList.add('hit') } })
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); room?.run(false); root.classList.add('no-gl') })
} catch { root.classList.add('no-gl') }

}
const signName = () => ([...($('#name').value.trim().split(/\s+/)[0] || 'YOU').toUpperCase()].slice(0, 12).join(''))
let home = view, active = -1
function place(to) {
  if (!room || home === to) return
  home = to; to.append(cv); room.mode = to === view ? 'story' : to === view2 ? 'wall' : 'body'; room.setSign(to === view2 ? signName() : 'YOU'); room.resize(); pads()
}
const pads = () => { if (room) room.pad = home === view && innerWidth / innerHeight > 1 ? .42 : 0 }

const hours = $('#hours'), tapes = $$('.tape')
// a longer plan, a stronger you
const setStrength = () => { if (room) room.strength = { '1 month': .25, '3 months': .85, '12 months': 1.7 }[val('plan')]; $('#after').textContent = `After ${val('plan')}` }
document.addEventListener('input', setStrength)
const snd = $('#sound'); snd.addEventListener('click', () => { const on = sound.toggle(); snd.setAttribute('aria-pressed', on); snd.textContent = on ? 'Sound on' : 'Sound off' })
// headings land like plates
const rises = $$('.hours h2, .fees h2, .who h2, .shop h2, form h2, .who dl div')
if (!still && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { threshold: .2 })
  rises.forEach(e => { e.classList.add('rise'); io.observe(e) }); io.observe($('.lanes'))
} else $('.lanes').classList.add('in')
const discs = $$('.rack label'), wall = $('.wall'), rack = $('.rack')
function update() {
  const vh = innerHeight, r = story.getBoundingClientRect()
  const s = clamp(-r.top / (r.height - 2 * vh)) * (PLATES.length + 2)
  const step = Math.min(panels.length - 1, s < .85 ? 0 : Math.floor(Math.max(1, s + .12)))
  if (step !== active) { active = step; panels.forEach((p, i) => { p.classList.toggle('on', i === step); p.inert = i !== step }); $('.hint').classList.toggle('off', step > 0) }
  if (room) {
    const seen = e => { const b = e.getBoundingClientRect(); return Math.max(0, Math.min(vh, b.bottom) - Math.max(0, b.top)) }
    const amt = [[view, Math.max(0, Math.min(seen(view), hours.getBoundingClientRect().top))], [view3, seen(view3)], [view2, seen(view2)]].sort((a, b) => b[1] - a[1])[0]
    room.progress = s
    if (amt[1] > 0) place(amt[0])
    room.run(ready3d && !document.hidden && !root.classList.contains('no-gl') && amt[1] > 0)
  }
  const q = rack.getBoundingClientRect(), k = still ? 1 : clamp((vh - q.top) / (innerWidth < 761 ? vh * .36 : Math.min(vh * .5, 420)))
  discs.forEach((d, i) => { const e = clamp(k * 1.5 - (2 - i) * .22); d.style.setProperty('--in', 1 - Math.pow(1 - e, 3)) })
  if (!still) tapes.forEach((t, i) => t.style.setProperty('--roll', Math.round(scrollY * (i % 2 ? -.35 : .35)) % 6180))
  const w = wall.getBoundingClientRect(); if (!still) wall.style.setProperty('--py', clamp((vh - w.top) / (vh + w.height)))
}

let lenis = null
if (fine && !still) { lenis = new Lenis({ lerp: .12, anchors: true }); const tick = t => { lenis.raf(t); requestAnimationFrame(tick) }; requestAnimationFrame(tick) }
addEventListener('scroll', update, { passive: true }); document.addEventListener('visibilitychange', update)
new ResizeObserver(() => { pads(); room?.resize(); update() }).observe(view); new ResizeObserver(() => { room?.resize(); update() }).observe(view2); new ResizeObserver(() => { room?.resize(); update() }).observe(view3)
if (fine && !still) addEventListener('pointermove', e => room?.look(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), { passive: true })

let nameT
$('#name').addEventListener('input', () => { clearTimeout(nameT); nameT = setTimeout(() => { $$('.sign span').forEach(e => e.textContent = signName()); if (room && home === view2) room.setSign(signName()) }, 90) })

setStrength(); update()
// page first: the 3D code and the lifter download once the page has painted, behind a still of the same view
const get = async n => { try { const r = await fetch(binUrl, { priority: 'low' }); if (!r.ok) throw r.status; return r } catch (e) { if (n < 2) throw e; await new Promise(r => setTimeout(r, 1200)); return get(n - 1) } }      // patchy mobile data gets three tries
const loadBin = async () => binUrl.startsWith('data:') ? Uint8Array.from(atob(binUrl.split(',')[1]), c => c.charCodeAt(0)).buffer : (await get(3)).arrayBuffer()
const painted = () => new Promise(r => { const t = setTimeout(r, 400); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); setTimeout(r) })) })
async function start3d() {
  await painted()
  const bin = loadBin(); bin.catch(() => {})
  const [{ createScene }] = await Promise.all([import('./scene.js'), document.fonts.load('900 100px Anybody', 'YOU').catch(() => {}), logoImg.decode().catch(() => {})])
  await painted(); boot(createScene, bin); if (!room) return
  window.__fe = { room }; await room.ready
  setStrength(); room.setSign('YOU'); pads(); room.resize(); await room.warm()
  ready3d = true; update()
  await painted(); await painted(); root.classList.add('gl-on'); performance.mark('3d')
}
start3d().catch(e => { console.warn('3d', e); root.classList.add('no-gl') })
