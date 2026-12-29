import { useMemo, useState, useEffect, useRef } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { G, ui, set, act, go, openOrder, openTeam, openProduct, disk, save, emit } from './store.js';
import { Icon, Face, Role, roleOf, Track, Meter, Needs, Spark, Stars, Btn, Sec, CashChart, UsersChart, yen, signed, num, dateOf, moodColor, energyColor } from './bits.jsx';
import { wan } from '../sim/director.js';

const freeKey = S => S.staff.filter(p => !C.projectOf(S, p.id) && !(p.away > 0)).map(p => `${p.id}${p.rest ? 'r' : ''}`).join() + '|' + Object.values(S.gear).join();
const STATE = { work: '在做', idle: '没事做', sell: '在拉客户', rest: '在休息', away: '不在公司', party: '在团建' };
export function stateText(S, p) { const st = C.doing(S, p); if (st === 'work') return `在做「${C.projectOf(S, p.id).title}」`; if (st === 'away') return p.awayWhy === 'study' ? `进修，${Math.ceil(p.away)} 天后回来` : `休假，${Math.ceil(p.away)} 天后回来`; if (st === 'rest' && C.projectOf(S, p.id)) return `歇一下，回来继续「${C.projectOf(S, p.id).title}」`; return STATE[st]; }

/* ---------- 项目 ---------- */
function Race({ P, days, S }) { // 一条赛道：起点、现在、预计完成、期限
  const total = Math.max(P.days, S.day - P.start + (Number.isFinite(days) ? days : P.days)) * 1.04, now = S.day - P.start, end = now + days, late = Number.isFinite(days) && end > P.days + 0.4;
  const x = v => `${Math.min(100, v / total * 100)}%`;
  return <div class="race"><span class="done" style={{ width: x(now) }} />{Number.isFinite(days) && <span class={`plan ${late ? 'late' : ''}`} style={{ left: x(now), width: `calc(${x(end)} - ${x(now)})` }} />}<span class="flag" style={{ left: x(P.days) }}><Icon n="flag" s={16} w={2.4} /></span></div>;
}
function ProjectCard({ P, S }) {
  const f = useMemo(() => C.forecast(S, P, P.team, P.sprint), [P.id, P.team.join(), P.sprint, Math.floor(S.day)]);
  const left = P.due ? Math.ceil(P.due - S.day) : null, late = P.due && S.day + f.days > P.due + 0.4;
  return <article class="card">
    <div class="row"><Track t={P.track} /><div class="grow"><h4>{P.title}</h4><p>{P.kind === 'order' ? `${P.client}，尾款约 ${yen(Math.max(0, P.pay * C.payMul(f.q) * C.lateMul(S, P, S.day + (Number.isFinite(f.days) ? f.days : 0)) - P.paid))}` : P.kind === 'update' ? '产品新版本' : '自家产品'}</p></div><strong class="pct">{Math.floor(C.progress(P.needs) * 100)}<small>%</small></strong></div>
    <Needs needs={P.needs} h={16} text />
    {P.due > 0 && <Race P={P} days={f.days} S={S} />}
    <p class={`cap ${late || !P.team.length ? 'bad' : ''}`}>{!P.team.length ? '没有人在做，先派人' : !Number.isFinite(f.days) ? '人手太少，几乎推不动' : `预计还要 ${Math.ceil(f.days)} 天${left != null ? left < 0 ? `，已晚 ${-left} 天` : `，离期限 ${left} 天` : ''}`}</p>
    <div class="row wrap"><div class="faces">{P.team.map(i => C.person(S, i)).filter(Boolean).map(p => <Face key={p.id} p={p} s={34} />)}</div>
      <label class="switch"><input type="checkbox" id={`sprint-${P.id}`} checked={P.sprint} onChange={() => act(() => { P.sprint = !P.sprint; })} /><i />冲刺</label><Btn kind="soft" onClick={() => openTeam(P.id)}>换人</Btn></div>
  </article>;
}
function OrderCard({ o, S }) {
  const full = S.projects.length >= C.parallel(S), r = useMemo(() => C.recommend(S, o), [o.id, freeKey(S), Math.floor(S.day / 3)]);
  const ok = r.days <= o.days, left = Math.max(1, Math.ceil(o.ttl - (S.day - o.born)));
  return <button type="button" class="card order" id={`order-${o.id}`} onClick={() => openOrder(o.id)}>
    <div class="row"><Track t={o.track} /><div class="grow"><h4>{o.title}</h4><p>{o.client}，{D.TIERS[o.tier].name}{o.bonus ? '，溢价' : ''}</p></div><strong class="pay">{yen(o.pay)}<small>{o.days} 天内交</small></strong></div>
    <Needs needs={o.needs} h={16} text />
    <div class="row"><span class={`fit ${full ? 'wait' : ok ? 'ok' : r.ids.length ? 'hard' : 'wait'}`}><Icon n={full ? 'lock' : ok ? 'check' : r.ids.length ? 'alert' : 'clock'} s={16} w={2.6} />{full ? '项目位满了' : ok ? `${r.ids.length} 人，约 ${Math.ceil(r.days)} 天做完` : r.ids.length ? Number.isFinite(r.days) ? `人手偏紧，约 ${Math.ceil(r.days)} 天` : '现在的人做不动' : '等人空出来'}</span><span class={`ttl ${left <= 5 ? 'bad' : ''}`}>{left} 天后撤单</span></div>
  </button>;
}
export function Orders({ S }) {
  const next = D.TIERS[C.maxTier(S) + 1];
  return <>
    {S.projects.length > 0 && <Sec title="在做" right={`${S.projects.length} / ${C.parallel(S)} 个项目位`}>{S.projects.map(P => <ProjectCard key={P.id} P={P} S={S} />)}</Sec>}
    <Sec title="新订单" right={S.stage >= 2 ? <label class="switch"><input type="checkbox" id="auto" checked={S.auto} onChange={() => act(() => { S.auto = !S.auto; })} /><i />自动接单</label> : `${S.orders.length} 张`}>
      {S.orders.map(o => <OrderCard key={o.id} o={o} S={S} />)}{!S.orders.length && <p class="empty">订单都接完了。空闲的市场同事越多，新单来得越快。</p>}
      {next && <div class="card flat"><div class="row"><div class="grow"><h4>口碑 {Math.floor(S.rep)}</h4><p>到 {next.rep} 就能接{next.name}</p></div></div><Meter v={S.rep - D.TIERS[C.maxTier(S)].rep} max={next.rep - D.TIERS[C.maxTier(S)].rep} c="#FFB400" h={10} /></div>}
    </Sec>
    <Sec title="赛道行情" right="热度越高，报价越高"><div class="grid2">{D.TRACK_KEYS.map(k => { const T = S.tracks[k], d = T.goal - T.heat; return <div class="card heat" key={k}><div class="row"><Track t={k} s={30} /><h4 class="grow">{D.TRACKS[k].name}</h4></div><div class="row"><Spark data={[...T.hist.slice(-9), T.heat]} c={D.TRACKS[k].color} w={74} h={34} min={0.55} max={1.55} base={1} /><b class={d > 0.06 ? 'good' : d < -0.06 ? 'bad' : ''}>{Math.round(T.heat * 100)}%<Icon n={d > 0.06 ? 'up' : d < -0.06 ? 'down' : 'right'} s={16} w={2.6} /></b></div><p>经验 {C.trackLevel(S, k)} 级{C.trackLevel(S, k) ? `，报价 +${C.trackLevel(S, k) * 4}%` : ''}</p></div>; })}</div></Sec>
  </>;
}

/* ---------- 团队 ---------- */
export function Team({ S, page }) {
  if (page && page.person) { const p = C.person(S, page.person); if (p) return <Person S={S} p={p} want={page.want} />; }
  const hire = page && page.hire, seats = D.OFFICES[S.office].seats, low = C.underpaid(S);
  const order = { quit: 0, idle: 1, rest: 2, sell: 3, work: 4, party: 5, away: 6 }, list = S.staff.slice().sort((a, b) => (a.mood < 38 ? -1 : 0) - (b.mood < 38 ? -1 : 0) || order[C.doing(S, a)] - order[C.doing(S, b)] || b.skill - a.skill);
  return <>
    <div class="seats card"><div class="dots" aria-label={`${S.staff.length} 人，${seats} 个工位`}>{Array.from({ length: seats }, (_, i) => { const p = S.staff[i]; return <i key={i} style={p ? { background: p.founder ? '#FFD93B' : D.ROLES[p.role].color } : null} class={p ? '' : 'none'} />; })}</div><div class="legend">{D.ROLE_KEYS.map(r => <span key={r}><i style={{ background: D.ROLES[r].color }} />{D.ROLES[r].name} {S.staff.filter(p => p.role === r).length}</span>)}</div></div>
    <div class="seg" role="tablist"><button type="button" role="tab" aria-selected={!hire} onClick={() => set({ page: null })}>同事 {S.staff.length}</button><button type="button" role="tab" id="tab-hire" aria-selected={!!hire} onClick={() => set({ page: { hire: true } })}>招人 {C.seatsFree(S) > 0 ? `空 ${C.seatsFree(S)} 位` : '满座'}</button></div>
    {hire ? <Hire S={S} /> : <>
      {low.length > 0 && <div class="card note"><Icon n="coin" /><p class="grow">{low.length === 1 ? low[0].name : `${low.length} 个人`}能力涨了，薪水却低于市场，心情会慢慢掉。</p><Btn onClick={() => act(C.raiseAll, 'coin')}>调到市场价</Btn></div>}
      {list.map(p => <button type="button" class={`card person ${p.mood < 38 ? 'warn' : ''}`} key={p.id} onClick={() => go('person', p.id)}><Face p={p} s={48} /><div class="grow"><h4>{p.founder ? `${p.name}（创始人）` : p.name} {roleOf(p)}</h4><p>{stateText(S, p)}</p><div class="duo"><span><Icon n={p.mood < 38 ? 'sad' : 'smile'} s={16} c={moodColor(p.mood)} /><Meter v={p.mood} c={moodColor(p.mood)} h={7} /></span><span><Icon n="bolt" s={16} c={energyColor(p.energy)} /><Meter v={p.energy} c={energyColor(p.energy)} h={7} /></span></div></div><Icon n="right" s={18} /></button>)}</>}
  </>;
}
function Hire({ S }) {
  const free = C.seatsFree(S), nx = D.OFFICES[S.office + 1], run = C.runway(S), lack = C.shortRole(S), cands = S.candidates.slice().sort((a, b) => (b.role === lack) - (a.role === lack));
  return <>
    {free <= 0 && <div class="card note"><Icon n="office" /><p class="grow">{nx ? `工位坐满了。${S.stage >= nx.stage ? '' : `到${D.STAGES[nx.stage].name}可以`}搬去${nx.name}，有 ${nx.seats} 个工位。` : '工位坐满了，这已经是最大的办公室。'}</p>{nx && <Btn onClick={() => go('gear', 'move')}>去看看</Btn>}</div>}
    {cands.map(c => <article class={`card cand ${c.role === lack ? 'lack' : ''}`} key={c.id}><div class="row"><Face p={c} s={52} /><div class="grow"><h4>{c.name} {roleOf(c)}{c.role === lack && <span class="tagl">正缺</span>}</h4><p>{D.ROLES[c.role].does}</p></div><strong class="pay">{yen(c.pay)}<small>每月</small></strong></div>
      <div class="cmp"><span>能力</span><Meter v={c.skill} c={D.ROLES[c.role].color} h={12} mark={teamAvg(S, c.role)} /><b>{Math.round(c.skill)}</b></div>
      <div class="row"><p class="grow cap">{teamAvg(S, c.role) == null ? `团队里还没有${D.ROLES[c.role].name}` : '竖线是你团队同岗的平均'}</p><Btn kind="main" disabled={free <= 0 || S.cash < c.pay} onClick={() => act(() => C.hire(S, c.id), 'sign')}>入职，签约费 {yen(c.pay)}</Btn></div></article>)}
    {!S.candidates.length && <p class="empty">这批人选都聊完了。</p>}
    <Sec title="定向猎聘" right={`${yen(C.huntCost(S))} 一次，来 3 位`}><div class="grid4">{D.ROLE_KEYS.map(r => <button type="button" key={r} class={`pickrole ${r === lack ? 'lack' : ''}`} style={{ background: D.ROLES[r].soft, color: D.ROLES[r].color }} disabled={S.cash < C.huntCost(S)} onClick={() => act(() => C.hunt(S, r), 'coin')}><b>{D.ROLES[r].name}</b><small>{r === lack ? '正缺' : `${S.staff.filter(p => p.role === r).length} 人`}</small></button>)}</div><p class="cap">每 30 天也会自动换一批人选。{Number.isFinite(run) ? `不接新单的话，现金还能撑 ${run.toFixed(1)} 个月。` : '产品收入已经盖过固定开支。'}</p></Sec>
  </>;
}
const teamAvg = (S, r) => { const a = S.staff.filter(p => p.role === r); return a.length ? C.sum(a.map(p => p.skill)) / a.length : null; };
function Person({ S, p, want }) {
  const fix = want || (p.mood < 50 ? C.bestFix(S, p) : null);
  const parts = C.moodParts(S, p), goal = Math.round(C.moodGoal(S, p)), mk = D.marketPay(p.skill), up = p.pay < mk * 0.99 ? mk : Math.round(p.pay * 1.08 / 100) * 100, [ask, setAsk] = useState(false), lv = D.levelOf(p.skill), nextLv = D.LEVELS[lv] || 100;
  return <>
    <button type="button" class="back" onClick={() => { if (G.scene) G.scene.focus = null; set({ page: null }); }}><Icon n="left" s={18} />全部同事</button>
    <article class="card hero"><Face p={p} s={76} /><div class="grow"><h2>{p.name}</h2><p>{roleOf(p)} {stateText(S, p)}</p><p>已交付 {p.done} 个项目，每天产出 {C.outputOf(S, p).toFixed(1)} 点</p></div></article>
    <article class="card stats"><div><span>能力</span><Meter v={p.skill} c={D.ROLES[p.role].color} h={12} mark={nextLv < 100 ? nextLv : null} /><b>{Math.round(p.skill)}</b></div><div><span>精力</span><Meter v={p.energy} c={energyColor(p.energy)} h={12} mark={20} /><b>{Math.round(p.energy)}</b></div><div><span>心情</span><Meter v={p.mood} c={moodColor(p.mood)} h={12} mark={goal} /><b>{Math.round(p.mood)}</b></div></article>
    <Sec title="心情为什么是这样" right={goal > p.mood + 1.5 ? '正在变好' : goal < p.mood - 1.5 ? '正在变差' : '稳定'}><div class="card parts">{parts.map(x => <div key={x.k}><span>{x.k}</span><i><em class={x.v < 0 ? 'neg' : ''} style={{ width: `${Math.min(50, Math.abs(x.v))}%` }} /></i><b class={x.v < 0 ? 'bad' : ''}>{x.v > 0 ? '+' : x.v < 0 ? '−' : ''}{Math.abs(x.v)}</b></div>)}</div></Sec>
    {!p.founder && <Sec title="薪水" right={`市场价 ${yen(mk)}`}><div class="card stats"><div><span>现在</span><Meter v={p.pay} max={Math.max(p.pay, mk) * 1.15} c={p.pay < mk * 0.93 ? '#E5383B' : '#12A150'} h={12} mark={mk} /><b class="w">{yen(p.pay)}</b></div></div></Sec>}
    <div class="acts">{!p.founder && <Btn icon="coin" id="do-raise" kind={fix === 'raise' ? 'main' : ''} onClick={() => act(() => C.raise(S, p.id), 'coin')}>涨到 {yen(up)}</Btn>}<Btn icon="study" id="do-train" kind={fix === 'train' ? 'main' : ''} disabled={p.away > 0 || S.cash < C.trainCost(p)} onClick={() => act(() => C.train(S, p.id), 'sign')}>进修 14 天，能力 +{C.trainGain(p)}，{yen(C.trainCost(p))}</Btn><Btn icon="sofa" id="do-break" kind={fix === 'break' ? 'main' : ''} disabled={p.away > 0} onClick={() => act(() => C.giveBreak(S, p.id))}>放 5 天假，精力回满</Btn>
      {!p.founder && (ask ? <div class="card note"><p class="grow">解约要付一个月薪水 {yen(p.pay)}，其他人心情也会掉一点。</p><Btn onClick={() => setAsk(false)}>算了</Btn><Btn kind="danger" onClick={() => { act(() => C.fire(S, p.id), 'drop'); set({ page: null }); if (G.scene) G.scene.focus = null; }}>确定解约</Btn></div> : <Btn kind="ghost" onClick={() => setAsk(true)}>解约</Btn>)}</div>
  </>;
}

/* ---------- 产品 ---------- */
export function Products({ S }) {
  const slots = C.productSlots(S), making = S.projects.filter(p => p.kind === 'product'), cap = C.serverCap(S), total = C.users(S), [ask, setAsk] = useState(0);
  if (!slots) return <div class="lockbox"><Icon n="lock" s={44} /><h3>拿到天使轮后解锁</h3><p>接单是干一次收一次的钱。自家产品上线后，每个用户每月都会付钱。</p><Btn kind="main" onClick={() => go('company')}>看天使轮条件</Btn></div>;
  const room = slots - S.products.length - making.length;
  return <>
    {S.products.length > 0 && <article class="card stats"><div><span>服务器</span><Meter v={total} max={cap} c={total > cap * 0.92 ? '#E5383B' : total > cap * 0.7 ? '#F08A00' : '#12A150'} h={12} /><b class="w">{num(total)} / {num(cap)}</b></div>{total > cap * 0.85 && (S.gear.server < 3 ? <div class="row"><p class="grow cap bad">快满了，用户涨不动</p><Btn onClick={() => go('gear', 'server')}>去扩容</Btn></div> : <p class="cap">服务器已是最高级，总用户到这里封顶。想多赚，去做单价高的赛道。</p>)}</article>}
    {S.products.map(p => { const up = S.projects.find(x => x.product === p.id), old = p.fresh < 0.6, inc = C.productIncome(S, p); return <article class="card" key={p.id}>
      <div class="row"><Track t={p.track} /><div class="grow"><h4>{p.name} <small>第 {p.ver} 版</small></h4><p>{D.TRACKS[p.track].name}，品质 <Stars q={p.q} /></p></div><strong class="pay">{yen(inc)}<small>每月</small></strong></div>
      <UsersChart hist={[...p.hist, p.users]} cap={Math.max(0, cap - total + p.users)} want={C.demand(S, p)} c={D.TRACKS[p.track].color} />
      <div class="stats"><div><span>用户</span><Meter v={p.users} max={C.demand(S, p)} c={D.TRACKS[p.track].color} h={10} /><b class="w">{num(p.users)}</b></div><div><span>新鲜度</span><Meter v={p.fresh * 100} c={old ? '#E5383B' : '#12A150'} h={10} /><b class="w">{Math.round(p.fresh * 100)}%</b></div></div>
      <div class="row wrap">{up ? <p class="grow cap">新版本开发中，{Math.floor(C.progress(up.needs) * 100)}%</p> : <><p class="grow cap">{old ? '用户开始觉得旧了，该更新了' : '新鲜度会慢慢掉，更新版本能拉回来'}</p><Btn kind={old ? 'main' : 'soft'} onClick={() => openProduct(p.track, p)}>做新版本</Btn></>}</div>
      {ask === p.id ? <div class="card note"><p class="grow">下线后用户和收入都会消失。</p><Btn onClick={() => setAsk(0)}>算了</Btn><Btn kind="danger" onClick={() => { act(() => C.closeProduct(S, p.id), 'drop'); setAsk(0); }}>确定下线</Btn></div> : <button type="button" class="link" onClick={() => setAsk(p.id)}>下线这个产品</button>}
    </article>; })}
    {making.map(P => <ProjectCard key={P.id} P={P} S={S} />)}
    {room > 0 ? <Sec title="做一款新产品" right={`还能做 ${room} 款`}><div class="grid2">{D.TRACK_KEYS.map(k => { const j = C.productJob(S, k), T = S.tracks[k], per = D.TRACKS[k].arpu, busy = S.products.some(p => p.track === k); return <button type="button" class="card newp" id={`new-${k}`} key={k} onClick={() => openProduct(k)}><div class="row"><Track t={k} s={34} /><h4 class="grow">{j.title}</h4></div><div class="mini"><span>市场</span><Meter v={D.TRACKS[k].market * (0.6 + 0.4 * T.heat)} max={48000} c={D.TRACKS[k].color} h={8} /></div><div class="mini"><span>单价</span><Meter v={per} max={17} c="#FFB400" h={8} /></div><Needs needs={j.needs} h={12} /><p>{busy ? '这条赛道已有一款' : `投入 ${yen(C.productCost(S, j))}`}</p></button>; })}</div><p class="cap">市场大的单价低，单价高的市场小。经验多的赛道，用户上限更高。</p></Sec>
      : slots < 3 && <p class="empty">到{D.STAGES[S.stage + 1].name}可以多做一款产品。</p>}
  </>;
}

/* ---------- 办公室 ---------- */
export function Office({ S, page }) {
  const nx = D.OFFICES[S.office + 1], now = D.OFFICES[S.office], lim = C.gearLimit(S), ref = useRef(null), want = page && page.gear;
  useEffect(() => { if (want && ref.current) ref.current.querySelector(`#gear-${want}`)?.scrollIntoView({ block: 'center', behavior: ui.calm ? 'auto' : 'smooth' }); }, [want]);
  return <div ref={ref}>
    <Sec title={now.name} right={`${S.staff.length} / ${now.seats} 个工位`}><p class="cap">{now.note}。租金每月 {yen(now.rent)}。</p>
      {nx && <article class={`card move ${want === 'move' ? 'hot' : ''}`} id="gear-move"><div class="plan"><i style={{ width: 34 + S.office * 10, height: 26 + S.office * 6 }} /><Icon n="right" s={22} w={2.6} /><i class="big" style={{ width: 50 + S.office * 14, height: 38 + S.office * 8 }} /></div><div class="row"><div class="grow"><h4>{nx.name}</h4><p>{nx.seats} 个工位，全员心情 +{nx.comfort - now.comfort}，租金每月 {yen(nx.rent)}</p></div></div><Btn kind="main" disabled={S.stage < nx.stage || S.cash < nx.move} onClick={() => act(C.moveOffice, 'win')}>{S.stage < nx.stage ? `${D.STAGES[nx.stage].name}后可以搬` : `搬家，${yen(nx.move)}`}</Btn></article>}</Sec>
    <Sec title="设备" right="装好后在场景里看得到"><div class="grid2">{D.GEAR_KEYS.map(k => { const g = D.GEAR[k], l = S.gear[k], L = g.levels[l], N = g.levels[l + 1], lock = N && l + 1 > lim; return <article class={`card gear ${want === k ? 'hot' : ''}`} id={`gear-${k}`} key={k}><div class="row"><span class="gi"><Icon n={g.icon} s={26} /></span><div class="grow"><h4>{g.name}</h4><span class="pips">{[1, 2, 3].map(i => <i key={i} class={i <= l ? 'on' : ''} />)}</span></div></div><p>{L.name}</p><p class="eff">{g.what} <b>{g.fmt(L.v)}</b>{N && <><Icon n="right" s={14} w={3} /><b class="good">{g.fmt(N.v)}</b></>}</p>{k === 'meet' && <p class="eff">项目位 <b>{L.cap}</b>{N && <><Icon n="right" s={14} w={3} /><b class="good">{N.cap}</b></>}</p>}
      {N ? <Btn kind={lock ? '' : 'main'} disabled={lock || S.cash < N.up} onClick={() => act(() => C.upgradeGear(S, k), 'win')}>{lock ? '搬家后可升' : `${yen(N.up)}`}</Btn> : <p class="cap good">已是最高级</p>}</article>; })}</div></Sec>
    <Sec title="福利" right={`每月 ${yen(D.PERKS[S.perk].cost * S.staff.length)}`}><div class={`perks ${want === 'perk' ? 'hot' : ''}`} id="gear-perk" role="radiogroup" aria-label="福利">{D.PERKS.map((p, i) => <button type="button" role="radio" aria-checked={S.perk === i} key={i} onClick={() => act(() => C.setPerk(S, i))}><span class="bar" style={{ height: 14 + i * 14 }} /><b>{p.name}</b><small>心情 +{p.mood}</small><small>{p.cost ? `每人 ${p.cost} 元` : '不花钱'}</small></button>)}</div>
      <Btn icon="gift" id="gear-party" kind={want === 'party' ? 'main wide' : 'wide'} disabled={C.partyReady(S) > 0 || S.cash < C.partyCost(S) || S.staff.length < 2} onClick={() => act(C.party, 'win')}>{S.staff.length < 2 ? '招到同事后可以团建' : C.partyReady(S) > 0 ? `${C.partyReady(S)} 天后可以再团建` : `团建两天，全员心情 +9，${yen(C.partyCost(S))}`}</Btn></Sec>
  </div>;
}

/* ---------- 公司 ---------- */
const INC = [['project', '项目', '#2F6BFF'], ['product', '产品', '#7A45E6'], ['other', '补贴', '#0A9DB0'], ['funding', '融资', '#FFB400']], EXP = [['pay', '薪水', '#F0427F'], ['rent', '租金', '#F08A00'], ['gear', '设备', '#7C84A8'], ['perk', '福利', '#16A05A'], ['invest', '投入', '#1B1B2F']];
export function Goals({ S }) { const gs = C.goals(S), ready = C.stageReady(S); if (S.stage >= 4) return <article class="card ipo"><h4>已经上市</h4><p>市值 {yen(C.valuation(S))}，你持有 {Math.round(S.equity * 100)}%</p></article>; return <Sec title={S.stage === 3 ? '敲钟条件' : `进入${D.STAGES[S.stage + 1].full}`} right={`${gs.filter(g => g.ok).length} / ${gs.length}`}><div class="card goals">{gs.map(g => <button type="button" key={g.k} class={g.ok ? 'ok' : ''} onClick={() => go(g.go)}><span class="tick">{g.ok && <Icon n="check" s={16} w={3} />}</span><span class="grow"><em>{g.name}<b>{g.fmt === 'm' ? wan(g.now) : num(g.now)} / {g.fmt === 'm' ? wan(g.need) : num(g.need)}</b></em><Meter v={Math.max(0, g.now)} max={g.need} c={g.ok ? '#12A150' : '#2F6BFF'} h={8} /></span><Icon n="right" s={16} /></button>)}</div>{<Btn kind="main wide" id="advance" disabled={!ready} onClick={() => go(S.stage === 3 ? 'ipo' : 'fund')}>{S.stage === 3 ? ready ? '去敲钟' : '条件齐了就能敲钟' : ready ? '去见投资人' : '条件齐了就能融资'}</Btn>}</Sec>; }
export function Company({ S }) {
  const out = useMemo(() => C.outlook(S), [Math.floor(S.day), S.projects.length, S.staff.length, S.perk, S.office]), m = C.monthly(S), last = S.months[S.months.length - 1], cur = S.day % 30 > 8 || !last ? S.cur : last, inc = C.sum(INC.map(x => cur[x[0]])), exp = C.sum(EXP.map(x => cur[x[0]])), mx = Math.max(inc, exp, 1), run = C.runway(S);
  const [more, setMore] = useState(false);
  const flow = (name, rows, tot) => <div class="flow"><div class="row"><span class="grow">{name}</span><b>{yen(tot)}</b></div><div class="stack" style={{ width: `${Math.max(3, tot / mx * 100)}%` }}>{rows.filter(r => cur[r[0]] > 0).map(r => <i key={r[0]} style={{ flexGrow: cur[r[0]], background: r[2] }} title={`${r[1]} ${yen(cur[r[0]])}`} />)}</div><div class="legend">{rows.filter(r => cur[r[0]] > 0).map(r => <span key={r[0]}><i style={{ background: r[2] }} />{r[1]} {wan(cur[r[0]])}</span>)}</div></div>;
  return <>
    {(S.cash < 0 || out.low < 0) && <Sec title="钱不够了，马上能做的"><div class="acts tight">{S.orders.length > 0 && <Btn icon="orders" onClick={() => go('orders')}>接一单，签约就有三成定金</Btn>}{S.perk > 0 && <Btn icon="gift" onClick={() => act(() => C.setPerk(S, S.perk - 1), 'drop')}>福利降到「{D.PERKS[S.perk - 1].name}」，每月省 {yen((D.PERKS[S.perk].cost - D.PERKS[S.perk - 1].cost) * S.staff.length)}</Btn>}{m.pay > 0 && <Btn icon="team" onClick={() => go('team')}>薪水每月 {yen(m.pay)}，看看团队</Btn>}</div></Sec>}
    <Goals S={S} />
    <Sec title="现金" right={Number.isFinite(run) ? `不接新单能撑 ${run.toFixed(1)} 个月` : '产品收入盖过了开支'}><article class="card"><CashChart S={S} out={out} /><p class={`cap ${out.low < 0 ? 'bad' : ''}`}>{out.low < 0 ? '照现在的项目推算，90 天内账户会见底。' : out.drops.length ? '圆点是预计交付、尾款到账的日子。' : '手上没有待收的尾款，虚线只剩固定开支。'}</p></article></Sec>
    <Sec title={cur === S.cur ? '本月进出' : '上月进出'} right={signed(inc - exp)}><article class="card">{flow('收入', INC, inc)}{flow('支出', EXP, exp)}<p class="cap">固定开支每月 {yen(m.fixed)}，产品收入每月 {yen(m.product)}。</p></article></Sec>
    <Sec title="动态"><ol class="log card">{S.log.slice(0, more ? 40 : 6).map((l, i) => { const d = dateOf(l.day); return <li key={i} class={l.type}><time>{d.y} 年 {d.m} 月</time><span>{l.text}{l.amount ? <b> {signed(l.amount)}</b> : null}</span></li>; })}{!S.log.length && <li><span>还没有动态</span></li>}</ol>{S.log.length > 6 && <button type="button" class="link" onClick={() => setMore(!more)}>{more ? '收起' : '看更多'}</button>}</Sec>
    <Btn kind="wide" icon="menu" onClick={() => set({ modal: 'settings' })}>存档与设置</Btn>
  </>;
}
