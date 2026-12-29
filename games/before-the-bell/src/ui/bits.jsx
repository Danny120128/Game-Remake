import { useMemo, useRef, useEffect, useState } from 'preact/hooks';
import { ICONS } from '../icons.js';
import { ROLES, TRACKS, levelOf } from '../sim/data.js';
import { lookOf, shirtOf } from '../looks.js';
import { wan } from '../sim/director.js';

export const yen = v => (v < 0 ? '−¥' : '¥') + wan(Math.abs(v));
export const signed = v => (v < 0 ? '−¥' : '+¥') + wan(Math.abs(v));
export const num = v => v >= 1e4 ? `${+(v / 1e4).toFixed(v >= 1e5 ? 1 : 2)} 万` : String(Math.round(v));
export const dateOf = d => { const n = Math.floor(d); return { y: Math.floor(n / 360) + 1, m: Math.floor(n % 360 / 30) + 1, d: n % 30 + 1 }; };
export const Icon = ({ n, s = 20, w = 2, c }) => <svg class="ic" viewBox="0 0 24 24" width={s} height={s} style={c ? { color: c } : null} aria-hidden="true">{(ICONS[n] || []).map((d, i) => <path key={i} d={d} stroke-width={w} />)}</svg>;

/** 头像：和 3D 小人同一组长相参数 */
export function Face({ p, s = 44, ring }) {
  const L = lookOf(p.look), role = ROLES[p.role], shirt = shirtOf(role.color, L.tone, p.founder), h = L.hair, st = L.style;
  return <svg class="face" viewBox="0 0 48 48" width={s} height={s} aria-hidden="true" style={ring ? { boxShadow: `0 0 0 3px ${ring}` } : null}>
    <rect width="48" height="48" fill={role.soft} />
    {st === 3 && <path d="M10 22c0-12 28-12 28 0v16H10z" fill={h} />}{st === 1 && <path d="M10 21c0-13 28-13 28 0v10c0 3-3 4-5 4H15c-2 0-5-1-5-4z" fill={h} />}
    <path d="M9 48c0-9 6-12 15-12s15 3 15 12z" fill={shirt} />{p.founder && <path d="M23 36h2v12h-2z" fill="#1B1B2F" />}
    <ellipse cx="24" cy="25" rx="11.5" ry="11" fill={L.skin} />
    <ellipse cx="16.500" cy="29" rx="2" ry="1.300" fill="#FF9E8C" opacity=".7" /><ellipse cx="31.500" cy="29" rx="2" ry="1.300" fill="#FF9E8C" opacity=".7" />
    <ellipse cx="20" cy="26" rx="1.500" ry="2" fill="#1B1B2F" /><ellipse cx="28" cy="26" rx="1.500" ry="2" fill="#1B1B2F" />
    {st === 5 ? <><path d="M12 21c0-14 24-14 24 0z" fill={role.color} /><path d="M10 20.500h22c2 0 6 .500 7 2H11z" fill={role.color} /><path d="M12.500 22h3v5h-2zM35.500 22h-3v5h2z" fill={h} /></>
      : st === 4 ? <path d="M12 22l1-9 3 3 2-6 4 4 3-6 3 6 4-3 1 5 3-1-1 8c-6-5-16-6-23-1z" fill={h} />
      : st === 2 ? <><circle cx="24" cy="8.500" r="5" fill={h} /><path d="M12 23c0-15 24-15 24 0-5-6-19-6-24 0z" fill={h} /></>
      : <path d={st === 0 ? 'M12 23c0-16 24-16 24 0-3-5-9-6-14-3-4-1-7 0-10 3z' : 'M12 23c0-16 24-16 24 0-6-4-18-4-24 0z'} fill={h} />}
    {L.glasses && <g fill="none" stroke="#1B1B2F" stroke-width="1.300"><circle cx="20" cy="26" r="3.800" /><circle cx="28" cy="26" r="3.800" /></g>}
    {L.phones && <><path d="M11.500 25C11 7 37 7 36.500 25" fill="none" stroke="#fff" stroke-width="2.200" /><rect x="9" y="22" width="4.500" height="8" rx="2.200" fill="#fff" /><rect x="34.500" y="22" width="4.500" height="8" rx="2.200" fill="#fff" /></>}
  </svg>;
}
export const Role = ({ r, l }) => <span class="role" style={{ background: ROLES[r].soft, color: ROLES[r].color }}>{ROLES[r].name}{l ? ` L${l}` : ''}</span>;
export const roleOf = p => <Role r={p.role} l={levelOf(p.skill)} />;
export const Track = ({ t, s = 40 }) => <span class="track" style={{ background: TRACKS[t].color, width: s, height: s }}><Icon n={t} s={s * 0.58} c="#fff" /></span>;
export const Meter = ({ v, max = 100, c, h = 8, mark }) => <span class="meter" style={{ height: h }}><i style={{ width: `${Math.max(0, Math.min(1, v / max)) * 100}%`, background: c }} />{mark != null && <b style={{ left: `${Math.min(1, mark / max) * 100}%` }} />}</span>;
export const moodColor = m => m < 38 ? '#E5383B' : m < 58 ? '#F08A00' : '#12A150';
export const energyColor = e => e < 28 ? '#E5383B' : e < 50 ? '#F08A00' : '#2F6BFF';
export const Needs = ({ needs, h = 14, text }) => <span class="needs" style={{ height: h }}>{Object.entries(needs).map(([r, n]) => <span key={r} style={{ flexGrow: n.all, background: ROLES[r].soft }}><i style={{ width: `${n.done / n.all * 100}%`, background: ROLES[r].color }} />{text && <em style={{ color: n.done / n.all > 0.5 ? '#fff' : ROLES[r].color }}>{ROLES[r].short}</em>}</span>)}</span>;
export function Spark({ data, c = '#1B1B2F', w = 90, h = 30, min, max, base }) {
  const lo = min ?? Math.min(...data), hi = Math.max(max ?? Math.max(...data), lo + 1e-6), X = i => data.length < 2 ? w / 2 : i / (data.length - 1) * (w - 4) + 2, Y = v => h - 3 - (v - lo) / (hi - lo) * (h - 6);
  return <svg class="spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">{base != null && <line x1="0" x2={w} y1={Y(base)} y2={Y(base)} stroke="#C6CBE0" stroke-dasharray="3 3" />}<polyline points={data.map((v, i) => `${X(i)},${Y(v)}`).join(' ')} fill="none" stroke={c} stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round" /><circle cx={X(data.length - 1)} cy={Y(data[data.length - 1])} r="3" fill={c} /></svg>;
}
export const Stars = ({ q }) => <span class="stars" aria-label={`品质 ${q}`}>{[0, 1, 2, 3, 4].map(i => <svg key={i} viewBox="0 0 24 24" width="16" height="16"><defs><linearGradient id={`g${i}-${q}`}><stop offset={`${Math.max(0, Math.min(1, q / 20 - i)) * 100}%`} stop-color="#FFB400" /><stop offset="0" stop-color="#E1E4F0" /></linearGradient></defs><path d={ICONS.star[0]} fill={`url(#g${i}-${q})`} /></svg>)}</span>;
export function useWidth() { const r = useRef(null), [w, set] = useState(320); useEffect(() => { const o = new ResizeObserver(() => r.current && set(Math.max(200, r.current.clientWidth))); o.observe(r.current); return () => o.disconnect(); }, []); return [r, w]; }
export const Btn = ({ kind = '', icon, children, ...p }) => <button type="button" class={`btn ${kind}`} {...p}>{icon && <Icon n={icon} s={18} />}<span>{children}</span></button>;
export const Sec = ({ title, right, children }) => <section class="sec"><header><h3>{title}</h3>{right != null && <span>{right}</span>}</header>{children}</section>;

/** 现金曲线：过去是实线，未来 90 天按现有项目推算是虚线 */
export function CashChart({ S, out }) {
  const [ref, w] = useWidth(), h = 176, L = 46, R = 10, Tp = 14, B = 22;
  const past = [...S.trail.slice(-48), [S.day, S.cash]], d0 = past[0][0], d1 = S.day + 90, fut = out.pts.map(([d, v]) => [S.day + d, v]);
  const all = [...past, ...fut].map(p => p[1]), lo = Math.min(0, ...all), hi = Math.max(...all, 1) * 1.06, X = d => L + (d - d0) / (d1 - d0 || 1) * (w - L - R), Y = v => Tp + (hi - v) / (hi - lo || 1) * (h - Tp - B), line = a => a.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ');
  const bad = out.low < 0;
  return <div ref={ref} class="chart"><svg width={w} height={h} role="img" aria-label={`现金曲线，现在 ${yen(S.cash)}`}>
    {[hi / 1.06, hi / 2.12, 0].map((v, i) => <g key={i}><line x1={L} x2={w - R} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? '#E5383B' : '#E6E8F2'} stroke-dasharray={v === 0 ? '4 4' : ''} /><text x={L - 6} y={Y(v) + 4} text-anchor="end">{v === 0 ? '0' : wan(v)}</text></g>)}
    <polygon points={`${X(d0)},${Y(Math.max(lo, 0))} ${line(past)} ${X(S.day)},${Y(Math.max(lo, 0))}`} fill="#DDE8FF" /><polyline points={line(past)} fill="none" stroke="#2F6BFF" stroke-width="2.600" stroke-linejoin="round" />
    <polyline points={line(fut)} fill="none" stroke={bad ? '#E5383B' : '#12A150'} stroke-width="2.400" stroke-dasharray="5 5" stroke-linejoin="round" />
    {out.drops.slice(0, 5).map((d, i) => { const p = out.pts.find(q => q[0] === d.day && true), y = out.pts.filter(q => q[0] === d.day).pop(); return y && <circle key={i} cx={X(S.day + d.day)} cy={Y(y[1])} r="4.500" fill="#FFD93B" stroke="#1B1B2F" stroke-width="1.600" />; })}
    <line x1={X(S.day)} x2={X(S.day)} y1={Tp} y2={h - B} stroke="#1B1B2F" stroke-width="1.400" /><text x={X(S.day)} y={h - 6} text-anchor="middle">今天</text><text x={w - R} y={h - 6} text-anchor="end">90 天后</text>
  </svg></div>;
}
export function UsersChart({ hist, cap, want, c }) {
  const [ref, w] = useWidth(), h = 96, hi = Math.max(...hist, Math.min(want, Math.max(...hist) * 2.2, cap * 1.1), 10) * 1.12, X = i => 4 + i / Math.max(1, hist.length - 1) * (w - 8), Y = v => h - 4 - v / hi * (h - 12), pts = hist.map((v, i) => `${X(i)},${Y(v)}`).join(' ');
  const near = Math.abs(Y(want) - Y(cap)) < 16;
  const ln = (v, t, col, up) => v <= hi && <g><line x1="0" x2={w} y1={Y(v)} y2={Y(v)} stroke={col} stroke-dasharray="4 4" stroke-width="1.400" /><text x={up ? w - 2 : 4} text-anchor={up ? 'end' : 'start'} y={Math.max(13, Y(v) + (near && !up ? 15 : -4))} style={{ fill: col, stroke: '#F2F4FB', strokeWidth: 4, paintOrder: 'stroke' }}>{t}</text></g>;
  return <div ref={ref} class="chart"><svg width={w} height={h} role="img" aria-label="用户曲线"><polygon points={`${X(0)},${h} ${pts} ${X(hist.length - 1)},${h}`} fill={c} opacity=".16" /><polyline points={pts} fill="none" stroke={c} stroke-width="2.600" stroke-linejoin="round" />{ln(want, '市场上限', '#4A5078', true)}{ln(cap, '服务器上限', '#D3302F', false)}</svg></div>;
}
