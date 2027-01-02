// Weapons shared by the character sheet and the GM Portal's Library: firing modes, the read-only weapon card and the
// Edit Weapon popup. Weapons are stored in the sheet's shape:
//   { name, skillId, type, quality, rangeTable, exotic, halfSp, noCrit, noAblate, nonLethal, noAimed, battery (RELOAD is free),
//     smart (a built-in Smartgun Link: it won't fire unless it's connected), fires ('Caliber|Type': the only ammo it takes), burns ('strong' | 'deadly': the fire its ammo starts), ignoreSp (armor under this SP doesn't count),
//     needs (cyberware it won't fire without), volatile (Molotovs: a hit that gets through their carrier's armor can break them all),
//     ownOne (a natural 1 does what its notes say; a Poor Quality weapon without it jams),
//     jamBody (a number: it jams after each shot for anyone with a lower BODY), jamClear (%: fired while jammed, the chance that it works; the jam clears either way),
//     noDmg, crit ('injury|skill|DV') and disable ('how many|random or gm|DV'): what a hit does,
//     key (who its biometric key is tied to: for anyone else, ignoreSp doesn't work), dmg, rof, mod, magMax, magCurr, attachments: [{ id, choice }],
//     area ('shell' | 'blast', when it isn't up to the ammo), all (a shot empties the magazine),
//     modeName, modes: [{ name, skillId, dmg, rof, rounds, all, mult, autoType, area, rangeTable, own, magMax }], mode, desc }
// An attachment with built: true came with the weapon.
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
  // all: it empties the magazine (have: the rounds in it; Autofire needs at least 2)
  const roundsPerShot = (m, have = Number(m.magCurr) || 0) => m.all ? Math.max(m.skillId === 'autofire' ? 2 : 1, have)
    : Number(m.rounds) > 0 ? Number(m.rounds) : (m.skillId === 'autofire' ? 10 : 1);
  // the range table a mode's Single Shots use: its own, else the weapon's
  const modeTable = (w, m) => m !== w && C.SINGLE_DV[m.rangeTable] ? m.rangeTable : C.weaponCombat(w, false).table;
  // what a shot covers when it isn't up to the ammo (shells and explosives do it by themselves)
  const AREAS = [['', 'By ammo'], ['shell', 'Shotgun blast'], ['blast', 'Explosion']];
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
    archery: 'Archery', athletics: 'Athletics', melee_weapon: 'Melee Weapon', pilot_air_vehicle: 'Pilot Air Vehicle', brawling: 'Brawling', martial_arts: 'Martial Arts' };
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

  // ---------- Special traits ----------
  // One entry per trait, in the order the lists show them. Each is a property of the weapon (weapon_traits on the server
  // passes it on). tag(w): what the card shows. selects(w): the dropdowns on its row in the editor, when it has options:
  // { label, options ([value, text], or [group, [options]]), value, to(picked) -> the value to keep }; start: its value when added.
  // A new trait needs an entry here, its name in weapon_traits
  // and its rule where it applies.
  const TRAIT_GROUPS = ['Weapon', 'Ammo', 'Damage', 'Armor'];
  const BURNS = [['strong', 'Strongly On Fire'], ['deadly', 'Deadly On Fire']];   // the ammo's own fire is mild
  // the checks a hit can call for: skills a sheet saves for the map (mapDefense.resist), and the book's DVs
  const CHECK_SKILLS = ['Resist Torture/Drugs', 'Endurance', 'Concentration', 'Cybertech'];
  const CHECK_DVS = [9, 13, 15, 17, 21, 24, 29].map(n => [n, `DV${n}`]);
  const NEEDED_CYBERWARE = ['Targeting Scope', 'Neural Link', 'Interface Plugs', 'Subdermal Grip', 'Low Light/IR/UV', 'Grafted Muscle and Bone Lace'];
  const injuryName = id => CRITICAL_INJURIES_CATALOG.find(x => x.id === id)?.name || 'Critical Injury';
  // A biometric key is tied to one holder: 'pc:<sheet>' or 'npc:<id>', or 'holder' until somebody has the weapon (the server
  // ties it then). Each page says who it can name: setKeyHolders(() => [[group, [[key, name]]]]).
  let keyHolders = () => [];
  const setKeyHolders = fn => { keyHolders = fn; };
  const ANY_HOLDER = 'holder';
  function keyText(key) {
    const known = keyHolders().flatMap(([, list]) => list);
    if (key === ANY_HOLDER || !known.length) return 'Biometric key';
    return `Key: ${known.find(([k]) => k === key)?.[1] || 'someone else'}`;
  }
  // a trait's number, typed in and kept between min and max
  const numberInput = (label, value, min, max) => ({ label, value, min, max, to: v => v === '' ? '' : Math.min(max, Math.max(min, Math.round(Number(v)) || min)) });
  const TRAITS = [
    { key: 'exotic', group: 'Weapon', label: 'Exotic', tag: () => 'Exotic' },
    { key: 'key', group: 'Weapon', label: 'Biometric key', tag: w => keyText(w.key), start: ANY_HOLDER, selects: w => {
      const holders = keyHolders(), named = [[null, [[ANY_HOLDER, '']]], ...holders].some(([, list]) => list.some(([k]) => k === w.key));
      return [{ label: 'Key holder', value: w.key, options: [[ANY_HOLDER, 'Whoever gets it first'], ...(named ? [] : [[w.key, 'Someone else']]), ...holders], to: v => v }];
    } },
    { key: 'smart', group: 'Weapon', label: 'Built-in Smartgun Link', tag: () => 'Built-in Smartgun Link' },
    { key: 'needs', group: 'Weapon', label: 'Needs cyberware', tag: w => `Needs ${w.needs}`, selects: w => [
      { label: 'Cyberware', value: w.needs, options: [['', '\u2014 Select cyberware \u2014'], ...NEEDED_CYBERWARE.map(n => [n, n])], to: v => v }] },
    { key: 'ownOne', group: 'Weapon', label: 'Own rule on a 1', tag: () => 'Own rule on a 1' },
    { key: 'jamBody', group: 'Weapon', label: 'Jams below BODY', tag: w => `Jams below BODY ${w.jamBody}`, start: 10, selects: w => [numberInput('BODY', w.jamBody, 1, 20)] },
    { key: 'jamClear', group: 'Weapon', label: 'Chance to clear jam %', tag: w => `${w.jamClear}% chance to clear jam`, start: 50, selects: w => [numberInput('Chance to clear jam %', w.jamClear, 1, 99)] },
    { key: 'volatile', group: 'Weapon', label: 'Volatile', tag: () => 'Volatile' },
    { key: 'noAimed', group: 'Weapon', label: 'No Aimed Shots', tag: () => 'No Aimed Shots' },
    { key: 'battery', group: 'Ammo', label: 'Battery', tag: () => 'Battery' },
    { key: 'fires', group: 'Ammo', label: 'Fires only', tag: C.firesOnlyText, selects: w => {
      const [caliber, type = ''] = String(w.fires).split('|'), [one, two = ''] = type.split(',');
      const others = caliber ? C.firesTypes(caliber).filter(k => k !== one && k !== 'Non-Basic') : [];
      return [
        { label: 'Caliber', value: caliber, options: [['', '\u2014 Select caliber \u2014'], ...C.FIRES_CALIBERS], to: v => v && `${v}|` },
        ...(caliber ? [{ label: 'Ammo type', value: one, options: [['', 'Any type'], ...C.firesTypes(caliber).map(k => [k, k])], to: v => `${caliber}|${v}` }] : []),
        // a special type can have a second
        ...(two || (one && !['Basic', 'Non-Basic'].includes(one) && others.length) ? [{ label: 'Or', value: two, options: [['', 'Only'], ...others.map(k => [k, `or ${k}`])], to: v => `${caliber}|${[one, v].filter(Boolean)}` }] : [])
      ];
    } },
    { key: 'noDmg', group: 'Damage', label: 'No damage', tag: () => 'No damage' },
    // on a hit, the target beats the DV or suffers it ('injury|skill|DV')
    { key: 'crit', group: 'Damage', label: 'Critical Injury on hit', tag: w => { const [id, skill, dv] = w.crit.split('|'); return `${injuryName(id)} on hit (DV${dv} ${skill})`; }, selects: w => {
      const [id, skill = CHECK_SKILLS[0], dv = 15] = w.crit.split('|');
      const at = place => [place, CRITICAL_INJURIES_CATALOG.filter(x => x.location === place).map(x => [x.id, x.name])];
      return [
        { label: 'Critical Injury', value: id, options: [['', '\u2014 Select injury \u2014'], at('Head'), at('Body')], to: v => v && [v, skill, dv].join('|') },
        ...(id ? [{ label: 'Skill', value: skill, options: CHECK_SKILLS.map(s => [s, s]), to: v => [id, v, dv].join('|') },
                  { label: 'DV', value: dv, options: CHECK_DVS, to: v => [id, skill, v].join('|') }] : [])
      ];
    } },
    // the same, with Cybertech ('how many|random or gm|DV'): for a minute
    { key: 'disable', group: 'Damage', label: 'Disables cyberware', tag: w => { const [n, by, dv] = w.disable.split('|'); return `Disables ${n}${by === 'random' ? ' random' : ''} cyberware (DV${dv})`; }, selects: w => {
      const [n, by = 'random', dv = 15] = w.disable.split('|');
      return [
        { label: 'How many', value: n, options: [['', '\u2014 Select how many \u2014'], ...[1, 2, 3, 4, 5].map(k => [k, `${k} ${k === 1 ? 'piece' : 'pieces'}`])], to: v => v && [v, by, dv].join('|') },
        ...(n ? [{ label: 'Which', value: by, options: [['random', 'Random'], ['gm', 'GM picks']], to: v => [n, v, dv].join('|') },
                 { label: 'DV', value: dv, options: CHECK_DVS, to: v => [n, by, v].join('|') }] : [])
      ];
    } },
    { key: 'noCrit', group: 'Damage', label: 'No Critical Injuries', tag: () => 'No crits' },
    { key: 'nonLethal', group: 'Damage', label: 'Non-lethal', tag: () => 'Non-lethal' },
    { key: 'burns', group: 'Damage', label: 'Fire', tag: w => BURNS.find(([key]) => key === w.burns)?.[1],
      selects: w => [{ label: 'Fire', value: w.burns, options: [['', '\u2014 Select fire \u2014'], ...BURNS], to: v => v }] },
    { key: 'halfSp', group: 'Armor', label: 'Half SP' },
    { key: 'ignoreSp', group: 'Armor', label: 'Ignores low SP', tag: w => `Ignores SP under ${w.ignoreSp}`,
      selects: w => [{ label: 'SP', value: w.ignoreSp, options: [['', '\u2014 Select SP \u2014'], ...[7, 11, 15].map(n => [n, `Under SP ${n}`])], to: v => v && Number(v) }] },
    { key: 'noAblate', group: 'Armor', label: 'No armor ablation', tag: () => 'No ablation' }
  ];
  const traitOf = key => TRAITS.find(x => x.key === key);
  // one with options counts from the moment it's added, before anything is picked
  const hasTrait = (w, key) => key === 'halfSp' ? weaponHalfSp(w) : traitOf(key).selects ? key in w : Boolean(w[key]);

  // ---------- Finding a weapon in the Library ----------
  // the traits a list can be narrowed to, grouped like the editor's: only those a weapon in the list has
  const traitFilters = list => TRAIT_GROUPS.map(g => [g, TRAITS.filter(x => x.group === g && list.some(w => hasTrait(w, x.key)))]).filter(([, found]) => found.length);
  // what a search looks through: name, type, skill and the card's trait tags
  const searchText = w => [w.name, C.weaponType(w.type)?.label, SKILL_NAMES[w.skillId], ...TRAITS.map(x => x.tag && w[x.key] && x.tag(w))].filter(Boolean).join(' ');
  // average damage of its first mode, for sorting
  function averageDamage(w) {
    const m = !w.noDmg && /^\s*(\d+)\s*d\s*(\d+)\s*([+-]\s*\d+)?/i.exec(C.attachmentDamage(w, w.dmg) || '');
    return m ? Number(m[1]) * (Number(m[2]) + 1) / 2 + Number((m[3] || '0').replace(/\s/g, '')) : 0;
  }

  // ---------- Tags ----------
  const tag = (text, tone = '') => `<span class="tag${tone === 'good' ? ' tag-green' : tone === 'bad' ? ' tag-red' : ''}">${escapeHtml(text)}</span>`;   // grey: fact, green: good, red: bad
  // its quality and special traits; linked: false when a holder's Smartgun Link isn't connected; lacks: they don't have the cyberware it needs
  const traitTags = (w, linked, lacks) => [
    w.quality === 'poor' && tag('Poor', 'bad'),
    w.quality === 'excellent' && tag('Excellent', 'good'),
    ...TRAITS.map(x => x.tag && w[x.key] && tag(x.tag(w), (x.key === 'smart' && linked === false) || (x.key === 'needs' && lacks) ? 'bad' : ''))
  ].filter(Boolean).join('');

  // ---------- The read-only card ----------
  // a thrown weapon has no magazine: what counts is how many are carried
  const isThrown = w => w.type === 'thrown_grenade';
  // o: skillName(id) -> text, left (how many of a thrown weapon the character has), linked (smartgun: true or false, none when nobody holds it), head (buttons after the name), atk (ATK tile's inside, or none),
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
    const tags = [
      C.weaponType(w.type) && tag(C.weaponType(w.type).label),
      skill && tag(skill),
      traitTags(w, o.linked, o.lacks),
      w.cwSource && tag(`Cyberware: ${w.cwSource}`),
      ...(o.tags || []).map(t => tag(t))
    ].filter(Boolean).join('');
    const tile = (label, inner) => `<div class="wpn-stat"><span class="wpn-label">${label}</span><span class="wpn-val">${inner}</span></div>`;
    const dmg = w.noDmg ? '\u2014' : hasMultiplier(m) ? AUTOFIRE_DMG : (C.attachmentDamage(w, m.dmg) || '\u2014');   // Autofire: always 2d6 × the margin
    const magText = o.left != null ? String(o.left) : `${o.capacity ? '' : `${Number(mag.magCurr) || 0}/`}${Number(mag.magMax) || 0}`;
    const hasMag = o.left != null || Number(mag.magMax) > 0, magLabel = isThrown(w) ? 'CARRIED' : 'MAG';
    const stats = [
      o.atk != null && tile('ATK', o.atk),
      tile('DMG', escapeHtml(String(dmg))),
      hasMultiplier(m) && tile('\u00d7 MAX', escapeHtml(String(multiplierOf(m)))),
      tile('ROF', String(Number(m.rof) || 1)),
      hasMag && tile(magLabel, `<span${o.magId ? ` id="${o.magId}"` : ''}>${magText}</span>`)
    ].filter(Boolean);
    const tabs = modes.length < 2 ? '' : modes.map((_, n) => o.tab
      ? `<button type="button" ${o.tab(n)} class="btn ${n === at ? 'btn-red' : 'btn-grey'}" aria-pressed="${n === at}">${escapeHtml(modeLabel(w, n))}</button>`
      : `<span class="btn ${n === at ? 'btn-red' : 'btn-grey'}">${escapeHtml(modeLabel(w, n))}</span>`).join('');
    // the DV at each distance band: Autofire on its own table, Single Shots on the weapon's range table
    const autoTable = hasMultiplier(m) ? modeAutoType(w, m) : null;
    const range = modeTable(w, m);
    const table = autoTable ? C.AUTOFIRE_DV[autoTable] : (range ? C.SINGLE_DV[range] : null);
    // every band gets a cell: Autofire reaches 100 m/yds, so the rest are out of range
    const dvs = table ? C.RANGE_BANDS.map((_, k) => table[k] ?? null) : null;
    const title = (text, side = '') => `<div class="wpn-sub"><span class="sub-title">${text}</span>${side}</div>`;
    const rangeDv = melee ? '' : `${title('Range DV', `<span class="wpn-table${dvs ? '' : ' is-unset'}">${dvs ? escapeHtml(autoTable ? `${autoTable} Autofire` : range) : 'Not set'}</span>`)}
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
      ? `<button type="button" class="bar-toggle" aria-expanded="${Boolean(o.fold.open)}" onclick="${o.fold.onclick}">
              <span class="wpn-name">${escapeHtml(name)}</span>
              <span class="wpn-quick">${q('ATK', o.fold.atk)}${q('DMG', escapeHtml(String(dmg)))}${hasMag ? q(magLabel, `<span id="${o.fold.magId}">${magText}</span>`) : ''}</span>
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
  //       store(ctx), refresh(ctx), onClose(). The editor is window.weaponEditor (its lists' buttons call it).
  function makeEditor(host) {
    const linked = () => Boolean(host.linked && host.linked());
    const ed = {
      mi: 0,     // the firing mode being edited
      traitsOpen: false,   // the Special traits box: closed each time the editor opens
      sig: null, // the fields the panels depend on, last time they were drawn
      get w() { return modal.ctx?.w; },
      fits(w) {
        // attachments that no longer fit come off, with the modes they added
        (w.attachments || []).map((x, k) => x.built || C.attachmentsFor(w.type, w.exotic).some(a => a.id === x.id) ? -1 : k)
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
      // 'built:<id>': one an Exotic comes with
      addAttachment(key) {
        const built = key.startsWith('built:'), id = built ? key.slice(6) : key;
        const w = this.w, a = C.attachment(id); if (!w || !a) return;
        if (!Array.isArray(w.attachments)) w.attachments = [];
        const slots = C.attachmentSlots(w.exotic, w.attachments);
        if (!built && a.slots && slots.used + a.slots > slots.max) { showToast(`Not enough attachment slots (${slots.used}/${slots.max}).`, true); this.draw(); return; }
        const entry = built ? { id, built } : { id };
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
        else if (['autoType', 'area', 'rangeTable'].includes(field)) { if (val) m[field] = val; else delete m[field]; }
        else m[field] = val;
        if (['skillId', 'autoType'].includes(field)) this.draw();
      },
      allRounds(on) { const m = this.mode(); if (on) m.all = true; else delete m.all; this.draw(); },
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
        const opt = (v, label, cur) => `<option value="${escapeHtml(v)}" ${String(cur ?? '') === String(v) ? 'selected' : ''}>${escapeHtml(label)}</option>`;
        const box = (title, right, inner) => `<div class="subpanel-bar"><span>${title}</span>${right}</div><div class="subpanel-body">${inner}</div>`;
        const t = C.weaponType(w.type);
        const list = Array.isArray(w.attachments) ? w.attachments : [];
        const slots = C.attachmentSlots(w.exotic, list);
        const can = C.attachmentsFor(w.type, w.exotic).filter(a => !list.some(x => x.id === a.id));
        const builtIn = w.exotic ? C.attachmentsFor(w.type, false).filter(a => !a.exotic && !list.some(x => x.id === a.id)) : [];   // what an Exotic can only come with
        const rows = list.map((x, k) => {
          const a = C.attachment(x.id); if (!a) return '';
          const choice = a.choice === 'range'
            ? `<select onchange="weaponEditor.choose(${k}, this.value)" class="input" aria-label="Barrel">${(C.RANGE_MODS[t?.family] || []).map(([name, table]) => opt(table, name, x.choice)).join('')}</select>`
            : a.choice === 'cyclic'
              ? `<select onchange="weaponEditor.choose(${k}, this.value)" class="input" aria-label="Autofire">${C.CYCLIC_CHOICES.map(([type, n]) => opt(type, `${type} ${n}`, x.choice)).join('')}</select>` : '';
          return `<div class="line">
              <span class="line-name" title="${escapeHtml(a.effect)}">${escapeHtml(a.name)}${x.built ? ' <span class="line-sub">\u00b7 built in</span>' : a.slots ? ` <span class="line-sub">\u00b7 ${a.slots} slot${a.slots > 1 ? 's' : ''}</span>` : ''}${a.rules.needsLink && host.linked && !linked() ? ' <span class="tag tag-red">Not connected</span>' : ''}</span>
              ${choice}
              <button type="button" onclick="weaponEditor.removeAttachment(${k})" class="btn-remove-x" aria-label="Remove ${escapeHtml(a.name)}">\u00d7</button>
            </div>`;
        }).join('');
        el.querySelector('#wAttach').innerHTML = box('Attachments', `<span class="subpanel-meta">SLOTS ${slots.used}/${slots.max}</span>`, `${rows ? `<div class="lines">${rows}</div>` : ''}
          ${can.length || builtIn.length ? `<select onchange="weaponEditor.addAttachment(this.value)" class="input" aria-label="Add an attachment"><option value="" selected disabled>+ Add attachment</option>${can.map(a => opt(a.id, `${a.name} (${a.cost}${a.slots ? `, ${a.slots} slot${a.slots > 1 ? 's' : ''}` : ''})`, '')).join('')}${builtIn.length ? `<optgroup label="Built in">${builtIn.map(a => opt(`built:${a.id}`, a.name, '')).join('')}</optgroup>` : ''}</select>` : ''}`);

        const modes = weaponModes(w);
        if (this.mi >= modes.length) this.mi = 0;
        const m = this.mode(), base = m === w;
        const field = (label, inner) => `<label class="field"><span class="label">${label}</span>${inner}</label>`;
        const num = (label, key, v, min = 0) => field(label, `<input type="number" min="${min}" value="${v}" oninput="weaponEditor.set('${key}', this.value)" class="input num" />`);
        const skills = host.skills();
        const tabs = modes.length < 2 ? '' : `<div class="wpn-row">${modes.map((_, n) =>
          `<button type="button" onclick="weaponEditor.pick(${n})" class="btn ${n === this.mi ? 'btn-red' : 'btn-grey'}" aria-pressed="${n === this.mi}">${escapeHtml(modeLabel(w, n))}</button>`).join('')}</div>`;
        el.querySelector('#wModes').innerHTML = box('Firing modes', tabs, `<div class="field-grid cols-4">
            ${field('MODE NAME', `<input type="text" value="${escapeHtml(base ? (w.modeName || '') : (m.name || ''))}" placeholder="${base ? 'Single' : 'Mode name'}" oninput="weaponEditor.set('name', this.value)" class="input" />`)}
            ${base ? '' : field('SKILL', `<select onchange="weaponEditor.set('skillId', this.value)" class="input" aria-label="Mode skill">${skills.map(([id, name]) => opt(id, name, m.skillId)).join('')}</select>`)}
            ${base || hasMultiplier(m) ? '' : field('DMG', `<input type="text" value="${escapeHtml(m.dmg || '')}" oninput="weaponEditor.set('dmg', this.value)" class="input num" />`)}
            ${base ? '' : num('ROF', 'rof', Number(m.rof) || 1, 1)}
            ${m.all ? '' : num('ROUNDS / SHOT', 'rounds', roundsPerShot(m), 1)}
            ${hasMultiplier(m) || meleeKind(m.skillId) ? '' : field('AREA', `<select onchange="weaponEditor.set('area', this.value)" class="input" aria-label="Area">${AREAS.map(([k, text]) => opt(k, text, m.area || '')).join('')}</select>`)}
            ${base || hasMultiplier(m) || meleeKind(m.skillId) ? '' : field('RANGE TABLE', `<select onchange="weaponEditor.set('rangeTable', this.value)" class="input" aria-label="Mode range table">${['', ...Object.keys(C.SINGLE_DV)].map(k => opt(k, k || 'As the weapon', m.rangeTable || '')).join('')}</select>`)}
            ${hasMultiplier(m) ? field('AUTOFIRE', `<select onchange="weaponEditor.set('autoType', this.value)" class="input" aria-label="Autofire type">${['', ...C.AUTOFIRE_TYPES].map(k => opt(k, k || `By type: ${modeAutoType(w, {})}`, m.autoType || '')).join('')}</select>`) : ''}
            ${hasMultiplier(m) ? num('\u00d7 MAX', 'mult', multiplierOf(m), 1) : ''}
            ${!base && m.own ? num('MAG SIZE', 'magMax', Number(m.magMax) || 0) : ''}
          </div>
          ${meleeKind(m.skillId) ? '' : `<label class="check"><input type="checkbox" ${m.all ? 'checked' : ''} onchange="weaponEditor.allRounds(this.checked)" /><span>A shot empties the magazine</span></label>`}
          ${base ? '' : `<label class="check"><input type="checkbox" ${m.own ? 'checked' : ''} onchange="weaponEditor.own(this.checked)" /><span>Separate magazine</span></label>`}
          <div class="field-row">
            <select onchange="weaponEditor.addMode(this.value)" class="input" aria-label="Add a firing mode"><option value="" selected disabled>+ Add mode</option><option value="single">Single</option><option value="autofire">Auto</option><option value="suppressive">Suppressive</option><option value="custom">Custom</option></select>
            ${base ? '' : '<button type="button" onclick="weaponEditor.removeMode()" class="btn btn-grey">REMOVE MODE</button>'}
          </div>`);

        el.querySelector('#wTraits').innerHTML = this.traitsHtml(opt);
        enhanceAllSelects(el.querySelector('#wAttach'));
        enhanceAllSelects(el.querySelector('#wModes'));
        enhanceAllSelects(el.querySelector('#wTraits'));
      },
      // ----- special traits -----
      addTrait(key) {
        const w = this.w; if (!w) return;
        if (key === 'halfSp' && halfSpByDefault(activeMode(w).skillId)) delete w.halfSp;   // back to what its skill gives it
        else w[key] = traitOf(key).selects ? traitOf(key).start || '' : true;
        this.fits(w);   // an Exotic takes fewer attachments
        this.draw();
      },
      removeTrait(key) {
        const w = this.w; if (!w) return;
        if (key === 'halfSp' && halfSpByDefault(activeMode(w).skillId)) w.halfSp = false; else delete w[key];
        this.fits(w);
        this.draw();
      },
      setTrait(key, n, val) { this.w[key] = traitOf(key).selects(this.w)[n].to(val); modal.update(); this.draw(); },
      toggleTraits() { this.traitsOpen = !this.traitsOpen; this.draw(); },
      // a bar that opens to its rows, then the list of the ones it doesn't have
      traitsHtml(opt) {
        const w = this.w, has = TRAITS.filter(x => hasTrait(w, x.key)), more = TRAITS.filter(x => !has.includes(x));
        const option = ([v, text], cur) => Array.isArray(text) ? `<optgroup label="${escapeHtml(v)}">${text.map(o => option(o, cur)).join('')}</optgroup>` : opt(v, text, cur);
        const selects = x => !x.selects ? '' : x.selects(w).map((s, n) => s.max
          ? `<input type="number" min="${s.min}" max="${s.max}" value="${s.value}" onchange="weaponEditor.setTrait('${x.key}', ${n}, this.value)" class="input num" aria-label="${s.label}" />`
          : `<select onchange="weaponEditor.setTrait('${x.key}', ${n}, this.value)" class="input" aria-label="${s.label}">${s.options.map(o => option(o, s.value)).join('')}</select>`).join('');
        const rows = has.map(x => `<div class="line">
              <span class="line-name">${x.label}</span>
              ${selects(x)}
              <button type="button" onclick="weaponEditor.removeTrait('${x.key}')" class="btn-remove-x" aria-label="Remove ${x.label}">\u00d7</button>
            </div>`).join('');
        const groups = TRAIT_GROUPS.map(g => [g, more.filter(x => x.group === g)]).filter(([, list]) => list.length)
          .map(([g, list]) => `<optgroup label="${g}">${list.map(x => opt(x.key, x.label)).join('')}</optgroup>`).join('');
        const bar = `<div class="subpanel-bar"><button type="button" class="bar-toggle" aria-expanded="${this.traitsOpen}" onclick="weaponEditor.toggleTraits()"><span>SPECIAL TRAITS</span><span class="subpanel-meta">${has.length}</span></button></div>`;
        return !this.traitsOpen ? bar : `${bar}<div class="subpanel-body">${rows ? `<div class="lines">${rows}</div>` : ''}
          ${groups ? `<select onchange="weaponEditor.addTrait(this.value)" class="input" aria-label="Add a special trait"><option value="" selected disabled>+ Add trait</option>${groups}</select>` : ''}</div>`;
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
        w.dmg = v('wDmg');
        w.rof = Math.max(1, Number(v('wRof')) || 1);
        w.mod = Number(v('wMod')) || 0;
        w.magMax = Math.max(0, Number(v('wMag')) || 0);
        if (host.caliber) { if (v('wCaliber')) w.caliber = v('wCaliber'); else delete w.caliber; }
        const only = C.firesOnly(w), calibers = only ? C.firesCalibers(only.caliber) : [];   // an NPC loads a caliber it fires
        if (host.caliber && only && !calibers.includes(w.caliber)) { w.caliber = form.$('wCaliber').value = calibers[0]; syncCustomSelect(form.$('wCaliber')); }
        w.desc = String(form.$('wNotes').value || '');
        this.fits(w);
        if ([w.type, w.exotic, w.skillId, w.quality].join('|') !== this.sig) this.draw();
      }
    };
    const modal = new window.FormModal({
      id: host.id, title: host.title || 'EDIT WEAPON', saveLabel: 'SAVE WEAPON', size: 'mid',
      fields: [
        { row: 'cols-3', fields: [
          { type: 'text', id: 'wName', label: 'WEAPON NAME *', placeholder: 'e.g., Militech Avenger', wrapClass: 'span-2' },
          { type: 'select', id: 'wSkill', label: 'SKILL', options: [] }
        ] },
        { row: host.caliber ? 'cols-4' : 'cols-3', fields: [
          { type: 'select', id: 'wType', label: 'WEAPON TYPE', options: [['', 'Not set'], ...C.WEAPON_TYPES.map(t => [t.id, t.label])] },
          ...(host.caliber ? [{ type: 'select', id: 'wCaliber', label: 'CALIBER', options: [['', 'None'], ...C.AMMO_CALIBERS.map(c => [c, c])] }] : []),
          { type: 'select', id: 'wQuality', label: 'QUALITY', options: [['poor', 'Poor'], ['standard', 'Standard'], ['excellent', 'Excellent']], value: 'standard' },
          { type: 'select', id: 'wTable', label: 'RANGE TABLE', options: [['', 'By type'], ...Object.keys(C.SINGLE_DV).map(k => [k, k])] }
        ] },
        { row: 'cols-4', fields: [
          { type: 'text', id: 'wDmg', label: 'DMG', placeholder: '2d6', num: true },
          { type: 'number', id: 'wRof', label: 'ROF', min: 1, value: '1' },
          { type: 'number', id: 'wMod', label: 'MOD', value: '0' },
          { type: 'number', id: 'wMag', label: 'MAG SIZE', min: 0, value: '0' }
        ] },
        { group: 'subpanel', id: 'wAttach', fields: [] },
        { group: 'subpanel', id: 'wModes', fields: [] },
        { group: 'subpanel', id: 'wTraits', fields: [] },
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
        set('wNotes', w.desc || '');
        ed.mi = Math.min(Number(w.mode) || 0, weaponModes(w).length - 1);
        ed.traitsOpen = false;
        ed.sig = null;
      },
      onUpdate(form) { ed.pull(form); },
      read(form) { ed.pull(form); return form.ctx; },
      validate(ctx) { return String(ctx.w.name || '').trim() ? '' : 'Enter a weapon name.'; },
      store(ctx) {
        ctx.w.name = ctx.w.name.trim();
        TRAITS.filter(x => x.selects && !ctx.w[x.key]).forEach(x => { delete ctx.w[x.key]; });   // added, but nothing picked
        host.store(ctx);
      },
      refresh(ctx) { host.refresh && host.refresh(ctx); },
      onClose() { host.onClose && host.onClose(); }
    });
    window.weaponEditor = ed;
    return modal;
  }

  window.CPWeapons = Object.freeze({ MODE_PRESETS, weaponModes, activeMode, magOf, isThrown, roundsPerShot, modeTable, modeLabel, hasMultiplier, multiplierOf,
    modeAutoType, MELEE_KINDS, meleeKind, halfSpByDefault, weaponHalfSp, SKILL_NAMES, LIBRARY_SKILLS, CALIBER_BY_TYPE, LIBRARY_GROUPS, groupOf, hasTrait, traitFilters, searchText, averageDamage, traitTags, setKeyHolders,
    combatOf, cardHtml, makeEditor });
})();
