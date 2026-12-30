// 配方和分享链接：配方、留言都放在网址 # 后面，不经过服务器。
// 网址可能被人改过，所以每一项都校验，不合规就当没有，绝不报错。
import { PRESETS, SHAPE_LIST, SHELL_COLORS, FILLS, FILL_COLORS, TOPPINGS, MSG_MAX } from './styles.js';
import { store } from '../../../shared/save.js';

export const disk = store('nienie');
const RANGES = { s: SHAPE_LIST.length, c: SHELL_COLORS.length, t: 4, f: FILLS.length, fc: FILL_COLORS.length, p: TOPPINGS.length };
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v < hi;

/** 把任何东西变成合法配方；不合法返回 null */
export function valid(r) {
  if (!r || typeof r !== 'object') return null;
  if (typeof r.id === 'string') { const p = PRESETS.find(x => x.id === r.id && x.ready); return p ? { id: p.id } : null; }
  const o = {}; for (const k in RANGES) { if (!int(r[k], k === 't' ? 1 : 0, RANGES[k])) return null; o[k] = r[k]; } return o;
}
/** 留言：去掉控制字符、方向控制符和零宽字符，最多 20 个字 */
export function cleanMsg(m) {
  if (typeof m !== 'string') return '';
  const s = m.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
  return [...s].slice(0, MSG_MAX).join('');
}
const b64 = s => { const b = new TextEncoder().encode(s); let t = ''; for (const x of b) t += String.fromCharCode(x); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => { const t = atob(s.replace(/-/g, '+').replace(/_/g, '/')); return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(t, c => c.charCodeAt(0))); };

/** 配方 + 留言 → 链接里的一段 */
export function encode(r, msg = '') {
  const v = valid(r); if (!v) return ''; const m = cleanMsg(msg);
  const head = v.id ? `1-${v.id}` : `1-${v.s}-${v.c}-${v.t}-${v.f}-${v.fc}-${v.p}`; return m ? `${head}~${b64(m)}` : head;
}
/** 链接里的一段 → { recipe, msg }；坏的返回 null */
export function decode(tok) {
  try {
    if (typeof tok !== 'string' || tok.length > 200) return null; tok = decodeURIComponent(tok);
    const m = /^1-(?:([a-z]{2,10})|(\d)-(\d)-(\d)-(\d)-(\d)-(\d))(?:~([A-Za-z0-9_-]{2,120}))?$/.exec(tok); if (!m) return null;
    const recipe = valid(m[1] ? { id: m[1] } : { s: +m[2], c: +m[3], t: +m[4], f: +m[5], fc: +m[6], p: +m[7] }); if (!recipe) return null;
    let msg = ''; if (m[8]) { try { msg = cleanMsg(unb64(m[8])); } catch { msg = ''; } }
    return { recipe, msg };
  } catch { return null; }
}
export function giftFromHash(hash) { const m = /(?:^#|&)g=([^&]+)/.exec(hash || ''); return m ? decode(m[1]) : null; }
export function linkFor(r, msg) { const base = location.href.split('#')[0]; return `${base}#g=${encode(r, msg)}`; }

/* ---------- 收藏盒：只存在自己的浏览器里 ---------- */
export function loadBox() {
  const b = disk.get('box'), out = { count: 0, kinds: {}, mine: [] };
  if (!b || typeof b !== 'object') return out;
  if (Number.isFinite(b.count) && b.count >= 0) out.count = Math.floor(b.count);
  if (b.kinds && typeof b.kinds === 'object') for (const p of PRESETS) if (Number.isFinite(b.kinds[p.id])) out.kinds[p.id] = Math.max(0, Math.floor(b.kinds[p.id]));
  if (Number.isFinite(b.kinds?.mine)) out.kinds.mine = Math.max(0, Math.floor(b.kinds.mine));
  if (Array.isArray(b.mine)) for (const r of b.mine.slice(0, 24)) { const v = valid(r); if (v && !v.id) out.mine.push(v); }
  return out;
}
export const saveBox = b => disk.set('box', b);
export const sameRecipe = (a, b) => JSON.stringify(valid(a)) === JSON.stringify(valid(b));
export function nameOf(r) { const v = valid(r); if (!v) return ''; if (v.id) return PRESETS.find(p => p.id === v.id).name; return `${SHELL_COLORS[v.c][0]}${SHAPE_LIST[v.s][1]}`; }
