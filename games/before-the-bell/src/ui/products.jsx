// 产品面板：已上线（有多少人用、每月多少钱、在涨还是在跌）和研发（要花多少、谁能做、多久）
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { ui, set, act, jump, go, openProduct } from './store.js';
import { Icon, Track, Meter, Stars, Btn, Sec, Seg, Run, Faces, UsersChart, yen, yens, gap, num } from './bits.jsx';
import { ProjectCard } from './panels.jsx';
import { BASE, BRAND, ROLE, SEM } from '../design.js';
import { play } from '../../../../shared/sound.js';

const back = v => !Number.isFinite(v) || v > 12 ? '一年内收不回来' : v < 1 ? '不到 1 个月' : `约 ${Math.ceil(v)} 个月`;
export function Products({ S, page }) {
  const slots = C.productSlots(S), making = S.projects.filter(p => p.kind !== 'order'), n = S.products.length, now = page && page.lab || !(page && page.live) && !n ? 'lab' : 'live';
  if (!slots) return <div class="lockbox"><Icon n="lock" s={44} /><h3>进入天使轮阶段后解锁</h3><p>接单是干一次收一次的钱。自家产品上线后，每个用户每月都会付钱。</p><p class="cap">拿不拿投资都行，条件齐了就能进天使轮。</p><Btn kind="main" onClick={() => jump('产品', 'company')}>看天使轮条件</Btn></div>;
  return <>
    <Seg now={now} items={[['live', '已上线', n], ['lab', '研发', making.length || null]]} on={k => { play('tap'); set({ page: { [k]: true }, trail: [] }); }} />
    {now === 'live' ? <Live S={S} /> : <Lab S={S} making={making} n={n} slots={slots} patent={!!(page && page.patent)} />}
  </>;
}

/* ---------- 已上线 ---------- */
function Trend({ v }) {
  if (v == null) return <><b>刚上线</b><small>过半个月看得出涨跌</small></>;
  const flat = Math.abs(v) < 0.02; return <><b class={flat ? '' : v > 0 ? 'good' : 'bad'}>{flat ? '持平' : `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`}<Icon n={flat ? 'right' : v > 0 ? 'up' : 'down'} s={16} w={2.8} /></b><small>近 30 天</small></>;
}
function Live({ S }) {
  const cap = C.serverCap(S), total = C.users(S), load = total / cap, room = C.productSlots(S) - S.products.length - S.projects.filter(p => p.kind === 'product').length;
  if (!S.products.length) return <div class="empty"><p>还没有上线的产品。</p><Btn onClick={() => set({ page: { lab: true } })}>去研发</Btn></div>;
  return <>
    {S.products.map(p => <ProductCard key={p.id} S={S} p={p} cap={cap} total={total} />)}
    <article class="card stats" id="server"><div><span>服务器</span><Meter v={total} max={cap} c={load > 0.92 ? SEM.bad : load > 0.7 ? SEM.warn : BASE.ink2} h={12} /><b class="w">{num(total)} / {num(cap)} 人</b></div><div class="row"><p class="grow cap">所有产品共用，装满后新用户进不来。</p>{S.gear.server < 3 && <Btn onClick={() => jump('产品', 'gear', 'server')}>看扩容</Btn>}</div></article>
    {room > 0 && <p class="cap">还能再做 {room} 款产品，在「研发」里立项。</p>}
  </>;
}
function ProductCard({ S, p, cap, total }) {
  const k = [p.id, ui.rev, Math.floor(S.day)], [ask, setAsk] = useState(false), upg = S.projects.find(x => x.product === p.id), inc = C.productIncome(S, p), want = C.demand(S, p), on = C.adOn(S, p), ad = C.adPlan(S, p), fact = C.productFact(S, p);
  const q = useMemo(() => { if (upg) return null; const j = C.productJob(S, p.track, p), r = C.recommend(S, j); return { r, ...C.productQuote(S, j, r.ids) }; }, k);
  const yen = yens(inc, ...(q ? [q.fee, ...(q.plan && q.r.ids.length ? [Math.max(0, q.plan.gain)] : [])] : []), ...(on || ad.room < 0.05 ? [] : [ad.cost, ad.gain]));
  return <article class="card product" id={`product-${p.id}`}>
    <div class="row"><Track t={p.track} /><div class="grow"><h4>{p.name} <small>第 {p.ver} 版</small></h4><p>{D.TRACKS[p.track].name}</p></div></div>
    <div class="facts"><div><b>{num(p.users)}</b><small>人在用</small></div><div><b>{yen(inc)}</b><small>每月收入</small></div><div><Trend v={C.trend(S, p)} /></div></div>
    <p class={`fact ${fact.bad ? 'bad' : ''}`} id={`fact-${p.id}`}><Icon n={fact.bad ? 'alert' : 'products'} s={16} w={2.4} />{fact.text}</p>
    {upg ? <p class="cap">第 {p.ver + 1} 版开发中，做了 {Math.floor(C.progress(upg.needs) * 100)}%。</p>
      : <div class="row deal"><div class="grow"><b>做新版本</b><p>{q.r.ids.length && Number.isFinite(q.f.days) ? <>占用 {q.r.ids.length} 人约 {Math.ceil(q.f.days)} 天，现在付 {yen(q.fee)}。一年大约多收 {yen(Math.max(0, q.plan.gain))}</> : `现在付 ${yen(q.fee)}，不过没有人空着`}</p></div><Btn id={`update-${p.id}`} onClick={() => openProduct(p.track, p)}>安排</Btn></div>}
    {on ? <p class="cap">推广还有 {Math.ceil(p.adUntil - S.day)} 天，用户涨得更快。</p> : <div class="row deal"><div class="grow"><b>推广 30 天</b><p>{ad.room < 0.05 ? '想用的人差不多都来了，推广没有效果' : <>约多来 {num(ad.more)} 人。四个月里花 {yen(ad.cost)}，多收约 {yen(ad.gain)}</>}</p></div><Btn id={`ad-${p.id}`} disabled={S.cash < ad.cost || ad.room < 0.05} onClick={() => act(() => C.startAd(S, p.id), 'coin')}>付 {yen(ad.cost)}</Btn></div>}
    <details class="help"><summary><span class="q"><Icon n="menu" s={13} /></span>曲线和更多数据</summary>
      <UsersChart hist={[...(p.hist[0] === 0 ? p.hist.slice(1) : p.hist), p.users]} cap={Math.max(0, cap - total + p.users)} want={want} />
      <div class="stats"><div><span>品质</span><Stars q={p.q} /><b class="w">{p.q}</b></div><div><span>市场</span><Meter v={p.users} max={want} h={10} /><b class="w">{num(p.users)} / {num(want)}</b></div><div><span>单价</span><Meter v={C.arpu(S, p)} max={22} h={10} /><b class="w">每月 {C.arpu(S, p).toFixed(1)} 元</b></div><div><span>新鲜度</span><Meter v={p.fresh * 100} c={p.fresh < 0.6 ? SEM.bad : BASE.ink2} h={10} /><b class="w">{Math.round(p.fresh * 100)}%</b></div></div>
      <p class="cap">市场容量是愿意用它的人数上限，品质、新鲜度和赛道热度会改变它。新鲜度每天掉一点，做新版本能回满，「维护产品」能让它掉得慢。</p>
      {ask ? <div class="card note"><p class="grow">下线后，{num(p.users)} 个用户和每月 {yen(inc)} 都会消失，找不回来。</p><Btn onClick={() => setAsk(false)}>算了</Btn><Btn kind="danger" id={`off-yes-${p.id}`} onClick={() => act(() => C.closeProduct(S, p.id), 'drop')}>确定下线</Btn></div> : <button type="button" class="link" id={`off-${p.id}`} onClick={() => setAsk(true)}>下线这个产品…</button>}
    </details>
  </article>;
}

/* ---------- 研发 ---------- */
function Lab({ S, making, n, slots, patent }) {
  const room = slots - n - making.filter(p => p.kind === 'product').length, k = [ui.rev, Math.floor(S.day)];
  const free = C.freeStaff(S).length, full = S.projects.length >= C.parallel(S);
  // 和点进去看到的是同一批空闲的人、同一种算法
  const plans = useMemo(() => room > 0 ? D.TRACK_KEYS.map(t => { const j = C.productJob(S, t), r = C.recommend(S, j); return { t, j, r, q: C.productQuote(S, j, r.ids) }; }) : [], k), top = Math.max(1, ...plans.map(x => x.q.plan ? x.q.plan.i90 : 0));
  return <>
    {making.map(P => <ProjectCard key={P.id} P={P} S={S} />)}
    {room > 0 ? <Sec title="做一款新产品" right={`还能做 ${room} 款`}>
      <p class="cap">{full ? `${C.parallel(S)} 个项目位都用上了，要等一个交付，或升级协作区。` : free ? `按现在空着的 ${free} 个人估算。` : '现在没有人空着，等有人交付再来看工期。'}</p>
      {plans.map(({ t, j, r, q }) => { const ok = q.plan && r.days <= 90, yen = yens(q.fee, ...(ok ? [q.total, q.plan.i90] : [])); return <button type="button" class="card newp" id={`new-${t}`} key={t} onClick={() => openProduct(t)}><div class="row"><Track t={t} s={38} /><div class="grow"><h4>{j.title}</h4><p>{D.TRACKS[t].name}{S.products.some(p => p.track === t) ? '，这条赛道已有一款' : ''}</p></div><strong class="pay">{yen(q.fee)}<small>现在付，开发费</small></strong></div>
        {ok ? <><div class="row who2"><Faces people={r.ids.map(i => C.person(S, i)).filter(Boolean)} s={28} /><p class="grow">约 {Math.ceil(q.f.days)} 天做完。加上这段时间的工资，总成本约 {yen(q.total)}</p></div><Meter v={q.plan.i90} max={top} c={BRAND.main} h={8} /><p>上线 3 个月时，估计 {num(q.plan.u90)} 人用、每月收 {yen(q.plan.i90)}，{back(q.plan.back)}{q.plan.back <= 12 ? '收回总成本' : ''}。</p></> : <p>{free ? '空着的人 90 天内做不出来，等人手多一点。' : '没有人空着。'}</p>}</button>; })}
      <p class="cap">收入和回本都是按现在的行情推的，不保证。市场大的单价低，单价高的市场小。</p></Sec>
      : slots < 3 && <p class="empty">{`进入 ${D.STAGES[S.stage + 1].name}阶段后，可以多做一款产品。`}</p>}
    <Patents S={S} hot={patent} />
  </>;
}
/** 专利：现在几项、下一项走到哪、谁在攒、能不能花钱加快 */
function Patents({ S, hot }) {
  const need = C.patentNeed(S), c = C.filingCost(S), wait = C.filingWait(S), lab = S.staff.filter(p => p.role === 'algo' && !(p.away > 0)), ref = useRef(null);
  useEffect(() => { if (hot && ref.current) ref.current.scrollIntoView({ block: 'center', behavior: ui.calm ? 'auto' : 'smooth' }); }, [hot]);
  return <Sec title="专利" right={`${S.patents} 项，产品单价 +${Math.min(30, S.patents * 2)}%`}><article class={`card ${hot ? 'hot' : ''}`} id="patents" ref={ref}><div class="stats"><div><span>下一项</span><Meter v={S.research} max={need} c={ROLE.algo.main} h={12} /><b class="w">{Math.floor(Math.min(1, S.research / need) * 100)}%</b></div></div>
    <p>{lab.length ? `${lab.length} 位算法同事，做项目或「攒专利」时进度都会走。` : '还没有算法同事，专利只能靠花钱申请。'}请事务所集中申请，一次往前推 {Math.round(D.FILING.boost * 100)}%，专利越多越贵。</p>
    <div class="row pays"><Run S={S} once={c} y={yens(c, ...gap(S, c))} /><Btn icon="medal" id="do-patent" disabled={wait > 0 || S.cash < c} onClick={() => act(C.filePatent, 'sign')}>{wait > 0 ? `${wait} 天后可以再请` : `集中申请，${yens(c, ...gap(S, c))(c)}`}</Btn></div></article></Sec>;
}
