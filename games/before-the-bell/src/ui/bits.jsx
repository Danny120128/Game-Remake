import { useRef, useEffect, useState } from 'preact/hooks';
import * as C from '../sim/core.js';
import { ICONS } from '../icons.js';
import { ROLES, levelOf } from '../sim/data.js';
import { lookOf, outfitOf, mix } from '../looks.js';
import { BASE, BRAND, SEM } from '../design.js';
import { wan, wanOf } from '../sim/director.js';
export { wan, wanOf };

export const yen = v => (v < 0 ? '−¥' : '¥') + wan(Math.abs(v));
/** 首单这样的小数目要精确到元，玩家才对得上账 */
export const yuan = v => (v < 0 ? '−¥' : '¥') + Math.abs(Math.round(v)).toLocaleString('en-US');
/** 同一张卡片里的几个金额共用一种写法：const y = yens(甲, 乙)，再用 y(甲)、y(乙) */
export const yens = (...vals) => { const w = wanOf(...vals); return v => (v < 0 ? '−¥' : '¥') + w(Math.abs(v)); };
export const signed = v => (v < 0 ? '−¥' : '+¥') + wan(Math.abs(v));
export const num = v => v >= 1e4 ? `${+(v / 1e4).toFixed(v >= 1e5 ? 1 : 2)} 万` : String(Math.round(v));
export const dateOf = d => { const n = Math.floor(d); return { y: Math.floor(n / 360) + 1, m: Math.floor(n % 360 / 30) + 1, d: n % 30 + 1 }; };
export const dayText = d => { const x = dateOf(d); return `${x.y} 年 ${x.m} 月 ${x.d} 日`; };
export const months = v => !Number.isFinite(v) ? '不限' : v >= 24 ? '两年以上' : `${v.toFixed(1)} 个月`;
export const Icon = ({ n, s = 20, w = 2, c }) => <svg class="ic" viewBox="0 0 24 24" width={s} height={s} style={c ? { color: c } : null} aria-hidden="true">{(ICONS[n] || []).map((d, i) => <path key={i} d={d} stroke-width={w} />)}</svg>;

/* ---------- 头像：和 3D 小人同一组长相参数 ---------- */
const BACK = { // 画在脸后面的头发
  1: h => <path d="M10.500 23c0-15 27-15 27 0v9c0 3-3 4.500-6 4.500h-15c-3 0-6-1.500-6-4.500z" fill={h} />,
  3: h => <path d="M10 22c0-14 28-14 28 0v19c-3 2-7 2-9 0H19c-2 2-6 2-9 0z" fill={h} />,
  8: (h, tie) => <><path d="M34 12c8 1 9 9 7 21-3-1-5-4-5-8z" fill={h} /><circle cx="35" cy="14" r="3" fill={tie} /></>,
  9: h => <path d="M11 23c0-15 26-15 26 0 0 5-1 8-3 10H14c-2-2-3-5-3-10z" fill={h} />,
  2: (h, tie) => <><circle cx="24" cy="5.600" r="5" fill={h} /><path d="M20.800 9.800h6.400" stroke={tie} stroke-width="2.400" stroke-linecap="round" /></>,
  10: h => <path d="M11 24c0-14 26-14 26 0v7c0 3-2 4-4 4H15c-2 0-4-1-4-4z" fill={h} />,
};
const FRONT = { // 刘海和头顶
  0: h => <path d="M12.500 23C11 3.500 37 3.500 35.500 22c-2-4-5-6-8-6.500-4 3-9 3.500-12 3-1.500 1-2.500 2.500-3 4.500z" fill={h} />,
  1: h => <path d="M12 23.500C11 3 37 3 36 23.500c-1-4-3-6-5-7-4 2-10 2.500-14 1-2.500 1-4 3-5 6z" fill={h} />,
  2: h => <path d="M12.500 22C12 4 36 4 35.500 22c-4-6-8-7.500-11.500-7.500S16.500 16 12.500 22z" fill={h} />,
  3: h => <path d="M12 24C11 3 37 3 36 24c-1-5-3.500-8-8-9.500-3 4-10 6-13 6-1.500 1-2.500 2-3 3.500z" fill={h} />,
  4: h => <path d="M12.500 22c-2-4 0-9 3-10 0-3 5-5 8-3 3-2.500 8-1 8.500 2 4 1 5 6 3.500 11-1-3-2.500-5-4-6-2 1.500-4 1-5.500 0-2 2-5 2-6.500.500-2 1-5.500 2.500-7 5.500z" fill={h} />,
  6: h => <path d="M12.700 21C12.300 6 35.700 6 35.300 21c-2-4-5-5.500-11.200-5.500S14.800 17 12.800 21z" fill={h} opacity=".88" />,
  7: h => <g fill={h}>{[[14, 17, 4], [17, 12.500, 4.200], [22, 10, 4.400], [27, 10.200, 4.400], [31.500, 13, 4.200], [34, 17.500, 3.800], [24, 14, 5]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g>,
  8: h => <path d="M12.500 22C12 4 36 4 35.500 22c-3-5-6-7.500-9-8-3 3-9 4-14 8z" fill={h} />,
  9: h => <path d="M12 24C11 3 37 3 36 24c0-3-1.500-6-3-7.500-5 2-13 2-18 0-1.500 1.500-3 4.500-3 7.500z" fill={h} />,
  11: h => <path d="M12.700 21C12 5 34 2 35.600 20c-1.500-3-3.600-5-7-5.600-5-.8-11 .6-15.800 6.600z" fill={h} />,
};
const COLLAR = {
  dev: o => <><path d="M14.500 38.500c1-5 18-5 19 0-2 4-17 4-19 0z" fill={o.trim} /><path d="M21 41v5M27 41v5" stroke="#fff" stroke-width="1.200" stroke-linecap="round" /></>,
  design: o => <path d="M18.500 34.500h11v4.500c0 1.500-11 1.500-11 0z" fill={o.trim} />,
  algo: o => <><path d="M18 36.500h12L24 46z" fill={o.inner} /><path d="M18 36l6 4.500L20.500 43zM30 36l-6 4.500 3.500 2.500z" fill="#fff" /></>,
  biz: o => <><path d="M18 36h12l-6 12z" fill="#fff" /><path d="M17.500 36L23.500 48h-6zM30.500 36L24.500 48h6z" fill={o.trim} /><path d="M23 38h2l1 7-2 3-2-3z" fill={o.tie || BASE.ink2} /></>,
};
export function Face({ p, s = 44 }) {
  const L = lookOf(p.look), role = ROLES[p.role], o = outfitOf(p.role, L.tone, p.founder), h = L.hair, st = L.style, cap = st === 5, beret = st === 10;
  return <svg class="face" viewBox="0 0 48 48" width={s} height={s} aria-hidden="true">
    <rect width="48" height="48" fill={role.soft} />{BACK[st] && BACK[st](h, p.founder ? BRAND.main : o.trim)}
    <path d="M7 49c0-8 5-12.500 17-12.500S41 41 41 49z" fill={o.main} />{p.founder && <path d="M18 37h12l-2 12h-8z" fill={o.inner} />}
    <path d="M20.500 31h7v6c-1.500 2-5.500 2-7 0z" fill={mix(L.skin, '#A05A3C', 0.18)} />{(COLLAR[p.role])(o)}
    {p.founder && <circle cx="34" cy="43" r="1.900" fill={BRAND.main} />}
    <circle cx="12.600" cy="24.500" r="2.200" fill={L.skin} /><circle cx="35.400" cy="24.500" r="2.200" fill={L.skin} />
    <path d="M12.800 21c0-14 22.400-14 22.400 0 0 8-4 13-11.200 13s-11.200-5-11.200-13z" fill={L.skin} />
    <ellipse cx="17" cy="27.500" rx="2" ry="1.200" fill="#F2917C" opacity=".45" /><ellipse cx="31" cy="27.500" rx="2" ry="1.200" fill="#F2917C" opacity=".45" />
    <ellipse cx="19.700" cy="23.800" rx="1.350" ry="1.750" fill="#26222E" /><ellipse cx="28.300" cy="23.800" rx="1.350" ry="1.750" fill="#26222E" />
    <path d="M18 20.600c1-.700 2.400-.700 3.300-.200M26.700 20.400c1-.500 2.400-.500 3.300.2" stroke={mix(h, '#000000', 0.1)} stroke-width="1.100" stroke-linecap="round" fill="none" />
    <path d="M21.800 29.200c1.300 1.200 3.100 1.200 4.400 0" stroke="#A3523F" stroke-width="1.200" stroke-linecap="round" fill="none" />
    {cap ? <><path d="M12.500 18.500C13 6 35 6 35.500 18.500z" fill={o.trim} /><path d="M9.500 19.600c4-4 25-4 29 0-5 1.800-24 1.800-29 0z" fill={mix(o.trim, '#000000', 0.12)} /><path d="M12.700 20h2.600v4h-2.200zM35.300 20h-2.600v4h2.200z" fill={h} /></>
      : beret ? <><path d="M12.300 23c0-5 3-7 5-7.500h13c2.500.5 5 3 5.400 7.500-2-3-4-4.500-6-5-4 1.500-10 1.500-13 .5-2 .5-3.500 2-4.400 4.500z" fill={h} /><path d="M10.500 14c-1-7 9-10 16-9 8 1 12 6 9.500 9-3 2.500-22 3-25.500 0z" fill={o.trim} /><path d="M25 5.500l1-2.500" stroke={o.trim} stroke-width="1.600" stroke-linecap="round" /></> : (FRONT[st] || FRONT[0])(h)}
    {L.glasses && <g fill="rgba(255,255,255,.22)" stroke="#2A2F3C" stroke-width="1.200"><circle cx="19.700" cy="24" r="3.700" /><circle cx="28.300" cy="24" r="3.700" /><path d="M23.400 23.600h1.200" /></g>}
    {L.phones && <path d="M15.500 37c1.500 3.500 15.500 3.500 17 0" fill="none" stroke="#EDEEF1" stroke-width="2.600" stroke-linecap="round" />}
    {L.mic && <><path d="M35.500 24c1 5-3 7.500-7 7.500" fill="none" stroke="#2A2F3C" stroke-width="1.100" /><circle cx="28.300" cy="31.400" r="1.200" fill="#2A2F3C" /><rect x="34" y="21.500" width="3" height="5.500" rx="1.500" fill="#2A2F3C" /></>}
  </svg>;
}
/** 一排头像，太多就折成 +N，按钮不会被挤到第二行 */
export const Faces = ({ people, s = 34, max = 5 }) => { const cut = people.length > max ? max - 1 : max; return <div class="faces" aria-label={people.map(p => p.name).join('、')}>{people.slice(0, cut).map(p => <Face key={p.id} p={p} s={s} />)}{people.length > cut && <span class="morep" style={{ width: s, height: s }}>+{people.length - cut}</span>}</div>; };
export const Role = ({ r, l }) => <span class="role" style={{ background: ROLES[r].soft, color: ROLES[r].deep }}>{ROLES[r].name}{l ? ` L${l}` : ''}</span>;
export const roleOf = p => <Role r={p.role} l={levelOf(p.skill)} />;
export const Track = ({ t, s = 40 }) => <span class="track" style={{ width: s, height: s }}><Icon n={t} s={s * 0.56} /></span>;
export const Meter = ({ v, max = 100, c = BASE.ink2, h = 8, mark }) => <span class="meter" style={{ height: h }}><i style={{ width: `${Math.max(0, Math.min(1, v / max)) * 100}%`, background: c }} />{mark != null && <b style={{ left: `${Math.min(1, mark / max) * 100}%` }} />}</span>;
export const moodColor = m => m < 38 ? SEM.bad : m < 58 ? SEM.warn : SEM.good;
export const energyColor = e => e < 28 ? SEM.bad : e < 50 ? SEM.warn : BASE.dim;
export const Needs = ({ needs, h = 14, text }) => <span class="needs" style={{ height: h }}>{Object.entries(needs).map(([r, n]) => <span key={r} style={{ flexGrow: n.all, background: ROLES[r].soft }}><i style={{ width: `${n.done / n.all * 100}%`, background: ROLES[r].color }} />{text && <em style={{ color: n.done / n.all > 0.12 ? '#fff' : ROLES[r].deep }}>{ROLES[r].short}</em>}</span>)}</span>;
export function Spark({ data, w = 90, h = 30, min, max, base }) {
  const lo = min ?? Math.min(...data), hi = Math.max(max ?? Math.max(...data), lo + 1e-6), X = i => data.length < 2 ? w / 2 : i / (data.length - 1) * (w - 8) + 2, Y = v => h - 4 - (v - lo) / (hi - lo) * (h - 8);
  return <svg class="spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">{base != null && <line x1="0" x2={w} y1={Y(base)} y2={Y(base)} stroke={BASE.line} stroke-width="1.500" />}<polyline points={data.map((v, i) => `${X(i)},${Y(v)}`).join(' ')} fill="none" stroke={BASE.ink2} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" /><circle cx={X(data.length - 1)} cy={Y(data[data.length - 1])} r="4" fill={BASE.ink2} stroke="var(--soft)" stroke-width="2" /></svg>;
}
export const Stars = ({ q }) => <span class="stars" aria-label={`品质 ${q}`}>{[0, 1, 2, 3, 4].map(i => <svg key={i} viewBox="0 0 24 24" width="15" height="15"><defs><linearGradient id={`g${i}-${q}`}><stop offset={`${Math.max(0, Math.min(1, q / 20 - i)) * 100}%`} stop-color={BRAND.main} /><stop offset="0" stop-color={BASE.line} /></linearGradient></defs><path d={ICONS.star[0]} fill={`url(#g${i}-${q})`} /></svg>)}</span>;
export function useWidth() { const r = useRef(null), [w, set] = useState(320); useEffect(() => { const o = new ResizeObserver(() => r.current && set(Math.max(200, r.current.clientWidth))); o.observe(r.current); return () => o.disconnect(); }, []); return [r, w]; }
export const Btn = ({ kind = '', icon, children, ...p }) => <button type="button" class={`btn ${kind}`} {...p}>{icon && <Icon n={icon} s={18} />}<span>{children}</span></button>;
export const Sec = ({ title, right, children, id }) => <section class="sec" id={id}><header><h3>{title}</h3>{right != null && <span>{right}</span>}</header>{children}</section>;
/** 花钱之前先看：现金还能撑多久，花完变成多久 */
/** 要逐笔对得上的账：十万以内写到元，再大才用「万」 */
export const exact = (...vals) => Math.max(...vals.map(v => Math.abs(v || 0))) < 1e5 ? yuan : yens(...vals);
/** 现金不够付这一笔时，卡片里会多出「现金有、还差」两个数；算同一种写法时要带上 */
export const gap = (S, once) => once > S.cash ? [S.cash, once - S.cash] : [];
export function Run({ S, once = 0, per = 0, plain, y: show }) { if (once > 0 && S.cash < once) { const yen = show || yens(...gap(S, once)); return <span class="run bad"><Icon n="clock" s={14} w={2.4} />现金有 {yen(S.cash)}，还差 {yen(once - S.cash)}</span>; } const a = C.runway(S), b = C.runwayAfter(S, once, per), k = b < 3 ? 'bad' : b < 6 ? 'warn' : '', x = months(a), y = months(b); return <span class={`run ${k} ${plain ? 'plain' : ''}`}><Icon n="clock" s={14} w={2.4} />现金能撑 {x === y ? <b>{y}</b> : <>{x} → <b>{y}</b></>}</span>; }
/** 折起来的一节：标题和一句结论一直看得见，细节点开才有。at 让外面的链接能直接打开它 */
export function Fold({ id, title, right, open, children }) { const r = useRef(null); useEffect(() => { if (open && r.current) { r.current.open = true; r.current.scrollIntoView({ block: 'start', behavior: 'auto' }); } }, [open]); return <details class="fold" id={id} ref={r}><summary><h3>{title}</h3><span>{right}</span><Icon n="right" s={16} w={2.6} /></summary><div class="inside">{children}</div></details>; }
/** 几个选项并排，选中一个 */
export const Seg = ({ items, now, on }) => <div class="seg" role="tablist">{items.map(([k, t, n]) => <button type="button" role="tab" id={`seg-${k}`} key={k} aria-selected={now === k} onClick={() => on(k)}>{t}{n != null && <small>{n}</small>}</button>)}</div>;
/** 一条横排的算式：定金 + 尾款 = 合计 */
export const Sum = ({ parts, total, label = '合计', y = exact(total, ...parts.map(p => p[1])) }) => <div class="sumline">{parts.map(([t, v], i) => <span key={t}>{i > 0 && <i>+</i>}<b>{y(v)}</b><small>{t}</small></span>)}<span class="tot"><i>=</i><b>{y(total)}</b><small>{label}</small></span></div>;
/** 点开才看的解释 */
export const Help = ({ q, children }) => <details class="help"><summary><span class="q">?</span>{q}</summary><div>{children}</div></details>;

/* ---------- 图：都能用手指或鼠标沿时间轴看数值 ---------- */
function useScrub(w, L, R, n) { const [at, set] = useState(null); const f = e => { const b = e.currentTarget.getBoundingClientRect(), k = (e.clientX - b.left - L) / (w - L - R); set(k < -0.03 || k > 1.03 ? null : Math.max(0, Math.min(1, k)) * n); }; return [at, { onPointerMove: f, onPointerDown: f, onPointerLeave: () => set(null) }]; }
const Tipbox = ({ x, w, children }) => <div class="ctip" style={x > w / 2 ? { right: w - x + 10 } : { left: x + 10 }}>{children}</div>;
const nice = hi => { const p = 10 ** Math.floor(Math.log10(hi || 1)); return [1, 2, 2.5, 5, 10].map(k => k * p).find(v => v >= hi * 0.5) || p; };

/** 现金曲线：过去是实线，未来 90 天按现有项目推算是虚线 */
export function CashChart({ S, out }) {
  const [ref, w] = useWidth(), h = 172, L = 46, R = 12, Tp = 12, B = 24;
  const past = [...S.trail.slice(-24), [S.day, S.cash]], d0 = past[0][0], d1 = S.day + 90, fut = out.pts.map(([d, v]) => [S.day + d, v]);
  const all = [...past, ...fut].map(p => p[1]), lo = Math.min(0, ...all), hi = Math.max(...all, 1) * 1.08, X = d => L + (d - d0) / (d1 - d0 || 1) * (w - L - R), Y = v => Tp + (hi - v) / (hi - lo || 1) * (h - Tp - B), line = a => a.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ');
  const bad = out.low < 0, st = nice(hi), ticks = [0, st, ...(st * 2 <= hi ? [st * 2] : [])], [at, on] = useScrub(w, L, R, d1 - d0), day = at == null ? null : d0 + at;
  const val = d => { const a = d <= S.day ? past : fut; for (let i = a.length - 1; i > 0; i--) if (d >= a[i - 1][0]) { const [x0, y0] = a[i - 1], [x1, y1] = a[i]; return x1 === x0 ? y1 : y0 + (y1 - y0) * Math.min(1, (d - x0) / (x1 - x0)); } return a[0][1]; };
  return <div ref={ref} class="chart"><svg width={w} height={h} role="img" aria-label={`现金曲线，现在 ${yen(S.cash)}，90 天后约 ${yen(fut[fut.length - 1][1])}`} {...on}>
    {ticks.map(v => <g key={v}><line x1={L} x2={w - R} y1={Y(v)} y2={Y(v)} stroke={BASE.line} /><text x={L - 7} y={Y(v) + 4} text-anchor="end">{v === 0 ? '0' : wan(v)}</text></g>)}
    <polygon points={`${X(d0)},${Y(Math.max(lo, 0))} ${line(past)} ${X(S.day)},${Y(Math.max(lo, 0))}`} fill={BASE.ink2} opacity=".09" /><polyline points={line(past)} fill="none" stroke={BASE.ink2} stroke-width="2" stroke-linejoin="round" />
    <polyline points={line(fut)} fill="none" stroke={bad ? SEM.bad : BASE.ink2} stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round" stroke-linejoin="round" />
    {out.drops.filter(d => !d.small).slice(0, 5).map((d, i) => { const y = out.pts.filter(q => q[0] === d.day).pop(); return y && <circle key={i} cx={X(S.day + d.day)} cy={Y(y[1])} r="5" fill={BRAND.main} stroke="#fff" stroke-width="2" />; })}
    <line x1={X(S.day)} x2={X(S.day)} y1={Tp} y2={h - B} stroke={BASE.mute} /><text x={X(S.day)} y={h - 7} text-anchor="middle">今天</text><text x={w - R} y={h - 7} text-anchor="end">90 天后</text>
    {day != null && <><line x1={X(day)} x2={X(day)} y1={Tp} y2={h - B} stroke={BASE.ink} /><circle cx={X(day)} cy={Y(val(day))} r="4.500" fill={BASE.ink} stroke="#fff" stroke-width="2" /></>}
  </svg>{day != null && <Tipbox x={X(day)} w={w}><b>{yen(val(day))}</b><span>{dayText(day)}{day > S.day ? '（推算）' : ''}</span></Tipbox>}</div>;
}
/** 近 90 天营收时间轴：上半是未来 120 天的营收走势和门槛，下半是哪天进账、哪天滚出 */
export function RevChart({ S, o }) {
  const [ref, w] = useWidth(), h = 216, L = 46, R = 12, Tp = 20, M = 132, B = 24, span = o.pts.length - 1, hi = Math.max(...o.pts, o.need, 1) * 1.1, X = d => L + d / span * (w - L - R), Y = v => Tp + (hi - v) / hi * (M - Tp);
  const big = Math.max(1, ...o.drops.map(d => d.amount), ...o.gains.map(d => d.amount)), mid = M + 36, len = v => Math.max(4, v / big * 26), st = nice(hi), [at, on] = useScrub(w, L, R, span), d = at == null ? null : Math.round(at);
  const near = d == null ? [] : [...o.gains.map(g => ({ ...g, up: 1 })), ...o.drops].filter(g => Math.abs(g.in - d) <= 2.5).slice(0, 3);
  return <div ref={ref} class="chart"><svg width={w} height={h} role="img" aria-label={`近 90 天营收走势，现在 ${yen(o.pts[0])}${o.need ? `，门槛 ${yen(o.need)}` : ''}`} {...on}>
    {[0, st, ...(st * 2 <= hi ? [st * 2] : [])].map(v => <g key={v}><line x1={L} x2={w - R} y1={Y(v)} y2={Y(v)} stroke={BASE.line} /><text x={L - 7} y={Y(v) + 4} text-anchor="end">{v ? wan(v) : 0}</text></g>)}
    <polygon points={`${X(0)},${Y(0)} ${o.pts.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')} ${X(span)},${Y(0)}`} fill={BASE.ink2} opacity=".09" /><polyline points={o.pts.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')} fill="none" stroke={BASE.ink2} stroke-width="2" stroke-linejoin="round" />
    {o.need > 0 && <><line x1={L} x2={w - R} y1={Y(o.need)} y2={Y(o.need)} stroke={BASE.dim} stroke-width="1.500" stroke-dasharray="6 4" /><text x={w - R} y={Y(o.need) - 6} text-anchor="end" class="ref">门槛 {wan(o.need)}</text></>}
    {o.eta > 0 && <circle cx={X(o.eta)} cy={Y(o.pts[o.eta])} r="6" fill={BRAND.main} stroke="#fff" stroke-width="2" />}
    <line x1={L} x2={w - R} y1={mid} y2={mid} stroke={BASE.mute} /><text x={L - 7} y={mid - 10} text-anchor="end">进账</text><text x={L - 7} y={mid + 20} text-anchor="end">滚出</text>
    {o.gains.map((g, i) => <rect key={'g' + i} x={X(g.in) - 3} y={mid - len(g.amount)} width="6" height={len(g.amount)} rx="3" fill={BRAND.main} />)}
    {o.drops.map((g, i) => <rect key={'d' + i} x={X(g.in) - 3} y={mid} width="6" height={len(g.amount)} rx="3" fill={BASE.mute} />)}
    <text x={L} y={h - 5}>今天</text>{[30, 60, 90].map(t => <text key={t} x={X(t)} y={h - 5} text-anchor="middle">{t}</text>)}<text x={w - R} y={h - 5} text-anchor="end">{span} 天后</text>
    {d != null && <><line x1={X(d)} x2={X(d)} y1={Tp} y2={h - B} stroke={BASE.ink} /><circle cx={X(d)} cy={Y(o.pts[d])} r="4.500" fill={BASE.ink} stroke="#fff" stroke-width="2" /></>}
  </svg>{d != null && <Tipbox x={X(d)} w={w}><b>{yen(o.pts[d])}</b><span>{d ? `${d} 天后，${dayText(S.day + d)}` : '今天'}</span>{near.map((g, i) => <span key={i}>{g.up ? '+' : '−'}{yen(g.amount)} {g.title}{g.up ? '交付' : '滚出'}</span>)}</Tipbox>}</div>;
}
export function UsersChart({ hist, cap, want }) {
  const [ref, w] = useWidth(), h = 104, hi = Math.max(...hist, Math.min(want, Math.max(...hist) * 2.2, cap * 1.1), 10) * 1.14, X = i => 4 + i / Math.max(1, hist.length - 1) * (w - 12), Y = v => h - 4 - v / hi * (h - 14), pts = hist.map((v, i) => `${X(i)},${Y(v)}`).join(' '), [at, on] = useScrub(w, 4, 8, hist.length - 1), k = at == null ? null : Math.round(at);
  const close = Math.abs(Y(want) - Y(cap)) < 17, ln = (v, t, up) => v <= hi && <g><line x1="0" x2={w} y1={Y(v)} y2={Y(v)} stroke={BASE.dim} stroke-dasharray="6 4" stroke-width="1.500" /><text x={up ? w - 2 : 4} text-anchor={up ? 'end' : 'start'} y={Math.max(13, Y(v) + (close && !up ? 15 : -5))} class="ref">{t}</text></g>;
  return <div ref={ref} class="chart"><svg width={w} height={h} role="img" aria-label={`用户曲线，现在 ${num(hist[hist.length - 1])}`} {...on}><line x1="0" x2={w} y1={h - 4} y2={h - 4} stroke={BASE.line} /><polygon points={`${X(0)},${h - 4} ${pts} ${X(hist.length - 1)},${h - 4}`} fill={BASE.ink2} opacity=".09" /><polyline points={pts} fill="none" stroke={BASE.ink2} stroke-width="2" stroke-linejoin="round" />{ln(want, `市场容量 ${num(want)}`, true)}{ln(cap, `服务器还容得下 ${num(cap)}`, false)}<circle cx={X(k ?? hist.length - 1)} cy={Y(hist[k ?? hist.length - 1])} r="4.500" fill={BASE.ink2} stroke="#fff" stroke-width="2" /></svg>{k != null && <Tipbox x={X(k)} w={w}><b>{num(hist[k])} 用户</b><span>{k === hist.length - 1 ? '现在' : `${(hist.length - 1 - k) * 3} 天前`}</span></Tipbox>}</div>;
}
