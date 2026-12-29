// 从不同局面断掉收入，看破产路径、警告、回本机会
import { act, decide, until } from './pilot.mjs'; import * as C from '../src/sim/core.js';
const S=until(S=>S.stage===1&&S.staff.length>=5,{seed:5}); S.event=null; S.cash=30000; S.orders=[]; S.projects=[]; S.products=[]; let warn=[],last='';
while(!S.over&&S.day<900){ if(S.event) decide(S); S.orders=[]; C.tick(S,.1); const n=C.nextStep(S); if(n&&n.text.replace(/\d+/g,'')!==last){ last=n.text.replace(/\d+/g,''); warn.push(Math.floor(S.day)+': '+n.text);} for(const x of S.news.splice(0)) if(x.type==='bad') warn.push('  消息 '+Math.floor(S.day)+' '+x.text); }
console.log(warn.join('\n')); console.log(S.over);
// showcase 与 outlook
const D=C.showcase(); for(let i=0;i<4000;i++){ C.tick(D,.1); D.event=null; D.over=null; D.cash=9e6; } console.log('样板间 400 天', D.projects.length,'个项目',D.staff.length,'人',D.stage, D.orders.length);
const o=C.outlook(until(S=>S.day>150)); console.log('预测', o.drops.length, Math.round(o.low), o.pts.every(p=>p.every(Number.isFinite)));
