// The gym's own wall: a lit YOU VS YOU sign over a mirror, hazard-striped pillars, one barbell.
import { PLATES } from './plates.js'
import * as T from 'three'
import { loadAthlete } from './athlete.js'

const C = { amber: '#ffae2b', core: '#fff0c2', red: '#ff3b2f', hazard: '#f2b10a', black: '#111214' }
const TAU = Math.PI * 2
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = t => t * t * (3 - 2 * t)
const lerp = (a, b, t) => a + (b - a) * t
const MIRROR = -3

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8
  return t
}

function plateFace(p, next) {
  return canvas(1024, 1024, (g, w) => {
    const c = w / 2, R = c
    g.fillStyle = p.bg; g.fillRect(0, 0, w, w)
    g.translate(c, c)
    g.strokeStyle = p.ink; g.globalAlpha = .28; g.lineWidth = 7
    g.beginPath(); g.arc(0, 0, R * .965, 0, TAU); g.stroke()
    g.globalAlpha = 1; g.fillStyle = p.ink
    const inner = next ? next.r / p.r : .36           // the ring that stays visible once the next plate is on
    const size = (1 - inner) * R * .62, rad = R * (inner + (1 - inner) * .47)
    g.font = `900 ${size}px Anybody`; g.textAlign = 'center'; g.textBaseline = 'middle'
    const label = `${p.word} ${p.n}`, chars = [...label]
    const ws = chars.map(ch => g.measureText(ch).width + size * .05)
    const total = ws.reduce((a, b) => a + b, 0) / rad
    const reps = Math.max(1, Math.floor(TAU / (total * 1.25)))
    for (let k = 0; k < reps; k++) {
      let a = -total / 2 + (k * TAU) / reps
      chars.forEach((ch, i) => {
        const d = ws[i] / rad; g.save(); g.rotate(a + d / 2); g.translate(0, -rad); g.fillText(ch, 0, 0); g.restore(); a += d
      })
    }
  })
}

const chevrons = () => {
  const t = canvas(256, 256, (g) => {
    g.fillStyle = C.hazard; g.fillRect(0, 0, 256, 256); g.fillStyle = C.black
    for (let y = -256; y < 512; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y + 128); g.lineTo(256, y + 192); g.lineTo(0, y + 64); g.fill() }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 5); return t
}

const glowTex = (inner, outer) => canvas(256, 256, (g) => {
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  r.addColorStop(0, inner); r.addColorStop(.35, outer); r.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = r; g.fillRect(0, 0, 256, 256)
})

export function createScene(el, { still = false, onLand, onStrike, onTooSlow, logoImg, bin } = {}) {
  const renderer = new T.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' })
  const coarse = matchMedia('(pointer:coarse)').matches
  let maxDpr = coarse ? (navigator.deviceMemory <= 4 ? 1.35 : 1.75) : 2
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap
  const logo = new T.Texture(logoImg); logo.colorSpace = T.SRGBColorSpace; logo.needsUpdate = true
  const scene = new T.Scene(); scene.background = new T.Color('#08090a')
  scene.fog = new T.Fog('#08090a', 9, 19)
  const cam = new T.PerspectiveCamera(35, 1, .05, 40)

  // studio strips for the steel to reflect
  {
    const e = new T.Scene(); e.background = new T.Color('#050506')
    const strip = (x, y, z, w, h, col, k) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), side: T.DoubleSide }))
      m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m)
    }
    strip(0, 5, 2, 7, 1, '#dfe9ff', 9); strip(5, 2, 4, 1.2, 4, '#ffffff', 4); strip(-5, 3, 2, 1, 4, '#dfe9ff', 4); strip(0, 2.6, -5, 6, 1.2, C.amber, 7)
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(e, .03).texture; scene.environmentIntensity = .55; pm.dispose()
  }

  const M = {
    steel: new T.MeshStandardMaterial({ color: '#c4c8cc', metalness: 1, roughness: .26 }),
    knurl: new T.MeshStandardMaterial({ color: '#8d9298', metalness: 1, roughness: .5 }),
    frame: new T.MeshStandardMaterial({ color: '#1d2023', metalness: .6, roughness: .45 }),
    wall: new T.MeshStandardMaterial({ color: '#1b1d20', roughness: .95 }),
    ceil: new T.MeshStandardMaterial({ color: '#15130f', roughness: 1 }),
    yellow: new T.MeshStandardMaterial({ color: C.hazard, roughness: .7 }),
    pillar: new T.MeshStandardMaterial({ map: chevrons(), roughness: .75 }),
  }
  const floorTex = canvas(512, 512, (g) => {
    g.fillStyle = '#26282b'; g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 5000; i++) { g.fillStyle = Math.random() > .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.16)'; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2) }
    g.strokeStyle = '#0c0d0e'; g.lineWidth = 5; g.strokeRect(0, 0, 512, 512)
  })
  floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(14, 14)
  const floorM = new T.MeshStandardMaterial({ map: floorTex, roughness: .62, metalness: .1 })

  const room = new T.Group()
  const box = (w, h, d, m, x, y, z, parent = room) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o }
  for (const x of [-3.5, 3.5]) box(.6, 3.9, .5, M.pillar, x, 1.95, -2.7)
  const far = new T.Group(); room.add(far)                                  // seen only in the mirror
  for (const x of [-3, 3]) box(.5, 3.9, .5, M.pillar, x, 1.95, 4.6, far)
  const rack = (x, z) => {
    const g = new T.Group(); g.position.set(x, 0, z); far.add(g)
    for (const a of [-.6, .6]) for (const b of [-.55, .55]) box(.07, 2.35, .07, M.frame, a, 1.17, b, g)
    for (const b of [-.55, .55]) { box(1.27, .08, .07, M.frame, 0, 2.32, b, g); box(.03, .03, 1.1, M.yellow, b, .8, 0, g) }
    const bar = new T.Mesh(new T.CylinderGeometry(.018, .018, 2, 8), M.steel); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.35, -.6); g.add(bar)
    for (const s of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(.22, .22, .1, 28), M.frame); p.rotation.z = Math.PI / 2; p.position.set(s * .8, 1.35, -.6); g.add(p) }
  }
  rack(-1.75, 3.2); rack(1.75, 3.2); rack(0, 5)

  // ── barbell
  const bar = new T.Group(); room.add(bar)
  const shaftG = new T.CylinderGeometry(.0165, .0165, 1.34, 20, 48); shaftG.rotateZ(Math.PI / 2)
  const sleeveG = new T.CylinderGeometry(.029, .029, .5, 28, 1); sleeveG.rotateZ(Math.PI / 2)
  const shaft = new T.Mesh(shaftG, M.knurl); bar.add(shaft)
  const rest = shaftG.attributes.position.array.slice()
  const riders = []                                    // everything that follows the bend: {o, x}
  const ride = (o, x) => { bar.add(o); o.position.x = x; riders.push({ o, x }); return o }
  for (const s of [-1, 1]) {
    ride(new T.Mesh(sleeveG, M.steel), s * .93)
    const c = new T.CylinderGeometry(.046, .046, .035, 32); c.rotateZ(Math.PI / 2); ride(new T.Mesh(c, M.steel), s * .675)
  }
  const plates = []
  let seat = .695
  PLATES.forEach((p, i) => {
    const b = .012, h = p.t / 2
    const g = new T.LatheGeometry([[.03, -h], [p.r - b, -h], [p.r, -h + b], [p.r, h - b], [p.r - b, h], [.03, h]].map(a => new T.Vector2(...a)), 72)
    g.rotateZ(-Math.PI / 2)
    const side = new T.MeshStandardMaterial({ color: p.bg, roughness: .5, metalness: .05 })
    const face = new T.MeshStandardMaterial({ map: plateFace(p, PLATES[i + 1]), roughness: .48, metalness: .05 })
    const fg = new T.RingGeometry(.03, p.r - b, 72)
    const x = seat + h; seat += p.t + .004
    const pair = [1, -1].map(s => {
      const o = new T.Group()
      const body = new T.Mesh(g, side); o.add(body)
      for (const f of [1, -1]) { const m = new T.Mesh(fg, face); m.rotation.y = f * Math.PI / 2; m.position.x = f * (h + .0008); o.add(m) }
      bar.add(o); return { o, s }
    })
    plates.push({ x, pair, t: 0, landed: false })
  })
  bar.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })

  // ── the lifter: you on the floor, the stronger you in the glass
  let man = null, you = null, other = null, first = null
  const manHome = new T.Group(); manHome.rotation.y = Math.PI; manHome.position.z = .1; room.add(manHome)
  const ready = loadAthlete(logo, bin).then(a => { man = a; you = a.make(); other = a.make(); other.castShadow = false; first = a.make(); first.visible = false; manHome.add(you, first); refl.children[room.children.indexOf(manHome)].add(other); dirty = true }).catch(e => console.warn('lifter', e))

  // ── chalk: a burst where a plate lands, and motes drifting in the light
  const DUST = 260, MOTES = 110
  const dp = new Float32Array((DUST + MOTES) * 3), da = new Float32Array(DUST + MOTES), dv = Array.from({ length: DUST }, () => ({ x: 0, y: 0, z: 0, l: 0 }))
  for (let i = DUST; i < DUST + MOTES; i++) { dp[i * 3] = (Math.random() - .5) * 6; dp[i * 3 + 1] = Math.random() * 3.4; dp[i * 3 + 2] = -2.6 + Math.random() * 4.6; da[i] = .1 + Math.random() * .22 }
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3)); dg.setAttribute('a', new T.BufferAttribute(da, 1))
  const dustM = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 400 } },
    vertexShader: 'attribute float a; varying float v; uniform float k; void main(){ v = a; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(k * (a > .34 ? .035 : .008) / -m.z, 1., 60.); }',
    fragmentShader: 'varying float v; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(1., .96, .88, v * .55 * smoothstep(1., 0., d)); }' })
  const dust = new T.Points(dg, dustM); dust.frustumCulled = false; scene.add(dust)
  let dn = 0
  const puff = (x, y, z, n, force) => { for (let i = 0; i < n; i++) { const k = dn++ % DUST, a = Math.random() * TAU, f = force * (.3 + Math.random()); dp[k * 3] = x + (Math.random() - .5) * .1; dp[k * 3 + 1] = y; dp[k * 3 + 2] = z + (Math.random() - .5) * .25; dv[k] = { x: Math.cos(a) * f, y: Math.random() * force * .9, z: Math.sin(a) * f, l: 1 } } }

  // ── what the mirror shows: the same room, flipped through the wall
  const refl = room.clone(true); refl.traverse(o => { o.castShadow = o.receiveShadow = false })
  refl.scale.z = -1; refl.position.z = 2 * MIRROR
  far.visible = false
  scene.add(room, refl)
  const live = [], list = (g) => { const a = []; g.traverse(o => a.push(o)); return a }
  refl.children[room.children.indexOf(manHome)].clear()
  { const a = list(bar), b = list(refl.children[room.children.indexOf(bar)]); a.forEach((o, i) => live.push([o, b[i]])) }

  const floor = new T.Mesh(new T.PlaneGeometry(26, 26), floorM); floor.rotation.x = -Math.PI / 2; floor.position.z = -2; floor.receiveShadow = true; scene.add(floor)
  const ceil = new T.Mesh(new T.PlaneGeometry(26, 26), M.ceil); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3.9, -2); scene.add(ceil)
  // wall pieces around the mirror opening
  box(12, 1.6, .1, M.wall, 0, 3.1, MIRROR - .05, scene); box(12, .34, .1, M.yellow, 0, .17, MIRROR - .05, scene)
  for (const s of [-1, 1]) box(3, 2, .1, M.wall, s * 5.3, 1.3, MIRROR - .05, scene)
  const glass = new T.Mesh(new T.PlaneGeometry(7.6, 1.96), new T.MeshBasicMaterial({ color: '#0a0c0f', transparent: true, opacity: .08, depthWrite: false })); glass.position.set(0, 1.32, MIRROR + .002); scene.add(glass)
  for (const x of [-1.27, 1.27]) box(.012, 1.96, .01, M.frame, x, 1.32, MIRROR + .004, scene)

  // ── the sign
  const sign = new T.Group(); sign.position.set(0, 2.84, MIRROR + .1); scene.add(sign)
  const board = box(1, .62, .07, new T.MeshBasicMaterial({ color: '#0d0b09' }), 0, 0, -.03, sign)
  const halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glowTex('rgba(255,120,20,.5)', 'rgba(255,95,10,.2)'), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); halo.position.z = .012; halo.renderOrder = 1; sign.add(halo)
  const words = [0, 1, 2].map(i => {
    const g = new T.Group(); sign.add(g)
    const face = new T.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false })
    const edge = new T.MeshBasicMaterial({ transparent: true, color: i === 1 ? '#5e0d08' : '#7a3c04', alphaTest: .4 })
    const quad = new T.PlaneGeometry(1, 1)
    for (let k = 0; k < 6; k++) { const m = new T.Mesh(quad, edge); m.position.z = .008 + k * .009; g.add(m) }
    const f = new T.Mesh(quad, face); f.position.z = .065; f.renderOrder = 3; g.add(f); g.children.forEach((m, k) => { m.renderOrder = 2 + k * .1 })
    return { g, face, edge, on: 0 }
  })
  let signW = 3, stacked = false
  function setSign(name) {
    const txt = [name, 'VS', name]
    const meas = document.createElement('canvas').getContext('2d'); meas.font = '900 200px Anybody'
    const ratio = txt.map((t, i) => meas.measureText(t).width / 200 * (i === 1 ? .74 : 1))
    const gap = .28, sum = ratio.reduce((a, b) => a + b, 0) + gap * 2
    const stack = ratio[0] > 4.2                          // long names go one above the other, so they stay readable on a phone
    stacked = stack
    const hgt = stack ? Math.min(.5, 3 / ratio[0]) : Math.min(.44, 3.1 / sum)
    let x = -sum * hgt / 2
    words.forEach((w, i) => {
      const s = i === 1 ? .74 : 1, pad = .3, tw = ratio[i] / s
      const px = Math.min(200, 1900 / (tw + pad * 2)), W = (tw + pad * 2) * px, H = px * 1.6
      const mk = glow => canvas(Math.ceil(W), Math.ceil(H), (g) => {
        g.font = `900 ${px}px Anybody`; g.textAlign = 'center'; g.textBaseline = 'middle'
        const col = i === 1 ? C.red : C.amber
        if (glow) { g.shadowColor = col; g.shadowBlur = px * .2; g.fillStyle = col; g.fillText(txt[i], W / 2, H / 2) ; g.shadowBlur = 0
          g.lineWidth = px * .035; g.strokeStyle = col; g.strokeText(txt[i], W / 2, H / 2); g.fillStyle = i === 1 ? '#ff4a35' : C.core }
        else g.fillStyle = '#fff'
        g.fillText(txt[i], W / 2, H / 2)
      })
      w.face.map?.dispose(); w.edge.map?.dispose(); w.face.map = mk(true); w.edge.map = mk(false); w.face.needsUpdate = w.edge.needsUpdate = true
      w.g.scale.set((tw + pad * 2) * hgt * s, 1.6 * hgt * s, 1)
      w.g.position.x = stack ? 0 : x + ratio[i] * hgt / 2; w.g.position.y = stack ? (1 - i) * hgt * .98 : 0; x += ratio[i] * hgt + gap * hgt
    })
    signW = (stack ? ratio[0] : sum) * hgt + .35; board.scale.set(signW, stack ? (hgt * 3.1) / .62 : 1, 1); board.position.y = 0; halo.scale.set(signW * 1.7, 2.1, 1)
    dirty = true
  }

  // ── light
  scene.add(new T.HemisphereLight("#8fa4c4", "#1a130a", .75))
  const key = new T.SpotLight('#e8efff', 62, 14, .62, .6, 1.8); key.position.set(1.4, 3.8, 1.9); key.target.position.set(0, .3, 0)
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006; key.shadow.radius = 5; scene.add(key, key.target)
  const back = new T.SpotLight("#dfe8ff", 150, 16, .8, .7, 1.7); back.position.set(0, 3.8, -6.5); back.target.position.set(0, .8, -8); scene.add(back, back.target)
  const rim = new T.SpotLight('#ffd9a0', 30, 9, .5, .8, 1.6); rim.position.set(-2.2, 3.3, 3.2); rim.target.position.set(0, 1.1, .1); scene.add(rim, rim.target)
  const front = new T.SpotLight('#ffe2b8', 0, 9, .6, .8, 1.6); front.position.set(1.6, 2.6, -2.6); front.target.position.set(0, 1, .1); scene.add(front, front.target)
  const mfront = new T.SpotLight('#ffc98a', 26, 9, .5, .9, 1.6); mfront.position.set(1.2, 2.9, -3.3); mfront.target.position.set(0, 1.1, -6.1); scene.add(mfront, mfront.target)
  const fill = new T.PointLight('#dfe8ff', 5, 7, 1.8); fill.position.set(3.4, 1.5, 2.2); scene.add(fill)
  const amber = new T.PointLight(C.amber, 0, 9, 1.6); amber.position.set(0, 2.7, MIRROR + .75); scene.add(amber)
  const floorGlow = new T.Mesh(new T.PlaneGeometry(5.4, 3), new T.MeshBasicMaterial({ map: glowTex('rgba(255,150,40,.34)', 'rgba(255,110,10,.1)'), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.set(0, .004, -1.9); scene.add(floorGlow)
  const ceilGlow = new T.Mesh(new T.PlaneGeometry(8, 5), new T.MeshBasicMaterial({ map: glowTex('rgba(255,110,20,.42)', 'rgba(200,70,5,.15)'), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); ceilGlow.rotation.x = Math.PI / 2; ceilGlow.position.set(0, 3.89, -1.9); scene.add(ceilGlow)
  const beamT = canvas(256, 512, (g) => {             // a soft shaft: narrow and bright at the lamp, gone before the floor
    const d = g.createImageData(256, 512)
    for (let y = 0; y < 512; y++) for (let x = 0; x < 256; x++) {
      const v = y / 511, half = .03 + v * .44, u = Math.abs(x / 255 - .5) / half
      const a = u < 1 ? Math.pow(1 - u * u, 2) * Math.pow(1 - v, 1.7) * .5 : 0, i = (y * 256 + x) * 4
      d.data[i] = 195; d.data[i + 1] = 214; d.data[i + 2] = 255; d.data[i + 3] = a * 255
    }
    g.putImageData(d, 0, 0)
  })
  const beamM = new T.MeshBasicMaterial({ map: beamT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })
  const lampM = new T.MeshBasicMaterial({ color: '#f2f6ff', toneMapped: false })
  const beams = [[-1.9, -1.2], [1.9, -1.2], [0, 1.2], [-1.6, -7], [1.6, -7]].map(([x, z], i) => {
    const g = new T.Group(); g.position.set(x, 3.86, z); g.rotation.z = x * .05; scene.add(g)
    const c = new T.Mesh(new T.PlaneGeometry(2.3, 3.7), beamM); c.position.y = -1.85; g.add(c)
    const l = new T.Mesh(new T.CircleGeometry(.07, 24), lampM); l.rotation.x = Math.PI / 2; g.add(l)
    return g
  })

  // ── camera path. Each shot knows how wide it must be, so narrow screens step back.
  const V = (x, y, z) => new T.Vector3(x, y, z)
  const SHOT = {
    hero: { dir: V(.3, -.02, 1), at: V(.3, 1.5, -1.6), h: 3.75, w: 3.5 },
    load: { dir: V(.93, .26, .62), at: V(.82, .33, 0), h: 1.02, w: .98 },
    lift: { dir: V(-.56, .02, 1), at: V(-.1, 1.5, -1), h: 3.5, w: 3.35 },
    wall: { dir: V(0, -.16, 1), at: V(0, 2.72, -2.9), h: 1.9, w: 3.75 },
    tall: { dir: V(0, -.16, 1), at: V(0, 2.74, -2.9), h: 2.35, w: 3.75 },
    bust: { dir: V(.3, .03, -1), at: V(0, 1.3, .1), h: 1.08, w: 1.6 },
    body: { dir: V(.3, .03, -1), at: V(0, .93, .1), h: 2.02, w: 1.3 },
  }
  const pose = (s, out) => {
    const tan = Math.tan(cam.fov * Math.PI / 360)
    const free = view.pad ? 1 - view.pad : 1
    const d = Math.max(s.h / 2 / tan, s.w / 2 / (tan * cam.aspect * free))
    out.at.copy(s.at); out.pos.copy(s.dir).normalize().multiplyScalar(d).add(s.at)
    out.pos.y = Math.max(.16, out.pos.y); out.pos.z = Math.min(8.5, Math.max(-2.85, out.pos.z)); return out
  }
  const view = { w: 1, h: 1, pad: 0 }
  const A = { pos: V(), at: V() }, B = { pos: V(), at: V() }
  let crouch = 0, chalked = false, strength = .4, power2 = 0
  let s = 0, mode = 'story', dirty = true, kick = 0, bend = -1, shake = 0, lift = 0, liftT = 0, power = 1
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 }

  function setBend(b) {
    if (Math.abs(b - bend) < 1e-4) return; bend = b
    const p = shaftG.attributes.position
    for (let i = 0; i < p.count; i++) { const x = rest[i * 3]; p.array[i * 3 + 1] = rest[i * 3 + 1] - b * x * x }
    p.needsUpdate = true
  }
  const follow = (o, x) => { o.position.y = -bend * x * x; o.rotation.z = Math.atan(-2 * bend * x) }

  function resize() {
    const r = { width: el.parentElement.clientWidth, height: el.parentElement.clientHeight }; if (!r.width || !r.height) return
    view.w = r.width; view.h = r.height
    renderer.setPixelRatio(Math.min(devicePixelRatio, maxDpr)); renderer.setSize(r.width, r.height, false)
    cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); dustM.uniforms.k.value = r.height * renderer.getPixelRatio() * 1.6; dirty = true
  }

  const t0 = performance.now() - 9000; let last = t0      // the sign is already lit, as in the poster this replaces
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000), t = (now - t0) / 1000; last = now
    // sign: left word strikes first, VS next, the right one stutters before it holds
    const strike = [.25, .75, 1.05]
    words.forEach((w, i) => {
      const k = t - strike[i]; let on = k > 0 ? 1 : 0
      if (!still && on && k < (i === 2 ? 1.3 : .5)) on = Math.sin(k * 61) + Math.sin(k * 23 + i) > -.1 ? 1 : .08
      if (!still && i === 2 && t > 4 && Math.sin(t * .9) > .995) on = .35
      if (still) on = 1
      on *= power; w.on = on
      w.face.color.setScalar(.1 + on * .95)
    })
    if (!still) words.forEach((w, i) => { if (w.on > .5 && !w.was) onStrike?.(i); w.was = w.on > .5 })
    const lit = (words[0].on + words[1].on * .5 + words[2].on) / 2.5
    const flare = 1 + clamp(lift) * .5
    amber.intensity = 16 * lit * flare; halo.material.opacity = .62 * lit * flare; floorGlow.material.opacity = lit * flare; ceilGlow.material.opacity = lit * flare

    // plates
    let on = 0
    plates.forEach((p, i) => {
      const want = mode !== 'story' || s > .92 + i ? 1 : 0
      p.t = still ? want : clamp(p.t + (want ? 1 : -1) * dt / .55)
      const e = want ? 1 - Math.pow(1 - p.t, 3) * (1 - p.t * .2) : 1 - Math.pow(1 - p.t, 2)
      if (want && p.t >= .8 && !p.landed) { p.landed = true; shake = 1; kick = 1; onLand?.(i); if (mode === 'story') for (const d of [1, -1]) puff(d * p.x, .03, 0, 26, .5) }
      if (!want && p.t < .5) p.landed = false
      if (p.t > .8) on += PLATES[i].n
      for (const { o, s: sd } of p.pair) {
        o.visible = p.t > .001
        const x = p.x + (1 - e) * 1.15; o.position.x = sd * x
        follow(o, Math.min(x, 1.15)); o.rotation.x = (1 - e) * 2.4 * sd
      }
    })
    shake *= Math.exp(-dt * 5); kick *= Math.exp(-dt * 9)
    const gLift = mode !== 'story' ? 0 : ease(clamp((s - 6) / .72))
    liftT = gLift; lift += (liftT - lift) * (still ? 1 : 1 - Math.exp(-dt * 9))
    const base = Math.max(.03, plates[0].t > .3 ? PLATES[0].r : lerp(.03, PLATES[0].r, ease(clamp(plates[0].t / .3))))
    bar.position.y = base + lift * .47
    const strain = clamp(lift * 6) * (1 - .3 * lift)
    setBend((on / 37) * .085 * strain + Math.sin(t * 46) * .018 * shake)
    for (const r of riders) follow(r.o, r.x)
    bar.rotation.z = Math.sin(t * 2.3) * .006 * lift; bar.rotation.x = 0
    for (const [a, b] of live) { b.position.copy(a.position); b.rotation.copy(a.rotation); b.visible = a.visible }

    // the lifter
    if (man) {
      const down = mode === 'story' ? ease(clamp((s - 5.25) / .6)) : 0
      crouch += (down - crouch) * (still ? 1 : 1 - Math.exp(-dt * 8))
      const grit = Math.sin(t * 38) * .004 * clamp(lift * 5) * clamp((1 - lift) * 4)
      const grip = mode === 'body' ? 0 : crouch
      if (crouch > .9 && !chalked) { chalked = true; for (const d of [1, -1]) puff(d * .375, bar.position.y, 0, 14, .25) } else if (crouch < .4) chalked = false
      man.pose({ crouch: crouch * (1 - lift), bar: { y: bar.position.y + grit, z: .1 }, grip, breathe: still ? 0 : Math.sin(t * 1.5), sway: still ? 0 : Math.sin(t * .5) * (1 - crouch) })
      const want = mode === 'body' ? strength : lift * 1.1
      power2 += (want - power2) * (still ? 1 : 1 - Math.exp(-dt * 3.2))
      you.morphTargetInfluences[0] = power2; other.morphTargetInfluences[0] = Math.max(1.1, power2)
      const v = mode !== 'wall', duo = mode === 'body'; you.visible = v; other.visible = v && !duo
      first.visible = duo; const slim = cam.aspect < 1; you.position.set(duo ? (slim ? .22 : .33) : 0, 0, 0); first.position.set(slim ? -.2 : -.38, 0, slim ? -.95 : -.2)      // plans: day one stands next to the you that stuck with it
      bar.visible = mode !== 'body'; far.visible = mode === 'body'; front.intensity = mode === 'body' ? 20 : 0
    }
    if (!still) {
      for (let i = 0; i < DUST; i++) { const q = dv[i]; if (q.l <= 0) { da[i] = 0; continue } q.l -= dt / 1.9; const k = i * 3; dp[k] += q.x * dt; dp[k + 1] = Math.max(.01, dp[k + 1] + q.y * dt); dp[k + 2] += q.z * dt; q.x *= .965; q.z *= .965; q.y = q.y * .96 - .0015; da[i] = .36 + .6 * Math.max(0, q.l) * (q.l > 0 ? 1 : 0); if (q.l < .25) da[i] = Math.max(0, q.l * 1.3) }
      for (let i = DUST; i < DUST + MOTES; i++) { const k = i * 3; dp[k] += Math.sin(t * .3 + i) * .0006; dp[k + 1] += .0005 + Math.sin(t * .2 + i * 2) * .0004; if (dp[k + 1] > 3.5) dp[k + 1] = 0 }
      dg.attributes.position.needsUpdate = dg.attributes.a.needsUpdate = true
    }

    // camera
    if (mode === 'wall') pose(stacked ? SHOT.tall : SHOT.wall, A)
    else if (mode === 'body') pose(cam.aspect > 1.15 ? SHOT.bust : SHOT.body, A)
    else {
      const k1 = ease(clamp((s - .12) / .75)), k2 = ease(clamp((s - 5.45) / .75))
      pose(SHOT.hero, A); pose(SHOT.load, B)
      A.at.lerp(B.at, k1); A.pos.lerp(B.pos, k1); A.pos.y += Math.sin(k1 * Math.PI) * .25
      if (k2 > 0) { pose(SHOT.lift, B); A.at.lerp(B.at, k2); A.pos.lerp(B.pos, k2); A.pos.y = Math.max(.2, A.pos.y) }
    }
    ptr.x += (ptr.tx - ptr.x) * .06; ptr.y += (ptr.ty - ptr.y) * .06
    const near = A.pos.distanceTo(A.at)
    cam.position.copy(A.pos); cam.position.x += ptr.x * near * .05; cam.position.y += ptr.y * near * .025 - kick * .012
    cam.lookAt(A.at)
    const off = view.pad * (mode !== 'story' ? 1 : Math.max(view.h < 470 ? 1 : .55, ease(clamp((s - .2) / .7))))
    if (off) cam.setViewOffset(view.w, view.h, -view.w * off / 2, 0, view.w, view.h); else if (cam.view?.enabled) cam.clearViewOffset()
    beams.forEach((b, i) => { b.rotation.z = (i % 2 ? -.06 : .06) + (still ? 0 : Math.sin(t * .35 + i * 1.7) * .05); b.visible = A.pos.z > 2.4 || i > 2 })
    renderer.render(scene, cam)
  }

  let raf = 0, running = false
  // weak graphics: fewer pixels, then rarer shadows, then hand over to the stills
  let gaps = [], sum = 0, tier = 0, prev = 0, good = 0, ups = 0
  const pace = now => {
    const gap = now - prev; prev = now; if (gap > 1500 || window.__hq) return
    sum += gap; gaps.push(gap); if (gaps.length < 24 && sum < 3500) return
    const mid = gaps.sort((a, b) => a - b)[gaps.length >> 1]; gaps = []; sum = 0          // the middle one, so a single hitch does not count
    if (mid < 19 && tier && ups < 2) { if (++good > 3) { good = 0; ups++; set(tier - 1) } return }
    good = 0; if (mid < 38) return
    if (tier < 3) set(mid > 120 ? 3 : tier + 1); else if (mid > 220) onTooSlow?.()
  }
  const top = maxDpr, set = t => { tier = t; maxDpr = [top, 1.2, .9, .7][t]; renderer.shadowMap.autoUpdate = t < 3; resize() }
  let tick = 0
  const loop = now => { if (!running) return; pace(now); if (tier === 3 && ++tick % 4 === 0) renderer.shadowMap.needsUpdate = true; frame(now); raf = requestAnimationFrame(loop) }
  return {
    setSign, resize, ready, set strength(v) { strength = v },
    set progress(v) { s = v }, set pad(v) { view.pad = v }, set mode(m) { mode = m },
    look(x, y) { ptr.tx = x; ptr.ty = y },
    run(on) { if (on === running) return; running = on; if (on) { last = performance.now(); raf = requestAnimationFrame(loop) } else cancelAnimationFrame(raf) },
    warm: () => renderer.compileAsync ? renderer.compileAsync(scene, cam) : Promise.resolve(),     // build shaders without freezing the page
    renderOnce() { frame(performance.now() + 9000) },
    get info() { return renderer.info.render },
  }
}
