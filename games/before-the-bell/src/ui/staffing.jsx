import { useMemo, useState } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { ui, set, act, jump, close, dropDraft, keepDraft } from './store.js';
import { Icon, Face, Faces, Track, Btn, Stars, Run, yen, yuan, num, moodColor, energyColor } from './bits.jsx';
import { Term, Why } from './panels.jsx';
import { CoachStaff } from './coach.jsx';
import { play } from '../../../../shared/sound.js';

const leave = () => { keepDraft(); ui.tab ? set({ staff: null }) : close(); }; // 从列表来的回列表，从场景点进来的直接收起
const list = a => a.length > 3 ? `${a.slice(0, 3).join('、')}等 ${a.length} 个人` : a.join('、');

/** 派人：点头像就加人减人，完成日、品质、报酬立刻跟着动 */
export function Staffing({ S, st }) {
  const P = st.kind === 'project' ? S.projects.find(p => p.id === st.id) : null, o = st.kind === 'order' ? S.orders.find(x => x.id === st.id) : st.kind === 'product' ? st.job : P, [ask, setAsk] = useState(false);
  if (!o) return null;
  const up = p => set({ staff: { ...st, touched: true, came: null, kept: false, ...p } }), job = P ? { ...P, days: Math.max(1, P.due - S.day) } : o, due = st.kind === 'order' ? o.days : P && P.due ? P.due - S.day : 0, dep = [st.ids.join(), o.id, ui.rev, st.kind], make = st.kind === 'product';
  const f = useMemo(() => C.forecast(S, job, st.ids, st.sprint), [...dep, st.sprint]), gain = useMemo(() => C.sprintGain(S, job, st.ids), dep), why = useMemo(() => st.short ? C.whyNot(S, job) : null, [o.id, ui.rev]);
  const quote = useMemo(() => make ? C.productQuote(S, o, st.ids, st.sprint) : null, [...dep, st.sprint]), plan = quote && quote.plan, cost = quote ? quote.fee : 0;
  const full = !P && S.projects.length >= C.parallel(S), any = st.ids.length > 0, fin = Number.isFinite(f.days), late = due && f.days > due + 0.4, broke = cost > 0 && S.cash < cost;
  const signed = P || { ...o, due: S.day + o.days }, pay = o.pay && fin ? C.payTotal(S, signed, f.q, S.day + f.days) : 0, qm = C.payMul(f.q), deposit = P ? P.paid : o.pay ? C.depositOf(o) : 0;
  const span = Math.max(due || 0, fin ? f.days : 0, 10) * 1.12, x = v => `${Math.min(100, v / span * 100)}%`;
  const free = [], busy = []; for (const p of S.staff) { const q = C.projectOf(S, p.id); (p.away > 0 || (q && q !== P) ? busy : free).push(p); }
  free.sort((a, b) => (o.needs[b.role] ? 1 : 0) - (o.needs[a.role] ? 1 : 0) || b.skill - a.skill);
  const nm = p => p.founder ? '你' : p.name, crew = st.ids.map(i => C.person(S, i)).filter(Boolean);
  const change = (ids, what) => up({ ids, delta: { what, from: any ? f.days : null, to: ids.length ? C.forecast(S, job, ids, st.sprint).days : null } });
  const toggle = p => { const on = st.ids.includes(p.id); play(on ? 'drop' : 'pick'); change(on ? st.ids.filter(i => i !== p.id) : [...st.ids, p.id], `${on ? '撤下' : '加了'}${nm(p)}`); };
  const rec = () => { const r = C.recommend(S, job, { pool: free.slice() }); play('pick'); change(r.ids, '换成推荐阵容'); };
  const done = () => {
    if (P) { act(() => { C.setTeam(S, P.id, st.ids); P.sprint = st.sprint; }, 'pick'); dropDraft(st); st.touched = false; ui.tab ? set({ staff: null }) : close(); return; }
    const r = act(() => make ? C.startProduct(S, st.job, st.ids, st.sprint) : C.signOrder(S, st.id, st.ids, st.sprint), 'sign'); if (!r) return;
    dropDraft(st); st.touched = false;
    if (ui.coach) set({ coach: 2, staff: null, tab: 'orders', page: { doing: true, at: r.id }, trail: [] }); // 第一单：签完直接看到它在做
    else if (make) set({ staff: null, tab: 'products', page: { lab: true }, trail: [] });
    else if (ui.tab) set({ staff: null }); else set({ staff: null, tab: 'orders', page: { doing: true, at: r.id } });
  };
  const d = st.delta, dt = v => v == null ? '没人做' : Number.isFinite(v) ? `${Math.ceil(v)} 天` : '做不完';
  return <div class="staffing">
    <div class="scrolly">
      <header class="row"><Track t={o.track} s={46} /><div class="grow"><h2>{o.title}</h2><p>{st.kind === 'order' ? `${o.client}，${D.TIERS[o.tier].name}` : make ? o.kind === 'update' ? '产品新版本' : `自家产品，${D.TRACKS[o.track].name}` : '调整阵容'}</p></div><button type="button" class="x" id="staff-close" aria-label="返回" onClick={() => { play('tap'); leave(); }}><Icon n="close" /></button></header>
      {o.term && <p class="cap termline"><Term t={o.term} /> {D.TERMS[o.term].what}</p>}
      {st.short && !any && why && <Why S={S} job={job} w={why} st={st} />}
      {st.came && <p class="news" role="status">{st.came.length ? <>{list(st.came)}加进来了：{Number.isFinite(st.from) ? `${Math.ceil(st.from)} 天` : '原来做不完'} → <b>{dt(f.days)}</b>。还没签，看好了再定。</> : '刚才选的人都还在。'}</p>}
      {st.kept && <p class="news" role="status">接着上次没定下的安排。</p>}
      <div class={`finish ${late ? 'late' : ''}`} id="forecast"><div class="big"><span>{!any ? '还没派人' : fin ? <>约 <b>{Math.ceil(f.days)}</b> 天做完</> : '这样做不完'}</span>{due > 0 && any && fin && <small>{late ? `晚 ${Math.ceil(f.days - due)} 天，每晚一天扣 ${o.term === 'rush' ? 4 : 2}%` : `比期限早 ${Math.max(0, Math.floor(due - f.days))} 天`}</small>}</div>
        <div class="line"><i style={{ width: any && fin ? x(f.days) : any ? '100%' : 0 }} />{due > 0 && <span style={{ left: x(due) }}><Icon n="flag" s={20} w={2.6} /><em>期限 {Math.ceil(due)} 天</em></span>}</div></div>
      {d && <p class="delta" role="status">{d.what}：{dt(d.from)} → <b>{dt(d.to)}</b>{f.crowd < 1 ? `，人多了，沟通拖慢 ${Math.round((1 - f.crowd) * 100)}%` : ''}</p>}
      <div class="lanes">{Object.entries(o.needs).map(([r, n]) => { const who = crew.filter(p => p.role === r); return <div key={r} style={{ '--c': D.ROLES[r].color, '--s': D.ROLES[r].soft, '--d': D.ROLES[r].deep }}><b>{D.ROLES[r].name}</b><span class="lane"><i style={{ width: `${n.done / n.all * 100}%` }} /><span class="on">{who.length ? <Faces people={who} s={28} max={7} /> : <em>{any ? '没有对口的人，由别人兼做，慢一些' : '还没派人'}</em>}</span></span><b class="n">{Math.round(n.all - n.done)}</b></div>; })}</div>
      <div class="outs three3">{make ? <>
        <div><span class="k">现在付</span><b>{yen(cost)}</b><small>开发费</small></div><div><span class="k">这段时间的工资</span><b>{any && fin ? yen(quote.wages) : '–'}</b><small>按月照发，不另扣</small></div></>
        : <><div><span class="k">{P ? '已经收了' : '签约就收'}</span><b>{yen(deposit)}</b><small>三成定金</small></div><div><span class="k">做完再收</span><b>{any && fin ? `约 ${yen(Math.max(0, pay - deposit))}` : yen(o.pay - deposit)}</b><small>{any && fin ? qm >= 1 ? `含品质奖 ${Math.round((qm - 1) * 100)}%` : `品质扣了 ${Math.round((1 - qm) * 100)}%` : '按标价算'}</small></div></>}
        <div><span class="k">品质</span><b>{any ? f.q : '–'}</b><small><Stars q={any ? f.q : 0} /></small></div></div>
      {plan && <div class="card planbox" id="plan"><h4>{o.kind === 'update' ? '更新后一年，估计' : '上线后，估计'}</h4><div class="three"><div><span>{o.kind === 'update' ? '用户最多到' : '3 个月时用户'}</span><b>{num(o.kind === 'update' ? plan.peak : plan.u90)}</b></div><div><span>{o.kind === 'update' ? '每月最多收' : '3 个月时每月收'}</span><b>{yen(o.kind === 'update' ? plan.income : plan.i90)}</b></div><div><span>收回总成本</span><b>{!Number.isFinite(plan.back) || plan.back > 12 ? '一年以上' : `约 ${Math.max(1, Math.ceil(plan.back))} 个月`}</b></div></div><p class="cap">总成本约 {yen(quote.total)} ＝ 开发费 {yen(cost)} ＋ {crew.length} 个人 {Math.ceil(f.days)} 天的工资。{o.kind === 'update' ? `一年大约比不更新多收 ${yen(Math.max(0, plan.gain))}。` : ''}这是按现在的行情推的，不保证。{plan.full ? '照这个势头，服务器会先满。' : ''}</p></div>}
      {any && gain.pct > 0 && <p class="cap">{st.sprint ? `冲刺中：${Math.ceil(gain.from)} 天缩到 ${Math.ceil(gain.to)} 天。精力掉得快，品质 −8。` : `开冲刺能从 ${Math.ceil(gain.from)} 天缩到 ${Math.ceil(gain.to)} 天，代价是精力和品质。`}</p>}
      {any && f.crowd < 1 && !d && <p class="cap bad">人多了，沟通拖慢 {Math.round((1 - f.crowd) * 100)}%</p>}
      <div class="crew" id="crew">{free.length > 0 && <button type="button" id="rec-team" class="rec" onClick={rec}><span><Icon n="star" s={26} /></span><b>推荐阵容</b><small>先对口，够用就停</small></button>}{free.map(p => { const on = st.ids.includes(p.id), use = !!o.needs[p.role]; return <button type="button" key={p.id} id={`crew-${p.id}`} aria-pressed={on} class={on ? 'on' : ''} onClick={() => toggle(p)}><Face p={p} s={46} />{on && <span class="ck"><Icon n="check" s={14} w={3.4} /></span>}<b>{nm(p)}</b><small><i class="dot" style={{ background: D.ROLES[p.role].color }} />{D.ROLES[p.role].name} {Math.round(p.skill)}</small><small>{p.rest ? '在休息' : use || p.founder ? `每天 ${C.outputOf(S, p, st.sprint).toFixed(1)}` : '只能打下手'}</small><span class="dual"><i style={{ width: `${p.mood}%`, background: moodColor(p.mood) }} /><i style={{ width: `${p.energy}%`, background: energyColor(p.energy) }} /></span></button>; })}
        {busy.map(p => <div key={p.id} class="busy"><Face p={p} s={46} /><b>{nm(p)}</b><small>{p.away > 0 ? '不在公司' : '在别的项目'}</small></div>)}</div>
      {!free.length && <p class="empty">所有人都在忙，等手上的项目交付。</p>}
      {P && (ask ? <div class="card note"><p class="grow">{P.kind === 'order' ? `退回定金 ${yen(P.paid)}，口碑 −${C.dropRep(P)}。做过的部分作废。` : '已经投进去的钱不会退。'}</p><Btn onClick={() => setAsk(false)}>算了</Btn><Btn kind="danger" id="do-drop" onClick={() => { act(() => C.dropProject(S, P.id), 'drop'); dropDraft(st); st.touched = false; leave(); }}>{P.kind === 'order' ? '确定退单' : '确定停掉'}</Btn></div> : <button type="button" class="link" id="drop" onClick={() => setAsk(true)}>{P.kind === 'order' ? '退掉这张单' : '停掉这个项目'}</button>)}
    </div>
    <footer>{ui.coach === 1 && st.kind === 'order' && <CoachStaff who={crew.map(nm)} f={f} fin={fin} late={late} due={due} deposit={deposit} />}
      {full ? <div class="row"><p class="grow">项目位满了（{C.parallel(S)} 个）。交付一个，或升级协作区。</p><Btn onClick={() => jump(o.title, 'gear', 'meet')}>看协作区</Btn></div> : <div class="row"><label class="switch"><input type="checkbox" id="staff-sprint" checked={st.sprint} onChange={() => { play('tap'); up({ sprint: !st.sprint, delta: null }); }} /><i /><span>冲刺<small>{any && gain.pct > 0 ? `快 ${gain.pct}%` : '快但累'}</small></span></label><div class="grow go">{cost > 0 && <Run S={S} once={cost} />}<Btn kind="main wide" id="confirm-team" disabled={(!any && !P) || broke} onClick={done}>{P ? '就这样安排' : !any ? '先选人' : cost ? broke ? `现金不够，要 ${yen(cost)}` : `开工，现在付 ${yen(cost)}` : `签约，收 ${ui.coach ? yuan(deposit) : yen(deposit)} 定金`}</Btn></div></div>}</footer>
  </div>;
}
