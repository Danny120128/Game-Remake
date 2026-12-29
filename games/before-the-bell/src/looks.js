// 长相：3D 小人和界面头像共用同一组参数，两边看到的是同一个人；文案里的他 / 她也从这里来。
import { ROLE, BASE, BRAND } from './design.js';
export const SKIN = ['#F4D8C4', '#ECC7AC', '#DBAF92', '#BC8F75'];
export const HAIR = ['#2A2530', '#4B362D', '#77523A', '#20293B', '#96643F', '#5B5563'];
// 发型：0 侧分 1 齐肩 2 丸子头 3 长发 4 蓬松短发 5 棒球帽 6 寸头 7 卷发 8 马尾 9 短波波 10 贝雷帽 11 背头
const ALT = { 0: 6, 1: 9, 3: 8, 4: 7 };
const FIXED = {
  1001: { skin: 1, hair: 3, sex: 'm', style: 4, glasses: true, phones: true, tone: 0 },
  1002: { skin: 0, hair: 4, sex: 'f', style: 10, glasses: false, phones: false, tone: 0 },
  1003: { skin: 1, hair: 0, sex: 'm', style: 11, glasses: false, phones: false, tone: 0, mic: true },
};
export function lookOf(seed) {
  const x = FIXED[seed]; if (x) return { ...x, skin: SKIN[x.skin], hair: HAIR[x.hair] };
  const n = (k, m) => Math.floor(seed / k) % m, base = n(31, 6), alt = n(613, 5) < 2 && ALT[base] != null;
  return { skin: SKIN[n(1, SKIN.length)], hair: HAIR[n(5, HAIR.length)], sex: base >= 1 && base <= 3 ? 'f' : 'm', style: alt ? ALT[base] : base, glasses: n(190, 10) < 3, phones: n(1900, 10) < 2, tone: n(7, 3) };
}
export const ta = p => lookOf(p.look).sex === 'f' ? '她' : '他';
export const mix = (c, t, a) => { const p = i => parseInt(c.slice(i, i + 2), 16), q = i => parseInt(t.slice(i, i + 2), 16); return '#' + [1, 3, 5].map(i => Math.round(p(i) * (1 - a) + q(i) * a).toString(16).padStart(2, '0')).join(''); };
/** 衣服：主色永远是岗位色，只允许深浅三档；创始人是深色外套配金色徽章，里面仍是岗位色 */
export function outfitOf(role, tone, founder) {
  const c = ROLE[role].main, main = tone === 1 ? mix(c, '#FFFFFF', 0.2) : tone === 2 ? mix(c, BASE.ink, 0.16) : c;
  return founder ? { main: BASE.ink2, inner: c, trim: BRAND.main, pants: '#2B303D' } : { main, inner: '#F2F1ED', trim: mix(c, BASE.ink, 0.3), pants: ['#454C5C', '#6B6458', '#3B4256'][tone] };
}
