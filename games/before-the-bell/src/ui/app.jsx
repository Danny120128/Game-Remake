import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { G, ui, set, emit, useUI, go, back, close, carryOn, setSpeed, clock, CLOCK, skipping, stopSkip, resumeSkip, dropSkip, openTeam, narrow, touch, A, K } from './store.js';
import { Icon, Btn, Meter, yen, yens, exact, signed, num, dateOf, months } from './bits.jsx';
import { Orders, ReceiptBody, sumOf, stateText } from './panels.jsx';
import { Team } from './team.jsx';
import { Products } from './products.jsx';
import { Office } from './office.jsx';
import { Company } from './company.jsx';
import { Staffing } from './staffing.jsx';
import { EventBox, EventPeek, Fund, Gate, IpoAsk, Bell, Result, Over, Settings, Moved, Guide, Title } from './modals.jsx';
import { CoachHome } from './coach.jsx';
import { BRAND, SEM } from '../design.js';
import { play } from '../../../../shared/sound.js';

const TABS = [['orders', '项目'], ['team', '团队'], ['products', '产品'], ['office', '办公室'], ['company', '公司']];
const T_ICON = { cash: 'coin', money: 'orders', auto: 'orders', good: 'star', bad: 'alert', people: 'team', market: 'company', info: 'clock' };

function Hud({ S }) {
  const run = C.runway(S), d = dateOf(S.day), red = S.cash < 0, trend = Number.isFinite(run) ? Math.min(1, run / 12) : 1, now = clock();
  const p = useMemo(() => C.goalScore(S), [ui.rev, Math.floor(S.day), S.stage, S.step]), inner = S.stage === 3 ? (S.step + p) / 3 : p;
  return <header class="hud">
    <button type="button" class={`purse ${red ? 'red' : ''}`} id="purse" onClick={() => go(A.danger(S) ? 'crisis' : 'money')} aria-label={`现金 ${yen(S.cash)}，${Number.isFinite(run) ? `还能撑 ${months(run)}` : '产品收入够付开支'}，点开看怎么算的`}><b>{yen(S.cash)}</b><small><span class="cell" aria-hidden="true"><i style={{ width: `${trend * 100}%`, background: run < 2 ? SEM.bad : run < 6 ? SEM.warn : SEM.good }} /></span>{red ? '账户是负的' : Number.isFinite(run) ? `还能撑${run < 24 ? ' ' : ''}${months(run)}` : '收入够付开支'}</small></button>
    <div class={`time c-${now}`}><time>{d.y} 年 {d.m} 月 {d.d} 日{now !== 'run' && <em id="clock">{CLOCK[now]}</em>}</time><div class="speed" role="group" aria-label="速度">{[0, 1, 2, 3].map(v => <button type="button" key={v} id={`speed-${v}`} aria-pressed={now === 'skip' ? false : ui.speed === v} aria-label={['暂停', '1 倍速', '2 倍速', '4 倍速'][v]} onClick={() => { play('tap'); setSpeed(v); }}>{v ? `${[0, 1, 2, 4][v]}×` : <Icon n="pause" s={16} w={3} />}</button>)}</div></div>
    <button type="button" class="route" id="route" onClick={() => go('guide')} aria-label={`现在是${D.STAGES[S.stage].name}阶段，点开看创业路线`}>{D.STAGES.map((s, i) => <span key={i} class={i < S.stage ? 'past' : i === S.stage ? 'now' : ''}>{i > 0 && <u><i style={{ width: `${i <= S.stage ? 100 : i === S.stage + 1 ? inner * 100 : 0}%` }} />{i === 4 && S.stage === 3 && [1, 2].map(k => <s key={k} style={{ left: `${k * 33.3}%` }} />)}</u>}<em>{i === 4 ? <Icon n="bell" s={15} w={2.4} /> : i < S.stage ? <Icon n="check" s={12} w={3.4} /> : null}</em><small>{i === 4 && S.stage === 3 ? D.GATES[S.step].name : s.short}</small></span>)}</button>
  </header>;
}

/* ---------- 底部中间：最多一件事 ---------- */
function Next({ S }) {
  // 玩家一动手就立刻重算；只有时间自己走出来的变化才稳定 0.7 秒再换，免得闪
  const cur = useRef(null), wait = useRef(null), rev = useRef(-1); useEffect(() => A.hide, []); const [, again] = useState(0), n = useMemo(() => A.pace(S, A.nextStep(S, { riskOnly: ui.riskOnly })), [ui.rev, Math.floor(S.day * 2), S.gid, ui.riskOnly]), now = performance.now(), was = cur.current, k = n && n.id;
  if (rev.current !== ui.rev || !was || !n || k === was.id || n.tone === 'bad' || was.tone === 'bad') { cur.current = n; wait.current = null; rev.current = ui.rev; }
  else if (!wait.current || wait.current.k !== k) { wait.current = { k, at: now }; setTimeout(() => again(x => x + 1), 720); }
  else if (now - wait.current.at > 700) { cur.current = n; wait.current = null; }
  const step = cur.current; if (!step || (ui.coach && step.tone !== 'bad')) return null;
  const calm = step.id === 'allidle' ? '收起，10 天内不再提' : '收起，一个月内不再给建议', run = () => go(step.act, step.person || step.project || step.order || step.gear, step.want);
  return <div class={`next t-${step.tone}`} key={step.id}><button type="button" id="next" data-id={step.id} onClick={run}><Icon n={{ bad: 'alert', go: 'flag', tip: 'bell' }[step.tone]} s={20} w={2.2} /><span>{step.text}{step.sub && <small>{step.sub}</small>}</span><Icon n="right" s={16} w={2.6} /></button>{step.tone === 'tip' && <button type="button" class="later" id="next-later" aria-label={calm} title={calm} onClick={() => { play('drop'); A.snooze(S, step.id); touch(); }}><Icon n="close" s={16} w={2.6} /></button>}</div>;
}
/** 快进中：过了几天、做到哪，随时能停 */
function SkipBar({ S }) {
  const R = ui.skip, P = S.projects.find(p => p.id === R.pid), pg = P ? C.progress(P.needs) : 1, days = Math.floor(R.day - R.day0);
  return <div class="skipbar" id="skip-bar" role="status"><Icon n="fast" s={20} /><div class="grow"><b>快进到「{R.title}」完成</b><Meter v={pg} max={1} c={BRAND.main} h={6} /><small>过了 {days} 天，做到 {Math.floor(pg * 100)}%</small></div><Btn id="skip-stop" onClick={() => { play('tap'); stopSkip(); }}>停在这里</Btn></div>;
}
const HELD = { event: '来了件要你定的事', red: '账户变成负的了', empty: '没人在做了', long: '已经快进了一年多', hand: '停在这里了', doom: '快清算了', over: '账户没转正，公司清算了' };
/** 快进停下来以后：发生了什么、到了多少钱、接下来能做什么 */
function SkipCard({ S }) {
  const R = ui.skip, q = K.report(R), end = R.state === 'end', main = R.done.find(r => r.id === R.pid), rest = q.done.filter(r => r.id !== R.pid), P = S.projects.find(p => p.id === R.pid), chk = K.check(S, P), room = S.projects.length < C.parallel(S) && C.openOrders(S).length > 0;
  const left = P && P.team.length ? C.forecast(S, P, P.team, P.sprint).days : Infinity;
  const tail = C.sum(rest.map(r => r.rest || 0)), y = (main ? exact : yens)(q.net, tail, ...(R.why === 'doom' ? [S.cash] : []), ...(main ? sumOf(main) : []));
  return <section class={`skipcard ${end ? '' : 'held'}`} id="skip-card" aria-label="快进结果"><header><span class="ok"><Icon n={main ? 'check' : ['red', 'empty', 'doom', 'over'].includes(R.why) ? 'alert' : R.why === 'gone' ? 'close' : 'pause'} s={18} w={3} /></span><h3 class="grow">{main ? `「${R.title}」${R.kind === 'order' ? '交付了' : R.kind === 'update' ? '更新好了' : '上线了'}` : R.why === 'gone' ? `「${R.title}」已经停掉了` : `快进停下：${R.why === 'doom' ? `${Math.max(1, Math.ceil(C.redLeft(S) ?? 0))} 天后清算` : HELD[R.why] || '项目不在了'}`}</h3><button type="button" class="x sm" id="skip-close" aria-label="收起" onClick={() => { play('tap'); dropSkip(); }}><Icon n="close" s={16} /></button></header>
    {main && <ReceiptBody r={main} S={S} y={y} />}
    {R.why === 'doom' && <p class="bad" id="skip-why">账户还欠 {y(-S.cash)}，到期没转正，公司就没了。接着快进不会再拦你。</p>}
    <p>过去 {q.days} 天，现金一共 <b class={q.net < 0 ? 'bad' : 'good'}>{q.net < 0 ? '' : '+'}{y(q.net)}</b>{main && main.kind === 'order' ? '，已经减掉这段时间的开支' : ''}。{rest.length > 0 && `还做完了${rest.slice(0, 2).map(r => `「${r.title}」`).join('、')}${rest.length > 2 ? `等 ${rest.length} 个` : ''}${tail > 0 ? `，尾款 ${y(tail)}` : ''}。`}{q.signed > 0 && `自动接了 ${q.signed} 张新单。`}{!end && P && Number.isFinite(left) ? `「${R.title}」还要约 ${Math.ceil(left)} 天。` : ''}</p>
    <div class="row">{S.over ? null : end ? <>{room && <Btn id="skip-more" onClick={() => go('orders')}>看新订单</Btn>}<Btn kind="main grow" id="skip-go" icon="play" onClick={carryOn}>继续经营</Btn></> : <>{R.why === 'doom' || (P && chk.cash) ? <><Btn id="skip-resume" onClick={resumeSkip}>继续快进</Btn><Btn kind="danger grow" id="skip-money" icon="coin" onClick={() => go('crisis')}>先处理现金</Btn></> : <>{R.why === 'red' && <Btn id="skip-money" onClick={() => go('crisis')}>看账目</Btn>}{P && !chk.ok ? <Btn kind="main grow" id="skip-team" onClick={() => openTeam(P.id)}>去派人</Btn> : <Btn kind="main grow" id="skip-resume" icon="fast" onClick={resumeSkip}>继续快进</Btn>}</>}</>}</div></section>;
}
/** 第一单做完：这笔钱从哪来 */
function FirstCard({ S }) {
  const r = C.receiptOf(S, ui.card.id); if (!r) return null; const shut = () => { play('tap'); set({ card: null }); };
  return <section class="skipcard" id="first-card" role="status"><header><span class="ok"><Icon n="check" s={18} w={3} /></span><h3 class="grow">「{r.title}」交付了</h3><button type="button" class="x sm" aria-label="收起" onClick={shut}><Icon n="close" s={16} /></button></header><ReceiptBody r={r} S={S} /><p class="cap">在「项目 · 在做」里随时能翻看。</p></section>;
}
function Stack({ S }) {
  if (S.event && ui.peek) return <div class="stack peek"><EventPeek S={S} /></div>;
  const open = ui.tab || ui.staff, R = ui.skip, now = clock();
  if (R && R.state === 'run') return <div class="stack"><SkipBar S={S} /></div>;
  if (ui.staff || (open && narrow())) return null;
  return <div class="stack">{R && !open ? <SkipCard S={S} /> : ui.card && !open ? <FirstCard S={S} /> : null}{!(R && !open) && <Next S={S} />}{now === 'off' && !open && !R && !ui.coach && <button type="button" class="btn main resume" id="resume" onClick={carryOn}><Icon n="play" s={18} /><span>继续</span></button>}</div>;
}

/* ---------- 面板 ---------- */
function Panel({ S }) {
  const st = ui.staff, tab = ui.tab, body = useRef(null), drag = useRef(null), box = useRef(null), keep = useRef({}), g = ui.page, key = tab + JSON.stringify(g && [g.person, g.hire, g.doing, g.perks, g.lab, g.live, g.senior] || ''), from = ui.trail[ui.trail.length - 1];
  useEffect(() => { if (body.current && !(g && (g.gear || g.patent || g.open || g.at))) body.current.scrollTop = 0; }, [key]);
  useEffect(() => { if (!st && body.current && keep.current[key]) body.current.scrollTop = keep.current[key]; }, [!!st]); // 派完人回到列表，停在原来的位置
  const down = e => { drag.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }, move = e => { if (drag.current != null) box.current.style.transform = `translateY(${Math.max(0, e.clientY - drag.current)}px)`; }, up = e => { if (drag.current == null) return; const d = e.clientY - drag.current; drag.current = null; box.current.style.transform = ''; if (d > 90) { play('tap'); close(); } };
  const grab = <div class="grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><i /></div>;
  if (st) return <aside class="panel tall" ref={box} aria-label="派人">{grab}<Staffing S={S} st={st} key={st.kind + (st.id || st.job.id)} /></aside>;
  const V = { orders: Orders, team: Team, products: Products, office: Office, company: Company }[tab]; if (!V) return null;
  const name = TABS.find(t => t[0] === tab)[1], show = ui.skip && ui.skip.state !== 'run';
  return <aside class="panel" ref={box} aria-label={name}>{grab}<header class="ph">{from ? <button type="button" class="back" id="panel-back" onClick={back}><Icon n="left" s={18} w={2.6} /><span>回到{from.label}</span></button> : <h2>{name}</h2>}<button type="button" class="x" id="panel-close" aria-label="收起" onClick={() => { play('tap'); close(); }}><Icon n="close" /></button></header><div class="scrolly" ref={body} onScroll={e => { keep.current[key] = e.currentTarget.scrollTop; }}>{show && <SkipCard S={S} />}<V S={S} page={g} /></div></aside>;
}
function Dock({ S }) {
  const old = S.products.filter(p => p.fresh < 0.6 && !S.projects.some(x => x.product === p.id)).length, bad = S.staff.filter(p => p.mood < 34 && !p.founder).length, pay = C.underpaid(S).length;
  const badge = { orders: [C.openOrders(S).length, '张新订单'], team: [bad + pay, '个人要照顾或调薪'], products: [old, '款产品版本旧了'], office: [0], company: [C.stageReady(S) ? 1 : 0, '个阶段达标'] };
  return <nav class="dock" aria-label="主菜单">{TABS.map(([k, n]) => <button type="button" key={k} id={`tab-${k}`} aria-current={ui.tab === k ? 'page' : null} aria-label={badge[k][0] > 0 ? `${n}，${badge[k][0]} ${badge[k][1]}` : n} onClick={() => ui.tab === k && !ui.staff && !ui.trail.length && !(ui.page && ui.page.person) ? (play('tap'), close()) : go(k)}><Icon n={k} s={23} w={1.9} /><span>{n}</span>{badge[k][0] > 0 && <i class={k === 'orders' ? '' : k === 'company' ? 'gold' : 'hot'}>{badge[k][0]}</i>}</button>)}</nav>;
}
const Toasts = () => <div class="toasts" role="status" aria-live="polite">{ui.toasts.map(t => { const to = t.person && C.person(G.S, t.person) ? () => go('person', t.person) : t.tab ? () => go(t.tab) : null; return <button type="button" key={t.id} class={`toast ${t.type}`} disabled={!to} onClick={to}><Icon n={T_ICON[t.type] || 'bell'} s={18} w={2.2} /><span>{t.text}</span>{t.amount ? <b>{signed(t.amount)}</b> : null}</button>; })}</div>;
/** 到账的钱从白板飞到现金栏 */
function Fly() { return <>{ui.fly.map(f => <b class="fly" key={f.id} aria-hidden="true" style={{ left: f.x, top: f.y, '--dx': `${90 - f.x}px`, '--dy': `${34 - f.y}px` }}>{signed(f.amount)}</b>)}</>; }
function Hover({ S }) {
  const h = ui.hover; if (!h || !h.pick) return null; const p = h.pick; let t = '', s = '';
  if (p.type === 'person') { const q = C.person(S, p.id); if (!q) return null; t = q.founder ? `${q.name}（创始人）` : q.name; s = stateText(S, q); } else if (p.type === 'project') { const q = S.projects.find(x => x.id === p.id); if (!q) return null; t = q.title; s = '点开换人或冲刺'; } else if (p.type === 'board') { t = '空项目位'; s = '点开接单'; } else if (p.type === 'product') { const q = S.products[p.i]; t = q ? q.name : '空展台'; s = q ? `${num(q.users)} 人在用` : ''; } else if (p.type === 'gear') { t = D.GEAR[p.id].levels[S.gear[p.id]].name; s = `${D.GEAR[p.id].what} ${D.GEAR[p.id].fmt(D.GEAR[p.id].levels[S.gear[p.id]].v)}`; } else if (p.type === 'hire') { t = '大门'; s = '去招人'; }
  return <div class="tip" style={{ left: Math.min(h.x + 14, innerWidth - 220), top: Math.min(h.y + 16, innerHeight - 60) }}><b>{t}</b>{s && <span>{s}</span>}</div>;
}
export function App({ api }) {
  useUI(); const S = G.S;
  if (ui.screen === 'title') return <Title api={api} />;
  if (!S) return null;
  if (ui.ipo > 0) return <>{ui.ipo < 5 ? <Bell S={S} /> : <Result S={S} onNew={api.title} />}</>;
  const M = { fund: Fund, gate: Gate, ipo: IpoAsk, moved: Moved, guide: Guide }[ui.modal], open = ui.tab || ui.staff;
  return <div class={`game ${open ? 'open' : ''} ${ui.staff ? 'staffmode' : ''} ${skipping() ? 'skipping' : ''} ${S.event && ui.peek ? 'peeking' : ''}`}>
    <Hud S={S} /><Toasts /><Fly /><Stack S={S} /><Panel S={S} /><Dock S={S} /><Hover S={S} />
    {!G.scene && <p class="nogl">这台设备开不了 3D 画面，用菜单照样能玩。</p>}
    {S.over ? <Over S={S} onNew={api.title} onBack={api.back} /> : S.event && !ui.peek ? <EventBox S={S} key={S.event.id + S.day} /> : ui.modal === 'settings' ? <Settings S={S} onTitle={api.title} onLoad={api.take} /> : M ? <M S={S} /> : ui.coach === 1 && !open ? <CoachHome /> : null}
  </div>;
}
