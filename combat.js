// Cyberpunk RED combat data shared by the character sheet and both portals: canon ammunition and which
// calibers a weapon skill takes. One copy, so the sheet and the GM's NPC weapons always agree.
// (The battlemap's firing, damage and crit rules live on the server, in campaign-content-setup.sql.)
(function () {
'use strict';
const AMMO_CALIBERS = ['Medium Pistol', 'Heavy Pistol', 'Very Heavy Pistol', 'Shotgun Slug', 'Shotgun Shell', 'Rifle', 'Arrow', 'Grenade', 'Rocket', 'Other'];
// Canon ammunition (Cyberpunk RED core rulebook): which calibers each type comes in, its price category,
// and its rules as data, so the battlemap can apply them. 'Other' (type or caliber) is left open for homebrew.
const AMMO_BULLETS = ['Medium Pistol', 'Heavy Pistol', 'Very Heavy Pistol', 'Rifle'];
const AMMO_CATALOG = [
  { type: 'Basic', cost: '10eb', calibers: 'all', effect: 'Standard ammunition. No special features.', rules: {} },
  { type: 'Armor-Piercing', cost: '100eb', calibers: [...AMMO_BULLETS, 'Shotgun Slug', 'Arrow', 'Grenade', 'Rocket'], effect: 'Ablates armor by 2 instead of 1.', rules: { ablate: 2 } },
  { type: 'Biotoxin', cost: '500eb', calibers: ['Arrow', 'Grenade'], effect: 'No attack damage. DV15 Resist Torture/Drugs or 3d6 straight to HP. Armor isn\'t ablated.', rules: { noDamage: true, resist: { skill: 'Resist Torture/Drugs', dv: 15 }, onFail: { hp: '3d6' } } },
  { type: 'EMP', cost: '500eb', calibers: ['Grenade'], effect: 'No attack damage. DV15 Cybertech or 2 pieces of cyberware/electronics are disabled for 1 minute.', rules: { noDamage: true, resist: { skill: 'Cybertech', dv: 15 }, onFail: { disable: 2 } } },
  { type: 'Expansive', cost: '100eb', calibers: [...AMMO_BULLETS, 'Shotgun Slug', 'Arrow'], effect: 'A Foreign Object Critical Injury also rolls a second, non-Foreign Object injury (no Bonus Damage).', rules: { expansive: true } },
  { type: 'Flashbang', cost: '100eb', calibers: ['Grenade'], effect: 'No attack damage. DV15 Resist Torture/Drugs or Damaged Eye and Damaged Ear for 1 minute.', rules: { noDamage: true, resist: { skill: 'Resist Torture/Drugs', dv: 15 }, onFail: { injuries: ['damaged_eye', 'damaged_ear'] } } },
  { type: 'Incendiary', cost: '100eb', calibers: [...AMMO_BULLETS, 'Shotgun Shell', 'Arrow', 'Grenade'], effect: 'Damage through armor sets the target on fire: 2 HP at the end of each of their turns until put out.', rules: { ignite: 2 } },
  { type: 'Poison', cost: '100eb', calibers: ['Arrow', 'Grenade'], effect: 'No attack damage. DV13 Resist Torture/Drugs or 2d6 straight to HP. Armor isn\'t ablated.', rules: { noDamage: true, resist: { skill: 'Resist Torture/Drugs', dv: 13 }, onFail: { hp: '2d6' } } },
  { type: 'Rubber', cost: '10eb', calibers: [...AMMO_BULLETS, 'Shotgun Slug', 'Arrow'], effect: 'No Critical Injuries, no armor ablation, and can\'t take a target below 1 HP.', rules: { rubber: true } },
  { type: 'Sleep', cost: '500eb', calibers: ['Arrow', 'Grenade'], effect: 'No attack damage. DV13 Resist Torture/Drugs or Prone and Unconscious for 1 minute.', rules: { noDamage: true, resist: { skill: 'Resist Torture/Drugs', dv: 13 }, onFail: { unconscious: true } } },
  { type: 'Smart', cost: '500eb', calibers: [...AMMO_BULLETS, 'Arrow', 'Rocket'], effect: 'Needs a Targeting Scope. A single shot that misses by 4 or less gets a second try at +10.', rules: { smart: true } },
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
  { type: 'Tracer', source: 'Interface RED 5', cost: '40eb', calibers: [...AMMO_BULLETS], effect: '+1 to the Skill Check when firing in Autofire Mode.', rules: { atkAuto: 1 } }
];
const ammoInfo = type => AMMO_CATALOG.find(c => c.type === type) || null;
// the canon types a caliber comes in (an 'Other' caliber takes anything); the sheet adds 'Other' for homebrew
function ammoTypesFor(caliber) {
  return AMMO_CATALOG.filter(c => caliber === 'Other' || c.calibers === 'all' || c.calibers.includes(caliber)).map(c => c.type);
}

// Ammo a weapon's skill can take ('Other' is always allowed)
const AMMO_BY_SKILL = {
  handgun: ['Medium Pistol', 'Heavy Pistol', 'Very Heavy Pistol'],
  shoulder_arms: ['Rifle', 'Shotgun Slug', 'Shotgun Shell'],
  autofire: ['Medium Pistol', 'Heavy Pistol', 'Very Heavy Pistol', 'Rifle'],
  heavy_weapons: ['Grenade', 'Rocket'],
  archery: ['Arrow']
};
// can a magazine of this weapon skill take this caliber? (unknown skills and 'Other' ammo always can)
function ammoFits(skillId, caliber) {
  const fits = AMMO_BY_SKILL[skillId];
  return !fits || caliber === 'Other' || fits.includes(caliber);
}

window.CPCombat = Object.freeze({ AMMO_CALIBERS, AMMO_BULLETS, AMMO_CATALOG, AMMO_BY_SKILL, ammoInfo, ammoTypesFor, ammoFits });
})();
