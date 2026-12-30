// 办公室面板：只管工位、搬家、设备
import { useEffect, useRef } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { ui, act, jump } from './store.js';
import { Icon, Btn, Sec, Run, yen, yens, gap } from './bits.jsx';

export function Office({ S, page }) {
  const nx = D.OFFICES[S.office + 1], now = D.OFFICES[S.office], lim = C.gearLimit(S), ref = useRef(null), want = page && page.gear, n = S.staff.length;
  useEffect(() => { if (want && ref.current) ref.current.querySelector(`#gear-${want}`)?.scrollIntoView({ block: 'center', behavior: ui.calm ? 'auto' : 'smooth' }); }, [want]);
  const yen = yens(now.rent, ...(nx ? [nx.rent, nx.move, ...gap(S, nx.move)] : []));
  return <div ref={ref}>
    <Sec title={now.name} right={`${n} / ${now.seats} 个工位`}><p class="cap">{now.note}。租金每月 {yen(now.rent)}。</p>
      {nx && <article class={`card move ${want === 'move' ? 'hot' : ''}`} id="gear-move"><div class="row"><div class="plan"><i style={{ width: 24 + S.office * 6, height: 18 + S.office * 4 }} /><Icon n="right" s={18} w={2.6} /><i class="big" style={{ width: 36 + S.office * 8, height: 28 + S.office * 5 }} /></div><div class="grow"><h4>{nx.name}</h4><p>{nx.seats} 个工位，全员心情 +{nx.comfort - now.comfort}</p></div></div><p>租金每月 {yen(now.rent)} → {yen(nx.rent)}</p><div class="row pays"><Run S={S} once={nx.move} per={nx.rent - now.rent} y={yen} />{S.stage < nx.stage ? <Btn id="do-move" onClick={() => jump('办公室', 'company')}>进入{D.STAGES[nx.stage].full}后能搬</Btn> : <Btn kind="main" id="do-move" disabled={S.cash < nx.move} onClick={() => act(C.moveOffice, 'win')}>搬家，{yen(nx.move)}</Btn>}</div></article>}</Sec>
    <Sec title="设备" right="装好后在场景里看得到">{D.GEAR_KEYS.map(k => { const g = D.GEAR[k], l = S.gear[k], L = g.levels[l], N = g.levels[l + 1], soon = C.gearLock(S, k), lock = N && (soon || l + 1 > lim), yen = N && yens(N.up, ...(lock ? [] : gap(S, N.up))); return <article class={`card gear ${want === k ? 'hot' : ''}`} id={`gear-${k}`} key={k}><div class="row"><span class="gi"><Icon n={g.icon} s={24} /></span><div class="grow"><h4>{g.name} <span class="pips">{[1, 2, 3].map(i => <i key={i} class={i <= l ? 'on' : ''} />)}</span></h4><p>{L.name}{N ? ` → ${N.name}` : '，已是最高级'}</p></div>{N && <Btn id={`up-${k}`} disabled={lock || S.cash < N.up} onClick={() => act(() => C.upgradeGear(S, k), 'win')}>{soon ? '暂时用不上' : lock ? '搬家后可升' : yen(N.up)}</Btn>}</div>{soon && <p class="cap" id="server-soon">做产品以后才用得上，到{D.STAGES[1].full}就能做产品。</p>}
      <p class="eff"><span>{g.what} <b>{g.fmt(L.v)}</b>{N && <> → <b class="good">{g.fmt(N.v)}</b></>}</span>{k === 'meet' && <span>同时做的项目 <b>{L.cap}</b>{N && <> → <b class="good">{N.cap}</b></>}</span>}{k === 'lounge' && <span>心情 <b>+{L.mood}</b>{N && <> → <b class="good">+{N.mood}</b></>}</span>}</p>
      {N && !lock && <Run S={S} once={N.up} per={N.keep - L.keep} y={yen} />}</article>; })}</Sec>
  </div>;
}
