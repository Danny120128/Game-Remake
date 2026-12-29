// 游戏设定数据。所有金额单位是「元」，所有周期费用统一按「每月（30 天）」标价。
export const MONTH = 30;
export const YEAR = 360;

export const ROLES = {
  dev: { name: '研发', short: '研', color: '#2F6BFF', soft: '#DDE8FF', does: '写代码、搭系统' },
  design: { name: '设计', short: '设', color: '#F0427F', soft: '#FFE0EB', does: '做界面、做外观' },
  algo: { name: '算法', short: '算', color: '#7A45E6', soft: '#EADFFF', does: '训模型、攒专利' },
  biz: { name: '市场', short: '市', color: '#F08A00', soft: '#FFEBCC', does: '没项目时自动拉客户、推产品' },
};
export const ROLE_KEYS = Object.keys(ROLES);

export const TRACKS = {
  ai: {
    name: 'AI 应用', color: '#7A45E6', needs: { algo: 0.45, dev: 0.35, design: 0.2 },
    arpu: 4.5, market: 34000,
    products: ['随身译员', '会议小记', '错题管家'],
    clients: ['知页出版', '小满记账', '拾光相册', '橙子教育', '蓝鲸客服', '有间书店'],
    jobs: [['客服问答机器人', '照片修复小工具', '发票识别小程序'], ['智能排班系统', '合同审查助手', '商品图生成器'], ['城市热线大模型', '医院影像辅助平台', '全渠道智能中台']],
  },
  drone: {
    name: '无人机', color: '#0A9DB0', needs: { dev: 0.5, algo: 0.25, design: 0.25 },
    arpu: 11, market: 14000,
    products: ['巡田飞手', '屋顶巡检员', '跟拍小蜂'],
    clients: ['山岚测绘', '稻田合作社', '海岸巡护队', '极目影像', '青松林场', '高塔电力'],
    jobs: [['航拍剪辑模板', '飞行记录小程序', '农田测绘报表'], ['桥梁巡检方案', '编队灯光表演', '山林防火巡飞'], ['城市低空物流网', '海上救援机群', '电网全自动巡检']],
  },
  drive: {
    name: '智能驾驶', color: '#E5402F', needs: { algo: 0.4, dev: 0.45, design: 0.15 },
    arpu: 16, market: 9500,
    products: ['代客泊车', '园区小巴', '夜间护航'],
    clients: ['港湾出租', '北辰矿山', '顺路巴士', '灯塔物流园', '长桥快运', '云岭景区'],
    jobs: [['行车记录分析', '停车位识别', '路况标注工具'], ['园区接驳车方案', '货车防碰撞系统', '自动泊车模块'], ['矿山无人车队', '城市公交自动驾驶', '高速编队货运']],
  },
  energy: {
    name: '电动出行', color: '#16A05A', needs: { dev: 0.45, design: 0.35, algo: 0.2 },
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
  { name: '小单', size: [38, 62], rate: 262, ref: 22, pace: 3.4, rep: 0, repGain: 3 },
  { name: '中单', size: [110, 180], rate: 246, ref: 33, pace: 9, rep: 12, repGain: 6 },
  { name: '大单', size: [320, 500], rate: 238, ref: 45, pace: 22, rep: 45, repGain: 12 },
  { name: '重点单', size: [850, 1250], rate: 236, ref: 57, pace: 48, rep: 120, repGain: 24 },
  { name: '战略单', size: [2000, 2800], rate: 238, ref: 67, pace: 88, rep: 260, repGain: 45 },
];

export const OFFICES = [
  { name: '车库', seats: 4, rent: 4000, move: 0, comfort: 0, stage: 0, note: '卷帘门一拉就开工' },
  { name: '共享办公', seats: 8, rent: 22000, move: 40000, comfort: 5, stage: 1, note: '有窗，有绿植，有邻居' },
  { name: '整层办公', seats: 16, rent: 75000, move: 220000, comfort: 9, stage: 2, note: '终于有自己的前台' },
  { name: '独栋总部', seats: 24, rent: 170000, move: 900000, comfort: 13, stage: 3, note: '楼顶能挂公司名字' },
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
      { name: '三柜集群', v: 45000, up: 180000, keep: 12000 }, { name: '自建机房', v: 160000, up: 700000, keep: 38000 }],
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

export const INVESTORS = [
  [{ who: '街坊互助金', cash: 150000, eq: 0.06, note: '钱不多，管得也少' }, { who: '萤火天使', cash: 320000, eq: 0.14, note: '一次给足，能多招两个人' }],
  [{ who: '稳舟资本', cash: 700000, eq: 0.08, note: '看重现金流，不催进度' }, { who: '快帆基金', cash: 1500000, eq: 0.17, note: '希望你跑快一点' }],
  [{ who: '长桥产业', cash: 2200000, eq: 0.07, note: '带来产业客户' }, { who: '远洋资本', cash: 4800000, eq: 0.15, note: '为上市铺路' }],
];

export const FOUNDERS = [
  { id: 'dev', role: 'dev', name: '工程师', line: '能一个人把东西做出来', skill: 36, look: 127, perk: '研发起步更快' },
  { id: 'design', role: 'design', name: '设计师', line: '做出来的东西让人想用', skill: 34, look: 57, perk: '品质额外 +6', quality: 6 },
  { id: 'biz', role: 'biz', name: '销售', line: '总能找到愿意付钱的人', skill: 34, look: 100, perk: '初始口碑 +8，多带 10 万现金', rep: 8, cash: 100000 },
];

const SUR = '林陈周许沈叶宋江程顾陆苏秦温梁谢夏方何罗唐韩曹余杜蒋魏钟姚谭'.split('');
const GIV = ['知远', '听雨', '嘉禾', '一鸣', '南星', '书言', '子墨', '清和', '予安', '若川', '景行', '星野', '思齐', '明远', '小满', '长风', '念安', '亦舟', '可可', '云起', '佳木', '初晴', '怀瑾', '望舒', '海宁', '立夏', '文昊', '乐天', '青禾', '行之', '向晚', '晓棠', '北辰', '竹西', '同舟', '采薇', '拾一', '之遥', '白露', '慕言'];
export const nameAt = i => SUR[i % SUR.length] + GIV[(i * 7 + Math.floor(i / SUR.length) * 11) % GIV.length];
export const NAME_SPACE = SUR.length * GIV.length;

export const LEVELS = [0, 25, 40, 55, 70, 85];
export const levelOf = s => { let l = 1; for (let i = 1; i < LEVELS.length; i++) if (s >= LEVELS[i]) l = i + 1; return l; };
export const marketPay = s => Math.round((5000 + s * 180 + s * s * 2.6) / 100) * 100;
