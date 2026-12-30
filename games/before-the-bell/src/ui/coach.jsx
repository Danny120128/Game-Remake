// 第一单的三步：点「项目」→ 挑一张 → 看清谁做、多久、收多少再签。签完直接看到它在做。
// 说明写在面板里，跟着真实状态走：撤掉人就改口说「还没派人」，不会留下过期的圈和话。
import { useLayoutEffect, useState } from 'preact/hooks';
import { set, disk, SEEN, carryOn } from './store.js';
import { Btn } from './bits.jsx';
import { play } from '../../../../shared/sound.js';

export const endCoach = () => { disk.set('seen', SEEN); set({ coach: 0 }); };
const Skip = () => <button type="button" class="link" id="coach-skip" onClick={() => { play('tap'); endCoach(); }}>跳过引导</button>;
const Step = ({ n, children, skip = true }) => <div class="step" id="coach" role="status"><span class="n">第 {n} 步，共 3 步</span><p>{children}</p>{skip && <Skip />}</div>;

export const CoachList = () => <Step n={2}>挑一张开始。绿勾的意思是：现在的人按期做得完。</Step>;
export function CoachStaff({ who, f, fin, late, due, deposit }) {
  const n = who.length;
  return <Step n={2}>{!n ? '还没派人。点上面的头像，让人来做。' : !fin ? '这几个人做不完，换个人试试。' : late ? `要 ${Math.ceil(f.days)} 天，比期限晚 ${Math.ceil(f.days - due)} 天，迟交会扣钱。` : <>{n > 1 ? `${n} 个人` : who[0]}来做，约 {Math.ceil(f.days)} 天，赶得上期限。签约先收 ¥{deposit.toLocaleString('en-US')} 定金，剩下的做完再收。</>}</Step>;
}
export const CoachDoing = () => <><Step n={3} skip={false}>签好了，定金已经到账。回办公室看着它往前走，或者直接快进到完成。</Step><div class="row next2 after"><Btn id="carry-on" icon="play" kind="gold" onClick={carryOn}>回办公室继续</Btn></div></>;

/** 还没打开面板时，在「项目」上画一个圈 */
export function CoachHome() {
  const [r, setR] = useState(null), at = '#tab-orders';
  useLayoutEffect(() => {
    let id = 0; const f = () => { id = requestAnimationFrame(f); const el = document.querySelector(at), b = el && el.getBoundingClientRect(); setR(o => !b || !b.width ? null : o && Math.abs(o.x - b.x) + Math.abs(o.y - b.y) + Math.abs(o.w - b.width) + Math.abs(o.h - b.height) < 1 ? o : { x: b.x, y: b.y, w: b.width, h: b.height }); };
    f(); return () => cancelAnimationFrame(id);
  }, []);
  if (!r) return null;
  const W = innerWidth, side = r.x > W * 0.6, bw = Math.min(280, W - 24), st = side ? { right: W - r.x + 16, top: Math.max(12, r.y - 20), width: bw } : { left: Math.max(12, Math.min(W - bw - 12, r.x + r.w / 2 - bw / 2)), bottom: innerHeight - r.y + 16, width: bw };
  return <div class="coach"><span class="ring" style={{ left: r.x - 4, top: r.y - 4, width: r.w + 8, height: r.h + 8 }} /><div class="say" style={st}><span class="n">第 1 步，共 3 步</span><h4>先接一单</h4><p>替客户做项目，赚到第一笔钱。点「项目」看看谁在找人。</p><Skip /></div></div>;
}
