// 시작 화면 · 지난 장(달력/목록) · 지난 장 보기 · 설정

import { h, icon, pad, fmtDate, fmtShort, keyOf } from './util.js';
import { S, stats, hasContent, snippet, applyPreset, saveSettings, refreshToday, exportAll, importAll, wipe } from './store.js';
import { PRESETS } from './types.js';
import { mountGrid } from './grid.js';
import { editLayout } from './today.js';
import { sheet, toast, confirmBox, setTop, setBar, go, backBtn, toggleRow } from './ui.js';

const view = () => document.getElementById('view');

// ── 프리셋 카드 (미니 레이아웃 미리보기) ──
function presetCard(p, onPick) {
  return h('button', { class: 'preset', type: 'button', onclick: onPick },
    h('div', { class: 'mini', 'aria-hidden': 'true' },
      p.blocks.length
        ? p.blocks.map(b => h('i', { 'data-color': b.color || 'none', style: { gridColumn: `span ${b.w}`, gridRow: `span ${b.h}` } }, b.h >= 2 ? h('span', {}, b.title) : null))
        : h('i', { class: 'blank', style: { gridColumn: 'span 4', gridRow: 'span 9' } }, '+')),
    h('div', { class: 'preset-t' }, h('b', {}, p.name), h('small', {}, p.desc)));
}

// ── 시작 화면 ──
export function onboarding() {
  setTop();
  setBar();
  view().replaceChildren(h('div', { class: 'onb' },
    h('div', { class: 'onb-hero' },
      h('div', { class: 'logo' }, icon('sheet')),
      h('h1', {}, '하루노트'),
      h('p', { class: 'lead' }, '하루 한 장, 어제보다 나은 오늘의 나')),
    h('div', { class: 'story' },
      h('p', {}, '하루에 딱 한 장만 채우고, 그날 마지막으로 한 번 읽고 덮는 공부법이 있어요. 적게, 하지만 밀도 있게.'),
      h('p', {}, '그 한 장을 내 방식대로 꾸며보세요. 칸의 제목도, 크기도, 무엇으로 채울지도 모두 내가 정해요.')),
    h('h2', { class: 'sec-h' }, '어떤 장으로 시작할까요?'),
    h('div', { class: 'presets' }, PRESETS.map(p => presetCard(p, async () => { await applyPreset(p.key); go('#/'); }))),
    h('p', { class: 'note center' }, '나중에 언제든 블록을 더하고, 옮기고, 크기를 바꿀 수 있어요.')));
}

// ── 지난 장 ──
let calMonth = null; // 'YYYY-MM'

export function archive() {
  const st = stats();
  if (!calMonth) calMonth = S.today.slice(0, 7);
  setTop(backBtn(), h('div', { class: 'top-l' }, h('div', { class: 'date' }, '지난 장'), h('div', { class: 'sub' }, `모은 장 ${st.count}장`)));
  setBar();

  const calBox = h('div');
  const drawCal = () => calBox.replaceChildren(calendar(calMonth, m => { calMonth = m; drawCal(); }));
  drawCal();

  const past = [...S.days.values()].filter(d => d.date < S.today && hasContent(d)).sort((a, b) => b.date.localeCompare(a.date));
  const strict = S.settings.strict;
  const list = past.length
    ? h('div', { class: 'plist' }, past.slice(0, 60).map(d => {
        const hide = strict && d.closed;
        return h(hide ? 'div' : 'button', { class: 'prow' + (hide ? ' off' : ''), type: hide ? null : 'button', onclick: hide ? null : () => go(`#/day/${d.date}`) },
          h('span', { class: 'prow-d' }, fmtShort(d.date)),
          h('span', { class: 'prow-s' }, hide ? '덮은 장 · 다시 보지 않아요' : (snippet(d) || '(사진·기분)')),
          d.closed ? icon('moon', 'sm') : null);
      }))
    : h('div', { class: 'empty' }, h('b', {}, '아직 지난 장이 없어요'), '오늘의 장을 채우고 덮으면 여기에 쌓여요.');

  view().replaceChildren(
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('b', {}, st.count), h('span', {}, '모은 장')),
      h('div', { class: 'stat' }, h('b', {}, st.streak), h('span', {}, '일 연속')),
      h('div', { class: 'stat' }, h('b', {}, st.best), h('span', {}, '최장 연속'))),
    calBox,
    h('h2', { class: 'sec-h' }, '최근 장'),
    list);
}

function calendar(month, onMonth) {
  const [y, m] = month.split('-').map(Number);
  const startDow = new Date(y, m - 1, 1).getDay();
  const daysIn = new Date(y, m, 0).getDate();
  const shift = d => { const t = new Date(y, m - 1 + d, 1); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}`; };
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push(h('span', { class: 'cd blank' }));
  for (let d = 1; d <= daysIn; d++) {
    const k = `${y}-${pad(m)}-${pad(d)}`;
    const day = S.days.get(k);
    const filled = hasContent(day);
    const cls = 'cd' + (filled ? (day.closed ? ' closed' : ' filled') : '') + (k === S.today ? ' today' : '');
    cells.push(filled
      ? h('button', { class: cls, type: 'button', 'aria-label': fmtDate(k), onclick: () => go(k === S.today ? '#/' : `#/day/${k}`) }, d)
      : h('span', { class: cls }, d));
  }
  return h('div', { class: 'cal' },
    h('div', { class: 'cal-h' },
      h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': '이전 달', onclick: () => onMonth(shift(-1)) }, icon('back')),
      h('b', {}, `${y}년 ${m}월`),
      h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': '다음 달', onclick: () => onMonth(shift(1)) }, icon('next'))),
    h('div', { class: 'cal-w' }, [...'일월화수목금토'].map(w => h('span', {}, w))),
    h('div', { class: 'cal-g' }, cells),
    h('div', { class: 'cal-legend' },
      h('span', {}, h('i', { class: 'lg closed' }), '덮은 장'),
      h('span', {}, h('i', { class: 'lg filled' }), '쓰다 만 장')));
}

// ── 지난 장 보기 (읽기 전용) ──
export function dayView(k) {
  if (k === S.today) return go('#/');
  const day = S.days.get(k);
  setTop(backBtn('#/archive'), h('div', { class: 'top-l' },
    h('div', { class: 'date' }, fmtDate(k)),
    h('div', { class: 'sub' }, day?.closed ? '덮은 장' : '쓰다 만 장')));
  setBar();
  if (!day || !hasContent(day)) return view().replaceChildren(h('div', { class: 'empty' }, h('b', {}, '이 날은 비어 있어요')));
  if (S.settings.strict && day.closed) {
    return view().replaceChildren(h('div', { class: 'closed-v' }, icon('moon', 'big'), h('h2', {}, '덮은 장이에요'),
      h('p', {}, '‘덮은 장 다시 보지 않기’가 켜져 있어요.', h('br'), '그날 마지막으로 읽은 것으로 충분해요.')));
  }
  view().replaceChildren(h('div', { class: 'paper' }, mountGrid(day, { mode: 'view' }).el));
}

// ── 설정 ──
let installPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });

export function settings() {
  setTop(backBtn(), h('div', { class: 'top-l' }, h('div', { class: 'date' }, '설정')));
  setBar();
  const st = S.settings;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;

  const hourSel = h('select', {
    'aria-label': '하루가 바뀌는 시각',
    onchange: e => { st.dayStartHour = +e.target.value; saveSettings(); refreshToday(); toast('저장했어요'); },
  }, [0, 1, 2, 3, 4, 5, 6].map(v => h('option', { value: v, selected: v === st.dayStartHour }, v === 0 ? '자정' : `새벽 ${v}시`)));

  const fileIn = h('input', {
    type: 'file', accept: 'application/json,.json', hidden: true,
    onchange: async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const obj = JSON.parse(await f.text());
        if (!(await confirmBox({ title: '백업을 불러올까요?', text: '지금 이 기기의 기록은 모두 백업 파일의 내용으로 바뀌어요.', ok: '불러오기', danger: true }))) return;
        await importAll(obj);
        location.replace(location.pathname);
      } catch (err) { toast(err.message || '파일을 읽을 수 없어요'); }
    },
  });

  view().replaceChildren(
    h('section', { class: 'set-sec' }, h('h3', {}, '하루'),
      h('div', { class: 'set-card' },
        h('div', { class: 'set-row' }, h('span', { class: 'tog-t' }, h('b', {}, '하루가 바뀌는 시각'), h('small', {}, '이 시각 전까지는 어제의 장에 적혀요')), hourSel),
        toggleRow('덮은 장 다시 보지 않기', '원래 공부법처럼, 덮은 장은 지난 장에서도 열지 않아요', st.strict, v => { st.strict = v; saveSettings(); }))),
    h('section', { class: 'set-sec' }, h('h3', {}, '내 장 구성'),
      h('div', { class: 'set-card' },
        h('button', { class: 'set-row', type: 'button', onclick: () => { editLayout(); go('#/'); } },
          h('span', { class: 'tog-t' }, h('b', {}, '레이아웃 편집'), h('small', {}, '블록 추가 · 이동 · 크기 · 제목')), icon('next')),
        h('button', { class: 'set-row', type: 'button', onclick: pickPreset },
          h('span', { class: 'tog-t' }, h('b', {}, '프리셋으로 다시 시작'), h('small', {}, '하루 한 장 공부 · 성장 일지 · 하루 일기')), icon('next')))),
    h('section', { class: 'set-sec' }, h('h3', {}, '백업'),
      h('div', { class: 'set-card' },
        h('button', { class: 'set-row', type: 'button', onclick: doExport }, icon('download'), h('span', { class: 'tog-t' }, h('b', {}, '백업 파일 내보내기'), h('small', {}, '사진 포함 · .json'))),
        h('button', { class: 'set-row', type: 'button', onclick: () => fileIn.click() }, icon('upload'), h('span', { class: 'tog-t' }, h('b', {}, '백업 불러오기'))),
        fileIn),
      h('p', { class: 'note' }, '기록은 서버 없이 이 기기 안에만 저장돼요. 홈 화면에 추가해서 쓰고, 가끔 백업 파일을 만들어 두세요.')),
    !standalone ? h('section', { class: 'set-sec' }, h('h3', {}, '앱처럼 쓰기'),
      h('div', { class: 'set-card' },
        installPrompt
          ? h('button', { class: 'set-row', type: 'button', onclick: async () => { installPrompt.prompt(); installPrompt = null; } }, icon('phone'), h('span', { class: 'tog-t' }, h('b', {}, '홈 화면에 설치')))
          : h('div', { class: 'set-row' }, icon('phone'), h('span', { class: 'tog-t' }, h('b', {}, '홈 화면에 추가'),
              h('small', {}, 'iPhone: Safari 공유 버튼 → ‘홈 화면에 추가’ · Android: 메뉴 → ‘앱 설치’'))))) : null,
    h('section', { class: 'set-sec' }, h('h3', {}, '데이터'),
      h('div', { class: 'set-card' },
        h('button', { class: 'set-row danger', type: 'button', onclick: doWipe }, icon('trash'), h('span', { class: 'tog-t' }, h('b', {}, '모든 기록 지우기'))))),
    h('p', { class: 'foot' }, '하루노트 · 하루 한 장, 어제보다 나은 오늘의 나'));
}

function pickPreset() {
  const s = sheet({
    title: '프리셋으로 다시 시작',
    body: h('div', {},
      h('p', { class: 'note', style: 'margin:0 2px 12px' }, '오늘 장의 레이아웃이 바뀌고, 오늘 적은 내용은 지워져요. 지난 장은 그대로예요.'),
      h('div', { class: 'presets' }, PRESETS.map(p => presetCard(p, async () => {
        const today = S.days.get(S.today);
        if (hasContent(today) && !today.closed && !(await confirmBox({ title: `‘${p.name}’로 바꿀까요?`, text: '오늘 적은 내용이 지워져요.', ok: '바꾸기', danger: true }))) return;
        await applyPreset(p.key);
        s.close();
        go('#/');
      })))),
  });
}

async function doExport() {
  toast('백업 파일 만드는 중…');
  const data = await exportAll();
  const name = `harunote-backup-${keyOf(new Date())}.json`;
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: '하루노트 백업' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = h('a', { href: URL.createObjectURL(file), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function doWipe() {
  if (!(await confirmBox({ title: '모든 기록을 지울까요?', text: '모든 장과 사진, 설정이 이 기기에서 영구히 지워져요. 되돌릴 수 없어요.', ok: '모두 지우기', danger: true }))) return;
  await wipe();
  location.replace(location.pathname);
}
