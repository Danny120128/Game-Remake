import { useMemo } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { G, set, act, go, close, narrow } from './store.js';
import { Icon, Face, Track, Btn, Stars, yen, moodColor, energyColor } from './bits.jsx';
import { play } from '../../../../shared/sound.js';

/** 派人：点头像就加人减人，完成日、品质、报酬立刻跟着动 */
export function Staffing({ S, st }) {
  const P = st.kind === 'project' ? S.projects.find(p => p.id === st.id) : null, o = st.kind === 'order' ? S.orders.find(x => x.id === st.id) : st.kind === 'product' ? st.job : P;
  if (!o) return null;
  const up = p => set({ staff: { ...st, ...p } }), job = P ? { ...P, days: Math.max(1, P.due - S.day) } : o, due = st.kind === 'order' ? o.days : P && P.due ? P.due - S.day : 0;
  const f = useMemo(() => C.forecast(S, job, st.ids, st.sprint), [st.ids.join(), st.sprint, o.id]);
  const full = !P && S.projects.length >= C.parallel(S), any = st.ids.length > 0, late = due && f.days > due + 0.4, cost = st.kind === 'product' ? C.productCost(S, o) : 0;
  const pay = o.pay ? o.pay * C.payMul(f.q) * (late && Number.isFinite(f.days) ? 1 - Math.min(0.45, Math.floor(f.days - due) * 0.02) : 1) : 0;
  const span = Math.max(due || 0, Number.isFinite(f.days) ? f.days : 0, 10) * 1.12, x = v => `${Math.min(100, v / span * 100)}%`;
  const free = [], busy = []; for (const p of S.staff) { const q = C.projectOf(S, p.id); (p.away > 0 || (q && q !== P) ? busy : free).push(p); }
  free.sort((a, b) => (o.needs[b.role] ? 1 : 0) - (o.needs[a.role] ? 1 : 0) || b.skill - a.skill);
  const toggle = p => { const on = st.ids.includes(p.id); play(on ? 'drop' : 'pick'); up({ ids: on ? st.ids.filter(i => i !== p.id) : [...st.ids, p.id] }); };
  const rec = () => { const r = C.recommend(S, job, { pool: free.slice() }); play('pick'); up({ ids: r.ids }); };
  const done = () => {
    if (st.kind === 'project') { act(() => { C.setTeam(S, P.id, st.ids); P.sprint = st.sprint; }, 'pick'); set({ staff: null }); return; }
    const r = act(() => st.kind === 'order' ? C.signOrder(S, st.id, st.ids, st.sprint) : C.startProduct(S, st.job, st.ids, st.sprint), 'sign'); if (r) { if (narrow()) close(); else set({ staff: null }); }
  };
  return <div class="staffing">
    <div class="scrolly">
      <header class="row"><Track t={o.track} s={46} /><div class="grow"><h2>{o.title}</h2><p>{st.kind === 'order' ? `${o.client}，${D.TIERS[o.tier].name}` : st.kind === 'product' ? o.kind === 'update' ? '产品新版本' : `自家产品，${D.TRACKS[o.track].name}` : '调整阵容'}</p></div><button type="button" class="x" aria-label="关闭" onClick={() => set({ staff: null })}><Icon n="close" /></button></header>
      <div class="lanes">{Object.entries(o.needs).map(([r, n]) => { const who = free.filter(p => st.ids.includes(p.id) && p.role === r); return <div key={r} style={{ '--c': D.ROLES[r].color, '--s': D.ROLES[r].soft }}><b>{D.ROLES[r].name}</b><span class="lane"><i style={{ width: `${n.done / n.all * 100}%` }} /><span class="on">{who.length ? who.slice(0, 6).map(p => <Face key={p.id} p={p} s={28} />) : <em>{st.ids.length ? '由别人兼做，慢一些' : '没人'}</em>}</span></span><b class="n">{Math.round(n.all - n.done)}</b></div>; })}</div>
      <div class={`finish ${late ? 'late' : ''}`}><div class="big"><span>{!any ? '点下面的头像派人' : Number.isFinite(f.days) ? <>约 <b>{Math.ceil(f.days)}</b> 天做完</> : '这样做不完'}</span>{due > 0 && any && Number.isFinite(f.days) && <small>{late ? `晚 ${Math.ceil(f.days - due)} 天，每晚一天扣 2%` : `提前 ${Math.max(0, Math.floor(due - f.days))} 天`}</small>}</div>
        <div class="line"><i style={{ width: any && Number.isFinite(f.days) ? x(f.days) : any ? '100%' : 0 }} />{due > 0 && <span style={{ left: x(due) }}><Icon n="flag" s={20} w={2.6} /><em>期限 {Math.ceil(due)} 天</em></span>}</div></div>
      <div class="outs"><div><span class="k">品质</span><span class="v"><b>{any ? f.q : 0}</b><Stars q={any ? f.q : 0} /></span></div>{o.pay ? <div><span class="k">预计总价</span><span class="v"><b>{yen(any ? pay : o.pay)}</b><small class={any && C.payMul(f.q) < 1 ? 'bad' : 'good'}>{any ? C.payMul(f.q) >= 1 ? `品质奖 +${Math.round((C.payMul(f.q) - 1) * 100)}%` : `品质扣 ${Math.round((1 - C.payMul(f.q)) * 100)}%` : ''}</small></span></div> : <div><span class="k">要投入</span><span class="v"><b>{cost ? yen(cost) : '人手'}</b><small>品质高，用户多</small></span></div>}</div>
      {st.sprint && <p class="cap">冲刺：快 35%，精力掉得快，品质 −8。办公室会亮着灯加班。</p>}
      {f.crowd < 1 && <p class="cap bad">人多了，沟通拖慢 {Math.round((1 - f.crowd) * 100)}%</p>}
      <div class="crew">{free.length > 0 && <button type="button" id="rec-team" class="rec" onClick={rec}><span><Icon n="star" s={26} /></span><b>推荐阵容</b><small>够用就停</small></button>}{free.map(p => { const on = st.ids.includes(p.id), use = !!o.needs[p.role]; return <button type="button" key={p.id} id={`crew-${p.id}`} aria-pressed={on} class={on ? 'on' : ''} onClick={() => toggle(p)}><Face p={p} s={46} />{on && <span class="ck"><Icon n="check" s={14} w={3.4} /></span>}<b>{p.founder ? '你' : p.name}</b><small style={{ color: D.ROLES[p.role].color }}>{D.ROLES[p.role].name} {Math.round(p.skill)}</small><small>{p.rest ? '在休息' : use || p.founder ? `每天 ${C.outputOf(S, p, st.sprint).toFixed(1)}` : '只能打下手'}</small><span class="dual"><i style={{ width: `${p.mood}%`, background: moodColor(p.mood) }} /><i style={{ width: `${p.energy}%`, background: energyColor(p.energy) }} /></span></button>; })}
        {busy.map(p => <div key={p.id} class="busy"><Face p={p} s={46} /><b>{p.founder ? '你' : p.name}</b><small>{p.away > 0 ? '不在公司' : '在别的项目'}</small></div>)}</div>
      {!free.length && <p class="empty">所有人都在忙，等手上的项目交付。</p>}
    </div>
    <footer>{full ? <><p class="grow">项目位满了（{C.parallel(S)} 个）。交付一个，或升级协作区。</p><Btn onClick={() => go('gear', 'meet')}>看协作区</Btn></> : <><label class="switch"><input type="checkbox" id="staff-sprint" checked={st.sprint} onChange={() => { play('tap'); up({ sprint: !st.sprint }); }} /><i /><span>冲刺<small>快但累</small></span></label><Btn kind="main grow" id="confirm-team" disabled={(!any && !P) || (cost > 0 && S.cash < cost)} onClick={done}>{P ? '就这样安排' : cost ? S.cash < cost ? '现金不够' : `开工，投入 ${yen(cost)}` : `签约，先收 ${yen(Math.round(o.pay * 0.3 / 100) * 100)} 定金`}</Btn></>}</footer>
  </div>;
}
