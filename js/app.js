// 시작점: 불러오기 → 화면 고르기(#/, #/archive, #/day/날짜, #/settings) → 날짜 바뀜 감지

import { uid, normalizeUrl } from './util.js';
import { S, load, flush, refreshToday, getToday, saveDay, commitLayout } from './store.js';
import { today, resetMode } from './today.js';
import { onboarding, archive, dayView, settings } from './pages.js';
import { toast } from './ui.js';

function route() {
  refreshToday();
  const r = location.hash.replace(/^#/, '') || '/';
  if (r !== '/') resetMode();
  window.scrollTo(0, 0);
  if (!S.settings.onboarded) return onboarding();
  if (r === '/archive') archive();
  else if (r.startsWith('/day/')) dayView(r.slice(5));
  else if (r === '/settings') settings();
  else today();
}

// 안드로이드 '공유하기 → 하루노트'로 들어온 링크를 오늘의 스크랩에 담기
function takeShare() {
  const q = new URLSearchParams(location.search);
  if (!['url', 'text', 'title'].some(k => q.has(k))) return;
  history.replaceState(null, '', location.pathname + location.hash);
  const url = normalizeUrl(q.get('url') || '') || normalizeUrl(q.get('text') || '');
  if (!url || !S.settings.onboarded) return;
  const day = getToday();
  if (day.closed) return toast('오늘 장은 이미 덮었어요');
  let b = day.blocks.find(x => x.type === 'link' && !day.data[x.id]?.url);
  if (!b) {
    b = { id: uid(), type: 'link', title: '오늘의 스크랩', w: 4, h: 3, color: 'purple', hint: '왜 담았는지 한 줄 소감' };
    day.blocks.push(b);
    commitLayout(day);
  }
  const d = (day.data[b.id] ||= {});
  d.url = url;
  const t = (q.get('title') || '').trim();
  if (t && !d.title) d.title = t;
  saveDay(day, true);
  setTimeout(() => toast('오늘의 스크랩에 담았어요'), 300);
}

// 입력 중엔 하단 버튼을 숨겨 쓸 자리를 넓힌다
function watchTyping() {
  const isField = el => el?.matches?.('textarea, select, input:not([type=checkbox]):not([type=file])');
  document.addEventListener('focusin', e => { if (isField(e.target)) document.body.classList.add('typing'); });
  document.addEventListener('focusout', () => setTimeout(() => {
    if (!isField(document.activeElement)) document.body.classList.remove('typing');
  }, 60));
}

async function boot() {
  try {
    await load();
  } catch (e) {
    document.getElementById('view').textContent = '저장소를 열 수 없어요. ' + (e?.message || '');
    return;
  }
  takeShare();
  addEventListener('hashchange', route);
  route();
  watchTyping();

  // 앱이 백그라운드로 가면 바로 저장, 돌아왔을 때 날짜가 바뀌었으면 새 장으로
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
    else if (refreshToday()) route();
  });
  addEventListener('pagehide', flush);
  setInterval(() => {
    if (document.hidden || document.activeElement?.matches?.('textarea, input')) return;
    if (refreshToday()) route();
  }, 60_000);

  // 홈 화면 앱이면 브라우저가 기록을 임의로 지우지 않게 요청
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

boot();
