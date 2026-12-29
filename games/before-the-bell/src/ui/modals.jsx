import { useState, useMemo, useEffect, useRef } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { eventView, choose } from '../sim/director.js';
import { G, ui, set, act, emit, disk, exportCode, importCode, valid } from './store.js';
import { Icon, Face, Btn, useWidth, yen, num, dateOf } from './bits.jsx';
import { play, setSound, wake } from '../../../../shared/sound.js';

const Sheet = ({ children, cls = '', label, onClose }) => { const r = useRef(null); useEffect(() => { const old = document.activeElement; r.current && r.current.focus({ preventScroll: true }); return () => old && old.focus && old.isConnected && old.focus({ preventScroll: true }); }, []); return <div class="veil" onClick={e => { if (onClose && e.target === e.currentTarget) onClose(); }}><div class={`dialog ${cls}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={r}>{children}</div></div>; };
const EV_ICON = { overload: 'server', change: 'orders', rival: 'products', slowpay: 'clock', referral: 'phone', expo: 'flag', grant: 'coin', prepay: 'coin', press: 'star', open: 'medal', burnout: 'zzz', rookie: 'plus' };

export function EventBox({ S }) {
  const v = eventView(S), who = v.who ? C.person(S, v.who) : v.id === 'rookie' ? { role: v.data.role, look: v.data.look ?? 0 } : null;
  return <Sheet cls={`event k-${v.kind}`} label={v.title}><div class="pic">{who ? <Face p={who} s={92} /> : <span><Icon n={EV_ICON[v.id] || 'alert'} s={52} w={1.8} /></span>}</div><h2>{v.title}</h2><p>{v.text}</p>
    <div class="opts">{v.options.map((o, i) => <button type="button" key={i} id={`opt-${i}`} disabled={o.off} onClick={() => act(() => choose(S, i), v.kind === 'good' ? 'coin' : 'tap')}><b>{o.t}</b><span>{o.label && <em>{o.label}</em>}{o.hints.map((h, j) => <em key={j} class={h.good ? 'good' : 'bad'}>{h.text}</em>)}{!o.label && !o.hints.length && <em>没有影响</em>}</span></button>)}</div></Sheet>;
}

function Pie({ keep, cut }) { const R = 40, L = 2 * Math.PI * R; return <svg viewBox="0 0 100 100" width="104" height="104" role="img" aria-label={`你持有 ${Math.round(keep * 100)}%`}><circle cx="50" cy="50" r={R} fill="none" stroke="#E1E4F0" stroke-width="16" /><circle cx="50" cy="50" r={R} fill="none" stroke="#F0427F" stroke-width="16" stroke-dasharray={`${(keep + cut) * L} ${L}`} transform="rotate(-90 50 50)" /><circle cx="50" cy="50" r={R} fill="none" stroke="#1B1B2F" stroke-width="16" stroke-dasharray={`${keep * L} ${L}`} transform="rotate(-90 50 50)" /><text x="50" y="57" text-anchor="middle" class="pt">{Math.round(keep * 100)}%</text></svg>; }
export function Fund({ S }) {
  const list = D.INVESTORS[S.stage], fixed = C.monthly(S).fixed, done = i => { act(() => C.advance(S, i), 'win'); set({ modal: null, tab: null, page: null }); };
  if (!list || !C.stageReady(S)) return null;
  return <Sheet cls="fund" label="融资" onClose={() => set({ modal: null })}><h2>进入{D.STAGES[S.stage + 1].full}</h2><p>拿钱要让出股份。敲钟时按你手里剩下的股份算身价。</p>
    <div class="invs">{list.map((v, i) => { const keep = S.equity * (1 - v.eq); return <button type="button" key={i} id={`inv-${i}`} onClick={() => done(i)}><Pie keep={keep} cut={S.equity - keep} /><b>{v.who}</b><strong>+{yen(v.cash)}</strong><span>换走 {Math.round(v.eq * 100)}%，够付 {(v.cash / fixed).toFixed(1)} 个月固定开支</span><small>{v.note}</small></button>; })}
      <button type="button" id="inv-none" onClick={() => done(-1)}><Pie keep={S.equity} cut={0} /><b>不融资</b><strong>+¥0</strong><span>股份一点不少，靠自己的现金走</span><small>账上现在有 {yen(S.cash)}</small></button></div>
    <Btn kind="ghost" onClick={() => set({ modal: null })}>再等等</Btn></Sheet>;
}
export function IpoAsk({ S }) {
  if (!C.stageReady(S)) return null; const v = C.valuation(S);
  return <Sheet cls="fund" label="敲钟" onClose={() => set({ modal: null })}><h2>去敲钟？</h2><p>现在上市，估值约 {yen(v)}，你持有 {Math.round(S.equity * 100)}%，身价约 {yen(v * S.equity)}。产品收入越高，估值越高；拖得越久，评级会打折。</p><div class="row"><Btn onClick={() => set({ modal: null })}>再做大一点</Btn><Btn kind="main" id="go-ipo" onClick={() => { if (C.goPublic(S)) { set({ modal: null, tab: null, page: null, ipo: 1 }); G.scene && G.scene.startBell(S); } }}>去敲钟</Btn></div></Sheet>;
}
export function Bell({ S }) {
  const n = ui.ipo; return <div class="bellui"><p class="t">{n <= 1 ? '点三下，把钟敲响' : n === 2 ? '再来两下' : n === 3 ? '最后一下' : `${S.company}，上市了`}</p><div class="hits">{[1, 2, 3].map(i => <i key={i} class={n > i ? 'on' : ''} />)}</div>{n < 4 ? <button type="button" class="btn main strike" id="strike" onClick={strike}><Icon n="bell" /><span>敲钟</span></button> : <button type="button" class="btn main strike" id="see" onClick={() => set({ ipo: 5 })}><span>看这一路</span></button>}</div>;
}
export function strike() { if (ui.ipo < 1 || ui.ipo > 3) return; wake(); play('bell'); G.scene && G.scene.strike(ui.ipo); set({ ipo: ui.ipo + 1 }); if (ui.ipo === 4) play('win'); }
export function Result({ S, onNew }) {
  const r = S.ipo, d = dateOf(r.day), [ref, w] = useWidth(), [cp, setCp] = useState(false), h = 190, ms = S.months, mx = Math.max(1, ...ms.map(m => m.cash)), X = i => 8 + i / Math.max(1, ms.length - 1) * (w - 16), Y = v => h - 22 - Math.max(0, v) / mx * (h - 62), mile = S.stat.milestones.filter((m, i, a) => /轮|阶段|搬进|上线|敲钟/.test(m.text));
  const text = `《敲钟之前》${S.company}\n${d.y} 年 ${d.m} 个月上市，评级 ${r.rank}「${r.title}」\n市值 ${yen(r.val)}，我持有 ${Math.round(r.equity * 100)}%，身价 ${yen(r.mine)}\n交付 ${S.stat.onTime + S.stat.late} 个客户项目，准时 ${S.stat.onTime} 个`;
  return <Sheet cls="result" label="上市成绩"><div class="rank"><b>{r.rank}</b><div><h2>{S.company}</h2><p>{r.title}，用了 {d.y - 1 ? `${d.y - 1} 年 ` : ''}{d.m - 1} 个月</p></div></div>
    <div class="three"><div><span>市值</span><b>{yen(r.val)}</b></div><div><span>你的股份</span><b>{Math.round(r.equity * 100)}%</b></div><div><span>你的身价</span><b>{yen(r.mine)}</b></div></div>
    <div ref={ref} class="chart"><svg width={w} height={h} role="img" aria-label="公司现金历程"><polygon points={`${X(0)},${h - 22} ${ms.map((m, i) => `${X(i)},${Y(m.cash)}`).join(' ')} ${X(ms.length - 1)},${h - 22}`} fill="#FFE9A6" /><polyline points={ms.map((m, i) => `${X(i)},${Y(m.cash)}`).join(' ')} fill="none" stroke="#1B1B2F" stroke-width="2.600" stroke-linejoin="round" />{mile.map((m, i) => { const k = Math.min(ms.length - 1, m.day / 30), y = Y(ms[Math.max(0, Math.floor(k))]?.cash || 0); return <circle key={i} cx={X(k)} cy={y} r="5" fill={/轮|阶段|敲钟/.test(m.text) ? '#FF5A3C' : '#2F6BFF'} stroke="#fff" stroke-width="2" />; })}<text x="8" y={h - 5}>开张</text><text x={w - 8} y={h - 5} text-anchor="end">敲钟</text></svg></div>
    <ol class="miles">{mile.map((m, i) => { const t = dateOf(m.day); return <li key={i}><time>{t.y} 年 {t.m} 月</time>{m.text}</li>; })}</ol>
    <div class="row wrap"><Btn kind="main" id="again" onClick={onNew}>再开一家</Btn><Btn onClick={() => { G.scene && G.scene.endBell(); set({ ipo: 0 }); }}>继续经营</Btn><Btn icon="copy" onClick={() => { navigator.clipboard?.writeText(text).then(() => setCp(true), () => setCp(false)); }}>{cp ? '已复制' : '复制成绩'}</Btn></div></Sheet>;
}
export function Over({ S, onNew, onBack }) {
  const ck = disk.get('ck') || [], m = S.months.slice(-6), t = k => C.sum(m.map(x => x[k])), rows = [['薪水', t('pay'), '#F0427F'], ['租金', t('rent'), '#F08A00'], ['福利和设备', t('perk') + t('gear'), '#16A05A'], ['招人、升级、开发', t('invest'), '#1B1B2F'], ['项目和产品收入', t('project') + t('product'), '#2F6BFF']], mx = Math.max(1, ...rows.map(r => r[1])), back = ck.filter(c => valid(c) && c.gid === S.gid && c.day < S.day - 50).pop();
  return <Sheet cls="over" label="公司清算"><h2>现金断了</h2><p>账户连续 45 天是负的，{S.company}只能关门。看看最近半年钱去了哪。</p><div class="bars">{rows.map(r => <div key={r[0]}><span>{r[0]}</span><i style={{ width: `${r[1] / mx * 60}%`, background: r[2] }} /><b>{yen(r[1])}</b></div>)}</div><div class="row wrap">{back && <Btn kind="main" onClick={() => onBack(back)}>回到 {dateOf(back.day).y} 年 {dateOf(back.day).m} 月重来</Btn>}<Btn kind={back ? '' : 'main'} onClick={onNew}>重新创业</Btn></div></Sheet>;
}
export function Settings({ S, onNew, onLoad }) {
  const [code, setCode] = useState(''), [msg, setMsg] = useState(''), [ask, setAsk] = useState(false);
  const flip = (k, v) => { disk.set(k, v); set({ [k]: v }); };
  return <Sheet cls="settings" label="存档与设置" onClose={() => set({ modal: null })}><header class="row"><h2 class="grow">存档与设置</h2><button type="button" class="x" aria-label="关闭" onClick={() => set({ modal: null })}><Icon n="close" /></button></header>
    <label class="switch line"><input type="checkbox" id="set-sound" checked={ui.sound} onChange={() => { flip('sound', !ui.sound); setSound(ui.sound); }} /><i />音效</label>
    <label class="switch line"><input type="checkbox" id="set-calm" checked={ui.calm} onChange={() => { flip('calm', !ui.calm); if (G.scene) G.scene.calm = ui.calm; }} /><i />减少动画和彩纸</label>
    <p class="cap">进度自动存在这台设备的浏览器里。换设备或换网址时，用存档码搬过去。</p>
    <div class="row wrap"><Btn icon="copy" onClick={() => { const t = exportCode(); setCode(t); navigator.clipboard?.writeText(t).then(() => setMsg('存档码已复制'), () => setMsg('复制没成功，请长按上面的存档码手动复制')); }}>生成存档码</Btn><Btn disabled={!code.trim()} onClick={() => { try { onLoad(importCode(code)); } catch { setMsg('这段存档码读不出来，检查有没有漏字'); } }}>载入存档码</Btn></div>
    <textarea id="save-code" rows={3} placeholder="把存档码粘贴到这里" value={code} onInput={e => setCode(e.currentTarget.value)} aria-label="存档码" />{msg && <p class="cap" role="status">{msg}</p>}
    {ask ? <div class="card note"><p class="grow">现在这家公司会被覆盖。</p><Btn onClick={() => setAsk(false)}>算了</Btn><Btn kind="danger" onClick={onNew}>确定重开</Btn></div> : <Btn kind="ghost" onClick={() => setAsk(true)}>重新开一家公司</Btn>}</Sheet>;
}
export function Guide() {
  const it = [['office', '看办公室就知道状况', '谁在干活、谁累了、哪个项目快到期，都演在场景里。点人、点板子、点设备都有反应。'], ['bell', '黄色提示就是下一步', '它按紧急程度只推一件事，点一下直接到位。'], ['clock', '做决定时时间会停', '派人、融资、遇到事情都自动暂停，不用抢时间。']];
  return <Sheet cls="guide" label="怎么玩" onClose={() => set({ modal: null })}><h2>从车库做到敲钟</h2><p>接单赚钱，招人变强，做自家产品，最后上市。</p>{it.map(x => <div class="row" key={x[0]}><span class="gi"><Icon n={x[0]} s={26} /></span><div class="grow"><h4>{x[1]}</h4><p>{x[2]}</p></div></div>)}<Btn kind="main wide" id="guide-ok" onClick={() => { disk.set('seen', 1); play('tap'); set({ modal: null }); }}>开工</Btn></Sheet>;
}
const NAMES = ['新芽科技', '小满科技', '云上小狗', '第七街区', '橙色引擎', '早安机器人', '轻舟智造', '一格电', '北纬实验室', '好天气科技'];
export function Title({ onStart, onContinue, saved }) {
  const [step, setStep] = useState(0), [name, setName] = useState(NAMES[Math.floor(Math.random() * NAMES.length)]), [me, setMe] = useState(''), [f, setF] = useState('dev');
  if (!step) return <div class="title"><div class="mast"><h1>敲钟之前</h1><p>从一间车库开始，把公司做到上市。</p><div class="col">{saved && <button type="button" class="btn main" id="continue" onClick={onContinue}><Icon n="play" s={18} /><span>继续「{saved.company}」</span></button>}<button type="button" class={`btn ${saved ? '' : 'main'}`} id="new" onClick={() => { wake(); play('tap'); setStep(1); }}><span>创办一家公司</span></button></div></div></div>;
  const start = () => { wake(); play('win'); onStart({ company: name.trim() || NAMES[0], me: me.trim() || '你', founder: f }); };
  return <div class="title setup"><div class="dialog" onKeyDown={e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.isComposing) start(); }}><h2>你是谁</h2>
    <div class="founders" role="radiogroup" aria-label="创始人背景">{D.FOUNDERS.map(x => <button type="button" role="radio" aria-checked={f === x.id} id={`f-${x.id}`} key={x.id} onClick={() => { play('pick'); setF(x.id); }}><Face p={{ look: x.look, role: x.role, founder: true }} s={72} /><b>{x.name}</b><span>{x.line}</span><em>{x.perk}</em></button>)}</div>
    <div class="fields"><label>公司名<span class="with"><input id="company" maxLength={10} value={name} onInput={e => setName(e.currentTarget.value)} /><button type="button" aria-label="换一个名字" onClick={() => { play('tap'); setName(NAMES[(NAMES.indexOf(name) + 1) % NAMES.length]); }}><Icon n="dice" /></button></span></label><label>你的名字<input id="me" maxLength={6} placeholder="可以不填" value={me} onInput={e => setMe(e.currentTarget.value)} /></label></div>
    <div class="row"><Btn onClick={() => setStep(0)}>返回</Btn><button type="button" class="btn main grow" id="start" onClick={start}><span>在车库开张</span></button></div></div></div>;
}
