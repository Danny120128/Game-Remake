// 事件内容。每件事都写明：为什么会发生（when）、找谁（who）、说什么（text，2～3 种说法轮着用）、能怎么选。
// e.n 是这件事第几次发生，用来换文案和微调数值；e.who 是当事人，e.ref 是相关的项目或产品。
import * as D from './data.js';
import * as C from './core.js';
import { ta } from '../looks.js';

const scale = S => [1, 2.2, 6, 14, 16][S.stage];
/** 按公司规模和第几次发生算金额 */
const k = (S, base, e) => Math.round(base * scale(S) * [1, 1.15, 0.9][((e && e.n) || 0) % 3] / 500) * 500;
const who = (S, e) => C.person(S, e.who) || S.staff[0];
const nm = (S, e) => who(S, e).name;
const hands = S => S.staff.filter(p => !p.founder && !(p.away > 0));
const proj = (S, e) => S.projects.find(x => x.id === e.ref), prod = (S, e) => S.products.find(x => x.id === e.ref);
const top = S => S.products.slice().sort((a, b) => b.users - a.users)[0];
/** 按现在的办公室挑一句：0 车库，1 共享办公，2 整层办公，3 独栋总部。没写到的级别用前一个 */
const at = (S, ...list) => list[Math.min(S.office, list.length - 1)];
/** 毛遂自荐的人要的月薪：市场价八折 */
export const rookiePay = skill => Math.round(D.marketPay(Math.max(12, Math.min(96, skill))) * 0.8 / 100) * 100;
const flag = (S, f) => S.flags && S.flags[f];
const since = (S, f) => flag(S, f) ? S.day - flag(S, f).day : -1;
const midway = S => S.projects.find(p => p.kind === 'order' && C.progress(p.needs) > 0.2 && C.progress(p.needs) < 0.75);
const target = S => S.staff.filter(p => !p.founder && !C.inDeal(S, p) && p.skill >= 44 && C.fair(p) < 0.98).sort((a, b) => b.skill - a.skill)[0];
const duo = S => { for (const P of S.projects) { const a = P.team.map(i => C.person(S, i)).filter(p => p && !p.founder && !p.rest && !(p.away > 0)); if (a.length >= 2) return a; } return null; };

export const EVENTS = {
  /* ---------- 要费神的事 ---------- */
  quit: { kind: 'bad', title: '想离职', manual: true, cd: 180,
    text: [
      (S, e) => `${nm(S, e)}心情低了很久，把辞职信放在了你桌上。`,
      (S, e) => `下班后${nm(S, e)}没有走，说想跟你聊聊「以后的打算」。`,
      (S, e) => `${nm(S, e)}这几天在收拾抽屉。你问起来，${ta(who(S, e))}承认在看别的机会。`],
    options: (S, e) => { const p = who(S, e), to = Math.round(Math.max(D.marketPay(p.skill), p.pay) * 1.12 / 100) * 100; return [
      { t: '加薪挽留', fx: [{ k: 'pay', who: p.id, to }, { k: 'mood', who: p.id, v: 26 }] },
      { t: '放几天假谈一谈', fx: [{ k: 'away', who: p.id, v: 7 }, { k: 'mood', who: p.id, v: 16 }] },
      { t: `祝${ta(p)}前程似锦`, label: '好聚好散', fx: [{ k: 'leave', who: p.id }, { k: 'moodAll', v: -4 }] }]; } },

  family: { kind: 'bad', title: '家里有事', cd: 240,
    when: S => S.day > 90 && hands(S).length >= 2, who: S => C.pick(S, hands(S)).id,
    text: [
      (S, e) => `${nm(S, e)}的家人住院了，想请几天假。`,
      (S, e) => `${nm(S, e)}接完电话眼睛红红的：老家的奶奶摔了一跤，没人照顾。`,
      (S, e) => `${nm(S, e)}的孩子发烧三天了，两边都放不下。`],
    options: (S, e) => [
      { t: '批 5 天假，别惦记工作', fx: [{ k: 'away', who: e.who, v: 5 }, { k: 'mood', who: e.who, v: 16 }, { k: 'flag', f: 'favor', who: e.who }] },
      { t: '在家办公', fx: [{ k: 'energy', who: e.who, v: -20 }, { k: 'mood', who: e.who, v: 6 }] },
      { t: '项目要紧，先别走', fx: [{ k: 'mood', who: e.who, v: -24 }, { k: 'moodAll', v: -4 }] }] },

  poach: { kind: 'bad', title: '猎头来挖人', cd: 200,
    when: S => !!target(S), who: S => target(S).id,
    text: [
      (S, e) => `${nm(S, e)}的薪水是市场价的 ${Math.round(C.fair(who(S, e)) * 100)}%，有公司开出了更高的价。`,
      (S, e) => `${nm(S, e)}坦白说，这周接了两个猎头的电话。${ta(who(S, e))}现在的薪水只有市场价的 ${Math.round(C.fair(who(S, e)) * 100)}%。`,
      (S, e) => `${at(S, '隔壁街', '楼上', '对面楼')}的公司约${nm(S, e)}喝了咖啡，开价比你高一截。`],
    options: (S, e) => { const p = who(S, e), to = Math.round(D.marketPay(p.skill) * 1.06 / 100) * 100; return [
      { t: '跟上市场价', fx: [{ k: 'pay', who: p.id, to }, { k: 'mood', who: p.id, v: 10 }] },
      p.mood >= 66 ? { t: '聊聊公司的未来', label: `心情不错，${ta(p)}愿意留下`, fx: [{ k: 'mood', who: p.id, v: -6 }] } : { t: '聊聊公司的未来', label: '心情不到 66，留不住', off: true, fx: [] },
      { t: `让${p.name}去吧`, label: '好聚好散', fx: [{ k: 'leave', who: p.id }] }]; } },

  change: { kind: 'bad', title: '客户改需求', cd: 180,
    when: S => !!midway(S), ref: S => midway(S).id,
    text: [
      (S, e) => { const p = proj(S, e); return p ? `${p.client}看了「${p.title}」的初版，想多加一个功能。` : ''; },
      (S, e) => { const p = proj(S, e); return p ? `${p.client}换了对接人，新来的对「${p.title}」有不一样的想法。` : ''; },
      (S, e) => { const p = proj(S, e); return p ? `${p.client}的老板在演示会上说：「${p.title}」挺好，能不能再大气一点？` : ''; }],
    options: (S, e) => [
      { t: '免费加，多要几天', fx: [{ k: 'work', ref: e.ref, v: 0.14 }, { k: 'due', ref: e.ref, v: 5 }, { k: 'rep', v: 4 + S.stage * 3 }] },
      { t: '可以加，要加钱', fx: [{ k: 'work', ref: e.ref, v: 0.14 }, { k: 'fee', ref: e.ref, v: 0.14 }] },
      { t: '按合同来', fx: [{ k: 'rep', v: -2 - S.stage * 2 }] }] },

  overload: { kind: 'bad', title: '服务器告急', cd: 180,
    when: S => S.products.length && C.users(S) > C.serverCap(S) * 0.85,
    text: [
      S => `${Math.round(C.users(S))} 个用户挤在一起，服务器负载 ${Math.round(C.users(S) / C.serverCap(S) * 100)}%，开始卡顿。`,
      S => `用户群里在刷「转圈圈」。后台显示负载已经到了 ${Math.round(C.users(S) / C.serverCap(S) * 100)}%。`],
    options: (S, e) => [
      { t: '临时租算力', fx: [{ k: 'cash', v: -k(S, 6000, e) }] },
      { t: '先限流', fx: [{ k: 'users', v: -0.12 }] }] },

  burnout: { kind: 'bad', title: '连着冲刺太久了', cd: 180,
    when: S => S.projects.some(p => p.sprintDays > 12),
    text: [S => `${at(S, '泡面的时候', '茶水间里')}有人小声说：这个月没见过天黑前的地铁。`, S => `凌晨一点，${at(S, '车库', '办公室', '办公室', '整栋楼')}的灯还全亮着。有人趴在键盘上睡着了。`, () => '外卖员已经认识你们每个人了，这不是好事。'],
    options: S => [
      { t: '全员休息两天', fx: [{ k: 'party', v: 2 }, { k: 'energyAll', v: 22 }, { k: 'moodAll', v: 5 }] },
      { t: '发冲刺奖金', fx: [{ k: 'cash', v: -1200 * S.staff.length }, { k: 'moodAll', v: 8 }] },
      { t: '再坚持一下', fx: [{ k: 'moodAll', v: -9 }] }] },

  rival: { kind: 'bad', title: '对手降价了', cd: 220,
    when: S => S.products.some(p => p.users > 2500), ref: S => top(S).id,
    text: [
      (S, e) => { const p = prod(S, e); return p ? `同类产品突然半价，「${p.name}」的用户在观望。` : ''; },
      (S, e) => { const p = prod(S, e); return p ? `一家大公司推出了免费版，功能和「${p.name}」有七成像。` : ''; }],
    options: (S, e) => [
      { t: '跟着降价', fx: [{ k: 'cut', ref: e.ref, v: 0.88 }] },
      { t: '花钱做口碑活动', fx: [{ k: 'cash', v: -k(S, 9000, e) }, { k: 'rep', v: 5 }] },
      { t: '不理会', fx: [{ k: 'users', ref: e.ref, v: -0.16 }] }] },

  slowpay: { kind: 'bad', title: '客户想晚点付款', cd: 220,
    when: S => S.stage >= 1 && S.cash > C.monthly(S).fixed * 2.5 && S.lastDone && S.day - S.lastDone.day < 12,
    text: [
      S => `${S.lastDone.client}说这个月手头紧，后续一笔维护费想晚点给。`,
      S => `${S.lastDone.client}的财务换了系统，一笔维护费卡在审批里，问你能不能通融。`],
    options: (S, e) => { const a = k(S, 16000, e); return [
      { t: '等 30 天，收全款', fx: [{ k: 'debt', v: a, days: 30 }] },
      { t: '打七折，现在付', fx: [{ k: 'cash', v: Math.round(a * 0.7) }] },
      { t: '免了，交个朋友', fx: [{ k: 'rep', v: 7 + S.stage * 5 }] }]; } },

  review: { kind: 'bad', title: '差评上了热搜', cd: 240,
    when: S => S.products.some(p => p.users > 1500 && (p.fresh < 0.7 || p.q < 58)), ref: S => S.products.filter(p => p.users > 1500 && (p.fresh < 0.7 || p.q < 58))[0].id,
    text: [
      (S, e) => { const p = prod(S, e); return p ? `一条吐槽「${p.name}」的帖子转了几千次，说很久没更新了。` : ''; },
      (S, e) => { const p = prod(S, e); return p ? `有博主做了「${p.name}」的缺点合集，评论区很热闹。` : ''; }],
    options: (S, e) => [
      { t: '公开道歉，列出改进计划', fx: [{ k: 'users', ref: e.ref, v: -0.04 }, { k: 'rep', v: 4 + S.stage * 3 }, { k: 'energyAll', v: -8 }] },
      { t: '送一个月会员', fx: [{ k: 'cash', v: -k(S, 7000, e) }, { k: 'users', ref: e.ref, v: 0.04 }] },
      { t: '等热度过去', fx: [{ k: 'users', ref: e.ref, v: -0.1 }] }] },

  nightcall: { kind: 'bad', title: '半夜的报警电话', cd: 260,
    when: S => S.products.some(p => p.users > 800) && hands(S).some(p => p.role === 'dev' || p.role === 'algo'), who: S => C.pick(S, hands(S).filter(p => p.role === 'dev' || p.role === 'algo')).id, ref: S => top(S).id,
    text: [
      (S, e) => `凌晨三点，「${(prod(S, e) || top(S)).name}」登不进去了。${nm(S, e)}第一个看到告警。`,
      (S, e) => `一次例行更新出了岔子，「${(prod(S, e) || top(S)).name}」的数据对不上。${nm(S, e)}说能救回来，但要通宵。`],
    options: (S, e) => [
      { t: `请${nm(S, e)}连夜修`, fx: [{ k: 'energy', who: e.who, v: -45 }, { k: 'skill', who: e.who, v: 2 }] },
      { t: '找外援，按小时付钱', fx: [{ k: 'cash', v: -k(S, 5000, e) }] },
      { t: '贴公告，天亮再修', fx: [{ k: 'users', ref: e.ref, v: -0.08 }] }] },

  quarrel: { kind: 'bad', title: '两个人吵起来了', cd: 240,
    when: S => S.staff.length >= 4 && !!duo(S), data: S => { const a = duo(S); return { a: a[0].id, b: a[1].id }; },
    text: [
      (S, e) => `${(C.person(S, e.data.a) || {}).name}和${(C.person(S, e.data.b) || {}).name}为一个方案争了一下午，谁也不肯退。`,
      (S, e) => `${at(S, '车库就这么大，所有人都听见', '隔壁公司的人探头来看：', '会议室的门没关好，全公司都听见')}${(C.person(S, e.data.a) || {}).name}和${(C.person(S, e.data.b) || {}).name}在争。`],
    options: (S, e) => [
      { t: `按${(C.person(S, e.data.a) || {}).name}的来`, fx: [{ k: 'mood', who: e.data.a, v: 10 }, { k: 'mood', who: e.data.b, v: -12 }] },
      { t: `按${(C.person(S, e.data.b) || {}).name}的来`, fx: [{ k: 'mood', who: e.data.b, v: 10 }, { k: 'mood', who: e.data.a, v: -12 }] },
      { t: '两版都做出来比一比', fx: [{ k: 'energy', who: e.data.a, v: -18 }, { k: 'energy', who: e.data.b, v: -18 }, { k: 'research', v: 40 + S.stage * 20 }] }] },

  noise: { kind: 'bad', title: (S, e) => (e.n || 1) % 2 === 0 ? '空调坏了' : at(S, '隔壁在装修', '楼上在装修', '楼上在装修', '隔壁地块在施工'), cd: 300,
    when: S => S.office >= 1 && S.staff.length >= 4,
    text: [S => `${at(S, '电钻', '电钻', '电钻', '打桩机')}从早上九点响到下午六点，还要响一个星期。`, S => `维修师傅说配件要等三天。${at(S, '车库', '办公室', '办公室', '整栋楼')}像个蒸笼。`],
    options: (S, e) => [
      { t: '去外面租两天会议室', fx: [{ k: 'cash', v: -k(S, 3000, e) }, { k: 'moodAll', v: 3 }] },
      { t: '大家回家办公', fx: [{ k: 'energyAll', v: 6 }, { k: 'party', v: 1 }] },
      { t: '忍一忍', fx: [{ k: 'moodAll', v: -6 }] }] },

  typhoon: { kind: 'bad', title: '台风要来了', cd: 330,
    when: S => S.day % 360 > 150 && S.day % 360 < 280 && S.staff.length >= 3,
    text: [() => '天文台刚挂出八号风球，地铁一小时后减班。', S => `${at(S, '风把街口的招牌吹歪了', '风已经把楼下的招牌吹歪了', '风已经把楼下的招牌吹歪了', '风吹得楼顶的公司招牌嗡嗡响')}，大家都在看手机上的台风路径。`],
    options: S => [
      { t: '现在就让大家回家', fx: [{ k: 'party', v: 1 }, { k: 'moodAll', v: 6 }] },
      { t: '叫车送每个人', fx: [{ k: 'cash', v: -300 * S.staff.length }, { k: 'moodAll', v: 4 }] },
      { t: '做完手上的再走', fx: [{ k: 'moodAll', v: -8 }] }] },

  rules: { kind: 'bad', title: '新规出台了', cd: 300,
    when: S => S.stage >= 1 && (S.products.some(p => p.track === 'drone' || p.track === 'drive') || S.projects.some(p => p.track === 'drone' || p.track === 'drive')),
    data: S => ({ track: [...S.products, ...S.projects].find(p => p.track === 'drone' || p.track === 'drive').track }),
    text: [
      (S, e) => e.data.track === 'drone' ? '低空飞行要登记航线了。没有备案的团队，下个月起不能试飞。' : '自动驾驶测试要重新申请牌照，材料清单有 40 页。',
      (S, e) => e.data.track === 'drone' ? '监管部门来问你们的无人机有没有投保。' : '主管部门发来问卷，要说明每一次人工接管的原因。'],
    options: (S, e) => [
      { t: '请顾问办妥', fx: [{ k: 'cash', v: -k(S, 6000, e) }, { k: 'exp', track: e.data.track, v: 80 + S.stage * 60 }] },
      { t: '自己啃材料', fx: [{ k: 'energy', who: S.staff[0].id, v: -40 }, { k: 'exp', track: e.data.track, v: 40 + S.stage * 40 }] },
      { t: '先避开这条赛道', fx: [{ k: 'heat', track: e.data.track, v: -0.2 }] }] },

  /* ---------- 好事和机会 ---------- */
  referral: { kind: 'good', title: '老客户介绍了新客户', cd: 180,
    when: S => S.lastDone && S.lastDone.q >= 58 && S.lastDone.onTime && S.day - S.lastDone.day < 30,
    text: [
      S => `${S.lastDone.client}对「${S.lastDone.title}」很满意，介绍来一位朋友。`,
      S => `饭局上${S.lastDone.client}夸了你们半小时，邻座的人要了你的名片。`,
      S => `有人打电话来：「${S.lastDone.client}说，找你们准没错。」`],
    options: S => [
      { t: '接这张溢价单', label: '订单栏多一张 +25% 的单', fx: [{ k: 'order', v: 1.25 }] },
      { t: `请${S.lastDone.client}在行业里多说两句`, fx: [{ k: 'rep', v: 6 + S.stage * 6 }] }] },

  steady: { kind: 'good', title: '老客户想长期合作', cd: 260,
    when: S => S.stage >= 1 && S.lastDone && S.lastDone.onTime && S.day - S.lastDone.day < 25,
    text: [
      S => `${S.lastDone.client}用「${S.lastDone.title}」用得顺手，想签一份维护合同。`,
      S => `${S.lastDone.client}问：能不能每月付一笔钱，有问题随时找你们？`],
    options: (S, e) => [
      { t: '签半年维护合同', fx: [{ k: 'contract', v: k(S, 5000, e), left: 6 }, { k: 'energyAll', v: -5 }] },
      { t: '一次收清', fx: [{ k: 'cash', v: k(S, 18000, e) }] }] },

  expo: { kind: 'good', title: '行业大会招展', cd: 240,
    when: S => S.stage >= 1 && S.cash > C.monthly(S).fixed * 2,
    text: [() => '主办方还剩最后几个展位，去的都是潜在客户。', () => '一年一度的科技展又来了。去年有家同行就是在那里签下大客户的。', () => '主办方打来电话：有人退展，主展位可以便宜给你。'],
    options: (S, e) => [
      { t: '拿下主展位', fx: [{ k: 'cash', v: -k(S, 14000, e) }, { k: 'rep', v: 12 + S.stage * 9 }, { k: 'order', v: 1.1 }] },
      { t: '派人去听听', fx: [{ k: 'cash', v: -k(S, 1500, e) }, { k: 'exp', v: 60 + S.stage * 60 }] },
      { t: '这次不去', fx: [] }] },

  grant: { kind: 'good', title: '科技补贴开放申请', cd: 260, rescue: true,
    when: S => S.stage <= 2 && C.runway(S) < 4,
    text: [() => '政府的科技券开放申请了，符合条件的小公司都能报。', () => '创新基金的截止日就在这周五，你们刚好符合条件。'],
    options: (S, e) => [
      { t: '花时间写材料', fx: [{ k: 'cash', v: k(S, 26000, e) }, { k: 'energy', who: S.staff[0].id, v: -45 }] },
      { t: '算了，专心做项目', fx: [{ k: 'moodAll', v: 2 }] }] },

  prepay: { kind: 'good', title: '客户愿意预付', cd: 220, rescue: true,
    when: S => C.runway(S) < 2.5 && S.projects.some(p => p.kind === 'order'), ref: S => S.projects.find(p => p.kind === 'order').id,
    text: [
      (S, e) => { const p = proj(S, e); return p ? `${p.client}知道你们周转紧，愿意提前付一部分「${p.title}」的款。` : ''; },
      (S, e) => { const p = proj(S, e); return p ? `${p.client}年底要清预算，问能不能先把「${p.title}」的钱付掉一部分。` : ''; }],
    options: (S, e) => { const p = proj(S, e), a = Math.round((p ? p.pay : 0) * 0.35 / 100) * 100; return [
      { t: '收下预付款', fx: [{ k: 'advance', ref: e.ref, v: a }] },
      { t: '谢谢，我们撑得住', fx: [{ k: 'rep', v: 5 }] }]; } },

  rookie: { kind: 'good', title: '有人毛遂自荐', cd: 240,
    when: S => C.seatsFree(S) > 0 && S.stage <= 2,
    data: S => ({ role: C.pick(S, D.ROLE_KEYS), skill: Math.round([22, 30, 40][S.stage] + C.rnd(S) * 6), look: Math.floor(C.rnd(S) * 1e6) }),
    text: [
      (S, e) => `一个年轻人带着作品上门，想做${D.ROLES[e.data.role].name}，说薪水低点没关系。`,
      (S, e) => `收件箱里有一封手写信的照片：「我想来做${D.ROLES[e.data.role].name}，先学东西，薪水好说。」`,
      (S, e) => `${at(S, '卷帘门外有人等了一下午', '门口有人等了一下午', '前台说有人等了一下午')}。${ta(e.data)}自学了两年，想从${D.ROLES[e.data.role].name}做起。`],
    options: (S, e) => [
      { t: `给${ta(e.data)}一个工位`, label: '月薪是市场价八折，不收签约费，下次调薪再谈', fx: [{ k: 'join', role: e.data.role, skill: e.data.skill, look: e.data.look }] },
      { t: '留个联系方式', fx: [{ k: 'rep', v: 1 }] }] },

  press: { kind: 'good', title: '记者想来采访', cd: 240,
    when: S => S.lastDone && S.lastDone.q >= 66 && S.staff.length >= 3,
    text: [
      S => `「${S.lastDone.title}」被一家科技媒体注意到了，想写写你们。`,
      () => '一档创业播客想请你去录一期，问你准备讲什么。',
      () => '杂志要做「小公司特辑」，留了两页给你们。'],
    options: S => [
      { t: '讲技术', fx: [{ k: 'rep', v: 10 + S.stage * 8 }] },
      { t: '讲团队', fx: [{ k: 'moodAll', v: 9 }] },
      ...(S.products.length ? [{ t: '讲产品', fx: [{ k: 'users', v: 0.15 }] }] : [])] },

  open: { kind: 'good', title: '要不要开源', cd: 360,
    when: S => S.patents >= 2 && S.staff.some(p => p.role === 'algo'),
    text: [() => '算法组整理出一套工具，外面的人可能也用得上。', () => '有大学实验室来问，你们那套标注工具能不能公开。'],
    options: S => [
      { t: '开源出去', fx: [{ k: 'rep', v: 16 + S.stage * 10 }, { k: 'users', v: 0.08 }, { k: 'flag', f: 'open' }] },
      { t: '留着申请专利', fx: [{ k: 'research', v: 180 }] }] },

  contrib: { kind: 'good', title: '开源有了回音', cd: 360,
    when: S => since(S, 'open') > 60,
    text: [() => '你们开源的工具有了 200 多个贡献者，还有人用它发了论文。', () => '一位陌生的工程师给你们的开源工具修了一个藏了很久的错。'],
    options: S => [
      { t: '把改进合进产品', fx: [{ k: 'research', v: 200 }, { k: 'users', v: 0.05 }, { k: 'unflag', f: 'open' }] },
      { t: '请最活跃的贡献者来参观', fx: [{ k: 'rep', v: 14 + S.stage * 8 }, { k: 'moodAll', v: 4 }, { k: 'unflag', f: 'open' }] }] },

  favor: { kind: 'good', title: '那次请假之后', cd: 300,
    when: S => since(S, 'favor') > 45 && !!C.person(S, flag(S, 'favor').who), who: S => flag(S, 'favor').who,
    text: [
      (S, e) => `${nm(S, e)}一直记得你批的那几天假，说想为公司多做点什么。`,
      (S, e) => `${nm(S, e)}的家人康复了，寄来一箱橙子。${ta(who(S, e))}说最近状态很好。`],
    options: (S, e) => [
      { t: `让${nm(S, e)}带带新人`, fx: [{ k: 'skillAll', v: 1 }, { k: 'mood', who: e.who, v: 6 }, { k: 'unflag', f: 'favor' }] },
      { t: `请${nm(S, e)}牵头一个难题`, fx: [{ k: 'skill', who: e.who, v: 4 }, { k: 'research', v: 60 }, { k: 'unflag', f: 'favor' }] }] },

  mentor: { kind: 'good', title: '前辈来喝茶', cd: 180, stall: true,
    when: S => S.stage < 4 && (S.ease > 0 || S.day - S.best.day > 30),
    text: [
      () => '一位上市公司的老板路过，看你眉头紧锁，坐下来聊了一个下午。',
      () => '你的第一位客户退休了，来看看你们，顺便问：最近卡在哪里？',
      () => '投资人约你吃饭，没谈钱，只问最近两个月为什么没动静。'],
    options: (S, e) => [
      { t: '请教怎么接到更好的单', label: '订单栏多一张 +30% 的单', fx: [{ k: 'order', v: 1.3 }, { k: 'rep', v: 5 + S.stage * 5 }] },
      { t: '请教怎么带人', fx: [{ k: 'skillAll', v: 1.5 }, { k: 'moodAll', v: 6 }] },
      S.products.length ? { t: '请教怎么做产品', fx: [{ k: 'users', v: 0.18 }, { k: 'fresh', v: 0.15 }] } : { t: '借一笔周转金', fx: [{ k: 'cash', v: k(S, 18000, e) }] }] },

  visit: { kind: 'good', title: '学生想来参观', cd: 300,
    when: S => S.office >= 1,
    text: [() => '附近中学的编程社写信来，想看看真正的科技公司长什么样。', () => '一班中六学生要选大学专业，老师问能不能带他们来坐坐。'],
    options: S => [
      { t: '开放半天，亲自讲', fx: [{ k: 'rep', v: 7 + S.stage * 5 }, { k: 'energy', who: S.staff[0].id, v: -15 }] },
      { t: '让大家带着做小项目', fx: [{ k: 'moodAll', v: 7 }, { k: 'energyAll', v: -8 }] },
      { t: '最近太忙，下次吧', fx: [] }] },

  bulk: { kind: 'good', title: '有公司要批量买', cd: 260,
    when: S => S.products.some(p => p.users > 600), ref: S => top(S).id,
    text: [
      (S, e) => `一家连锁企业想给全体员工配「${(prod(S, e) || top(S)).name}」，但要改几个地方。`,
      (S, e) => `采购经理问：「${(prod(S, e) || top(S)).name}」买一年有没有折扣？`],
    options: (S, e) => [
      { t: '改，拿下这批用户', fx: [{ k: 'users', ref: e.ref, v: 0.2 }, { k: 'energyAll', v: -10 }] },
      { t: '签年付合同，不改', fx: [{ k: 'contract', v: k(S, 4200, e), left: 8 }] },
      { t: '介绍他们做定制项目', label: '订单栏多一张 +15% 的单', fx: [{ k: 'order', v: 1.15 }] }] },

  hack: { kind: 'good', title: '内部黑客松', cd: 280,
    when: S => S.staff.length >= 5 && C.avgMood(S) > 55,
    text: [() => '有人提议停两天手上的活，每组做一个没人敢做的点子。', () => '白板角落写着一行字：「我们能不能有一次自己选题的周末？」'],
    options: (S, e) => [
      { t: '停工两天，认真办', fx: [{ k: 'party', v: 2 }, { k: 'research', v: 90 + S.stage * 60 }, { k: 'moodAll', v: 8 }] },
      { t: '办半天，出奖金', fx: [{ k: 'cash', v: -k(S, 3000, e) }, { k: 'research', v: 50 + S.stage * 30 }, { k: 'moodAll', v: 4 }] },
      { t: '等忙完这阵', fx: [{ k: 'moodAll', v: -2 }] }] },

  birthday: { kind: 'good', title: '有人过生日', cd: 200,
    when: S => hands(S).length >= 2, who: S => C.pick(S, hands(S)).id,
    text: [
      (S, e) => `今天是${nm(S, e)}的生日，${ta(who(S, e))}没说，是日历提醒的。`,
      (S, e) => `${nm(S, e)}入职以来第一次在公司过生日，几个同事偷偷来问你要不要办一下。`],
    options: (S, e) => [
      { t: '买蛋糕，大家一起吃', fx: [{ k: 'cash', v: -120 * S.staff.length }, { k: 'mood', who: e.who, v: 14 }, { k: 'moodAll', v: 3 }] },
      { t: `放${ta(who(S, e))}半天假`, fx: [{ k: 'energy', who: e.who, v: 25 }, { k: 'mood', who: e.who, v: 9 }] }] },

  trend: { kind: 'good', title: '风口来了', cd: 240,
    when: S => S.day > 100, data: S => ({ track: C.pick(S, D.TRACK_KEYS) }),
    text: [
      (S, e) => `一夜之间，所有人都在谈${D.TRACKS[e.data.track].name}。`,
      (S, e) => `一家${D.TRACKS[e.data.track].name}公司刚拿了巨额融资，整条赛道都热了起来。`],
    options: (S, e) => [
      { t: `马上补课${D.TRACKS[e.data.track].name}`, fx: [{ k: 'exp', track: e.data.track, v: 90 + S.stage * 90 }, { k: 'heat', track: e.data.track, v: 0.3 }] },
      { t: '写一篇冷静的分析', fx: [{ k: 'rep', v: 6 + S.stage * 5 }, { k: 'heat', track: e.data.track, v: 0.15 }] }] },

  cat: { kind: 'good', title: '门口有只猫', cd: 9999,
    when: S => S.day > 60 && !flag(S, 'cat'),
    text: [() => '一只橘猫跟着外卖员溜了进来，直接躺在了最贵的那把椅子上。'],
    options: () => [
      { t: '留下来，当办公室主任', label: '以后会在办公室里走动', fx: [{ k: 'flag', f: 'cat' }, { k: 'moodAll', v: 8 }, { k: 'cash', v: -800 }] },
      { t: '帮它找个家', fx: [{ k: 'rep', v: 4 }, { k: 'moodAll', v: 2 }] }] },
};
