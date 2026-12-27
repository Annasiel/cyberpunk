// Template NPCs for the GM Portal: the source stat blocks (Cyberpunk RED core rulebook pages 412-416; R. Talsorian's free
// Hardened Mooks and Hardened Lieutenants DLCs), and how a Named NPC or a map copy follows its template.
// A template holds an NPC's stats, HP and SP, skills, weapons (Library links), cyberware and gear. Weapons are the
// core Library weapons (core_weapons on the server). Skill values are Skill Bases, as the source prints them.
(function () {
  'use strict';
  const STATS = ['INT', 'REF', 'DEX', 'TECH', 'COOL', 'WILL', 'LUCK', 'MOVE', 'BODY', 'EMP'];
  const TIERS = [['mook', 'Mook'], ['lieutenant', 'Lieutenant'], ['miniboss', 'Mini Boss'], ['boss', 'Boss']];
  // 'INT REF DEX TECH COOL WILL LUCK MOVE BODY EMP' -> stats (LUCK: none)
  const stats = s => Object.fromEntries(s.split(' ').map((v, i) => [STATS[i], Number(v) || 0]));
  // 'Athletics 9, Brawling 11, ...' -> [{ name, value }]
  const skills = s => s.split(/,\s*/).map(x => { const m = /^(.*\S)\s+(\d+)$/.exec(x.trim()); return { name: m[1], value: Number(m[2]) }; });
  const cw = s => s ? s.split(/,\s*/).map(name => ({ name })) : [];
  const wpn = s => s.split(' ').map(id => { const [lib, ammo] = id.split('@'); return ammo ? { lib: `core:${lib}`, ammo } : { lib: `core:${lib}` }; });
  const T = (id, source, tier, name, st, hp, sp, weapons, sk, cyber, gear, notes) =>
    ({ id: `${source === 'Hardened' ? 'hardened' : 'core'}:${id}`, kind: 'template', builtin: true,
       data: { name, tier, source, stats: stats(st), hpMax: hp, spHead: sp, spBody: sp, weapons: wpn(weapons), skills: skills(sk), cyberware: cw(cyber), gear, notes: notes || '' } });

  const BUILTIN = [
    // ---- Core rulebook (pages 412-416) ----
    T('bodyguard', 'Core', 'mook', 'Bodyguard', '3 6 5 2 4 4 0 4 6 3', 35, 7, 'pq_shotgun vh_pistol',
      'Athletics 9, Brawling 11, Concentration 6, Conversation 5, Drive Land Vehicle 10, Education 5, Endurance 9, Evasion 7, First Aid 4, Handgun 10, Human Perception 5, Interrogation 6, Language (Native) 5, Language (Streetslang) 5, Local Expert (Your Home) 5, Perception 9, Persuasion 6, Resist Torture/Drugs 8, Shoulder Arms 10, Stealth 7',
      '', 'Armor: Kevlar\nSlug Ammo x25, Very Heavy Pistol Ammo x25, Radio Communicator'),
    T('boosterganger', 'Core', 'mook', 'Boosterganger', '2 6 5 2 4 2 0 4 2 3', 20, 4, 'pq_vh_pistol rippers',
      'Athletics 9, Brawling 9, Conceal/Reveal Object 4, Concentration 4, Conversation 5, Drive Land Vehicle 10, Education 4, Endurance 6, Evasion 7, First Aid 4, Handgun 12, Human Perception 5, Interrogation 6, Language (Native) 4, Language (Streetslang) 4, Local Expert (Your Home) 4, Melee Weapon 11, Perception 6, Persuasion 6, Resist Torture/Drugs 4, Stealth 7',
      'Rippers, Techhair', 'Armor: Leather\nVH Pistol Ammo x30, Disposable Cellphone'),
    T('road_ganger', 'Core', 'mook', 'Road Ganger', '4 6 4 4 3 3 0 3 3 3', 25, 4, 'vh_pistol bow light_melee',
      'Archery 10, Athletics 10, Brawling 6, Concentration 5, Conversation 6, Drive Land Vehicle 12, Education 6, Endurance 5, Evasion 6, First Aid 6, Handgun 10, Human Perception 5, Land Vehicle Tech 10, Language (Native) 6, Language (Streetslang) 6, Local Expert (Your Home) 6, Melee Weapon 8, Perception 6, Persuasion 5, Stealth 8, Tracking 8, Wilderness Survival 8',
      'Neural Link, Interface Plugs', 'Armor: Leather\nVH Pistol Ammo x20, Arrow Ammo x20, Rope, Flashlight'),
    T('security_operative', 'Core', 'mook', 'Security Operative', '3 7 4 2 2 3 0 3 5 3', 30, 7, 'pq_assault_rifle vh_pistol medium_melee',
      'Athletics 8, Autofire 10, Brawling 6, Concentration 7, Conversation 5, Education 5, Evasion 6, First Aid 4, Handgun 10, Human Perception 5, Interrogation 6, Language (Native) 5, Language (Streetslang) 5, Local Expert (Your Home) 5, Melee Weapon 6, Perception 5, Persuasion 4, Resist Torture/Drugs 5, Shoulder Arms 10, Stealth 6',
      '', 'Armor: Kevlar\nRifle Ammo x40, VH Pistol Ammo x20, Radio Communicator'),
    T('netrunner', 'Core', 'lieutenant', 'Netrunner', '7 5 4 7 4 5 0 5 3 4', 30, 11, 'vh_pistol',
      'Interface 4, Athletics 9, Basic Tech 13, Brawling 6, Conceal/Reveal Object 11, Concentration 9, Conversation 6, Cryptography 11, Deduction 11, Education 11, Electronics/Security Tech 11, Evasion 6, First Aid 9, Forgery 13, Handgun 10, Human Perception 6, Language (Native) 9, Language (Streetslang) 9, Local Expert (Your Home) 13, Library Search 9, Perception 11, Persuasion 6, Pick Lock 11, Resist Torture/Drugs 7, Stealth 8',
      'Neural Link, Interface Plugs', 'Armor: Bodyweight Suit\nVH Pistol Ammo x50, Flashlight, Virtuality Goggles\nCyberdeck Programs: Banhammer, DeckKRASH, Eraser, Hellbolt, Shield, Sword, Worm'),
    T('reclaimer_chief', 'Core', 'lieutenant', 'Reclaimer Chief', '3 6 6 5 4 5 0 4 6 4', 40, 11, 'shotgun heavy_pistol light_melee heavy_melee',
      'Athletics 12, Basic Tech 9, Brawling 8, Concentration 7, Conversation 6, Deduction 7, Drive Land Vehicle 10, Education 5, Electronics/Security Tech 9, Endurance 11, Evasion 8, First Aid 7, Handgun 10, Human Perception 6, Land Vehicle Tech 7, Language (Native) 5, Language (Streetslang) 5, Local Expert (Your Home) 5, Melee Weapon 10, Paramedic 7, Perception 8, Persuasion 6, Pick Lock 7, Resist Torture/Drugs 10, Shoulder Arms 10, Stealth 10, Weaponstech 9, Wilderness Survival 7',
      'Nasal Filters, Neural Link, Chipware Socket, Tactile Boost', 'Armor: Light Armorjack\nSlug Ammo x25, H Pistol Ammo x25, Agent, Grapple Gun, Radio Communicator, Tent & Camping Equipment'),
    // M Armorjack: REF, DEX and MOVE (and the skills on them) are with its -2, as the book prints them in brackets
    T('security_officer', 'Core', 'lieutenant', 'Security Officer', '4 6 4 4 6 5 0 4 7 4', 40, 12, 'assault_rifle vh_pistol medium_melee',
      'Athletics 8, Autofire 10, Brawling 8, Concentration 7, Conversation 6, Deduction 6, Drive Land Vehicle 10, Education 6, Evasion 8, First Aid 6, Handgun 8, Human Perception 6, Interrogation 8, Language (Native) 6, Language (Streetslang) 6, Local Expert (Your Home) 6, Melee Weapon 8, Perception 6, Persuasion 8, Resist Torture/Drugs 10, Shoulder Arms 8, Stealth 6, Tactics 6',
      'Neural Link, Kerenzikov', 'Armor: Medium Armorjack (REF 8, DEX 6, MOVE 6 without its penalty)\nRifle Ammo x50, VH Pistol Ammo x30, Bulletproof Shield (10 HP), Binoculars, Disposable Cellphone, Flashlight, Handcuffs x2, Radio Communicator, Radio Scanner/Music Player'),
    T('outrider', 'Core', 'miniboss', 'Outrider', '6 8 8 3 5 6 0 6 6 6', 40, 11, 'assault_rifle vh_pistol light_melee',
      'Moto 4, Animal Handling 8, Athletics 14, Autofire 12, Basic Tech 5, Brawling 14, Concentration 10, Conversation 6, Criminology 10, Drive Land Vehicle 14, Education 8, Endurance 10, Evasion 14, First Aid 5, Handgun 14, Human Perception 8, Land Vehicle Tech 7, Language (Native) 8, Language (Streetslang) 8, Local Expert (Badlands) 10, Local Expert (Your Home) 8, Melee Weapon 12, Perception 14, Persuasion 7, Resist Torture/Drugs 12, Shoulder Arms 14, Stealth 12, Streetwise 9, Tracking 10',
      'Cyberaudio Suite, Amplified Hearing, Cybereye, Targeting Scope, TeleOptics, Neural Link, Interface Plugs', 'Armor: Light Armorjack\nRifle Ammo x60, VH Pistol Ammo x40, Handcuffs x2, Homing Tracers, Radio Communicator'),
    T('pyro', 'Core', 'miniboss', 'Pyro', '5 8 6 7 4 4 0 6 5 3', 35, 11, 'flamethrower@Incendiary heavy_pistol heavy_melee',
      'Combat Awareness 4, Athletics 11, Basic Tech 12, Brawling 10, Concentration 8, Conversation 5, Demolitions 13, Drive Land Vehicle 10, Education 7, Evasion 13, First Aid 9, Handgun 14, Heavy Weapons 14, Human Perception 5, Interrogation 10, Language (Native) 7, Language (Streetslang) 7, Local Expert (Your Home) 7, Melee Weapon 13, Perception 12, Persuasion 6, Resist Torture/Drugs 14, Science (Chemistry) 10, Stealth 10, Streetwise 8, Tactics 8',
      'Cyberaudio Suite, Level Damper, Cybereye, Cybereye, Anti-Dazzle, Anti-Dazzle, Nasal Filters', 'Armor: Light Armorjack\nFlamethrower Ammo (Incendiary Shotgun Shells) x8, VH Pistol Ammo x50, Incendiary Grenade x1, Flashbang Grenade x1'),
    T('cyberpsycho', 'Core', 'boss', 'Cyberpsycho', '5 8 8 5 4 7 0 8 10 0', 55, 11, 'popup_gl popup_hsmg cybersnake wolvers',
      'Athletics 16, Autofire 14, Basic Tech 11, Brawling 15, Concentration 6, Conversation 2, Drive Land Vehicle 10, Education 7, Endurance 10, Evasion 13, First Aid 6, Handgun 12, Heavy Weapons 14, Human Perception 2, Interrogation 13, Language (Native) 7, Language (Streetslang) 7, Local Expert (Your Home) 7, Melee Weapon 17, Perception 9, Persuasion 6, Resist Torture/Drugs 15, Stealth 10, Tracking 10',
      'Cyberarm, Cyberarm, Popup Grenade Launcher, Popup Grenade Launcher, Popup Ranged Weapon, Wolvers, Cyberleg, Cyberleg, Jump Booster, Jump Booster, Cybersnake, Grafted Muscle/Bone Lace, Neural Link, Chipware Socket, Pain Editor, Subdermal Armor', 'Armor: Subdermal\nArmor Piercing Grenade x2, Heavy Pistol Ammo x100'),
    // ---- Hardened Mooks (R. Talsorian DLC) ----
    T('bodyguard', 'Hardened', 'mook', 'Hardened Bodyguard', '4 6 6 2 4 4 0 5 7 3', 40, 11, 'pq_shotgun',
      'Athletics 9, Brawling 13, Concentration 6, Conversation 5, Drive Land Vehicle 10, Education 6, Endurance 9, Evasion 8, First Aid 4, Human Perception 5, Interrogation 6, Language (Native) 8, Language (Streetslang) 6, Local Expert (Your Home) 6, Perception 10, Persuasion 6, Resist Torture/Drugs 8, Shoulder Arms 10, Stealth 8',
      '', 'Armor: Light Armorjack\nSlug Ammo x25, Radio Communicator'),
    T('boosterganger', 'Hardened', 'mook', 'Hardened Boosterganger', '4 6 5 2 4 4 0 6 4 3', 30, 4, 'pq_vh_pistol wolvers',
      'Athletics 9, Brawling 9, Conceal/Reveal Object 6, Concentration 8, Conversation 5, Drive Land Vehicle 10, Education 6, Endurance 6, Evasion 7, First Aid 4, Handgun 12, Human Perception 5, Interrogation 6, Language (Native) 8, Language (Streetslang) 6, Local Expert (Your Home) 6, Melee Weapon 12, Perception 8, Persuasion 6, Resist Torture/Drugs 8, Stealth 7',
      'Wolvers, Techhair', 'Armor: Leather\nVH Pistol Ammo x30, Disposable Cellphone, Black Lace x1'),
    T('road_ganger', 'Hardened', 'mook', 'Hardened Road Ganger', '6 6 6 4 3 3 0 5 3 3', 25, 7, 'pq_vh_pistol pq_vh_melee',
      'Athletics 8, Brawling 8, Concentration 5, Conversation 6, Drive Land Vehicle 12, Education 8, Endurance 5, Evasion 11, First Aid 6, Handgun 10, Human Perception 5, Land Vehicle Tech 10, Language (Native) 10, Language (Streetslang) 8, Local Expert (Your Home) 8, Melee Weapon 12, Perception 10, Persuasion 5, Stealth 8, Tracking 10, Wilderness Survival 8',
      'Neural Link, Interface Plugs', 'Armor: Kevlar\nVH Pistol Ammo x20, Rope, Flashlight'),
    T('security_operative', 'Hardened', 'mook', 'Hardened Security Operative', '5 7 4 2 2 3 0 4 5 3', 30, 11, 'pq_assault_rifle pq_vh_pistol',
      'Athletics 8, Autofire 14, Brawling 8, Concentration 7, Conversation 5, Education 7, Evasion 6, First Aid 4, Handgun 12, Human Perception 5, Interrogation 6, Language (Native) 9, Language (Streetslang) 7, Local Expert (Your Home) 7, Melee Weapon 6, Perception 8, Persuasion 4, Resist Torture/Drugs 8, Shoulder Arms 12, Stealth 6',
      '', 'Armor: Light Armorjack\nRifle Ammo x40, VH Pistol Ammo x20, Radio Communicator'),
    // ---- Hardened Lieutenants (R. Talsorian DLC) ----
    T('netrunner_personnel', 'Hardened', 'lieutenant', 'Hardened Netrunner (Anti-Personnel)', '7 5 4 7 4 7 0 5 4 4', 40, 11, 'vh_pistol',
      'Interface 4, Athletics 9, Basic Tech 13, Brawling 6, Conceal/Reveal Object 11, Concentration 11, Conversation 6, Cryptography 11, Deduction 11, Education 12, Electronics/Security Tech 11, Evasion 10, First Aid 9, Forgery 13, Handgun 12, Human Perception 6, Language (Native) 11, Language (Streetslang) 9, Library Search 13, Local Expert (GM\'s Choice) 13, Local Expert (Your Home) 9, Perception 11, Persuasion 6, Pick Lock 11, Resist Torture/Drugs 9, Stealth 12, Tactics 12',
      'Neural Link, Interface Plugs', 'Armor: Light Armorjack\nPistol Ammo x50, Flashlight, Virtuality Goggles, Cyberdeck\nCyberdeck Programs: Armor x2, Banhammer, DeckKRASH, Hellbolt x2, Shield'),
    T('netrunner_program', 'Hardened', 'lieutenant', 'Hardened Netrunner (Anti-Program)', '7 5 4 7 4 7 0 5 4 4', 40, 11, 'vh_pistol',
      'Interface 4, Athletics 9, Basic Tech 13, Brawling 6, Conceal/Reveal Object 11, Concentration 11, Conversation 6, Cryptography 11, Deduction 11, Education 12, Electronics/Security Tech 11, Evasion 10, First Aid 9, Forgery 13, Handgun 12, Human Perception 6, Language (Native) 11, Language (Streetslang) 9, Library Search 13, Local Expert (GM\'s Choice) 13, Local Expert (Your Home) 9, Perception 11, Persuasion 6, Pick Lock 11, Resist Torture/Drugs 9, Stealth 12, Tactics 12',
      'Neural Link, Interface Plugs', 'Armor: Light Armorjack\nPistol Ammo x50, Flashlight, Virtuality Goggles, Cyberdeck\nCyberdeck Programs: Armor, Killer, Speedy Gonzalvez x2, Sword x2'),
    T('reclaimer_lightning', 'Hardened', 'lieutenant', 'Hardened Reclaimer Chief (Lightning)', '3 8 6 5 4 5 0 6 6 4', 40, 11, 'heavy_melee shotgun',
      'Athletics 12, Basic Tech 9, Brawling 8, Conceal/Reveal Object 5, Concentration 7, Conversation 6, Deduction 7, Demolitions 7, Drive Land Vehicle 12, Education 5, Electronics/Security Tech 9, Endurance 11, Evasion 12, First Aid 7, Human Perception 6, Land Vehicle Tech 7, Language (Native) 7, Language (Streetslang) 5, Local Expert (Your Home) 5, Melee Weapon 14, Paramedic 7, Perception 8, Persuasion 6, Pick Lock 7, Resist Torture/Drugs 10, Shoulder Arms 14, Stealth 10, Tactics 10, Weaponstech 9, Wilderness Survival 7',
      'Neural Link, Kerenzikov', 'Armor: Light Armorjack\nSlug Ammo x25, Agent, Radio Communicator, Tent & Camping Equipment'),
    T('reclaimer_thunder', 'Hardened', 'lieutenant', 'Hardened Reclaimer Chief (Thunder)', '3 6 6 5 4 5 0 4 6 4', 40, 11, 'heavy_melee popup_gl vh_pistol',
      'Athletics 12, Basic Tech 9, Brawling 8, Conceal/Reveal Object 5, Concentration 7, Conversation 6, Deduction 7, Demolitions 12, Drive Land Vehicle 10, Education 5, Electronics/Security Tech 9, Endurance 11, Evasion 12, First Aid 7, Handgun 14, Heavy Weapons 12, Human Perception 6, Land Vehicle Tech 7, Language (Native) 7, Language (Streetslang) 5, Local Expert (Your Home) 5, Melee Weapon 14, Paramedic 7, Perception 8, Persuasion 6, Pick Lock 7, Resist Torture/Drugs 10, Stealth 10, Tactics 10, Weaponstech 9, Wilderness Survival 7',
      'Cyberarm, Popup Grenade Launcher', 'Armor: Light Armorjack\nVery Heavy Pistol Ammo x25, Agent, Radio Communicator, Tent & Camping Equipment, Armor Piercing Grenade x1, Smoke Grenade x1'),
    T('security_raid', 'Hardened', 'lieutenant', 'Hardened Security Officer (Raid)', '5 8 6 6 6 5 0 6 7 5', 40, 11, 'assault_rifle shotgun',
      'Athletics 12, Autofire 12, Brawling 12, Concentration 7, Conversation 6, Deduction 7, Drive Land Vehicle 12, Education 7, Evasion 10, First Aid 6, Handgun 12, Human Perception 6, Interrogation 8, Language (Native) 9, Language (Streetslang) 7, Local Expert (Your Home) 7, Perception 7, Persuasion 8, Resist Torture/Drugs 10, Shoulder Arms 12, Stealth 8, Tactics 12',
      'Cyberleg, Cyberleg', 'Armor: Light Armorjack\nAssault Rifle with an Underbarrel Shotgun\nRifle Ammo x50, Expansive Slug Ammo x2, Flashbang Grenade x1, Agent, Flashlight, Grapple Gun, Radio Communicator'),
    // H Armorjack: REF, DEX and MOVE (and the skills on them) are with its -2, as the DLC prints them in brackets
    T('security_siege', 'Hardened', 'lieutenant', 'Hardened Security Officer (Siege)', '5 6 4 4 6 5 0 4 7 4', 40, 13, 'heavy_smg',
      'Athletics 10, Autofire 12, Brawling 10, Concentration 7, Conversation 6, Deduction 7, Drive Land Vehicle 10, Education 7, Evasion 8, First Aid 6, Handgun 10, Human Perception 6, Interrogation 8, Language (Native) 9, Language (Streetslang) 7, Local Expert (Your Home) 7, Perception 7, Persuasion 8, Resist Torture/Drugs 10, Stealth 6, Tactics 12',
      'Cybereye, Cybereye, Nasal Filters', 'Armor: Heavy Armorjack (REF 8, DEX 6, MOVE 6 without its penalty)\nBulletproof Shield, Pistol Ammo x80, Teargas Grenade x2, Agent, Flashlight, Grapple Gun, Handcuffs x2, Radio Communicator')
  ];

  // ---- Following a template ----
  // A Named NPC (or a map copy) keeps { tpl: <template id>, own: { ... } }: own holds what it changes or adds.
  //   own.stats: { REF: 8 }; own.hpMax / own.spHead / own.spBody; own.skillVals: { 'handgun': 14 } (a template skill's new value);
  //   own.skills: [{ name, value }] (its extra skills); own.weapons: [links]; own.cyberware: [{ name }]; own.gear: text
  // Everything else on the NPC is its own: name, picture, role, title, faction, status, attitude, HP, injuries, drugs, notes.
  // follow(tpl, d) returns the NPC's data with the template's values put in (the server and the map read those).
  const has = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) && o[k] !== null && o[k] !== '';
  const STATE_KEYS = ['magCurr', 'mode', 'ammo', 'caliber', 'linked'];
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  function follow(tpl, d) {
    const t = (tpl && tpl.data) || tpl || {}, own = (d.own && typeof d.own === 'object') ? d.own : {};
    const out = Object.assign({}, d);
    out.stats = Object.assign({}, t.stats || {});
    Object.entries(own.stats || {}).forEach(([k, v]) => { if (v !== null && v !== '' && Number.isFinite(Number(v))) out.stats[k] = Number(v); });
    ['hpMax', 'spHead', 'spBody'].forEach(k => { out[k] = has(own, k) ? own[k] : (t[k] ?? null); });
    const vals = own.skillVals || {};
    out.skills = (t.skills || []).map(s => ({ name: s.name, value: has(vals, String(s.name).toLowerCase()) ? Number(vals[String(s.name).toLowerCase()]) : s.value }))
      .concat((own.skills || []).filter(s => s && String(s.name || '').trim()));
    // weapons: the template's, then its own; each keeps its magazine and ammo from what the NPC had (matched by weapon)
    const before = Array.isArray(d.weapons) ? d.weapons.filter(w => w && typeof w === 'object') : [];
    const left = before.filter(w => w.lib);
    out.weapons = (t.weapons || []).concat(own.weapons || []).filter(w => w && w.lib).map(w => {
      const k = left.findIndex(x => x.lib === w.lib && !x.takenFrom);
      const was = k >= 0 ? left.splice(k, 1)[0] : null;
      const e = { lib: w.lib };
      STATE_KEYS.forEach(s => { const v = was && has(was, s) ? was[s] : w[s]; if (v !== undefined && v !== null && v !== '') e[s] = v; });
      return e;
    }).concat(before.filter(w => w.takenFrom || !w.lib));   // weapons it picked up on the map (or typed in by hand) stay with it
    out.cyberware = (t.cyberware || []).concat(own.cyberware || []);
    out.gear = [t.gear, own.gear].map(x => String(x || '').trim()).filter(Boolean).join('\n');
    // damage and armour ablation stay: what was lost from the last full values is lost from the new ones
    const base = d.tplBase || {};
    ['spHead', 'spBody'].forEach(k => {
      if (isNum(out[k]) && isNum(base[k]) && isNum(d[k]) && d[k] < base[k]) out[k] = Math.max(0, out[k] - (base[k] - d[k]));
    });
    // current HP is always written (the server reads a missing one as 0)
    if (isNum(out.hpMax)) {
      if (!isNum(d.hp)) out.hp = out.hpMax;
      else if (isNum(base.hpMax)) out.hp = d.hp < base.hpMax ? Math.max(0, out.hpMax - (base.hpMax - d.hp)) : out.hpMax;
    }
    out.tplBase = {};
    ['hpMax', 'spHead', 'spBody'].forEach(k => { const v = has(own, k) ? own[k] : t[k]; if (isNum(v)) out.tplBase[k] = v; });
    return out;
  }
  // an NPC that starts following a template keeps what it already had that differs, as its own changes and extras
  function adopt(tpl, d) {
    const t = (tpl && tpl.data) || tpl || {}, own = {};
    const set = v => v !== undefined && v !== null && v !== '';
    Object.entries(d.stats || {}).forEach(([k, v]) => { if (set(v) && v !== (t.stats || {})[k]) (own.stats = own.stats || {})[k] = v; });
    ['hpMax', 'spHead', 'spBody'].forEach(k => { if (set(d[k]) && d[k] !== t[k]) own[k] = d[k]; });
    const theirs = new Map((t.skills || []).map(s => [String(s.name).toLowerCase(), s.value]));
    (d.skills || []).forEach(s => {
      const k = String((s && s.name) || '').trim().toLowerCase(); if (!k) return;
      if (!theirs.has(k)) (own.skills = own.skills || []).push(s);
      else if (set(s.value) && s.value !== theirs.get(k)) (own.skillVals = own.skillVals || {})[k] = s.value;
    });
    const spare = (list, key) => { const have = (list || []).map(x => x[key]); return x => { const i = have.indexOf(x[key]); if (i < 0) return true; have.splice(i, 1); return false; }; };
    const weapons = (d.weapons || []).filter(w => w && w.lib && !w.takenFrom).filter(spare(t.weapons, 'lib')).map(w => ({ lib: w.lib }));
    if (weapons.length) own.weapons = weapons;
    const cyber = (d.cyberware || []).filter(spare(t.cyberware, 'name'));
    if (cyber.length) own.cyberware = cyber;
    if (set(d.gear) && d.gear !== t.gear) own.gear = d.gear;
    return own;
  }
  // a fresh copy of a template for the map (HP full, its magazines full: the server fills them)
  function copyOf(tpl, name) {
    return follow(tpl, { name, instance: true, tpl: tpl.id, own: {}, status: 'active', attitude: 'hostile', shared: false });
  }

  window.CPTemplates = Object.freeze({ BUILTIN, TIERS, follow, adopt, copyOf });
})();
