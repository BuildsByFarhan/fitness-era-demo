// Small synthesised sounds, off until the visitor asks for them. No audio files.
let ctx = null, on = false, out = null
function tone(f, t, len, vol, type) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.value = f
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len)
  o.connect(g).connect(out); o.start(t); o.stop(t + len)
}
function noise(t, len, vol, freq) {
  const b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3)
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol
  s.connect(f).connect(g).connect(out); s.start(t)
}
export const sound = {
  toggle() {
    try {
      if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination) }
      ctx.resume()
    } catch { return false }
    on = !on
    if (on) this.clank(6)
    return on
  },
  clank(weight) {
    if (!on) return
    const t = ctx.currentTime, k = 1 - weight / 40
    for (const [i, f] of [412, 668, 1093, 1741].entries()) tone(f * (.7 + k * .6), t, .5 - i * .09, .12 / (i + 1), 'triangle')
    noise(t, .22, .9, 420); tone(62, t, .28, .5, 'sine')
  },
  strike() {
    if (!on) return
    const t = ctx.currentTime
    tone(100, t, .18, .05, 'sawtooth'); noise(t, .05, .12, 5000)
  },
}
