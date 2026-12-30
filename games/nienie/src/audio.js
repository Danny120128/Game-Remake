// 声音：全部用 Web Audio 现场合成，不下载任何音频文件。
// 每一下都带随机变化（音高、长短、颗粒），连续捏也听不出是同一个声音在重复。
let ctx = null, master = null, noise = null, vol = 0.8, live = 0, buzzOn = true, lastBuzz = 0;
const MAX = 60, R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
export const isIOS = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
/** 安卓支持震动；iPhone 的网页不支持，不假装有 */
export const canBuzz = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && !isIOS;

export function setVolume(v) { vol = clamp(v, 0, 1); if (master) master.gain.setTargetAtTime(vol * vol * 0.95, ctx.currentTime, 0.03); }
export function setBuzz(v) { buzzOn = v; }
export function buzz(ms) { if (!canBuzz || !buzzOn) return; const n = performance.now(); if (n - lastBuzz < 70) return; lastBuzz = n; try { navigator.vibrate(ms); } catch {} }
export const running = () => !!ctx && ctx.state === 'running';

/** 第一次触摸时创建并解锁（iPhone 要在用户手势里才能出声） */
export function unlock() {
  try {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      ctx = new A({ latencyHint: 'interactive' }); master = ctx.createGain(); master.gain.value = vol * vol * 0.95;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.002; comp.release.value = 0.15; master.connect(comp); comp.connect(ctx.destination);
      const len = ctx.sampleRate * 2; noise = ctx.createBuffer(1, len, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
  } catch { /* 没有声音也能玩 */ }
}
// 从后台切回来、来电打断之后恢复
if (typeof document !== 'undefined') {
  const back = () => { if (ctx && !document.hidden && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  document.addEventListener('visibilitychange', back); window.addEventListener('pageshow', back); window.addEventListener('focus', back);
}

/* ---------- 基本零件 ---------- */
function bus(pan) { if (!ctx.createStereoPanner) return master; const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -0.85, 0.85); p.connect(master); return p; }
const ok = (need = 1) => ctx && ctx.state === 'running' && vol > 0.001 && live + need <= MAX;
function done(n) { live++; n.onended = () => { live--; }; }
/** 一小段滤波噪声 */
function hiss(at, dur, { f = 2000, q = 1, type = 'bandpass', g = 0.2, pan = 0, atk = 0.001, to = null, out = null }) {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), v = ctx.createGain(), t = ctx.currentTime + at; s.buffer = noise; s.playbackRate.value = R(0.85, 1.15);
  fl.type = type; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur); fl.Q.value = q;
  v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + atk); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(v); v.connect(out || bus(pan)); s.start(t, R(0, 1.8), dur + 0.05); done(s);
}
/** 一个衰减的音 */
function tone(at, f, dur, { type = 'sine', g = 0.2, to = null, pan = 0, atk = 0.002, out = null }) {
  const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + atk); v.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(v); v.connect(out || bus(pan)); o.start(t); o.stop(t + dur + 0.05); done(o);
}

/* ---------- 五类声音 ---------- */
/** 轻敲：「咚」。S 是这款壳的声音参数，v 是力度 0～1 */
export function knock(S, pan, v = 1) {
  if (!ok(4)) return; const f = S.knock * R(0.9, 1.1), o = bus(pan), d = R(0.08, 0.13) * (S.thick > 1 ? 1.25 : 1);
  tone(0, f, d, { g: 0.3 * v, to: f * R(0.86, 0.94), out: o }); tone(0, f * R(2.5, 2.9), d * 0.45, { type: 'triangle', g: 0.07 * v * S.bright, out: o });
  hiss(0, R(0.005, 0.009), { f: S.crack * R(0.8, 1.1), q: 1.4, g: 0.2 * v, out: o }); if (S.thick > 2) tone(0, 140, 0.07, { g: 0.16 * v, to: 90, out: o });
}
/** 细裂：壳被压住时细小的吱吱、咔哒 */
export function creak(S, pan, v = 1) {
  if (!ok(2)) return; const o = bus(pan);
  hiss(0, R(0.002, 0.006), { f: S.crack * R(1.1, 2), q: R(3, 8), g: R(0.05, 0.12) * v, out: o });
  if (Math.random() < 0.16) { const f = S.crack * R(0.5, 0.85); tone(R(0, 0.01), f, R(0.03, 0.07), { type: 'triangle', g: 0.025 * v, to: f * R(0.9, 1.15), out: o }); }
}
/** 咔嚓：一片壳裂开。size 越大越响、越低 */
export function snap(S, pan, size = 1) {
  if (!ok(10)) return; const o = bus(pan), v = clamp(0.55 + size * 0.45, 0.4, 1.1), f = S.crack * R(0.8, 1.2) * (1.15 - size * 0.2);
  hiss(0, R(0.01, 0.018), { f: 1800, type: 'highpass', q: 0.7, g: 0.45 * v, out: o });
  hiss(0, R(0.04, 0.075) * (S.thick > 1 ? 1.3 : 1), { f, q: 2.2, g: 0.42 * v, out: o });
  tone(0, f * R(0.45, 0.55), R(0.03, 0.06), { g: 0.1 * v * S.bright, out: o });
  if (S.thick > 1) tone(0, R(150, 190), 0.08, { g: 0.22 * v, to: 85, out: o });
  let t = R(0.008, 0.02); const n = 2 + Math.floor(Math.random() * 5);
  for (let i = 0; i < n; i++) { hiss(t, R(0.002, 0.005), { f: S.crack * R(0.8, 2.2), q: R(2, 6), g: 0.16 * v * (1 - i / n) * R(0.5, 1), out: o }); t += R(0.008, 0.035) * (1 + i * 0.3); }
}
/** 碎片落到桌上 */
export function tick(S, pan, v = 1) { if (!ok(2)) return; const o = bus(pan); hiss(0, R(0.002, 0.005), { f: R(2500, 6000) * (S.thick > 2 ? 0.6 : 1), q: R(2, 5), g: 0.1 * v, out: o }); if (Math.random() < 0.5) tone(0, R(2800, 5200) * (S.thick > 2 ? 0.5 : 1), R(0.015, 0.03), { g: 0.02 * v, out: o }); }
/** 碎片沙沙：蹭碎壳、碎壳混在软泥里 */
export function rustle(pan, v = 1) { if (!ok(1)) return; hiss(0, R(0.015, 0.045), { f: R(2000, 6500), q: R(0.6, 1.4), g: 0.05 * v, atk: 0.004, pan }); }
/** 出沙：细密的沙粒声 */
export function sand(pan, v = 1) { if (!ok(1)) return; hiss(0, R(0.002, 0.006), { f: R(3500, 9000), type: 'highpass', q: 0.7, g: R(0.02, 0.06) * v, pan }); }
/** 软泥：低沉、湿润的挤压声 */
export function squish(pan, v = 1, wet = 0) {
  if (!ok(3)) return; const up = Math.random() < 0.5, a = R(260, 420), b = R(700, 1300);
  hiss(0, R(0.06, 0.14), { f: up ? a : b, to: up ? b : a, type: wet > 0.3 ? 'bandpass' : 'lowpass', q: wet > 0.3 ? R(2, 4) : 0.8, g: 0.2 * v, atk: 0.012, pan });
  if (Math.random() < 0.18 + wet * 0.4) { const f = R(110, 220); tone(R(0, 0.04), f, R(0.04, 0.08), { g: 0.08 * v, to: f * R(0.5, 0.7), pan }); }
}
/** 爆浆：「噗叽」 */
export function splat(pan, v = 1) {
  if (!ok(8)) return; const o = bus(pan);
  tone(0, R(240, 300), 0.16, { g: 0.34 * v, to: R(50, 65), out: o, atk: 0.004 }); hiss(0, 0.13, { f: 1400, to: 220, type: 'lowpass', q: 1.2, g: 0.32 * v, out: o, atk: 0.003 });
  for (let i = 0; i < 4; i++) { const f = R(130, 260); tone(R(0.03, 0.2), f, R(0.03, 0.06), { g: 0.08 * v, to: f * 0.55, out: o }); }
}
/** 液滴落桌 */
export function drip(pan, v = 1) { if (!ok(2)) return; const f = R(500, 900); tone(0, f, 0.05, { g: 0.06 * v, to: f * 1.6, pan }); hiss(0, 0.02, { f: 900, type: 'lowpass', g: 0.05 * v, pan }); }
/** 按碎桌上的碎片 */
export function crunch(S, pan, v = 1) { if (!ok(8)) return; const o = bus(pan); let t = 0; for (let i = 0; i < 5; i++) { hiss(t, R(0.003, 0.008), { f: S.crack * R(0.7, 1.8), q: R(1.5, 4), g: R(0.12, 0.25) * v, out: o }); t += R(0.006, 0.025); } hiss(0, 0.06, { f: 3000, q: 0.7, g: 0.06 * v, atk: 0.005, out: o }); }
/** 界面按钮 */
export function pop() { if (!ok(1)) return; tone(0, R(620, 680), 0.06, { g: 0.06, to: 900 }); }

/** 连续的声音按「每秒多少颗」撒出去：creak、rustle、squish、sand */
const acc = { creak: 0, rustle: 0, squish: 0, sand: 0 };
export function drive(dt, rate, S, pan, wet = 0) {
  if (!running()) return;
  for (const k in acc) {
    acc[k] += (rate[k] || 0) * dt * R(0.6, 1.4); let guard = 0;
    while (acc[k] >= 1 && guard++ < 6) { acc[k] -= 1; const p = pan + R(-0.08, 0.08); if (k === 'creak') creak(S, p, Math.min(1, 0.5 + (rate.creak || 0) / 40)); else if (k === 'rustle') rustle(p); else if (k === 'squish') squish(p, Math.min(1, 0.4 + (rate.squish || 0) / 14), wet); else sand(p); }
    if (acc[k] > 3) acc[k] = 0;
  }
}
