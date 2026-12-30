import { render } from 'preact';
import { App } from './ui/app.jsx';
import * as UI from './ui/store.js';
import * as C from './sim/core.js';
import * as D from './sim/data.js';
import { EVENTS } from './sim/director.js';
import { Scene } from './scene/scene.js';
import { strike } from './ui/modals.jsx';
import { play, setSound, wake } from '../../../shared/sound.js';

const { G, ui, set, emit, paused, skipping, save, checkpoint, disk, valid, slots, freeSlot, go, close, openTeam, narrow, short, flipSpeed, setSpeed, SPEEDS, K } = UI;
const canvas = document.getElementById('stage'), root = document.getElementById('app');
if (disk.get('calm') == null && matchMedia('(prefers-reduced-motion: reduce)').matches) ui.calm = true;
setSound(ui.sound);
let demo = C.showcase();

function onPick(p) {
  wake(); if (ui.ipo > 0) { if (p && p.type === 'bell') strike(); return; }
  if (ui.screen !== 'game' || G.S.over || (G.S.event && !ui.peek) || ui.modal || skipping()) return;
  if (!p) { if (ui.staff) return; if (ui.tab) { play('tap'); close(); } return; }
  if (ui.staff) { // 派人时直接点场景里的人也能加减
    if (p.type === 'person') { const b = document.getElementById(`crew-${p.id}`); if (b) b.click(); } return;
  }
  if (p.type === 'person') go('person', p.id); else if (p.type === 'project') openTeam(p.id); else if (p.type === 'board') go('orders'); else if (p.type === 'product') go('products'); else if (p.type === 'gear') go('gear', p.id); else if (p.type === 'hire') go('hire');
}
let hk = ''; const onHover = (pick, x, y) => { const k = pick ? pick.type + (pick.id ?? pick.i) : ''; if (!k && !hk) return; hk = k; if (ui.screen !== 'game') return; if (pick) { ui.hover = { pick, x, y }; emit(); } else set({ hover: null }); };
try { G.scene = new Scene(canvas, { onPick, onHover, calm: ui.calm }); G.scene.instant = true; } catch (e) { console.warn('WebGL 不可用', e); canvas.style.display = 'none'; }

const copy = o => JSON.parse(JSON.stringify(o)), CLEAN = { tab: null, page: null, staff: null, modal: null, coach: 0, ipo: 0, toasts: [], skip: null, trail: [], errand: null, card: null, fly: [], hover: null, peek: false };
/** 进入一家公司。时间先停着，等玩家按「继续」。旧版存档在这里升级，升级不了就留在标题页。 */
function enter(raw, slot) {
  const from = raw.v, S = C.migrate(raw); if (!S) { set({ screen: 'title' }); return false; }
  G.S = S; const sc = G.scene; if (sc) { sc.endBell(); sc.reset(); sc.resetView(); } UI.forget(); S.news.length = 0; lastNews = S.nid; marks(S); acc = 0;
  set({ ...CLEAN, screen: 'game', slot, speed: 0, modal: from < C.VERSION ? 'moved' : null, from, rev: ui.rev + 1 }); S.rev = ui.rev; layout(); save(); if (S.cash > 0 && !S.over && !UI.checkpoints().some(c => valid(c) && c.gid === S.gid)) checkpoint('stage'); return true;
}
const api = {
  narrow,
  start(o) { const i = freeSlot() ?? 0; disk.del('ck' + i); enter(C.newGame(o), i); if ((disk.get('seen') || 0) < UI.SEEN) set({ coach: 1 }); },
  resume(i) { wake(); const S = slots()[i]; if (S) enter(S, i); },
  /** 把旧版页面的存档复制一份进来，原来那份一个字都不改 */
  adopt(k) { wake(); const i = freeSlot(), x = UI.oldSaves().find(x => x.k === k); if (i == null || !x) return; if (enter(copy(x.S), i)) disk.set('ck' + i, copy((x.ck || []).filter(valid))); },
  /** 破产后回档 */
  back(S) { enter(copy(S), ui.slot); },
  /** 存档码载入：放进空位；没有空位时替换当前这家 */
  take(S, here) { save(); const i = here ? ui.slot : freeSlot() ?? ui.slot; disk.del('ck' + i); return enter(copy(S), i); },
  title() { if (G.S && !G.S.over) save(); if (G.scene) { G.scene.endBell(); G.scene.reset(); G.scene.resetView(); } demo = C.showcase(); G.S = null; set({ ...CLEAN, screen: 'title' }); layout(); },
};
let lastNews = 0, ckStage = 0, ckRed = false; const marks = S => { ckStage = S.stage; ckRed = S.redSince != null; };
const MERGE = { cash: n => `${n} 笔款项到账`, people: n => `${n} 条团队动态`, auto: n => `自动接了 ${n} 张单`, market: n => `${n} 条行情变化` }, WHERE = { cash: 'doing', people: 'team', auto: 'doing', market: 'orders' };
function news(S) {
  const quick = !!(ui.skip && ui.skip.fresh); // 快进里的消息都汇总在小结里，不再一条条弹
  for (const n of S.news) {
    if (n.id <= lastNews) continue; lastNews = n.id; if (G.scene) G.scene.play(n, S, S.stat); if (quick) continue;
    play({ cash: 'coin', money: '', auto: 'sign', good: 'win', bad: 'bad', people: 'pick', market: 'tap' }[n.type]);
    if (n.type === 'money') continue; // 玩家自己刚点的，不再重复提示
    const now = performance.now();
    if (n.fx === 'deliver' && n.amount > 0 && G.scene && !ui.calm) { const at = G.scene.boardAt(n.slot ?? 0); if (at) ui.fly.push({ id: n.id, amount: n.amount, ...at, until: now + 1300 }); }
    if (n.fx === 'deliver' && S.stat.delivered === 1) { ui.card = { id: S.receipts[0].id }; continue; } // 第一次交付：就地给一张小结，不打断
    const same = MERGE[n.type] && ui.toasts.find(t => t.type === n.type);
    if (same) { same.amount = (same.amount || 0) + (n.amount || 0); same.count = (same.count || 1) + 1; same.text = MERGE[n.type](same.count); same.person = null; same.tab = WHERE[n.type]; same.until = now + 3800; }
    else { ui.toasts.push({ ...n, tab: n.tab || WHERE[n.type], until: now + (n.type === 'bad' ? 6000 : 3800) }); while (ui.toasts.length > 2) ui.toasts.shift(); }
  }
  if (ui.skip) ui.skip.fresh = false;
}
function layout() { // 告诉镜头哪块屏幕没被面板挡住：宽屏的菜单和面板都在右边
  const sc = G.scene; if (!sc) return; const n = narrow(), open = (ui.tab || ui.staff) && !(n && skipping()), W = innerWidth, H = innerHeight;
  if (ui.ipo > 0) { sc.setInset({ t: 0, l: 0, r: 0, b: H * 0.24 }); return; }
  if (ui.screen === 'title') sc.setInset(n ? { t: H * 0.02, b: H * 0.5, l: 0, r: 0 } : { t: 0, b: 0, l: W * 0.36, r: 0 });
  else if (n) sc.setInset({ t: open ? 84 : 138, l: 0, r: 0, b: open ? H * (ui.staff ? 0.74 : 0.62) : 150 }); else if (short()) sc.setInset({ t: 58, l: 0, r: open ? 456 : 78, b: 44 }); else sc.setInset({ t: 84, l: 8, r: open ? 536 : 104, b: 76 });
}
let sig = '', prev = performance.now(), acc = 0, paint = 0, saveT = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.max(0, Math.min(0.1, (now - prev) / 1000)); prev = now; if (document.hidden) return;
  const S = G.S, run = !paused(), fast = !!S && skipping();
  // 固定步长：不管帧率高低、是等着还是快进，同一段日子算出来的结果都一样
  if (S && run) { acc += dt * SPEEDS[ui.speed]; while (acc >= K.STEP) { C.tick(S, K.STEP); acc -= K.STEP; if (S.event || S.over) { acc = 0; play(S.over ? 'bad' : 'ask'); save(); emit(); break; } } }
  else if (fast) {
    const R = ui.skip; R.fresh = true; K.go(S, R, ui.calm ? 120 : Math.ceil(dt * 260), 9);
    if (R.state !== 'run') { acc = 0; play(S.over || R.why === 'red' ? 'bad' : S.event ? 'ask' : R.why === 'done' ? (R.kind === 'order' ? 'coin' : 'win') : 'tap'); UI.endSkip(); }
  } else if (!S) { for (const P of demo.projects) if (C.progress(P.needs) > 0.96) for (const r in P.needs) P.needs[r].done = P.needs[r].all * 0.06; C.tick(demo, dt * 0.5); demo.event = null; demo.over = null; demo.cash = 9e6; }
  if (S) {
    news(S); const n = ui.toasts.length + ui.fly.length; ui.toasts = ui.toasts.filter(t => t.until > now); if (ui.fly.length) ui.fly = ui.fly.filter(f => f.until > now); if (n !== ui.toasts.length + ui.fly.length) emit();
    const red = S.redSince != null; if (!S.over && !ui.ipo && (S.stage !== ckStage || (red && !ckRed))) checkpoint(S.stage !== ckStage ? 'stage' : 'red'); if (!ui.ipo) marks(S); // 进入新阶段、账户变负时各留一个存档点
    if (run && now - saveT > 5000) { saveT = now; save(); }
  }
  const k = [ui.screen, !!ui.tab, !!ui.staff, ui.ipo > 0, skipping()].join(); if (k !== sig) { sig = k; layout(); }
  if (G.scene) { G.scene.selected = new Set(ui.staff ? ui.staff.ids : []); G.scene.demo = !S; G.scene.frame(S || demo, dt, run || fast || !S, !!S && !ui.ipo && UI.clock() === 'off'); }
  if ((run || fast) && now - paint > (fast ? 90 : 220)) { paint = now; emit(); }
}
addEventListener('resize', () => { G.scene && G.scene.resize(); layout(); emit(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (skipping()) UI.stopSkip(); save(); } prev = performance.now(); }); addEventListener('pagehide', save);
addEventListener('pointerdown', wake, { passive: true });
addEventListener('click', e => { const a = document.activeElement; if (e.detail > 0 && a && a.tagName === 'BUTTON') a.blur(); }); // 鼠标点过的按钮不留焦点，空格才始终是暂停
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName) || ui.screen !== 'game' || (G.S.event && !ui.peek) || G.S.over) return;
  if (skipping()) { if (e.key === 'Escape' || e.code === 'Space') { e.preventDefault(); UI.stopSkip(); } return; }
  if (e.key === 'Escape') { if (ui.modal) set({ modal: null }); else if (ui.staff && ui.tab) { UI.keepDraft(); set({ staff: null }); } else if (ui.trail.length) UI.back(); else if (ui.tab === 'team' && ui.page && ui.page.person) { play('tap'); if (G.scene) G.scene.focus = null; set({ page: null }); } else if (ui.tab || ui.staff) close(); }
  else if (ui.modal || ui.ipo || G.S.event) return;
  else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); play('tap'); flipSpeed(); }
  else if (/^[1-3]$/.test(e.key)) { play('tap'); setSpeed(+e.key); }
});
const boot = hot => { if (hot && hot.save && valid(hot.save)) enter(hot.save, hot.slot || 0); layout(); root.textContent = ''; render(<App api={api} />, root); requestAnimationFrame(loop); if (document.fonts) document.fonts.ready.then(() => G.scene && G.scene.redraw()); document.documentElement.classList.add('ready'); };
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => (ui.screen === 'game' && G.S ? { save: G.S, slot: ui.slot } : {}));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
if (window.__TEST__) window.__game = { G, ui, set, C, D, A: UI.A, K, EVENTS, api, disk, UI };
