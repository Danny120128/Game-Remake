// 所有游戏共用的存档：浏览器本地存储不可用时安静地退回内存。
const mem = {};
export function store(ns) {
  const key = k => `mini-games.${ns}.${k}`;
  return {
    get(k) { try { const v = localStorage.getItem(key(k)); return v == null ? mem[key(k)] ?? null : JSON.parse(v); } catch { return mem[key(k)] ?? null; } },
    set(k, v) { mem[key(k)] = v; try { localStorage.setItem(key(k), JSON.stringify(v)); return true; } catch { return false; } },
    del(k) { delete mem[key(k)]; try { localStorage.removeItem(key(k)); } catch {} },
  };
}
export const pack = o => { const b = new TextEncoder().encode(JSON.stringify(o)); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
export const unpack = t => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s+/g, '')), c => c.charCodeAt(0))));
