import { useState, useEffect, useRef } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { eventView, choose, hintsOf } from '../sim/director.js';
import { G, ui, set, act, disk, exportCode, importCode, valid, checkpoints, slots, freeSlot, wipe } from './store.js';
import { Icon, Face, Btn, Meter, useWidth, yen, dateOf } from './bits.jsx';
import { BASE, BRAND } from '../design.js';
import { play, setSound, wake } from '../../../../shared/sound.js';

const Sheet = ({ children, cls = '', label, onClose }) => { const r = useRef(null); useEffect(() => { const old = document.activeElement; r.current && r.current.focus({ preventScroll: true }); return () => old && old.focus && old.isConnected && old.focus({ preventScroll: true }); }, []); return <div class="veil" onClick={e => { if (onClose && e.target === e.currentTarget) onClose(); }}><div class={`dialog ${cls}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={r}>{children}</div></div>; };
const EV_ICON = { overload: 'server', change: 'orders', rival: 'products', slowpay: 'clock', review: 'star', nightcall: 'server', noise: 'sound', typhoon: 'cloud', rules: 'orders', referral: 'phone', steady: 'refresh', expo: 'flag', grant: 'coin', prepay: 'coin', press: 'star', open: 'medal', contrib: 'medal', mentor: 'study', visit: 'study', bulk: 'products', hack: 'bolt', trend: 'company', cat: 'cat', rookie: 'plus' };
const shut = () => { play('tap'); set({ modal: null }); };
const Hints = ({ list, label }) => <span>{label && <em>{label}</em>}{list.map((h, j) => <em key={j} class={h.good ? 'good' : 'bad'}>{h.text}</em>)}{!label && !list.length && <em>没有影响</em>}</span>;

export function EventBox({ S }) {
  const v = eventView(S), who = v.who ? C.person(S, v.who) : v.id === 'rookie' ? { role: v.data.role, look: v.data.look ?? 0 } : null;
  return <Sheet cls={`event k-${v.kind}`} label={v.title}><div class="pic">{who ? <Face p={who} s={92} /> : <span><Icon n={EV_ICON[v.id] || 'alert'} s={46} w={1.7} /></span>}</div><h2>{v.title}</h2><p>{v.text}</p>
    <div class="opts">{v.options.map((o, i) => <button type="button" key={i} id={`opt-${i}`} disabled={o.off} onClick={() => act(() => choose(S, i), v.kind === 'good' ? 'coin' : 'tap')}><b>{o.t}</b><Hints list={o.hints} label={o.label} /></button>)}</div></Sheet>;
}

function Pie({ keep, cut }) { const R = 40, L = 2 * Math.PI * R; return <svg viewBox="0 0 100 100" width="96" height="96" role="img" aria-label={`你持有 ${Math.round(keep * 100)}%`}><circle cx="50" cy="50" r={R} fill="none" stroke={BASE.line} stroke-width="14" />{cut > 0 && <circle cx="50" cy="50" r={R} fill="none" stroke={BRAND.main} stroke-width="14" stroke-dasharray={`${cut * L - 2} ${L}`} transform={`rotate(${-90 + keep * 360} 50 50)`} />}<circle cx="50" cy="50" r={R} fill="none" stroke={BASE.ink} stroke-width="14" stroke-dasharray={`${keep * L - (cut ? 2 : 0)} ${L}`} transform="rotate(-90 50 50)" /><text x="50" y="57" text-anchor="middle" class="pt">{Math.round(keep * 100)}%</text></svg>; }
export function Fund({ S }) {
  const list = D.INVESTORS[S.stage], fixed = C.monthly(S).fixed, done = i => { act(() => C.advance(S, i), 'win'); set({ modal: null, tab: null, page: null }); };
  if (!list || !C.stageReady(S)) return null;
  return <Sheet cls="fund" label="融资" onClose={shut}><h2>进入{D.STAGES[S.stage + 1].full}</h2><p>拿钱要让出股份。敲钟时按你手里剩下的股份算身价。</p><div class="legend"><span><i style={{ background: BASE.ink }} />你留下的</span><span><i style={{ background: BRAND.main }} />这次让出的</span></div>
    <div class="invs">{list.map((v, i) => { const keep = S.equity * (1 - v.eq); return <button type="button" key={i} id={`inv-${i}`} onClick={() => done(i)}><Pie keep={keep} cut={S.equity - keep} /><b>{v.who}</b><strong>+{yen(v.cash)}</strong><span>换走 {Math.round(v.eq * 100)}%，够付 {(v.cash / fixed).toFixed(1)} 个月固定开支</span><small>{v.note}</small></button>; })}
      <button type="button" id="inv-none" onClick={() => done(-1)}><Pie keep={S.equity} cut={0} /><b>不融资</b><strong>+¥0</strong><span>股份一点不少，靠自己的现金走</span><small>账上现在有 {yen(S.cash)}</small></button></div>
    <Btn kind="ghost wide" onClick={shut}>再等等</Btn></Sheet>;
}
const need = (S, step) => { const g = D.NEED[3][step], T = { ...S, step, ease: 0 }; return C.goals(T).map(x => `${x.name} ${x.fmt === 'm' ? yen(x.full) : x.fmt === 'p' ? x.full + '%' : x.full >= 1e4 ? x.full / 1e4 + ' 万' : x.full}`); };
export function Gate({ S }) {
  if (!C.atGate(S) || !C.stageReady(S)) return null; const g = D.GATES[S.step];
  return <Sheet cls="gate" label={g.name} onClose={shut}><div class="steps3">{D.GATES.map((x, i) => <span key={x.name} class={i <= S.step ? 'on' : ''}><i>{i <= S.step ? <Icon n="check" s={14} w={3.2} /> : i + 1}</i>{x.name}</span>)}</div><h2>{g.done}</h2><p>{g.text}</p>
    <div class="opts">{g.opts.map((o, i) => <button type="button" key={i} id={`gate-${i}`} onClick={() => { act(() => C.passGate(S, i), 'win'); set({ modal: null }); }}><b>{o.t}</b><Hints list={hintsOf(S, o.fx)} label={o.fx.some(f => f.k === 'order') ? '来一张溢价单' : ''} /></button>)}</div>
    <p class="cap">接下来是{g.next}：{need(S, S.step + 1).join('，')}。</p><Btn kind="ghost wide" onClick={shut}>再等等</Btn></Sheet>;
}
export function IpoAsk({ S }) {
  if (S.stage !== 3 || S.step < 2 || !C.stageReady(S)) return null; const v = C.valuation(S), y = S.day / D.YEAR, f = y < 3 ? 1.15 : y < 4 ? 1 : 0.85, sc = v * S.equity / 1e6 * f, i = D.RANKS.findIndex(r => sc >= r[0]), up = D.RANKS[i - 1];
  return <Sheet cls="fund" label="敲钟" onClose={shut}><h2>去敲钟？</h2><p>现在上市，估值约 {yen(v)}，你持有 {Math.round(S.equity * 100)}%，身价约 {yen(v * S.equity)}，评级 {D.RANKS[i][1]}。{up ? `身价到 ${yen(up[0] * 1e6 / f)} 能拿 ${up[1]}。` : ''}产品收入越高，估值越高；{y < 3 ? '三年内上市评级有加成。' : y < 4 ? '过了第四年评级会打折。' : '现在评级已经打了折。'}</p><div class="row"><Btn onClick={shut}>再做大一点</Btn><Btn kind="main" id="go-ipo" onClick={() => { if (C.goPublic(S)) { set({ modal: null, tab: null, page: null, ipo: 1 }); G.scene && G.scene.startBell(S); } }}>去敲钟</Btn></div></Sheet>;
}
export function Bell({ S }) {
  const n = ui.ipo; return <div class="bellui"><p class="t">{n <= 1 ? '点三下，把钟敲响' : n === 2 ? '再来两下' : n === 3 ? '最后一下' : `${S.company}，上市了`}</p><div class="hits">{[1, 2, 3].map(i => <i key={i} class={n > i ? 'on' : ''} />)}</div>{n < 4 ? <button type="button" class="btn main strike" id="strike" onClick={strike}><Icon n="bell" /><span>敲钟</span></button> : <button type="button" class="btn main strike" id="see" onClick={() => set({ ipo: 5 })}><span>看这一路</span></button>}</div>;
}
export function strike() { if (ui.ipo < 1 || ui.ipo > 3) return; wake(); play('bell'); G.scene && G.scene.strike(ui.ipo); set({ ipo: ui.ipo + 1 }); if (ui.ipo === 4) play('win'); }
export function Result({ S, onNew }) {
  const r = S.ipo, d = dateOf(r.day), [ref, w] = useWidth(), [cp, setCp] = useState(false), h = 180, ms = S.months, mx = Math.max(1, ...ms.map(m => m.cash)), X = i => 8 + i / Math.max(1, ms.length - 1) * (w - 16), Y = v => h - 22 - Math.max(0, v) / mx * (h - 50), mile = S.stat.milestones.filter(m => /轮|阶段|搬进|上线|敲钟|关/.test(m.text)), big = t => /轮|阶段|敲钟/.test(t);
  const text = `《敲钟之前》${S.company}\n${d.y} 年 ${d.m} 个月上市，评级 ${r.rank}「${r.title}」\n市值 ${yen(r.val)}，我持有 ${Math.round(r.equity * 100)}%，身价 ${yen(r.mine)}\n交付 ${S.stat.onTime + S.stat.late} 个客户项目，准时 ${S.stat.onTime} 个`;
  return <Sheet cls="result" label="上市成绩"><div class="rank"><b>{r.rank}</b><div><h2>{S.company}</h2><p>{r.title}，用了 {d.y - 1 ? `${d.y - 1} 年 ` : ''}{d.m - 1} 个月</p></div></div>
    <div class="three"><div><span>市值</span><b>{yen(r.val)}</b></div><div><span>你的股份</span><b>{Math.round(r.equity * 100)}%</b></div><div><span>你的身价</span><b>{yen(r.mine)}</b></div></div>
    <p class="cap">账上现金一路的变化，金点是融资和上市</p>
    <div ref={ref} class="chart"><svg width={w} height={h} role="img" aria-label="公司现金历程"><polygon points={`${X(0)},${h - 22} ${ms.map((m, i) => `${X(i)},${Y(m.cash)}`).join(' ')} ${X(ms.length - 1)},${h - 22}`} fill={BASE.ink2} opacity=".09" /><polyline points={ms.map((m, i) => `${X(i)},${Y(m.cash)}`).join(' ')} fill="none" stroke={BASE.ink2} stroke-width="2" stroke-linejoin="round" />{mile.map((m, i) => { const k = Math.min(ms.length - 1, m.day / 30), y = Y(ms[Math.max(0, Math.floor(k))]?.cash || 0); return <circle key={i} cx={X(k)} cy={y} r={big(m.text) ? 6 : 4} fill={big(m.text) ? BRAND.main : BASE.dim} stroke="#fff" stroke-width="2" />; })}<text x="8" y={h - 5}>开张</text><text x={w - 8} y={h - 5} text-anchor="end">敲钟</text></svg></div>
    <ol class="miles">{mile.map((m, i) => { const t = dateOf(m.day); return <li key={i}><time>{t.y} 年 {t.m} 月</time>{m.text}</li>; })}</ol>
    <div class="row wrap"><Btn kind="main" id="again" onClick={onNew}>回到标题</Btn><Btn id="keep-going" onClick={() => { G.scene && G.scene.endBell(); set({ ipo: 0 }); }}>继续经营</Btn><Btn icon="copy" onClick={() => { navigator.clipboard?.writeText(text).then(() => setCp(true), () => setCp(false)); }}>{cp ? '已复制' : '复制成绩'}</Btn></div></Sheet>;
}
export function Over({ S, onNew, onBack }) {
  const m = S.months.slice(-6), t = k => C.sum(m.map(x => x[k])), rows = [['项目和产品收入', t('project') + t('product'), 1], ['薪水', t('pay')], ['租金', t('rent')], ['福利和设备', t('perk') + t('gear')], ['招人、升级、开发', t('invest')]], mx = Math.max(1, ...rows.map(r => r[1])), back = checkpoints().filter(c => valid(c) && c.gid === S.gid && c.day < S.day - 50).reverse();
  return <Sheet cls="over" label="公司清算"><h2>现金断了</h2><p>账户连续 45 天是负的，{S.company}只能关门。看看最近半年钱去了哪。</p><div class="bars wide">{rows.map(r => <div key={r[0]}><span>{r[0]}</span><Meter v={r[1]} max={mx} c={r[2] ? BRAND.main : BASE.ink2} h={12} /><b>{yen(r[1])}</b></div>)}</div><div class="acts">{back.map((c, i) => { const d = dateOf(c.day); return <Btn key={c.day} kind={i ? '' : 'main'} id={`back-${i}`} onClick={() => onBack(c)}>回到 {d.y} 年 {d.m} 月重来（那时有 {yen(c.cash)}）</Btn>; })}<Btn kind={back.length ? 'ghost' : 'main'} id="restart" onClick={onNew}>回到标题，重新创业</Btn></div></Sheet>;
}
export function Settings({ S, onTitle, onLoad }) {
  const [code, setCode] = useState(''), [msg, setMsg] = useState(''), [ask, setAsk] = useState(null);
  const flip = (k, v) => { disk.set(k, v); set({ [k]: v }); };
  const load = () => { try { const N = importCode(code); if (freeSlot() == null) setAsk(N); else onLoad(N); } catch (e) { setMsg(e.message); play('bad'); } };
  return <Sheet cls="settings" label="存档与设置" onClose={shut}><header class="row"><h2 class="grow">存档与设置</h2><button type="button" class="x" id="settings-close" aria-label="关闭" onClick={shut}><Icon n="close" /></button></header>
    <label class="switch line"><input type="checkbox" id="set-sound" checked={ui.sound} onChange={() => { flip('sound', !ui.sound); setSound(ui.sound); }} /><i />音效</label>
    <label class="switch line"><input type="checkbox" id="set-calm" checked={ui.calm} onChange={() => { flip('calm', !ui.calm); if (G.scene) G.scene.calm = ui.calm; }} /><i />减少动画和彩纸</label>
    <h4>换设备</h4><p class="cap">进度自动存在这台设备的浏览器里。换设备或换网址时，用存档码搬过去。</p>{ui.noDisk && <p class="cap bad">这个浏览器不让保存进度，关掉页面就没了。请先生成存档码保存好。</p>}
    <div class="row"><Btn icon="copy" id="save-make" onClick={() => { const t = exportCode(); setCode(t); navigator.clipboard?.writeText(t).then(() => setMsg('存档码已复制'), () => setMsg('没能自动复制，请长按上面的存档码手动复制')); }}>生成存档码</Btn><Btn id="save-load" disabled={!code.trim()} onClick={load}>载入存档码</Btn></div>
    <textarea id="save-code" rows={3} placeholder="把存档码粘贴到这里" value={code} onInput={e => setCode(e.currentTarget.value)} aria-label="存档码" />{msg && <p class="cap" role="status">{msg}</p>}
    {ask && <div class="card note"><p class="grow">三个存档位都有公司了，载入会替换掉现在这家「{S.company}」。</p><Btn onClick={() => setAsk(null)}>算了</Btn><Btn kind="danger" id="save-force" onClick={() => onLoad(ask, true)}>替换</Btn></div>}
    <Btn kind="wide" id="to-title" onClick={onTitle}>保存并回到标题</Btn></Sheet>;
}
/** 旧版存档第一次在新版里打开时说明一声 */
export function Moved({ S }) {
  return <Sheet cls="guide" label="旧版存档" onClose={shut}><h2>「{S.company}」搬到新版了</h2><p>现金、同事、项目和产品都在。有三条规则变了：</p><ol class="plain"><li>融资看的「近 90 天营收」只算已经交付的单，定金不算，所以数字可能比以前低。</li><li>上市前改成三关，每过一关选一份奖励。</li><li>没项目的人会自动做内部任务，点进每个人可以改。</li></ol><Btn kind="main wide" id="moved-ok" onClick={shut}>知道了</Btn></Sheet>;
}
const NAMES = ['新芽科技', '小满科技', '云上小狗', '第七街区', '橙色引擎', '早安机器人', '轻舟智造', '一格电', '北纬实验室', '好天气科技'];
export function Title({ api }) {
  const [step, setStep] = useState(0), [name, setName] = useState(NAMES[Math.floor(Math.random() * NAMES.length)]), [me, setMe] = useState(''), [f, setF] = useState('dev'), [del, setDel] = useState(-1), [, again] = useState(0), list = slots(), has = list.some(Boolean), free = freeSlot();
  if (!step) return <div class="title"><div class="mast"><h1>敲钟之前</h1><p>从一间车库开始，把公司做到上市。</p>
    <div class="col">{list.map((S, i) => S && <div class="save" key={i}>{del === i ? <><p class="grow">删掉「{S.company}」？找不回来。</p><Btn onClick={() => setDel(-1)}>算了</Btn><Btn kind="danger" id={`del-yes-${i}`} onClick={() => { wipe(i); setDel(-1); again(x => x + 1); }}>删掉</Btn></> : <><button type="button" class="go" id={`continue-${i}`} onClick={() => api.resume(i)}><Icon n="play" s={18} /><span><b>{S.company}</b><small>{S.v < C.VERSION ? '旧版存档，会自动升级' : S.over ? '已清算' : `${D.STAGES[S.stage].name}，${dateOf(S.day).y} 年 ${dateOf(S.day).m} 月，${yen(S.cash)}`}</small></span></button><button type="button" class="x" aria-label={`删掉${S.company}`} onClick={() => { play('tap'); setDel(i); }}><Icon n="trash" s={18} /></button></>}</div>)}
      {free != null ? <button type="button" class={`btn ${has ? '' : 'main'}`} id="new" onClick={() => { wake(); play('tap'); setStep(1); }}><span>{has ? '再开一家公司' : '创办一家公司'}</span></button> : <p class="cap">三个存档位都满了，删掉一家才能再开。</p>}</div></div></div>;
  const start = () => { wake(); play('win'); api.start({ company: name.trim() || NAMES[0], me: me.trim() || '你', founder: f }); };
  return <div class="title setup"><div class="dialog" onKeyDown={e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.isComposing) start(); }}><h2>你是谁</h2>
    <div class="founders" role="radiogroup" aria-label="创始人背景">{D.FOUNDERS.map(x => <button type="button" role="radio" aria-checked={f === x.id} id={`f-${x.id}`} key={x.id} onClick={() => { play('pick'); setF(x.id); }}><Face p={{ look: x.look, role: x.role, founder: true }} s={76} /><b>{x.name}</b><span>{x.line}</span><em>{x.perk}</em></button>)}</div>
    <div class="fields"><label>公司名<span class="with"><input id="company" maxLength={10} value={name} onInput={e => setName(e.currentTarget.value)} /><button type="button" aria-label="换一个名字" onClick={() => { play('tap'); setName(NAMES[(NAMES.indexOf(name) + 1) % NAMES.length]); }}><Icon n="dice" /></button></span></label><label>你的名字<input id="me" maxLength={6} placeholder="可以不填" value={me} onInput={e => setMe(e.currentTarget.value)} /></label></div>
    <div class="row"><Btn onClick={() => { play('tap'); setStep(0); }}>返回</Btn><button type="button" class="btn main grow" id="start" onClick={start}><span>在车库开张</span></button></div></div></div>;
}
