import { useMemo, useState } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { ui, set, act, go, close } from './store.js';
import { Icon, Face, Faces, Track, Btn, Stars, Run, yen, num, moodColor, energyColor } from './bits.jsx';
import { Term, Why } from './panels.jsx';
import { play } from '../../../../shared/sound.js';

const doneBack = () => ui.tab ? set({ staff: null }) : close(); // 从列表来的回列表，从场景点进来的直接收起

/** 派人：点头像就加人减人，完成日、品质、报酬立刻跟着动 */
export function Staffing({ S, st }) {
  const P = st.kind === 'project' ? S.projects.find(p => p.id === st.id) : null, o = st.kind === 'order' ? S.orders.find(x => x.id === st.id) : st.kind === 'product' ? st.job : P, [ask, setAsk] = useState(false);
  if (!o) return null;
  const up = p => set({ staff: { ...st, ...p } }), job = P ? { ...P, days: Math.max(1, P.due - S.day) } : o, due = st.kind === 'order' ? o.days : P && P.due ? P.due - S.day : 0, dep = [st.ids.join(), o.id, ui.rev, st.kind];
  const f = useMemo(() => C.forecast(S, job, st.ids, st.sprint), [...dep, st.sprint]), gain = useMemo(() => C.sprintGain(S, job, st.ids), dep), why = useMemo(() => st.short ? C.whyNot(S, job) : null, [o.id, ui.rev]);
  const full = !P && S.projects.length >= C.parallel(S), any = st.ids.length > 0, fin = Number.isFinite(f.days), late = due && f.days > due + 0.4, cost = st.kind === 'product' ? C.productCost(S, o) : 0;
  const plan = useMemo(() => o.pay || !any || !fin ? null : C.productPlan(S, o, f.q, f.days, st.ids), [...dep, st.sprint]);
  const signed = P || { ...o, due: S.day + o.days }, pay = o.pay && fin ? C.payTotal(S, signed, f.q, S.day + f.days) : 0, qm = C.payMul(f.q);
  const span = Math.max(due || 0, fin ? f.days : 0, 10) * 1.12, x = v => `${Math.min(100, v / span * 100)}%`;
  const free = [], busy = []; for (const p of S.staff) { const q = C.projectOf(S, p.id); (p.away > 0 || (q && q !== P) ? busy : free).push(p); }
  free.sort((a, b) => (o.needs[b.role] ? 1 : 0) - (o.needs[a.role] ? 1 : 0) || b.skill - a.skill);
  const toggle = p => { const on = st.ids.includes(p.id); play(on ? 'drop' : 'pick'); up({ ids: on ? st.ids.filter(i => i !== p.id) : [...st.ids, p.id] }); };
  const rec = () => { const r = C.recommend(S, job, { pool: free.slice() }); play('pick'); up({ ids: r.ids }); };
  const done = () => {
    if (P) { act(() => { C.setTeam(S, P.id, st.ids); P.sprint = st.sprint; }, 'pick'); doneBack(); return; }
    const r = act(() => st.kind === 'order' ? C.signOrder(S, st.id, st.ids, st.sprint) : C.startProduct(S, st.job, st.ids, st.sprint), 'sign'); if (r) { if (ui.coach) set({ coach: 3 }); doneBack(); }
  };
  const lateStep = o.term === 'rush' ? 4 : 2;
  return <div class="staffing">
    <div class="scrolly">
      <header class="row"><Track t={o.track} s={46} /><div class="grow"><h2>{o.title}</h2><p>{st.kind === 'order' ? `${o.client}，${D.TIERS[o.tier].name}` : st.kind === 'product' ? o.kind === 'update' ? '产品新版本' : `自家产品，${D.TRACKS[o.track].name}` : '调整阵容'}</p></div><button type="button" class="x" id="staff-close" aria-label="关闭" onClick={() => { play('tap'); doneBack(); }}><Icon n="close" /></button></header>
      {o.term && <p class="cap termline"><Term t={o.term} /> {D.TERMS[o.term].what}</p>}
      {st.short && !any && why && <Why S={S} job={job} w={why} />}
      <div class={`finish ${late ? 'late' : ''}`} id="forecast"><div class="big"><span>{!any ? st.short ? '也可以先派几个人看看' : '点下面的头像派人' : fin ? <>约 <b>{Math.ceil(f.days)}</b> 天做完</> : '这样做不完'}</span>{due > 0 && any && fin && <small>{late ? `晚 ${Math.ceil(f.days - due)} 天，每晚一天扣 ${lateStep}%` : `比期限早 ${Math.max(0, Math.floor(due - f.days))} 天`}</small>}</div>
        <div class="line"><i style={{ width: any && fin ? x(f.days) : any ? '100%' : 0 }} />{due > 0 && <span style={{ left: x(due) }}><Icon n="flag" s={20} w={2.6} /><em>期限 {Math.ceil(due)} 天</em></span>}</div></div>
      <div class="lanes">{Object.entries(o.needs).map(([r, n]) => { const who = S.staff.filter(p => st.ids.includes(p.id) && p.role === r); return <div key={r} style={{ '--c': D.ROLES[r].color, '--s': D.ROLES[r].soft, '--d': D.ROLES[r].deep }}><b>{D.ROLES[r].name}</b><span class="lane"><i style={{ width: `${n.done / n.all * 100}%` }} /><span class="on">{who.length ? <Faces people={who} s={28} max={7} /> : <em>{any ? '没有对口的人，由别人兼做，慢一些' : '还没派人'}</em>}</span></span><b class="n">{Math.round(n.all - n.done)}</b></div>; })}</div>
      <div class="outs"><div><span class="k">品质</span><span class="v"><b>{any ? f.q : '–'}</b><Stars q={any ? f.q : 0} /></span></div>{o.pay ? <div><span class="k">预计总价</span><span class="v"><b>{yen(any && fin ? pay : o.pay)}</b><small>{any && fin ? qm >= 1 ? `品质奖 +${Math.round((qm - 1) * 100)}%` : `品质扣 ${Math.round((1 - qm) * 100)}%` : '标价'}</small></span></div> : <div><span class="k">投入</span><span class="v"><b>{cost ? yen(cost) : '已付'}</b><small>另算人力</small></span></div>}</div>
      {plan && <div class="card planbox" id="plan"><h4>{o.kind === 'update' ? '更新后一年' : '上线后大概会这样'}</h4><div class="three"><div><span>{o.kind === 'update' ? '用户最多到' : '3 个月时用户'}</span><b>{num(o.kind === 'update' ? plan.peak : plan.u90)}</b></div><div><span>{o.kind === 'update' ? '每月最多收' : '3 个月时每月收'}</span><b>{yen(o.kind === 'update' ? plan.income : plan.i90)}</b></div><div><span>回本</span><b>{!Number.isFinite(plan.back) || plan.back > 12 ? '一年以上' : `${Math.max(1, Math.ceil(plan.back))} 个月`}</b></div></div><p class="cap">{o.kind === 'update' ? `一年比不更新多收 ${yen(Math.max(0, plan.gain))}。` : `之后最多到 ${num(plan.peak)} 用户，每月 ${yen(plan.income)}。`}连人力一共投入 {yen(plan.cost)}。{plan.full ? '服务器会先满，记得扩容。' : ''}</p></div>}
      {any && gain.pct > 0 && <p class="cap">{st.sprint ? `冲刺中：${Math.ceil(gain.from)} 天缩到 ${Math.ceil(gain.to)} 天，快 ${gain.pct}%。精力掉得快，品质 −8。` : `开冲刺能从 ${Math.ceil(gain.from)} 天缩到 ${Math.ceil(gain.to)} 天，快 ${gain.pct}%。`}{gain.pct < 28 ? '大家精力有限，中途要歇，所以没有完整的 35%。' : ''}</p>}
      {f.crowd < 1 && <p class="cap bad">人多了，沟通拖慢 {Math.round((1 - f.crowd) * 100)}%</p>}
      <div class="crew">{free.length > 0 && <button type="button" id="rec-team" class="rec" onClick={rec}><span><Icon n="star" s={26} /></span><b>推荐阵容</b><small>先对口，够用就停</small></button>}{free.map(p => { const on = st.ids.includes(p.id), use = !!o.needs[p.role]; return <button type="button" key={p.id} id={`crew-${p.id}`} aria-pressed={on} class={on ? 'on' : ''} onClick={() => toggle(p)}><Face p={p} s={46} />{on && <span class="ck"><Icon n="check" s={14} w={3.4} /></span>}<b>{p.founder ? '你' : p.name}</b><small><i class="dot" style={{ background: D.ROLES[p.role].color }} />{D.ROLES[p.role].name} {Math.round(p.skill)}</small><small>{p.rest ? '在休息' : use || p.founder ? `每天 ${C.outputOf(S, p, st.sprint).toFixed(1)}` : '只能打下手'}</small><span class="dual"><i style={{ width: `${p.mood}%`, background: moodColor(p.mood) }} /><i style={{ width: `${p.energy}%`, background: energyColor(p.energy) }} /></span></button>; })}
        {busy.map(p => <div key={p.id} class="busy"><Face p={p} s={46} /><b>{p.founder ? '你' : p.name}</b><small>{p.away > 0 ? '不在公司' : '在别的项目'}</small></div>)}</div>
      {!free.length && <p class="empty">所有人都在忙，等手上的项目交付。</p>}
      {P && (ask ? <div class="card note"><p class="grow">{P.kind === 'order' ? `退回定金 ${yen(P.paid)}，口碑 −${C.dropRep(P)}。做过的部分作废。` : '已经投进去的钱不会退。'}</p><Btn onClick={() => setAsk(false)}>算了</Btn><Btn kind="danger" id="do-drop" onClick={() => { act(() => C.dropProject(S, P.id), 'drop'); doneBack(); }}>{P.kind === 'order' ? '确定退单' : '确定停掉'}</Btn></div> : <button type="button" class="link" id="drop" onClick={() => setAsk(true)}>{P.kind === 'order' ? '退掉这张单' : '停掉这个项目'}</button>)}
    </div>
    <footer>{full ? <><p class="grow">项目位满了（{C.parallel(S)} 个）。交付一个，或升级协作区。</p><Btn onClick={() => go('gear', 'meet')}>看协作区</Btn></> : <><label class="switch"><input type="checkbox" id="staff-sprint" checked={st.sprint} onChange={() => { play('tap'); up({ sprint: !st.sprint }); }} /><i /><span>冲刺<small>{any && gain.pct > 0 ? `快 ${gain.pct}%` : '快但累'}</small></span></label><div class="grow go">{cost > 0 && <Run S={S} once={cost} />}<Btn kind="main wide" id="confirm-team" disabled={(!any && !P) || (cost > 0 && S.cash < cost)} onClick={done}>{P ? '就这样安排' : cost ? S.cash < cost ? '现金不够' : `开工，投入 ${yen(cost)}` : `签约，先收 ${yen(C.depositOf(o))} 定金`}</Btn></div></>}</footer>
  </div>;
}
