// 所有游戏共用的合成音效：不加载任何音频文件。
let ctx = null, out = null, on = true, last = {};
export const setSound = v => { on = v; };
export function wake() { if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; } try { const A = window.AudioContext || window.webkitAudioContext; ctx = new A(); out = ctx.createGain(); out.gain.value = 0.5; const c = ctx.createDynamicsCompressor(); out.connect(c); c.connect(ctx.destination); } catch { ctx = null; } }
function tone(f, at, len, { type = 'sine', vol = 0.2, to = null, atk = 0.005 } = {}) { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.05); }
const FX = {
  tap: () => tone(620, 0, 0.06, { type: 'triangle', vol: 0.09, to: 480 }),
  pick: () => { tone(520, 0, 0.07, { type: 'triangle', vol: 0.12, to: 760 }); },
  drop: () => tone(560, 0, 0.08, { type: 'triangle', vol: 0.1, to: 340 }),
  coin: () => { tone(988, 0, 0.09, { type: 'square', vol: 0.05 }); tone(1319, 0.07, 0.28, { type: 'square', vol: 0.05 }); },
  sign: () => { tone(392, 0, 0.12, { type: 'triangle', vol: 0.15 }); tone(587, 0.09, 0.2, { type: 'triangle', vol: 0.15 }); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.32, { type: 'triangle', vol: 0.14 })),
  bad: () => { tone(330, 0, 0.16, { type: 'triangle', vol: 0.14 }); tone(247, 0.13, 0.3, { type: 'triangle', vol: 0.14 }); },
  ask: () => { tone(660, 0, 0.12, { vol: 0.14 }); tone(880, 0.12, 0.22, { vol: 0.14 }); },
  bell: () => [[1, 0.42, 4.6], [2, 0.2, 3.4], [2.4, 0.16, 3], [3.01, 0.1, 2.2], [4.2, 0.07, 1.6], [5.4, 0.05, 1]].forEach(([m, v, l]) => tone(262 * m, 0, l, { vol: v, atk: 0.004 })),
};
export function play(name) { if (!on || !ctx || ctx.state !== 'running') return; const n = performance.now(); if (n - (last[name] || 0) < 60) return; last[name] = n; try { FX[name] && FX[name](); } catch {} }
