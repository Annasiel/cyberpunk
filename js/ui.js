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

// −, a field, +
const stepperHtml = (what, minus, field, plus) => `<span class="stepper">
    <button type="button" class="step-btn no-print" onclick="${minus}" aria-label="Decrease ${what}">−</button>${field}<button type="button" class="step-btn is-plus no-print" onclick="${plus}" aria-label="Increase ${what}">+</button>
  </span>`;

// A table of things you own, one row each. cols: [name, heading]; rows: arrays of [name, cell HTML, columns it covers].
// On phones each row folds up: see .table.folds in sheet.css.
function listTableHtml(kind, cols, rows) {
  const cell = ([name, html, span]) => `<td data-col="${name}"${span ? ` colspan="${span}"` : ''}>${html}</td>`;
  return `<table class="table folds ${kind}">
    <thead><tr>${cols.map(([name, heading]) => `<th scope="col" data-col="${name}">${heading}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map(cell).join('')}</tr>`).join('')}</tbody></table>`;
}
const removeRowHtml = (call, what) => `<button type="button" onclick="${call}" class="btn-remove-x no-print" title="Remove" aria-label="Remove ${what}">×</button>`;

// One thing in a list, with its tags and description, then what you can do about it: programs, vehicle upgrades.
//   actions: buttons, the × last   attrs: more attributes for the row
const entryHtml = ({ name, tags = '', text = '', actions = '', kind = '', attrs = '' }) => `<li class="line entry ${kind}" ${attrs}>
    <div class="entry-text"><div class="tags"><b class="line-name">${escapeHtml(name)}</b>${tags}</div>${text ? `<p class="read-text">${text}</p>` : ''}</div>
    ${actions}</li>`;
// a small number box with its name under it
const vitalHtml = (name, inner) => `<div class="vital"><span>${name}</span>${inner}</div>`;

// A card whose title is a dropdown: roles, martial arts forms, critical injuries, drugs, tech gear, ACPAs,
// cyberdecks, team members, vehicles.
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
  return card;
}
