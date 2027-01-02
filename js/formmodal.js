// Shared popup form (character sheet and GM Portal): fields described as data, built into an in-page dialog.
// Needs escapeHtml, showToast and the shared dropdowns (select.js: enhanceAllSelects, closeAllCustomSelects).
//
// One class draws and runs every popup form. A popup is described by a
// definition object (below), so adding a field is one line of data.
//
// fields (in the order they appear):
//   { type: 'text' | 'number', id, label, value, placeholder, min, max, title, num }
//   { type: 'textarea', id, label, rows, placeholder }
//   { type: 'select', id, label, options: [[value, text], ...], value }
//   { type: 'checkbox', id, label }
//   { row: 'cols-3', fields: [...] }             side by side (forms.css: '' is two)
//   { group: 'css classes', id, fields: [...] }  a box around some fields
//   { type: 'extras', id, fieldsId }             slot for settings a baseline adds
//   { type: 'bonuses', title, lists: [ids], extra, buttons: [[text, onClick, title]] }   extra: kept on the lists as data-extra
//   { type: 'template', id }                     hand-written HTML kept in a <template>
// on any field:
//   key        name of the field in form.values()
//   keep       not put back to its default when the popup reopens
//   showIf     (values) => boolean
//   onChange   (form) => {}
//
// definition hooks: onReset(form), read(form), validate(data), store(data),
// refresh(data), savedMessage(data), onUpdate(form), onClose(form)
// open(ctx) keeps ctx on the form (form.ctx), for a popup that edits an existing item
// and, to list saved items with a delete button:
// savedTitle, saved() -> [[key, name]], inUse(key) -> boolean, remove(key, form)
class FormModal {
  static BOX = 'subpanel subpanel-body';   // a box around some fields


  constructor(def) {
    this.def = def;
    this.fields = [];       // every field with an id, for reset / values / events
    this.conditional = [];  // [element id, showIf]
    this.actions = [];      // bonus button handlers
    this.el = document.getElementById(def.id);
    this.el.innerHTML = this.build();
    this.el.addEventListener('change', e => {
      this.fields.find(f => f.id === e.target.id)?.onChange?.(this);
      this.update();
    });
    this.el.addEventListener('click', e => {
      const saved = e.target.closest('[data-saved]');
      if (saved) { this.clickSaved(saved.dataset.saved, saved.dataset.key); return; }
      const button = e.target.closest('[data-action]');
      if (!button) return;
      const { action } = button.dataset;
      if (action === 'save') this.save();
      else if (action === 'close') this.close();
      else this.actions[Number(action)]?.();
    });
  }

  // ----- building -----
  build() {
    const { title, saveLabel, fields, size } = this.def;   // size: 'narrow' or 'mid' (none: in between)
    return `<div class="panel modal-box${size ? ` is-${size}` : ''}">
      <div class="panel-bar"><span>${title}</span></div>
      <div class="panel-body modal-body">
        ${fields.map(f => this.render(f)).join('')}
        ${this.def.saved ? '<div class="saved-custom field hidden"></div>' : ''}
      </div>
      <div class="modal-foot">
        <button type="button" data-action="close" class="btn btn-grey">CANCEL</button>
        <button type="button" data-action="save" class="btn btn-red">${saveLabel}</button>
      </div>
    </div>`;
  }

  render(f) {
    const children = () => f.fields.map(c => this.render(c)).join('');
    if (f.row !== undefined) return `<div class="field-grid ${f.row}">${children()}</div>`;
    if (f.group !== undefined) {
      if (f.showIf) this.conditional.push([f.id, f.showIf]);
      const idAttr = f.id ? ` id="${f.id}"` : '';
      return `<div${idAttr} class="${f.showIf ? 'hidden ' : ''}${f.group}">${children()}</div>`;
    }
    if (f.id && f.type !== 'extras' && f.type !== 'template') this.fields.push(f);
    return this['render_' + f.type](f);
  }

  attrs(f, names) {
    return names.filter(n => f[n] !== undefined).map(n => ` ${n}="${escapeHtml(String(f[n]))}"`).join('');
  }
  labelled(f, control) {
    return `<div class="field${f.wrapClass ? ` ${f.wrapClass}` : ''}"><label for="${f.id}" class="label">${f.label}</label>${control}</div>`;
  }
  render_text(f) {
    return this.labelled(f, `<input id="${f.id}" type="text"${this.attrs(f, ['placeholder', 'value'])} class="input${f.num ? ' num' : ''}" />`);
  }
  render_number(f) {
    return this.labelled(f, `<input id="${f.id}" type="number"${this.attrs(f, ['min', 'max', 'placeholder', 'value', 'title'])} class="input num" />`);
  }
  render_textarea(f) {
    return this.labelled(f, `<textarea id="${f.id}"${this.attrs(f, ['rows', 'placeholder'])} class="input"></textarea>`);
  }
  render_select(f) {
    const options = (f.options || []).map(([v, t]) =>
      `<option value="${escapeHtml(v)}"${v === f.value ? ' selected' : ''}>${escapeHtml(t)}</option>`).join('');
    return this.labelled(f, `<select id="${f.id}" class="input">${options}</select>`);
  }
  render_checkbox(f) {
    return `<label class="check">
      <input id="${f.id}" type="checkbox" /><span>${f.label}</span></label>`;
  }
  render_extras(f) {
    this.extras = f;
    return `<div id="${f.id}" class="subpanel hidden">
      <div class="subpanel-bar"><span>Baseline mechanics</span></div>
      <div class="subpanel-body"><div id="${f.fieldsId}" class="field-grid"></div></div></div>`;
  }
  render_bonuses(f) {
    (this.bonusLists ||= []).push(...f.lists);
    const buttons = f.buttons.map(([text, onClick, title]) => {
      const n = this.actions.push(onClick) - 1;
      const tip = title ? ` title="${title}"` : '';
      return `<button type="button" data-action="${n}" class="btn btn-grey"${tip}>${text}</button>`;
    }).join('');
    return `<div class="subpanel">
      <div class="subpanel-bar"><span>${f.title}</span><div class="panel-actions">${buttons}</div></div>
      <div class="subpanel-body">${f.lists.map(id => `<div id="${id}" class="bonus-rows"${f.extra ? ` data-extra="${f.extra}"` : ''}></div>`).join('')}</div></div>`;
  }
  render_template(f) { return document.getElementById(f.id).innerHTML; }

  // ----- saved items -----
  renderSaved(asking = null) {
    const box = this.el.querySelector('.saved-custom');
    if (!box) return;
    const items = this.def.saved();
    box.classList.toggle('hidden', !items.length);
    const button = (act, key, cls, text, label) =>
      `<button type="button" data-saved="${act}" data-key="${escapeHtml(key)}" class="${cls}" aria-label="${escapeHtml(label)}">${text}</button>`;
    const rows = items.map(([key, name]) => {
      const confirm = key === asking;
      const warning = confirm && this.def.inUse(key)
        ? '<div class="line-note is-red">On your sheet. Deleting removes it there too.</div>' : '';
      const controls = confirm
        ? button('keep', key, 'btn btn-grey', 'CANCEL', `Cancel deleting ${name}`) + button('delete', key, 'btn btn-red', 'DELETE', `Delete ${name}`)
        : button('ask', key, 'btn-remove-x', '&times;', `Delete ${name}`);
      return `<div class="line"><div class="line-name">${escapeHtml(name)}${warning}</div>${controls}</div>`;
    }).join('');
    box.innerHTML = `<span class="label">${this.def.savedTitle}</span><div class="lines">${rows}</div>`;
  }
  clickSaved(act, key) {
    if (act !== 'delete') { this.renderSaved(act === 'ask' ? key : null); return; }
    const name = this.def.saved().find(([k]) => k === key)?.[1];
    if (name === undefined) return;
    this.def.remove(key, this);
    this.renderSaved();
  }

  // ----- using -----
  $(id) { return this.el.querySelector('#' + id); }
  text(id) { return String(this.$(id)?.value || '').trim(); }
  values() {
    const out = {};
    this.fields.filter(f => f.key).forEach(f => {
      out[f.key] = f.type === 'checkbox' ? this.$(f.id).checked : this.text(f.id);
    });
    return out;
  }
  // options for a select whose list is only known when the popup opens
  setOptions(id, options) {
    this.$(id).innerHTML = options.map(([v, t]) => `<option value="${escapeHtml(v)}">${escapeHtml(t)}</option>`).join('');
  }
  // show or hide the parts that depend on other fields
  update() {
    const values = this.values();
    this.conditional.forEach(([id, showIf]) => this.$(id).classList.toggle('hidden', !showIf(values)));
    this.def.onUpdate?.(this);
  }
  clearBonuses() {
    (this.bonusLists || []).forEach(id => { this.$(id).innerHTML = ''; });
  }
  showExtras(html) {
    const fields = this.$(this.extras.fieldsId);
    fields.innerHTML = html;
    enhanceAllSelects(fields);
    this.$(this.extras.id).classList.remove('hidden');
  }
  clearExtras() {
    if (!this.extras) return;
    this.$(this.extras.id).classList.add('hidden');
    this.$(this.extras.fieldsId).innerHTML = '';
  }
  reset() {
    this.fields.filter(f => !f.keep).forEach(f => {
      const input = this.$(f.id);
      if (f.type === 'checkbox') input.checked = false;
      else input.value = f.value ?? (f.type === 'select' ? f.options?.[0]?.[0] ?? '' : '');
    });
    this.clearBonuses();
    this.clearExtras();
    this.def.onReset?.(this);
    this.update();
    this.renderSaved();
  }
  open(ctx = null) {
    this.ctx = ctx;
    this.reset();
    enhanceAllSelects(this.el);
    this.el.classList.remove('hidden');
  }
  close() {
    closeAllCustomSelects();
    this.el.classList.add('hidden');
    this.def.onClose?.(this);
  }
  save() {
    const data = this.def.read(this);
    const error = this.def.validate(data);
    if (error) { showToast(error); return; }
    this.def.store(data);
    this.def.refresh(data);
    this.close();
  }
}
window.FormModal = FormModal;
