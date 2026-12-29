// 游戏设定数据。所有金额单位是「元」，所有周期费用统一按「每月（30 天）」标价。
import { ROLE } from '../design.js';

export const MONTH = 30;
export const YEAR = 360;

const role = (k, name, does) => ({ name, short: name[0], color: ROLE[k].main, soft: ROLE[k].soft, deep: ROLE[k].deep, does });
export const ROLES = {
  dev: role('dev', '研发', '写代码、搭系统'),
  design: role('design', '设计', '做界面、做外观'),
  algo: role('algo', '算法', '训模型、攒专利'),
  biz: role('biz', '市场', '拉客户、推产品'),
};
export const ROLE_KEYS = Object.keys(ROLES);

/** 没派到项目上的人不会干等，会做一件内部任务。默认按岗位来，也可以单独指定。 */
export const DUTIES = {
  sell: { name: '拉客户', what: '新订单来得更快，产品用户也涨得更快', icon: 'phone' },
  care: { name: '维护产品', what: '产品新鲜度掉得更慢', icon: 'products', product: true },
  lab: { name: '攒专利', what: '专利进度往前走', icon: 'medal' },
  brand: { name: '写案例', what: '口碑慢慢涨', icon: 'star' },
  train: { name: '内部培训', what: '自己的能力涨得更快', icon: 'study' },
};
export const DUTY_KEYS = Object.keys(DUTIES);

export const TRACKS = {
  ai: {
    name: 'AI 应用', needs: { algo: 0.45, dev: 0.35, design: 0.2 },
    arpu: 4.5, market: 34000,
    products: ['随身译员', '会议小记', '错题管家'],
    clients: ['知页出版', '小满记账', '拾光相册', '橙子教育', '蓝鲸客服', '有间书店'],
    jobs: [['客服问答机器人', '照片修复小工具', '发票识别小程序'], ['智能排班系统', '合同审查助手', '商品图生成器'], ['城市热线大模型', '医院影像辅助平台', '全渠道智能中台']],
  },
  drone: {
    name: '无人机', needs: { dev: 0.5, algo: 0.25, design: 0.25 },
    arpu: 11, market: 14000,
    products: ['巡田飞手', '屋顶巡检员', '跟拍小蜂'],
    clients: ['山岚测绘', '稻田合作社', '海岸巡护队', '极目影像', '青松林场', '高塔电力'],
    jobs: [['航拍剪辑模板', '飞行记录小程序', '农田测绘报表'], ['桥梁巡检方案', '编队灯光表演', '山林防火巡飞'], ['城市低空物流网', '海上救援机群', '电网全自动巡检']],
  },
  drive: {
    name: '智能驾驶', needs: { algo: 0.4, dev: 0.45, design: 0.15 },
    arpu: 16, market: 9500,
    products: ['代客泊车', '园区小巴', '夜间护航'],
    clients: ['港湾出租', '北辰矿山', '顺路巴士', '灯塔物流园', '长桥快运', '云岭景区'],
    jobs: [['行车记录分析', '停车位识别', '路况标注工具'], ['园区接驳车方案', '货车防碰撞系统', '自动泊车模块'], ['矿山无人车队', '城市公交自动驾驶', '高速编队货运']],
  },
  energy: {
    name: '电动出行', needs: { dev: 0.45, design: 0.35, algo: 0.2 },
    arpu: 7, market: 21000,
    products: ['充电雷达', '电池体检', '车友车库'],
    clients: ['满格充电', '静夜电池', '晴川光伏', '轻驰电摩', '绿岛租车', '风铃车队'],
    jobs: [['充电桩地图', '电池报告小程序', '电摩车主社区'], ['座舱界面改版', '换电站调度系统', '车队能耗看板'], ['城市充电网络平台', '整车座舱系统', '光储充一体调度']],
  },
};
export const TRACK_KEYS = Object.keys(TRACKS);
export const TRACK_EXP = [0, 100, 450, 1400, 3500, 8000];

export const TIERS = [
  null,
  { name: '小单', size: [52, 84], rate: 242, ref: 22, pace: 3.4, rep: 0, repGain: 3 },
  { name: '中单', size: [150, 240], rate: 236, ref: 33, pace: 9, rep: 16, repGain: 6 },
  { name: '大单', size: [500, 760], rate: 208, ref: 45, pace: 22, rep: 60, repGain: 12 },
  { name: '重点单', size: [1400, 2000], rate: 180, ref: 57, pace: 48, rep: 170, repGain: 22 },
  { name: '战略单', size: [3200, 4400], rate: 178, ref: 67, pace: 88, rep: 360, repGain: 36 },
];

export const OFFICES = [
  { name: '车库', seats: 4, rent: 4000, move: 0, comfort: 0, stage: 0, note: '卷帘门一拉就开工' },
  { name: '共享办公', seats: 8, rent: 22000, move: 40000, comfort: 5, stage: 1, note: '有窗，有绿植，有邻居' },
  { name: '整层办公', seats: 16, rent: 85000, move: 260000, comfort: 9, stage: 2, note: '终于有自己的前台' },
  { name: '独栋总部', seats: 24, rent: 330000, move: 2600000, comfort: 13, stage: 3, note: '楼顶能挂公司名字' },
];

export const GEAR = {
  pc: {
    name: '工位电脑', icon: 'pc', what: '全员产出',
    levels: [
      { name: '自带笔记本', v: 0, up: 0, keep: 0 }, { name: '双屏主机', v: 0.08, up: 20000, keep: 600 },
      { name: '高配工作站', v: 0.16, up: 110000, keep: 2400 }, { name: '顶配算力台', v: 0.26, up: 420000, keep: 7000 }],
    fmt: v => `+${Math.round(v * 100)}%`,
  },
  server: {
    name: '服务器', icon: 'server', what: '产品最多承载',
    levels: [
      { name: '云端小机', v: 2500, up: 0, keep: 0 }, { name: '半柜机架', v: 12000, up: 30000, keep: 2500 },
      { name: '三柜集群', v: 45000, up: 180000, keep: 12000 }, { name: '自建机房', v: 320000, up: 1200000, keep: 60000 }],
    fmt: v => `${v >= 10000 ? +(v / 10000).toFixed(1) + ' 万' : v}用户`,
  },
  lounge: {
    name: '休息区', icon: 'sofa', what: '精力恢复',
    levels: [
      { name: '一把折叠椅', v: 7, up: 0, keep: 0, mood: 0 }, { name: '沙发和咖啡', v: 11, up: 15000, keep: 800, mood: 3 },
      { name: '茶水吧台', v: 16, up: 80000, keep: 3000, mood: 6 }, { name: '睡眠舱', v: 23, up: 300000, keep: 8000, mood: 9 }],
    fmt: v => `每天 +${v}`,
  },
  meet: {
    name: '协作区', icon: 'board', what: '项目品质',
    levels: [
      { name: '一块白板', v: 0, up: 0, keep: 0, cap: 2 }, { name: '移动大屏', v: 6, up: 20000, keep: 700, cap: 3 },
      { name: '评审会议桌', v: 12, up: 120000, keep: 3000, cap: 4 }, { name: '沉浸式评审间', v: 18, up: 450000, keep: 9000, cap: 5 }],
    fmt: v => `+${v}`,
  },
};
export const GEAR_KEYS = Object.keys(GEAR);

export const PERKS = [
  { name: '只发工资', cost: 0, mood: 0, note: '什么都没有' },
  { name: '基础保障', cost: 800, mood: 6, note: '社保加餐补' },
  { name: '体面福利', cost: 1800, mood: 11, note: '体检、弹性上班、下午茶' },
  { name: '家庭关怀', cost: 3200, mood: 16, note: '补充医疗、家人体检' },
];

export const STAGES = [
  { name: '车库创业', full: '车库创业', short: '车库' }, { name: '天使轮', full: '天使轮', short: '天使' }, { name: 'A 轮', full: ' A 轮', short: 'A 轮' },
  { name: 'B 轮', full: ' B 轮', short: 'B 轮' }, { name: '已上市', full: '上市', short: '敲钟' },
];
/** B 轮到敲钟之间分三关，每过一关选一种奖励，不是一条长长的平路。 */
export const GATES = [
  { name: '规模关', next: '质量关', done: '审计师签字了', text: t => `开张 ${t}以来的账，一页页翻完，没有问题。券商愿意先给一点支持。`,
    opts: [{ t: '要一笔过桥资金', fx: [{ k: 'cash', v: 600000 }] }, { t: '请他们介绍大客户', fx: [{ k: 'rep', v: 40 }, { k: 'order', v: 1.2 }] }] },
  { name: '质量关', next: '盈利关', done: '上市材料递上去了', text: () => '接下来是路演，要选一个重点讲给投资人听。',
    opts: [{ t: '讲产品', fx: [{ k: 'users', v: 0.12 }] }, { t: '讲团队', fx: [{ k: 'moodAll', v: 10 }, { k: 'energyAll', v: 20 }] }, { t: '讲技术', fx: [{ k: 'research', v: 260 }] }] },
  { name: '盈利关', next: '敲钟', done: '', text: () => '', opts: [] },
];
/** 防卡关：目标连续 days 天没有一点进展，投资人就放宽一档，当前阶段的门槛一次降 step，直到又看得到进展；最多降到 max。 */
/** 请专利事务所集中申请：花钱换进度，越往后越贵，隔 30 天一次 */
export const FILING = { gap: 30, boost: 0.6, cost: n => Math.round(26 * Math.pow(1.17, n)) * 1000 };
export const EASE = { days: 45, step: 0.05, max: 0.5 };

/** 订单条款：有些单不只是「做完收钱」 */
export const TERMS = {
  rush: { name: '加急', what: '期限短，报酬 +28%，晚一天扣 4%' },
  care: { name: '长约', what: '交付后每月再付 6% 维护费，付 6 个月' },
  star: { name: '标杆', what: '报酬少一些，准时交付口碑翻倍' },
};

/** 投资人之间真正的差别只有两样：给多少钱、要多少股份。界面只写这些，不写没有效果的性格。 */
export const INVESTORS = [
  [{ who: '街坊互助金', cash: 150000, eq: 0.06 }, { who: '萤火天使', cash: 320000, eq: 0.14 }],
  [{ who: '稳舟资本', cash: 700000, eq: 0.08 }, { who: '快帆基金', cash: 1500000, eq: 0.17 }],
  [{ who: '长桥产业', cash: 2200000, eq: 0.07 }, { who: '远洋资本', cash: 4800000, eq: 0.15 }],
];
/** 五个阶段在游戏里是什么意思，给没听过融资的人看 */
export const ROAD = [
  { is: '刚开张，靠替客户做项目赚第一笔钱。', gain: '' },
  { is: '第一次见投资人：对方给钱，你让出一点股份。不拿钱也能往前走。', gain: '可以做自家产品，搬进有 8 个工位的共享办公。' },
  { is: '生意跑通了，拿更多钱把团队做大。', gain: '16 个工位，第二款产品，还能打开自动接单。' },
  { is: '为上市做准备，依次过规模、质量、盈利三关。', gain: '24 个工位的总部，第三款产品。' },
  { is: '公司上市。你亲手敲钟，按手里剩下的股份算身价。', gain: '' },
];

export const FOUNDERS = [
  { id: 'dev', role: 'dev', name: '工程师', line: '能一个人把东西做出来', skill: 36, look: 1001, perk: '研发起步更快' },
  { id: 'design', role: 'design', name: '设计师', line: '做出来的东西让人想用', skill: 34, look: 1002, perk: '品质额外 +6', quality: 6 },
  { id: 'biz', role: 'biz', name: '销售', line: '总能找到愿意付钱的人', skill: 34, look: 1003, perk: '初始口碑 +8，多带 10 万现金', rep: 8, cash: 100000 },
];

const SUR = '林陈周许沈叶宋江程顾陆苏秦温梁谢夏方何罗唐韩曹余杜蒋魏钟姚谭'.split('');
const GIV = ['知远', '听雨', '嘉禾', '一鸣', '南星', '书言', '子墨', '清和', '予安', '若川', '景行', '星野', '思齐', '明远', '小满', '长风', '念安', '亦舟', '可可', '云起', '佳木', '初晴', '怀瑾', '望舒', '海宁', '立夏', '文昊', '乐天', '青禾', '行之', '向晚', '晓棠', '北辰', '竹西', '同舟', '采薇', '拾一', '之遥', '白露', '慕言'];
export const nameAt = i => SUR[i % SUR.length] + GIV[(i * 7 + Math.floor(i / SUR.length) * 11) % GIV.length];
export const NAME_SPACE = SUR.length * GIV.length;

export const LEVELS = [0, 25, 40, 55, 70, 85];
export const levelOf = s => { let l = 1; for (let i = 1; i < LEVELS.length; i++) if (s >= LEVELS[i]) l = i + 1; return l; };
export const marketPay = s => Math.round((5000 + s * 180 + s * s * 3.2) / 100) * 100;

/** 每个阶段要达成的条件。数值由 test/bots.mjs 的自动试玩校准。 */
export const NEED = [
  { done: 10, rep: 46, heads: 4 },
  { heads: 7, rev: 510000, prod: 1 },
  { heads: 12, rev: 1550000, users: 16000, mood: 60 },
  [{ heads: 20, rev: 4000000, users: 100000 }, { senior: 20, patent: 23, mood: 68 }, { rev: 13000000, profit: 8500000, share: 50 }],
];
/** 上市评级：身价（百万）× 速度系数 */
export const RANKS = [[360, 'S', '时代公司'], [240, 'A', '行业头部'], [140, 'B', '稳稳当当'], [-1, 'C', '有惊无险']];
