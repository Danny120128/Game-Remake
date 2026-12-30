// 项目面板，以及几处共用的小部件
import { useMemo, useEffect, useRef } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { ui, set, act, go, jump, carryOn, openOrder, openTeam, frozen, hireFor, startSkip, K } from './store.js';
import { Icon, Faces, Track, Meter, Needs, Spark, Btn, Sec, Seg, Sum, Help, Fold, yen, yens, exact, signed, num, dayText } from './bits.jsx';
import { CoachList, CoachDoing } from './coach.jsx';
import { BASE, SEM } from '../design.js';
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

/** 快进到这个项目完成。没人做、推不动时，按钮直接说要先做什么 */
export function SkipBtn({ S, P, kind = 'main' }) {
  const c = K.check(S, P); if (!P) return null;
  return <Btn kind={c.ok ? kind : c.cash ? 'danger' : ''} icon={c.ok ? 'fast' : c.cash ? 'coin' : 'team'} id={`skip-${P.id}`} onClick={() => c.ok ? startSkip(P.id) : c.cash ? go('crisis') : openTeam(P.id)}>{c.label}</Btn>;
}
function Race({ P, days, S }) { // 一条赛道：起点、现在、预计完成、期限
  const total = Math.max(P.days, S.day - P.start + (Number.isFinite(days) ? days : P.days)) * 1.04, now = S.day - P.start, end = now + days, late = Number.isFinite(days) && end > P.days + 0.4;
  const x = v => `${Math.min(100, v / total * 100)}%`;
  return <div class="race"><span class="done" style={{ width: x(now) }} />{Number.isFinite(days) && <span class={`plan ${late ? 'late' : ''}`} style={{ left: x(now), width: `calc(${x(end)} - ${x(now)})` }} />}<span class="flag" style={{ left: x(P.days) }}><Icon n="flag" s={16} w={2.4} /></span></div>;
}
export function ProjectCard({ P, S, at }) {
  const f = useMemo(() => C.forecast(S, P, P.team, P.sprint), [P.id, P.sprint, ui.rev, Math.floor(S.day)]), ref = useRef(null);
  const gain = useMemo(() => C.sprintGain(S, P, P.team), [P.id, ui.rev, Math.floor(S.day)]);
  useEffect(() => { if (at && ref.current && !ui.coach) ref.current.scrollIntoView({ block: 'nearest' }); }, [at]);
  const left = P.due ? Math.ceil(P.due - S.day) : null, late = P.due && S.day + f.days > P.due + 0.4, end = Number.isFinite(f.days) ? S.day + f.days : S.day;
  const rest = P.kind === 'order' ? Math.max(0, C.payTotal(S, P, f.q, end) - P.paid) : 0;
  const yen = yens(P.paid || 0, rest);
  return <article class={`card ${at ? 'hot' : ''}`} id={`project-${P.id}`} ref={ref}>
    <div class="row"><Track t={P.track} /><div class="grow"><h4>{P.title} <Term t={P.term} /></h4><p>{P.kind === 'order' ? `${P.client}，定金已收 ${yen(P.paid)}，做完再收约 ${yen(rest)}` : P.kind === 'update' ? '产品新版本' : '自家产品'}</p></div><strong class="pct">{Math.floor(C.progress(P.needs) * 100)}<small>%</small></strong></div>
    <Needs needs={P.needs} h={18} text />
    {P.due > 0 && <Race P={P} days={f.days} S={S} />}
    <div class="row eta"><p class={`grow cap ${late || !P.team.length ? 'bad' : ''}`}>{!P.team.length ? '没有人在做' : !Number.isFinite(f.days) ? '人手太少，几乎推不动' : <>预计还要 <b>{Math.ceil(f.days)}</b> 天{left != null ? left < 0 ? `，已晚 ${-left} 天` : `，离期限 ${left} 天` : ''}</>}{f.slow && P.team.length ? `。没有${D.ROLES[f.slow].name}，这部分由别人兼做` : ''}</p><SkipBtn S={S} P={P} /></div>
    <div class="row crewline"><Faces people={P.team.map(i => C.person(S, i)).filter(Boolean)} s={32} />
      <label class="switch"><input type="checkbox" id={`sprint-${P.id}`} checked={P.sprint} onChange={() => act(() => { P.sprint = !P.sprint; })} /><i /><span>冲刺{gain.pct > 0 && <small>快 {gain.pct}%</small>}</span></label><Btn onClick={() => openTeam(P.id)}>换人</Btn></div>
  </article>;
}

/* ---------- 交付小结：这笔钱从哪来 ---------- */
/** 小结里出现的几个金额，要用同一种写法 */
export const sumOf = r => r.kind === 'order' ? [r.deposit, r.rest, r.total, r.q ? r.price : 0] : [];
export function ReceiptBody({ r, S, y: show }) {
  if (r.kind === 'product') return <p>上线时有 {num(r.users)} 个用户，品质 {r.q}。从现在起，他们每月都会付钱。</p>;
  if (r.kind === 'update') return <p>更新到第 {r.ver} 版，品质 {r.was} → {r.q}，新鲜度回满。</p>;
  const goal = C.goals(S).find(g => g.k === 'done'), y = show || exact(...sumOf(r));
  return <><Sum parts={[['签约时的定金', r.deposit], ['做完的尾款', r.rest]]} total={r.total} label="这单一共" y={y} />
    <p class="cap">{r.q ? `标价 ${y(r.price)}，品质 ${r.q}，${r.qm >= 1 ? `多拿 ${Math.round((r.qm - 1) * 100)}%` : `少拿 ${Math.round((1 - r.qm) * 100)}%`}。` : ''}{r.onTime ? '准时交付，' : `晚了 ${r.late} 天，扣掉 ${Math.round(r.cut * 100)}%，`}口碑 {r.rep >= 0 ? '+' : '−'}{Math.abs(r.rep).toFixed(1)}。{goal && S.stage === 0 && r.nth <= goal.need ? `离天使轮：交付 ${r.nth} / ${goal.need}。` : ''}</p></>;
}
const Receipts = ({ S }) => S.receipts.length > 0 && <Sec title="最近做完的" id="receipts">{S.receipts.slice(0, 6).map(r => <details class="card receipt" key={r.id}><summary><Track t={r.track} s={30} /><span class="grow"><b>{r.title}</b><small>{dayText(r.day)}</small></span><strong>{r.kind === 'order' ? exact(...sumOf(r))(r.total) : r.kind === 'product' ? '上线' : `第 ${r.ver} 版`}</strong><Icon n="right" s={16} /></summary><ReceiptBody r={r} S={S} /></details>)}</Sec>;

/* ---------- 接单 ---------- */
const dayN = d => Math.max(1, Math.ceil(d)), names = a => a.length > 2 ? `「${a[0]}」等 ${a.length} 个项目` : a.map(t => `「${t}」`).join('和') + (a.length > 1 ? '都' : '');
/** 为什么现在接不了：没人空着、空着的人不够、全公司都做不完，三种说法 */
const lackText = w => { const d = v => Number.isFinite(v) ? `要 ${Math.ceil(v)} 天` : '做不完'; return w.why === 'none' ? '没人空着' : w.why === 'few' ? `空着的 ${w.free} 个人${Number.isFinite(w.here) ? `${d(w.here)}，会迟到` : '做不完'}` : `全公司一起上也${d(w.now)}`; };
/** 等得到的单：哪天、等什么、空出几个人 */
const waitText = (w, what) => { const n = dayN(w.days); return w.rest ? `约 ${n} 天后，空着的人歇够了，就能接${what}` : !w.titles.length ? `约 ${n} 天后，${w.back}回来，就能接${what}` : w.idle ? `${names(w.titles)}交付，空出的 ${w.n} 个人再歇几天，约 ${n} 天后就能接${what}` : `约 ${n} 天后，${names(w.titles)}交付，空出 ${w.n} 个人，就能接${what}`; };
/** 接不了的单，下一步怎么办：等得到就写等到哪天，等不到就直说；招一个人管用的，给一条去招人的路 */
export function Why({ S, job, w, st, lead = false }) {
  if (w.kind === 'wait') return <div class="why"><Icon n="clock" s={18} /><p class="grow">{lead && `${lackText(w)}。`}{waitText(w, st && st.kind === 'product' ? '着做' : '这张')}。</p></div>;
  const r = D.ROLES[w.role].name, due = job.days ? `，期限 ${job.days} 天` : '', busy = w.free < S.staff.length, over = Math.ceil(w.days) - w.due;
  const wait = w.kind === 'gone' ? `等不到，这张 ${dayN(w.left)} 天后就撤了。` : busy ? '等人空出来也做不完。' : '', head = `${lead ? `${lackText(w)}${due}。` : ''}${wait}`;
  if (w.big) return <div class="why"><Icon n="team" s={18} /><p class="grow">{head}{w.kind === 'gone' ? '' : '这件事对现在的团队太大。'}</p></div>;
  return <div class="why"><Icon n="team" s={18} /><p class="grow">{head}{w.none ? `团队里没有${r}，` : ''}{w.wait ? '等手上的项目都交付，再' : ''}{w.who ? `${w.wait ? '' : '要是'}招来人选里的${w.who}` : `多一个水平相当的${r}`}，约 {Math.ceil(w.days)} 天{over > 0 ? `，还是晚 ${over} 天` : ''}。</p><Btn id={`find-${w.role}`} onClick={() => hireFor(st || { kind: 'order', id: job.id }, w.role)}>看看{r}人选</Btn></div>;
}
function OrderCard({ o, S }) {
  const full = S.projects.length >= C.parallel(S), k = [o.id, ui.rev, Math.floor(S.day)], r = useMemo(() => C.fitOf(S, o), k), w = useMemo(() => !o.gone && (!r.ok || full) ? C.whyOf(S, o) : null, k);
  const left = Math.max(1, Math.ceil(o.ttl - (S.day - o.born))), P = o.gone === 'signed' && S.projects.find(p => p.id === o.id);
  if (o.gone) return <div class="card order off" id={`order-${o.id}`}><div class="row"><Track t={o.track} /><div class="grow"><h4>{o.title}</h4><p>{P ? `定金 ${yen(P.paid)} 已到账` : `${o.client}，${D.TIERS[o.tier].name}`}</p></div><span class={`stamp ${o.gone}`}><Icon n={o.gone === 'signed' ? 'check' : 'close'} s={16} w={2.8} />{o.gone === 'signed' ? '已签约' : '已撤单'}</span></div>{P && <div class="row next2"><Btn id={`carry-${o.id}`} icon="play" onClick={carryOn}>回办公室继续</Btn><SkipBtn S={S} P={P} kind="" /></div>}</div>;
  const can = `${r.ids.length} 人，约 ${Math.ceil(r.days)} 天${full ? '' : '做完'}`, fit = r.ok ? full ? `${can}，项目位满了` : can : `${lackText(w)}${full ? '，项目位也满了' : ''}`;
  return <article class="card order"><button type="button" class="cover" id={`order-${o.id}`} onClick={() => openOrder(o.id)}>
    <div class="row"><Track t={o.track} /><div class="grow"><h4>{o.title} <Term t={o.term} />{o.bonus && <span class="tag">溢价</span>}</h4><p>{o.client}，{D.TIERS[o.tier].name}</p></div><strong class="pay">{yen(o.pay)}<small>{o.days} 天内交</small></strong></div>
    <Needs needs={o.needs} h={18} text />
    <div class="row"><span class={`fit ${r.ok ? full ? 'wait' : 'ok' : 'hard'}`}><Icon n={r.ok ? full ? 'lock' : 'check' : 'alert'} s={16} w={2.6} />{fit}</span><span class={`ttl ${left <= 5 ? 'bad' : ''}`}>{left} 天后撤单</span></div>
  </button>{w && (r.ok ? <p class="cap slot">{w.kind === 'wait' ? `约 ${dayN(w.days)} 天后，${names(w.titles)}交付，就有空位。` : '等不到空位，撤单之前没有项目会交付。'}</p> : <Why S={S} job={o} w={w} />)}</article>;
}
/** 自动接单：开关、最近接了什么、现在为什么跳过别的 */
function Auto({ S }) {
  const v = useMemo(() => S.auto ? C.autoView(S) : null, [S.auto, ui.rev, Math.floor(S.day)]);
  return <div class="card auto"><label class="switch line"><input type="checkbox" id="auto" checked={S.auto} onChange={() => act(() => { S.auto = !S.auto; })} /><i /><span class="grow">自动接单<small>每天看一次列表，合适就签，你随时能改</small></span></label>
    {v && <p class="cap">{v.why ? `现在不接：${v.why}。` : v.pick ? `下一张会接「${v.pick.o.title}」。` : '现在没有合适的单。'}{S.autoLog[0] ? `上一张是 ${Math.max(0, Math.floor(S.day - S.autoLog[0].day))} 天前的「${S.autoLog[0].title}」。` : ''}</p>}
    <Help q="它接了什么、跳过了什么">{v && v.skip.length > 0 && <><b>这会儿跳过的</b><table class="book"><tbody>{v.skip.map(x => <tr key={x.id}><td>{x.title}</td><td>{x.why}</td></tr>)}</tbody></table></>}{S.autoLog.length > 0 && <><b>最近接的</b><table class="book"><tbody>{S.autoLog.slice(0, 5).map(x => <tr key={x.id}><td>{x.title}</td><td>{x.n} 人，约 {x.days} / {x.due} 天，{yen(x.pay)}</td></tr>)}</tbody></table></>}<b>规则</b><ol>{C.AUTO_RULES.map(r => <li key={r}>{r}</li>)}</ol></Help></div>;
}
export function Orders({ S, page }) {
  const doing = page && page.doing, live = C.openOrders(S), cap = C.parallel(S), t = C.maxTier(S), next = D.TIERS[t + 1], free = C.freeStaff(S).filter(p => !p.rest).length;
  // 一张都接不了、又真的有等得到的，在最上面说一次最早的是哪张
  const wait = useMemo(() => { if (S.projects.length >= cap || !live.length || live.some(o => C.fitOf(S, o).ok)) return null; const a = live.map(o => ({ o, w: C.whyOf(S, o) })).filter(x => x.w.kind === 'wait').sort((a, b) => a.w.days - b.w.days); return a.length ? { ...a[0], n: a.length } : null; }, [ui.rev, Math.floor(S.day), live.length]);
  // 打开时能接的在前、撤掉的在最后；开着的时候位置不变，防止点错
  const list = frozen('orders', [...S.orders.filter(o => o.gone !== 'late'), ...S.orders.filter(o => o.gone === 'late')]);
  return <>
    <Seg now={doing ? 'doing' : 'new'} items={[['new', '新订单', live.length], ['doing', '在做', `${S.projects.length} / ${cap}`]]} on={k => { play('tap'); set({ page: k === 'doing' ? { doing: true } : null }); }} />
    {doing ? <>
      {ui.coach === 2 && <CoachDoing />}
      {S.projects.map(P => <ProjectCard key={P.id} P={P} S={S} at={page.at === P.id} />)}
      {!S.projects.length && <div class="empty"><p>手上没有项目。{live.length ? `有 ${live.length} 张新订单在等。` : ''}</p>{live.length > 0 && <Btn onClick={() => go('orders')}>看新订单</Btn>}</div>}
      {S.projects.length > 0 && ui.coach !== 2 && <div class="row next2 after"><Btn id="carry-on" icon="play" onClick={carryOn}>回办公室继续</Btn></div>}
      {S.projects.length >= cap ? <div class="card note"><Icon n="lock" /><p class="grow">{cap} 个项目位都用上了。升级协作区可以同时做更多。</p><Btn onClick={() => jump('项目', 'gear', 'meet')}>看协作区</Btn></div> : S.projects.length > 0 && !ui.coach && <p class="cap">最多同时做 {cap} 个项目，还空 {cap - S.projects.length} 个，{free ? `${free} 个人有空` : '不过人都在忙'}。</p>}
      <Receipts S={S} />
    </> : <>
      {ui.coach === 1 && <CoachList />}
      {S.stage >= 2 && <Auto S={S} />}
      {wait && <div class="card note" id="wait-sum"><Icon n="clock" /><p class="grow">现在一张都接不了。{waitText(wait.w, `「${wait.o.title}」`)}{wait.n > 1 ? `，等得到的 ${wait.n} 张里它最早` : ''}。{S.auto && '自动接单开着，人可能先派去做别的单。'}</p></div>}
      {list.map(o => <OrderCard key={o.id} o={o} S={S} />)}{!live.length && <p class="empty">订单都接完了，几天内会有新的。有空的市场同事越多，来得越快。</p>}
      <article class="card" id="rep-card"><div class="row"><div class="grow"><h4>口碑 {Math.floor(S.rep)}</h4><p>{next ? `到 ${next.rep} 就能接${next.name}` : '所有等级的单都能接了'}</p></div></div>{next && <Meter v={S.rep - D.TIERS[t].rep} max={next.rep - D.TIERS[t].rep} h={10} />}
        <Help q="口碑怎么涨"><p>准时交付就涨，单越大、品质越高涨得越多：现在一张{D.TIERS[t].name}大约 +{Math.round(C.repGain(S, { tier: t }, 65))}。晚交会掉。没派到项目上的人可以「写案例」，也会慢慢涨。</p></Help></article>
      <Fold id="market" title="赛道行情" right="热度越高，报价越高"><div class="grid2">{D.TRACK_KEYS.map(k => { const T = S.tracks[k], d = T.goal - T.heat, lv = C.trackLevel(S, k); return <div class="card heat" key={k}><div class="row"><Track t={k} s={30} /><h4 class="grow">{D.TRACKS[k].name}</h4></div><div class="row"><Spark data={[...T.hist.slice(-9), T.heat]} w={74} h={34} min={0.55} max={1.55} base={1} /><b>{Math.round(T.heat * 100)}%<Icon n={d > 0.06 ? 'up' : d < -0.06 ? 'down' : 'right'} s={16} w={2.6} c={d > 0.06 ? SEM.good : d < -0.06 ? SEM.bad : BASE.mute} /></b></div><p>经验 {lv} 级{lv ? `，报价 +${lv * 4}%` : ''}</p></div>; })}</div></Fold>
    </>}
  </>;
}
export { signed };
