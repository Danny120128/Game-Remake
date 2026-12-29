import { render } from 'preact';
import { App } from './ui/app.jsx';
import { G, ui, set, emit, paused, save, checkpoint, disk, valid, go, close, openTeam, narrow, short } from './ui/store.js';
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
  if (ui.screen !== 'game' || G.S.over || G.S.event || ui.modal) return;
  if (!p) { if (ui.staff) return; if (ui.tab) { play('tap'); close(); } return; }
  if (ui.staff) { // 派人时直接点场景里的人也能加减
    if (p.type === 'person') { const b = document.getElementById(`crew-${p.id}`); if (b) b.click(); } return;
  }
  if (p.type === 'person') go('person', p.id); else if (p.type === 'project') openTeam(p.id); else if (p.type === 'board') go('orders'); else if (p.type === 'product') go('products'); else if (p.type === 'gear') go('gear', p.id); else if (p.type === 'hire') go('hire');
}
let hk = ''; const onHover = (pick, x, y) => { const k = pick ? pick.type + (pick.id ?? pick.i) : ''; if (!k && !hk) return; hk = k; if (ui.screen !== 'game') return; if (pick) { ui.hover = { pick, x, y }; emit(); } else set({ hover: null }); };
try { G.scene = new Scene(canvas, { onPick, onHover, calm: ui.calm }); G.scene.instant = true; } catch (e) { console.warn('WebGL 不可用', e); canvas.style.display = 'none'; }

const enter = S => { G.S = S; const sc = G.scene; if (sc) { sc.endBell(); sc.reset(); sc.resetView(); } S.news.length = 0; lastNews = S.nid; ckDay = Math.floor(S.day / 90); set({ screen: 'game', tab: null, page: null, staff: null, modal: null, toasts: [], speed: 1, ipo: 0, hover: null }); layout(); save(); };
const api = {
  narrow,
  start(o) { const S = C.newGame(o); disk.del('ck'); enter(S); if (!disk.get('seen')) set({ modal: 'guide' }); },
  resume() { wake(); const S = disk.get('auto'); if (valid(S)) enter(S); else set({ saved: null }); },
  load(S) { enter(JSON.parse(JSON.stringify(S))); },
  title() { if (G.scene) { G.scene.endBell(); G.scene.reset(); G.scene.resetView(); } demo = C.showcase(); G.S = null; set({ screen: 'title', tab: null, page: null, staff: null, modal: null, ipo: 0, toasts: [], saved: null }); layout(); },
};
let lastNews = 0, ckDay = 0;
function news(S) {
  for (const n of S.news) {
    if (n.id <= lastNews) continue; lastNews = n.id; if (G.scene) G.scene.play(n, S);
    play({ cash: 'coin', money: '', good: 'win', bad: 'bad', people: 'pick', market: 'tap' }[n.type]);
    if (n.type === 'money') continue; // 玩家自己刚点的，不再重复提示
    const now = performance.now(), same = ui.toasts.find(t => t.type === n.type && n.type === 'cash');
    if (same) { same.amount = (same.amount || 0) + (n.amount || 0); same.count = (same.count || 1) + 1; same.text = `${same.count} 笔尾款到账`; same.until = now + 3800; }
    else { ui.toasts.push({ ...n, until: now + (n.type === 'bad' ? 6000 : 3800) }); while (ui.toasts.length > 2) ui.toasts.shift(); }
  }
}
function layout() { // 告诉镜头哪块屏幕没被面板挡住
  const sc = G.scene; if (!sc) return; const n = narrow(), open = ui.tab || ui.staff;
  if (ui.ipo > 0) return;
  if (ui.screen === 'title') sc.setInset(n ? { t: 0, b: window.innerHeight * 0.36, l: 0, r: 0 } : { t: 0, b: 0, l: window.innerWidth * 0.34, r: 0 });
  else if (n) sc.setInset({ t: open ? 76 : 124, l: 0, r: 0, b: open ? window.innerHeight * (ui.staff ? 0.72 : 0.6) : 142 }); else if (short()) sc.setInset({ t: 60, l: 0, r: open ? 404 : 0, b: 62 }); else sc.setInset({ t: 84, l: 0, r: open ? 452 : 0, b: 96 });
}
let sig = '';
const SPEED = [0, 1, 3]; let prev = performance.now(), acc = 0, paint = 0, saveT = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.max(0, Math.min(0.1, (now - prev) / 1000)); prev = now; if (document.hidden) return;
  const S = G.S, run = !paused();
  if (S && run) { acc += dt * SPEED[ui.speed]; while (acc > 0) { const step = Math.min(0.1, acc); C.tick(S, step); acc -= step; if (S.event || S.over) { acc = 0; play(S.over ? 'bad' : 'ask'); emit(); break; } } }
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
  if (/INPUT|TEXTAREA/.test(e.target.tagName) || ui.screen !== 'game') return;
  if (e.key === 'Escape') { if (ui.modal) set({ modal: null }); else if (ui.staff) set({ staff: null }); else if (ui.tab) close(); }
  else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); set({ speed: ui.speed ? 0 : 1 }); }
  else if (e.key === '1' || e.key === '2') set({ speed: +e.key });
});
const boot = hot => { const s = hot && hot.save && valid(hot.save) ? hot.save : disk.get('auto'); ui.saved = valid(s) ? s : null; if (hot && hot.save && ui.saved) enter(ui.saved); layout(); render(<App api={api} />, root); requestAnimationFrame(loop); if (document.fonts) document.fonts.ready.then(() => G.scene && G.scene.redraw()); document.documentElement.classList.add('ready'); };
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => (ui.screen === 'game' && G.S ? { save: G.S } : {}));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
if (window.__TEST__) window.__game = { G, ui, set, C, D, EVENTS, api };
