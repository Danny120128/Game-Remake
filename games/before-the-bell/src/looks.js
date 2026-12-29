// 长相：3D 小人和界面头像共用同一组参数，两边看到的是同一个人。
export const SKIN = ['#FFDDC4', '#F7C9A6', '#E8B08A', '#C98D66'];
export const HAIR = ['#2B2233', '#4A2F27', '#7A4B2E', '#1F2A44', '#A8623A', '#5C5470'];
export function lookOf(seed) {
  const n = (k, m) => Math.floor(seed / k) % m;
  return { skin: SKIN[n(1, SKIN.length)], hair: HAIR[n(5, HAIR.length)], style: n(31, 6), glasses: n(190, 10) < 3, phones: n(1900, 10) < 2, tone: n(7, 3) };
}
const mix = (c, t, a) => { const p = i => parseInt(c.slice(i, i + 2), 16), q = i => parseInt(t.slice(i, i + 2), 16); return '#' + [1, 3, 5].map(i => Math.round(p(i) * (1 - a) + q(i) * a).toString(16).padStart(2, '0')).join(''); };
export const shirtOf = (roleColor, tone, founder) => founder ? '#FFD93B' : mix(roleColor, tone === 1 ? '#FFFFFF' : '#1B1B2F', tone === 0 ? 0 : tone === 1 ? 0.22 : 0.16);
