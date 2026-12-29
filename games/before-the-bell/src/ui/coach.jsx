// 第一局的三步引导：接单 → 看预测 → 看公司目标。不挡操作，只在该点的地方画一个圈、说一句话。
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { G, ui, set, disk, close, go } from './store.js';
import { Btn } from './bits.jsx';
import { play } from '../../../../shared/sound.js';

export const endCoach = () => { disk.set('seen', 2); set({ coach: 0 }); };
function now(S) {
  const st = ui.staff, orders = ui.tab === 'orders' && !(ui.page && ui.page.doing);
  if (ui.coach === 3) return ui.tab === 'company' ? { n: 3, at: '#goals', t: '凑齐这三条，就能见天使投资人', p: '口碑靠准时交付涨，单越大、品质越高涨得越多。每一条点进去都能看到怎么推进。', ok: '开工', done: () => { close(); endCoach(); } } : { n: 3, at: '#tab-company', t: '最后，看看公司的目标', p: '签下来了，定金已经到账。点「公司」。' };
  if (st) return ui.coach === 2 ? { n: 2, at: '#confirm-team', t: '可以签了', p: '签约先收三成定金，剩下的交付那天给。' } : { n: 2, at: '#forecast', t: '这里是预测', p: '绿条是做完的日子，旗子是期限。绿条没碰到旗子，就来得及。加人减人，它会立刻跟着变。', ok: '看懂了', done: () => set({ coach: 2 }) };
  return orders ? { n: 1, at: '.order .cover', t: '挑一张打勾的单', p: '绿勾是说，现有的人按期做得完。点开它。' } : { n: 1, at: '#tab-orders', t: '先接一单', p: '公司靠接单赚第一笔钱。点「项目」。' };
}
export function Coach({ S }) {
  const s = now(S), box = useRef(null), [r, setR] = useState(null);
  useLayoutEffect(() => {
    let id = 0; const el0 = document.querySelector(s.at); if (el0) el0.scrollIntoView({ block: 'nearest' });
    const f = () => { id = requestAnimationFrame(f); const el = document.querySelector(s.at), b = el && el.getBoundingClientRect(); setR(o => !b ? null : o && Math.abs(o.x - b.x) + Math.abs(o.y - b.y) + Math.abs(o.w - b.width) + Math.abs(o.h - b.height) < 1 ? o : { x: b.x, y: b.y, w: b.width, h: b.height }); };
    f(); return () => cancelAnimationFrame(id);
  }, [s.at]);
  if (!r) return null;
  const W = innerWidth, H = innerHeight, bw = Math.min(300, W - 24), bh = box.current ? box.current.offsetHeight : 150, gap = 16, side = r.x + r.w + gap + bw < W && r.h < 90 && W > 900 ? 'r' : r.x - gap - bw > 0 && W > 619 ? 'l' : r.y + r.h + gap + bh < H - 8 ? 'b' : 't';
  const x = side === 'r' ? r.x + r.w + gap : side === 'l' ? r.x - gap - bw : Math.max(12, Math.min(W - bw - 12, r.x + r.w / 2 - bw / 2)), y = side === 'b' ? r.y + r.h + gap : side === 't' ? Math.max(12, r.y - gap - bh) : Math.max(12, Math.min(H - bh - 12, r.y + r.h / 2 - bh / 2));
  return <div class="coach"><span class="ring" style={{ left: r.x - 5, top: r.y - 5, width: r.w + 10, height: r.h + 10 }} />
    <div class="say" ref={box} style={{ left: x, top: y, width: bw }} role="status"><span class="n">第 {s.n} 步，共 3 步</span><h4>{s.t}</h4><p>{s.p}</p><div class="row"><button type="button" class="link" id="coach-skip" onClick={() => { play('tap'); endCoach(); }}>跳过引导</button>{s.ok && <Btn kind="gold" id="coach-ok" onClick={() => { play('pick'); s.done(); }}>{s.ok}</Btn>}</div></div></div>;
}
