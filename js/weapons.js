// Weapons shared by the character sheet and the GM Portal's Library: firing modes, the read-only weapon card and the
// Edit Weapon popup. Weapons are stored in the sheet's shape:
//   { name, skillId, type, quality, rangeTable, exotic, halfSp, noCrit, noAblate, nonLethal, battery (RELOAD is free), dmg, rof, mod, magMax, magCurr, attachments: [{ id, choice }],
//     modeName, modes: [{ name, skillId, dmg, rof, rounds, mult, autoType, own, magMax }], mode, desc }
// Library weapons also keep a caliber (what an NPC loads) and combat (what the server fires an NPC's copy with).
// Needs combat.js (CPCombat), catalog.js (WEAPON_SKILL_IDS), formmodal.js and the page's escapeHtml / showToast.
(function () {
  'use strict';
  const C = window.CPCombat;

  // ---------- Firing modes ----------
  // The weapon's own fields are its first mode; extra modes live in weapon.modes.
  // A mode draws from the weapon's magazine unless it has its own (mode.own).
  const MODE_PRESETS = {
    autofire: { name: 'Auto', skillId: 'autofire', dmg: '2d6', mult: 3, rof: 1, rounds: 10 },
    suppressive: { name: 'Suppressive', skillId: 'autofire', dmg: '\u2014', rof: 1, rounds: 10 },
    single: { name: 'Single', rounds: 1 },
    custom: { name: 'Custom' }
  };
  const weaponModes = w => [w, ...(Array.isArray(w.modes) ? w.modes : [])];
  const activeMode = w => weaponModes(w)[Number(w.mode) || 0] || w;
  function magOf(w) { const m = activeMode(w); return m !== w && m.own ? m : w; }
  const roundsPerShot = m => Number(m.rounds) > 0 ? Number(m.rounds) : (m.skillId === 'autofire' ? 10 : 1);
  function modeLabel(w, i) {
    const base = n => {
      if (n === 0) return w.modeName || 'Single';
      const name = w.modes[n - 1].name || `Mode ${n + 1}`;
      return name === 'Autofire' ? 'Auto' : name; // name used by earlier saves
    };
    // number repeats so two tabs of the same type can be told apart
    const label = base(i);
    let earlier = 0;
    for (let n = 0; n < i; n++) if (base(n) === label) earlier++;
    return earlier ? `${label} ${earlier + 1}` : label;
  }
  // autofire multiplies its damage by how far you beat the DV, up to this number
  // Autofire rolls 2d6 whatever the weapon, times what it beat the DV or Evasion by (up to the weapon's multiplier)
  const AUTOFIRE_DMG = '2d6';
  const hasMultiplier = m => m.skillId === 'autofire' && String(m.dmg || '').trim() !== '\u2014';
  const multiplierOf = m => Number(m.mult) > 0 ? Number(m.mult) : 3;
  // a new Autofire mode's multiplier by the weapon's type: Assault Rifles and Machine Guns 4, the rest 3 (an Excellent weapon's Autosear 4)
  const autoMultOf = w => ['assault_rifle', 'machine_gun'].includes(w.type) ? 4 : 3;
  // the Autofire an autofire mode fires on (its own pick, else the weapon type's)
  const modeAutoType = (w, md) => (md && md.autoType) || C.weaponType(w.type)?.auto || 'SMG';

  // ---------- Melee ----------
  const MELEE_KINDS = { melee_weapon: 'weapon', brawling: 'brawling' };
  // any Martial Arts form (martial_arts_<form>), or the old single skill
  const meleeKind = skillId => MELEE_KINDS[skillId] || (/^martial_arts(_|$)/.test(String(skillId || '')) ? 'martial' : null);
  // HALF SP: a weapon's own switch; until it's set, on for melee weapons and Martial Arts
  const halfSpByDefault = skillId => ['weapon', 'martial'].includes(meleeKind(skillId));
  const weaponHalfSp = w => typeof w.halfSp === 'boolean' ? w.halfSp : halfSpByDefault(activeMode(w).skillId);

  // ---------- Skills and calibers ----------
  const SKILL_NAMES = { handgun: 'Handgun', shoulder_arms: 'Shoulder Arms', heavy_weapons: 'Heavy Weapons', autofire: 'Autofire',
    archery: 'Archery', athletics: 'Athletics', melee_weapon: 'Melee Weapon', brawling: 'Brawling', martial_arts: 'Martial Arts' };
  // the skills a library weapon can use (a character's Martial Arts forms are theirs, so not here)
  const LIBRARY_SKILLS = (typeof WEAPON_SKILL_IDS !== 'undefined' ? WEAPON_SKILL_IDS : Object.keys(SKILL_NAMES)).filter(id => id !== 'martial_arts').map(id => [id, SKILL_NAMES[id] || id]);
  // the round each type loads by default (an NPC's copy picks its ammo type from it)
  const CALIBER_BY_TYPE = { medium_pistol: 'Medium Pistol', heavy_pistol: 'Heavy Pistol', vh_pistol: 'Very Heavy Pistol', smg: 'Medium Pistol',
    heavy_smg: 'Heavy Pistol', shotgun: 'Shotgun Slug', assault_rifle: 'Rifle', sniper_rifle: 'Rifle', machine_gun: 'Rifle', bow: 'Arrow',
    crossbow: 'Arrow', grenade_launcher: 'Grenade', rocket_launcher: 'Rocket', thrown_grenade: 'Grenade' };

  // Library filter tabs: which weapon types each covers ('melee' is by skill)
  const LIBRARY_GROUPS = [
    ['pistols', 'Pistols', ['medium_pistol', 'heavy_pistol', 'vh_pistol']],
    ['smgs', 'SMGs', ['smg', 'heavy_smg']],
    ['shotguns', 'Shotguns', ['shotgun']],
    ['rifles', 'Rifles', ['assault_rifle', 'sniper_rifle']],
    ['bows', 'Bows', ['bow', 'crossbow']],
    ['heavy', 'Heavy', ['grenade_launcher', 'rocket_launcher', 'thrown_grenade', 'machine_gun']],
    ['melee', 'Melee', []]
  ];
  function groupOf(w) {
    if (meleeKind(w.skillId)) return 'melee';
    const g = LIBRARY_GROUPS.find(x => x[2].includes(w.type));
    return g ? g[0] : 'other';
  }

  // what the server fires an NPC's copy of a library weapon with (npc_weapons): range table, ATK bonus, Autofire type,
  // damage with attachments. An NPC's Smartgun Link counts when the NPC is set as linked (its own copy).
  function combatOf(w) {
    const fc = C.weaponCombat(w, false);
    return { table: fc.table, atk: fc.atk + (Number(w.mod) || 0), atkFar: fc.atkFar, seeThrough: fc.seeThrough, autoType: fc.autoType,
             dmg: C.attachmentDamage(w, w.dmg) };
  }

  // a weapon's special rules: [form field, property, card tag]
  const TRAITS = [['wNoCrit', 'noCrit', 'No crits'], ['wNoAblate', 'noAblate', 'No ablation'], ['wNonLethal', 'nonLethal', 'Non-lethal']];

  // ---------- The read-only card ----------
  // o: skillName(id) -> text, linked (smartgun: true or false, none when nobody holds it), head (buttons after the name), atk (ATK tile's inside, or none),
  //    magId (id on the MAG count), capacity (MAG shows the magazine's size, not what's loaded), tab(n) -> the attributes of mode tab n (none: tabs only show), ammo (the ammo row's inside),
  //    foot (sections after the rest)
  function cardHtml(w, o = {}) {
    const m = activeMode(w);
    const mag = magOf(w);
    const modes = weaponModes(w);
    const at = modes.indexOf(m);
    const fc = C.weaponCombat(w, Boolean(o.linked));
    const skill = o.skillName ? o.skillName(m.skillId) : (SKILL_NAMES[m.skillId] || '');
    const melee = Boolean(meleeKind(m.skillId));
    const tag = (text, tone = '') => `<span class="tag${tone === 'good' ? ' tag-green' : tone === 'bad' ? ' tag-red' : ''}">${escapeHtml(text)}</span>`;   // grey: fact, green: good, red: bad
    const tags = [
      C.weaponType(w.type) && tag(C.weaponType(w.type).label),
      skill && tag(skill),
      w.quality === 'poor' && tag('Poor', 'bad'),
      w.quality === 'excellent' && tag('Excellent', 'good'),
      w.exotic && tag('Exotic'),
      ...TRAITS.map(([, key, text]) => w[key] && tag(text)),
      w.cwSource && tag(`Cyberware: ${w.cwSource}`),
      ...(o.tags || []).map(t => tag(t))
    ].filter(Boolean).join('');
    const tile = (label, inner) => `<div class="wpn-stat"><span class="wpn-label">${label}</span><span class="wpn-val">${inner}</span></div>`;
    const dmg = hasMultiplier(m) ? AUTOFIRE_DMG : (C.attachmentDamage(w, m.dmg) || '\u2014');   // Autofire: always 2d6 × the margin
    const magText = `${o.capacity ? '' : `${Number(mag.magCurr) || 0}/`}${Number(mag.magMax) || 0}`;
    const hasMag = Number(mag.magMax) > 0;
    const stats = [
      o.atk != null && tile('ATK', o.atk),
      tile('DMG', escapeHtml(String(dmg))),
      hasMultiplier(m) && tile('\u00d7 MAX', escapeHtml(String(multiplierOf(m)))),
      tile('ROF', String(Number(m.rof) || 1)),
      hasMag && tile('MAG', `<span${o.magId ? ` id="${o.magId}"` : ''}>${magText}</span>`)
    ].filter(Boolean);
    const tabs = modes.length < 2 ? '' : modes.map((_, n) => o.tab
      ? `<button type="button" ${o.tab(n)} class="btn ${n === at ? 'btn-red' : 'btn-grey'}" aria-pressed="${n === at}">${escapeHtml(modeLabel(w, n))}</button>`
      : `<span class="btn ${n === at ? 'btn-red' : 'btn-grey'}">${escapeHtml(modeLabel(w, n))}</span>`).join('');
    // the DV at each distance band: Autofire on its own table, Single Shots on the weapon's range table
    const autoTable = hasMultiplier(m) ? modeAutoType(w, m) : null;
    const table = autoTable ? C.AUTOFIRE_DV[autoTable] : (fc.table ? C.SINGLE_DV[fc.table] : null);
    // every band gets a cell: Autofire reaches 100 m/yds, so the rest are out of range
    const dvs = table ? C.RANGE_BANDS.map((_, k) => table[k] ?? null) : null;
    const title = (text, side = '') => `<div class="wpn-sub"><span class="sub-title">${text}</span>${side}</div>`;
    const rangeDv = melee ? '' : `${title('Range DV', `<span class="wpn-table${dvs ? '' : ' is-unset'}">${dvs ? escapeHtml(autoTable ? `${autoTable} Autofire` : fc.table) : 'Not set'}</span>`)}
          ${dvs ? `<div class="wpn-dv">${dvs.map((_, k) => `<span>${C.RANGE_BANDS[k]}</span>`).join('')}${dvs.map(dv => `<b>${dv == null ? '\u2014' : dv}</b>`).join('')}</div>` : ''}`;
    const fitted = (Array.isArray(w.attachments) ? w.attachments : []).map(x => {
      const a = C.attachment(x.id);
      if (!a) return '';
      const name = a.choice === 'range' ? ((C.RANGE_MODS[C.weaponType(w.type)?.family] || []).find(r => r[1] === x.choice)?.[0] || a.name) : a.name;
      return `<span class="tag${a.rules.needsLink && o.linked === false ? ' tag-red' : ''}" title="${escapeHtml(a.effect)}">${escapeHtml(name)}</span>`;
    }).join('');
    const notes = String(m.desc || (m === w ? '' : w.desc) || '').trim();
    const sec = (inner, cls = '') => `<div class="wpn-sec${cls ? ` ${cls}` : ''}">${inner}</div>`;
    const name = String(w.name || '').trim() || 'Weapon';
    // o.fold: the card is a row that opens (the sheet). Its closed row shows ATK, DMG and MAG, plus o.fold.action
    const q = (label, inner) => `<span><i>${label}</i>${inner}</span>`;
    const bar = o.fold
      ? `<button type="button" class="wpn-toggle" aria-expanded="${Boolean(o.fold.open)}" onclick="${o.fold.onclick}">
              <span class="wpn-name">${escapeHtml(name)}</span>
              <span class="wpn-quick">${q('ATK', o.fold.atk)}${q('DMG', escapeHtml(String(dmg)))}${hasMag ? q('MAG', `<span id="${o.fold.magId}">${magText}</span>`) : ''}</span>
            </button>
            <span class="wpn-closed-only">${o.fold.action || ''}</span><span class="wpn-open-only">${o.head || ''}</span>`
      : `<span class="wpn-name">${escapeHtml(name)}</span>${o.head || ''}`;
    return `
          <div class="subpanel-bar wpn-bar">${bar}</div>
          <div class="wpn-body">
            ${tags ? sec(tags, 'wpn-row') : ''}
            ${tabs ? sec(tabs, 'wpn-row no-print') : ''}
            ${sec(stats.join(''), 'wpn-stats')}
            ${o.ammo || ''}
            ${rangeDv ? sec(rangeDv) : ''}
            ${fitted ? sec(`${title('Attachments')}<div class="wpn-row">${fitted}</div>`) : ''}
            ${notes ? sec(`<p class="wpn-notes">${escapeHtml(notes)}</p>`) : ''}
            ${o.foot || ''}
          </div>
        `;
  }

  // ---------- Edit Weapon: a FormModal working on a copy of the weapon (form.ctx.w) ----------
  // host: id (the popup's element), skills() -> [[id, name]], linked() -> smartgun connected, caliber (show a CALIBER field),
  //       store(ctx), refresh(ctx). The editor is window.weaponEditor (its lists' buttons call it).
  function makeEditor(host) {
    const linked = () => Boolean(host.linked && host.linked());
    const ed = {
      mi: 0,     // the firing mode being edited
      sig: null, // the fields the panels depend on, last time they were drawn
      get w() { return modal.ctx?.w; },
      fits(w) {
        // attachments that no longer fit come off, with the modes they added
        (w.attachments || []).map((x, k) => C.attachmentsFor(w.type, w.exotic).some(a => a.id === x.id) ? -1 : k)
          .filter(k => k >= 0).reverse().forEach(k => this.dropAttachment(w, k));
      },
      dropAttachment(w, k) {
        const gone = w.attachments.splice(k, 1)[0];
        if (Array.isArray(w.modes)) w.modes = w.modes.filter(md => md.fromAttachment !== gone.id);
        if ((Number(w.mode) || 0) > (w.modes || []).length) w.mode = 0;
        if (gone.id === 'smg_cyclic') weaponModes(w).forEach(md => { if (md.cyclic) { delete md.cyclic; md.autoType = 'SMG'; md.mult = 3; } });
      },
      // Pistol Autosear / Shotgun Automatic Control Group add Autofire (and Suppressive Fire); SMG Cyclic Internals upgrades Autofire (SMG 3)
      attachmentModes(w, entry) {
        const a = C.attachment(entry.id); if (!a) return;
        const autos = weaponModes(w).filter(md => md.skillId === 'autofire' && hasMultiplier(md));
        if (a.rules.grantsAuto) {
          const four = w.quality === 'excellent' || autos.length > 0;
          if (!Array.isArray(w.modes)) w.modes = [];
          w.modes = w.modes.filter(md => !(md.skillId === 'autofire' && hasMultiplier(md))); // the new Autofire replaces any it had
          w.modes.push({ name: 'Auto', skillId: 'autofire', dmg: '2d6', rof: 1, rounds: a.rules.rounds || 10, mult: four ? 4 : 3, autoType: a.rules.grantsAuto, fromAttachment: a.id });
          if (entry.id === 'pistol_autosear' && !w.modes.some(md => md.skillId === 'autofire' && !hasMultiplier(md))) w.modes.push({ name: 'Suppressive', skillId: 'autofire', dmg: '\u2014', rof: 1, rounds: 10, fromAttachment: a.id });
          if ((Number(w.mode) || 0) > w.modes.length) w.mode = 0;
        }
        if (a.rules.autofireSwap) {
          const [type, mult] = C.CYCLIC_CHOICES.find(c => c[0] === entry.choice) || C.CYCLIC_CHOICES[0];
          autos.filter(md => (md.autoType || C.weaponType(w.type)?.auto) === 'SMG' || md.cyclic).forEach(md => { md.autoType = type; md.mult = mult; md.cyclic = true; });
        }
      },
      addAttachment(id) {
        const w = this.w, a = C.attachment(id); if (!w || !a) return;
        if (!Array.isArray(w.attachments)) w.attachments = [];
        const slots = C.attachmentSlots(w.exotic, w.attachments);
        if (a.slots && slots.used + a.slots > slots.max) { showToast(`Not enough attachment slots (${slots.used}/${slots.max}).`, true); this.draw(); return; }
        const entry = { id };
        if (a.choice === 'range') entry.choice = (C.RANGE_MODS[C.weaponType(w.type)?.family] || [])[0]?.[1] || '';
        if (a.choice === 'cyclic') entry.choice = C.CYCLIC_CHOICES[0][0];
        w.attachments.push(entry);
        this.attachmentModes(w, entry);
        this.draw();
      },
      removeAttachment(k) { if (this.w?.attachments?.[k]) { this.dropAttachment(this.w, k); this.draw(); } },
      choose(k, val) {
        const x = this.w?.attachments?.[k]; if (!x) return;
        x.choice = val;
        this.attachmentModes(this.w, x);
        this.draw();
      },
      // ----- firing modes -----
      mode() { return weaponModes(this.w)[this.mi] || this.w; },
      pick(n) { this.mi = n; this.w.mode = n; this.draw(); },
      addMode(key) {
        const w = this.w; if (!MODE_PRESETS[key]) return;
        if (!Array.isArray(w.modes)) w.modes = [];
        w.modes.push({ name: `Mode ${w.modes.length + 2}`, skillId: w.skillId, dmg: w.dmg, rof: w.rof, rounds: 1, ...MODE_PRESETS[key],
                       ...(key === 'autofire' ? { mult: autoMultOf(w) } : {}) });
        this.pick(w.modes.length);
      },
      removeMode() {
        const w = this.w; if (this.mi < 1) return;
        w.modes.splice(this.mi - 1, 1);
        this.pick(0);
      },
      set(field, val) {
        const m = this.mode();
        if (['rof', 'rounds', 'mult', 'magMax'].includes(field)) m[field] = Number(val) || 0;
        else if (field === 'name') { if (m === this.w) this.w.modeName = val; else m.name = val; }
        else if (field === 'autoType') { if (val) m.autoType = val; else delete m.autoType; }
        else m[field] = val;
        if (['skillId', 'autoType'].includes(field)) this.draw();
      },
      own(on) {
        const m = this.mode(); if (m === this.w) return;
        m.own = Boolean(on);
        m.magCurr = 0; delete m.loaded;
        if (on) m.magMax = Number(m.magMax) || 1;
        this.draw();
      },
      // ----- drawing -----
      draw() {
        const w = this.w, el = modal.el; if (!w) return;
        this.sig = [w.type, w.exotic, w.skillId, w.quality].join('|');
        const L = window.FormModal.LABEL;
        const opt = (v, label, cur) => `<option value="${escapeHtml(v)}" ${String(cur ?? '') === String(v) ? 'selected' : ''}>${escapeHtml(label)}</option>`;
        const head = (title, right) => `<div class="flex items-center justify-between flex-wrap gap-1"><span class="text-[11px] font-black uppercase text-netred-crimson">${title}</span>${right}</div>`;
        const t = C.weaponType(w.type);
        const list = Array.isArray(w.attachments) ? w.attachments : [];
        const slots = C.attachmentSlots(w.exotic, list);
        const can = C.attachmentsFor(w.type, w.exotic).filter(a => !list.some(x => x.id === a.id));
        const rows = list.map((x, k) => {
          const a = C.attachment(x.id); if (!a) return '';
          const choice = a.choice === 'range'
            ? `<div class="w-full sm:w-56"><select onchange="weaponEditor.choose(${k}, this.value)" class="field-input" aria-label="Barrel">${(C.RANGE_MODS[t?.family] || []).map(([name, table]) => opt(table, name, x.choice)).join('')}</select></div>`
            : a.choice === 'cyclic'
              ? `<div class="w-full sm:w-56"><select onchange="weaponEditor.choose(${k}, this.value)" class="field-input" aria-label="Autofire">${C.CYCLIC_CHOICES.map(([type, n]) => opt(type, `${type} ${n}`, x.choice)).join('')}</select></div>` : '';
          return `<div class="py-1.5 flex flex-wrap sm:flex-nowrap items-center gap-2">
              <span class="flex-1 text-[11px] font-black uppercase" title="${escapeHtml(a.effect)}">${escapeHtml(a.name)}${a.slots ? ` <span class="text-netred-muted">\u00b7 ${a.slots} slot${a.slots > 1 ? 's' : ''}</span>` : ''}${a.rules.needsLink && !linked() ? ' <span class="text-netred-crimson">\u00b7 Not connected</span>' : ''}</span>
              ${choice}
              <button type="button" onclick="weaponEditor.removeAttachment(${k})" class="btn-remove-x" aria-label="Remove ${escapeHtml(a.name)}">\u00d7</button>
            </div>`;
        }).join('');
        el.querySelector('#wAttach').innerHTML = `${head('ATTACHMENTS', `<span class="text-[11px] font-black uppercase text-netred-muted">SLOTS ${slots.used}/${slots.max}</span>`)}
          ${rows ? `<div class="divide-y divide-gray-300 border-t border-gray-300">${rows}</div>` : ''}
          ${can.length ? `<div class="pt-1.5 border-t border-gray-300"><select onchange="weaponEditor.addAttachment(this.value)" class="field-input" aria-label="Add an attachment"><option value="" selected disabled>+ Add attachment</option>${can.map(a => opt(a.id, `${a.name} (${a.cost}${a.slots ? `, ${a.slots} slot${a.slots > 1 ? 's' : ''}` : ''})`, '')).join('')}</select></div>` : ''}`;

        const modes = weaponModes(w);
        if (this.mi >= modes.length) this.mi = 0;
        const m = this.mode(), base = m === w;
        const field = (label, inner, cls = '') => `<div class="${cls}"><label class="${L}">${label}</label>${inner}</div>`;
        const num = (label, key, v, min = 0) => field(label, `<input type="number" min="${min}" value="${v}" oninput="weaponEditor.set('${key}', this.value)" class="field-input text-center font-bold" />`);
        const skills = host.skills();
        const tabs = modes.length < 2 ? '' : `<div class="flex flex-wrap gap-1">${modes.map((_, n) =>
          `<button type="button" onclick="weaponEditor.pick(${n})" class="wpn-tab ${n === this.mi ? 'btn btn-red' : 'btn btn-grey'}" aria-pressed="${n === this.mi}">${escapeHtml(modeLabel(w, n))}</button>`).join('')}</div>`;
        el.querySelector('#wModes').innerHTML = `${head('FIRING MODES', tabs)}
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            ${field('MODE NAME', `<input type="text" value="${escapeHtml(base ? (w.modeName || '') : (m.name || ''))}" placeholder="${base ? 'Single' : 'Mode name'}" oninput="weaponEditor.set('name', this.value)" class="field-input" />`)}
            ${base ? '' : field('SKILL', `<select onchange="weaponEditor.set('skillId', this.value)" class="field-input" aria-label="Mode skill">${skills.map(([id, name]) => opt(id, name, m.skillId)).join('')}</select>`)}
            ${base || hasMultiplier(m) ? '' : field('DMG', `<input type="text" value="${escapeHtml(m.dmg || '')}" oninput="weaponEditor.set('dmg', this.value)" class="field-input text-center font-bold" />`)}
            ${base ? '' : num('ROF', 'rof', Number(m.rof) || 1, 1)}
            ${num('ROUNDS / SHOT', 'rounds', roundsPerShot(m), 1)}
            ${hasMultiplier(m) ? field('AUTOFIRE', `<select onchange="weaponEditor.set('autoType', this.value)" class="field-input" aria-label="Autofire type">${['', ...C.AUTOFIRE_TYPES].map(k => opt(k, k || `By type: ${modeAutoType(w, {})}`, m.autoType || '')).join('')}</select>`) : ''}
            ${hasMultiplier(m) ? num('\u00d7 MAX', 'mult', multiplierOf(m), 1) : ''}
            ${!base && m.own ? num('MAG SIZE', 'magMax', Number(m.magMax) || 0) : ''}
          </div>
          ${base ? '' : `<label class="flex items-center gap-2 cursor-pointer font-bold text-[11px] uppercase"><input type="checkbox" class="accent-netred-crimson" ${m.own ? 'checked' : ''} onchange="weaponEditor.own(this.checked)" /><span>Separate magazine</span></label>`}
          <div class="flex gap-2">
            <div class="flex-1 min-w-0"><select onchange="weaponEditor.addMode(this.value)" class="field-input" aria-label="Add a firing mode"><option value="" selected disabled>+ Add mode</option><option value="single">Single</option><option value="autofire">Auto</option><option value="suppressive">Suppressive</option><option value="custom">Custom</option></select></div>
            ${base ? '' : '<button type="button" onclick="weaponEditor.removeMode()" class="btn btn-grey">REMOVE MODE</button>'}
          </div>`;
        enhanceAllSelects(el.querySelector('#wAttach'));
        enhanceAllSelects(el.querySelector('#wModes'));
      },
      // the fixed fields, into the copy
      pull(form) {
        const w = this.w; if (!w) return;
        const v = id => form.text(id);
        const type = v('wType');
        if (type !== (w.type || '')) {
          if (type) w.type = type; else delete w.type;
          const t = C.weaponType(type);
          if (t && w.skillId !== 'autofire') { w.skillId = t.skill; form.$('wSkill').value = t.skill; syncCustomSelect(form.$('wSkill')); }
          if (host.caliber && t && CALIBER_BY_TYPE[type]) { form.$('wCaliber').value = CALIBER_BY_TYPE[type]; syncCustomSelect(form.$('wCaliber')); }
        }
        w.name = v('wName');
        w.skillId = v('wSkill') || w.skillId;
        if (['poor', 'excellent'].includes(v('wQuality'))) w.quality = v('wQuality'); else delete w.quality;
        if (v('wTable')) w.rangeTable = v('wTable'); else delete w.rangeTable;
        w.exotic = form.$('wExotic').checked; if (!w.exotic) delete w.exotic;
        TRAITS.forEach(([id, key]) => { w[key] = form.$(id).checked; if (!w[key]) delete w[key]; });
        const half = form.$('wHalfSp');
        if (half.dataset.set) w.halfSp = half.checked; else { delete w.halfSp; half.checked = weaponHalfSp(w); }
        w.dmg = v('wDmg');
        w.rof = Math.max(1, Number(v('wRof')) || 1);
        w.mod = Number(v('wMod')) || 0;
        w.magMax = Math.max(0, Number(v('wMag')) || 0);
        if (host.caliber) { if (v('wCaliber')) w.caliber = v('wCaliber'); else delete w.caliber; }
        w.desc = String(form.$('wNotes').value || '');
        this.fits(w);
        if ([w.type, w.exotic, w.skillId, w.quality].join('|') !== this.sig) this.draw();
      }
    };
    const BOX = window.FormModal.BOX;
    const modal = new window.FormModal({
      id: host.id, title: host.title || 'EDIT WEAPON', saveLabel: 'SAVE WEAPON', size: 'lg',
      fields: [
        { row: 'grid-cols-1 sm:grid-cols-3', fields: [
          { type: 'text', id: 'wName', label: 'WEAPON NAME *', placeholder: 'e.g., Militech Avenger', wrapClass: 'sm:col-span-2' },
          { type: 'select', id: 'wSkill', label: 'SKILL', options: [] }
        ] },
        { row: 'grid-cols-1 sm:grid-cols-3', fields: [
          { type: 'select', id: 'wType', label: 'WEAPON TYPE', options: [['', 'Not set'], ...C.WEAPON_TYPES.map(t => [t.id, t.label])] },
          { type: 'select', id: 'wQuality', label: 'QUALITY', options: [['poor', 'Poor'], ['standard', 'Standard'], ['excellent', 'Excellent']], value: 'standard' },
          { type: 'select', id: 'wTable', label: 'RANGE TABLE', options: [['', 'By type'], ...Object.keys(C.SINGLE_DV).map(k => [k, k])] }
        ] },
        { row: host.caliber ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-4', fields: [
          { type: 'text', id: 'wDmg', label: 'DMG', placeholder: '2d6' },
          { type: 'number', id: 'wRof', label: 'ROF', min: 1, value: '1' },
          { type: 'number', id: 'wMod', label: 'MOD', value: '0' },
          { type: 'number', id: 'wMag', label: 'MAG SIZE', min: 0, value: '0' },
          ...(host.caliber ? [{ type: 'select', id: 'wCaliber', label: 'CALIBER', options: [['', 'None'], ...C.AMMO_CALIBERS.map(c => [c, c])] }] : [])
        ] },
        { row: 'grid-cols-1 sm:grid-cols-2', fields: [
          { type: 'checkbox', id: 'wExotic', label: 'Exotic weapon' },
          { type: 'checkbox', id: 'wHalfSp', label: 'Half SP (counts half the target\'s armour)' }
        ] },
        { row: 'grid-cols-1 sm:grid-cols-3', fields: [
          { type: 'checkbox', id: 'wNoCrit', label: 'No Critical Injuries' },
          { type: 'checkbox', id: 'wNoAblate', label: 'No armor ablation' },
          { type: 'checkbox', id: 'wNonLethal', label: 'Non-lethal' }
        ] },
        { group: `${BOX} space-y-1.5`, id: 'wAttach', fields: [] },
        { group: `${BOX} space-y-2`, id: 'wModes', fields: [] },
        { type: 'textarea', id: 'wNotes', label: 'NOTES', rows: 2 }
      ],
      onReset(form) {
        const w = form.ctx?.w; if (!w) return;
        form.setOptions('wSkill', host.skills());
        const set = (id, val) => { form.$(id).value = val; };
        set('wName', w.name || '');
        set('wSkill', w.skillId || 'handgun');
        set('wType', w.type || '');
        set('wQuality', w.quality || 'standard');
        set('wTable', w.rangeTable || '');
        set('wDmg', w.dmg || '');
        set('wRof', String(Number(w.rof) || 1));
        set('wMod', String(Number(w.mod) || 0));
        set('wMag', String(Number(w.magMax) || 0));
        if (host.caliber) set('wCaliber', w.caliber || '');
        form.$('wExotic').checked = Boolean(w.exotic);
        TRAITS.forEach(([id, key]) => { form.$(id).checked = Boolean(w[key]); });
        // HALF SP follows the skill (on for melee weapons) until it's switched by hand
        const half = form.$('wHalfSp');
        half.checked = weaponHalfSp(w);
        if (typeof w.halfSp === 'boolean') half.dataset.set = '1'; else delete half.dataset.set;
        half.oninput = () => { half.dataset.set = '1'; };
        set('wNotes', w.desc || '');
        ed.mi = Math.min(Number(w.mode) || 0, weaponModes(w).length - 1);
        ed.sig = null;
      },
      onUpdate(form) { ed.pull(form); },
      read(form) { ed.pull(form); return form.ctx; },
      validate(ctx) { return String(ctx.w.name || '').trim() ? '' : 'Enter a weapon name.'; },
      store(ctx) { ctx.w.name = ctx.w.name.trim(); host.store(ctx); },
      refresh(ctx) { host.refresh && host.refresh(ctx); }
    });
    window.weaponEditor = ed;
    return modal;
  }

  window.CPWeapons = Object.freeze({ MODE_PRESETS, weaponModes, activeMode, magOf, roundsPerShot, modeLabel, hasMultiplier, multiplierOf,
    modeAutoType, MELEE_KINDS, meleeKind, halfSpByDefault, weaponHalfSp, SKILL_NAMES, LIBRARY_SKILLS, CALIBER_BY_TYPE, LIBRARY_GROUPS, groupOf,
    combatOf, cardHtml, makeEditor });
})();
