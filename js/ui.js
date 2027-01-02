// Small pieces of page that the sheet and both portals build the same way.
// Classic script, loaded after select.js (addPickerCard styles its dropdown with enhanceSelect).
'use strict';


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

const tagHtml = (text, tone = '') => `<span class="tag ${tone}">${escapeHtml(text)}</span>`;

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

// ---------- A message in the status box, bottom right ----------
let toastTimer = null;
function showToast(msg, long) {
  const box = document.getElementById('statusToast');
  if (!box) return;
  document.getElementById('statusToastMsg').textContent = msg;
  box.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.add('hidden'), long ? 5000 : 2600);
}

// ---------- A small box that asks something: yes / no, or one line of text ----------
//   title, tag: for the red bar   message: text   body: HTML under it   ok, cancel: button text ('' for no cancel)
//   field: { label, value, readOnly, maxLength }   mustAnswer: only the buttons close it
// Resolves to true or false; with a field, to its text or null. undefined: it was closed without an answer.
let answerDialog = null;   // resolves the open one
const dialogIsOpen = () => Boolean(answerDialog);

function closeDialog(answer) {
  document.getElementById('dialog')?.remove();
  const resolve = answerDialog;
  answerDialog = null;
  resolve?.(answer);
}

function openDialog({ title, tag = '', message = '', body = '', field = null, ok = 'OK', cancel = 'CANCEL', mustAnswer = false }) {
  closeDialog();
  const dialog = document.createElement('div');
  dialog.id = 'dialog';
  dialog.className = 'modal';
  dialog.dataset.noAutosave = 'true';
  dialog.innerHTML = `<form class="panel modal-box is-narrow" role="dialog" aria-modal="true" aria-labelledby="dialogTitle">
      <div class="panel-bar"><h2 id="dialogTitle" class="panel-title">${escapeHtml(title)}</h2><span>${escapeHtml(tag)}</span></div>
      <div class="panel-body modal-body">
        ${message ? `<p>${escapeHtml(message)}</p>` : ''}${body}
        ${field ? `<label class="field"><span class="label">${escapeHtml(field.label)}</span><input id="dialogInput" type="text" value="${escapeHtml(field.value)}" maxlength="${field.maxLength || 80}"${field.readOnly ? ' readonly' : ''} autocomplete="off" class="input" /></label>` : ''}
      </div>
      <div class="modal-foot">
        ${cancel ? `<button type="button" id="dialogCancel" class="btn btn-grey">${escapeHtml(cancel)}</button>` : ''}
        <button type="submit" id="dialogOk" class="btn btn-red">${escapeHtml(ok)}</button>
      </div>
    </form>`;
  document.body.append(dialog);
  const input = dialog.querySelector('#dialogInput');
  const no = () => closeDialog(field ? null : false);
  dialog.querySelector('form').onsubmit = e => { e.preventDefault(); closeDialog(field ? input.value : true); };
  if (cancel) dialog.querySelector('#dialogCancel').onclick = no;
  if (!mustAnswer) {
    dialog.onclick = e => { if (e.target === dialog) no(); };
    dialog.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); no(); } };   // and not the pop-up under it
  }
  if (input) input.select();
  else dialog.querySelector('#dialogOk').focus();
  return new Promise(resolve => { answerDialog = resolve; });
}
