import { useMemo, useState } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { ui, set, act, waiting, jump, close, dropDraft, keepDraft } from './store.js';
import { Icon, Face, Faces, Track, Btn, Stars, Run, yens, gap, num, moodColor, energyColor } from './bits.jsx';
import { Term, Why } from './panels.jsx';
import { inView } from './team.jsx';
import { CoachStaff } from './coach.jsx';
import { play } from '../../../../shared/sound.js';

const leave = () => { keepDraft(); ui.tab ? set({ staff: null }) : close(); }; // 从列表来的回列表，从场景点进来的直接收起
const list = a => a.length > 3 ? `${a.slice(0, 3).join('、')}等 ${a.length} 个人` : a.join('、');

/** 招完人回来：和原来比快了几天、离期限差几天。做不完就直说，不当好消息讲 */
function Came({ r, due }) {
  const N = v => Number.isFinite(v) ? `${Math.ceil(v)} 天` : '做不完', who = list(r.used), bad = due > 0 && !(r.days <= due), lim = due > 0 ? `，期限 ${Math.ceil(due)} 天` : '';
  const text = !r.came.length ? `还没招到新人。${r.mine ? '刚才选的人都还在。' : ''}` : !r.used.length ? `${list(r.came)}来了，不过这件事用不上：${Number.isFinite(r.days) ? '约 ' : ''}${N(r.days)}${lim}` : Number.isFinite(r.days) ? `原来${Number.isFinite(r.was) ? ' ' : ''}${N(r.was)}，加上${who}约 ${N(r.days)}${lim}` : `原来${N(r.was)}，加上${who}还是做不完`;
  return <p class={`news ${bad && r.came.length ? 'bad' : ''}`} id="came" role="status">{text}{!r.came.length ? '' : bad && Number.isFinite(r.days) ? <>，<b>还差 {Math.ceil(r.days - due)} 天</b>。</> : '。'}</p>;
}
/** 从别的项目借人：先写清那边会慢多少，确认了才调 */
function Lend({ r, who, nm, onNo, onYes }) {
  const d = v => Number.isFinite(v) ? `${Math.ceil(v)} 天` : '做不完', late = r.none ? '那边就没人做了' : `原项目从 ${d(r.from)}变成 ${d(r.to)}${r.late ? r.was ? `，从晚 ${r.was} 天变成晚 ${r.late} 天` : `，会晚 ${r.late} 天` : r.P.due && Number.isFinite(r.to) ? '，还赶得上期限' : ''}`;
  return <div class="card note lend" id="lend" ref={inView}><p class="grow">把{nm(who)}从「{r.P.title}」调过来，{late}。</p><Btn id="lend-no" onClick={onNo}>算了</Btn><Btn kind={r.none || r.late > r.was ? 'danger' : 'main'} id="lend-yes" onClick={onYes}>调过来</Btn></div>;
}
/** 派人：点头像就加人减人，完成日、品质、报酬立刻跟着动 */
export function Staffing({ S, st }) {
  const P = st.kind === 'project' ? S.projects.find(p => p.id === st.id) : null, o = st.kind === 'order' ? S.orders.find(x => x.id === st.id) : st.kind === 'product' ? st.job : P, [ask, setAsk] = useState(false), [want, setWant] = useState(null);
  if (!o) return null;
  const up = p => set({ staff: { ...st, touched: true, rec: false, came: null, kept: false, ...p } }), job = P ? { ...P, days: Math.max(1, P.due - S.day) } : o, due = st.kind === 'order' ? o.days : P && P.due ? P.due - S.day : 0, dep = [st.ids.join(), o.id, ui.rev, st.kind], make = st.kind === 'product';
  const f = useMemo(() => C.forecast(S, job, st.ids, st.sprint), [...dep, st.sprint]), gain = useMemo(() => C.sprintGain(S, job, st.ids), dep), why = useMemo(() => st.short ? C.whyNot(S, job) : null, [o.id, ui.rev]);
  const quote = useMemo(() => make ? C.productQuote(S, o, st.ids, st.sprint) : null, [...dep, st.sprint]), plan = quote && quote.plan, cost = quote ? quote.fee : 0;
  const full = !P && S.projects.length >= C.parallel(S), any = st.ids.length > 0, fin = Number.isFinite(f.days), late = due && f.days > due + 0.4, lateN = late && fin ? Math.ceil(f.days - due) : 0, // 晚几天按整天算，和界面上写的天数对得上
     broke = cost > 0 && S.cash < cost;
  const signed = P || { ...o, due: S.day + o.days }, part = o.pay && fin ? C.payParts(S, signed, f.q, lateN ? signed.due + lateN : S.day + f.days) : null, pay = part ? part.total : 0, qm = C.payMul(f.q), deposit = P ? P.paid : o.pay ? C.depositOf(o) : 0;
  const span = Math.max(due || 0, fin ? f.days : 0, 10) * 1.12, x = v => `${Math.min(100, v / span * 100)}%`;
  const lent = st.lent || [], free = [], busy = [], cost2 = useMemo(() => want ? C.lendCost(S, want, lent) : null, [want, ui.rev, lent.join()]); for (const p of S.staff) { const q = C.projectOf(S, p.id); (p.away > 0 || (q && q !== P && !lent.includes(p.id)) ? busy : free).push(p); }
  free.sort((a, b) => (o.needs[b.role] ? 1 : 0) - (o.needs[a.role] ? 1 : 0) || b.skill - a.skill);
  const nm = p => p.founder ? '你' : p.name, crew = st.ids.map(i => C.person(S, i)).filter(Boolean);
  const change = (ids, what, rec = false, mine = lent) => up({ ids, rec, lent: mine.filter(i => ids.includes(i)), delta: { what, from: any ? f.days : null, to: ids.length ? C.forecast(S, job, ids, st.sprint).days : null } });
  const toggle = p => { const on = st.ids.includes(p.id); play(on ? 'drop' : 'pick'); change(on ? st.ids.filter(i => i !== p.id) : [...st.ids, p.id], `${on ? '撤下' : '加了'}${nm(p)}`); };
  const lend = p => { play('pick'); setWant(null); change([...st.ids, p.id], `从「${C.projectOf(S, p.id).title}」调来${nm(p)}`, false, [...lent, p.id]); };
  const rec = () => { const r = C.recommend(S, job, { pool: free.filter(p => !lent.includes(p.id)) }); play('pick'); change(r.ids, '换成推荐阵容', true); };
  const done = () => {
    if (waiting()) return; if (!P) ui.card = null; // 接下一单，第一单的小结就收起
    if (P) { act(() => { C.setTeam(S, P.id, st.ids); P.sprint = st.sprint; }, 'pick'); dropDraft(st); st.touched = false; ui.tab ? set({ staff: null }) : close(); return; }
    const r = act(() => make ? C.startProduct(S, st.job, st.ids, st.sprint) : C.signOrder(S, st.id, st.ids, st.sprint), 'sign'); if (!r) return;
    dropDraft(st); st.touched = false;
    if (ui.coach) set({ coach: 2, staff: null, tab: 'orders', page: { doing: true, at: r.id }, trail: [] }); // 第一单：签完直接看到它在做
    else if (make) set({ staff: null, tab: 'products', page: { lab: true }, trail: [] });
    else if (ui.tab) set({ staff: null }); else set({ staff: null, tab: 'orders', page: { doing: true, at: r.id } });
  };
  const risky = st.kind === 'order' && any && late && fin && part.late > 0; // 会迟到的单：按钮换警示色，把代价写在上面
  const d = st.delta, dt = v => v == null ? '没人做' : Number.isFinite(v) ? `${Math.ceil(v)} 天` : '做不完';
  const yen = yens(...(make ? [cost, ...(any && fin ? [quote.wages] : []), ...(plan ? [o.kind === 'update' ? plan.income : plan.i90, quote.total, ...(o.kind === 'update' ? [Math.max(0, plan.gain)] : [])] : []), ...gap(S, cost)] : [deposit, any && fin ? Math.max(0, pay - deposit) : o.pay - deposit, ...(any && fin ? [part.late, part.quality] : []), ...(P ? [P.paid] : [])]));
  return <div class="staffing">
    <div class="scrolly">
      <header class="row"><Track t={o.track} s={46} /><div class="grow"><h2>{o.title}</h2><p>{st.kind === 'order' ? `${o.client}，${D.TIERS[o.tier].name}` : make ? o.kind === 'update' ? '产品新版本' : `自家产品，${D.TRACKS[o.track].name}` : '调整阵容'}</p></div><button type="button" class="x" id="staff-close" aria-label="返回" onClick={() => { play('tap'); leave(); }}><Icon n="close" /></button></header>
      {o.term && <p class="cap termline"><Term t={o.term} /> {D.TERMS[o.term].what}</p>}
      {st.short && !any && why && <Why S={S} job={job} w={why} st={st} lead />}
      {st.came && <Came r={st.came} due={due} />}
      {st.came && st.came.better && <Btn kind="gold wide swap" id="use-rec" icon="star" onClick={() => { play('pick'); change(st.came.better.ids, '换成推荐阵容', true); }}>换成推荐阵容，约 {Math.ceil(st.came.better.days)} 天</Btn>}
      {st.kept && <p class="news" role="status">接着上次没定下的安排。</p>}
      <div class={`finish ${late ? 'late' : ''}`} id="forecast"><div class="big"><span>{!any ? '还没派人' : fin ? <>约 <b>{Math.ceil(f.days)}</b> 天做完</> : '这样做不完'}</span>{due > 0 && any && fin && <small>{late ? `晚 ${lateN} 天，每晚一天扣 ${o.term === 'rush' ? 4 : 2}%` : `比期限早 ${Math.max(0, Math.floor(due - f.days))} 天`}</small>}</div>
        <div class="line"><i style={{ width: any && fin ? x(f.days) : any ? '100%' : 0 }} />{due > 0 && <span style={{ left: x(due) }}><Icon n="flag" s={20} w={2.6} /><em>期限 {Math.ceil(due)} 天</em></span>}</div></div>
      {d && <p class="delta" role="status">{d.what}：{dt(d.from)} → <b>{dt(d.to)}</b>{f.crowd < 1 ? `，人多了，沟通拖慢 ${Math.round((1 - f.crowd) * 100)}%` : ''}</p>}
      <div class="lanes">{Object.entries(o.needs).map(([r, n]) => { const who = crew.filter(p => p.role === r); return <div key={r} style={{ '--c': D.ROLES[r].color, '--s': D.ROLES[r].soft, '--d': D.ROLES[r].deep }}><b>{D.ROLES[r].name}</b><span class="lane"><i style={{ width: `${n.done / n.all * 100}%` }} /><span class="on">{who.length ? <Faces people={who} s={28} max={7} /> : <em>{any ? '没有对口的人，由别人兼做，慢一些' : '还没派人'}</em>}</span></span><b class="n">{Math.round(n.all - n.done)}</b></div>; })}</div>
      <div class="outs three3">{make ? <>
        <div><span class="k">现在付</span><b>{yen(cost)}</b><small>开发费</small></div><div><span class="k">这段时间的工资</span><b>{any && fin ? yen(quote.wages) : '–'}</b><small>按月照发，不另扣</small></div></>
        : <><div><span class="k">{P ? '已经收了' : '签约就收'}</span><b>{yen(deposit)}</b><small>三成定金</small></div><div><span class="k">做完再收</span><b>{any && fin ? `约 ${yen(Math.max(0, pay - deposit))}` : yen(o.pay - deposit)}</b>{any && fin && part.late > 0 ? <small class="split" id="late-cut"><span class="bad">迟交扣 {yen(part.late)}</span><span>品质{part.quality ? `${part.quality < 0 ? '扣' : '加'} ${yen(Math.abs(part.quality))}` : '不加不减'}</span></small> : <small>{any && fin ? qm >= 1 ? `含品质奖 ${Math.round((qm - 1) * 100)}%` : `品质扣了 ${Math.round((1 - qm) * 100)}%` : '按标价算'}</small>}</div></>}
        <div><span class="k">品质</span><b>{any ? f.q : '–'}</b><small><Stars q={any ? f.q : 0} /></small></div></div>
      {plan && <div class="card planbox" id="plan"><h4>{o.kind === 'update' ? '更新后一年，估计' : '上线后，估计'}</h4><div class="three"><div><span>{o.kind === 'update' ? '用户最多到' : '3 个月时用户'}</span><b>{num(o.kind === 'update' ? plan.peak : plan.u90)}</b></div><div><span>{o.kind === 'update' ? '每月最多收' : '3 个月时每月收'}</span><b>{yen(o.kind === 'update' ? plan.income : plan.i90)}</b></div><div><span>收回总成本</span><b>{!Number.isFinite(plan.back) || plan.back > 12 ? '一年以上' : `约 ${Math.max(1, Math.ceil(plan.back))} 个月`}</b></div></div><p class="cap">总成本约 {yen(quote.total)} ＝ 开发费 {yen(cost)} ＋ {crew.length} 个人 {Math.ceil(f.days)} 天的工资。{o.kind === 'update' ? `一年大约比不更新多收 ${yen(Math.max(0, plan.gain))}。` : ''}这是按现在的行情推的，不保证。{plan.full ? '照这个势头，服务器会先满。' : ''}</p></div>}
      {any && gain.pct > 0 && <p class="cap">{st.sprint ? `冲刺中：${Math.ceil(gain.from)} 天缩到 ${Math.ceil(gain.to)} 天。精力掉得快，品质 −8。` : `开冲刺能从 ${Math.ceil(gain.from)} 天缩到 ${Math.ceil(gain.to)} 天，代价是精力和品质。`}</p>}
      {any && f.crowd < 1 && !d && <p class="cap bad">人多了，沟通拖慢 {Math.round((1 - f.crowd) * 100)}%</p>}
      <div class="crew" id="crew">{free.length > 0 && <button type="button" id="rec-team" class="rec" onClick={rec}><span><Icon n="star" s={26} /></span><b>推荐阵容</b><small>先对口，够用就停</small></button>}{free.map(p => { const on = st.ids.includes(p.id), w = C.outputFor(S, p, o.needs, st.sprint); return <button type="button" key={p.id} id={`crew-${p.id}`} aria-pressed={on} class={on ? 'on' : ''} onClick={() => toggle(p)}><Face p={p} s={46} />{on && <span class="ck"><Icon n="check" s={14} w={3.4} /></span>}<b>{nm(p)}</b><small><i class="dot" style={{ background: D.ROLES[p.role].color }} />{D.ROLES[p.role].name} {Math.round(p.skill)}</small><small>{p.rest ? '在休息' : `${w.own ? '' : '兼做，'}每天 ${w.v.toFixed(1)}`}</small>{lent.includes(p.id) && <small class="from">借来的</small>}<span class="dual"><i style={{ width: `${p.mood}%`, background: moodColor(p.mood) }} /><i style={{ width: `${p.energy}%`, background: energyColor(p.energy) }} /></span></button>; })}
        {busy.map(p => p.away > 0 ? <div key={p.id} class="busy"><Face p={p} s={46} /><b>{nm(p)}</b><small>{p.awayWhy === 'study' ? '在进修' : '在休假'}</small></div> : <button type="button" key={p.id} id={`crew-${p.id}`} class={`busy ${want === p.id ? 'ask' : ''}`} aria-pressed={false} onClick={() => { play('tap'); setWant(want === p.id ? null : p.id); }}><Face p={p} s={46} /><b>{nm(p)}</b><small><i class="dot" style={{ background: D.ROLES[p.role].color }} />{D.ROLES[p.role].name} {Math.round(p.skill)}</small><small>在别的项目</small></button>)}</div>
      {cost2 && <Lend r={cost2} who={C.person(S, want)} nm={nm} onNo={() => { play('tap'); setWant(null); }} onYes={() => lend(C.person(S, want))} />}
      {!free.length && <p class="empty">没人空着。等手上的项目交付，或者点一个在忙的人，看看调过来要付什么代价。</p>}
      {P && (ask ? <div class="card note" ref={inView}><p class="grow">{P.kind === 'order' ? `退回定金 ${yen(P.paid)}，口碑 −${C.dropRep(P)}。做过的部分作废。` : '已经投进去的钱不会退。'}</p><Btn onClick={() => setAsk(false)}>算了</Btn><Btn kind="danger" id="do-drop" onClick={() => { act(() => C.dropProject(S, P.id), 'drop'); dropDraft(st); st.touched = false; leave(); }}>{P.kind === 'order' ? '确定退单' : '确定停掉'}</Btn></div> : <button type="button" class="link" id="drop" onClick={() => setAsk(true)}>{P.kind === 'order' ? '退掉这张单' : '停掉这个项目'}</button>)}
    </div>
    <footer>{ui.coach === 1 && st.kind === 'order' && <CoachStaff who={crew.map(nm)} f={f} fin={fin} late={late} due={due} deposit={deposit} />}
      {full ? <div class="row"><p class="grow">项目位满了（{C.parallel(S)} 个）。交付一个，或升级协作区。</p><Btn onClick={() => jump(o.title, 'gear', 'meet')}>看协作区</Btn></div> : <div class="row"><label class="switch"><input type="checkbox" id="staff-sprint" checked={st.sprint} onChange={() => { play('tap'); up({ sprint: !st.sprint, rec: st.rec, delta: null }); }} /><i /><span>冲刺<small>{any && gain.pct > 0 ? `快 ${gain.pct}%` : '快但累'}</small></span></label><div class="grow go">{cost > 0 && <Run S={S} once={cost} y={yen} />}<Btn kind={risky ? 'danger wide' : 'main wide'} id="confirm-team" disabled={(!any && !P) || broke} onClick={done}>{P ? '就这样安排' : !any ? '先选人' : cost ? broke ? `现金不够，要 ${yen(cost)}` : `开工，现在付 ${yen(cost)}` : risky ? <span class="two"><b>会晚 {lateN} 天，少收 {yen(part.late)}，</b><b>仍然签约</b></span> : `签约，收 ${yen(deposit)} 定金`}</Btn></div></div>}</footer>
  </div>;
}
