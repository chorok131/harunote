// 오늘의 한 장: 쓰기 / 레이아웃 편집 / 블록 추가·설정 / 크게 쓰기 / 덮기 의식

import { h, icon, uid, clamp, fmtDate } from './util.js';
import { S, getToday, saveDay, flush, commitLayout, stats, hasContent, filledCount, removeImage } from './store.js';
import { TYPES, COLORS, COLOR_NAMES, SUGGEST, MAX_H, isEmpty } from './types.js';
import { mountGrid } from './grid.js';
import { blockBody } from './blocks.js';
import { sheet, toast, confirmBox, setTop, setBar, go, toggleRow } from './ui.js';

let mode = 'write';
export const resetMode = () => { mode = 'write'; };
export const editLayout = () => { mode = 'edit'; };

export function today() {
  const day = getToday();
  const view = document.getElementById('view');
  if (day.closed) { mode = 'write'; return closedView(day); }
  header(day);

  const grid = mountGrid(day, {
    mode,
    onLayout: () => commitLayout(day),
    onTap: b => blockSettings(day, b),
    onContent: () => updateSub(day),
    onFocus: b => focusBlock(day, b),
  });
  const parts = [grid.el];
  if (mode === 'edit') {
    // 편집 모드: 그리드 안 맨 끝에 '+ 블록 추가' 칸 (빈 장이면 크게)
    const blank = !day.blocks.length;
    grid.grid.append(h('button', {
      class: 'add-tile' + (blank ? ' big' : ''), type: 'button',
      style: { gridColumn: 'span 4', gridRow: `span ${blank ? 2 : 1}` },
      onclick: () => addBlock(day),
    }, icon('plus'), blank
      ? h('span', {}, h('b', {}, '첫 블록 추가'), h('small', {}, '채우고 싶은 칸으로 내 장을 꾸며보세요'))
      : h('span', {}, '블록 추가')));
  } else if (!day.blocks.length) {
    parts.push(h('div', { class: 'empty' },
      h('b', {}, '아직 빈 장이에요'),
      '내가 채우고 싶은 칸들로 오늘의 장을 꾸며보세요.',
      h('div', {}, h('button', { class: 'btn', onclick: () => { mode = 'edit'; today(); addBlock(day); } }, icon('plus'), '블록 추가하기'))));
  } else {
    parts.push(h('div', { class: 'page-no' }, `— ${stats().pageNo} —`));
  }
  view.replaceChildren(...parts);

  if (mode === 'edit') {
    setBar(
      h('button', { class: 'btn', onclick: () => addBlock(day) }, icon('plus'), '블록 추가'),
      h('button', { class: 'btn primary', onclick: () => { mode = 'write'; today(); } }, icon('check'), '완료'));
  } else {
    setBar(
      h('button', { class: 'btn', onclick: () => { mode = 'edit'; today(); } }, icon('grid'), '편집'),
      h('button', { class: 'btn primary', onclick: () => ritual(day) }, icon('moon'), '오늘 장 덮기'));
  }
}

// ── 상단 ──
function subLine(day) {
  const st = stats();
  const n = filledCount(day), total = day.blocks.length;
  return h('div', { class: 'sub', id: 'sub' },
    h('span', {}, `${st.pageNo}번째 장`),
    st.streak ? h('span', { class: 'streak' }, icon('flame'), `${st.streak}일 연속`) : null,
    total ? h('span', {}, `${n}/${total} 채움`) : null);
}
function header(day) {
  if (mode === 'edit') {
    setTop(h('div', { class: 'top-l' },
      h('div', { class: 'date' }, '내 장 꾸미기'),
      h('div', { class: 'sub' }, '블록을 누르면 설정 · 손잡이로 옮기고 크기 조절')));
    return;
  }
  setTop(
    h('div', { class: 'top-l' }, h('div', { class: 'date' }, fmtDate(day.date)), subLine(day)),
    h('div', { class: 'top-r' },
      h('button', { class: 'icon-btn', 'aria-label': '지난 장', onclick: () => go('#/archive') }, icon('book')),
      h('button', { class: 'icon-btn', 'aria-label': '설정', onclick: () => go('#/settings') }, icon('sliders'))));
}
let subTimer = 0;
function updateSub(day) {
  clearTimeout(subTimer);
  subTimer = setTimeout(() => document.getElementById('sub')?.replaceWith(subLine(day)), 400);
}

// ── 덮은 뒤 ──
function closedView(day) {
  const st = stats();
  setTop(
    h('div', { class: 'top-l' }, h('div', { class: 'date' }, fmtDate(day.date)), h('div', { class: 'sub' }, '오늘의 장 · 덮음')),
    h('div', { class: 'top-r' },
      h('button', { class: 'icon-btn', 'aria-label': '지난 장', onclick: () => go('#/archive') }, icon('book')),
      h('button', { class: 'icon-btn', 'aria-label': '설정', onclick: () => go('#/settings') }, icon('sliders'))));
  setBar();
  document.getElementById('view').replaceChildren(h('div', { class: 'closed-v' },
    icon('moon', 'big'),
    h('h2', {}, '오늘의 장을 덮었어요'),
    h('p', {}, '마지막으로 본 그 한 장이면 충분해요.', h('br'), '내일 새 장이 펼쳐져요.'),
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('b', {}, st.count), h('span', {}, '모은 장')),
      h('div', { class: 'stat' }, h('b', {}, st.streak), h('span', {}, '일 연속')),
      h('div', { class: 'stat' }, h('b', {}, st.best), h('span', {}, '최장 연속'))),
    h('button', {
      class: 'link-btn', onclick: async () => {
        if (!(await confirmBox({ title: '오늘 장을 다시 펼칠까요?', text: '아직 오늘이라 이어서 쓸 수 있어요.', ok: '다시 펼치기' }))) return;
        day.closed = false; day.closedAt = null;
        saveDay(day, true); today();
      },
    }, '다시 펼치기')));
}

// ── 덮기 의식: 마지막으로 한 번 읽고 덮는다 ──
function ritual(day) {
  if (!hasContent(day)) return toast('한 줄이라도 적고 덮어볼까요?');
  flush();
  const paper = h('div', { class: 'paper' }, h('div', { class: 'paper-date' }, fmtDate(day.date)), mountGrid(day, { mode: 'view' }).el);
  const ov = h('div', { class: 'ritual', role: 'dialog', 'aria-modal': 'true', 'aria-label': '오늘 장 덮기' },
    h('div', { class: 'rit-in' },
      h('div', { class: 'rit-top' }, h('button', { class: 'icon-btn', 'aria-label': '닫기', onclick: () => close() }, icon('x'))),
      h('p', { class: 'rit-lead' }, '오늘의 한 장을 마지막으로 천천히 읽어보세요.'),
      paper),
    h('div', { class: 'rit-act' }, h('button', { class: 'btn primary', onclick: fold }, icon('moon'), '덮기')));
  document.body.append(ov);
  document.documentElement.classList.add('lock');
  ov.scrollTop = 0;

  function close() { ov.remove(); document.documentElement.classList.remove('lock'); }
  function fold() {
    ov.classList.add('closing');
    day.closed = true;
    day.closedAt = Date.now();
    saveDay(day, true);
    setTimeout(() => {
      const st = stats();
      ov.scrollTop = 0;
      ov.replaceChildren(h('div', { class: 'rit-done' },
        icon('moon', 'big'),
        h('h2', {}, '수고했어요'),
        h('p', {}, `${st.pageNo}번째 장을 덮었어요${st.streak > 1 ? ` · ${st.streak}일 연속` : ''}`),
        h('p', { class: 'muted' }, '내일 새 장이 펼쳐져요.'),
        h('button', { class: 'btn primary', onclick: () => { close(); today(); } }, '확인')));
    }, 850);
  }
}

// ── 크게 쓰기: 작은 칸도 화면 가득 펼쳐서 쓰기 ──
function focusBlock(day, b) {
  const T = TYPES[b.type] || TYPES.text;
  const meta = h('span', { class: 'blk-meta' });
  const ov = h('div', { class: `focus t-${b.type}`, 'data-color': b.color || 'none', role: 'dialog', 'aria-modal': 'true', 'aria-label': b.title || T.name },
    h('div', { class: 'focus-h' }, h('b', {}, b.title || T.name), meta, h('button', { class: 'btn small primary', onclick: () => done() }, '완료')),
    blockBody({ ...b, h: MAX_H }, day, { editable: true, meta: t => { meta.textContent = t; } }));
  document.body.append(ov);
  document.documentElement.classList.add('lock');
  setTimeout(() => ov.querySelector('textarea, input:not([type=file])')?.focus(), 60);
  function done() { flush(); ov.remove(); document.documentElement.classList.remove('lock'); today(); }
}

// ── 블록 추가 ──
function addBlock(day) {
  const s = sheet({
    title: '블록 추가',
    body: h('div', { class: 'add' },
      h('div', { class: 'sec-t' }, '빈 블록'),
      h('div', { class: 'type-grid' }, Object.entries(TYPES).map(([k, T]) =>
        h('button', { class: 'type-card', onclick: () => { s.close(); create({ type: k }, true); } },
          icon(T.icon), h('b', {}, T.name), h('small', {}, T.desc)))),
      h('div', { class: 'sec-t' }, '추천 블록'),
      h('div', { class: 'chips' }, SUGGEST.map(sg =>
        h('button', { class: 'chip', 'data-color': sg.color || 'none', onclick: () => { s.close(); create(sg, false); } },
          icon(TYPES[sg.type].icon), sg.title)))),
  });
  function create(spec, openSettings) {
    const T = TYPES[spec.type];
    const b = {
      id: uid(), type: spec.type, title: spec.title ?? T.title, w: spec.w ?? T.w, h: spec.h ?? T.h,
      color: spec.color || 'none', hint: spec.hint || '', prev: !!spec.prev, carry: !!spec.carry,
    };
    day.blocks.push(b);
    commitLayout(day);
    today();
    const el = document.querySelector(`.blk[data-id="${b.id}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.classList.add('flash');
    if (openSettings) setTimeout(() => blockSettings(day, b, true), 250);
    else toast(`‘${b.title}’ 블록을 넣었어요`);
  }
}

// ── 블록 설정 ──
function blockSettings(day, b, isNew = false) {
  const T = TYPES[b.type] || TYPES.text;
  let t = 0;
  const apply = (delay = 0) => { clearTimeout(t); t = setTimeout(() => { commitLayout(day); today(); }, delay); };

  const stepper = (label, key, min, max) => {
    const val = h('b', {}, b[key]);
    const set = v => { v = clamp(v, min, max); if (v === b[key]) return; b[key] = v; val.textContent = v; apply(); };
    return h('div', { class: 'step' }, h('span', {}, label),
      h('button', { class: 'sb', type: 'button', 'aria-label': `${label} 줄이기`, onclick: () => set(b[key] - 1) }, '−'),
      val,
      h('button', { class: 'sb', type: 'button', 'aria-label': `${label} 늘리기`, onclick: () => set(b[key] + 1) }, '+'));
  };
  const swatches = h('div', { class: 'swatches' }, COLORS.map(c =>
    h('button', {
      class: 'sw' + ((b.color || 'none') === c ? ' on' : ''), type: 'button', 'data-color': c, 'aria-label': COLOR_NAMES[c],
      onclick: e => {
        b.color = c;
        swatches.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === e.currentTarget));
        apply();
      },
    })));
  const move = d => {
    const i = day.blocks.indexOf(b), j = clamp(i + d, 0, day.blocks.length - 1);
    if (i === j) return;
    day.blocks.splice(i, 1);
    day.blocks.splice(j, 0, b);
    apply();
  };
  const del = async () => {
    const has = !isEmpty(b, day.data[b.id]);
    if (has && !(await confirmBox({ title: '블록을 삭제할까요?', text: '오늘 이 블록에 적은 내용도 함께 지워져요. 지난 장은 그대로예요.', ok: '삭제', danger: true }))) return;
    for (const id of day.data[b.id]?.images || []) removeImage(id);
    delete day.data[b.id];
    day.blocks.splice(day.blocks.indexOf(b), 1);
    s.close();
    apply();
  };

  const s = sheet({
    title: isNew ? `새 ${T.name} 블록` : `${T.name} 블록 설정`,
    body: h('div', { class: 'bset' },
      h('div', { class: 'fgroup' }, h('label', { class: 'flabel' }, '제목'),
        h('input', { class: 'inp', value: b.title, maxlength: 40, placeholder: '비워두면 제목 없이', oninput: e => { b.title = e.target.value; apply(250); } })),
      T.hint ? h('div', { class: 'fgroup' }, h('label', { class: 'flabel' }, '안내 문구 (빈 칸에 흐리게 보여요)'),
        h('input', { class: 'inp', value: b.hint || '', maxlength: 80, placeholder: '예: 오늘 배운 것을 세 줄로', oninput: e => { b.hint = e.target.value; apply(250); } })) : null,
      h('div', { class: 'fgroup' }, h('label', { class: 'flabel' }, '크기 (칸)'),
        h('div', { class: 'steps' }, stepper('가로', 'w', 1, 4), stepper('세로', 'h', 1, MAX_H))),
      h('div', { class: 'fgroup' }, h('label', { class: 'flabel' }, '색'), swatches),
      b.type === 'text' ? h('div', { class: 'fgroup' }, toggleRow('지난 장의 이 칸 함께 보기', '예: ‘미래를 위한 노트’를 다음 날 다시 꺼내 보기', b.prev, v => { b.prev = v; apply(); })) : null,
      b.type === 'check' ? h('div', { class: 'fgroup' }, toggleRow('항목을 다음 날로 이어가기', '체크는 매일 새로 — 습관 체크에 좋아요', b.carry, v => { b.carry = v; apply(); })) : null,
      h('div', { class: 'fgroup' }, h('label', { class: 'flabel' }, '순서'),
        h('div', { class: 'row2' },
          h('button', { class: 'btn', type: 'button', onclick: () => move(-1) }, icon('left'), '앞으로'),
          h('button', { class: 'btn', type: 'button', onclick: () => move(1) }, '뒤로', icon('right')))),
      h('button', { class: 'btn del', type: 'button', onclick: del }, icon('trash'), '이 블록 삭제'),
      h('button', { class: 'btn primary block', type: 'button', onclick: () => s.close() }, '완료')),
  });
}
