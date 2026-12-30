import { useState, useEffect, useRef } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { rookiePay } from '../sim/events.js';
import { eventView, choose, hintsOf, wanOf } from '../sim/director.js';
import { G, ui, set, act, answer, go, disk, exportCode, importCode, valid, checkpoints, slots, oldSaves, freeSlot, wipe, touch, A } from './store.js';
import { Icon, Face, Btn, Meter, Role, Run, useWidth, yen, yens, num, dateOf } from './bits.jsx';
import { BASE, BRAND } from '../design.js';
import { play, setSound, wake } from '../../../../shared/sound.js';

const Sheet = ({ children, cls = '', label, onClose }) => { const r = useRef(null); useEffect(() => { const old = document.activeElement; r.current && r.current.focus({ preventScroll: true }); return () => old && old.focus && old.isConnected && old.focus({ preventScroll: true }); }, []); return <div class="veil" onClick={e => { if (onClose && e.target === e.currentTarget) onClose(); }}><div class={`dialog ${cls}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={r}>{children}</div></div>; };
const EV_ICON = { overload: 'server', change: 'orders', rival: 'products', slowpay: 'clock', review: 'star', nightcall: 'server', noise: 'sound', typhoon: 'cloud', rules: 'orders', referral: 'phone', steady: 'refresh', expo: 'flag', grant: 'coin', prepay: 'coin', press: 'star', open: 'medal', contrib: 'medal', mentor: 'study', visit: 'study', bulk: 'products', hack: 'bolt', trend: 'company', cat: 'cat', rookie: 'plus' };
const shut = () => { play('tap'); set({ modal: null }); };
const Hints = ({ list, label }) => <span>{label && <em>{label}</em>}{list.map((h, j) => <em key={j} class={h.good ? 'good' : 'bad'}>{h.text}</em>)}{!label && !list.length && <em>没有影响</em>}</span>;

export function EventBox({ S }) {
  const v = eventView(S), who = v.who ? C.person(S, v.who) : v.id === 'rookie' ? { role: v.data.role, look: v.data.look ?? 0 } : null;
  return <Sheet cls={`event k-${v.kind}`} label={v.title}><div class="pic">{who ? <Face p={who} s={92} /> : <span><Icon n={EV_ICON[v.id] || 'alert'} s={46} w={1.7} /></span>}</div><h2>{v.title}</h2><p>{v.text}</p>{v.id === 'rookie' && <Rookie S={S} v={v} />}{ui.skip && ui.skip.state === 'held' && <p class="cap skipnote">快进停在这里。选完以后，可以接着快进到「{ui.skip.title}」完成。</p>}
    <div class="opts">{v.options.map((o, i) => <button type="button" key={i} id={`opt-${i}`} disabled={o.off} onClick={() => answer(() => choose(S, i), v.kind === 'good' ? 'coin' : 'tap')}><b>{o.t}</b><Hints list={o.hints} label={o.label} /></button>)}</div><Btn kind="ghost wide" id="event-peek" onClick={() => { play('tap'); set({ peek: true, toasts: [] }); }}>先看看公司</Btn></Sheet>;
}
/** 毛遂自荐的人：和招人页一样，先看能力、月薪和现金能撑多久 */
function Rookie({ S, v }) {
  const { role, skill } = v.data, R = D.ROLES[role], pay = rookiePay(skill), a = S.staff.filter(p => p.role === role), avg = a.length ? C.sum(a.map(p => p.skill)) / a.length : null, y = yens(pay, D.marketPay(skill));
  return <div class="rookie"><div class="cmp"><Role r={role} l={D.levelOf(skill)} /><span>能力</span><Meter v={skill} c={R.color} h={12} mark={avg} /><b>{Math.round(skill)}</b></div><div class="price"><span><small>月薪</small><b>{y(pay)}</b></span><span><small>市场价</small><b>{y(D.marketPay(skill))}</b></span></div><Run S={S} per={pay + D.PERKS[S.perk].cost} /></div>;
}
/** 事件缩成底部一条：时间停着，公司随便看，点它回来做决定 */
export const EventPeek = ({ S }) => <button type="button" class="peekbar" id="event-back" onClick={() => { play('tap'); set({ peek: false }); }}><Icon n="bell" s={20} w={2.2} /><span>等你决定：{eventView(S).title}</span><Icon n="right" s={16} w={2.6} /></button>;

function Pie({ keep, cut }) { const R = 40, L = 2 * Math.PI * R; return <svg viewBox="0 0 100 100" width="96" height="96" role="img" aria-label={`你持有 ${Math.round(keep * 100)}%`}><circle cx="50" cy="50" r={R} fill="none" stroke={BASE.line} stroke-width="14" />{cut > 0 && <circle cx="50" cy="50" r={R} fill="none" stroke={BRAND.main} stroke-width="14" stroke-dasharray={`${cut * L - 2} ${L}`} transform={`rotate(${-90 + keep * 360} 50 50)`} />}<circle cx="50" cy="50" r={R} fill="none" stroke={BASE.ink} stroke-width="14" stroke-dasharray={`${keep * L - (cut ? 2 : 0)} ${L}`} transform="rotate(-90 50 50)" /><text x="50" y="57" text-anchor="middle" class="pt">{Math.round(keep * 100)}%</text></svg>; }
/** 融资：先比较，选中一个，再确认。三种走法都会进入下一阶段，差别只在钱和股份 */
export function Fund({ S }) {
  const [sel, setSel] = useState(null), list = D.INVESTORS[S.stage], fixed = C.monthly(S).fixed, nx = D.STAGES[S.stage + 1]; if (!list || !C.stageReady(S)) return null;
  const pc = v => `${Math.round(v * 100)}%`, has = pc(S.equity), rows = [...list.map((v, i) => ({ i, who: v.who, cash: v.cash, keep: S.equity * (1 - v.eq), per: v.cash / (S.equity * v.eq * 100) })), { i: -1, who: '不拿投资', cash: 0, keep: S.equity }], on = rows.find(x => x.i === sel), yen = yens(S.cash, fixed, ...rows.flatMap(v => [v.cash, v.per || 0]));
  const done = () => { act(() => C.advance(S, sel), 'win'); set({ modal: null, tab: null, page: null, trail: [] }); };
  return <Sheet cls="fund" label="融资" onClose={shut}><h2>进入{nx.full}</h2><p>投资人给公司一笔钱，换走你的一部分股份。拿不拿钱都会进入{nx.name}阶段，差别只在下面这几样。</p>
    <div class="invs" role="radiogroup" aria-label="选一种走法">{rows.map(v => <button type="button" role="radio" aria-checked={sel === v.i} key={v.i} id={v.i < 0 ? 'inv-none' : `inv-${v.i}`} onClick={() => { play('pick'); setSel(v.i); }}><b class="nm">{v.who}</b><strong>{v.cash ? `+${yen(v.cash)}` : '+¥0'}</strong><Pie keep={v.keep} cut={S.equity - v.keep} /><dl><dt>你的股份</dt><dd>{v.cash ? `${has} → ${pc(v.keep)}` : `还是 ${has}`}</dd><dt>够付固定开支</dt><dd>{v.cash ? `${(v.cash / fixed).toFixed(1)} 个月` : '不增加'}</dd>{v.per && <><dt>每让出 1%</dt><dd>换 {yen(v.per)}</dd></>}</dl></button>)}</div>
    <p class="cap">账上现在有 {yen(S.cash)}，固定开支每月 {yen(fixed)}。上市那天，按你手里剩下的股份算身价。</p>
    <Btn kind="main wide" id="fund-yes" disabled={!on} onClick={done}>{!on ? '先选一种' : on.i < 0 ? `不拿投资，继续晋级到${nx.name}` : `拿 ${yen(on.cash)}，进入${nx.name}`}</Btn><Btn kind="ghost wide" id="fund-wait" onClick={() => { A.hold(S); touch(); shut(); }}>再等等，留在当前阶段</Btn></Sheet>;
}
const need = (S, step) => { const g = D.NEED[3][step], T = { ...S, step, ease: 0 }; return C.goals(T).map(x => `${x.name} ${x.fmt === 'm' ? yen(x.full) : x.fmt === 'p' ? x.full + '%' : x.full >= 1e4 ? x.full / 1e4 + ' 万' : x.full}`); };
export function Gate({ S }) {
  if (!C.atGate(S) || !C.stageReady(S)) return null; const g = D.GATES[S.step];
  return <Sheet cls="gate" label={g.name} onClose={shut}><div class="steps3">{D.GATES.map((x, i) => <span key={x.name} class={i <= S.step ? 'on' : ''}><i>{i <= S.step ? <Icon n="check" s={14} w={3.2} /> : i + 1}</i>{x.name}</span>)}</div><h2>{g.done}</h2><p>{g.text(C.spanText(S.day))}</p>
    <div class="opts">{g.opts.map((o, i) => <button type="button" key={i} id={`gate-${i}`} onClick={() => { act(() => C.passGate(S, i), 'win'); set({ modal: null }); }}><b>{o.t}</b><Hints list={hintsOf(S, o.fx, wanOf(...g.opts.flatMap(q => q.fx.filter(f => f.k === 'cash').map(f => f.v))))} label={o.fx.some(f => f.k === 'order') ? '来一张溢价单' : ''} /></button>)}</div>
    <p class="cap">接下来是{g.next}：{need(S, S.step + 1).join('，')}。</p><Btn kind="ghost wide" id="gate-wait" onClick={() => { A.hold(S); touch(); shut(); }}>再等等，先不过关</Btn></Sheet>;
}
export function IpoAsk({ S }) {
  if (S.stage !== 3 || S.step < 2 || !C.stageReady(S)) return null; const v = C.valuation(S), y = S.day / D.YEAR, f = y < 3 ? 1.15 : y < 4 ? 1 : 0.85, sc = v * S.equity / 1e6 * f, i = D.RANKS.findIndex(r => sc >= r[0]), up = D.RANKS[i - 1], yen = yens(v, v * S.equity, up ? up[0] * 1e6 / f : 0);
  return <Sheet cls="fund" label="敲钟" onClose={shut}><h2>去敲钟？</h2><p>现在上市，估值约 {yen(v)}，你持有 {Math.round(S.equity * 100)}%，身价约 {yen(v * S.equity)}，评级 {D.RANKS[i][1]}。{up ? `身价到 ${yen(up[0] * 1e6 / f)} 能拿 ${up[1]}。` : ''}产品收入越高，估值越高；{y < 3 ? '开张三年内上市，评级有加成。' : y < 4 ? '开张满四年以后，评级会打折。' : '开张满四年了，评级已经打了折。'}</p><div class="row"><Btn id="ipo-wait" onClick={() => { A.hold(S); touch(); shut(); }}>再做大一点</Btn><Btn kind="main" id="go-ipo" onClick={() => { if (C.goPublic(S)) { set({ modal: null, tab: null, page: null, trail: [], skip: null, ipo: 1 }); G.scene && G.scene.startBell(S); } }}>去敲钟</Btn></div></Sheet>;
}
export function Bell({ S }) {
  const n = ui.ipo; return <div class="bellui"><p class="t">{n <= 1 ? '点三下，把钟敲响' : n === 2 ? '再来两下' : n === 3 ? '最后一下' : `${S.company}，上市了`}</p><div class="hits">{[1, 2, 3].map(i => <i key={i} class={n > i ? 'on' : ''} />)}</div>{n < 4 ? <button type="button" class="btn main strike" id="strike" onClick={strike}><Icon n="bell" /><span>敲钟</span></button> : <button type="button" class="btn main strike" id="see" onClick={() => set({ ipo: 5 })}><span>看这一路</span></button>}</div>;
}
export function strike() { if (ui.ipo < 1 || ui.ipo > 3) return; wake(); play('bell'); G.scene && G.scene.strike(ui.ipo); set({ ipo: ui.ipo + 1 }); if (ui.ipo === 4) play('win'); }
export function Result({ S, onNew }) {
  const r = S.ipo, yen = yens(r.val, r.mine), d = dateOf(r.day), [ref, w] = useWidth(), [cp, setCp] = useState(false), h = 180, ms = S.months, mx = Math.max(1, ...ms.map(m => m.cash)), X = i => 8 + i / Math.max(1, ms.length - 1) * (w - 16), Y = v => h - 22 - Math.max(0, v) / mx * (h - 50), mile = S.stat.milestones.filter(m => /轮|阶段|搬进|上线|敲钟|关/.test(m.text)), big = t => /轮|阶段|敲钟/.test(t);
  // 金点放在线上、画在最上面；灰点落在旁边太近的点上时往上错开
  const spot = m => { const k = Math.min(ms.length - 1, m.day / 30), i = Math.max(0, Math.floor(k)), a = (ms[i] || {}).cash || 0, b = (ms[i + 1] || ms[i] || {}).cash || 0; return { x: X(k), y: Y(a + (b - a) * (k - i)), big: big(m.text) }; }, dots = [];
  for (const d of mile.map(spot).sort((a, b) => b.big - a.big || a.x - b.x)) { const up = d.y > 60 ? -1 : 1; let n = 0; while (n++ < 8 && dots.some(o => Math.hypot(o.x - d.x, o.y - d.y) < (o.big && d.big ? 13 : 12))) d.y += up * 4; dots.push(d); } dots.reverse();
  const text = `《敲钟之前》${S.company}\n开张 ${C.spanText(r.day)}后上市，评级 ${r.rank}「${r.title}」\n市值 ${yen(r.val)}，我持有 ${Math.round(r.equity * 100)}%，身价 ${yen(r.mine)}\n交付 ${S.stat.onTime + S.stat.late} 个客户项目，准时 ${S.stat.onTime} 个`;
  return <Sheet cls="result" label="上市成绩"><div class="rank"><b>{r.rank}</b><div><h2>{S.company}</h2><p>{r.title}。从开张到敲钟，用了 {C.spanText(r.day)}</p></div></div>
    <div class="three"><div><span>市值</span><b>{yen(r.val)}</b></div><div><span>你的股份</span><b>{Math.round(r.equity * 100)}%</b></div><div><span>你的身价</span><b>{yen(r.mine)}</b></div></div>
    <p class="cap">账上现金的变化，金点是融资和上市，灰点是其他大事</p>
    <div ref={ref} class="chart"><svg width={w} height={h} role="img" aria-label="公司现金历程"><polygon points={`${X(0)},${h - 22} ${ms.map((m, i) => `${X(i)},${Y(m.cash)}`).join(' ')} ${X(ms.length - 1)},${h - 22}`} fill={BASE.ink2} opacity=".09" /><polyline points={ms.map((m, i) => `${X(i)},${Y(m.cash)}`).join(' ')} fill="none" stroke={BASE.ink2} stroke-width="2" stroke-linejoin="round" />{dots.map((d, i) => <circle key={i} class={d.big ? 'gold' : ''} cx={d.x} cy={d.y} r={d.big ? 6 : 4} fill={d.big ? BRAND.main : BASE.dim} stroke="#fff" stroke-width="2" />)}<text x="8" y={h - 5}>开张</text><text x={w - 8} y={h - 5} text-anchor="end">敲钟，第 {d.y} 年 {d.m} 月</text></svg></div>
    <ol class="miles">{mile.map((m, i) => { const t = dateOf(m.day); return <li key={i}><time>第 {t.y} 年 {t.m} 月</time>{m.text}</li>; })}</ol>
    <div class="row wrap"><Btn kind="main" id="again" onClick={onNew}>回到标题</Btn><Btn id="keep-going" onClick={() => { G.scene && G.scene.endBell(); set({ ipo: 0 }); }}>继续经营</Btn><Btn icon="copy" onClick={() => { navigator.clipboard?.writeText(text).then(() => setCp(true), () => setCp(false)); }}>{cp ? '已复制' : '复制成绩'}</Btn></div></Sheet>;
}
export function Over({ S, onNew, onBack }) {
  const m = S.months.slice(-6), t = k => C.sum(m.map(x => x[k])), rows = [['项目和产品收入', t('project') + t('product'), 1], ['薪水', t('pay')], ['租金', t('rent')], ['福利和设备', t('perk') + t('gear')], ['招人、升级、开发', t('invest')]], mx = Math.max(1, ...rows.map(r => r[1])), ry = yens(...rows.map(r => r[1])), back = checkpoints().filter(c => valid(c) && c.gid === S.gid && c.day < S.day - 5).reverse();
  return <Sheet cls="over" label="公司清算"><h2>现金断了</h2><p>账户连续 45 天是负的，{S.company}只能关门。{ui.skip ? `快进到「${ui.skip.title}」的路上停在了这里。` : ''}看看最近半年钱去了哪。</p><div class="bars wide">{rows.map(r => <div key={r[0]}><span>{r[0]}</span><Meter v={r[1]} max={mx} c={r[2] ? BRAND.main : BASE.ink2} h={12} /><b>{ry(r[1])}</b></div>)}</div><div class="acts">{back.map((c, i) => { const d = dateOf(c.day); return <Btn key={c.day} kind={i ? '' : 'main'} id={`back-${i}`} onClick={() => onBack(c)}>回到第 {d.y} 年 {d.m} 月重来（{c.cash >= 0 ? `那时有 ${yen(c.cash)}` : `那时刚欠 ${yen(-c.cash)}，有 45 天`}）</Btn>; })}<Btn kind={back.length ? 'ghost' : 'main'} id="restart" onClick={onNew}>回到标题，重新创业</Btn></div></Sheet>;
}
export function Settings({ S, onTitle, onLoad }) {
  const [code, setCode] = useState(''), [msg, setMsg] = useState(''), [ask, setAsk] = useState(null);
  const flip = (k, v) => { disk.set(k, v); set({ [k]: v }); };
  const load = () => { try { const N = importCode(code); if (freeSlot() == null) setAsk(N); else onLoad(N); } catch (e) { setMsg(e.message); play('bad'); } };
  return <Sheet cls="settings" label="存档与设置" onClose={shut}><header class="row"><h2 class="grow">存档与设置</h2><button type="button" class="x" id="settings-close" aria-label="关闭" onClick={shut}><Icon n="close" /></button></header>
    <label class="switch line"><input type="checkbox" id="set-sound" checked={ui.sound} onChange={() => { flip('sound', !ui.sound); setSound(ui.sound); }} /><i />音效</label>
    <label class="switch line"><input type="checkbox" id="set-calm" checked={ui.calm} onChange={() => { flip('calm', !ui.calm); if (G.scene) G.scene.calm = ui.calm; }} /><i />减少动画和彩纸</label>
    <label class="switch line"><input type="checkbox" id="set-risk" checked={ui.riskOnly} onChange={() => flip('riskOnly', !ui.riskOnly)} /><i /><span class="grow">只留风险提醒<small>快清算、要迟交、没人做、有人想走时才提醒</small></span></label>
    <Btn kind="wide" icon="study" id="settings-guide" onClick={() => go('guide')}>看懂创业路线</Btn>
    <h4>换设备</h4><p class="cap">进度自动存在这台设备的浏览器里。换设备或换网址时，用存档码搬过去。</p>{ui.noDisk && <p class="cap bad">这个浏览器不让保存进度，关掉页面就没了。请先生成存档码保存好。</p>}
    <div class="row"><Btn icon="copy" id="save-make" onClick={() => { const t = exportCode(); setCode(t); navigator.clipboard?.writeText(t).then(() => setMsg('存档码已复制'), () => setMsg('没能自动复制，请长按上面的存档码手动复制')); }}>生成存档码</Btn><Btn id="save-load" disabled={!code.trim()} onClick={load}>载入存档码</Btn></div>
    <textarea id="save-code" rows={3} placeholder="把存档码粘贴到这里" value={code} onInput={e => setCode(e.currentTarget.value)} aria-label="存档码" />{msg && <p class="cap" role="status">{msg}</p>}
    {ask && <div class="card note"><p class="grow">三个存档位都有公司了，载入会替换掉现在这家「{S.company}」。</p><Btn onClick={() => setAsk(null)}>算了</Btn><Btn kind="danger" id="save-force" onClick={() => onLoad(ask, true)}>替换</Btn></div>}
    <Btn kind="wide" id="to-title" onClick={onTitle}>保存并回到标题</Btn></Sheet>;
}
/** 旧版存档第一次在新版里打开时说明一声 */
export function Moved({ S }) {
  return <Sheet cls="guide" label="旧版存档" onClose={shut}><h2>「{S.company}」搬到新版了</h2><p>现金、同事、项目和产品都在。这里用的是一份复制，旧版里的存档没有动过。</p><ul class="plain"><li>时间先停着，看好了再按「继续」。</li><li>在做的项目，可以直接快进到完成。</li><li>招人、福利、团建都在「团队」里；账目在「公司」里点开看。</li><li>薪水改成每年 1 月和 7 月统一谈一次，平时不再催你调薪。</li>{ui.from === 1 && <li>上市前改成三关，每过一关选一份奖励。「近 90 天营收」只算已经交付的单，定金不算。</li>}</ul><Btn kind="main wide" id="moved-ok" onClick={shut}>知道了</Btn></Sheet>;
}
/** 创业路线：五个阶段各是什么意思，现在走到哪。随时能从顶上的阶段条打开 */
export function Guide({ S, onClose = shut }) {
  const gs = S ? C.goals(S) : [], ok = gs.filter(g => g.ok).length;
  return <Sheet cls="road" label="创业路线" onClose={onClose}><header class="row"><h2 class="grow">从车库到敲钟</h2><button type="button" class="x" id="guide-close" aria-label="关闭" onClick={onClose}><Icon n="close" /></button></header>
    <p>接单赚钱，用赚到的钱招人、做产品，条件齐了就进下一阶段。</p>
    <ol class="stages">{D.ROAD.map((r, i) => { const now = S && i === S.stage, past = S && i < S.stage; return <li key={i} class={now ? 'now' : past ? 'past' : ''}><i>{i === 4 ? <Icon n="bell" s={16} w={2.4} /> : past ? <Icon n="check" s={14} w={3.2} /> : i + 1}</i><div><h4>{D.STAGES[i].name}{now && <span class="tag hot">现在</span>}</h4><p>{r.is}</p>{r.gain && !past && <p class="gain">到了以后：{r.gain}</p>}{now && gs.length > 0 && <p class="gain">{S.stage === 3 ? `${D.GATES[S.step].name}：` : '往下一步的条件：'}{gs.map(g => g.name).join('、')}，已经齐了 {ok} / {gs.length}。</p>}</div></li>; })}</ol>
    <details class="help"><summary><span class="q">?</span>股份和身价是什么</summary><p>公司刚开张时百分之百是你的。每次拿投资，就让出一小块。上市时，公司值多少钱，乘上你手里剩下的比例，就是你的身价。拿钱长得快，但剩得少；不拿钱长得慢，全是自己的。</p></details>
    {S && S.stage < 4 ? <Btn kind="main wide" id="guide-goal" onClick={() => { set({ modal: null }); go('company'); }}>看当前目标</Btn> : <Btn kind="main wide" id="guide-ok" onClick={onClose}>{S ? '知道了' : '去开张'}</Btn>}</Sheet>;
}
const NAMES = ['新芽科技', '小满科技', '云上小狗', '第七街区', '橙色引擎', '早安机器人', '轻舟智造', '一格电', '北纬实验室', '好天气科技'];
export function Title({ api }) {
  const [step, setStep] = useState(0), [road, setRoad] = useState(false), [name, setName] = useState(NAMES[Math.floor(Math.random() * NAMES.length)]), [me, setMe] = useState(''), [f, setF] = useState('dev'), [del, setDel] = useState(-1), [, again] = useState(0), list = slots(), has = list.some(Boolean), free = freeSlot(), old = oldSaves();
  if (!step) return <><div class="title"><div class="mast"><h1>敲钟之前</h1><p>接单赚钱，招人，做产品，把车库里的公司做到上市。</p>
    <div class="col">{list.map((S, i) => S && <div class="save" key={i}>{del === i ? <><p class="grow">删掉「{S.company}」？找不回来。</p><Btn onClick={() => setDel(-1)}>算了</Btn><Btn kind="danger" id={`del-yes-${i}`} onClick={() => { wipe(i); setDel(-1); again(x => x + 1); }}>删掉</Btn></> : <><button type="button" class="go" id={`continue-${i}`} onClick={() => api.resume(i)}><Icon n="play" s={18} /><span><b>{S.company}</b><small>{S.over ? '已清算' : `${D.STAGES[S.stage].name}，第 ${dateOf(S.day).y} 年 ${dateOf(S.day).m} 月，${yen(S.cash)}`}</small></span></button><button type="button" class="x" aria-label={`删掉${S.company}`} onClick={() => { play('tap'); setDel(i); }}><Icon n="trash" s={18} /></button></>}</div>)}
      {old.map(x => <div class="save old" key={x.k}><button type="button" class="go" id={`old-${x.k}`} disabled={free == null} onClick={() => api.adopt(x.k)}><Icon n="copy" s={18} /><span><b>{x.S.company}</b><small>旧版存档，{free == null ? '三个存档位满了，先删掉一家' : '复制一份到这里继续，原来的不动'}</small></span></button></div>)}
      {free != null ? <button type="button" class={`btn ${has ? '' : 'main'}`} id="new" onClick={() => { wake(); play('tap'); setStep(1); }}><span>{has ? '再开一家公司' : '创办一家公司'}</span></button> : <p class="cap">三个存档位都满了，删掉一家才能再开。</p>}<button type="button" class="link" id="title-guide" onClick={() => { play('tap'); setRoad(true); }}>看懂创业路线</button></div></div></div>{road && <Guide S={null} onClose={() => { play('tap'); setRoad(false); }} />}</>;
  const start = () => { wake(); play('win'); api.start({ company: name.trim() || NAMES[0], me: me.trim() || '你', founder: f }); };
  return <div class="title setup"><div class="dialog" onKeyDown={e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.isComposing) start(); }}><h2>你是谁</h2>
    <div class="founders" role="radiogroup" aria-label="创始人背景">{D.FOUNDERS.map(x => <button type="button" role="radio" aria-checked={f === x.id} id={`f-${x.id}`} key={x.id} onClick={() => { play('pick'); setF(x.id); }}><Face p={{ look: x.look, role: x.role, founder: true }} s={76} /><b>{x.name}</b><span>{x.line}</span><em>{x.perk}</em></button>)}</div>
    <div class="fields"><label>公司名<span class="with"><input id="company" maxLength={10} value={name} onInput={e => setName(e.currentTarget.value)} /><button type="button" aria-label="换一个名字" onClick={() => { play('tap'); setName(NAMES[(NAMES.indexOf(name) + 1) % NAMES.length]); }}><Icon n="dice" /></button></span></label><label>你的名字<input id="me" maxLength={6} placeholder="可以不填" value={me} onInput={e => setMe(e.currentTarget.value)} /></label></div>
    <p class="cap how">先替客户做一单，收到钱再招人。不懂融资也能玩，用到时会讲。</p>
    <div class="row"><Btn onClick={() => { play('tap'); setStep(0); }}>返回</Btn><button type="button" class="btn main grow" id="start" onClick={start}><span>在车库开张</span></button></div></div></div>;
}
