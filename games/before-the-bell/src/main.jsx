import { render } from 'preact';
import { App } from './ui/app.jsx';
import { G, ui, set, emit, paused, save, checkpoint, disk, valid, slots, freeSlot, go, close, openTeam, narrow, short, flipSpeed, setSpeed, SPEEDS } from './ui/store.js';
import * as C from './sim/core.js';
import * as D from './sim/data.js';
import { EVENTS } from './sim/director.js';
import { Scene } from './scene/scene.js';
import { strike } from './ui/modals.jsx';
import { play, setSound, wake } from '../../../shared/sound.js';

const canvas = document.getElementById('stage'), root = document.getElementById('app');
if (disk.get('calm') == null && matchMedia('(prefers-reduced-motion: reduce)').matches) ui.calm = true;
setSound(ui.sound);
let demo = C.showcase();

function onPick(p) {
  wake(); if (ui.ipo > 0) { if (p && p.type === 'bell') strike(); return; }
  if (ui.screen !== 'game' || G.S.over || G.S.event || ui.modal || ui.coach) return;
  if (!p) { if (ui.staff) return; if (ui.tab) { play('tap'); close(); } return; }
  if (ui.staff) { // 派人时直接点场景里的人也能加减
    if (p.type === 'person') { const b = document.getElementById(`crew-${p.id}`); if (b) b.click(); } return;
  }
  if (p.type === 'person') go('person', p.id); else if (p.type === 'project') openTeam(p.id); else if (p.type === 'board') go('orders'); else if (p.type === 'product') go('products'); else if (p.type === 'gear') go('gear', p.id); else if (p.type === 'hire') go('hire');
}
let hk = ''; const onHover = (pick, x, y) => { const k = pick ? pick.type + (pick.id ?? pick.i) : ''; if (!k && !hk) return; hk = k; if (ui.screen !== 'game') return; if (pick) { ui.hover = { pick, x, y }; emit(); } else set({ hover: null }); };
try { G.scene = new Scene(canvas, { onPick, onHover, calm: ui.calm }); G.scene.instant = true; } catch (e) { console.warn('WebGL 不可用', e); canvas.style.display = 'none'; }

const copy = o => JSON.parse(JSON.stringify(o));
/** 进入一家公司。旧版存档在这里升级，升级不了就留在标题页说明原因。 */
function enter(raw, slot, still) {
  const old = raw.v < C.VERSION, S = C.migrate(raw); if (!S) { set({ screen: 'title' }); return false; }
  G.S = S; const sc = G.scene; if (sc) { sc.endBell(); sc.reset(); sc.resetView(); } C.sweep(S); S.news.length = 0; lastNews = S.nid; ckDay = Math.floor(S.day / 90);
  set({ screen: 'game', slot, tab: null, page: null, staff: null, modal: old ? 'moved' : null, coach: 0, toasts: [], speed: still ? 0 : ui.last, ipo: 0, hover: null, rev: ui.rev + 1 }); S.rev = ui.rev; layout(); save(); return true;
}
const api = {
  narrow,
  start(o) { const i = freeSlot() ?? 0; disk.del('ck' + i); enter(C.newGame(o), i); if ((disk.get('seen') || 0) < 2) set({ coach: 1 }); },
  resume(i) { wake(); const S = slots()[i]; if (S) enter(S, i); },
  /** 破产后回档 */
  back(S) { enter(copy(S), ui.slot); },
  /** 存档码载入：放进空位；没有空位时替换当前这家 */
  take(S, here) { save(); const i = here ? ui.slot : freeSlot() ?? ui.slot; disk.del('ck' + i); return enter(copy(S), i, ui.speed === 0); }, // 本来停着的，载入后也停着
  title() { if (G.S && !G.S.over) save(); if (G.scene) { G.scene.endBell(); G.scene.reset(); G.scene.resetView(); } demo = C.showcase(); G.S = null; set({ screen: 'title', tab: null, page: null, staff: null, modal: null, coach: 0, ipo: 0, toasts: [] }); layout(); },
};
let lastNews = 0, ckDay = 0;
function news(S) {
  for (const n of S.news) {
    if (n.id <= lastNews) continue; lastNews = n.id; if (G.scene) G.scene.play(n, S);
    play({ cash: 'coin', money: '', auto: 'sign', good: 'win', bad: 'bad', people: 'pick', market: 'tap' }[n.type]);
    if (n.type === 'money') continue; // 玩家自己刚点的，不再重复提示
    const now = performance.now(), same = ui.toasts.find(t => t.type === n.type && n.type === 'cash');
    if (same) { same.amount = (same.amount || 0) + (n.amount || 0); same.count = (same.count || 1) + 1; same.text = `${same.count} 笔款项到账`; same.until = now + 3800; }
    else { ui.toasts.push({ ...n, until: now + (n.type === 'bad' ? 6000 : 3800) }); while (ui.toasts.length > 2) ui.toasts.shift(); }
  }
}
function layout() { // 告诉镜头哪块屏幕没被面板挡住
  const sc = G.scene; if (!sc) return; const n = narrow(), open = ui.tab || ui.staff, W = innerWidth, H = innerHeight;
  if (ui.ipo > 0) { sc.setInset({ t: 0, l: 0, r: 0, b: H * 0.24 }); return; }
  if (ui.screen === 'title') sc.setInset(n ? { t: H * 0.02, b: H * 0.44, l: 0, r: 0 } : { t: 0, b: 0, l: W * 0.34, r: 0 });
  else if (n) sc.setInset({ t: open ? 84 : 138, l: 0, r: 0, b: open ? H * (ui.staff ? 0.74 : 0.62) : 150 }); else if (short()) sc.setInset({ t: 58, l: 84, r: open ? 392 : 0, b: 44 }); else sc.setInset({ t: 84, l: 104, r: open ? 452 : 0, b: 76 });
}
let sig = '', prev = performance.now(), acc = 0, paint = 0, saveT = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.max(0, Math.min(0.1, (now - prev) / 1000)); prev = now; if (document.hidden) return;
  const S = G.S, run = !paused();
  if (S && run) { acc += dt * SPEEDS[ui.speed]; while (acc > 0) { const step = Math.min(0.1, acc); C.tick(S, step); acc -= step; if (S.event || S.over) { acc = 0; play(S.over ? 'bad' : 'ask'); save(); emit(); break; } } }
  else if (!S) { for (const P of demo.projects) if (C.progress(P.needs) > 0.96) for (const r in P.needs) P.needs[r].done = P.needs[r].all * 0.06; C.tick(demo, dt * 0.5); demo.event = null; demo.over = null; demo.cash = 9e6; }
  if (S) {
    news(S); const n = ui.toasts.length; ui.toasts = ui.toasts.filter(t => t.until > now); if (n !== ui.toasts.length) emit();
    const ck = Math.floor(S.day / 90); if (ck > ckDay && !S.over && S.cash > 0) { ckDay = ck; checkpoint(); }
    if (run && now - saveT > 5000) { saveT = now; save(); }
  }
  const k = [ui.screen, !!ui.tab, !!ui.staff, ui.ipo > 0].join(); if (k !== sig) { sig = k; layout(); }
  if (G.scene) { G.scene.selected = new Set(ui.staff ? ui.staff.ids : []); G.scene.demo = !S; G.scene.frame(S || demo, dt, run || !S); }
  if (run && now - paint > 220) { paint = now; emit(); }
}
addEventListener('resize', () => { G.scene && G.scene.resize(); layout(); emit(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); prev = performance.now(); }); addEventListener('pagehide', save);
addEventListener('pointerdown', wake, { passive: true });
addEventListener('click', e => { const a = document.activeElement; if (e.detail > 0 && a && a.tagName === 'BUTTON') a.blur(); }); // 鼠标点过的按钮不留焦点，空格才始终是暂停
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName) || ui.screen !== 'game' || G.S.event || G.S.over) return;
  if (e.key === 'Escape') { if (ui.modal) set({ modal: null }); else if (ui.staff && ui.tab) set({ staff: null }); else if (ui.tab || ui.staff) close(); }
  else if (ui.modal || ui.coach || ui.ipo) return;
  else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); play('tap'); flipSpeed(); }
  else if (/^[1-3]$/.test(e.key)) { play('tap'); setSpeed(+e.key); }
});
const boot = hot => { if (hot && hot.save && valid(hot.save)) enter(hot.save, hot.slot || 0); layout(); root.textContent = ''; render(<App api={api} />, root); requestAnimationFrame(loop); if (document.fonts) document.fonts.ready.then(() => G.scene && G.scene.redraw()); document.documentElement.classList.add('ready'); };
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => (ui.screen === 'game' && G.S ? { save: G.S, slot: ui.slot } : {}));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
if (window.__TEST__) window.__game = { G, ui, set, C, D, EVENTS, api, disk };
