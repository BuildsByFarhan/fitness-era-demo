// The lifter. Body: MakeHuman base mesh (CC0), baked by bake/athlete.py. Posed here with a small IK rig, no animation files.
import * as T from 'three'
import binUrl from './athlete.bin?url'

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const lerp = (a, b, t) => a + (b - a) * t
const BN = ['hips', 'spine', 'chest', 'head', ...['L', 'R'].flatMap(s => ['clav', 'uarm', 'larm', 'hand', 'uleg', 'lleg', 'foot'].map(b => b + s))]
const I = Object.fromEntries(BN.map((b, i) => [b, i]))

export async function loadAthlete(logoTex) {
  const buf = binUrl.startsWith('data:') ? Uint8Array.from(atob(binUrl.split(',')[1]), c => c.charCodeAt(0)).buffer : await (await fetch(binUrl)).arrayBuffer(), dv = new DataView(buf)
  const nv = dv.getUint32(0, true), ni = dv.getUint32(4, true), nb = dv.getUint32(8, true)
  let o = 12
  const A = new Int16Array(buf, o, nv * 4); o += nv * 8
  const D = new Int16Array(buf, o, nv * 4); o += nv * 8
  const si = new Uint8Array(buf, o, nv * 4); o += nv * 4
  const sw = new Uint8Array(buf, o, nv * 4); o += nv * 4
  const idx = new Uint16Array(buf, o, ni); o += ni * 2
  const J = new DataView(buf, o); const jv = i => V(J.getInt16(i * 6, true), J.getInt16(i * 6 + 2, true), J.getInt16(i * 6 + 4, true)).divideScalar(16000)
  const rest = Array.from({ length: nb }, (_, i) => jv(i)), hline = jv(nb * 2).normalize(), halong = jv(nb * 2 + 1).normalize()

  const pos = new Float32Array(nv * 3), pos2 = new Float32Array(nv * 3), part = new Float32Array(nv)
  for (let i = 0; i < nv; i++) { part[i] = A[i * 4 + 3]; if (part[i] === 3 || part[i] === 4) part[i] = 0; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = A[i * 4 + k] / 16000; pos2[i * 3 + k] = pos[i * 3 + k] + D[i * 4 + k] / 16000 } }
  const eye = new T.Vector2(); { let n = 0, x0 = 9, x1 = 0, y0 = 9, y1 = 0; for (let i = 0; i < nv; i++) if (part[i] === 5) { const a = Math.abs(pos[i * 3]), b = pos[i * 3 + 1]; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); n++ } eye.set((x0 + x1) / 2, (y0 + y1) / 2) }
  const normals = p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g.attributes.normal.array }
  let n1 = normals(pos), n2 = normals(pos2)
  for (let i = 0; i < nv; i++) {                         // cloth hangs off the body a little, trousers loosen toward the ankle
    const y = pos[i * 3 + 1], out = part[i] === 1 ? .011 + .016 * Math.max(0, 1 - Math.abs(y - .92) / .13) * (Math.abs(pos[i * 3]) < .21 ? 1 : 0) : part[i] === 2 ? .013 + .016 * Math.max(0, 1 - Math.abs(y - .22) / .4) : part[i] === 3 ? .013 : 0
    if (out) for (let k = 0; k < 3; k++) { pos[i * 3 + k] += n1[i * 3 + k] * out; pos2[i * 3 + k] += n2[i * 3 + k] * out }
  }
  for (let i = 0; i < pos.length; i++) { pos2[i] -= pos[i]; n2[i] -= n1[i] }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(n1, 3)); g.setAttribute('part', new T.BufferAttribute(part, 1))
  g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true)); g.setIndex(new T.BufferAttribute(idx, 1))
  g.morphAttributes.position = [new T.BufferAttribute(pos2, 3)]; g.morphAttributes.normal = [new T.BufferAttribute(n2, 3)]; g.morphTargetsRelative = true

  const mat = new T.MeshStandardMaterial({ roughness: .62, metalness: 0 })
  mat.onBeforeCompile = s => {
    s.uniforms.uLogo = { value: logoTex }; s.uniforms.uEye = { value: eye }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; varying float vPart; varying vec3 vRest; varying float vBack;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = part; vRest = position; vBack = -normal.z;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uLogo; uniform vec2 uEye; varying float vPart; varying vec3 vRest; varying float vBack;')
      .replace('#include <color_fragment>', `
        vec3 skin = vec3(.40,.205,.115), tee = vec3(.030,.031,.034), pant = vec3(.020,.022,.027);
        vec3 c = skin;
        float ax = abs(vRest.x); float al = dot(vec3(ax, vRest.yz) - vec3(.205, 1.415, .017), vec3(.168, -.194, -.003)) / .0659;
        if (vPart < 4.5 && (vPart < .5 || vPart > 2.5) && vRest.y < .078) discard;
        if (vPart < .5 && vRest.y > 1.69 + vRest.z * .12) discard;
        if (vPart < .5 && vRest.y > .9 && vRest.y < 1.462 + vRest.z * -.25 + smoothstep(.06, .11, ax) * .1 && (ax < .19 || al < .46)) discard;
        if (vPart > .5 && vPart < 1.5 && (vRest.y < .94 || (ax > .2 && al > .52))) discard;
        if (vPart > 1.5 && vPart < 2.5 && vRest.y > .985) discard;
        if (vPart > .5 && vPart < 1.5) { c = tee;
          vec2 u = vec2((vRest.x * (vBack > 0. ? -1. : 1.)) / .27 + .5, (vRest.y - 1.17) / .27);
          if (vBack > .1 && u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) { vec4 l = texture2D(uLogo, u); c = mix(c, l.rgb * 1.5, l.a); }
          vec2 f = vec2((vRest.x - .075) / .085 + .5, (vRest.y - 1.285) / .085);
          if (vBack < -.1 && f.x > 0. && f.x < 1. && f.y > 0. && f.y < 1.) { vec4 l = texture2D(uLogo, f); c = mix(c, l.rgb * 1.3, l.a); }
        } else if (vPart > 1.5 && vPart < 2.5) { c = pant; float e = abs(vRest.z - .012 * (1. - vRest.y)), aa = fwidth(e) + .0005; if (ax > .12) c = mix(vec3(.86,.44,.008), c, smoothstep(.011 - aa, .011 + aa, e)); }
        else if (vPart < 4.5 && vRest.y < .2) c = vec3(.03);
        else if (vPart > 4.5) { float e = length(vec2(ax - uEye.x, vRest.y - uEye.y)); c = e < .0032 ? vec3(.004) : e < .0066 ? vec3(.07,.03,.012) : vec3(.42,.39,.36); }
        else {
          float brow = smoothstep(.0045, .0025, abs(vRest.y - uEye.y - .021 + (ax - .034) * (ax - .034) * 6.)) * step(.017, ax) * step(ax, .052) * step(.05, vRest.z); c = mix(c, vec3(.03,.018,.012), brow * .85);
          float hairline = mix(1.70, 1.60, smoothstep(.085, .03, vRest.z)); hairline = mix(hairline, 1.545, smoothstep(.03, -.02, vRest.z));
          c = mix(c, vec3(.016,.012,.010), smoothstep(-.022, .02, vRest.y - hairline) * .92);
          float collar = 1.475 + vRest.z * -.25 + smoothstep(.06, .11, ax) * .12; if (abs(vRest.x) < .3 && vRest.y > .7) c = mix(tee, c, smoothstep(-.003, .003, vRest.y - collar));
          if (abs(vRest.x) > .19 && vRest.y > 1.1) c = mix(tee, c, smoothstep(.55, .565, al));
        }
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vPart < .5 ? .5 : .88;')
  }
  const kit = makeKit(pos, pos2, part, rest)
  const bones = rest.map(() => new T.Bone())
  const skel = new T.Skeleton(bones, rest.map(r => new T.Matrix4().makeTranslation(-r.x, -r.y, -r.z)))
  const make = () => { const m = new T.SkinnedMesh(g, mat); m.frustumCulled = false; m.castShadow = true; m.bindMode = T.DetachedBindMode; m.bind(skel, new T.Matrix4()); kit.wear(m); return m }

  // ── rig maths
  const mtx = new T.Matrix4(), x = V(), y = V(), z = V()
  const frame = (dir, side, q) => { y.copy(dir).normalize(); x.copy(side).addScaledVector(y, -side.dot(y)).normalize(); z.crossVectors(x, y); return q.setFromRotationMatrix(mtx.makeBasis(x, y, z)) }
  const q0 = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion()
  const X = V(1, 0, 0)
  const out = rest.map(() => ({ p: V(), q: new T.Quaternion() }))
  const set = (i, p, q) => { out[i].p.copy(p); out[i].q.copy(q) }
  const child = (from, to, res) => res.copy(rest[to]).sub(rest[from]).applyQuaternion(out[from].q).add(out[from].p)
  const aim = (i, a, b, side, restTo, restSide, q) => { frame(V().subVectors(b, a), side, q1); frame(V().subVectors(restTo, rest[i]), restSide, q0); set(i, a, q.copy(q1).multiply(q0.invert())) }
  function limb(a, b, c, target, pole) {                 // two bones, one hinge
    const s = out[a].p, l1 = rest[a].distanceTo(rest[b]), l2 = rest[b].distanceTo(rest[c])
    const d = V().subVectors(target, s); const len = Math.min(d.length(), (l1 + l2) * .9995); d.normalize()
    const ca = T.MathUtils.clamp((l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), -1, 1)
    const pp = pole.clone().addScaledVector(d, -pole.dot(d)).normalize()
    const mid = s.clone().addScaledVector(d, l1 * ca).addScaledVector(pp, l1 * Math.sqrt(1 - ca * ca)), end = s.clone().addScaledVector(d, len)
    const hinge = V().crossVectors(pp, d).normalize()
    return { mid, end, hinge }
  }
  const armLen = rest[I.uarmL].distanceTo(rest[I.larmL]) + rest[I.larmL].distanceTo(rest[I.handL])
  const GRIP = [.088, .03]                               // from the wrist to the middle of the fist: down the hand, into the palm
  const S = { L: 1, R: -1 }

  // crouch 0..1, bar centre in the lifter's own space, grip 0 (arms loose) .. 1 (hands on the bar)
  function pose({ crouch, bar, grip, breathe = 0, sway = 0, flex = 0 }) {
    const hip = rest[0].clone(); hip.y = lerp(hip.y * .992, .605, crouch); hip.z = lerp(hip.z, -.36, crouch) ; hip.x += sway * .012
    const wrist = {}, hq = {}
    for (const k of ['L', 'R']) {
      const s = S[k]
      const al = lerpDir(V(s * .12, -1, .06), V(s * .05, -1, .04), grip), li = lerpDir(V(-s * .45, 0, .9), V(-s, 0, 0), grip)
      const loose = V(s * .285, .9 + breathe * .004, .055), onBar = V(s * .375, bar.y, bar.z)
      const fist = loose.lerp(onBar, grip)
      const palm = V().crossVectors(li, al).multiplyScalar(-s).normalize()
      wrist[k] = fist.addScaledVector(al, -GRIP[0]).addScaledVector(palm, -GRIP[1])
      if (flex) wrist[k].lerp(V(s * .36, 1.02, .16), flex)
      frame(al, li, q1); frame(mir(halong, s), mir(hline, s), q0); hq[k] = q1.clone().multiply(q0.clone().invert())
    }
    // lean until straight arms reach
    let lo = 0, hi = 1.5, lean = 0
    const shoulderAt = a => { torso(hip, a, breathe); return child(I.chest, I.uarmL, V()).distanceTo(wrist.L) }
    if (grip > 0 && shoulderAt(0) > armLen * .992) { for (let i = 0; i < 14; i++) { lean = (lo + hi) / 2; if (shoulderAt(lean) > armLen * .992) lo = lean; else hi = lean } }
    torso(hip, lean, breathe)
    for (const k of ['L', 'R']) {
      const s = S[k], [cl, ua, la, ha, ul, ll, ft] = ['clav', 'uarm', 'larm', 'hand', 'uleg', 'lleg', 'foot'].map(b => I[b + k])
      set(cl, child(I.chest, cl, V()), out[I.chest].q)
      out[ua].p.copy(child(cl, ua, V()))
      const a = limb(ua, la, ha, wrist[k], V(s * lerp(.25, .55, grip), .05, -1))
      const rs = V().crossVectors(V().subVectors(rest[la], rest[ua]), V().subVectors(rest[ha], rest[la])).normalize()
      const h = a.hinge.clone(); if (h.dot(V().crossVectors(V().subVectors(a.mid, out[ua].p), V().subVectors(a.end, a.mid))) < 0) h.negate()
      aim(ua, out[ua].p, a.mid, h, rest[la], rs, q2); aim(la, a.mid, a.end, h, rest[ha], rs, q2)
      set(ha, a.end, hq[k])
      out[ul].p.copy(child(0, ul, V()))
      const l = limb(ul, ll, ft, rest[ft], V(s * lerp(.1, .42, crouch), 0, 1))
      const lh = l.hinge.clone(); if (lh.x < 0) lh.negate()
      aim(ul, out[ul].p, l.mid, lh, rest[ll], X, q2); aim(ll, l.mid, l.end, lh, rest[ft], X, q2)
      set(ft, rest[ft], q2.identity())
    }
    kit.follow(out)
    out.forEach((b, i) => { bones[i].position.copy(b.p); bones[i].quaternion.copy(b.q); bones[i].updateMatrixWorld(true) })
    return lean
  }
  const mir = (v, s) => V(v.x * s, v.y, v.z)
  const lerpDir = (a, b, t) => a.normalize().lerp(b.normalize(), t).normalize()
  const pitch = a => new T.Quaternion().setFromAxisAngle(X, a)
  function torso(hip, lean, breathe) {
    set(0, hip, pitch(lean * .82)); set(1, child(0, 1, V()), pitch(lean * .95)); set(2, child(1, 2, V()), pitch(lean * 1.06 - breathe * .012)); set(3, child(2, 3, V()), pitch(lean * .45))
  }
  return { make, skel, pose, rest }
}

// Beanie, collar and shoes. Real shapes, because painted ones look like paint up close.
function makeKit(pos, pos2, part, rest) {
  const cloth = (c, r = .9) => new T.MeshStandardMaterial({ color: new T.Color(...c), roughness: r })
  const box = test => { const b = new T.Box3(), d = V(); let n = 0; for (let i = 0; i < part.length; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (test(x, y, z, part[i])) { b.expandByPoint(V(x, y, z)); d.add(V(pos2[i * 3], pos2[i * 3 + 1], pos2[i * 3 + 2])); n++ } } return { b, d: d.divideScalar(n || 1), c: b.getCenter(V()), s: b.getSize(V()) } }
  const skin = p => p < .5 || (p > 2.5 && p < 4.5)
  // beanie: an egg fitted to the skull, cut on a slope, with a folded cuff
  const top = box((x, y, z, p) => skin(p) && y > 1.69), skull = box((x, y, z, p) => skin(p) && y > 1.66 && Math.abs(x) < .09)
  const cy = 1.655, rx = top.s.x / 2 + .012, rz = skull.s.z / 2 + .011, ry = top.b.max.y - cy + .012
  const dome = new T.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * .5); dome.scale(rx, ry, rz)
  const cuff = new T.LatheGeometry([[.985, .0], [1.05, .003], [1.062, .02], [1.045, .037], [.97, .042]].map(([a, b]) => new T.Vector2(a, b)), 48); cuff.scale(rx, 1, rz)
  // collar: a ribbed ring on the neck opening
  const nk = box((x, y, z, p) => skin(p) && Math.abs(y - 1.5) < .012 && Math.abs(x) < .085)
  const ring = new T.TorusGeometry(1, .13, 8, 44); ring.rotateX(Math.PI / 2); ring.scale(nk.s.x / 2 + .004, .13, nk.s.z / 2 + .004)
  // shoes: cross-sections from heel to toe
  const shoe = s => {
    const f = box((x, y, z, p) => skin(p) && y < .09 && x * s > 0), L = f.s.z + .026, N = 22, M = 20, p = [], c = [], ix = []
    const heel = box((x, y, z, p) => skin(p) && y < .07 && x * s > 0 && z < f.b.min.z + .06).c.x, toe = box((x, y, z, p) => skin(p) && y < .07 && x * s > 0 && z > f.b.max.z - .06).c.x
    for (let i = 0; i <= N; i++) {
      const t = i / N, e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 3.2)), .5)
      const w = e * lerp(.039, .052, T.MathUtils.smoothstep(t, .2, .7)), h = .018 + e * lerp(.1, .044, T.MathUtils.smoothstep(t, .3, .78)), x0 = lerp(heel, toe, t), z0 = f.b.min.z - .013 + L * t
      for (let j = 0; j <= M; j++) {
        const a = -Math.PI / 2 + j / M * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), sole = sa < -.25
        p.push(x0 + Math.sign(ca) * Math.pow(Math.abs(ca), .7) * (w + (sole ? .005 : 0)), sa < 0 ? lerp(.024, .001, Math.pow(-sa, .5)) : .024 + (h - .024) * Math.pow(sa, .85), z0)
        c.push(...(sa < -.02 ? [.86, .44, .008] : [.022, .023, .026]))
        if (i < N && j < M) { const q = i * (M + 1) + j; ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1) }
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g
  }
  const mBeanie = cloth([.03, .031, .034]), mCuff = cloth([.72, .36, .008]), mRing = cloth([.045, .046, .05]), mShoe = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: T.DoubleSide })
  const shoes = [shoe(1), shoe(-1)], worn = []
  const at = V(0, cy, skull.c.z), nkAt = V(0, 1.506, nk.c.z), tilt = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -.16), neckTilt = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), .3)
  return {
    wear(m) {
      const cap = new T.Group(); cap.add(new T.Mesh(dome, mBeanie), new T.Mesh(cuff, mCuff)); const col = new T.Mesh(ring, mRing)
      m.add(cap, col, ...shoes.map(g => new T.Mesh(g, mShoe))); m.traverse(o => { o.castShadow = true; o.frustumCulled = false }); worn.push({ m, cap, col })
    },
    follow(out) {
      for (const { m, cap, col } of worn) {
        const k = m.morphTargetInfluences?.[0] || 0
        cap.position.copy(at).addScaledVector(skull.d, k).sub(rest[3]).applyQuaternion(out[3].q).add(out[3].p); cap.quaternion.copy(out[3].q).multiply(tilt)
        col.position.copy(nkAt).addScaledVector(nk.d, k).sub(rest[2]).applyQuaternion(out[2].q).add(out[2].p); col.quaternion.copy(out[2].q).multiply(neckTilt); col.scale.setScalar(1 + k * .1)
      }
    },
  }
}
