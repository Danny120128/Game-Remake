import { useMemo, useState, useEffect, useRef } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { G, ui, set, act, go, openOrder, openTeam, openProduct, frozen } from './store.js';
import { Icon, Face, Faces, Role, roleOf, Track, Meter, Needs, Spark, Stars, Btn, Sec, Run, Help, CashChart, RevChart, UsersChart, yen, signed, num, dateOf, dayText, months, moodColor, energyColor, wan } from './bits.jsx';
import { BASE, BRAND, ROLE, SEM } from '../design.js';
import { play } from '../../../../shared/sound.js';

export function stateText(S, p) {
  const st = C.doing(S, p), P = C.projectOf(S, p.id);
  if (st === 'work') return `在做「${P.title}」`;
  if (st === 'away') return p.awayWhy === 'study' ? `进修，${Math.ceil(p.away)} 天后回来` : `休假，${Math.ceil(p.away)} 天后回来`;
  if (st === 'rest') return P ? `歇一下，回来继续「${P.title}」` : '在休息';
  if (st === 'party') return '在团建';
  return `有空，正在${D.DUTIES[C.dutyOf(S, p)].name}`;
}
export const Term = ({ t }) => t ? <span class="tag" title={D.TERMS[t].what}>{D.TERMS[t].name}</span> : null;

/* ---------- 项目 ---------- */
function Race({ P, days, S }) { // 一条赛道：起点、现在、预计完成、期限
  const total = Math.max(P.days, S.day - P.start + (Number.isFinite(days) ? days : P.days)) * 1.04, now = S.day - P.start, end = now + days, late = Number.isFinite(days) && end > P.days + 0.4;
  const x = v => `${Math.min(100, v / total * 100)}%`;
  return <div class="race"><span class="done" style={{ width: x(now) }} />{Number.isFinite(days) && <span class={`plan ${late ? 'late' : ''}`} style={{ left: x(now), width: `calc(${x(end)} - ${x(now)})` }} />}<span class="flag" style={{ left: x(P.days) }}><Icon n="flag" s={16} w={2.4} /></span></div>;
}
export function ProjectCard({ P, S }) {
  const f = useMemo(() => C.forecast(S, P, P.team, P.sprint), [P.id, P.sprint, ui.rev, Math.floor(S.day)]);
  const gain = useMemo(() => C.sprintGain(S, P, P.team), [P.id, ui.rev, Math.floor(S.day)]);
  const left = P.due ? Math.ceil(P.due - S.day) : null, late = P.due && S.day + f.days > P.due + 0.4, end = Number.isFinite(f.days) ? S.day + f.days : S.day;
  const rest = P.kind === 'order' ? Math.max(0, C.payTotal(S, P, f.q, end) - P.paid) : 0;
  return <article class="card" id={`project-${P.id}`}>
    <div class="row"><Track t={P.track} /><div class="grow"><h4>{P.title} <Term t={P.term} /></h4><p>{P.kind === 'order' ? `${P.client}，定金已收 ${yen(P.paid)}，交付再收约 ${yen(rest)}` : P.kind === 'update' ? '产品新版本' : '自家产品'}</p></div><strong class="pct">{Math.floor(C.progress(P.needs) * 100)}<small>%</small></strong></div>
    <Needs needs={P.needs} h={18} text />
    {P.due > 0 && <Race P={P} days={f.days} S={S} />}
    <p class={`cap ${late || !P.team.length ? 'bad' : ''}`}>{!P.team.length ? '没有人在做，先派人' : !Number.isFinite(f.days) ? '人手太少，几乎推不动' : `预计还要 ${Math.ceil(f.days)} 天${left != null ? left < 0 ? `，已晚 ${-left} 天` : `，离期限 ${left} 天` : ''}`}{f.slow && P.team.length ? `。没有${D.ROLES[f.slow].name}，这部分由别人兼做，慢一些` : ''}</p>
    <div class="row crewline"><Faces people={P.team.map(i => C.person(S, i)).filter(Boolean)} s={32} />
      <label class="switch"><input type="checkbox" id={`sprint-${P.id}`} checked={P.sprint} onChange={() => act(() => { P.sprint = !P.sprint; })} /><i /><span>冲刺{gain.pct > 0 && <small>快 {gain.pct}%</small>}</span></label><Btn onClick={() => openTeam(P.id)}>换人</Btn></div>
  </article>;
}
const waitText = (S, title, d) => { const n = C.freeStaff(S).filter(p => !p.rest).length; return `${n ? `有空的 ${n} 个人赶不上期限` : '人都在忙'}。「${title}」约 ${d} 天后交付，那时人手就够了。`; };
/** 做不完时说清楚差在哪，并给一个能直接去做的按钮 */
export function Why({ S, job, w }) {
  return w.kind === 'wait' ? <div class="why"><Icon n="clock" s={18} /><p class="grow">{waitText(S, w.title, Math.max(1, Math.ceil(w.days)))}</p></div>
    : <div class="why"><Icon n="team" s={18} /><p class="grow">{w.big ? '这张单太大，现在的团队差得远。' : '现有人手按期做不完。'}建议先招{D.ROLES[w.role].name}。</p><Btn onClick={() => go('hire', w.role)}>去招{D.ROLES[w.role].name}</Btn></div>;
}
function OrderCard({ o, S }) {
  const full = S.projects.length >= C.parallel(S), k = [o.id, ui.rev, Math.floor(S.day)], r = useMemo(() => C.fitOf(S, o), k), w = useMemo(() => !o.gone && !r.ok && !full ? C.whyNot(S, o) : null, k);
  const left = Math.max(1, Math.ceil(o.ttl - (S.day - o.born)));
  if (o.gone) return <div class="card order off" id={`order-${o.id}`}><div class="row"><Track t={o.track} /><div class="grow"><h4>{o.title}</h4><p>{o.client}，{D.TIERS[o.tier].name}</p></div><span class={`stamp ${o.gone}`}><Icon n={o.gone === 'signed' ? 'check' : 'close'} s={16} w={2.8} />{o.gone === 'signed' ? '已签约' : '已撤单'}</span></div></div>;
  return <article class="card order"><button type="button" class="cover" id={`order-${o.id}`} onClick={() => openOrder(o.id)}>
    <div class="row"><Track t={o.track} /><div class="grow"><h4>{o.title} <Term t={o.term} />{o.bonus && <span class="tag">溢价</span>}</h4><p>{o.client}，{D.TIERS[o.tier].name}</p></div><strong class="pay">{yen(o.pay)}<small>{o.days} 天内交</small></strong></div>
    <Needs needs={o.needs} h={18} text />
    <div class="row"><span class={`fit ${full ? 'wait' : r.ok ? 'ok' : 'hard'}`}><Icon n={full ? 'lock' : r.ok ? 'check' : 'alert'} s={16} w={2.6} />{full ? '项目位满了' : r.ok ? `${r.ids.length} 人，约 ${Math.ceil(r.days)} 天做完` : !r.ids.length ? '没有空闲的人' : Number.isFinite(r.days) ? `做完要 ${Math.ceil(r.days)} 天，会迟到` : '现在的人做不完'}</span><span class={`ttl ${left <= 5 ? 'bad' : ''}`}>{left} 天后撤单</span></div>
  </button>{w && w.kind !== 'wait' && <Why S={S} job={o} w={w} />}</article>;
}
export function Orders({ S, page }) {
  const doing = page && page.doing, live = C.openOrders(S), cap = C.parallel(S), t = C.maxTier(S), next = D.TIERS[t + 1], free = C.freeStaff(S).filter(p => !p.rest).length;
  const soon = useMemo(() => S.projects.filter(p => p.team.length).map(p => ({ t: p.title, d: Math.max(1, Math.ceil(C.forecast(S, p, p.team, p.sprint).days)) })).sort((a, b) => a.d - b.d)[0], [ui.rev, Math.floor(S.day)]);
  const wait = soon && S.projects.length < cap && live.length > 0 && !live.some(o => C.fitOf(S, o).ok) && live.some(o => C.whyNot(S, o).kind === 'wait'); // 一张都接不了又只差人手时，在最上面说一次
  return <>
    <div class="seg" role="tablist"><button type="button" role="tab" id="seg-new" aria-selected={!doing} onClick={() => { play('tap'); set({ page: null }); }}>新订单 {live.length}</button><button type="button" role="tab" id="seg-doing" aria-selected={!!doing} onClick={() => { play('tap'); set({ page: { doing: true } }); }}>在做 {S.projects.length} / {cap}</button></div>
    {doing ? <>
      {S.projects.map(P => <ProjectCard key={P.id} P={P} S={S} />)}
      {!S.projects.length && <p class="empty">手上没有项目。去「新订单」挑一张。</p>}
      {S.projects.length >= cap ? <div class="card note"><Icon n="lock" /><p class="grow">{cap} 个项目位都用上了。升级协作区可以同时做更多。</p><Btn onClick={() => go('gear', 'meet')}>看协作区</Btn></div> : S.projects.length > 0 && <p class="cap">还空着 {cap - S.projects.length} 个项目位，{free} 个人有空。</p>}
    </> : <>
      {S.stage >= 2 && <div class="card auto"><label class="switch line"><input type="checkbox" id="auto" checked={S.auto} onChange={() => act(() => { S.auto = !S.auto; })} /><i /><span class="grow">自动接单<small>每天看一次列表，合适就签</small></span></label><Help q="什么样的单会自动接"><ol>{C.AUTO_RULES.map(r => <li key={r}>{r}</li>)}</ol></Help></div>}
      {wait && <div class="card note"><Icon n="clock" /><p class="grow">{waitText(S, soon.t, soon.d)}</p></div>}
      {S.orders.map(o => <OrderCard key={o.id} o={o} S={S} />)}{!S.orders.length && <p class="empty">订单都接完了，几天内会有新的。有空的市场同事越多，来得越快。</p>}
      <article class="card" id="rep-card"><div class="row"><div class="grow"><h4>口碑 {Math.floor(S.rep)}</h4><p>{next ? `到 ${next.rep} 就能接${next.name}` : '所有等级的单都能接了'}</p></div></div>{next && <Meter v={S.rep - D.TIERS[t].rep} max={next.rep - D.TIERS[t].rep} h={10} />}
        <Help q="口碑怎么涨"><p>准时交付就涨，单越大、品质越高涨得越多：现在一张{D.TIERS[t].name}大约 +{Math.round(C.repGain(S, { tier: t }, 65))}。晚交会掉。没派到项目上的人可以「写案例」，也会慢慢涨。</p></Help></article>
      <Sec title="赛道行情" right="热度越高，报价越高"><div class="grid2">{D.TRACK_KEYS.map(k => { const T = S.tracks[k], d = T.goal - T.heat, lv = C.trackLevel(S, k); return <div class="card heat" key={k}><div class="row"><Track t={k} s={30} /><h4 class="grow">{D.TRACKS[k].name}</h4></div><div class="row"><Spark data={[...T.hist.slice(-9), T.heat]} w={74} h={34} min={0.55} max={1.55} base={1} /><b>{Math.round(T.heat * 100)}%<Icon n={d > 0.06 ? 'up' : d < -0.06 ? 'down' : 'right'} s={16} w={2.6} c={d > 0.06 ? SEM.good : d < -0.06 ? SEM.bad : BASE.mute} /></b></div><p>经验 {lv} 级{lv ? `，报价 +${lv * 4}%` : ''}</p></div>; })}</div></Sec>
    </>}
  </>;
}

/* ---------- 团队 ---------- */
export function Team({ S, page }) {
  if (page && page.person) { const p = C.person(S, page.person); if (p) return <Person S={S} p={p} want={page.want} />; }
  const hire = page && page.hire, seats = D.OFFICES[S.office].seats, low = C.underpaid(S);
  const order = { duty: 0, sell: 1, rest: 2, work: 3, party: 4, away: 5 }, list = frozen('team', S.staff.slice().sort((a, b) => (a.mood < 38 ? -1 : 0) - (b.mood < 38 ? -1 : 0) || order[C.doing(S, a)] - order[C.doing(S, b)] || b.skill - a.skill));
  return <>
    <div class="card seats"><div class="dots" aria-label={`${S.staff.length} 人，${seats} 个工位`}>{Array.from({ length: seats }, (_, i) => { const p = S.staff[i]; return <i key={i} style={p ? { background: D.ROLES[p.role].color } : null} class={p ? p.founder ? 'me' : '' : 'none'} />; })}</div><div class="legend">{D.ROLE_KEYS.map(r => <span key={r}><i style={{ background: D.ROLES[r].color }} />{D.ROLES[r].name} {S.staff.filter(p => p.role === r).length}</span>)}</div></div>
    <div class="seg" role="tablist"><button type="button" role="tab" aria-selected={!hire} onClick={() => { play('tap'); set({ page: null }); }}>同事 {S.staff.length}</button><button type="button" role="tab" id="tab-hire" aria-selected={!!hire} onClick={() => { play('tap'); set({ page: { hire: true } }); }}>招人 {C.seatsFree(S) > 0 ? `空 ${C.seatsFree(S)} 位` : '满座'}</button></div>
    {hire ? <Hire S={S} want={page.want} /> : <>
      {low.length > 0 && <div class="card note"><Icon n="coin" /><p class="grow">{low.length === 1 ? low[0].name : `${low.length} 个人`}的薪水低于市场，心情会慢慢掉。一共要加 {yen(C.raiseAllCost(S))} 每月。<Run S={S} per={C.raiseAllCost(S)} /></p><Btn id="raise-all" onClick={() => act(C.raiseAll, 'coin')}>调到市场价</Btn></div>}
      {list.map(p => <button type="button" class={`card person ${p.mood < 38 ? 'warn' : ''}`} id={`person-${p.id}`} key={p.id} onClick={() => go('person', p.id)}><Face p={p} s={48} /><div class="grow"><h4>{p.founder ? `${p.name}（创始人）` : p.name} {roleOf(p)}</h4><p>{stateText(S, p)}</p><div class="duo"><span><Icon n={p.mood < 38 ? 'sad' : 'smile'} s={16} c={moodColor(p.mood)} /><Meter v={p.mood} c={moodColor(p.mood)} h={6} /><em>{Math.round(p.mood)}</em></span><span><Icon n="bolt" s={16} c={energyColor(p.energy)} /><Meter v={p.energy} c={energyColor(p.energy)} h={6} /><em>{Math.round(p.energy)}</em></span></div></div><Icon n="right" s={18} /></button>)}</>}
  </>;
}
function Hire({ S, want }) {
  const free = C.seatsFree(S), nx = D.OFFICES[S.office + 1], lack = want || C.shortRole(S), perk = D.PERKS[S.perk].cost, hunt = C.huntCost(S);
  return <>
    {free <= 0 && <div class="card note"><Icon n="office" /><p class="grow">{nx ? `工位坐满了。${S.stage >= nx.stage ? '' : `到${D.STAGES[nx.stage].name}可以`}搬去${nx.name}，有 ${nx.seats} 个工位。` : '工位坐满了，这已经是最大的办公室。'}</p>{nx && <Btn onClick={() => go('gear', 'move')}>去看看</Btn>}</div>}
    {S.candidates.map(c => { const f = C.fair(c), avg = teamAvg(S, c.role); return <article class={`card cand ${c.hired ? 'off' : ''}`} id={`cand-${c.id}`} key={c.id}><div class="row"><Face p={c} s={52} /><div class="grow"><h4>{c.name} {roleOf(c)}{!c.hired && c.role === lack && <span class="tag hot">正缺</span>}</h4><p>{D.ROLES[c.role].does}</p></div>{c.hired ? <span class="stamp signed"><Icon n="check" s={16} w={2.8} />已入职</span> : <strong class="pay">{yen(c.pay)}<small>每月{f < 0.97 ? `，低于市场 ${Math.round((1 - f) * 100)}%` : f > 1.03 ? `，高于市场 ${Math.round((f - 1) * 100)}%` : ''}</small></strong>}</div>
      {!c.hired && <><div class="cmp"><span>能力</span><Meter v={c.skill} c={D.ROLES[c.role].color} h={12} mark={avg} /><b>{Math.round(c.skill)}</b></div>
        <p class="cap">{avg == null ? `团队里还没有${D.ROLES[c.role].name}` : `竖线是你团队里${D.ROLES[c.role].name}的平均 ${Math.round(avg)}`}{f < 0.97 ? `。约好 ${C.DEAL_DAYS} 天内不谈薪水` : ''}</p>
        <div class="row pays"><Run S={S} once={c.pay} per={c.pay + perk} /><Btn kind="main" id={`hire-${c.id}`} disabled={free <= 0 || S.cash < c.pay} onClick={() => act(() => C.hire(S, c.id), 'sign')}>入职，签约费 {yen(c.pay)}</Btn></div></>}</article>; })}
    {!C.openCands(S).length && <p class="empty">这批人选都聊完了，下面可以定向找人。</p>}
    <Sec title="定向猎聘" right={`${yen(hunt)} 一次，来 3 位`}><div class="grid4">{D.ROLE_KEYS.map(r => <button type="button" key={r} class="pickrole" id={`hunt-${r}`} style={{ background: D.ROLES[r].soft }} disabled={S.cash < hunt} onClick={() => act(() => C.hunt(S, r), 'coin')}><i style={{ background: D.ROLES[r].color }} /><b>{D.ROLES[r].name}</b><small>{r === lack ? '正缺' : `${S.staff.filter(p => p.role === r).length} 人`}</small></button>)}</div><p class="cap">每 30 天也会自动换一批人选，离下一批还有 {Math.max(1, Math.ceil(30 - (S.day - S.lastHire)))} 天。</p></Sec>
  </>;
}
const teamAvg = (S, r) => { const a = S.staff.filter(p => p.role === r); return a.length ? C.sum(a.map(p => p.skill)) / a.length : null; };
function Person({ S, p, want }) {
  const fix = want || (p.mood < 50 ? C.bestFix(S, p) : null), busy = C.projectOf(S, p.id), duty = C.dutyOf(S, p);
  const parts = C.moodParts(S, p), goal = Math.round(C.moodGoal(S, p)), mk = D.marketPay(p.skill), up = C.raiseTo(p), [ask, setAsk] = useState(false), lv = D.levelOf(p.skill), nextLv = D.LEVELS[lv] || 100, tc = C.trainCost(p), low = C.fair(p) < 0.97 && !C.inDeal(S, p);
  return <>
    <button type="button" class="back" id="back-team" onClick={() => { play('tap'); if (G.scene) G.scene.focus = null; set({ page: null }); }}><Icon n="left" s={18} />全部同事</button>
    <article class="card hero"><Face p={p} s={76} /><div class="grow"><h2>{p.name}</h2><p>{roleOf(p)} {stateText(S, p)}</p><p>交付过 {p.done} 个项目，每天产出 {C.outputOf(S, p).toFixed(1)} 点</p></div></article>
    <article class="card stats"><div><span>能力</span><Meter v={p.skill} c={D.ROLES[p.role].color} h={12} mark={nextLv < 100 ? nextLv : null} /><b>{Math.round(p.skill)}</b></div><div><span>精力</span><Meter v={p.energy} c={energyColor(p.energy)} h={12} mark={20} /><b>{Math.round(p.energy)}</b></div><div><span>心情</span><Meter v={p.mood} c={moodColor(p.mood)} h={12} mark={goal} /><b>{Math.round(p.mood)}</b></div>
      <p class="cap">能力到 {nextLv < 100 ? `${nextLv} 升 L${lv + 1}` : '顶了'}；精力低于 20 会自己去休息；心情正往 {goal} 走。</p></article>
    <Sec title="没项目时做什么" right={busy ? '现在在做项目' : D.DUTIES[duty].name}><div class="duties" role="radiogroup" aria-label="内部任务">{D.DUTY_KEYS.map(k => { const d = D.DUTIES[k], off = d.product && !S.products.length; return <button type="button" role="radio" aria-checked={duty === k} id={`duty-${k}`} disabled={off} key={k} onClick={() => act(() => C.setDuty(S, p.id, k), 'pick')}><Icon n={d.icon} s={20} /><b>{d.name}</b></button>; })}</div><p class="cap">{D.DUTIES[duty].what}。</p></Sec>
    <Sec title="心情为什么是这样" right={goal > p.mood + 1.5 ? '正在变好' : goal < p.mood - 1.5 ? '正在变差' : '稳定'}><div class="card parts">{parts.map(x => <div key={x.k}><span>{x.k}</span><i><em class={x.v < 0 ? 'neg' : ''} style={{ width: `${Math.min(50, Math.abs(x.v))}%` }} /></i><b>{x.v > 0 ? '+' : x.v < 0 ? '−' : ''}{Math.abs(x.v)}</b></div>)}</div></Sec>
    {!p.founder && <Sec title="薪水" right={`市场价 ${yen(mk)}`}><div class="card stats"><div><span>现在</span><Meter v={p.pay} max={Math.max(p.pay, mk) * 1.15} c={low ? SEM.bad : BASE.ink2} h={12} mark={mk} /><b class="w">{yen(p.pay)}</b></div>{C.inDeal(S, p) && <p class="cap">入职时约好先拿低一点，还有 {Math.ceil(p.deal - S.day)} 天，这段时间不影响心情。</p>}</div></Sec>}
    <div class="acts">
      {!p.founder && <div><Btn icon="coin" id="do-raise" kind={fix === 'raise' ? 'main' : ''} onClick={() => act(() => C.raise(S, p.id), 'coin')}>涨到 {yen(up)} 每月</Btn><Run S={S} per={up - p.pay} /></div>}
      <div><Btn icon="study" id="do-train" kind={fix === 'train' ? 'main' : ''} disabled={p.away > 0 || S.cash < tc} onClick={() => act(() => C.train(S, p.id), 'sign')}>进修 14 天，能力 +{C.trainGain(p)}，{yen(tc)}</Btn><Run S={S} once={tc} /></div>
      <div><Btn icon="sofa" id="do-break" kind={fix === 'break' ? 'main' : ''} disabled={p.away > 0} onClick={() => act(() => C.giveBreak(S, p.id))}>放 5 天假，精力回满</Btn>{busy && !(p.away > 0) && <span class="run">「{busy.title}」会少 5 天人手</span>}</div>
      {!p.founder && (ask ? <div class="card note"><p class="grow">解约要付一个月薪水 {yen(p.pay)}，其他人心情也会掉一点。</p><Btn onClick={() => setAsk(false)}>算了</Btn><Btn kind="danger" id="do-fire" onClick={() => { act(() => C.fire(S, p.id), 'drop'); set({ page: null }); if (G.scene) G.scene.focus = null; }}>确定解约</Btn></div> : <Btn kind="ghost" onClick={() => setAsk(true)}>解约</Btn>)}</div>
  </>;
}

/* ---------- 产品 ---------- */
const payback = v => !Number.isFinite(v) || v > 12 ? '一年内回不了本' : v < 1 ? '不到 1 个月回本' : `约 ${Math.ceil(v)} 个月回本`;
/** 专利：现在几项、下一项走到哪、谁在攒、能不能花钱加快 */
function Patents({ S, hot }) {
  const need = C.patentNeed(S), c = C.filingCost(S), wait = C.filingWait(S), lab = S.staff.filter(p => p.role === 'algo' && !(p.away > 0)), ref = useRef(null);
  useEffect(() => { if (hot && ref.current) ref.current.scrollIntoView({ block: 'center', behavior: ui.calm ? 'auto' : 'smooth' }); }, [hot]);
  return <Sec title="专利" right={`${S.patents} 项，产品单价 +${S.patents * 2}%`}><article class={`card ${hot ? 'hot' : ''}`} id="patents" ref={ref}><div class="stats"><div><span>下一项</span><Meter v={S.research} max={need} c={ROLE.algo.main} h={12} /><b class="w">{Math.floor(Math.min(1, S.research / need) * 100)}%</b></div></div>
    <p>{lab.length ? `${lab.length} 位算法同事，做项目或「攒专利」时进度都会走。` : '还没有算法同事，专利只能靠花钱申请。'}请事务所集中申请，一次往前推 {Math.round(D.FILING.boost * 100)}%，专利越多越贵。</p>
    <div class="row pays"><Run S={S} once={c} /><Btn icon="medal" id="do-patent" kind={hot ? 'main' : ''} disabled={wait > 0 || S.cash < c} onClick={() => act(C.filePatent, 'sign')}>{wait > 0 ? `${wait} 天后可以再请` : `集中申请，${yen(c)}`}</Btn></div></article></Sec>;
}
export function Products({ S }) {
  const slots = C.productSlots(S), making = S.projects.filter(p => p.kind === 'product'), cap = C.serverCap(S), total = C.users(S), [ask, setAsk] = useState(0), k = [ui.rev, Math.floor(S.day)];
  const room = slots - S.products.length - making.length;
  const plans = useMemo(() => room > 0 ? D.TRACK_KEYS.map(t => { const j = C.productJob(S, t), r = C.recommend(S, j, { pool: S.staff.filter(p => !(p.away > 0)) }); return { t, j, q: r.q || 50, plan: C.productPlan(S, j, r.q || 50, Number.isFinite(r.days) ? r.days : 90, r.ids) }; }) : [], k);
  const top = Math.max(1, ...plans.map(x => x.plan.i90));
  if (!slots) return <div class="lockbox"><Icon n="lock" s={44} /><h3>拿到天使轮后解锁</h3><p>接单是干一次收一次的钱。自家产品上线后，每个用户每月都会付钱。</p><Btn kind="main" onClick={() => go('company')}>看天使轮条件</Btn></div>;
  return <>
    {S.products.length > 0 && <article class="card stats"><div><span>服务器</span><Meter v={total} max={cap} c={total > cap * 0.92 ? SEM.bad : total > cap * 0.7 ? SEM.warn : BASE.ink2} h={12} /><b class="w">{num(total)} / {num(cap)}</b></div>{total > cap * 0.85 ? S.gear.server < 3 ? <div class="row"><p class="grow cap bad">快满了，用户涨不动</p><Btn onClick={() => go('gear', 'server')}>去扩容</Btn></div> : <p class="cap">服务器已是最高级，总用户到这里封顶。想多赚，去做单价高的赛道。</p> : <p class="cap">产品收入每月 {yen(C.monthly(S).product)}，占近 90 天营收的 {Math.round(C.share90(S) * 100)}%。</p>}</article>}
    {S.products.map(p => { const upg = S.projects.find(x => x.product === p.id), old = p.fresh < 0.6, inc = C.productIncome(S, p), want = C.demand(S, p), on = C.adOn(S, p), ad = C.adPlan(S, p); return <article class="card" key={p.id} id={`product-${p.id}`}>
      <div class="row"><Track t={p.track} /><div class="grow"><h4>{p.name} <small>第 {p.ver} 版</small></h4><p>{D.TRACKS[p.track].name}，品质 {p.q} <Stars q={p.q} /></p></div><strong class="pay">{yen(inc)}<small>每月</small></strong></div>
      <UsersChart hist={[...p.hist, p.users]} cap={Math.max(0, cap - total + p.users)} want={want} />
      <div class="stats"><div><span>用户</span><Meter v={p.users} max={want} h={10} /><b class="w">{num(p.users)} / {num(want)}</b></div><div><span>单价</span><Meter v={C.arpu(S, p)} max={22} h={10} /><b class="w">每月 {C.arpu(S, p).toFixed(1)} 元</b></div><div><span>新鲜度</span><Meter v={p.fresh * 100} c={old ? SEM.bad : BASE.ink2} h={10} /><b class="w">{Math.round(p.fresh * 100)}%</b></div></div>
      {upg ? <p class="cap">新版本开发中，{Math.floor(C.progress(upg.needs) * 100)}%</p> : <div class="row"><p class="grow cap">{old ? '用户开始觉得旧了，市场上限在缩小' : '新鲜度会慢慢掉，更新版本能拉回来'}</p><Btn kind={old ? 'main' : ''} id={`update-${p.id}`} onClick={() => openProduct(p.track, p)}>做新版本</Btn></div>}
      <div class="row">{on ? <p class="grow cap">投放中，还有 {Math.ceil(p.adUntil - S.day)} 天，用户涨得更快</p> : <><p class="grow cap">投放 30 天：多 {num(ad.more)} 用户，四个月多收约 {yen(ad.gain)}{ad.gain < ad.cost ? '，不划算' : ''}</p><Btn id={`ad-${p.id}`} disabled={S.cash < ad.cost || ad.room < 0.05} onClick={() => act(() => C.startAd(S, p.id), 'coin')}>投 {yen(ad.cost)}</Btn></>}</div>
      {ask === p.id ? <div class="card note"><p class="grow">下线后用户和收入都会消失。</p><Btn onClick={() => setAsk(0)}>算了</Btn><Btn kind="danger" onClick={() => { act(() => C.closeProduct(S, p.id), 'drop'); setAsk(0); }}>确定下线</Btn></div> : <button type="button" class="link" onClick={() => setAsk(p.id)}>下线这个产品</button>}
    </article>; })}
    {making.map(P => <ProjectCard key={P.id} P={P} S={S} />)}
    {room > 0 ? <Sec title="做一款新产品" right={`还能做 ${room} 款`}>{plans.map(({ t, j, q, plan }) => { const T = D.TRACKS[t]; return <button type="button" class="card newp" id={`new-${t}`} key={t} onClick={() => openProduct(t)}><div class="row"><Track t={t} s={38} /><div class="grow"><h4>{j.title}</h4><p>{T.name}{S.products.some(p => p.track === t) ? '，这条赛道已有一款' : ''}</p></div><strong class="pay">{yen(plan.i90)}<small>上线 3 个月时每月</small></strong></div>
      <Meter v={plan.i90} max={top} c={BRAND.main} h={8} />
      <p>{num(plan.u90)} 用户 × 每人每月 {C.arpu(S, { track: t, cut: 1 }).toFixed(1)} 元。投入 {yen(plan.cost)}（含人力），{payback(plan.back)}。</p></button>; })}<p class="cap">按现在的团队品质估算。市场大的单价低，单价高的市场小；经验多的赛道，用户上限更高。</p></Sec>
      : slots < 3 && <p class="empty">{`到 ${D.STAGES[S.stage + 1].name} 可以多做一款产品。`}</p>}
    <Patents S={S} hot={!!(ui.page && ui.page.patent)} />
  </>;
}

/* ---------- 办公室 ---------- */
export function Office({ S, page }) {
  const nx = D.OFFICES[S.office + 1], now = D.OFFICES[S.office], lim = C.gearLimit(S), ref = useRef(null), want = page && page.gear, n = S.staff.length;
  useEffect(() => { if (want && ref.current) ref.current.querySelector(`#gear-${want}`)?.scrollIntoView({ block: 'center', behavior: ui.calm ? 'auto' : 'smooth' }); }, [want]);
  return <div ref={ref}>
    <Sec title={now.name} right={`${n} / ${now.seats} 个工位`}><p class="cap">{now.note}。租金每月 {yen(now.rent)}。</p>
      {nx && <article class={`card move ${want === 'move' ? 'hot' : ''}`} id="gear-move"><div class="row"><div class="plan"><i style={{ width: 24 + S.office * 6, height: 18 + S.office * 4 }} /><Icon n="right" s={18} w={2.6} /><i class="big" style={{ width: 36 + S.office * 8, height: 28 + S.office * 5 }} /></div><div class="grow"><h4>{nx.name}</h4><p>{nx.seats} 个工位，全员心情 +{nx.comfort - now.comfort}</p></div></div><p>租金每月 {yen(now.rent)} → {yen(nx.rent)}</p><div class="row pays"><Run S={S} once={nx.move} per={nx.rent - now.rent} /><Btn kind="main" id="do-move" disabled={S.stage < nx.stage || S.cash < nx.move} onClick={() => act(C.moveOffice, 'win')}>{S.stage < nx.stage ? `${D.STAGES[nx.stage].name}后可以搬` : `搬家，${yen(nx.move)}`}</Btn></div></article>}</Sec>
    <Sec title="设备" right="装好后在场景里看得到">{D.GEAR_KEYS.map(k => { const g = D.GEAR[k], l = S.gear[k], L = g.levels[l], N = g.levels[l + 1], lock = N && l + 1 > lim; return <article class={`card gear ${want === k ? 'hot' : ''}`} id={`gear-${k}`} key={k}><div class="row"><span class="gi"><Icon n={g.icon} s={24} /></span><div class="grow"><h4>{g.name} <span class="pips">{[1, 2, 3].map(i => <i key={i} class={i <= l ? 'on' : ''} />)}</span></h4><p>{L.name}{N ? ` → ${N.name}` : '，已是最高级'}</p></div>{N && <Btn kind={lock ? '' : 'main'} id={`up-${k}`} disabled={lock || S.cash < N.up} onClick={() => act(() => C.upgradeGear(S, k), 'win')}>{lock ? '搬家后可升' : yen(N.up)}</Btn>}</div>
      <p class="eff"><span>{g.what} <b>{g.fmt(L.v)}</b>{N && <> → <b class="good">{g.fmt(N.v)}</b></>}</span>{k === 'meet' && <span>项目位 <b>{L.cap}</b>{N && <> → <b class="good">{N.cap}</b></>}</span>}{k === 'lounge' && <span>心情 <b>+{L.mood}</b>{N && <> → <b class="good">+{N.mood}</b></>}</span>}</p>
      {N && !lock && <Run S={S} once={N.up} per={N.keep - L.keep} />}</article>; })}</Sec>
    <Sec title="福利" right={`每月 ${yen(D.PERKS[S.perk].cost * n)}`}><div class={`perks ${want === 'perk' ? 'hot' : ''}`} id="gear-perk" role="radiogroup" aria-label="福利">{D.PERKS.map((p, i) => <button type="button" role="radio" id={`perk-${i}`} aria-checked={S.perk === i} key={i} onClick={() => act(() => C.setPerk(S, i))}><b>{p.name}</b><small>{p.note}</small><span><small>心情 +{p.mood}</small><small>{p.cost ? `每人 ${p.cost} 元` : '不花钱'}</small></span>{i !== S.perk && <Run S={S} per={(p.cost - D.PERKS[S.perk].cost) * n} plain />}</button>)}</div></Sec>
    <Sec title="团建" right={C.partyReady(S) > 0 ? `${C.partyReady(S)} 天后可以再办` : '两次至少隔 60 天'}><article class={`card ${want === 'party' ? 'hot' : ''}`}><p>全员停工两天，心情 +9，精力 +12。</p><div class="row pays"><Run S={S} once={C.partyCost(S)} /><Btn icon="gift" id="gear-party" kind={want === 'party' ? 'main' : ''} disabled={C.partyReady(S) > 0 || S.cash < C.partyCost(S) || n < 2} onClick={() => act(C.party, 'win')}>{n < 2 ? '招到同事后可以办' : `办一次，${yen(C.partyCost(S))}`}</Btn></div></article></Sec>
  </div>;
}

/* ---------- 公司 ---------- */
const INC = [['project', '项目'], ['product', '产品'], ['other', '补贴'], ['funding', '融资']], EXP = [['pay', '薪水'], ['rent', '租金'], ['gear', '设备'], ['perk', '福利'], ['invest', '投入']];
const HINT = {
  done: '做完客户的单就算，晚交的也算', rep: '准时交付就涨，单越大、品质越高涨得越多', heads: '包括你自己', rev: '只算已经交付的收入，定金不算；满 90 天的会滚出去',
  profit: '近 90 天营收，减去同期所有开支', prod: '在「产品」里开工，做完就上线', users: '所有产品的用户加起来', share: '近 90 天里，产品收入占全部营收的比例',
  senior: '能力到 55 就是 L4；做项目和进修都会涨', patent: '算法同事做项目、或没事时「攒专利」，都会往前走；也能请事务所加快', mood: '点进每个人能看到心情由什么组成',
};
const gv = (g, v) => g.fmt === 'm' ? wan(v) : g.fmt === 'p' ? `${v}%` : num(v);
export function Goals({ S }) {
  const gs = C.goals(S), ready = C.stageReady(S), ease = C.easeOf(S), gate = C.atGate(S), last = S.stage === 3, G3 = D.GATES[S.step];
  if (S.stage >= 4) return <article class="card ipo"><h4>已经上市</h4><p>市值 {yen(C.valuation(S))}，你持有 {Math.round(S.equity * 100)}%</p></article>;
  return <Sec id="goals" title={last ? `上市前第 ${S.step + 1} 关：${G3.name}` : `进入${D.STAGES[S.stage + 1].full}`} right={`${gs.filter(g => g.ok).length} / ${gs.length}`}><div class="card goals">{gs.map(g => <button type="button" key={g.k} id={`goal-${g.k}`} class={g.ok ? 'ok' : ''} onClick={() => g.k === 'rev' ? document.getElementById('rev-sec')?.scrollIntoView({ behavior: ui.calm ? 'auto' : 'smooth' }) : go(g.go)}><span class="tick">{g.ok && <Icon n="check" s={16} w={3} />}</span><span class="grow"><em>{g.name}<b>{gv(g, g.now)} / {gv(g, g.need)}</b></em><Meter v={Math.max(0, g.now)} max={g.need} c={g.ok ? SEM.good : BASE.ink2} h={8} /><small>{HINT[g.k]}</small></span><Icon n="right" s={16} /></button>)}</div>
    {S.met && <p class="cap">条件已经齐过一次，锁定了，之后营收滚出去也不会收回。什么时候往下走由你定。</p>}
    {ease > 0 && !S.met && <p class="cap">目标有一阵子没进展，投资人把门槛放宽到了原来的 {Math.round(100 - ease * 100)}%。</p>}
    <Btn kind="main wide" id="advance" disabled={!ready} onClick={() => go(last ? gate ? 'gate' : 'ipo' : 'fund')}>{ready ? last ? gate ? `过${G3.name}` : '去敲钟' : '去见投资人' : last ? gate ? '条件齐了就能过关' : '条件齐了就能敲钟' : '条件齐了就能融资'}</Btn></Sec>;
}
function Revenue({ S, k }) {
  const o = useMemo(() => C.revOutlook(S), k), b = C.backlog(S), now = o.pts[0], drop = o.drops[0], rows = [...o.gains.map(g => ({ ...g, up: 1 })), ...o.drops].sort((x, y) => x.in - y.in).slice(0, 10);
  return <Sec id="rev-sec" title="近 90 天营收" right={o.need ? now >= o.need ? '已达标' : `还差 ${yen(o.need - now)}` : yen(now)}><article class="card"><div class="legend"><span><i style={{ background: BASE.ink2 }} />营收走势（推算）</span><span><i style={{ background: BRAND.main }} />哪天进账</span><span><i style={{ background: BASE.mute }} />哪天滚出 90 天</span></div><RevChart S={S} o={o} />
    <p class="lead">{!o.need ? `现在是 ${yen(now)}。` : now >= o.need ? `现在 ${yen(now)}，已经过了门槛 ${yen(o.need)}。` : o.eta > 0 ? <>按在做的单推算，<b>{o.eta} 天后</b>（{dayText(S.day + o.eta)}）达到 {yen(o.need)}。</> : <>按在做的单推算，最高到 {yen(o.peak)}，还差 <b>{yen(o.lack)}</b>，要再接单。</>}{drop && ` ${drop.in} 天后「${drop.title}」的 ${yen(drop.amount)} 会滚出去。`}</p>
    <p class="cap">在手订单 {b.n} 张：定金 {yen(b.deposit)} 已经进了现金，但交付前不算营收；交付时连尾款一起算。</p>
    {rows.length > 0 && <details class="help"><summary><span class="q">≡</span>逐笔看</summary><table class="book"><tbody>{rows.map((g, i) => <tr key={i}><td>{Math.ceil(g.in)} 天后</td><td>{g.title}{g.up ? '交付' : '滚出'}</td><td>{g.up ? '+' : '−'}{yen(g.amount)}</td></tr>)}</tbody></table></details>}</article></Sec>;
}
export function Company({ S }) {
  const k = [ui.rev, Math.floor(S.day)], out = useMemo(() => C.outlook(S), k), m = C.monthly(S), last = S.months[S.months.length - 1], cur = S.day % 30 > 8 || !last ? S.cur : last, inc = C.sum(INC.map(x => cur[x[0]])), exp = C.sum(EXP.map(x => cur[x[0]])), mx = Math.max(1, ...[...INC, ...EXP].map(x => cur[x[0]])), run = C.runway(S);
  const [more, setMore] = useState(false);
  const flow = (name, rows, tot, c) => <><div class="row flowh"><span class="grow">{name}</span><b>{yen(tot)}</b></div><div class="bars">{rows.filter(r => cur[r[0]] > 0).map(r => <div key={r[0]}><span>{r[1]}</span><Meter v={cur[r[0]]} max={mx} c={c} h={10} /><b>{wan(cur[r[0]])}</b></div>)}</div></>;
  return <>
    {(S.cash < 0 || out.low < 0) && <Sec title="钱不够了，马上能做的"><div class="acts tight">{C.openOrders(S).length > 0 && <Btn icon="orders" onClick={() => go('orders')}>接一单，签约就有三成定金</Btn>}{S.perk > 0 && <Btn icon="gift" onClick={() => act(() => C.setPerk(S, S.perk - 1), 'drop')}>福利降到「{D.PERKS[S.perk - 1].name}」，每月省 {yen((D.PERKS[S.perk].cost - D.PERKS[S.perk - 1].cost) * S.staff.length)}</Btn>}{m.pay > 0 && <Btn icon="team" onClick={() => go('team')}>薪水每月 {yen(m.pay)}，看看团队</Btn>}</div></Sec>}
    <Goals S={S} />
    {S.stage >= 1 && S.stage < 4 && <Revenue S={S} k={k} />}
    <Sec title="现金" right={Number.isFinite(run) ? `不接新单能撑 ${months(run)}` : '产品收入盖过了开支'}><article class="card"><CashChart S={S} out={out} /><p class={`cap ${out.low < 0 ? 'bad' : ''}`}>{out.low < 0 ? '照现在的项目推算，90 天内账户会见底。' : out.drops.length ? '虚线是推算，圆点是预计交付、尾款到账的日子。' : '手上没有待收的尾款，虚线只剩固定开支。'}</p></article></Sec>
    <Sec title={cur === S.cur ? '本月进出' : '上月进出'} right={signed(inc - exp)}><article class="card">{flow('收入', INC, inc, BRAND.main)}{flow('支出', EXP, exp, BASE.ink2)}<p class="cap">固定开支每月 {yen(m.fixed)}，产品收入每月 {yen(m.product)}。</p></article></Sec>
    <Sec title="动态"><ol class="log card">{S.log.slice(0, more ? 40 : 6).map((l, i) => { const d = dateOf(l.day); return <li key={i} class={l.type}><time>{d.y} 年 {d.m} 月</time><span>{l.text}{l.amount ? <b> {signed(l.amount)}</b> : null}</span></li>; })}{!S.log.length && <li><span>还没有动态</span></li>}</ol>{S.log.length > 6 && <button type="button" class="link" onClick={() => setMore(!more)}>{more ? '收起' : '看更多'}</button>}</Sec>
    <Btn kind="wide" icon="menu" id="open-settings" onClick={() => set({ modal: 'settings' })}>存档与设置</Btn>
  </>;
}
