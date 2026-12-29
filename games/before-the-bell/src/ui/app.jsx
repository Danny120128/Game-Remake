import { useEffect, useRef, useState } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { G, ui, set, emit, useUI, go, close, thinking, disk, valid } from './store.js';
import { Icon, Meter, yen, signed, dateOf } from './bits.jsx';
import { Orders, Team, Products, Office, Company, stateText } from './panels.jsx';
import { Staffing } from './staffing.jsx';
import { EventBox, Fund, IpoAsk, Bell, Result, Over, Settings, Guide, Title } from './modals.jsx';
import { play } from '../../../../shared/sound.js';

const TABS = [['orders', '项目'], ['team', '团队'], ['products', '产品'], ['office', '办公室'], ['company', '公司']];
const T_ICON = { cash: 'coin', money: 'orders', good: 'star', bad: 'alert', people: 'team', market: 'company' };

function Hud({ S }) {
  const m = C.monthly(S), run = C.runway(S), d = dateOf(S.day), gs = C.goals(S), ok = gs.filter(g => g.ok).length, red = S.cash < 0, trend = Number.isFinite(run) ? Math.min(1, run / 12) : 1;
  const inner = gs.length ? C.sum(gs.map(g => Math.max(0, Math.min(1, g.now / g.need)))) / gs.length : 1;
  return <header class="hud">
    <button type="button" class={`purse ${red ? 'red' : ''}`} onClick={() => go('company')} aria-label="打开公司账目"><b>{yen(S.cash)}</b><span class="cell" aria-hidden="true"><i style={{ width: `${trend * 100}%`, background: run < 2 ? '#E5383B' : run < 4 ? '#F08A00' : '#12A150' }} /></span><small>{Number.isFinite(run) ? `不接单能撑 ${run >= 24 ? '两年以上' : run.toFixed(1) + ' 个月'}` : `固定每月 ${signed(m.net)}`}</small></button>
    <button type="button" class="route" onClick={() => go('company')} aria-label={`阶段：${D.STAGES[S.stage].name}`}>{D.STAGES.map((s, i) => <span key={i} class={i < S.stage ? 'past' : i === S.stage ? 'now' : ''}>{i > 0 && <u><i style={{ width: `${i <= S.stage ? 100 : i === S.stage + 1 ? inner * 100 : 0}%` }} /></u>}<em>{i === 4 ? <Icon n="bell" s={16} w={2.4} /> : i < S.stage ? <Icon n="check" s={13} w={3.4} /> : null}</em><small>{s.short}</small></span>)}</button>
    <div class="time"><time>{thinking() ? '时间已停' : `${d.y} 年 ${d.m} 月 ${d.d} 日`}</time><div class={`speed ${thinking() ? 'held' : ''}`} role="group" aria-label="速度">{[['pause', 0], ['play', 1], ['fast', 2]].map(([ic, v]) => <button type="button" key={v} id={`speed-${v}`} aria-pressed={ui.speed === v} aria-label={['暂停', '正常速度', '快进'][v]} onClick={() => { play('tap'); set({ speed: v }); }}><Icon n={ic} s={18} w={2.6} /></button>)}</div></div>
  </header>;
}
function Next({ S }) {
  // 普通提示要稳定 0.7 秒才换上去，免得闪；紧急的、同一件事只是数字变了的，立刻换
  const cur = useRef(null), wait = useRef(null), [, again] = useState(0), n = C.nextStep(S), now = performance.now(), was = cur.current, k = n && n.id;
  if (!was || !n || k === was.id || n.tone === 'bad' || was.tone === 'bad') { cur.current = n; wait.current = null; }
  else if (!wait.current || wait.current.k !== k) { wait.current = { k, at: now }; setTimeout(() => again(x => x + 1), 720); }
  else if (now - wait.current.at > 700) { cur.current = n; wait.current = null; }
  const step = cur.current;
  if (!step) return null; const run = () => step.act === 'person' ? go('person', step.person, step.want) : step.act === 'project' ? go('project', step.project) : step.act === 'gear' ? go('gear', step.gear) : go(step.act);
  return <div class={`next t-${step.tone}`} key={step.id}><button type="button" id="next" onClick={run}><Icon n={{ bad: 'alert', go: 'flag', tip: 'bell', calm: 'company' }[step.tone]} s={20} w={2.4} /><span>{step.text}</span>{step.tone !== 'tip' && <Icon n="right" s={18} w={2.8} />}</button>{step.tone === 'tip' && <button type="button" class="later" aria-label="先不管，过一阵再提醒" onClick={() => { play('drop'); C.snooze(S, step.id); cur.current = null; emit(); }}><Icon n="close" s={16} w={2.8} /></button>}</div>;
}
function Panel({ S }) {
  const st = ui.staff, tab = ui.tab, body = useRef(null), drag = useRef(null), box = useRef(null), key = tab + JSON.stringify(ui.page && (ui.page.person || ui.page.hire) || '');
  useEffect(() => { if (body.current && !(ui.page && ui.page.gear)) body.current.scrollTop = 0; }, [key]);
  const down = e => { drag.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }, move = e => { if (drag.current != null) box.current.style.transform = `translateY(${Math.max(0, e.clientY - drag.current)}px)`; }, up = e => { if (drag.current == null) return; const d = e.clientY - drag.current; drag.current = null; box.current.style.transform = ''; if (d > 90) { play('tap'); st ? set({ staff: null }) : close(); } };
  if (st) return <aside class="panel tall" ref={box} aria-label="派人"><div class="grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><i /></div><Staffing S={S} st={st} /></aside>;
  const V = { orders: Orders, team: Team, products: Products, office: Office, company: Company }[tab]; if (!V) return null;
  return <aside class="panel" ref={box} aria-label={TABS.find(t => t[0] === tab)[1]}><div class="grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><i /></div><header class="ph"><h2>{TABS.find(t => t[0] === tab)[1]}</h2><button type="button" class="x" aria-label="收起" onClick={() => { play('tap'); close(); }}><Icon n="close" /></button></header><div class="scrolly" ref={body}><V S={S} page={ui.page} /></div></aside>;
}
function Dock({ S }) {
  const badge = { orders: S.orders.length, team: S.staff.filter(p => p.mood < 38).length + C.underpaid(S).length, products: S.products.filter(p => p.fresh < 0.6 && !S.projects.some(x => x.product === p.id)).length, office: 0, company: C.stageReady(S) ? 1 : 0 };
  return <nav class="dock" aria-label="主菜单">{TABS.map(([k, n]) => <button type="button" key={k} id={`tab-${k}`} aria-current={ui.tab === k ? 'page' : null} onClick={() => ui.tab === k && !ui.staff ? (play('tap'), close()) : go(k)}><Icon n={k} s={24} w={2} /><span>{n}</span>{badge[k] > 0 && <i class={k === 'orders' ? '' : 'hot'}>{badge[k]}</i>}</button>)}</nav>;
}
const Toasts = () => <div class="toasts" role="status" aria-live="polite">{ui.toasts.map(t => <button type="button" key={t.id} class={`toast ${t.type}`} onClick={() => t.person && C.person(G.S, t.person) ? go('person', t.person) : t.tab && go(t.tab)}><Icon n={T_ICON[t.type] || 'bell'} s={18} w={2.4} /><span>{t.text}</span>{t.amount ? <b>{signed(t.amount)}</b> : null}</button>)}</div>;
function Hover({ S }) {
  const h = ui.hover; if (!h || !h.pick) return null; const p = h.pick; let t = '', s = '';
  if (p.type === 'person') { const q = C.person(S, p.id); if (!q) return null; t = q.founder ? `${q.name}（创始人）` : q.name; s = stateText(S, q); } else if (p.type === 'project') { const q = S.projects.find(x => x.id === p.id); if (!q) return null; t = q.title; s = '点开换人或冲刺'; } else if (p.type === 'board') { t = '空项目位'; s = '点开接单'; } else if (p.type === 'product') { t = S.products[p.i] ? S.products[p.i].name : '空展台'; } else if (p.type === 'gear') { t = D.GEAR[p.id].levels[S.gear[p.id]].name; s = `${D.GEAR[p.id].what} ${D.GEAR[p.id].fmt(D.GEAR[p.id].levels[S.gear[p.id]].v)}`; } else if (p.type === 'hire') { t = '大门'; s = '去招人'; }
  return <div class="tip" style={{ left: Math.min(h.x + 14, innerWidth - 220), top: h.y + 16 }}><b>{t}</b>{s && <span>{s}</span>}</div>;
}
export function App({ api }) {
  useUI(); const S = G.S;
  if (ui.screen === 'title') return <Title onStart={api.start} onContinue={api.resume} saved={ui.saved} />;
  if (!S) return null;
  if (ui.ipo > 0) return <>{ui.ipo < 5 ? <Bell S={S} /> : <Result S={S} onNew={api.title} />}</>;
  return <div class={`game ${ui.tab || ui.staff ? 'open' : ''} ${ui.staff ? 'staffmode' : ''}`}>
    <Hud S={S} /><Toasts />{!ui.staff && !(ui.tab && api.narrow()) && <Next S={S} />}<Panel S={S} /><Dock S={S} /><Hover S={S} />
    {!G.scene && <p class="nogl">这台设备开不了 3D 画面，用下面的菜单照样能玩。</p>}
    {S.over ? <Over S={S} onNew={api.title} onBack={api.load} /> : S.event ? <EventBox S={S} key={S.event.id + S.day} /> : ui.modal === 'fund' ? <Fund S={S} /> : ui.modal === 'ipo' ? <IpoAsk S={S} /> : ui.modal === 'settings' ? <Settings S={S} onNew={api.title} onLoad={api.load} /> : ui.modal === 'guide' ? <Guide /> : null}
  </div>;
}
