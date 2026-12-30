// 抽查工期预测准不准：跑 6 局，比较预计天数和实际天数
import { act, decide } from './pilot.mjs'; import * as C from '../src/sim/core.js';
let n=0,late=0,errs=[],why={}; for (const seed of [1,2,3,4,5,6]) { const S=C.newGame({seed,founder:'dev',company:'x',me:'y'}),pr={},st={},chg=new Set(); let prev=new Map();
 while(S.day<800&&!S.over&&S.stage<4){ if(S.event){ if(S.event.id==='change'){const r=decide(S);} else decide(S);} C.tick(S,0.1); const now=new Map(S.projects.map(p=>[p.id,p])); for(const [id,p] of prev) if(!now.has(id)&&p.kind==='order'&&pr[id]){ n++; const took=S.day-pr[id].start, e=took/pr[id].f; errs.push(e); if(S.day>p.due+.2){late++; const k=(p.days/pr[id].f).toFixed(1); why[k]=(why[k]||0)+1; } } prev=now; if(Math.floor(S.day*10)%20===0) act(S,'steady',.55,pr,st);} }
errs.sort((a,b)=>a-b); const q=x=>errs[Math.floor(errs.length*x)].toFixed(2); console.log('交付',n,'迟交',late,'实际/预测 10%',q(.1),'50%',q(.5),'90%',q(.9),'99%',q(.99),'迟交项目的 期限/预测',why);
