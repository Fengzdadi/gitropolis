// The band that plays a year in review's music (tune.js has the notes): a handful of voices, all of them made
// here out of plain waves and noise, so there's nothing to download. It's in a file of its own, fetched
// once somebody turns the sound on.
import { tuneOf, playerOf } from './tune.js';

// Every voice, and the way out for all of them. beat: the echo, in seconds; level: how loud it's all played
export function voicesOf(ctx, { beat = 0.3, level = 1, open = 9000 } = {}) {
  const hz = m => 440 * 2 ** ((m - 69) / 12), noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = noise.getChannelData(0);
  let seed = 7; for (let i = 0; i < nd.length; i++) { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; nd[i] = seed / 2147483648; }
  const pulse = d => { const n = 24, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) re[i] = 2 / (i * Math.PI) * Math.sin(Math.PI * i * d); return ctx.createPeriodicWave(re, im); };
  const P25 = pulse(0.25), P50 = pulse(0.5), P12 = pulse(0.125);
  const node = (type, set = {}) => { const n = ctx[`create${type}`](); for (const [k, v] of Object.entries(set)) n[k]?.setValueAtTime ? n[k].value = v : n[k] = v; return n; };
  const out = node('Gain', { gain: 0.62 }), squash = node('DynamicsCompressor', { threshold: -16, ratio: 3, attack: 0.008, release: 0.2, knee: 12 }), limit = node('DynamicsCompressor', { threshold: -3, ratio: 20, attack: 0.001, release: 0.08, knee: 0 });
  const veil = node('BiquadFilter', { type: 'lowpass', frequency: open, Q: 0.3 }), music = node('Gain', { gain: level }), echo = node('Gain', { gain: 1 });
  music.connect(veil).connect(squash).connect(limit).connect(out).connect(ctx.destination);
  // (the echo goes from side to side, and loses its edge as it goes)
  const dl = node('Delay', { delayTime: beat }), dr = node('Delay', { delayTime: beat }), fb = node('Gain', { gain: 0.34 }), lp = node('BiquadFilter', { type: 'lowpass', frequency: 2400 });
  echo.connect(lp).connect(dl).connect(dr).connect(fb).connect(lp); dl.connect(node('StereoPanner', { pan: -0.6 })).connect(music);
  const pr = node('StereoPanner', { pan: 0.6 }); dr.connect(pr).connect(music);
  const voice = (t, len, vol, pan, wet = 0, rel = 0.05, att = 0.004) => { const g = node('Gain', { gain: 0 }), p = node('StereoPanner', { pan }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setTargetAtTime(0, t + Math.max(att, len), rel); g.connect(p); p.connect(music); if (wet) { const w = node('Gain', { gain: wet }); p.connect(w).connect(echo); } return g; };
  const osc = (t, f, to, dst, wave, det = 0) => { const o = ctx.createOscillator(); if (typeof wave === 'string') o.type = wave; else o.setPeriodicWave(wave); o.frequency.value = f; o.detune.value = det; o.connect(dst); o.start(t); o.stop(to); return o; };
  const hiss = (t, to, dst, type, f, Q = 0.7) => { const s = ctx.createBufferSource(), b = node('BiquadFilter', { type, frequency: f, Q }); s.buffer = noise; s.loop = true; s.connect(b).connect(dst); s.start(t, (t * 0.37) % 1.5); s.stop(to); return b; };
  const fall = (g, t, vol, d) => { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d); };
  // a string, plucked: a burst of noise going round and round, losing its edge (each pitch worked out once)
  const plucked = new Map(), pluck = m => plucked.get(m) ?? plucked.set(m, (() => {
    const R = ctx.sampleRate, N = Math.max(2, Math.round(R / hz(m) - 0.5)), b = ctx.createBuffer(1, Math.floor(R * 1.6), R), y = b.getChannelData(0), keep = 0.998 ** Math.max(1, 220 / hz(m));
    let was = 0; for (let i = 0; i < N; i++) y[i] = was = was * 0.45 + nd[i + m * 97] * 0.55;
    for (let i = N; i < y.length; i++) y[i] = 0.5 * (y[i - N] + (i > N ? y[i - N - 1] : 0)) * keep;
    let top = 0; for (const x of y) top = Math.max(top, Math.abs(x)); for (let i = 0; i < y.length; i++) y[i] /= top;
    return { b, rate: hz(m) * (N + 0.5) / R };
  })()).get(m);
  // struck things: a few sines, each dying at its own pace. rows: [times the pitch, how loud, how long]
  const struck = (t, n, vol, wet, rows) => { for (const [k, a, d] of rows) if (hz(n.midi) * k < 14000) { const g = voice(t, d, 0, n.pan, wet, 0.05, 0.003); fall(g, t, vol * a * n.vel, d); osc(t, hz(n.midi) * k, t + d, g, 'sine'); } };
  const shake = (dst, t, to, rate, by) => { const d = node('Gain', { gain: by }); osc(t, rate, to, d, 'sine'); d.connect(dst); };
  const V = {
    // a squeezebox: two reeds a hair apart, and a breath to get going
    reed(t, n) { const g = voice(t, n.len, 0.085 * n.vel, n.pan, 0.25, 0.07, 0.035), f = node('BiquadFilter', { type: 'lowpass', frequency: 2600, Q: 0.6 }); f.connect(g); osc(t, hz(n.midi), t + n.len + 0.5, f, P25, -7); osc(t, hz(n.midi), t + n.len + 0.5, f, 'sawtooth', 7); },
    piano(t, n) { const d = Math.max(0.9, n.len * 1.8); struck(t, n, 0.2, 0.2, [[1, 1, d], [2, 0.42, d * 0.6], [3, 0.2, d * 0.4], [4, 0.1, d * 0.3], [5, 0.06, d * 0.2]]); },
    rhodes(t, n) { const d = Math.max(0.5, n.len * 2); struck(t, n, 0.17, 0.25, [[1, 1, d], [2, 0.18, d * 0.7], [7, 0.07, 0.12]]); },
    vibes(t, n) { const d = Math.max(1, n.len * 2.2), g = voice(t, d, 0, n.pan, 0.35), a = node('Gain', { gain: 0.8 }); fall(g, t, 0.24 * n.vel, d); a.connect(g); shake(a.gain, t, t + d, 5.2, 0.2); osc(t, hz(n.midi), t + d, a, 'sine'); const h = voice(t, 0.3, 0, n.pan, 0.3); fall(h, t, 0.06 * n.vel, 0.35); osc(t, hz(n.midi) * 4, t + 0.36, h, 'sine'); },
    marimba(t, n) { struck(t, n, 0.27, 0.25, [[1, 1, 0.42], [3.93, 0.22, 0.12], [9.2, 0.07, 0.04]]); },
    music(t, n) { struck(t, n, 0.13, 0.45, [[1, 1, 1], [2, 0.3, 0.6], [5.4, 0.16, 0.16]]); },
    organ(t, n) { const g = voice(t, n.len, 0.1 * n.vel, n.pan, 0.25, 0.05, 0.02); osc(t, hz(n.midi), t + n.len + 0.4, g, 'triangle'); const h = node('Gain', { gain: 0.35 }); h.connect(g); osc(t, hz(n.midi) * 2, t + n.len + 0.4, h, 'sine', 4); const o = node('Gain', { gain: 0.05 }); o.connect(g); hiss(t, t + n.len + 0.3, o, 'bandpass', Math.min(9000, hz(n.midi) * 3), 3); },
    string(t, n) { const { b, rate } = pluck(n.midi), s = ctx.createBufferSource(), g = voice(t, Math.max(0.35, n.len * 1.3), 0.2 * n.vel, n.pan, 0.25, 0.09, 0.002); s.buffer = b; s.playbackRate.value = rate; s.connect(g); s.start(t); s.stop(t + Math.min(1.6, Math.max(0.35, n.len * 1.3) + 0.5)); },
    brass(t, n) { const g = voice(t, n.len, 0.12 * n.vel, n.pan, 0.25, 0.06, 0.02), f = node('BiquadFilter', { type: 'lowpass', frequency: 700, Q: 1.2 }); f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(2300, t + 0.07); f.frequency.setTargetAtTime(1300, t + 0.08, 0.15); f.connect(g); for (const d of [-6, 6]) osc(t, hz(n.midi), t + n.len + 0.4, f, 'sawtooth', d); },
    pipe(t, n) { struck(t, n, 0.12, 0.35, [[1, 1, 0.5], [2.76, 0.5, 0.3], [5.4, 0.22, 0.14]]); },
    upright(t, n) { const d = Math.max(0.35, n.len * 1.1), g = voice(t, d, 0, 0, 0, 0.05, 0.004); fall(g, t, 0.46 * n.vel, d); osc(t, hz(n.midi), t + d, g, 'triangle'); const h = voice(t, 0.12, 0, 0); fall(h, t, 0.1 * n.vel, 0.14); osc(t, hz(n.midi) * 3, t + 0.15, h, 'sine'); },
    motor(t, n) { const g = voice(t, n.len * 0.7, 0.26 * n.vel, 0, 0, 0.03, 0.004), f = node('BiquadFilter', { type: 'lowpass', frequency: 520, Q: 2 }); f.connect(g); osc(t, hz(n.midi), t + n.len + 0.2, f, 'sawtooth'); osc(t, hz(n.midi), t + n.len + 0.2, f, 'triangle'); },
    tuba(t, n) { const g = voice(t, n.len * 0.8, 0.32 * n.vel, 0, 0, 0.05, 0.02), f = node('BiquadFilter', { type: 'lowpass', frequency: 480, Q: 0.8 }); osc(t, hz(n.midi), t + n.len + 0.3, g, 'triangle'); f.connect(g); osc(t, hz(n.midi), t + n.len + 0.3, f, P50); },
    thud(t, n) { const g = voice(t, 0.2, 0, 0); fall(g, t, 0.42 * n.vel, 0.2); const o = osc(t, 95, t + 0.21, g, 'sine'); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.07); },
    brush(t, n) { const g = voice(t, 0.12, 0, 0.1, 0.05); g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0005, t); g.gain.linearRampToValueAtTime(0.17 * n.vel, t + 0.018); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.2); hiss(t, t + 0.21, g, 'bandpass', 3600, 0.5); },
    block(t, n) { const g = voice(t, 0.05, 0, 0.3, 0.2), f = n.midi ? 1150 : 880; fall(g, t, 0.24 * n.vel, 0.07); osc(t, f, t + 0.08, g, 'triangle'); },
    anvil(t, n) { for (const [f, a, d] of [[1180, 1, 0.3], [1763, 0.7, 0.22], [2741, 0.5, 0.15], [4120, 0.3, 0.08]]) { const g = voice(t, d, 0, 0.15, 0.2); fall(g, t, 0.075 * a * n.vel, d); osc(t, f, t + d, g, 'triangle'); } V.brush(t, { ...n, vel: n.vel * 0.7 }); },
    dum(t, n) { const g = voice(t, 0.3, 0, -0.1, 0.1); fall(g, t, 0.5 * n.vel, 0.34); const o = osc(t, 120, t + 0.35, g, 'sine'); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(74, t + 0.06); const h = voice(t, 0.02, 0, -0.1); fall(h, t, 0.1 * n.vel, 0.03); hiss(t, t + 0.04, h, 'bandpass', 900, 0.8); },
    tek(t, n) { const g = voice(t, 0.05, 0, 0.2, 0.15), f = n.midi ? 430 : 360; fall(g, t, 0.2 * n.vel, 0.09); osc(t, f, t + 0.1, g, 'triangle'); const h = voice(t, 0.03, 0, 0.2, 0.1); fall(h, t, 0.2 * n.vel, 0.045); hiss(t, t + 0.05, h, 'bandpass', 2900, 0.9); },
    shaker(t, n) { const g = voice(t, 0.05, 0, n.pan); g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0005, t); g.gain.linearRampToValueAtTime(0.11 * n.vel, t + 0.014); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.075); hiss(t, t + 0.08, g, 'bandpass', 6200, 0.9); },
    jingle(t, n) { for (const f of [6300, 7900, 9400]) { const g = voice(t, 0.08, 0, n.pan); fall(g, t, 0.018 * n.vel, 0.1); osc(t, f, t + 0.11, g, 'square'); } },
    ride(t, n) { const g = voice(t, 0.3, 0, n.pan, 0.05); fall(g, t, 0.055 * n.vel, 0.4); hiss(t, t + 0.41, g, 'highpass', 7000); for (const f of [3310, 4730]) { const h = voice(t, 0.2, 0, n.pan); fall(h, t, 0.012 * n.vel, 0.25); osc(t, f, t + 0.26, h, 'square'); } },
    steam(t, n) { const g = voice(t, 0.3, 0, n.pan, 0.2); fall(g, t, 0.1 * n.vel, n.len + 0.1); hiss(t, t + n.len + 0.12, g, 'highpass', 3800); },
    lead(t, n) { const g = voice(t, n.len, 0.15 * n.vel, n.pan, 0.35, 0.06, 0.008), f = node('BiquadFilter', { type: 'lowpass', frequency: 3200, Q: 0.5 }); f.connect(g); const o = osc(t, hz(n.midi), t + n.len + 0.4, f, P25);
      if (n.len > 0.3) shake(o.detune, t + 0.18, t + n.len + 0.4, 5.4, 7); },
    soft(t, n) { const g = voice(t, n.len, 0.13 * n.vel, n.pan, 0.3, 0.09, 0.01); osc(t, hz(n.midi), t + n.len + 0.6, g, 'triangle'); },
    bell(t, n) { const d = Math.max(1.1, n.len * 1.6), g = voice(t, d, 0, n.pan, 0.45); fall(g, t, 0.24 * n.vel, d); osc(t, hz(n.midi), t + d, g, 'triangle'); const h = node('Gain', { gain: 0.22 }); h.connect(g); osc(t, hz(n.midi) * 2, t + d, h, 'sine'); },
    arp(t, n) { const d = 0.17, g = voice(t, d, 0, n.pan, 0.25), f = node('BiquadFilter', { type: 'lowpass', frequency: 2600 }); fall(g, t, 0.13 * n.vel, d); f.connect(g); osc(t, hz(n.midi), t + d, f, P12); },
    plink(t, n) { const d = 0.14, g = voice(t, d, 0, n.pan, 0.4); fall(g, t, 0.12 * n.vel, d); osc(t, hz(n.midi), t + d, g, 'triangle'); const h = node('Gain', { gain: 0.25 }); h.connect(g); osc(t, hz(n.midi), t + d, h, P50); },
    bass(t, n) { const g = voice(t, n.len * 0.85, 0.34 * n.vel, 0, 0, 0.05, 0.006); osc(t, hz(n.midi), t + n.len + 0.4, g, 'triangle'); const h = node('Gain', { gain: 0.16 }), f = node('BiquadFilter', { type: 'lowpass', frequency: 700 }); h.connect(f).connect(g); osc(t, hz(n.midi), t + n.len + 0.4, h, P50); },
    pad(t, n) { const g = voice(t, n.len * 0.94, 0.055 * n.vel, n.pan, 0.2, 0.35, 0.28), f = node('BiquadFilter', { type: 'lowpass', frequency: 1100, Q: 0.4 }); f.connect(g); for (const d of [-7, 6]) osc(t, hz(n.midi), t + n.len + 2, f, 'sawtooth', d); },
    kick(t, n) { const g = voice(t, 0.2, 0, 0); fall(g, t, 0.6 * n.vel, 0.24); const o = osc(t, 130, t + 0.25, g, 'sine'); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.09); },
    snare(t, n) { const g = voice(t, 0.1, 0, 0.05, 0.08); fall(g, t, 0.28 * n.vel, 0.15); hiss(t, t + 0.16, g, 'bandpass', 2300, 0.6); const h = voice(t, 0.1, 0, 0.05); fall(h, t, 0.16 * n.vel, 0.09); osc(t, 190, t + 0.1, h, 'triangle'); },
    clap(t, n) { for (const d of [0, 0.012, 0.026]) { const g = voice(t + d, 0.05, 0, d * 20 - 0.25, 0.2); fall(g, t + d, 0.2 * n.vel, d > 0.02 ? 0.13 : 0.02); hiss(t + d, t + d + 0.14, g, 'bandpass', 1500, 1.1); } },
    hat(t, n) { const g = voice(t, 0.03, 0, n.pan); fall(g, t, 0.12 * n.vel, 0.05); hiss(t, t + 0.06, g, 'highpass', 6500); },
    crash(t, n) { const g = voice(t, 1, 0, 0, 0.1); fall(g, t, 0.13 * n.vel, 1.4); hiss(t, t + 1.4, g, 'highpass', 4200); },
    hammer(t, n) { const g = voice(t, 0.05, 0, n.pan, 0.25); fall(g, t, 0.16 * n.vel, 0.09); osc(t, hz(n.midi), t + 0.1, g, P50); const h = voice(t, 0.03, 0, n.pan); fall(h, t, 0.16 * n.vel, 0.03); hiss(t, t + 0.04, h, 'bandpass', 3000, 1); },
    tick(t, n) { const g = voice(t, 0.03, 0, n.pan, 0.3); fall(g, t, 0.22 * n.vel, 0.05); osc(t, hz(n.midi), t + 0.06, g, 'triangle'); },
    wind(t, n) { const g = voice(t, 0, 0, 0); g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22 * n.vel, t + n.len * 0.45); g.gain.linearRampToValueAtTime(0, t + n.len); const b = hiss(t, t + n.len, g, 'bandpass', 420, 2.2); b.frequency.setValueAtTime(380, t); b.frequency.linearRampToValueAtTime(620, t + n.len * 0.5); b.frequency.linearRampToValueAtTime(360, t + n.len); },
    cricket(t, n) { for (let i = 0; i < 3; i++) { const g = voice(t + i * 0.055, 0.02, 0, n.pan); fall(g, t + i * 0.055, 0.05 * n.vel, 0.035); osc(t + i * 0.055, 4300, t + i * 0.055 + 0.04, g, 'sine'); } },
  };
  return { play: (t, n) => V[n.voice](t, n), names: Object.keys(V), out, veil };
}

// The music for a year (main.js's yearInfo). ctx: made in the click that asked for it, or a phone won't let it
// be heard. follow() is called every frame of the telling with where it is, and has the next notes ready:
//   key, id: the page (as tune.js's) · still: it's stopped · ahead(s): how things will stand s seconds from now
const AHEAD = 0.3; // how far ahead notes are handed over, in seconds: enough for a slow frame or two
export function openMusic(ctx, year) {
  const tune = tuneOf(year), step = playerOf(tune, year), { play, out, veil } = voicesOf(ctx, { beat: tune.step * 3, level: tune.level, open: 2600 }), full = out.gain.value;
  let n = 0, t0 = ctx.currentTime + 0.1, quiet = false, open = 2600, timer = 0;
  // (it fades before it stops, or it'd click. Stopped, its clock stands still too, and it goes on from there)
  function hush(on) {
    if (on === quiet) return;
    quiet = on; clearTimeout(timer);
    if (!on) ctx.resume().catch(() => {}); // (closed before it was let play)
    out.gain.cancelScheduledValues(ctx.currentTime);
    out.gain.setTargetAtTime(on ? 0 : full, ctx.currentTime, 0.04);
    if (on) timer = setTimeout(() => ctx.suspend(), 220);
  }
  const hidden = () => { if (document.hidden) hush(true); }; // (nothing's drawn in a tab that isn't seen, so nobody says how it goes on)
  document.addEventListener('visibilitychange', hidden);
  return {
    hush,
    follow({ key, id, still, ahead }) {
      hush(still);
      if (still || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (t0 + tune.time(n) < now) t0 = now + 0.03 - tune.time(n); // (fallen behind: it picks up here, rather than play it all at once)
      for (let t; (t = t0 + tune.time(n)) < now + AHEAD; n++) {
        const { notes, open: to } = step(n, { key, id, ...ahead(t - now, tune.step) });
        if (to !== open) veil.frequency.setTargetAtTime(open = to, t, 0.25);
        for (const note of notes) play(t, note);
      }
    },
    close() { hush(true); clearTimeout(timer); document.removeEventListener('visibilitychange', hidden); setTimeout(() => ctx.close(), 260); },
  };
}
