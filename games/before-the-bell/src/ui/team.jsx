// 团队面板：同事、招人、福利和团建
import { useEffect, useRef, useState } from 'preact/hooks';
import * as C from '../sim/core.js';
import * as D from '../sim/data.js';
import { G, ui, set, act, go, jump, frozen, reorder, errandAlive, backToErrand, A } from './store.js';
import { Icon, Face, Role, roleOf, Meter, Btn, Sec, Seg, Run, yen, yens, gap, moodColor, energyColor } from './bits.jsx';
import { stateText } from './panels.jsx';
import { BASE, SEM } from '../design.js';
import { play } from '../../../../shared/sound.js';

export function Team({ S, page }) {
  const p = page && page.person && C.person(S, page.person); if (p) return <Person S={S} p={p} want={page.want} />;
  const now = page && page.hire ? 'hire' : page && page.perks ? 'perks' : 'mates', room = C.seatsFree(S);
  return <>
    <Seg now={now} items={[['mates', '同事', S.staff.length], ['hire', '招人', room > 0 ? `空 ${room} 位` : '满座'], ['perks', '福利团建']]} on={k => { play('tap'); set({ page: k === 'mates' ? null : { [k]: true }, trail: [] }); }} />
    {now === 'hire' ? <Hire S={S} page={page} /> : now === 'perks' ? <Perks S={S} at={page.at} /> : <Mates S={S} senior={page && page.senior} />}
  </>;
}
function Seats({ S }) {
  const seats = D.OFFICES[S.office].seats;
  return <div class="card seats"><div class="dots" aria-label={`${S.staff.length} 人，${seats} 个工位`}>{Array.from({ length: seats }, (_, i) => { const p = S.staff[i]; return <i key={i} style={p ? { background: D.ROLES[p.role].color } : null} class={p ? p.founder ? 'me' : '' : 'none'} />; })}</div><div class="legend">{D.ROLE_KEYS.map(r => <span key={r}><i style={{ background: D.ROLES[r].color }} />{D.ROLES[r].name} {S.staff.filter(p => p.role === r).length}</span>)}</div></div>;
}
/** 同事怎么排：默认是「心情差的在前，再按在做什么」；再点一次反过来 */
const STATE = { duty: 0, sell: 1, rest: 2, work: 3, party: 4, away: 5 };
const SORTS = {
  auto: ['默认', (S, a, b) => (a.mood < 38 ? -1 : 0) - (b.mood < 38 ? -1 : 0) || STATE[C.doing(S, a)] - STATE[C.doing(S, b)] || b.skill - a.skill],
  state: ['状态', (S, a, b) => STATE[C.doing(S, a)] - STATE[C.doing(S, b)], '空闲在前', '在忙在前'],
  pay: ['月薪', (S, a, b) => b.pay - a.pay, '高到低', '低到高'],
  mood: ['心情', (S, a, b) => a.mood - b.mood, '低到高', '高到低'],
  skill: ['能力', (S, a, b) => b.skill - a.skill, '高到低', '低到高'],
};
function Mates({ S, senior }) {
  const low = C.underpaid(S), by = ui.sort || 'auto', back = !!ui.sortBack, [, cmp, fwd, rev] = SORTS[by], y = yens(...S.staff.map(p => p.pay));
  const sort = k => { play('tap'); reorder('team'); set({ sort: k, sortBack: k === by && k !== 'auto' ? !back : false }); };
  if (senior) return <Seniors S={S} />;
  const list = frozen('team', S.staff.slice().sort((a, b) => cmp(S, a, b) * (back ? -1 : 1) || b.skill - a.skill || a.id - b.id));
  return <><Seats S={S} />
    {low.length > 0 && <div class="card note" id="review"><Icon n="coin" /><p class="grow"><b>半年调薪。</b>{low.length === 1 ? low[0].name : `${low.length} 个人`}涨了本事，薪水落后市场价。全部补齐每月多付 {yen(C.raiseAllCost(S))}，管到下一次调薪；不补，心情会慢慢掉。<Run S={S} per={C.raiseAllCost(S)} /></p><Btn id="raise-all" onClick={() => act(C.raiseAll, 'coin')}>都补到市场价</Btn></div>}
    {S.staff.length > 2 && <div class="sorts" role="group" aria-label="排序">{Object.entries(SORTS).map(([k, [name]]) => <button type="button" id={`sort-${k}`} aria-pressed={by === k} aria-label={by === k && fwd ? `按${name}排，${back ? rev : fwd}` : `按${name}排`} key={k} onClick={() => sort(k)}>{name}{by === k && fwd && <Icon n="right" s={13} w={2.8} />}</button>)}{fwd && <small>{back ? rev : fwd}</small>}</div>}
    {list.map(p => <button type="button" class={`card person ${p.mood < 38 ? 'warn' : ''}`} id={`person-${p.id}`} key={p.id} onClick={() => go('person', p.id)}><Face p={p} s={48} /><div class="grow"><h4>{p.founder ? `${p.name}（创始人）` : p.name} {roleOf(p)}</h4><p class="st"><span>{stateText(S, p)}</span><em>{p.founder ? '不领薪水' : `月薪 ${y(p.pay)}`}</em></p><div class="duo"><span><Icon n={p.mood < 38 ? 'sad' : 'smile'} s={16} c={moodColor(p.mood)} /><Meter v={p.mood} c={moodColor(p.mood)} h={6} /><em>{Math.round(p.mood)}</em></span><span><Icon n="bolt" s={16} c={energyColor(p.energy)} /><Meter v={p.energy} c={energyColor(p.energy)} h={6} /><em>{Math.round(p.energy)}</em></span></div></div><Icon n="right" s={18} /></button>)}</>;
}
/** 骨干还差几个：按离 L4 多近排，能直接送去进修 */
function Seniors({ S }) {
  const g = C.goals(S).find(x => x.k === 'senior'), near = frozen('senior', S.staff.filter(p => D.levelOf(p.skill) < 4).sort((a, b) => b.skill - a.skill)), n = C.seniors(S);
  return <>
    <article class="card"><h4>骨干 {n}{g ? ` / ${g.need}` : ''}</h4><p>能力到 {D.LEVELS[3]} 就是 L4 骨干。做项目会慢慢涨，进修 14 天涨得快，但这段时间不在岗。下面按离 L4 多近排。</p></article>
    {!near.length && <p class="empty">所有人都是骨干了。</p>}
    {near.map(p => { const gap = Math.max(1, Math.ceil(D.LEVELS[3] - p.skill)), c = C.trainCost(p), g = C.trainGain(p); return <article class="card" id={`near-${p.id}`} key={p.id}><div class="row"><Face p={p} s={44} /><div class="grow"><h4>{p.name} {roleOf(p)}</h4><p>还差 {gap} 点，{stateText(S, p)}</p></div><Btn id={`study-${p.id}`} disabled={p.away > 0 || S.cash < c} onClick={() => act(() => C.train(S, p.id), 'sign')}>{p.away > 0 ? '不在公司' : `进修 +${g}，${yen(c)}`}</Btn></div><Meter v={p.skill} max={D.LEVELS[3]} c={D.ROLES[p.role].color} h={8} /></article>; })}
  </>;
}

/* ---------- 招人：空位 → 免费筛选 → 花钱定向找 → 人选 ---------- */
function Errand({ S }) {
  const e = ui.errand; if (!e) return null; const ok = errandAlive(), fresh = S.staff.filter(p => !e.knew.includes(p.id)).length;
  return <div class={`card errand ${ok ? '' : 'gone'}`} id="errand"><Icon n={ok ? 'orders' : 'close'} s={18} /><p class="grow">{ok ? <>为「{e.title}」找{D.ROLES[e.role].name}{fresh ? `，已经招到 ${fresh} 个人` : ''}</> : <>「{e.title}」已经不在了，被撤单或签走</>}</p><Btn kind={ok && fresh ? 'gold' : ''} id="errand-back" onClick={backToErrand}>{ok ? '回到这件事' : '看别的单'}</Btn><button type="button" class="x sm" aria-label="不找了" onClick={() => { play('drop'); set({ errand: null }); }}><Icon n="close" s={16} /></button></div>;
}
function Hire({ S, page }) {
  const free = C.seatsFree(S), nx = D.OFFICES[S.office + 1], perk = D.PERKS[S.perk].cost, cost = C.huntCost(S), role = page.role || null, all = C.openCands(S), [ask, setAsk] = useState(null), need = ui.errand && errandAlive() ? ui.errand.role : null;
  const pick = r => { play('tap'); set({ page: { ...page, role: r } }); }, list = S.candidates.filter(c => !role || c.role === role), left = Math.max(1, Math.ceil(30 - (S.day - S.lastHire))), can = nx && S.stage >= nx.stage, ch = yens(cost, ...gap(S, cost));
  const hunt = r => { setAsk(null); if (act(() => C.hunt(S, r), 'coin')) set({ page: { ...page, role: r } }); };
  return <>
    <Errand S={S} />
    {free <= 0 ? <div class="card note" id="full"><Icon n="office" /><p class="grow">{D.OFFICES[S.office].seats} 个工位坐满了。{nx ? can ? `搬去${nx.name}有 ${nx.seats} 个工位。` : `到${D.STAGES[nx.stage].full}阶段能搬去${nx.name}，有 ${nx.seats} 个。` : '这已经是最大的办公室。'}</p>{nx && <Btn id="full-go" onClick={() => can ? jump('招人', 'gear', 'move') : jump('招人', 'company')}>{can ? '看搬家' : `看${D.STAGES[nx.stage].name}条件`}</Btn>}</div>
      : <p class="lead2">还有 <b>{free}</b> 个空位</p>}
    <div class="chips" role="group" aria-label="按岗位筛选"><button type="button" aria-pressed={!role} id="only-all" onClick={() => pick(null)}>全部 {all.length}</button>{D.ROLE_KEYS.map(r => <button type="button" key={r} id={`only-${r}`} aria-pressed={role === r} onClick={() => pick(role === r ? null : r)}><i style={{ background: D.ROLES[r].color }} />{D.ROLES[r].name} {all.filter(c => c.role === r).length}</button>)}</div>
    <p class="cap">筛选不花钱。{left} 天后免费换一批人选。</p>
    {ask ? <div class="card hunt" id="hunt-box"><h4>定向猎聘</h4><p>付 {ch(cost)}，马上来 3 位{ask === true ? '你指定岗位的人' : D.ROLES[ask].name}，水平比平时略高。{all.length ? `现在这 ${all.length} 位人选会被换掉。` : ''}</p>
        <div class="chips">{D.ROLE_KEYS.map(r => <button type="button" key={r} id={`hunt-${r}`} aria-pressed={ask === r} onClick={() => { play('tap'); setAsk(r); }}><i style={{ background: D.ROLES[r].color }} />{D.ROLES[r].name}</button>)}</div><Run S={S} once={cost} y={ch} />
        <div class="row"><Btn id="hunt-no" onClick={() => setAsk(null)}>算了</Btn><Btn kind="main grow" id="hunt-yes" disabled={ask === true || S.cash < cost || free <= 0} onClick={() => hunt(ask)}>{ask === true ? '先选岗位' : `付 ${ch(cost)}，找${D.ROLES[ask].name}`}</Btn></div></div>
      : <Btn kind="wide" icon="phone" id="hunt-open" disabled={free <= 0 || S.cash < cost} onClick={() => { play('tap'); setAsk(role || need || true); }}>{free <= 0 ? '定向猎聘：没有空位，先不收费' : S.cash < cost ? `定向猎聘：现金不够 ${yen(cost)}` : `定向猎聘，${yen(cost)} 来 3 位`}</Btn>}
    <div class="cands">{list.map(c => <Cand key={c.id} S={S} c={c} free={free} perk={perk} need={need} />)}</div>
    {!list.some(c => !c.hired) && <p class="empty" id="none">{role ? `这批里没有${list.length ? '别的' : ''}${D.ROLES[role].name}了` : '这批人选都聊完了'}。{left} 天后免费换一批{free > 0 ? `，等不及可以花 ${yen(cost)} 定向找` : ''}。</p>}
  </>;
}
function Cand({ S, c, free, perk, need }) {
  const f = C.fair(c), a = S.staff.filter(p => p.role === c.role), avg = a.length ? C.sum(a.map(p => p.skill)) / a.length : null, R = D.ROLES[c.role], yen = yens(c.pay, ...(c.hired ? [] : gap(S, c.pay)));
  return <article class={`card cand ${c.hired ? 'off' : ''}`} id={`cand-${c.id}`}>
    <div class="who"><Face p={c} s={52} /><div class="grow"><div class="tags"><h4>{c.name}</h4><Role r={c.role} l={D.levelOf(c.skill)} />{!c.hired && c.role === need && <span class="tag hot">那张单要的</span>}</div><p class="does">{R.does}</p></div>{c.hired && <span class="stamp signed"><Icon n="check" s={16} w={2.8} />已入职</span>}</div>
    {!c.hired && <><div class="cmp"><span>能力</span><Meter v={c.skill} c={R.color} h={12} mark={avg} /><b>{Math.round(c.skill)}</b></div>
      <div class="price"><span><small>月薪</small><b>{yen(c.pay)}</b></span><span><small>签约费，只付一次</small><b>{yen(c.pay)}</b></span></div>
      <Run S={S} once={c.pay} per={c.pay + perk} y={yen} />
      <div class="row"><details class="help grow"><summary><span class="q">?</span>比一比</summary><p>{avg == null ? `团队里还没有${R.name}。` : `竖线是团队里${R.name}的平均，${Math.round(avg)}。`}月薪{f < 0.97 ? `比市场价低 ${Math.round((1 - f) * 100)}%` : f > 1.03 ? `比市场价高 ${Math.round((f - 1) * 100)}%` : '就是市场价'}。下次谈薪水在 {when(C.nextReview(S))}。</p></details><Btn kind="main" id={`hire-${c.id}`} disabled={free <= 0 || S.cash < c.pay} onClick={() => act(() => C.hire(S, c.id), 'sign')}>{free <= 0 ? '没有空位' : S.cash < c.pay ? '现金不够' : '请来上班'}</Btn></div></>}
  </article>;
}
const when = d => `第 ${Math.floor(d / 360) + 1} 年 ${Math.floor(d % 360 / 30) + 1} 月`;

/* ---------- 福利和团建 ---------- */
function Perks({ S, at }) {
  const n = S.staff.length, ref = useRef(null); useEffect(() => { if (at && ref.current) ref.current.querySelector(`#sec-${at}`)?.scrollIntoView({ block: 'start' }); }, [at]);
  return <div ref={ref}>
    <p class="lead2">团队平均心情 <b style={{ color: moodColor(C.avgMood(S)) }}>{Math.round(C.avgMood(S))}</b><small>心情越好，干活越快、品质越高</small></p>
    <Sec id="sec-perk" title="福利" right={`现在每月 ${yen(D.PERKS[S.perk].cost * n)}`}><div class="perks" id="gear-perk" role="radiogroup" aria-label="福利">{D.PERKS.map((p, i) => <button type="button" role="radio" id={`perk-${i}`} aria-checked={S.perk === i} key={i} onClick={() => act(() => C.setPerk(S, i))}><b>{p.name}</b><small>{p.note}</small><span><small>心情 +{p.mood}</small><small>{p.cost ? `每人每月 ${p.cost} 元` : '不花钱'}</small></span>{i !== S.perk && <Run S={S} per={(p.cost - D.PERKS[S.perk].cost) * n} plain />}</button>)}</div></Sec>
    <Sec id="sec-party" title="团建" right={C.partyReady(S) > 0 ? `${C.partyReady(S)} 天后可以再办` : '两次至少隔 60 天'}><article class="card"><p>全员停工两天，心情 +9，精力 +12。</p><div class="row pays"><Run S={S} once={C.partyCost(S)} y={yens(C.partyCost(S), ...gap(S, C.partyCost(S)))} /><Btn icon="gift" id="gear-party" disabled={C.partyReady(S) > 0 || S.cash < C.partyCost(S) || n < 2} onClick={() => act(C.party, 'win')}>{n < 2 ? '招到同事后可以办' : `办一次，${yens(C.partyCost(S), ...gap(S, C.partyCost(S)))(C.partyCost(S))}`}</Btn></div></article></Sec>
  </div>;
}

/* ---------- 一个人 ---------- */
/** 刚弹出来的确认框，滚到完整看得见的地方 */
export const inView = e => { if (e) requestAnimationFrame(() => e.scrollIntoView({ block: 'center' })); };
/** 心情的每一项，能改的就给一条路 */
const FIX = S => ({ [D.OFFICES[S.office].name]: ['office'], [D.GEAR.lounge.levels[S.gear.lounge].name]: ['gear', 'lounge'], [D.PERKS[S.perk].name]: ['perks', 'perk'] });
function Person({ S, p, want }) {
  const fix = want || (p.mood < 50 ? A.bestFix(S, p) : null), busy = C.projectOf(S, p.id), duty = C.dutyOf(S, p), link = FIX(S);
  const parts = C.moodParts(S, p), goal = Math.round(C.moodGoal(S, p)), mk = D.marketPay(p.skill), up = C.raiseTo(p), [ask, setAsk] = useState(false), lv = D.levelOf(p.skill), nextLv = D.LEVELS[lv] || 100, tc = C.trainCost(p), low = C.fair(p) < 0.97 && !C.inDeal(S, p);
  const yen = yens(mk, p.pay, up, tc, ...gap(S, tc)), have = new Set(parts.map(x => x.k)), extra = [D.GEAR.lounge.levels[S.gear.lounge].name, D.PERKS[S.perk].name].filter(k => !have.has(k)).map(k => ({ k, v: 0 }));
  return <>
    {!ui.trail.length && <button type="button" class="back" id="back-team" onClick={() => { play('tap'); if (G.scene) G.scene.focus = null; set({ page: null }); }}><Icon n="left" s={18} />全部同事</button>}
    <article class="card hero"><Face p={p} s={76} /><div class="grow"><h2>{p.name}</h2><p>{roleOf(p)} {stateText(S, p)}</p><p>交付过 {p.done} 个项目，每天产出 {C.outputOf(S, p).toFixed(1)} 点</p></div></article>
    <article class="card stats"><div><span>能力</span><Meter v={p.skill} c={D.ROLES[p.role].color} h={12} mark={nextLv < 100 ? nextLv : null} /><b>{Math.round(p.skill)}</b></div><div><span>精力</span><Meter v={p.energy} c={energyColor(p.energy)} h={12} mark={20} /><b>{Math.round(p.energy)}</b></div><div><span>心情</span><Meter v={p.mood} c={moodColor(p.mood)} h={12} mark={goal} /><b>{Math.round(p.mood)}</b></div>
      <p class="cap">能力到 {nextLv < 100 ? `${nextLv} 升 L${lv + 1}` : '顶了'}；精力低于 20 会自己去休息；心情正往 {goal} 走。</p></article>
    <Sec title="没项目时做什么" right={busy ? '现在在做项目' : D.DUTIES[duty].name}><div class="duties" role="radiogroup" aria-label="内部任务">{D.DUTY_KEYS.map(k => { const d = D.DUTIES[k], off = d.product && !S.products.length; return <button type="button" role="radio" aria-checked={duty === k} id={`duty-${k}`} disabled={off} key={k} onClick={() => act(() => C.setDuty(S, p.id, k), 'pick')}><Icon n={d.icon} s={20} /><b>{d.name}</b></button>; })}</div><p class="cap">{D.DUTIES[duty].what}。</p></Sec>
    <Sec title="心情为什么是这样" right={goal > p.mood + 1.5 ? '正在变好' : goal < p.mood - 1.5 ? '正在变差' : '稳定'}><div class="card parts">{[...parts, ...extra].map(x => { const to = link[x.k], T = to ? 'button' : 'div'; return <T key={x.k} {...(to ? { type: 'button', onClick: () => jump(p.name, ...to) } : {})}><span>{x.k}{to && <Icon n="right" s={13} w={2.6} />}</span><i><em class={x.v < 0 ? 'neg' : ''} style={{ width: `${Math.min(50, Math.abs(x.v))}%` }} /></i><b>{x.v > 0 ? '+' : x.v < 0 ? '−' : ''}{Math.abs(x.v)}</b></T>; })}</div></Sec>
    {!p.founder && <Sec title="薪水" right={`市场价 ${yen(mk)}`}><div class="card stats"><div><span>现在</span><Meter v={p.pay} max={Math.max(p.pay, mk) * 1.15} c={low ? SEM.bad : BASE.ink2} h={12} mark={mk} /><b class="w">{yen(p.pay)}</b></div><p class="cap">{C.inDeal(S, p) ? `薪水管到${when(p.deal)}的调薪，在那之前不影响心情。` : low ? '已经到调薪时间，薪水落后市场价，会影响心情。' : '每年 1 月和 7 月统一谈一次。'}</p></div></Sec>}
    <div class="acts">
      {!p.founder && <div><Btn icon="coin" id="do-raise" kind={fix === 'raise' ? 'main' : ''} onClick={() => act(() => C.raise(S, p.id), 'coin')}>涨到 {yen(up)} 每月</Btn><Run S={S} per={up - p.pay} /></div>}
      <div><Btn icon="study" id="do-train" kind={fix === 'train' ? 'main' : ''} disabled={p.away > 0 || S.cash < tc} onClick={() => act(() => C.train(S, p.id), 'sign')}>进修 14 天，能力 +{C.trainGain(p)}，{yen(tc)}</Btn><Run S={S} once={tc} y={yen} /></div>
      <div><Btn icon="sofa" id="do-break" kind={fix === 'break' ? 'main' : ''} disabled={p.away > 0} onClick={() => act(() => C.giveBreak(S, p.id))}>放 5 天假，精力回满</Btn>{busy && !(p.away > 0) && <span class="run">「{busy.title}」会少 5 天人手</span>}</div>
      {!p.founder && (ask ? <div class="card note" id="fire-ask" ref={inView}><p class="grow">解约要付一个月薪水 {yen(p.pay)}，其他人心情也会掉一点。</p><Btn onClick={() => setAsk(false)}>算了</Btn><Btn kind="danger" id="do-fire" onClick={() => { act(() => C.fire(S, p.id), 'drop'); set({ page: null, trail: [] }); if (G.scene) G.scene.focus = null; }}>确定解约</Btn></div> : <Btn kind="ghost" onClick={() => setAsk(true)}>解约</Btn>)}</div>
  </>;
}
