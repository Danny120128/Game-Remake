import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { G, ui, set, emit, useUI, go, close, thinking, setSpeed } from './store.js';
import { Icon, yen, signed, dateOf, months } from './bits.jsx';
import { Orders, Team, Products, Office, Company, stateText } from './panels.jsx';
import { Staffing } from './staffing.jsx';
import { EventBox, Fund, Gate, IpoAsk, Bell, Result, Over, Settings, Moved, Title } from './modals.jsx';
import { Coach } from './coach.jsx';
import { SEM } from '../design.js';
import { play } from '../../../../shared/sound.js';

const TABS = [['orders', '项目'], ['team', '团队'], ['products', '产品'], ['office', '办公室'], ['company', '公司']];
const T_ICON = { cash: 'coin', money: 'orders', auto: 'orders', good: 'star', bad: 'alert', people: 'team', market: 'company' };

function Hud({ S }) {
  const m = C.monthly(S), run = C.runway(S), d = dateOf(S.day), red = S.cash < 0, trend = Number.isFinite(run) ? Math.min(1, run / 12) : 1, held = thinking();
  const p = useMemo(() => C.goalScore(S), [ui.rev, Math.floor(S.day), S.stage, S.step]), inner = S.stage === 3 ? (S.step + p) / 3 : p;
  return <header class="hud">
    <button type="button" class={`purse ${red ? 'red' : ''}`} onClick={() => go('company')} aria-label="打开公司账目"><b>{yen(S.cash)}</b><small><span class="cell" aria-hidden="true"><i style={{ width: `${trend * 100}%`, background: run < 2 ? SEM.bad : run < 6 ? SEM.warn : SEM.good }} /></span>{Number.isFinite(run) ? `跑道 ${months(run)}` : `每月净赚 ${yen(m.net)}`}</small></button>
    <div class={`time ${held ? 'held' : ''}`}><time>{d.y} 年 {d.m} 月 {d.d} 日{held && <em>时间停着</em>}</time><div class="speed" role="group" aria-label="速度">{[0, 1, 2, 3].map(v => <button type="button" key={v} id={`speed-${v}`} aria-pressed={ui.speed === v} aria-label={['暂停', '1 倍速', '2 倍速', '4 倍速'][v]} onClick={() => { play('tap'); setSpeed(v); }}>{v ? `${[0, 1, 2, 4][v]}×` : <Icon n="pause" s={16} w={3} />}</button>)}</div></div>
    <button type="button" class="route" onClick={() => go('company')} aria-label={`阶段：${D.STAGES[S.stage].name}`}>{D.STAGES.map((s, i) => <span key={i} class={i < S.stage ? 'past' : i === S.stage ? 'now' : ''}>{i > 0 && <u><i style={{ width: `${i <= S.stage ? 100 : i === S.stage + 1 ? inner * 100 : 0}%` }} />{i === 4 && S.stage === 3 && [1, 2].map(k => <s key={k} style={{ left: `${k * 33.3}%` }} />)}</u>}<em>{i === 4 ? <Icon n="bell" s={15} w={2.4} /> : i < S.stage ? <Icon n="check" s={12} w={3.4} /> : null}</em><small>{i === 4 && S.stage === 3 ? D.GATES[S.step].name : s.short}</small></span>)}</button>
  </header>;
}
function Next({ S }) {
  // 玩家一动手就立刻重算；只有时间自己走出来的变化才稳定 0.7 秒再换，免得闪
  const cur = useRef(null), wait = useRef(null), rev = useRef(-1), [, again] = useState(0), n = useMemo(() => C.nextStep(S), [ui.rev, Math.floor(S.day * 2), S.gid]), now = performance.now(), was = cur.current, k = n && n.id;
  if (rev.current !== ui.rev || !was || !n || k === was.id || n.tone === 'bad' || was.tone === 'bad') { cur.current = n; wait.current = null; rev.current = ui.rev; }
  else if (!wait.current || wait.current.k !== k) { wait.current = { k, at: now }; setTimeout(() => again(x => x + 1), 720); }
  else if (now - wait.current.at > 700) { cur.current = n; wait.current = null; }
  const step = cur.current;
  if (!step) return null; const run = () => step.act === 'person' ? go('person', step.person, step.want) : step.act === 'project' ? go('project', step.project) : step.act === 'gear' ? go('gear', step.gear) : go(step.act);
  return <div class={`next t-${step.tone}`} key={step.id}><button type="button" id="next" onClick={run}><Icon n={{ bad: 'alert', go: 'flag', tip: 'bell', calm: 'company' }[step.tone]} s={20} w={2.2} /><span>{step.text}</span>{step.tone !== 'tip' && <Icon n="right" s={16} w={2.6} />}</button>{step.tone === 'tip' && <button type="button" class="later" aria-label="先不管，过一阵再提醒" onClick={() => { play('drop'); C.snooze(S, step.id); ui.rev++; emit(); }}><Icon n="close" s={16} w={2.6} /></button>}</div>;
}
function Panel({ S }) {
  const st = ui.staff, tab = ui.tab, body = useRef(null), drag = useRef(null), box = useRef(null), keep = useRef({}), key = tab + JSON.stringify(ui.page && [ui.page.person, ui.page.hire, ui.page.doing] || '');
  useEffect(() => { if (body.current && !(ui.page && (ui.page.gear || ui.page.patent))) body.current.scrollTop = 0; }, [key]);
  useEffect(() => { if (!st && body.current && keep.current[key]) body.current.scrollTop = keep.current[key]; }, [!!st]); // 派完人回到列表，停在原来的位置
  const down = e => { drag.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }, move = e => { if (drag.current != null) box.current.style.transform = `translateY(${Math.max(0, e.clientY - drag.current)}px)`; }, up = e => { if (drag.current == null) return; const d = e.clientY - drag.current; drag.current = null; box.current.style.transform = ''; if (d > 90) { play('tap'); st && tab ? set({ staff: null }) : close(); } };
  if (st) return <aside class="panel tall" ref={box} aria-label="派人"><div class="grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><i /></div><Staffing S={S} st={st} key={st.kind + st.id} /></aside>;
  const V = { orders: Orders, team: Team, products: Products, office: Office, company: Company }[tab]; if (!V) return null;
  return <aside class="panel" ref={box} aria-label={TABS.find(t => t[0] === tab)[1]}><div class="grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><i /></div><header class="ph"><h2>{TABS.find(t => t[0] === tab)[1]}</h2><button type="button" class="x" id="panel-close" aria-label="收起" onClick={() => { play('tap'); close(); }}><Icon n="close" /></button></header><div class="scrolly" ref={body} onScroll={e => { keep.current[key] = e.currentTarget.scrollTop; }}><V S={S} page={ui.page} /></div></aside>;
}
function Dock({ S }) {
  const badge = { orders: C.openOrders(S).length, team: S.staff.filter(p => p.mood < 38).length + C.underpaid(S).length, products: S.products.filter(p => p.fresh < 0.6 && !S.projects.some(x => x.product === p.id)).length, office: 0, company: C.stageReady(S) ? 1 : 0 };
  return <nav class="dock" aria-label="主菜单">{TABS.map(([k, n]) => <button type="button" key={k} id={`tab-${k}`} aria-current={ui.tab === k ? 'page' : null} onClick={() => ui.tab === k && !ui.staff ? (play('tap'), close()) : go(k)}><Icon n={k} s={23} w={1.9} /><span>{n}</span>{badge[k] > 0 && <i class={k === 'orders' ? '' : 'hot'}>{badge[k]}</i>}</button>)}</nav>;
}
const Toasts = () => <div class="toasts" role="status" aria-live="polite">{ui.toasts.map(t => <button type="button" key={t.id} class={`toast ${t.type}`} onClick={() => t.person && C.person(G.S, t.person) ? go('person', t.person) : t.tab && go(t.tab)}><Icon n={T_ICON[t.type] || 'bell'} s={18} w={2.2} /><span>{t.text}</span>{t.amount ? <b>{signed(t.amount)}</b> : null}</button>)}</div>;
function Hover({ S }) {
  const h = ui.hover; if (!h || !h.pick) return null; const p = h.pick; let t = '', s = '';
  if (p.type === 'person') { const q = C.person(S, p.id); if (!q) return null; t = q.founder ? `${q.name}（创始人）` : q.name; s = stateText(S, q); } else if (p.type === 'project') { const q = S.projects.find(x => x.id === p.id); if (!q) return null; t = q.title; s = '点开换人或冲刺'; } else if (p.type === 'board') { t = '空项目位'; s = '点开接单'; } else if (p.type === 'product') { t = S.products[p.i] ? S.products[p.i].name : '空展台'; } else if (p.type === 'gear') { t = D.GEAR[p.id].levels[S.gear[p.id]].name; s = `${D.GEAR[p.id].what} ${D.GEAR[p.id].fmt(D.GEAR[p.id].levels[S.gear[p.id]].v)}`; } else if (p.type === 'hire') { t = '大门'; s = '去招人'; }
  return <div class="tip" style={{ left: Math.min(h.x + 14, innerWidth - 220), top: h.y + 16 }}><b>{t}</b>{s && <span>{s}</span>}</div>;
}
export function App({ api }) {
  useUI(); const S = G.S;
  if (ui.screen === 'title') return <Title api={api} />;
  if (!S) return null;
  if (ui.ipo > 0) return <>{ui.ipo < 5 ? <Bell S={S} /> : <Result S={S} onNew={api.title} />}</>;
  const M = { fund: Fund, gate: Gate, ipo: IpoAsk, moved: Moved }[ui.modal];
  return <div class={`game ${ui.tab || ui.staff ? 'open' : ''} ${ui.staff ? 'staffmode' : ''}`}>
    <Hud S={S} /><Toasts />{!ui.staff && !ui.coach && !(ui.tab && api.narrow()) && <Next S={S} />}<Panel S={S} /><Dock S={S} /><Hover S={S} />
    {!G.scene && <p class="nogl">这台设备开不了 3D 画面，用菜单照样能玩。</p>}
    {S.over ? <Over S={S} onNew={api.title} onBack={api.back} /> : S.event ? <EventBox S={S} key={S.event.id + S.day} /> : ui.modal === 'settings' ? <Settings S={S} onTitle={api.title} onLoad={api.take} /> : M ? <M S={S} /> : ui.coach ? <Coach S={S} /> : null}
  </div>;
}
