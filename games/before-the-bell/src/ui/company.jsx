// 公司面板：先看这一阶段要什么、公司现在怎么样；账目、曲线、动态点开才看
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { ui, set, act, go, jump, checkpoints, valid, A } from './store.js';
import { Icon, Meter, Btn, Sec, Run, Help, Fold, CashChart, RevChart, yen, yens, signed, num, dateOf, dayText, months, wan, wanOf } from './bits.jsx';
import { BASE, BRAND, SEM } from '../design.js';

const INC = [['project', '项目'], ['product', '产品'], ['other', '补贴'], ['funding', '融资']], EXP = [['pay', '薪水'], ['rent', '租金'], ['gear', '设备'], ['perk', '福利'], ['invest', '投入']];
const HINT = {
  done: '做完客户的单就算，晚交的也算', rep: '准时交付就涨，单越大、品质越高涨得越多', heads: '包括你自己', rev: '只算已经交付的收入，定金不算；满 90 天的会滚出去',
  profit: '近 90 天营收，减去同期所有开支', prod: '在「产品」里开工，做完就上线', users: '所有产品的用户加起来', share: '近 90 天里，产品收入占全部营收的比例',
  senior: '能力到 55 就是 L4；做项目和进修都会涨', patent: '算法同事做项目、或没事时「攒专利」，都会往前走；也能请事务所加快', mood: '点进每个人能看到心情由什么组成',
};
const UNIT = { done: '个项目', rep: '点口碑', heads: '个人', prod: '款产品', users: '个用户', senior: '位骨干', patent: '项专利', mood: '点心情' };
const TO = { orders: 'orders', hire: 'hire', products: 'products', patent: 'patent', team: 'team', company: 'company' };
const gv = (g, v) => g.fmt === 'm' ? wanOf(g.now, g.need)(v) : g.fmt === 'p' ? `${v}%` : num(v);
const lack = g => { const v = g.need - Math.max(0, g.now); return g.fmt === 'm' ? `差 ¥${wanOf(g.now, g.need, v)(v)}` : g.fmt === 'p' ? `差 ${v} 个百分点` : `差 ${num(v)} ${UNIT[g.k] || ''}`; };

export function Goals({ S }) {
  const gs = C.goals(S), ready = C.stageReady(S), ease = C.easeOf(S), gate = C.atGate(S), last = S.stage === 3, G3 = D.GATES[S.step], R = D.ROAD[Math.min(4, S.stage + 1)];
  if (S.stage >= 4) return <article class="card ipo"><h4>已经上市</h4><p>市值 {yen(C.valuation(S))}，你持有 {Math.round(S.equity * 100)}%</p></article>;
  const at = g => g.k === 'rev' ? go('rev') : g.k === 'profit' ? go('profit') : g.k === 'senior' ? jump('公司', 'senior') : jump('公司', TO[g.go] || g.go);
  return <Sec id="goals" title={last ? `上市前第 ${S.step + 1} 关：${G3.name}` : `下一站：${D.STAGES[S.stage + 1].name}`} right={`${gs.filter(g => g.ok).length} / ${gs.length}`}>
    <p class="cap">{last ? `三关是规模、质量、盈利，过完就能敲钟。` : R.is}{!last && R.gain ? `到那时：${R.gain}` : ''}</p>
    {ready && <Btn kind="main wide" id="advance" onClick={() => go(last ? gate ? 'gate' : 'ipo' : 'fund')}>{last ? gate ? `过${G3.name}` : '去敲钟' : `进入${D.STAGES[S.stage + 1].full}`}</Btn>}
    <div class="card goals">{gs.map(g => <button type="button" key={g.k} id={`goal-${g.k}`} class={g.ok ? 'ok' : ''} onClick={() => at(g)}><span class="tick">{g.ok && <Icon n="check" s={16} w={3} />}</span><span class="grow"><em>{g.name}<b>{gv(g, g.now)} / {gv(g, g.need)}</b></em><Meter v={Math.max(0, g.now)} max={g.need} c={g.ok ? SEM.good : BASE.ink2} h={8} /><small>{!g.ok && !S.met && <b class="lack">{lack(g)}。</b>}{HINT[g.k]}</small></span><Icon n="right" s={16} /></button>)}</div>
    {S.met && <p class="cap">条件已经齐过一次，锁定了，之后营收滚出去也不会收回。什么时候往下走由你定。</p>}
    {ease > 0 && !S.met && <p class="cap">有一阵子没进展，投资人把门槛放宽到了原来的 {Math.round(100 - ease * 100)}%。</p>}
    </Sec>;
}
/** 账户是负的：把倒计时、缺口、期限前能进的钱摆在一起，不承诺接一单就能救回来 */
function Crisis({ S, out, want }) {
  const r = A.rescue(S), m = C.monthly(S), top = useRef(null);
  useEffect(() => { if (want && top.current) top.current.scrollIntoView({ block: 'start' }); }, [want]); // 从清算警告点进来，直接停在这张卡
  if (!r) return <div ref={top}><Sec id="crisis" title="现金快见底了"><div class="card alarm"><p>照现在的项目和开支推算，约 <b>{Math.max(1, Math.ceil((out.pts.find(p => p[1] < 0) || [0])[0]))} 天后</b>账户变成负的。变负后有 45 天时间转正。</p></div><Ways S={S} m={m} /></Sec></div>;
  const yen = yens(r.owe, r.burn, r.due, r.deposit, r.fund, r.short), old = checkpoints().filter(c => valid(c) && c.gid === S.gid && c.cash > 0 && c.day < S.day - 5).length;
  return <div ref={top}><Sec id="crisis" title={`${r.days} 天后清算`} right="账户要在那之前转正"><div class="card alarm"><table class="book"><tbody>
    <tr><td>现在欠</td><td /><td>−{yen(r.owe)}</td></tr><tr><td>到期限前，工资租金还要付</td><td /><td>−{yen(r.burn)}</td></tr>
    <tr><td>期限前会到账</td><td>{r.due ? '在做项目的尾款、欠款' : '在做的项目都赶不上'}</td><td>+{yen(r.due)}</td></tr>
    <tr><td>现在接单能收的定金</td><td>{r.n ? `最多同时接 ${r.n} 张` : '没有人手或没有单'}</td><td>+{yen(r.deposit)}</td></tr>{r.fund > 0 && <tr><td>融资条件已经齐了</td><td>最多能拿</td><td>+{yen(r.fund)}</td></tr>}</tbody></table>
    <p class="lead">{r.short <= 0 ? '凑得上，但要现在就动手。' : <>就算都收齐，还差约 <b>{yen(r.short)}</b>。{Number.isFinite(r.fast) ? `最快的一张单也要 ${Math.ceil(r.fast)} 天才能收尾款${r.fast > r.left ? '，赶不上' : ''}。` : ''}光靠接单，多半救不回来。</>}</p>{r.short > 0 && <p class="cap">{old ? '清算后可以回到之前的存档点重来，公司名和人都在。' : '清算后可以重新开一家。'}</p>}</div><Ways S={S} m={m} r={r} /></Sec></div>;
}
function Ways({ S, m, r }) {
  const save = S.perk > 0 ? (D.PERKS[S.perk].cost - D.PERKS[S.perk - 1].cost) * S.staff.length : 0, yen = yens(save, m.pay);
  return <div class="acts tight">{r && r.fund > 0 && <Btn icon="flag" onClick={() => go('fund')}>去见投资人</Btn>}{C.openOrders(S).length > 0 && <Btn icon="orders" onClick={() => go('orders')}>看订单，签约先收三成定金</Btn>}{S.perk > 0 && <Btn icon="gift" onClick={() => act(() => C.setPerk(S, S.perk - 1), 'drop')}>福利降到「{D.PERKS[S.perk - 1].name}」，每月省 {yen(save)}</Btn>}{m.pay > 0 && <Btn icon="team" onClick={() => go('team')}>薪水每月 {yen(m.pay)}，看看团队</Btn>}</div>;
}
function Revenue({ S, k }) {
  const o = useMemo(() => C.revOutlook(S), k), b = C.backlog(S), now = o.pts[0], drop = o.drops[0], rows = [...o.gains.map(g => ({ ...g, up: 1 })), ...o.drops].sort((x, y) => x.in - y.in).slice(0, 10), yen = yens(now, o.need, o.peak, o.lack, drop && drop.amount, b.deposit), row = yens(...rows.map(g => g.amount));
  return <><div class="legend"><span><i style={{ background: BASE.ink2 }} />营收走势（推算）</span><span><i style={{ background: BRAND.main }} />哪天进账</span><span><i style={{ background: BASE.mute }} />哪天滚出 90 天</span></div><RevChart S={S} o={o} />
    <p class="lead">{!o.need ? `现在是 ${yen(now)}。` : now >= o.need ? `现在 ${yen(now)}，已经过了门槛 ${yen(o.need)}。` : o.eta > 0 ? <>按在做的单推算，<b>{o.eta} 天后</b>（{dayText(S.day + o.eta)}）达到 {yen(o.need)}。</> : <>按在做的单推算，最高到 {yen(o.peak)}，还差 <b>{yen(o.lack)}</b>。</>}{drop && ` ${drop.in} 天后「${drop.title}」的 ${yen(drop.amount)} 会滚出去。`}</p>
    <p class="cap">在手订单 {b.n} 张：定金 {yen(b.deposit)} 已经进了现金，但要等交付那天，才和尾款一起算营收。</p>
    {rows.length > 0 && <details class="help"><summary><span class="q"><Icon n="menu" s={13} /></span>逐笔看</summary><table class="book"><tbody>{rows.map((g, i) => <tr key={i}><td>{Math.ceil(g.in)} 天后</td><td>{g.title}{g.up ? '交付' : '滚出'}</td><td>{g.up ? '+' : '−'}{row(g.amount)}</td></tr>)}</tbody></table></details>}</>;
}
/** 近 90 天赚的钱：营收减支出，每一类都列出来 */
function Profit({ S }) {
  const p = C.profit90(S), all = [p.rev, p.cost, p.order, p.product, ...Object.values(p.out), p.rev - p.cost], yen = yens(...all), wan = wanOf(...all), mx = Math.max(1, p.order, p.product, ...Object.values(p.out)), g = C.goals(S).find(x => x.k === 'profit'), row = (n, v, c) => v > 0 && <div key={n}><span>{n}</span><Meter v={v} max={mx} c={c} h={10} /><b>{wan(v)}</b></div>;
  return <><p class="cap">从今天往回数 90 天。项目按交付那天整单算，还没交付的定金不在里面。</p><div class="row flowh"><span class="grow">营收</span><b>{yen(p.rev)}</b></div><div class="bars">{row('项目', p.order, BRAND.main)}{row('产品', p.product, BRAND.main)}</div><div class="row flowh"><span class="grow">支出</span><b>−{yen(p.cost)}</b></div><div class="bars">{EXP.map(([k, n]) => row(n, p.out[k], BASE.ink2))}</div>
    <p class="lead">赚了 <b class={p.rev >= p.cost ? '' : 'bad'}>{yen(p.rev - p.cost)}</b>{g ? g.ok ? `，过了 ${yen(g.need)} 的门槛。` : `，离 ${yen(g.need)} 差 ${yen(g.need - (p.rev - p.cost))}。` : '。'}</p><p class="cap">「投入」是招人、进修、设备、推广和开发费。{p.guess ? '旧存档没有记分类，早些日子的支出是按月账比例估的。' : ''}</p></>;
}
export function Company({ S, page }) {
  const k = [ui.rev, Math.floor(S.day)], out = useMemo(() => C.outlook(S), k), m = C.monthly(S), last = S.months[S.months.length - 1], cur = S.day % 30 > 8 || !last ? S.cur : last, inc = C.sum(INC.map(x => cur[x[0]])), exp = C.sum(EXP.map(x => cur[x[0]])), mx = Math.max(1, ...[...INC, ...EXP].map(x => cur[x[0]])), run = C.runway(S), open = page && page.open;
  const [more, setMore] = useState(false), p90 = C.rev90(S) - C.cost90(S), mName = cur === S.cur ? '本月' : '上月';
  const flows = [inc, exp, ...[...INC, ...EXP].map(x => cur[x[0]])], fy = yens(...flows), fw = wanOf(...flows), ky = yens(inc - exp, C.rev90(S), p90), hy = yens(S.cash, m.net, m.fixed, m.product);
  const flow = (name, rows, tot, c) => <><div class="row flowh"><span class="grow">{name}</span><b>{fy(tot)}</b></div><div class="bars">{rows.filter(r => cur[r[0]] > 0).map(r => <div key={r[0]}><span>{r[1]}</span><Meter v={cur[r[0]]} max={mx} c={c} h={10} /><b>{fw(cur[r[0]])}</b></div>)}</div></>;
  return <>
    {A.danger(S) && <Crisis S={S} out={out} want={open === 'crisis' && page.n} />}
    <Goals S={S} />
    <Sec title="公司现在怎么样"><div class="kpis"><button type="button" id="kpi-money" onClick={() => go('money')}><small>现金还能撑</small><b class={run < 3 ? 'bad' : ''}>{Number.isFinite(run) ? months(run) : '不用愁'}</b></button><button type="button" id="kpi-month" onClick={() => set({ page: { open: 'month' } })}><small>{mName}现金进出</small><b>{inc - exp < 0 ? '' : '+'}{ky(inc - exp)}</b></button><button type="button" id="kpi-rev" onClick={() => go('rev')}><small>近 90 天营收</small><b>{ky(C.rev90(S))}</b></button><button type="button" id="kpi-profit" onClick={() => go('profit')}><small>近 90 天赚的钱</small><b class={p90 < 0 ? 'bad' : ''}>{ky(p90)}</b></button></div></Sec>
    <Fold id="f-money" title="现金还能撑多久" right="走势和算法" open={open === 'money'}><CashChart S={S} out={out} /><p class={`cap ${out.low < 0 ? 'bad' : ''}`}>{out.low < 0 ? '照现在的项目推算，90 天内账户会见底。' : out.drops.length ? '虚线是推算，圆点是预计交付、尾款到账的日子。' : '手上没有待收的尾款，虚线只剩固定开支。'}</p>
      <p class="cap" id="how-run">怎么算的：现金 {hy(S.cash)}，除以每月净支出 {hy(Math.max(0, -m.net))}（工资、租金、设备、福利一共 {hy(m.fixed)}，减去产品收入 {hy(m.product)}）。没把还没到账的尾款和新单算进去，所以是往坏里估。</p></Fold>
    <Fold id="f-rev" title="近 90 天营收" right="走势和逐笔" open={open === 'rev'}><Revenue S={S} k={k} /></Fold>
    <Fold id="f-profit" title="近 90 天赚的钱" right="每类收支" open={open === 'profit'}><Profit S={S} /></Fold>
    <Fold id="f-month" title={`${mName}现金进出`} right="每类进出" open={open === 'month'}>{flow('进账', INC, inc, BRAND.main)}{flow('支出', EXP, exp, BASE.ink2)}<p class="cap">这里按钱实际进出那天算，签约的定金当天就在里面，所以和「营收」对不上是正常的。</p></Fold>
    <Fold id="f-log" title="动态" right={S.log[0] ? S.log[0].text.slice(0, 12) + (S.log[0].text.length > 12 ? '…' : '') : ''} open={open === 'log'}><ol class="log">{S.log.slice(0, more ? 40 : 8).map((l, i) => { const d = dateOf(l.day); return <li key={i} class={l.type}><time>{d.y} 年 {d.m} 月</time><span>{l.text}{l.amount ? <b> {signed(l.amount)}</b> : null}</span></li>; })}{!S.log.length && <li><span>还没有动态</span></li>}</ol>{S.log.length > 8 && <button type="button" class="link" onClick={() => setMore(!more)}>{more ? '收起' : '看更多'}</button>}</Fold>
    <div class="row next2"><Btn icon="study" id="open-guide2" onClick={() => go('guide')}>创业路线</Btn><Btn icon="menu" id="open-settings" onClick={() => go('settings')}>存档与设置</Btn></div>
  </>;
}
