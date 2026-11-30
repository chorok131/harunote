// 공용 UI: 상단/하단 바, 바텀시트, 확인창, 토스트, 사진 크게 보기

import { h, icon, $ } from './util.js';

export function setTop(...kids) {
  $('#top').replaceChildren(...kids.flat().filter(Boolean));
}
export function setBar(...kids) {
  const k = kids.flat().filter(Boolean);
  const bar = $('#bar');
  bar.replaceChildren(...k);
  bar.hidden = !k.length;
  document.body.classList.toggle('has-bar', k.length > 0);
}
export function go(hash) {
  const cur = location.hash || '#/';
  if (cur === hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = hash;
}
export const backBtn = (to = '#/') =>
  h('button', { class: 'icon-btn', 'aria-label': '뒤로', onclick: () => go(to) }, icon('back'));

let locks = 0;
function lock(on) {
  locks = Math.max(0, locks + (on ? 1 : -1));
  document.documentElement.classList.toggle('lock', locks > 0);
}

export function sheet({ title, body, onClose }) {
  const scrim = h('div', { class: 'scrim' });
  const panel = h('div', { class: 'sheet-p', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'grabber' }),
    h('div', { class: 'sheet-h' },
      h('b', {}, title),
      h('button', { class: 'icon-btn', 'aria-label': '닫기', onclick: () => close() }, icon('x'))),
    body);
  let closed = false;
  const onKey = e => { if (e.key === 'Escape') close(); };
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    scrim.classList.remove('in');
    panel.classList.remove('in');
    lock(false);
    setTimeout(() => { scrim.remove(); panel.remove(); }, 280);
    onClose?.();
  }
  scrim.addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  document.body.append(scrim, panel);
  lock(true);
  panel.offsetHeight; // 시작 위치를 먼저 그리게
  scrim.classList.add('in');
  panel.classList.add('in');
  return { close, panel };
}

export function confirmBox({ title, text, ok = '확인', cancel = '취소', danger = false }) {
  return new Promise(res => {
    let v = false;
    const s = sheet({
      title,
      onClose: () => res(v),
      body: h('div', { class: 'confirm' },
        text ? h('p', {}, text) : null,
        h('div', { class: 'row2' },
          h('button', { class: 'btn', onclick: () => s.close() }, cancel),
          h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => { v = true; s.close(); } }, ok))),
    });
  });
}

let tEl = null, tTimer = 0;
export function toast(msg, ms = 2200) {
  if (!tEl) { tEl = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(tEl); }
  tEl.textContent = msg;
  tEl.classList.add('in');
  clearTimeout(tTimer);
  tTimer = setTimeout(() => tEl.classList.remove('in'), ms);
}

export function lightbox(src, { onDelete } = {}) {
  if (!src) return;
  const el = h('div', { class: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': '사진 보기' },
    h('img', { src, alt: '' }),
    h('div', { class: 'lb-act' },
      onDelete ? h('button', {
        class: 'btn danger', onclick: async () => {
          if (await confirmBox({ title: '이 사진을 지울까요?', ok: '지우기', danger: true })) { close(); onDelete(); }
        },
      }, icon('trash'), '지우기') : null,
      h('button', { class: 'btn', onclick: () => close() }, '닫기')));
  el.addEventListener('click', e => { if (e.target === el || e.target.tagName === 'IMG') close(); });
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  document.body.append(el);
  lock(true);
  function close() { document.removeEventListener('keydown', onKey); el.remove(); lock(false); }
}

// 스위치 한 줄
export const toggleRow = (label, desc, on, onChange) =>
  h('label', { class: 'tog' },
    h('span', { class: 'tog-t' }, h('b', {}, label), desc ? h('small', {}, desc) : null),
    h('input', { type: 'checkbox', class: 'switch', checked: !!on, onchange: e => onChange(e.target.checked) }));
