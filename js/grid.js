// 위젯 그리드: 4칸 너비, 정사각 칸. 블록은 w×h 칸을 차지하고 빈틈 없이 채워진다.
// mode: 'write'(오늘 장 쓰기) · 'edit'(레이아웃 편집: 끌어서 이동·크기 조절) · 'view'(읽기 전용)

import { h, icon, clamp } from './util.js';
import { TYPES, MAX_H } from './types.js';
import { blockBody } from './blocks.js';

const GAP = 10;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const inRect = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

// 순서를 바꾼 뒤 각 블록이 새 자리로 미끄러지게 (FLIP)
function flip(container, mutate) {
  const kids = [...container.children];
  const before = new Map(kids.map(k => [k, k.getBoundingClientRect()]));
  mutate();
  if (reduceMotion.matches) return;
  for (const k of kids) {
    const a = before.get(k), b = k.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    if (dx || dy) k.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
      { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}

const sizeOf = (el, b) => { el.style.gridColumn = `span ${b.w}`; el.style.gridRow = `span ${b.h}`; };

export function mountGrid(day, opt = {}) {
  const mode = opt.mode || 'view';
  const grid = h('div', { class: 'grid' });
  const cells = mode === 'edit' ? h('div', { class: 'cells', 'aria-hidden': 'true' }) : null;
  const wrap = h('div', { class: `grid-wrap m-${mode}` }, cells, grid);
  let suppressClick = false;
  const cellSize = () => (grid.clientWidth - GAP * 3) / 4;

  // 편집 모드: 뒤에 빈 칸 격자를 깔아 '칸'이 보이게
  const drawCells = () => {
    if (!cells || !grid.isConnected) return;
    const c = cellSize();
    const rows = Math.max(6, Math.round((grid.offsetHeight + GAP) / (c + GAP)) + 2);
    if (cells.childElementCount !== rows * 4) cells.replaceChildren(...Array.from({ length: rows * 4 }, () => h('i')));
  };
  if (cells) {
    wrap._ro = new ResizeObserver(drawCells); // 참조를 잡아둬야 GC되지 않는다
    wrap._ro.observe(grid);
    requestAnimationFrame(drawCells);
  }

  for (const b of day.blocks) grid.append(blockEl(b));

  function blockEl(b) {
    const T = TYPES[b.type] || TYPES.text;
    const meta = h('span', { class: 'blk-meta' });
    const showHead = b.title || mode === 'edit';
    const head = showHead ? h('header', { class: 'blk-h' },
      h('span', { class: 'blk-t' }, b.title || `${T.name} (제목 없음)`),
      meta,
      mode === 'write' && opt.onFocus
        ? h('button', { class: 'blk-x', type: 'button', 'aria-label': '크게 쓰기', onclick: () => opt.onFocus(b) }, icon('expand'))
        : null) : null;
    const body = blockBody(b, day, { editable: mode === 'write', onContent: opt.onContent, meta: t => { meta.textContent = t; } });
    const el = h('section', { class: `blk t-${b.type}`, 'data-id': b.id, 'data-color': b.color || 'none' }, head, body);
    sizeOf(el, b);

    if (mode === 'edit') {
      el.append(
        h('span', { class: 'size-badge' }, `${b.w}×${b.h}`),
        h('button', { class: 'h-move', type: 'button', 'aria-label': '끌어서 옮기기', onpointerdown: e => startMove(e, el, b) }, icon('grip', 'fill')),
        h('button', { class: 'h-size', type: 'button', 'aria-label': '끌어서 크기 조절', onpointerdown: e => startResize(e, el, b) }, icon('resize')));
      el.addEventListener('click', e => {
        if (suppressClick || e.target.closest('.h-move, .h-size')) return;
        opt.onTap?.(b);
      });
    }
    return el;
  }

  const afterDrag = () => { suppressClick = true; setTimeout(() => { suppressClick = false; }, 80); };

  // ── 끌어서 옮기기 ──
  function startMove(e, el, b) {
    if (e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    const r0 = el.getBoundingClientRect();
    const ghost = el.cloneNode(true);
    ghost.classList.add('ghost');
    Object.assign(ghost.style, { left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', height: r0.height + 'px' });
    document.body.append(ghost);
    el.classList.add('drag-src');
    const ox = e.clientX - r0.left, oy = e.clientY - r0.top;
    let px = e.clientX, py = e.clientY, last = null, lockUntil = 0, raf = 0, moved = false;

    const place = () => { ghost.style.transform = `translate(${px - ox - r0.left}px, ${py - oy - r0.top}px) scale(1.03)`; };
    const hit = () => {
      if (performance.now() < lockUntil) return;
      const t = [...grid.children].find(c => c !== el && inRect(c.getBoundingClientRect(), px, py));
      if (!t) { last = null; return; }
      if (t === last) return;
      last = t;
      const list = day.blocks;
      const from = list.indexOf(b), to = list.findIndex(x => x.id === t.dataset.id);
      if (from < 0 || to < 0) return;
      list.splice(from, 1);
      list.splice(to, 0, b);
      flip(grid, () => (from < to ? t.after(el) : t.before(el)));
      lockUntil = performance.now() + 200;
      moved = true;
    };
    const tick = () => { // 화면 끝에 가까우면 자동 스크롤
      const edge = 72;
      let dy = 0;
      if (py < edge) dy = -Math.ceil((edge - py) / 5);
      else if (py > innerHeight - edge) dy = Math.ceil((py - innerHeight + edge) / 5);
      if (dy) { scrollBy(0, dy); hit(); }
      raf = requestAnimationFrame(tick);
    };
    const mv = ev => { px = ev.clientX; py = ev.clientY; place(); hit(); };
    const up = () => {
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      cancelAnimationFrame(raf);
      const r = el.getBoundingClientRect();
      const end = () => { ghost.remove(); el.classList.remove('drag-src'); };
      if (reduceMotion.matches) end();
      else ghost.animate([{ transform: ghost.style.transform }, { transform: `translate(${r.left - r0.left}px, ${r.top - r0.top}px)` }],
        { duration: 170, easing: 'ease-out', fill: 'forwards' }).finished.then(end, end);
      if (moved) opt.onLayout?.();
      afterDrag();
    };
    addEventListener('pointermove', mv, { passive: true });
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    raf = requestAnimationFrame(tick);
    place();
  }

  // ── 끌어서 크기 조절 (칸 단위로 딱딱 맞춰짐) ──
  function startResize(e, el, b) {
    if (e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX, sy = e.clientY, w0 = b.w, h0 = b.h, step = cellSize() + GAP;
    const badge = el.querySelector('.size-badge');
    el.classList.add('resizing');
    const mv = ev => {
      const w = clamp(w0 + Math.round((ev.clientX - sx) / step), 1, 4);
      const hh = clamp(h0 + Math.round((ev.clientY - sy) / step), 1, MAX_H);
      if (w === b.w && hh === b.h) return;
      b.w = w; b.h = hh;
      badge.textContent = `${w}×${hh}`;
      flip(grid, () => sizeOf(el, b));
    };
    const up = () => {
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      el.classList.remove('resizing');
      if (b.w !== w0 || b.h !== h0) opt.onLayout?.();
      drawCells();
      afterDrag();
    };
    addEventListener('pointermove', mv, { passive: true });
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  return { el: wrap, grid };
}
