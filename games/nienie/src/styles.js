// 八款捏捏和工坊的选项。配方（recipe）是一个很小的对象，可以存、可以放进网址；resolve 把它展开成完整参数。
import { noise3, smooth } from './geom.js';

const lin = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); };
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), mul = (a, k) => a.map(x => x * k);

export const SHAPE_LIST = [['egg', '蛋形'], ['bar', '巧克力块'], ['bun', '面包'], ['fried', '荷包蛋'], ['donut', '甜甜圈'], ['ball', '圆团子'], ['stick', '长条'], ['paw', '猫爪']];
export const SHELL_COLORS = [['奶白', '#FFF6EC'], ['鸭蛋青', '#CFE5DD'], ['樱花粉', '#F7B8C8'], ['薄荷绿', '#BFE6CF'], ['天空蓝', '#BCD7F2'], ['柠檬黄', '#F8E38E'], ['焦糖', '#D99A4E'], ['巧克力', '#4A2C20'], ['薰衣草', '#CDBDEB'], ['蜜桃橘', '#F8B98A']];
export const FILLS = [['clay', '软泥'], ['flow', '流心'], ['burst', '爆浆'], ['sand', '出沙']];
export const FILL_COLORS = [['蛋黄', '#F29A1F'], ['草莓', '#D92E4E'], ['抹茶', '#8DB255'], ['芋泥', '#B59AD6'], ['奶黄', '#F6D46B'], ['蓝莓', '#5B6FD0'], ['可可', '#6B3F2A'], ['椰奶', '#FBF5EC']];
export const TOPPINGS = [['', '不加'], ['sprinkle', '彩针'], ['sesame', '芝麻'], ['pearl', '糖珠'], ['star', '星星'], ['gold', '金箔']];
export const MSG_MAX = 20;

/** 八款。ready：做好了才显示 */
export const PRESETS = [
  { id: 'egg', name: '咸鸭蛋', ready: true, shape: 'egg', layers: 1, top: '', count: 70,
    shell: { base: '#D3E8E0', spot: '#B9D3C9', cut: ['#F4F8F2'], inner: '#E8F0EA', rough: 0.32, coat: 0.55, crack: '#7E9890', kind: 'egg' },
    core: { base: '#FAF4E8', fill: '#EE9420', type: 'sand', oil: '#F6A92E', depth: 0.2, plastic: 0.86, freq: 3.6, damp: 0.24, flow: 5, give: 0.5, stretch: 1 } },
  { id: 'choc', name: '开心果巧克力', ready: true, shape: 'bar', layers: 3, top: '', count: 46,
    shell: { base: '#4B2C1F', cut: ['#3B2218', '#6E432B', '#8A5A3A'], inner: '#5A3626', rough: 0.22, coat: 0.8, crack: '#B98B67', kind: 'choc' },
    core: { base: '#A9C266', strand: '#DDB56C', type: 'clay', plastic: 0.9, freq: 3.2, damp: 0.3, flow: 3.5, give: 0.38, stretch: 0.8 } },
  { id: 'donut', name: '甜甜圈', ready: true, shape: 'donut', layers: 1, top: 'sprinkle', count: 64,
    shell: { base: '#F6A6BF', under: '#E2AE78', cut: ['#FBD3DF'], inner: '#F3C9D5', rough: 0.28, coat: 0.7, crack: '#C46B86', kind: 'glaze' },
    core: { base: '#F4D3A0', type: 'clay', plastic: 0.8, freq: 3, damp: 0.22, flow: 5, give: 0.75, stretch: 1.7 } },
  { id: 'bun', name: '菠萝包', ready: true, shape: 'bun', layers: 2, top: '', count: 42,
    shell: { base: '#EDB85B', top: '#D99536', groove: '#F7DC97', cut: ['#E5A548', '#F7DC9C'], inner: '#F3D28C', rough: 0.55, coat: 0.15, crack: '#9C6420', kind: 'crust' },
    core: { base: '#FCE8C4', fluffy: 1, type: 'clay', plastic: 0.78, freq: 3.4, damp: 0.26, flow: 5.5, give: 0.5, stretch: 1.1 } },
  { id: 'fried', name: '荷包蛋', ready: true, shape: 'fried', layers: 1, top: '', count: 58,
    shell: { base: '#FFFDF6', yolk: '#F8B12C', under: '#F1DDB0', cut: ['#FFFFFF'], inner: '#FFF6E6', rough: 0.2, coat: 0.9, crack: '#C9A15A', kind: 'thin' },
    core: { base: '#FFFCF4', fill: '#FFB21A', type: 'burst', only: true, depth: 0.05, plastic: 0.85, freq: 3.8, damp: 0.25, flow: 5, give: 0.3, stretch: 1 } },
  { id: 'daifuku', name: '草莓大福', ready: true, shape: 'ball', layers: 1, top: '', count: 66,
    shell: { base: '#FCF8F6', under: '#F8DDE4', cut: ['#FFFFFF'], inner: '#FAEFF1', rough: 0.85, coat: 0, crack: '#D6A9B3', kind: 'powder' },
    core: { base: '#FEF2F3', fill: '#D92E4E', type: 'flow', depth: 0.17, plastic: 0.8, freq: 3, damp: 0.2, flow: 4.5, give: 0.55, stretch: 1.5 } },
  { id: 'butter', name: '黄油条', ready: true, shape: 'stick', layers: 2, top: '', count: 54,
    shell: { base: '#F8E18F', cut: ['#F3D46E', '#FBEBB4'], inner: '#F7E3A0', rough: 0.18, coat: 0.85, crack: '#B79A3F', kind: 'wax' },
    core: { base: '#FFF0AA', type: 'clay', plastic: 0.97, freq: 2.2, damp: 0.5, flow: 1.3, give: 0.55, stretch: 1.3 } },
  { id: 'paw', name: '猫爪', ready: true, shape: 'paw', layers: 1, top: '', count: 64,
    shell: { base: '#FFF7EE', pad: '#F9B6C3', cut: ['#FFFFFF'], inner: '#FBEFE6', rough: 0.3, coat: 0.6, crack: '#C9A49A', kind: 'milk' },
    core: { base: '#F7A3B6', type: 'clay', plastic: 0.5, freq: 5.2, damp: 0.16, flow: 6, give: 0.45, stretch: 1.1 } },
];
export const presetOf = id => PRESETS.find(p => p.id === id);

/** 工坊做的配方 → 和预设一样的结构 */
function custom(r) {
  const shape = SHAPE_LIST[r.s][0], sc = SHELL_COLORS[r.c][1], fill = FILLS[r.f][0], fc = FILL_COLORS[r.fc][1], dark = lum(sc) < 0.25, lay = r.t;
  const cut = [mix(lin(sc), [1, 1, 1], dark ? 0.15 : 0.4), mix(lin(sc), [1, 1, 1], dark ? 0.35 : 0.6), mix(lin(sc), [0, 0, 0], 0.15)].slice(0, lay);
  return {
    id: 'mine', name: '我做的' + SHAPE_LIST[r.s][1], shape, layers: lay, top: TOPPINGS[r.p][0], count: [70, 56, 46][lay - 1],
    shell: { base: sc, cut, inner: hex(mix(lin(sc), [1, 1, 1], 0.3)), rough: dark ? 0.24 : 0.32, coat: 0.6, crack: hex(dark ? mix(lin(sc), [1, 1, 1], 0.45) : mix(lin(sc), [0, 0, 0], 0.5)), kind: lay >= 3 ? 'choc' : dark ? 'choc' : 'sugar' },
    core: fill === 'clay' ? { base: fc, type: 'clay', plastic: 0.85, freq: 3.4, damp: 0.24, flow: 5, give: 0.5, stretch: 1.3 }
      : { base: '#FBF5EC', fill: fc, type: fill, depth: fill === 'burst' ? 0.1 : 0.17, plastic: 0.84, freq: 3.4, damp: 0.24, flow: 5, give: 0.5, stretch: 1.2 },
  };
}
const lum = h => { const [r, g, b] = lin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const hex = c => '#' + c.map(x => Math.round(Math.min(1, Math.max(0, x)) ** (1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');

/** 配方 → 造型、壳、芯、声音的全部参数 */
export function resolve(r) {
  const P = r.id ? presetOf(r.id) : custom(r), S = P.shell, C = P.core, L = P.layers;
  const base = lin(S.base), spot = S.spot && lin(S.spot), under = S.under && lin(S.under), yolk = S.yolk && lin(S.yolk), top = S.top && lin(S.top), gr = S.groove && lin(S.groove), pad = S.pad && lin(S.pad);
  const color = (p, n, tag, g) => {
    let c = base; const k = 1 + (noise3(p[0] * 9, p[1] * 9, p[2] * 9) - 0.5) * 0.08;
    if (spot) c = mix(c, spot, smooth(0.62, 0.75, noise3(p[0] * 24 + 3, p[1] * 24, p[2] * 24)) * 0.7);
    if (top) c = mix(c, top, smooth(0.5, 0.95, n[1]) * 0.6 * noise3(p[0] * 3, p[1] * 3, p[2] * 3) + 0.2 * smooth(0.6, 1, n[1]));
    if (under) c = mix(c, under, smooth(-0.05, -0.45, n[1] + (noise3(p[0] * 6, 0, p[2] * 6) - 0.5) * 0.5));
    if (yolk) c = mix(c, yolk, smooth(0.25, 0.5, tag));
    if (pad) c = mix(c, pad, smooth(0.3, 0.7, tag));
    if (gr) c = mix(c, gr, g); else if (g) c = mul(c, 1 - g * 0.3);
    return mul(c, k);
  };
  const thick = [0.024, 0.04, 0.058][L - 1];
  return {
    id: P.id, name: P.name, shape: P.shape,
    shell: { count: P.count, thick, layers: S.cut.map(x => typeof x === 'string' ? lin(x) : x), color, inner: lin(S.inner), topping: P.top, rough: S.rough, coat: S.coat, crack: lin(S.crack), kind: S.kind, rate: [3.4, 1.8, 1.15][L - 1] * (S.kind === 'thin' ? 1.3 : 1), spread: S.kind === 'crust' ? 0.55 : S.kind === 'choc' ? 0.32 : 0.45, jitter: 0.25, layers_n: L },
    core: { ...C, base: lin(C.base), fill: C.fill && lin(C.fill), oil: C.oil && lin(C.oil), strand: C.strand && lin(C.strand) },
    sound: sound(S.kind, L),
  };
}
/** 壳的声音：薄糖壳清脆，厚巧克力壳低沉 */
function sound(kind, L) {
  const base = { egg: [1250, 3600, 0.9], choc: [520, 1500, 0.35], glaze: [1050, 3200, 0.8], crust: [800, 2600, 0.6], thin: [1500, 4400, 1], powder: [900, 2400, 0.55], wax: [700, 2000, 0.45], milk: [1150, 3400, 0.85], sugar: [1200, 3600, 0.85] }[kind] || [1100, 3200, 0.8];
  const k = [1, 0.8, 0.64][L - 1]; return { knock: base[0] * k, crack: base[1] * (0.85 + 0.15 * k), bright: base[2] * (0.7 + 0.3 * k), thick: L, kind };
}
