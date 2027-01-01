// Small pieces of page that the sheet and both portals build the same way.
// Classic script, loaded after select.js (addPickerCard styles its dropdown with enhanceSelect).
'use strict';

// text someone typed, made safe to put in HTML
function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const optionHtml = (value, text, selected) => `<option value="${escapeHtml(value)}"${selected ? ' selected' : ''}>${escapeHtml(text)}</option>`;

// A box with a black title bar. meta: small text at the right of the bar; actions: buttons after it.
function boxHtml(title, inner, meta = '', actions = '') {
  const note = meta ? `<span class="subpanel-meta">${meta}</span>` : '';
  const right = actions ? `<div class="panel-actions">${note}${actions}</div>` : note;
  return `<div class="subpanel"><div class="subpanel-bar"><span>${title}</span>${right}</div><div class="subpanel-body">${inner}</div></div>`;
}

// A card whose title is a dropdown: roles, martial arts forms, critical injuries.
//   what: 'Role' (names the dropdown and its blank choice)   options: <option>s, without the blank one
//   onPick(value), onRemove() (none: no ×)   bar: HTML or elements beside the title   body: HTML, '' for just the bar
function addPickerCard(list, { what, options, onPick, onRemove, bar = [], body = '' }) {
  const card = document.createElement('div');
  card.className = 'subpanel';
  const head = document.createElement('div');
  head.className = 'subpanel-bar is-picker';
  const select = document.createElement('select');
  select.className = 'input';
  select.setAttribute('aria-label', what);
  select.innerHTML = `<option value="">— Select ${what} —</option>${options}`;
  select.onchange = () => onPick(select.value);
  head.append(select);
  bar.forEach(part => (typeof part === 'string' ? head.insertAdjacentHTML('beforeend', part) : head.append(part)));
  if (onRemove) {
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'card-x no-print';
    x.textContent = '×';
    x.title = `Remove ${what.toLowerCase()}`;
    x.setAttribute('aria-label', x.title);
    x.onclick = onRemove;
    head.append(x);
  }
  card.append(head);
  if (body) card.insertAdjacentHTML('beforeend', `<div class="subpanel-body">${body}</div>`);
  list.append(card);
  enhanceSelect(select);
}
