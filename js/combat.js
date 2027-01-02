// Cyberpunk RED combat data shared by the character sheet and both portals: canon ammunition and which
// calibers a weapon skill takes; range DV tables, weapon types and attachments. One copy, so the sheet and the GM's NPC weapons always agree.
// (The battlemap's firing, damage and crit rules live on the server, in campaign-content-setup.sql.)
(function () {
'use strict';
const AMMO_CALIBERS = ['Medium Pistol', 'Heavy Pistol', 'Very Heavy Pistol', 'Shotgun Slug', 'Shotgun Shell', 'Rifle', 'Arrow', 'Grenade', 'Rocket', 'Paintball',
  // rounds only one weapon fires
  'Flechette', 'Nova Tround', 'Sternmeyer Tround', 'ELO Card', 'Dreem Brick', 'Harpoon', 'Air Cannon Liquid', 'Molotov Cocktail', 'Other'];
// Canon ammunition (Cyberpunk RED core rulebook): which calibers each type comes in, its price category,
// and its rules as data, so the battlemap can apply them. 'Other' (type or caliber) is left open for homebrew.
const AMMO_BULLETS = ['Medium Pistol', 'Heavy Pistol', 'Very Heavy Pistol', 'Rifle'];
const NO_BASIC = ['Paintball', 'Flechette', 'Sternmeyer Tround', 'ELO Card', 'Air Cannon Liquid', 'Molotov Cocktail'];   // calibers that only come in their own types
const AMMO_CATALOG = [
  { type: 'Basic', cost: '10eb', costs: { 'Nova Tround': '10eb per 18', 'Dreem Brick': '20eb per 30', 'Harpoon': '' }, calibers: 'all', effect: 'Standard ammunition. No special features.', rules: {} },
  { type: 'Acid', cost: '10eb', costs: { 'Air Cannon Liquid': '10eb a shot' }, calibers: ['Paintball', 'Air Cannon Liquid'], effect: 'No damage. The armor it hits loses 1 SP.', rules: { noDamage: true, acid: 1 } },
  { type: 'Armor-Piercing', cost: '100eb', costs: { 'Sternmeyer Tround': '500eb per 80' }, calibers: [...AMMO_BULLETS, 'Shotgun Slug', 'Arrow', 'Grenade', 'Rocket', 'Sternmeyer Tround'], effect: 'Ablates armor by 2 instead of 1.', rules: { ablate: 2 } },
  { type: 'Armor-Piercing Flechette', source: 'Interface RED 2', cost: '100eb', calibers: ['Flechette'], effect: 'Ablates armor by 4 instead of 1.', rules: { ablate: 4 } },
  { type: 'Biotoxin', cost: '500eb', costs: { 'Air Cannon Liquid': '3 vials a shot' }, calibers: ['Arrow', 'Grenade', 'Air Cannon Liquid'], effect: 'No attack damage. DV15 Resist Torture/Drugs or 3d6 straight to HP. Armor isn\'t ablated.', rules: { noDamage: true, resist: { skill: 'Resist Torture/Drugs', dv: 15 }, onFail: { hp: '3d6' } } },
  { type: 'EMP', cost: '500eb', calibers: ['Grenade'], effect: 'No attack damage. DV15 Cybertech or 2 pieces of cyberware/electronics are disabled for 1 minute.', rules: { noDamage: true, resist: { skill: 'Cybertech', dv: 15 }, onFail: { disable: 2 } } },
  { type: 'Expansive', cost: '100eb', calibers: [...AMMO_BULLETS, 'Shotgun Slug', 'Arrow'], effect: 'A Foreign Object Critical Injury also rolls a second, non-Foreign Object injury (no Bonus Damage).', rules: { expansive: true } },
  { type: 'Flashbang', cost: '100eb', calibers: ['Grenade'], effect: 'No attack damage. DV15 Resist Torture/Drugs or Damaged Eye and Damaged Ear for 1 minute.', rules: { noDamage: true, resist: { skill: 'Resist Torture/Drugs', dv: 15 }, onFail: { injuries: ['damaged_eye', 'damaged_ear'] } } },
  { type: 'Incendiary', cost: '100eb', costs: { 'Molotov Cocktail': '20eb each' }, calibers: [...AMMO_BULLETS, 'Shotgun Shell', 'Arrow', 'Grenade', 'Molotov Cocktail'], effect: 'Damage through armor sets the target on fire: 2 HP at the end of each of their turns until put out.', rules: { ignite: 2 } },
  { type: 'Poison', cost: '100eb', costs: { 'Air Cannon Liquid': '3 vials a shot' }, calibers: ['Arrow', 'Grenade', 'Air Cannon Liquid'], effect: 'No attack damage. DV13 Resist Torture/Drugs or 2d6 straight to HP. Armor isn\'t ablated.', rules: { noDamage: true, resist: { skill: 'Resist Torture/Drugs', dv: 13 }, onFail: { hp: '2d6' } } },
  { type: 'Rubber', cost: '10eb', calibers: [...AMMO_BULLETS, 'Shotgun Slug', 'Arrow'], effect: 'No Critical Injuries, no armor ablation, and can\'t take a target below 1 HP.', rules: { rubber: true } },
  { type: 'Sleep', cost: '500eb', calibers: ['Arrow', 'Grenade'], effect: 'No attack damage. DV13 Resist Torture/Drugs or Prone and Unconscious for 1 minute.', rules: { noDamage: true, resist: { skill: 'Resist Torture/Drugs', dv: 13 }, onFail: { unconscious: true } } },
  { type: 'Smart', cost: '500eb', costs: { 'Nova Tround': '500eb per 18' }, calibers: [...AMMO_BULLETS, 'Arrow', 'Rocket', 'Nova Tround'], effect: 'Needs a Targeting Scope. A single shot that misses by 4 or less gets a second try at +10.', rules: { smart: true } },
  { type: 'Smoke', cost: '50eb', calibers: ['Grenade'], effect: 'No attack. Fills a 10 by 10 m area with smoke for 1 minute.', rules: { noDamage: true, area: 'smoke' } },
  { type: 'Teargas', cost: '50eb', calibers: ['Grenade'], effect: 'No attack damage. Meat eyes: DV13 Resist Torture/Drugs or Damaged Eye for 1 minute.', rules: { noDamage: true, resist: { skill: 'Resist Torture/Drugs', dv: 13 }, onFail: { injuries: ['damaged_eye'] } } },
  // Interface RED Volume 5, Solo of Fortune 2045 ("Amazing Ammo", "Combat Chemistry"). Costs are per 10 rounds unless marked "each"
  { type: 'Airburst', source: 'Interface RED 5', cost: '125eb each', calibers: ['Grenade', 'Rocket'], effect: 'Load with three doses of one Street Drug. No attack damage: meat targets hit are gassed with a dose. Nasal filters and gas masks prevent it.', rules: { noDamage: true, drug: { doses: 3, meatOnly: true, filtersBlock: true } } },
  { type: 'Arrowhypo', source: 'Interface RED 5', cost: '100eb each', calibers: ['Arrow'], effect: 'Load with one dose of a Street Drug. No attack damage: a meat target hit is injected with it. Recoverable like a Basic Arrow.', rules: { noDamage: true, drug: { doses: 1, meatOnly: true }, recoverable: true } },
  { type: 'Burrowing', source: 'Interface RED 5', cost: '40eb', calibers: [...AMMO_BULLETS, 'Shotgun Slug', 'Shotgun Shell', 'Arrow'], effect: 'Its Critical Injuries can\'t be Quick Fixed unless the Quick Fix removes them permanently. Quick Fix and Treatment DVs for them +2.', rules: { critNoQuickFix: true, critTreatDv: 2 } },
  { type: 'Explosive', source: 'Interface RED 5', cost: '100eb', calibers: [...AMMO_BULLETS, 'Shotgun Slug', 'Arrow'], effect: 'No Aimed Shots. -2 to attacks. 5s on the damage dice count as 6s for Critical Injuries only.', rules: { noAimed: true, atk: -2, critFives: true } },
  { type: 'High Precision', source: 'Interface RED 5', cost: '100eb', calibers: [...AMMO_BULLETS, 'Shotgun Slug', 'Arrow'], effect: 'With the weapon\'s skill at 7+ or Combat Awareness 1+: +1 to hit in Single Shot Mode, +2 on an Aimed Shot.', rules: { atkSingle: 1, atkAimed: 2, needs: { skill: 7, combatAwareness: 1 } } },
  { type: 'High Velocity', source: 'Interface RED 5', cost: '40eb', calibers: [...AMMO_BULLETS], effect: 'Anyone dodging it takes -2 to their check.', rules: { dodge: -2 } },
  { type: 'Hyper Expansive', source: 'Interface RED 5', cost: '100eb', calibers: [...AMMO_BULLETS, 'Shotgun Slug', 'Shotgun Shell', 'Arrow'], effect: 'Each Critical Injury it causes adds a second one the target doesn\'t already have, with no Bonus Damage.', rules: { critExtra: 'new', critExtraBonus: false } },
  { type: 'Serrated Arrow/Hollow Point', source: 'Interface RED 5', cost: '30eb', calibers: [...AMMO_BULLETS, 'Shotgun Slug', 'Arrow'], effect: 'First Critical Injury in an attack also raises the target\'s Base Death Save Penalty by 1. A Foreign Object injury adds a second, non-Foreign Object one, with Bonus Damage.', rules: { critDeathSave: 1, critExtra: 'foreign_object', critExtraBonus: true } },
  { type: 'Tracer', source: 'Interface RED 5', cost: '40eb', calibers: [...AMMO_BULLETS], effect: '+1 to the Skill Check when firing in Autofire Mode.', rules: { atkAuto: 1 } },
  { type: 'Small Game', source: 'Interface RED 4', cost: '10eb per 100', calibers: [...AMMO_BULLETS], effect: '2d6 less damage in Single Shot (at least 1d6). Autofire goes down by 1 (to 3 at the lowest).', rules: { lessDice: 2, lessAuto: 1 } },
  { type: 'ELO Cards', source: 'Interface RED 3', cost: '', calibers: ['ELO Card'], effect: 'Elflines Online the TCG cards. They can be recovered after they are fired.', rules: {} },
  { type: 'Playing Cards', source: 'Interface RED 3', cost: '5eb a deck', calibers: ['ELO Card'], effect: 'The Duel Caster acts like a Poor Quality Weapon.', rules: {} }
];
const ammoInfo = type => AMMO_CATALOG.find(c => c.type === type) || null;
// what it costs: per 10 rounds unless it says otherwise. Some calibers have their own price (costs)
const ammoCost = (type, caliber) => { const a = ammoInfo(type); return a ? a.costs?.[caliber] ?? a.cost : ''; };
// the canon types a caliber comes in (an 'Other' caliber takes anything); the sheet adds 'Other' for homebrew
function ammoTypesFor(caliber) {
  return AMMO_CATALOG.filter(c => caliber === 'Other' || (c.calibers === 'all' ? !NO_BASIC.includes(caliber) : c.calibers.includes(caliber))).map(c => c.type);
}

// Ammo a weapon's skill can take ('Other' is always allowed)
const AMMO_BY_SKILL = {
  handgun: ['Medium Pistol', 'Heavy Pistol', 'Very Heavy Pistol'],
  shoulder_arms: ['Rifle', 'Shotgun Slug', 'Shotgun Shell'],
  autofire: ['Medium Pistol', 'Heavy Pistol', 'Very Heavy Pistol', 'Rifle'],
  heavy_weapons: ['Grenade', 'Rocket'],
  archery: ['Arrow'],
  athletics: ['Grenade']   // thrown: the grenades on your belt are the magazine, filled from storage
};
// ---------- Range: Interface RED Volume 5, Solo of Fortune 2045 ----------
// Expanded Single Shot DVs (it includes the core rulebook's types): distance bands in m/yds, null = out of range.
const RANGE_BANDS = [6, 12, 25, 50, 100, 200, 400, 800];
const SINGLE_DV = {
  'Snubnose Pistol':     [12, 14, 20, 26, 35, null, null, null],
  'Pistol':              [13, 15, 20, 25, 30, 35, null, null],
  'Long Barrel Pistol':  [15, 13, 14, 19, 20, 22, 30, null],
  'Subcompact SMG':      [13, 13, 14, 21, 27, 30, null, null],
  'SMG':                 [15, 13, 15, 20, 25, 25, 30, null],
  'Short Barrel Shotgun':[12, 14, 23, 27, 32, null, null, null],
  'Shotgun':             [13, 15, 20, 25, 30, 35, null, null],
  'Long Barrel Shotgun': [14, 16, 15, 18, 25, 28, null, null],
  'Carbine':             [16, 15, 13, 15, 20, 25, 30, null],
  'Assault Rifle':       [17, 16, 15, 13, 15, 20, 25, 30],
  'Battle Rifle':        [18, 16, 16, 14, 14, 19, 24, 29],
  'Marksman Rifle':      [20, 18, 17, 15, 14, 18, 21, 27],
  'Scout Rifle':         [21, 20, 19, 18, 17, 17, 19, 24],
  'Sniper Rifle':        [30, 25, 25, 20, 15, 16, 17, 20],
  'Anti-materiel Rifle': [30, 30, 28, 22, 15, 15, 16, 17],
  'Shortbow':            [13, 14, 16, 21, 22, null, null, null],
  'Bow':                 [15, 13, 15, 17, 20, 22, null, null],
  'Longbow':             [17, 15, 13, 15, 17, 20, 22, null],
  'Grenade Launcher':    [16, 15, 15, 17, 20, 22, 25, null],
  'Rocket Launcher':     [17, 16, 15, 15, 20, 20, 25, 30],
  'Missile Launcher':    [30, 25, 25, 20, 17, 20, 20, 20],
  // thrown grenades: the Grenade Launcher's DVs, out to 25 m/yds
  'Thrown Grenade':      [16, 15, 15, null, null, null, null, null]
};
// Expanded Autofire DVs: only out to 100 m/yds
const AUTOFIRE_DV = {
  'Machine Pistol': [17, 20, 22, 27, 30],
  'SMG':            [20, 17, 20, 25, 30],
  'Assault Rifle':  [22, 20, 17, 20, 25],
  'Machine Gun':    [21, 18, 18, 19, 25]
};
const AUTOFIRE_TYPES = Object.keys(AUTOFIRE_DV);
// the DV for a distance in m on a range table (null: out of range)
function rangeBand(m) { const i = RANGE_BANDS.findIndex(top => m <= top); return i < 0 ? null : i; }
function singleDv(table, m) { const row = SINGLE_DV[table], i = rangeBand(m); return row && i !== null ? row[i] ?? null : null; }
function autofireDv(type, m) { const row = AUTOFIRE_DV[type], i = rangeBand(m); return row && i !== null ? row[i] ?? null : null; }

// ---------- Weapon types: the core rulebook's ranged weapons, plus Machine Guns (Interface RED 5) ----------
// family: which Range Table Modifications and attachments fit; table: the default range table; auto: the Autofire a mode uses
const WEAPON_TYPES = [
  { id: 'medium_pistol',    label: 'Medium Pistol',     skill: 'handgun',       family: 'pistol',   table: 'Pistol',           auto: 'Machine Pistol' },
  { id: 'heavy_pistol',     label: 'Heavy Pistol',      skill: 'handgun',       family: 'pistol',   table: 'Pistol',           auto: 'Machine Pistol' },
  { id: 'vh_pistol',        label: 'Very Heavy Pistol', skill: 'handgun',       family: 'pistol',   table: 'Pistol',           auto: 'Machine Pistol' },
  { id: 'smg',              label: 'SMG',               skill: 'handgun',       family: 'smg',      table: 'SMG',              auto: 'SMG' },
  { id: 'heavy_smg',        label: 'Heavy SMG',         skill: 'handgun',       family: 'smg',      table: 'SMG',              auto: 'SMG' },
  { id: 'shotgun',          label: 'Shotgun',           skill: 'shoulder_arms', family: 'shotgun',  table: 'Shotgun',          auto: 'Machine Pistol' },
  { id: 'assault_rifle',    label: 'Assault Rifle',     skill: 'shoulder_arms', family: 'rifle',    table: 'Assault Rifle',    auto: 'Assault Rifle' },
  { id: 'sniper_rifle',     label: 'Sniper Rifle',      skill: 'shoulder_arms', family: 'sniper',   table: 'Sniper Rifle',     auto: null },
  { id: 'bow',              label: 'Bow',               skill: 'archery',       family: 'bow',      table: 'Bow',              auto: null },
  { id: 'crossbow',         label: 'Crossbow',          skill: 'archery',       family: 'bow',      table: 'Bow',              auto: null },
  { id: 'grenade_launcher', label: 'Grenade Launcher',  skill: 'heavy_weapons', family: 'launcher', table: 'Grenade Launcher', auto: null },
  { id: 'rocket_launcher',  label: 'Rocket Launcher',   skill: 'heavy_weapons', family: 'launcher', table: 'Rocket Launcher',  auto: null },
  { id: 'thrown_grenade',   label: 'Thrown Grenade',    skill: 'athletics',     family: 'thrown',   table: 'Thrown Grenade',   auto: null },
  // takes attachments as an Assault Rifle
  { id: 'machine_gun',      label: 'Machine Gun',       skill: 'heavy_weapons', family: 'rifle',    table: 'Assault Rifle',    auto: 'Machine Gun' }
];
const weaponType = id => WEAPON_TYPES.find(t => t.id === id) || null;
// Range Table Modification: each family's barrels and the range table each gives
const RANGE_MODS = {
  pistol:   [['Pistol Snub Barrel', 'Snubnose Pistol'], ['Pistol Barrel', 'Pistol'], ['Pistol Long Barrel', 'Long Barrel Pistol']],
  smg:      [['SMG Short Barrel', 'Subcompact SMG'], ['SMG Barrel', 'SMG']],
  shotgun:  [['Shotgun Short Barrel', 'Short Barrel Shotgun'], ['Shotgun Barrel', 'Shotgun'], ['Shotgun Choke', 'Long Barrel Shotgun']],
  rifle:    [['Carbine Barrel', 'Carbine'], ['Assault Barrel', 'Assault Rifle'], ['Battle Barrel', 'Battle Rifle'], ['Marksman Barrel', 'Marksman Rifle']],
  sniper:   [['Sniper Scout Barrel', 'Scout Rifle'], ['Sniper Barrel', 'Sniper Rifle'], ['Sniper Long Barrel', 'Anti-materiel Rifle']],
  bow:      [['Short Limbs', 'Shortbow'], ['Standard Limbs', 'Bow'], ['Long Limbs', 'Longbow']],
  launcher: [['Short Tube', 'Grenade Launcher'], ['Standard Tube', 'Rocket Launcher'], ['Long Tube', 'Missile Launcher']]
};

// ---------- Weapon attachments ----------
// slots: attachment slots used (non-exotic weapons have 3); exotic: can go on Exotic Weapons; families: where it fits (null = any ranged);
// choice: options the owner picks; rules: what the map uses (see weaponCombat). Core rulebook + Interface RED Volume 5.
const ATTACHMENTS = [
  { id: 'smartgun_link', name: 'Smartgun Link', source: 'Core', cost: '500eb', slots: 2, exotic: false, families: null,
    effect: '+1 to ranged attacks while connected through Interface Plugs or a Subdermal Grip (needs a Neural Link).', rules: { atk: 1, needsLink: true } },
  { id: 'sniping_scope', name: 'Sniping Scope', source: 'Core', cost: '100eb', slots: 1, exotic: false, families: null,
    effect: '+1 to Single Shots and Aimed Shots at targets 51 m/yds or further away. Doesn\'t stack with Teleoptics.', rules: { atkFar: 1 } },
  { id: 'ir_scope', name: 'Infrared Nightvision Scope', source: 'Core', cost: '500eb', slots: 1, exotic: false, families: null,
    effect: 'Ignore penalties from darkness, smoke, fog and similar obscurement when attacking.', rules: { seeThrough: true } },
  { id: 'range_mod', name: 'Range Table Modification', source: 'Interface RED 5', cost: '100eb', slots: 0, exotic: true, families: null, choice: 'range',
    effect: 'Fires on the chosen barrel\'s Range Table. Damage, ammunition and everything else stay the same. One at a time.', rules: { table: true } },
  { id: 'ammo_compat', name: 'Ammunition Compatibility Internals', source: 'Interface RED 5', cost: '100eb', slots: 0, exotic: true, families: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper'],
    effect: 'Fires all Non-Basic ammunition of any category it could fire before. DV17 Weaponstech to install; can\'t be removed.', rules: { anyAmmo: true } },
  { id: 'reinforced_string', name: 'Reinforced String', source: 'Interface RED 5', cost: '250eb', slots: 0, exotic: true, families: ['bow'],
    effect: '+1d6 damage (max 5d6) outside a Kyudo Stance. Two-handed unless in cyberware. DV17 Archery or Weaponstech; can\'t be removed.', rules: { dmgDie: 1, dmgMax: 5 } },
  { id: 'sniper_rechamber', name: 'Sniper Rifle Rechamber', source: 'Interface RED 5', cost: '300eb', slots: 0, exotic: true, families: ['sniper'],
    effect: '+1d6 damage (max 6d6). DV17 Weaponstech; can\'t be removed.', rules: { dmgDie: 1, dmgMax: 6 } },
  { id: 'compat_rail', name: 'Compatibility Rail', source: 'Interface RED 5', cost: '50eb', slots: 0, exotic: true, exoticOnly: true, families: null,
    effect: 'Gives an Exotic Weapon one Attachment Slot for a Scope. DV17 Weaponstech.', rules: { scopeSlot: 1 } },
  { id: 'pistol_autosear', name: 'Pistol Autosear', source: 'Interface RED 5', cost: '100eb', slots: 0, exotic: true, families: ['pistol'],
    effect: 'Adds Autofire (Machine Pistol 3) and Suppressive Fire; Machine Pistol 4 on an Excellent pistol or one that already had Autofire. Not for pistols that only fire slugs, shells or arrows.', rules: { grantsAuto: 'Machine Pistol' } },
  { id: 'shotgun_acg', name: 'Shotgun Automatic Control Group', source: 'Interface RED 5', cost: '100eb', slots: 0, exotic: true, families: ['shotgun'],
    effect: 'Slugs: Autofire (Machine Pistol 3, or 4 on Excellent / already Autofire), 4 slugs a shot. Shells: Shotgun Shell mode can spend 4 shells and use Autofire; -3 to dodge it. DV17 Weaponstech.', rules: { grantsAuto: 'Machine Pistol', rounds: 4 } },
  { id: 'smg_cyclic', name: 'SMG Cyclic Internals', source: 'Interface RED 5', cost: '100eb', slots: 0, exotic: true, families: ['smg'], choice: 'cyclic',
    effect: 'Replaces Autofire (SMG 3) with Autofire (SMG 4) or (Machine Pistol 4). DV17 Weaponstech.', rules: { autofireSwap: true } }
];
const CYCLIC_CHOICES = [['SMG', 4], ['Machine Pistol', 4]];
const attachment = id => ATTACHMENTS.find(a => a.id === id) || null;
// the attachments a weapon of this type can take (exotic: only those that say so)
function attachmentsFor(typeId, exotic) {
  const t = weaponType(typeId);
  if (t && t.family === 'thrown') return [];   // nothing attaches to a thrown grenade
  return ATTACHMENTS.filter(a => (exotic ? a.exotic : !a.exoticOnly) && (!a.families || (t && a.families.includes(t.family))));
}
// (built: one the weapon comes with. An Exotic can have any of them, and it takes no slot)
function attachmentSlots(exotic, list) {
  const used = (list || []).reduce((n, x) => n + (x.built ? 0 : (attachment(x.id) || {}).slots || 0), 0);
  const scope = (list || []).some(x => x.id === 'compat_rail') ? 1 : 0;
  return { used, max: (exotic ? 0 : 3) + scope };
}

// ---------- What the map needs to know about a weapon ----------
// a Smartgun Link, fitted or built in (smart: the weapon won't fire unless it's connected)
const hasSmartgun = w => Boolean(w) && (w.smart === true || (Array.isArray(w.attachments) && w.attachments.some(x => x.id === 'smartgun_link')));
// w: { type, quality ('poor' | 'standard' | 'excellent'), exotic, rangeTable (the weapon's own, when its listing names one),
//      attachments: [{ id, choice }] }; linked: the shooter can use a smartgun (Neural Link + Interface Plugs or Subdermal Grip).
// Returns the range table it fires Single Shots on, and its ATK bonuses: atk (always) and atkFar (51 m/yds+, Single Shot / Aimed).
function weaponCombat(w, linked) {
  const t = weaponType(w && w.type), list = Array.isArray(w && w.attachments) ? w.attachments : [];
  let table = (w && w.rangeTable && SINGLE_DV[w.rangeTable]) ? w.rangeTable : (t ? t.table : null);
  const mod = list.find(x => x.id === 'range_mod');
  if (mod && SINGLE_DV[mod.choice]) table = mod.choice;
  const has = id => list.some(x => x.id === id);
  const atk = (w && w.quality === 'excellent' ? 1 : 0) + (hasSmartgun(w) && linked ? 1 : 0);
  // Autofire an attachment gives or changes: Autosear / Automatic Control Group (x4 on an Excellent weapon), Cyclic Internals
  const grant = list.map(x => attachment(x.id)).find(a => a && a.rules.grantsAuto);
  const cyclic = list.find(x => x.id === 'smg_cyclic');
  const cyc = cyclic && (CYCLIC_CHOICES.find(c => c[0] === cyclic.choice) || CYCLIC_CHOICES[0]);
  const autoType = cyc ? cyc[0] : grant ? grant.rules.grantsAuto : (t ? t.auto : null);
  const autoMult = cyc ? cyc[1] : grant ? (w.quality === 'excellent' ? 4 : 3) : null;
  // seeThrough: an Infrared Nightvision Scope (no smoke or darkness penalty)
  return { table, atk, atkFar: has('sniping_scope') ? 1 : 0, seeThrough: has('ir_scope'), autoType, autoMult, grantsAuto: Boolean(grant) };
}

// damage dice the attachments add (+1d6 each, up to the attachment's maximum number of dice)
function attachmentDamage(w, dmg) {
  const add = (Array.isArray(w && w.attachments) ? w.attachments : []).map(x => attachment(x.id)).filter(a => a && a.rules.dmgDie).map(a => a.rules);
  const mt = add.length ? /^\s*(\d+)\s*d\s*6(.*)$/i.exec(String(dmg || '')) : null;
  if (!mt) return dmg;
  return `${add.reduce((n, r) => Math.min(r.dmgMax || 99, n + r.dmgDie), Number(mt[1]))}d6${mt[2]}`;
}

// ---------- What a weapon can be loaded with ----------
// FIRES ONLY: 'Caliber|Type', where the type may be empty (any), 'Non-Basic' or two of them ('Smoke,Teargas'). null when the weapon isn't limited.
const NON_BASIC = 'Non-Basic';
// the calibers it can name: 'Shotgun' stands for slugs and shells alike
const SHOTGUN_ROUNDS = ['Shotgun Slug', 'Shotgun Shell'];
const FIRES_CALIBERS = [...AMMO_CALIBERS.filter(c => c !== 'Other').map(c => [c, c]), ['Shotgun', 'Shotgun Slug or Shell']];
const firesCalibers = caliber => caliber === 'Shotgun' ? SHOTGUN_ROUNDS : [caliber];
const firesTypes = caliber => [NON_BASIC, ...new Set(firesCalibers(caliber).flatMap(ammoTypesFor))];
function firesOnly(w) {
  const [caliber, type = ''] = String((w && w.fires) || '').split('|');
  if (!caliber) return null;
  // Ammunition Compatibility Internals: every Non-Basic type of that caliber, as well as what it fired before
  const anyAmmo = (Array.isArray(w.attachments) ? w.attachments : []).some(x => x.id === 'ammo_compat');
  return { caliber, type: !anyAmmo ? type : type === 'Basic' ? '' : type && NON_BASIC };
}
function firesOnlyText(w) {
  const only = firesOnly(w);
  if (only && only.type.includes(only.caliber)) return `${only.type} only`;   // (Armor-Piercing Flechette)
  return only ? `${only.type.replace(',', ' or ')} ${FIRES_CALIBERS.find(([c]) => c === only.caliber)?.[1] || only.caliber} only`.trim() : '';
}
// the one round a weapon takes, when its FIRES ONLY names just one
function soleAmmo(w) {
  const only = firesOnly(w);
  return only && only.type && only.type !== NON_BASIC && only.caliber !== 'Shotgun' && !only.type.includes(',') ? { caliber: only.caliber, type: only.type } : null;
}
// can this weapon be loaded with this ammo? FIRES ONLY decides, else its skill (unknown skills and 'Other' ammo always can)
function takesAmmo(w, caliber, type) {
  const only = firesOnly(w);
  if (only) return firesCalibers(only.caliber).includes(caliber) && (!only.type || (only.type === NON_BASIC ? type !== 'Basic' : only.type.split(',').includes(type)));
  const fits = AMMO_BY_SKILL[w.skillId];
  return !fits || caliber === 'Other' || fits.includes(caliber);
}

window.CPCombat = Object.freeze({ AMMO_CALIBERS, AMMO_BULLETS, AMMO_CATALOG, ammoInfo, ammoCost, ammoTypesFor, SHOTGUN_ROUNDS, FIRES_CALIBERS, firesCalibers, firesTypes, firesOnly, firesOnlyText, soleAmmo, takesAmmo,
  RANGE_BANDS, SINGLE_DV, AUTOFIRE_DV, AUTOFIRE_TYPES, rangeBand, singleDv, autofireDv,
  WEAPON_TYPES, weaponType, RANGE_MODS, ATTACHMENTS, CYCLIC_CHOICES, attachment, attachmentsFor, attachmentSlots, hasSmartgun, weaponCombat, attachmentDamage });
})();
