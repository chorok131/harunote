// 블록 안쪽 그리기: 글 · 체크리스트 · 사진 · 스크랩 · 기분
// editable=true 면 오늘 장(바로 입력), false 면 읽기 전용(지난 장, 덮기 전 마지막 보기)

import { h, icon, uid, host, safeUrl, normalizeUrl, fmtDate, addDays } from './util.js';
import { saveDay, imageURL, addImage, removeImage, prevBlockData } from './store.js';
import { MOODS } from './types.js';
import { lightbox, toast } from './ui.js';

export function blockBody(b, day, opt = {}) {
  const wrap = h('div', { class: 'blk-b' });
  const editable = !!opt.editable;
  const data = editable ? (day.data[b.id] ||= {}) : (day.data[b.id] || {});
  const ctx = {
    block: b, day, data, editable,
    save() { saveDay(day); opt.onContent?.(); },
    set(patch) { Object.assign(data, patch); ctx.save(); },
    meta(t) { opt.meta?.(t); },
    rerender() { wrap.replaceChildren((R[b.type] || R.text)(ctx)); },
  };
  ctx.rerender();
  return wrap;
}

const isEnter = e => e.key === 'Enter' && !e.isComposing && e.keyCode !== 229; // 한글 조합 중 Enter 무시

const R = {};

// ── 글 ──────────────────────────────────────────
R.text = ctx => {
  const { block: b, data, editable } = ctx;
  const out = h('div', { class: 'b-text' });
  if (editable && b.prev) {
    const p = prevBlockData(ctx.day.date, b.id);
    if (p) out.append(h('details', { class: 'prev' },
      h('summary', {}, p.date === addDays(ctx.day.date, -1) ? '어제의 내가 남긴 말' : `${fmtDate(p.date, false)}의 내가 남긴 말`),
      h('div', { class: 'prev-t' }, p.data.text)));
  }
  out.append(editable
    ? h('textarea', {
        class: 'ta', value: data.text || '', placeholder: b.hint || '여기에 적어보세요',
        'aria-label': b.title || '메모', oninput: e => ctx.set({ text: e.target.value }),
      })
    : h('div', { class: 'ta ro' }, data.text || ''));
  return out;
};

// ── 체크리스트 ───────────────────────────────────
R.check = ctx => {
  const { data, editable } = ctx;
  const items = editable ? (data.items ||= []) : (data.items || []);
  const ul = h('ul', { class: 'chk' });
  const count = () => {
    const real = items.filter(i => i.text.trim());
    ctx.meta(real.length ? `${real.filter(i => i.done).length}/${real.length}` : '');
  };
  const row = it => {
    const li = h('li', { class: it.done ? 'done' : '' });
    const box = h('button', {
      class: 'cb', type: 'button', 'aria-label': '완료 표시', 'aria-pressed': String(!!it.done), disabled: !editable,
      onclick: () => {
        it.done = !it.done;
        li.classList.toggle('done', it.done);
        box.setAttribute('aria-pressed', String(it.done));
        count(); ctx.save();
      },
    }, h('span', { class: 'box' }, icon('check')));
    const txt = editable
      ? h('input', {
          class: 'ci', value: it.text, placeholder: '항목', enterkeyhint: 'next',
          oninput: e => { it.text = e.target.value; delete it.carried; count(); ctx.save(); },
          onkeydown: e => onKey(e, it),
        })
      : h('span', { class: 'ci' }, it.text);
    li.append(box, txt);
    return li;
  };
  const draw = focusId => {
    ul.replaceChildren(...items.map(row));
    count();
    if (focusId) ul.children[items.findIndex(x => x.id === focusId)]?.querySelector('input')?.focus();
  };
  const addAfter = it => {
    const n = { id: uid(), text: '', done: false };
    items.splice(it ? items.indexOf(it) + 1 : items.length, 0, n);
    ctx.save(); draw(n.id);
  };
  function onKey(e, it) {
    if (isEnter(e)) { e.preventDefault(); addAfter(it); }
    else if (e.key === 'Backspace' && !e.target.value && items.length > 1) {
      e.preventDefault();
      const i = items.indexOf(it);
      items.splice(i, 1);
      ctx.save(); draw(items[Math.max(0, i - 1)]?.id);
    }
  }
  draw();
  const wrap = h('div', { class: 'b-check' }, ul);
  if (editable) wrap.append(h('button', { class: 'chk-add', type: 'button', onclick: () => addAfter(null) }, icon('plus'), '항목 추가'));
  return wrap;
};

// ── 사진 ─────────────────────────────────────────
R.photo = ctx => {
  const { block: b, data, editable } = ctx;
  const imgs = editable ? (data.images ||= []) : (data.images || []);
  const wrap = h('div', { class: 'b-photo' });
  const file = editable ? h('input', {
    type: 'file', accept: 'image/*', multiple: true, hidden: true,
    onchange: async e => {
      const files = [...e.target.files].slice(0, 4 - imgs.length);
      if (!files.length) return;
      toast('사진 담는 중…', 1200);
      for (const f of files) imgs.push(await addImage(f));
      ctx.save(); ctx.rerender();
    },
  }) : null;

  if (imgs.length) {
    const g = h('div', { class: `ph-grid n${Math.min(imgs.length, 4)}` });
    for (const id of imgs) {
      const im = h('img', { alt: '', draggable: 'false' });
      imageURL(id).then(u => { if (u) im.src = u; });
      g.append(h('button', {
        class: 'ph', type: 'button', 'aria-label': '사진 크게 보기',
        onclick: () => lightbox(im.src, editable ? {
          onDelete: async () => { imgs.splice(imgs.indexOf(id), 1); await removeImage(id); ctx.save(); ctx.rerender(); },
        } : {}),
      }, im));
    }
    if (editable && imgs.length < 4) g.append(h('button', { class: 'ph-more', type: 'button', 'aria-label': '사진 추가', onclick: () => file.click() }, icon('plus')));
    wrap.append(g);
  } else if (editable) {
    wrap.append(h('button', { class: 'ph-add', type: 'button', onclick: () => file.click() }, icon('image'), h('span', {}, '사진 추가')));
  } else {
    wrap.append(h('div', { class: 'ph-empty' }));
  }
  if (editable) {
    wrap.append(file);
    if (b.h >= 2) wrap.append(h('input', { class: 'fld cap', value: data.caption || '', placeholder: '한 줄 설명', oninput: e => ctx.set({ caption: e.target.value }) }));
  } else if (data.caption) wrap.append(h('div', { class: 'cap ro' }, data.caption));
  return wrap;
};

// ── 스크랩 (링크 + 소감) ──────────────────────────
R.link = ctx => {
  const { block: b, data, editable } = ctx;
  const wrap = h('div', { class: 'b-link' });
  const url = safeUrl(data.url);
  if (!url && editable) {
    const inp = h('input', { class: 'fld', type: 'url', inputmode: 'url', placeholder: '링크 붙여넣기', enterkeyhint: 'done', 'aria-label': '링크' });
    const commit = loud => {
      const u = normalizeUrl(inp.value);
      if (!u) { if (loud && inp.value.trim()) toast('링크 형식이 아니에요'); return; }
      ctx.set({ url: u }); ctx.rerender();
    };
    inp.addEventListener('paste', () => setTimeout(() => commit(false), 0));
    inp.addEventListener('change', () => commit(false));
    wrap.append(h('form', { class: 'ln-in', onsubmit: e => { e.preventDefault(); commit(true); } },
      icon('link'), inp, h('button', { class: 'btn small', type: 'submit' }, '담기')));
  } else if (url) {
    wrap.append(h('div', { class: 'ln-row' },
      h('a', { class: 'ln-card', href: url, target: '_blank', rel: 'noopener noreferrer' },
        h('span', { class: 'ln-dom' }, host(url)), h('span', { class: 'ln-url' }, url)),
      editable ? h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': '링크 지우기', onclick: () => { ctx.set({ url: '' }); ctx.rerender(); } }, icon('x')) : null));
  }
  if (editable) {
    wrap.append(
      h('input', { class: 'fld', value: data.title || '', placeholder: '무엇을 담았나요? (제목)', oninput: e => ctx.set({ title: e.target.value }) }),
      h('textarea', { class: 'ta sm', value: data.note || '', placeholder: b.hint || '소감 한 줄', oninput: e => ctx.set({ note: e.target.value }) }));
  } else {
    if (data.title) wrap.append(h('b', { class: 'ln-t' }, data.title));
    if (data.note) wrap.append(h('div', { class: 'ln-note' }, data.note));
  }
  return wrap;
};

// ── 기분 ─────────────────────────────────────────
R.mood = ctx => {
  const { block: b, data, editable } = ctx;
  const row = h('div', { class: 'moods', role: 'radiogroup', 'aria-label': b.title || '기분' });
  const draw = () => {
    [...row.children].forEach((x, i) => {
      const on = data.value === MOODS[i].v;
      x.classList.toggle('on', on);
      x.setAttribute('aria-checked', String(on));
    });
    ctx.meta(MOODS.find(m => m.v === data.value)?.t || '');
  };
  for (const m of MOODS) {
    row.append(h('button', {
      type: 'button', role: 'radio', 'aria-label': m.t, title: m.t, disabled: !editable,
      onclick: () => { ctx.set({ value: data.value === m.v ? null : m.v }); draw(); },
    }, m.e));
  }
  draw();
  const wrap = h('div', { class: 'b-mood' }, row);
  if (b.h >= 2) {
    if (editable) wrap.append(h('input', { class: 'fld', value: data.note || '', placeholder: '한 줄 메모', oninput: e => ctx.set({ note: e.target.value }) }));
    else if (data.note) wrap.append(h('div', { class: 'mood-n' }, data.note));
  }
  return wrap;
};
