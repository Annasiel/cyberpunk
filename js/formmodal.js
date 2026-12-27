// Shared popup form (character sheet and GM Portal): fields described as data, built into an in-page dialog.
// Needs escapeHtml, showToast and the shared dropdowns (select.js: enhanceAllSelects, closeAllCustomSelects).
//
// One class draws and runs every popup form. A popup is described by a
// definition object (below), so adding a field is one line of data.
//
// fields (in the order they appear):
//   { type: 'text' | 'number', id, label, value, placeholder, min, max, title }
//   { type: 'textarea', id, label, rows, placeholder }
//   { type: 'select', id, label, options: [[value, text], ...], value }
//   { type: 'checkbox', id, label }
//   { row: 'grid-cols-...', fields: [...] }      side by side
//   { group: 'css classes', id, fields: [...] }  a box around some fields
//   { type: 'extras', id, fieldsId, class }      slot for settings a baseline adds
//   { type: 'bonuses', title, tone, lists: [ids], buttons: [[text, onClick, title]] }
//   { type: 'template', id }                     hand-written HTML kept in a <template>
// on any field:
//   key        name of the field in form.values()
//   keep       not put back to its default when the popup reopens
//   showIf     (values) => boolean
//   onChange   (form) => {}
//
// definition hooks: onReset(form), read(form), validate(data), store(data),
// refresh(data), savedMessage(data), onUpdate(form)
// open(ctx) keeps ctx on the form (form.ctx), for a popup that edits an existing item
// and, to list saved items with a delete button:
// savedTitle, saved() -> [[key, name]], inUse(key) -> boolean, remove(key, form)
class FormModal {
  static BOX = 'border border-gray-300 bg-netred-subpanel p-2';
  static LABEL = 'block text-[11px] font-black uppercase text-netred-ink mb-1';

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
    const { title, saveLabel, width = 'max-w-lg', scroll = true, fields } = this.def;
    return `<div class="red-box ${width} w-full shadow-[8px_8px_0px_rgba(0,0,0,0.6)]${scroll ? ' max-h-[90vh] overflow-y-auto' : ''}">
      <div class="section-bar"><span>${title}</span></div>
      <div class="p-4 space-y-3 text-[13px]">
        ${fields.map(f => this.render(f)).join('')}
        <div class="flex justify-end gap-2 pt-2 border-t border-gray-300">
          <button type="button" data-action="close" class="btn-outline">CANCEL</button>
          <button type="button" data-action="save" class="btn-red">${saveLabel}</button>
        </div>
        ${this.def.saved ? '<div class="saved-custom hidden"></div>' : ''}
      </div>
    </div>`;
  }

  render(f) {
    const children = () => f.fields.map(c => this.render(c)).join('');
    if (f.row) return `<div class="grid ${f.row} gap-2.5">${children()}</div>`;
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
    const wrap = f.wrapClass ? ` class="${f.wrapClass}"` : '';
    return `<div${wrap}><label for="${f.id}" class="${FormModal.LABEL}">${f.label}</label>${control}</div>`;
  }
  render_text(f) {
    return this.labelled(f, `<input id="${f.id}" type="text"${this.attrs(f, ['placeholder', 'value'])} class="field-input" />`);
  }
  render_number(f) {
    return this.labelled(f, `<input id="${f.id}" type="number"${this.attrs(f, ['min', 'max', 'placeholder', 'value', 'title'])} class="field-input text-center font-bold" />`);
  }
  render_textarea(f) {
    return this.labelled(f, `<textarea id="${f.id}"${this.attrs(f, ['rows', 'placeholder'])} class="field-input resize-y"></textarea>`);
  }
  render_select(f) {
    const options = (f.options || []).map(([v, t]) =>
      `<option value="${escapeHtml(v)}"${v === f.value ? ' selected' : ''}>${escapeHtml(t)}</option>`).join('');
    return this.labelled(f, `<select id="${f.id}" class="field-input">${options}</select>`);
  }
  render_checkbox(f) {
    return `<label class="flex items-center gap-2 cursor-pointer font-bold text-[11px] uppercase">
      <input id="${f.id}" type="checkbox" class="accent-netred-crimson" /><span>${f.label}</span></label>`;
  }
  render_extras(f) {
    this.extras = f;
    return `<div id="${f.id}" class="hidden border border-netred-crimson bg-netred-tint p-2 ${f.class}">
      <div class="text-[11px] font-black uppercase text-netred-crimson">BASELINE SPECIAL MECHANIC PARAMETERS</div>
      <div id="${f.fieldsId}" class="grid grid-cols-1 sm:grid-cols-2 gap-2"></div></div>`;
  }
  render_bonuses(f) {
    (this.bonusLists ||= []).push(...f.lists);
    const buttons = f.buttons.map(([text, onClick, title]) => {
      const n = this.actions.push(onClick) - 1;
      const tip = title ? ` title="${title}"` : '';
      return `<button type="button" data-action="${n}" class="btn-dark py-0.5 text-[11px]"${tip}>${text}</button>`;
    }).join('');
    return `<div class="${FormModal.BOX} space-y-1.5">
      <div class="flex items-center justify-between flex-wrap gap-1">
        <span class="text-[11px] font-black uppercase ${f.tone || 'text-netred-crimson'}">${f.title}</span>
        <div class="flex items-center gap-1">${buttons}</div>
      </div>
      ${f.lists.map(id => `<div id="${id}" class="space-y-1"></div>`).join('')}</div>`;
  }
  render_template(f) { return document.getElementById(f.id).innerHTML; }

  // ----- saved items -----
  renderSaved(asking = null) {
    const box = this.el.querySelector('.saved-custom');
    if (!box) return;
    const items = this.def.saved();
    box.classList.toggle('hidden', !items.length);
    const button = (act, key, cls, text, label) =>
      `<button type="button" data-saved="${act}" data-key="${escapeHtml(key)}" class="${cls} shrink-0" aria-label="${escapeHtml(label)}">${text}</button>`;
    box.innerHTML = `<div class="saved-title">${this.def.savedTitle}</div>` + items.map(([key, name]) => {
      const confirm = key === asking;
      const warning = confirm && this.def.inUse(key)
        ? '<span class="saved-warning">On your sheet. Deleting removes it there too.</span>' : '';
      const controls = confirm
        ? button('keep', key, 'btn-outline', 'CANCEL', `Cancel deleting ${name}`) + button('delete', key, 'btn-red', 'DELETE', `Delete ${name}`)
        : button('ask', key, 'btn-remove-x', '&times;', `Delete ${name}`);
      return `<div class="saved-row"><span class="saved-name">${escapeHtml(name)}${warning}</span>${controls}</div>`;
    }).join('');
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
