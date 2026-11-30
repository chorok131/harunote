// 작은 도구 모음: DOM 생성, 날짜, 아이콘, URL, 이미지

export const $ = (s, r = document) => r.querySelector(s);
export const uid = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 8);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const pad = n => String(n).padStart(2, '0');

// 하이퍼스크립트: h('div', {class:'x', onclick}, '내용', child)
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') typeof v === 'string' ? (el.style.cssText = v) : Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(9)) {
    if (c == null || c === false || c === '') continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

// ── 날짜 ─────────────────────────────────────────
export const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// 하루가 바뀌는 시각(startHour) 전까지는 전날로 친다
export const todayKey = (startHour = 4, now = new Date()) => keyOf(new Date(now.getTime() - startHour * 36e5));
export const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const WD = '일월화수목금토';
export const fmtDate = (k, week = true) => {
  const d = parseKey(k);
  return `${d.getMonth() + 1}월 ${d.getDate()}일` + (week ? ` ${WD[d.getDay()]}요일` : '');
};
export const fmtShort = k => { const d = parseKey(k); return `${d.getMonth() + 1}.${d.getDate()} (${WD[d.getDay()]})`; };

// ── URL ──────────────────────────────────────────
export function safeUrl(u) {
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; }
}
export function normalizeUrl(s) {
  s = String(s || '').trim();
  if (!s) return null;
  const m = s.match(/https?:\/\/[^\s<>"']+/i);
  if (m) return safeUrl(m[0]);
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s)) return safeUrl('https://' + s);
  return null;
}
export const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

// ── 이미지 / 파일 ─────────────────────────────────
export async function compressImage(file, max = 1600, q = 0.85) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(b => res(b || file), 'image/jpeg', q));
  } catch { return file; } finally { URL.revokeObjectURL(url); }
}
export const blobToDataURL = b => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b);
});
export const dataURLToBlob = async u => (await fetch(u)).blob();

// ── 아이콘 (24px 선 아이콘) ───────────────────────
const P = {
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/><path d="M9 7.5h6"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  moon: '<path d="M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  grip: '<circle cx="9" cy="6.5" r="1.5"/><circle cx="15" cy="6.5" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="17.5" r="1.5"/><circle cx="15" cy="17.5" r="1.5"/>',
  resize: '<path d="M20 10L10 20M20 15.5L15.5 20"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-9.5 8.5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.2 1.2"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.2-1.2"/>',
  smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2a4.2 4.2 0 0 0 7 0"/><path d="M9.2 9.6h.01M14.8 9.6h.01"/>',
  text: '<path d="M5 6.5h14M5 11.5h14M5 16.5h9"/>',
  list: '<path d="M4 7l1.6 1.6L8.5 5.7M4 14l1.6 1.6 2.9-2.9M11.5 7.5H20M11.5 14.5H20"/>',
  back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  next: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
  download: '<path d="M12 4.5v11M7 11l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
  flame: '<path d="M12 21c-3.9 0-6.5-2.5-6.5-6 0-3.2 2.2-5 3.4-7.9.9 1.5 1.9 2.4 3.1 2.8.3-2.3 1.5-4.4 3-5.4.4 3.2 3.5 5.4 3.5 10.5 0 3.5-2.6 6-6.5 6z"/>',
  expand: '<path d="M14 4h6v6M20 4l-6.5 6.5M10 20H4v-6M4 20l6.5-6.5"/>',
  left: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  right: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  sheet: '<path d="M6.5 3h8l4 4v12.5a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3z"/><path d="M14.5 3v4h4M8.5 12h7M8.5 16h5"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
};
export const icon = (name, cls = '') =>
  h('span', { class: ('ic ' + cls).trim(), 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24">${P[name] || ''}</svg>` });
