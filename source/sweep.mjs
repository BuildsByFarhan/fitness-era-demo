// layout scan over many screen sizes, 3D held back: node sweep.mjs <folder> [chromePath] [textScale]
import { chromium } from 'playwright-core'
import { createServer } from 'http'; import { readFileSync } from 'fs'; import { extname } from 'path'
const [, , dir = 'web', exe = '/usr/bin/google-chrome', scale = '100', nogl] = process.argv
const mt = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2', '.css': 'text/css' }
const srv = createServer((q, r) => { try { const u = q.url.split('?')[0], b = readFileSync(dir + (u === '/' ? '/index.html' : u)); r.writeHead(200, { 'content-type': mt[extname(u) || '.html'] || '' }); r.end(b) } catch { r.writeHead(404); r.end() } }).listen(0)
const url = `http://localhost:${srv.address().port}/`
const P = [], add = (k, l) => l.trim().split(/\s+/).forEach(s => { const [w, h] = s.split('x').map(Number); P.push([k, w, h]) })
add('phone', `240x320 280x653 280x560 320x427 320x480 320x508 320x568 320x454 320x640 344x882 344x740 360x480 360x512 360x560 360x592 360x604 360x616 360x640 360x660 360x676 360x692 360x740 360x760 360x780 360x800 360x820 375x548 375x667 375x812 384x640 384x725 384x854 390x664 390x844 393x660 393x727 393x786 393x851 393x873 400x770 411x731 411x797 411x823 411x914 412x732 412x784 412x846 412x915 414x736 414x896 424x800 428x746 428x926 430x740 430x932 432x780 432x960 450x1000 480x720 480x854 480x1060`)
add('sideways', `480x240 533x260 568x232 568x320 592x280 640x280 640x360 667x331 693x310 720x280 720x360 740x300 760x320 780x320 800x300 812x325 844x340 851x343 873x343 896x364 915x332 915x412 932x380 960x432`)
add('tablet', `540x720 600x888 600x960 601x962 673x841 712x1138 717x512 744x1133 753x1037 760x760 761x900 768x768 768x954 768x1024 800x1152 800x1280 810x1010 820x1180 834x1112 853x1280 884x1104 912x1368 960x600 1024x698 1024x768 1024x1290 1024x1366 1080x810 1112x834 1138x712 1180x820 1280x752 1280x800 1366x1024`)
add('laptop', `800x600 911x420 960x470 1024x500 1024x600 1097x500 1093x527 1152x720 1200x600 1242x580 1280x551 1280x585 1280x607 1280x633 1280x720 1280x900 1344x700 1360x625 1366x607 1366x625 1366x657 1366x768 1400x1050 1440x700 1440x789 1440x900 1463x720 1512x860 1536x703 1536x730 1536x864 1600x757 1600x900 1680x916 1728x990 1745x850 1920x911 1920x945 1920x1080 1920x1200 2048x1010 2560x1000 2560x1300 3440x1300 3840x1900`)
const b = await chromium.launch({ executablePath: exe, args: ['--disable-gpu', '--no-sandbox'] })
const seen = {}
async function worker(list) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 640 } }), p = await ctx.newPage()
  p.on('pageerror', e => console.log('PAGE ERROR', e.message))
  if (!nogl) await p.route('**/scene-*.js', () => { })
  await p.goto(url, { waitUntil: 'commit' }); await p.waitForFunction(() => document.querySelector('#msg')?.textContent); await p.evaluate(() => document.fonts.ready)
  await p.addStyleTag({ content: `html{-webkit-text-size-adjust:${scale}%!important}*{transition:none!important;animation:none!important}.rise{opacity:1!important;transform:none!important}.rack label,.rack .disc b,.rack .disc i{transform:none!important}` })
  if (scale !== '100') await p.evaluate(k => { const els = [...document.querySelectorAll('body *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || /INPUT|SELECT/.test(e.tagName)); window.__els = els; window.__scale = () => { els.forEach(e => e.style.fontSize = ''); els.map(e => [e, parseFloat(getComputedStyle(e).fontSize)]).forEach(([e, f]) => e.style.fontSize = f * k + 'px') } }, +scale / 100)
  for (const [kind, w, h] of list) {
    await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => { window.__scale?.(); scrollTo(0, 0) }); await p.waitForTimeout(60)
    const bad = await p.evaluate(({ w, h }) => {
      const out = [], q = s => [...document.querySelectorAll(s)], R = e => e.getBoundingClientRect(), name = e => (e.id ? '#' + e.id : e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : e.tagName.toLowerCase()) + ` "${(e.textContent || e.value || '').trim().slice(0, 22)}"`
      const text = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
      const de = document.documentElement; if (de.scrollWidth > de.clientWidth + 1 || document.body.scrollWidth > w + 1) out.push('page wider than screen by ' + (de.scrollWidth - w))
      const hit = (a, b, m = 1) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > m && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > m
      // story panels
      const bar = R(document.querySelector('.nav')).bottom, snd = document.querySelector('.sound'), sr = getComputedStyle(snd).display === 'none' ? null : R(snd), panels = q('.panel')
      const was = panels.findIndex(x => x.classList.contains('on'))
      panels.forEach((x, i) => { panels.forEach(y => y.classList.toggle('on', y === x)); q('.panel.on *').filter(e => e.childElementCount === 0 || e.tagName === 'P').forEach(e => { const r = e.classList.contains('btn') ? R(e) : text(e); if (!r.height) return; if (r.top < bar - 1) out.push(`panel ${i} under the menu by ${Math.round(bar - r.top)}: ${name(e)}`); if (r.bottom > h + 1) out.push(`panel ${i} below the screen by ${Math.round(r.bottom - h)}: ${name(e)}`); if (r.right > w + 1 || r.left < -1) out.push(`panel ${i} cut at the side: ${name(e)}`); if (sr && hit(r, sr)) out.push(`panel ${i} under sound button: ${name(e)}`) }) })
      panels.forEach((y, i) => y.classList.toggle('on', i === was))
      const v = R(document.querySelector('#view')); if (v.height < 120) out.push('hero picture only ' + Math.round(v.height) + 'px high')
      // text leaves everywhere
      const leaves = q('body *').filter(e => !e.closest('.story,.nav,.sr,.skip,option,.still,script,style') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && getComputedStyle(e).visibility !== 'hidden' && R(e).width > 0)
      const T = leaves.map(e => [e, text(e)])
      T.forEach(([e, r]) => { if (r.left < -1 || r.right > w + 1) out.push('cut at the side: ' + name(e)); const o = R(e); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && e.tagName !== 'SELECT') out.push(`text wider than its box by ${e.scrollWidth - e.clientWidth}: ${name(e)}`) })
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const [a, ra] = T[i], [c, rc] = T[j]; if (a.contains(c) || c.contains(a) || a.closest('.disc') && c.closest('.disc') === a.closest('.disc') || a.closest('.body,.view') || c.closest('.body,.view')) continue; if (hit(ra, rc, 3)) out.push(`overlap: ${name(a)} / ${name(c)}`) }
      // discs hold their text
      q('.disc').forEach(d => { const r = R(d); q('.disc b,.disc i').filter(x => d.contains(x)).forEach(x => { const t = text(x); if (t.left < r.left + 2 || t.right > r.right - 2) out.push('plate text spills: ' + name(x)) }) })
      // nav
      const nv = q('.nav > *').filter(e => getComputedStyle(e).display !== 'none'); nv.forEach((e, i) => { const r = R(e); if (r.right > w || r.left < 0) out.push('menu bar cut: ' + name(e)); nv.slice(i + 1).forEach(f => hit(r, R(f), 0) && out.push('menu bar overlap: ' + name(e))) })
      // sticky strips leave room
      for (const s of ['.body', '#view2']) { const e = document.querySelector(s); if (!e || getComputedStyle(e).display === 'none') continue; if (R(e).width > w * .9) { const left = h - bar - R(e).height; if (left < 130) out.push(`${s} strip leaves only ${Math.round(left)}px for content`) } }
      if (w > 760 && getComputedStyle(document.querySelector('.body')).display !== 'none') { const b3 = R(document.querySelector('#view3')); if (b3.width / b3.height < .42) out.push(`figure column narrow ${Math.round(b3.width)}x${Math.round(b3.height)}`) }
      // touch sizes
      q('a,button,summary,select,input[type=text],.chips span').forEach(e => { const r = R(e); if (r.height && (r.height < 38) && !e.closest('.skip')) out.push(`small target ${Math.round(r.height)}px: ${name(e)}`) })
      return [...new Set(out)]
    }, { w, h })
    bad.forEach(x => { const k = x.replace(/-?\d+(px)?/g, 'N'); (seen[k] ||= []).push(`${w}x${h}`); seen[k].eg ||= x })
  }
  await ctx.close()
}
const N = 4; await Promise.all(Array.from({ length: N }, (_, i) => worker(P.filter((_, j) => j % N === i))))
console.log(P.length, 'sizes,', Object.keys(seen).length, 'kinds of finding', b.version(), 'text', scale)
for (const [k, v] of Object.entries(seen).sort((a, b) => b[1].length - a[1].length)) console.log(`- ${v.eg}  [${v.length}] ${v.slice(0, 14).join(' ')}`)
await b.close(); srv.close()
