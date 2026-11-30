// 상태와 저장: 설정(내 장 레이아웃 템플릿 포함), 날짜별 장, 사진

import * as db from './db.js';
import { uid, todayKey, addDays, compressImage, blobToDataURL, dataURLToBlob } from './util.js';
import { PRESETS, isEmpty } from './types.js';

const DEFAULTS = { dayStartHour: 4, template: [], strict: false, onboarded: false };

export const S = {
  settings: { ...DEFAULTS },
  days: new Map(), // 'YYYY-MM-DD' → { date, blocks, data, closed, closedAt, ... }
  today: null,
};

export async function load() {
  S.settings = { ...DEFAULTS, ...(await db.get('kv', 'settings')) };
  for (const d of await db.getAll('days')) S.days.set(d.date, d);
  refreshToday();
}

// 날짜가 바뀌었으면 true
export function refreshToday() {
  const k = todayKey(S.settings.dayStartHour);
  const changed = k !== S.today;
  S.today = k;
  return changed;
}

export const saveSettings = () => db.put('kv', S.settings, 'settings');

// 장 저장은 입력마다 하지 않고 잠깐 모아서
const timers = new Map();
export function saveDay(day, now = false) {
  day.updatedAt = Date.now();
  clearTimeout(timers.get(day.date));
  if (now) { timers.delete(day.date); return db.put('days', day); }
  timers.set(day.date, setTimeout(() => { timers.delete(day.date); db.put('days', day); }, 350));
}
export function flush() {
  for (const [k, t] of timers) { clearTimeout(t); db.put('days', S.days.get(k)); }
  timers.clear();
}

const clone = b => JSON.parse(JSON.stringify(b));

export function getToday() {
  return S.days.get(S.today) || createDay(S.today);
}

function createDay(date) {
  const blocks = (S.settings.template || []).map(clone);
  const data = {};
  // '다음 날로 이어가기' 체크리스트는 항목만 가져오고 체크는 해제
  for (const b of blocks) {
    if (b.type !== 'check' || !b.carry) continue;
    const p = prevBlockData(date, b.id);
    if (p) data[b.id] = { items: p.data.items.filter(i => i.text.trim()).map(i => ({ id: uid(), text: i.text, done: false, carried: true })) };
  }
  const day = { date, blocks, data, closed: false, closedAt: null, createdAt: Date.now(), updatedAt: Date.now() };
  S.days.set(date, day);
  saveDay(day, true);
  return day;
}

// 오늘 장의 레이아웃을 바꾸면 = 내 장의 기본 레이아웃도 바뀐다 (지난 장은 그대로)
export function commitLayout(day) {
  S.settings.template = day.blocks.map(clone);
  saveSettings();
  saveDay(day);
}

// 이 블록이 마지막으로 채워졌던 지난 장
export function prevBlockData(date, id) {
  const keys = [...S.days.keys()].filter(k => k < date).sort().reverse();
  for (const k of keys) {
    const d = S.days.get(k);
    const b = d.blocks.find(x => x.id === id);
    if (b && !isEmpty(b, d.data[id])) return { date: k, data: d.data[id] };
  }
  return null;
}

export const hasContent = day => !!day && day.blocks.some(b => !isEmpty(b, day.data?.[b.id]));
export const filledCount = day => day.blocks.filter(b => !isEmpty(b, day.data?.[b.id])).length;

export function stats() {
  const filled = new Set([...S.days.values()].filter(hasContent).map(d => d.date));
  const sorted = [...filled].sort();
  const pageNo = sorted.filter(k => k < S.today).length + 1;
  let streak = 0;
  let k = filled.has(S.today) ? S.today : addDays(S.today, -1);
  while (filled.has(k)) { streak++; k = addDays(k, -1); }
  let best = 0, run = 0, prev = null;
  for (const d of sorted) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return { count: filled.size, pageNo, streak, best, filled };
}

export function snippet(day) {
  for (const b of day.blocks) {
    const d = day.data?.[b.id];
    if (!d) continue;
    const t = b.type === 'text' ? d.text
      : b.type === 'link' ? (d.title || d.note || d.url)
      : b.type === 'check' ? d.items?.map(i => i.text).filter(Boolean).join(', ')
      : b.type === 'photo' ? d.caption
      : b.type === 'mood' ? d.note : '';
    if (t?.trim()) return t.trim().replace(/\s+/g, ' ').slice(0, 90);
  }
  return '';
}

export async function applyPreset(key) {
  const p = PRESETS.find(x => x.key === key) || PRESETS[0];
  const blocks = p.blocks.map(b => ({ id: uid(), color: 'none', hint: '', ...b }));
  S.settings.template = blocks.map(clone);
  S.settings.onboarded = true;
  await saveSettings();
  const d = S.days.get(S.today);
  if (d && !d.closed) {
    for (const b of d.blocks) for (const id of d.data[b.id]?.images || []) removeImage(id);
    d.blocks = blocks.map(clone);
    d.data = {};
    await saveDay(d, true);
  }
}

// ── 사진 ─────────────────────────────────────────
const urls = new Map();
export async function imageURL(id) {
  if (urls.has(id)) return urls.get(id);
  const rec = await db.get('images', id);
  if (!rec) return null;
  const u = URL.createObjectURL(rec.blob);
  urls.set(id, u);
  return u;
}
export async function addImage(file) {
  const blob = await compressImage(file);
  const id = uid();
  await db.put('images', { id, blob, createdAt: Date.now() });
  return id;
}
export async function removeImage(id) {
  await db.del('images', id);
  const u = urls.get(id);
  if (u) URL.revokeObjectURL(u);
  urls.delete(id);
}

// ── 백업 ─────────────────────────────────────────
export async function exportAll() {
  flush();
  const imgs = await db.getAll('images');
  return {
    app: 'harunote', version: 1, exportedAt: new Date().toISOString(),
    settings: S.settings,
    days: [...S.days.values()],
    images: await Promise.all(imgs.map(async r => ({ id: r.id, data: await blobToDataURL(r.blob) }))),
  };
}
export async function importAll(obj) {
  if (obj?.app !== 'harunote' || !Array.isArray(obj.days)) throw new Error('하루노트 백업 파일이 아니에요');
  await db.clear('days');
  await db.clear('images');
  for (const d of obj.days) if (d?.date) await db.put('days', d);
  for (const i of obj.images || []) await db.put('images', { id: i.id, blob: await dataURLToBlob(i.data), createdAt: Date.now() });
  await db.put('kv', { ...DEFAULTS, ...obj.settings }, 'settings');
}
export async function wipe() {
  await db.clear('days');
  await db.clear('images');
  await db.clear('kv');
}
