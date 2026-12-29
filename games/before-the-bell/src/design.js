// 设计规范：颜色和材质的唯一来源。界面（CSS 变量）和 3D（顶点色、材质）都只从这里取，别处不写死颜色。
//
// 用色规则
//   1. 大面积只用中性色（BASE）。同一屏里彩色面积不超过两成。
//   2. 品牌金（BRAND）只表示「下一步 / 已选中 / 主角」，不当装饰。
//   3. 语义色（SEM）只表示好、当心、坏，不拿来区分类别。
//   4. 岗位色（ROLE）只跟岗位走：标签、进度条、衣服、白板、屏幕都是同一组。
//   5. 四条赛道不用颜色区分，用图标区分。
//   6. 四级办公室换材质和细节（水泥、橡木、地毯、水磨石），不换主色。

export const BASE = {
  ink: '#1E2330', ink2: '#3A4153', dim: '#5D6577', mute: '#959CAB',
  line: '#E2E4E9', soft: '#F4F5F6', soft2: '#EAECEF', paper: '#FFFFFF',
};
export const BRAND = { main: '#F5BC3C', deep: '#8A5A00', soft: '#FDF1D0' };
export const SEM = {
  good: '#1E8A58', goodSoft: '#DDF2E6', warn: '#B85C12', warnSoft: '#FBE8D6', bad: '#C73A32', badSoft: '#FBE1DE',
};
export const ROLE = {
  dev: { main: '#3D70D6', soft: '#E1EAFA', deep: '#2A55AC' },
  design: { main: '#D9557F', soft: '#FBE4EC', deep: '#AE3259' },
  algo: { main: '#7C5CC8', soft: '#EBE5F8', deep: '#5F41A8' },
  biz: { main: '#0A978C', soft: '#D9F1EE', deep: '#086A62' },
};

/** 3D 里物件的颜色。名字说的是材质，不是用途。 */
export const MATTER = {
  white: '#F2F1ED', cream: '#E8E3D8', stone: '#D6D5D0', concrete: '#B9BABA',
  oak: '#CFA877', oakDark: '#AD8353', walnut: '#7E5A42',
  metal: '#AAB0BA', steel: '#7F8794', graphite: '#3B4150', black: '#262A35',
  fabric: '#8C93A2', fabricDark: '#5E6677', linen: '#D9D2C4', leather: '#B87A4E',
  leaf: '#5B9A6A', leafDark: '#437A55', leafLight: '#7FB37F', soil: '#5A4637', clay: '#C98A67',
  screen: '#2A303D', glass: '#CFE0E8', brass: '#D8A544', lightOn: '#FFF1CF', cardboard: '#C79E6B', brick: '#B9836B',
};
/** 四种表面。整间办公室只用这几种，画面才统一。 */
export const SURFACE = {
  matte: { roughness: 0.88, metalness: 0 },
  satin: { roughness: 0.46, metalness: 0 },
  metal: { roughness: 0.34, metalness: 0.75 },
  cloth: { roughness: 0.96, metalness: 0 },
};
/** 三种气氛：白天、加班夜、敲钟。 */
export const MOOD = {
  day: { sky: '#DDE4E9', ground: '#CFD6D9', hemiSky: '#FFFFFF', hemiGround: '#C9C2B6', hemi: 1.15, sun: '#FFEFD6', sunI: 2.5, env: 0.42, exposure: 1.0 },
  night: { sky: '#232B42', ground: '#2B344D', hemiSky: '#8EA0D6', hemiGround: '#3A3A52', hemi: 0.62, sun: '#8FA6E8', sunI: 0.55, env: 0.16, exposure: 1.08 },
  bell: { sky: '#F1DDB4', ground: '#E3CB9C', hemiSky: '#FFF6E4', hemiGround: '#D9B77A', hemi: 1.05, sun: '#FFE2A8', sunI: 2.9, env: 0.5, exposure: 1.04 },
};

export const cssVars = () => {
  const o = { ...Object.fromEntries(Object.entries(BASE)), brand: BRAND.main, 'brand-deep': BRAND.deep, 'brand-soft': BRAND.soft, good: SEM.good, 'good-soft': SEM.goodSoft, warn: SEM.warn, 'warn-soft': SEM.warnSoft, bad: SEM.bad, 'bad-soft': SEM.badSoft, sky: MOOD.day.sky };
  for (const r in ROLE) { o[r] = ROLE[r].main; o[`${r}-soft`] = ROLE[r].soft; o[`${r}-deep`] = ROLE[r].deep; }
  return ':root{' + Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';') + '}';
};
