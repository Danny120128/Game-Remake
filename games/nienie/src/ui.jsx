// 界面：上面是款式名和设置，下面是换款、再来一只、工坊。捏的时候自动变淡。
import { useState, useEffect, useRef } from 'preact/hooks';
import { Engine } from './engine.js';
import * as A from './audio.js';
import { PRESETS, SHAPE_LIST, SHELL_COLORS, FILLS, FILL_COLORS, TOPPINGS, MSG_MAX, presetOf } from './styles.js';
import { disk, valid, cleanMsg, giftFromHash, linkFor, loadBox, saveBox, sameRecipe, nameOf } from './recipe.js';

const READY = PRESETS.filter(p => p.ready), MINE0 = { s: 0, c: 1, t: 1, f: 3, fc: 0, p: 0 };
const I = {
  box: <svg viewBox="0 0 24 24"><path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5z" /><path d="M4 8.5 12 13l8-4.5M12 13v7" /></svg>,
  gear: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2" /><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6" /></svg>,
  again: <svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.1-5" /><path d="M19 4.5V8h-3.5" /></svg>,
  grid: <svg viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" /></svg>,
  brush: <svg viewBox="0 0 24 24"><path d="M14.5 4.5 19.5 9.5 11 18l-5-5z" /><path d="M6 13c-2 1-2 4-2 6.5 2.5 0 5.5 0 6.5-2" /></svg>,
  x: <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>,
  send: <svg viewBox="0 0 24 24"><path d="M4 12 20 4l-4 16-4-6z" /><path d="M12 14 20 4" /></svg>,
};
const dot = (a, b) => <i class="dot" style={{ background: `linear-gradient(135deg, ${a} 0 55%, ${b} 55% 100%)` }} />;
const colorsOf = r => { const v = valid(r); if (!v) return ['#eee', '#ddd']; if (v.id) { const p = presetOf(v.id); return [p.shell.base, p.core.fill || p.core.base]; } return [SHELL_COLORS[v.c][1], FILLS[v.f][0] === 'clay' ? FILL_COLORS[v.fc][1] : FILL_COLORS[v.fc][1]]; };

export function App({ canvas }) {
  const gift0 = useRef(giftFromHash(location.hash)).current;
  const [recipe, setRecipe] = useState(() => gift0 ? gift0.recipe : (valid(disk.get('last')) || { id: 'egg' }));
  const [gift, setGift] = useState(gift0), [sheet, setSheet] = useState(''), [dim, setDim] = useState(false), [ratio, setRatio] = useState(0), [box, setBox] = useState(loadBox), [lost, setLost] = useState(false), [err, setErr] = useState('');
  const [seen, setSeen] = useState(() => !!disk.get('pressed')), [soundTip, setSoundTip] = useState(() => !disk.get('soundTip')), [toast, setToast] = useState('');
  const [set, setSet] = useState(() => { const s = disk.get('set') || {}; return { vol: Number.isFinite(s.vol) ? Math.min(1, Math.max(0, s.vol)) : 0.8, buzz: s.buzz !== false, calm: typeof s.calm === 'boolean' ? s.calm : matchMedia('(prefers-reduced-motion: reduce)').matches }; });
  const [mine, setMine] = useState(() => valid(disk.get('draft')) && !valid(disk.get('draft')).id ? valid(disk.get('draft')) : MINE0);
  const eng = useRef(null), sheetRef = useRef(null), dimT = useRef(0), boxRef = useRef(box); boxRef.current = box;

  // 3D 场景
  useEffect(() => {
    if (!hasGL()) { setErr('gl'); return; }
    try {
      eng.current = new Engine(canvas, {
        busy: b => { clearTimeout(dimT.current); if (b) setDim(true); else dimT.current = setTimeout(() => setDim(false), 900); },
        change: e => setRatio(e.ratio), lost: setLost,
        first: r => { disk.set('pressed', 1); setSeen(true); const b = { ...boxRef.current, kinds: { ...boxRef.current.kinds } }, k = valid(r)?.id || 'mine'; b.count++; b.kinds[k] = (b.kinds[k] || 0) + 1; saveBox(b); setBox(b); },
      });
      window.__nienie = eng.current;
    } catch (e) { setErr('gl'); console.warn(e); }
  }, []);
  useEffect(() => { const e = eng.current; if (!e) return; e.calm = set.calm; A.setVolume(set.vol); A.setBuzz(set.buzz); disk.set('set', set); }, [set, err]);
  useEffect(() => { const e = eng.current; if (!e) return; e.set(recipe); if (!gift) disk.set('last', recipe); }, [recipe, err]);
  // 面板拉起来时，捏捏挪到上面
  useEffect(() => { const e = eng.current; if (!e) return; const el = sheetRef.current; const h = sheet && el ? el.getBoundingClientRect().height : 0; e.setInset(h); }, [sheet, mine]);
  useEffect(() => { if (!soundTip) return; const t = setTimeout(() => { setSoundTip(false); disk.set('soundTip', 1); }, 4200); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);

  const click = f => () => { A.unlock(); A.pop(); f(); };
  const again = () => { const e = eng.current; e && e.set(recipe, true); setRatio(0); };
  const choose = r => { setRecipe(r); setGift(null); if (location.hash) history.replaceState(null, '', location.pathname + location.search); setSheet(''); };
  const editMine = m => { setMine(m); disk.set('draft', m); setRecipe(m); setGift(null); };

  if (err) return <div class="nogl"><h1>脆皮捏捏</h1><p>这个浏览器打不开 3D 画面（WebGL），没法捏。</p><p>请换用手机自带的浏览器打开这个链接；在微信里打开的话，可以点右上角「…」选「在浏览器打开」，或者把微信更新到最新版再试。</p></div>;
  const name = gift ? (valid(gift.recipe).id ? nameOf(gift.recipe) : 'TA 做的' + SHAPE_LIST[gift.recipe.s][1]) : (recipe.id ? nameOf(recipe) : '我做的' + SHAPE_LIST[recipe.s][1]);
  return (
    <div class={`ui${dim ? ' dim' : ''}${sheet ? ' open' : ''}`}>
      <header class="top">
        <div class="title"><h1 id="name">{name}</h1>{gift ? <p>有人送你一只捏捏{gift.msg ? '，捏开壳看留言' : ''}</p> : null}</div>
        <button id="box-btn" class="icon" aria-label="收藏盒" onClick={click(() => setSheet(sheet === 'box' ? '' : 'box'))}>{I.box}</button>
        <button id="set-btn" class="icon" aria-label="设置" onClick={click(() => setSheet(sheet === 'set' ? '' : 'set'))}>{I.gear}</button>
      </header>
      {soundTip && A.isIOS ? <div class="tip sound" id="sound-tip">打开声音更解压 · 关掉静音键</div> : null}
      {!seen && !sheet ? <div class="hint" id="hint">按住它</div> : null}
      {gift && gift.msg && ratio >= 0.07 ? <div class="note" id="gift-note"><small>TA 的留言</small><b>{gift.msg}</b></div> : null}
      {lost ? <div class="tip">画面暂停了，点一下屏幕恢复</div> : null}
      {toast ? <div class="tip toast" id="toast">{toast}</div> : null}
      <nav class="bottom">
        <button id="styles-btn" class="side" onClick={click(() => setSheet(sheet === 'styles' ? '' : 'styles'))}>{I.grid}<span>换款</span></button>
        <button id="again" class="main" onClick={click(again)}>{I.again}<span>再来一只</span></button>
        <button id="shop-btn" class="side" onClick={click(() => { if (sheet !== 'shop') editMine(recipe.id ? mine : recipe); setSheet(sheet === 'shop' ? '' : 'shop'); })}>{I.brush}<span>工坊</span></button>
      </nav>
      {sheet ? <section class={`sheet s-${sheet}`} ref={sheetRef} onPointerDown={e => e.stopPropagation()}>
        <button class="close icon" id="sheet-close" aria-label="收起" onClick={click(() => setSheet(''))}>{I.x}</button>
        {sheet === 'styles' ? <Styles cur={recipe} box={box} pick={r => choose(r)} /> : null}
        {sheet === 'shop' ? <Shop m={mine} edit={editMine} make={() => { const b = { ...box, mine: [mine, ...box.mine.filter(x => !sameRecipe(x, mine))].slice(0, 24) }; saveBox(b); setBox(b); setSheet(''); setToast('放进收藏盒了，开捏'); }} send={() => setSheet('send')} /> : null}
        {sheet === 'send' ? <Send r={recipe} toast={setToast} back={() => setSheet('shop')} /> : null}
        {sheet === 'box' ? <Box box={box} pick={r => { if (!r.id) setMine(r); choose(r); }} del={i => { const b = { ...box, mine: box.mine.filter((_, j) => j !== i) }; saveBox(b); setBox(b); }} send={r => { setMine(r); setRecipe(r); setGift(null); setSheet('send'); }} /> : null}
        {sheet === 'set' ? <Settings s={set} put={p => setSet({ ...set, ...p })} /> : null}
      </section> : null}
    </div>
  );
}
function hasGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2')); } catch { return false; } }

function Styles({ cur, box, pick }) {
  return <><h2>换一款</h2><div class="cards">{READY.map(p => <button id={`style-${p.id}`} class={`card${cur.id === p.id ? ' on' : ''}`} onClick={() => { A.pop(); pick({ id: p.id }); }}>{dot(p.shell.base, p.core.fill || p.core.base)}<b>{p.name}</b><small>{box.kinds[p.id] ? `捏过 ${box.kinds[p.id]} 只` : '还没捏过'}</small></button>)}</div>
    {box.mine.length ? <><h3>我做的</h3><div class="cards">{box.mine.slice(0, 8).map((r, i) => <button id={`mine-pick-${i}`} class={`card${sameRecipe(cur, r) ? ' on' : ''}`} onClick={() => { A.pop(); pick(r); }}>{dot(...colorsOf(r))}<b>{nameOf(r)}</b></button>)}</div></> : null}</>;
}
const Row = ({ label, children }) => <div class="row"><label>{label}</label><div class="opts">{children}</div></div>;
function Shop({ m, edit, make, send }) {
  const put = (k, v) => { A.pop(); edit({ ...m, [k]: v }); };
  return <><h2>捏捏工坊</h2><p class="sub">改一样，上面就换一样。做好了可以自己捏，也可以送给 TA。</p>
    <Row label="造型">{SHAPE_LIST.map(([, n], i) => <button id={`shape-${i}`} class={`chip${m.s === i ? ' on' : ''}`} onClick={() => put('s', i)}>{n}</button>)}</Row>
    <Row label="壳的颜色">{SHELL_COLORS.map(([n, c], i) => <button id={`shell-${i}`} aria-label={n} title={n} class={`sw${m.c === i ? ' on' : ''}`} style={{ background: c }} onClick={() => put('c', i)} />)}</Row>
    <Row label="壳的厚度">{[1, 2, 3].map(t => <button id={`thick-${t}`} class={`chip${m.t === t ? ' on' : ''}`} onClick={() => put('t', t)}>{['薄', '中', '厚'][t - 1]} · {t} 层</button>)}</Row>
    <Row label="内馅">{FILLS.map(([, n], i) => <button id={`fill-${i}`} class={`chip${m.f === i ? ' on' : ''}`} onClick={() => put('f', i)}>{n}</button>)}</Row>
    <Row label="馅的颜色">{FILL_COLORS.map(([n, c], i) => <button id={`fc-${i}`} aria-label={n} title={n} class={`sw${m.fc === i ? ' on' : ''}`} style={{ background: c }} onClick={() => put('fc', i)} />)}</Row>
    <Row label="小配料">{TOPPINGS.map(([, n], i) => <button id={`top-${i}`} class={`chip${m.p === i ? ' on' : ''}`} onClick={() => put('p', i)}>{n}</button>)}</Row>
    <div class="acts"><button id="shop-send" class="ghost" onClick={() => { A.pop(); send(); }}>{I.send}送给 TA</button><button id="shop-make" class="primary" onClick={() => { A.pop(); make(); }}>做好了，捏它</button></div></>;
}
function Send({ r, toast, back }) {
  const [msg, setMsg] = useState(''), link = linkFor(r, msg), n = [...cleanMsg(msg)].length;
  const copy = async () => { A.pop(); let ok = false; try { await navigator.clipboard.writeText(link); ok = true; } catch { try { const t = document.createElement('textarea'); t.value = link; document.body.appendChild(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch {} } toast(ok ? '链接已复制，发给 TA 吧' : '复制不了，长按下面的链接手动复制'); };
  const share = async () => { A.pop(); try { await navigator.share({ title: '脆皮捏捏', text: '送你一只捏捏，捏开壳看留言', url: link }); } catch {} };
  return <><h2>送给 TA</h2><p class="sub">TA 打开链接就能捏到同一只「{nameOf(r)}」。留言要把壳捏开才看得到。</p>
    <div class="msg"><input id="msg" maxLength={40} placeholder="写一句话（20 字以内，可以不写）" value={msg} onInput={e => setMsg([...e.currentTarget.value].slice(0, MSG_MAX).join(''))} /><small class={n >= MSG_MAX ? 'full' : ''}>{n}/{MSG_MAX}</small></div>
    <p class="link" id="link">{link}</p>
    <div class="acts"><button class="ghost" id="send-back" onClick={() => { A.pop(); back(); }}>回工坊</button>{navigator.share ? <button class="ghost" id="share" onClick={share}>分享</button> : null}<button id="copy" class="primary" onClick={copy}>复制链接</button></div></>;
}
function Box({ box, pick, del, send }) {
  return <><h2>收藏盒</h2><p class="sub" id="count">一共捏开了 <b>{box.count}</b> 只</p>
    <div class="cards">{READY.map(p => <button class={`card${box.kinds[p.id] ? '' : ' off'}`} onClick={() => { A.pop(); pick({ id: p.id }); }}>{dot(p.shell.base, p.core.fill || p.core.base)}<b>{p.name}</b><small>{box.kinds[p.id] ? `${box.kinds[p.id]} 只` : '还没捏过'}</small></button>)}</div>
    <h3>我做的配方</h3>{box.mine.length ? <ul class="mine">{box.mine.map((r, i) => <li><button id={`mine-${i}`} class="pick" onClick={() => { A.pop(); pick(r); }}>{dot(...colorsOf(r))}<b>{nameOf(r)}</b><small>{['薄', '中', '厚'][r.t - 1]}壳 · {FILLS[r.f][1]}{r.p ? ' · ' + TOPPINGS[r.p][1] : ''}</small></button><button class="icon" aria-label="送给 TA" onClick={() => { A.pop(); send(r); }}>{I.send}</button><button class="icon" aria-label="删掉" id={`del-${i}`} onClick={() => { A.pop(); del(i); }}>{I.x}</button></li>)}</ul> : <p class="sub">还没有。去工坊做一只，做好会自动放进来。</p>}</>;
}
function Settings({ s, put }) {
  return <><h2>设置</h2>
    <div class="set"><label for="vol">声音大小</label><input id="vol" type="range" min="0" max="100" value={Math.round(s.vol * 100)} onInput={e => put({ vol: +e.currentTarget.value / 100 })} /><b>{Math.round(s.vol * 100)}</b></div>
    <div class="set"><label>震动</label>{A.canBuzz ? <button id="buzz" class={`tog${s.buzz ? ' on' : ''}`} role="switch" aria-checked={s.buzz} onClick={() => { put({ buzz: !s.buzz }); if (!s.buzz) navigator.vibrate(15); }}><i /></button> : <small>这台设备的网页不支持震动</small>}</div>
    <div class="set"><label>减少动画</label><button id="calm" class={`tog${s.calm ? ' on' : ''}`} role="switch" aria-checked={s.calm} onClick={() => { A.pop(); put({ calm: !s.calm }); }}><i /></button></div>
    <p class="sub">iPhone 打开静音键时可能没有声音。存档只在这台设备的浏览器里。</p></>;
}
