// Shared game data: skills, cyberware, critical injuries, street drugs and cyberware effects.
// The character sheet builds on it; the GM Portal's NPC editor picks cyberware and drugs from it.
// Classic script: these top-level constants are globals for the page's own scripts.

const STAT_KEYS = ['INT', 'REF', 'DEX', 'TECH', 'COOL', 'WILL', 'LUCK', 'MOVE', 'BODY', 'EMP'];

const SKILL_CATEGORIES = [
  'Awareness Skills',
  'Body Skills',
  'Control Skills',
  'Education Skills',
  'Fighting Skills',
  'Performance Skills',
  'Ranged Weapon Skills',
  'Social Skills',
  'Technique Skills'
];

const SKILL_DEFINITIONS = [
  { id: 'concentration', name: 'Concentration', stat: 'WILL', category: 'Awareness Skills', x2: false },
  { id: 'conceal_reveal_object', name: 'Conceal/Reveal Object', stat: 'INT', category: 'Awareness Skills', x2: false },
  { id: 'lip_reading', name: 'Lip Reading', stat: 'INT', category: 'Awareness Skills', x2: false },
  { id: 'perception', name: 'Perception', stat: 'INT', category: 'Awareness Skills', x2: false },
  { id: 'tracking', name: 'Tracking', stat: 'INT', category: 'Awareness Skills', x2: false },

  { id: 'athletics', name: 'Athletics', stat: 'DEX', category: 'Body Skills', x2: false },
  { id: 'contortionist', name: 'Contortionist', stat: 'DEX', category: 'Body Skills', x2: false },
  { id: 'dance', name: 'Dance', stat: 'DEX', category: 'Body Skills', x2: false },
  { id: 'endurance', name: 'Endurance', stat: 'WILL', category: 'Body Skills', x2: false },
  { id: 'resist_torture_drugs', name: 'Resist Torture/Drugs', stat: 'WILL', category: 'Body Skills', x2: false },
  { id: 'stealth', name: 'Stealth', stat: 'DEX', category: 'Body Skills', x2: false },

  { id: 'drive_land_vehicle', name: 'Drive Land Vehicle', stat: 'REF', category: 'Control Skills', x2: false },
  { id: 'pilot_air_vehicle', name: 'Pilot Air Vehicle', stat: 'REF', category: 'Control Skills', x2: true },
  { id: 'pilot_sea_vehicle', name: 'Pilot Sea Vehicle', stat: 'REF', category: 'Control Skills', x2: false },
  { id: 'riding', name: 'Riding', stat: 'REF', category: 'Control Skills', x2: false },

  { id: 'accounting', name: 'Accounting', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'animal_handling', name: 'Animal Handling', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'bureaucracy', name: 'Bureaucracy', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'business', name: 'Business', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'composition', name: 'Composition', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'criminology', name: 'Criminology', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'cryptography', name: 'Cryptography', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'deduction', name: 'Deduction', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'education', name: 'Education', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'gamble', name: 'Gamble', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'language_streetslang', name: 'Language (Streetslang)', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'language_background', name: 'Language (Background)', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'library_search', name: 'Library Search', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'local_expert_home', name: 'Local Expert (Home)', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'science', name: 'Science', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'tactics', name: 'Tactics', stat: 'INT', category: 'Education Skills', x2: false },
  { id: 'wilderness_survival', name: 'Wilderness Survival', stat: 'INT', category: 'Education Skills', x2: false },

  { id: 'brawling', name: 'Brawling', stat: 'DEX', category: 'Fighting Skills', x2: false },
  { id: 'evasion', name: 'Evasion', stat: 'DEX', category: 'Fighting Skills', x2: false },
  { id: 'martial_arts', name: 'Martial Arts', stat: 'DEX', category: 'Fighting Skills', x2: true },
  { id: 'melee_weapon', name: 'Melee Weapon', stat: 'DEX', category: 'Fighting Skills', x2: false },

  { id: 'acting', name: 'Acting', stat: 'COOL', category: 'Performance Skills', x2: false },

  { id: 'archery', name: 'Archery', stat: 'REF', category: 'Ranged Weapon Skills', x2: false },
  { id: 'autofire', name: 'Autofire', stat: 'REF', category: 'Ranged Weapon Skills', x2: true },
  { id: 'handgun', name: 'Handgun', stat: 'REF', category: 'Ranged Weapon Skills', x2: false },
  { id: 'heavy_weapons', name: 'Heavy Weapons', stat: 'REF', category: 'Ranged Weapon Skills', x2: true },
  { id: 'shoulder_arms', name: 'Shoulder Arms', stat: 'REF', category: 'Ranged Weapon Skills', x2: false },

  { id: 'bribery', name: 'Bribery', stat: 'COOL', category: 'Social Skills', x2: false },
  { id: 'conversation', name: 'Conversation', stat: 'EMP', category: 'Social Skills', x2: false },
  { id: 'human_perception', name: 'Human Perception', stat: 'EMP', category: 'Social Skills', x2: false },
  { id: 'interrogation', name: 'Interrogation', stat: 'COOL', category: 'Social Skills', x2: false },
  { id: 'persuasion', name: 'Persuasion', stat: 'COOL', category: 'Social Skills', x2: false },
  { id: 'personal_grooming', name: 'Personal Grooming', stat: 'COOL', category: 'Social Skills', x2: false },
  { id: 'streetwise', name: 'Streetwise', stat: 'COOL', category: 'Social Skills', x2: false },
  { id: 'trading', name: 'Trading', stat: 'COOL', category: 'Social Skills', x2: false },
  { id: 'wardrobe_style', name: 'Wardrobe & Style', stat: 'COOL', category: 'Social Skills', x2: false },

  { id: 'air_vehicle_tech', name: 'Air Vehicle Tech', stat: 'TECH', category: 'Technique Skills', x2: false },
  { id: 'basic_tech', name: 'Basic Tech', stat: 'TECH', category: 'Technique Skills', x2: false },
  { id: 'cybertech', name: 'Cybertech', stat: 'TECH', category: 'Technique Skills', x2: false },
  { id: 'demolitions', name: 'Demolitions', stat: 'TECH', category: 'Technique Skills', x2: true },
  { id: 'electronics_security_tech', name: 'Electronics/Security Tech', stat: 'TECH', category: 'Technique Skills', x2: true },
  { id: 'first_aid', name: 'First Aid', stat: 'TECH', category: 'Technique Skills', x2: false },
  { id: 'forgery', name: 'Forgery', stat: 'TECH', category: 'Technique Skills', x2: false },
  { id: 'land_vehicle_tech', name: 'Land Vehicle Tech', stat: 'TECH', category: 'Technique Skills', x2: false },
  { id: 'paint_draw_sculpt', name: 'Paint/Draw/Sculpt', stat: 'TECH', category: 'Technique Skills', x2: false },
  { id: 'paramedic', name: 'Paramedic', stat: 'TECH', category: 'Technique Skills', x2: true },
  { id: 'photography_film', name: 'Photography/Film', stat: 'TECH', category: 'Technique Skills', x2: false },
  { id: 'pick_lock', name: 'Pick Lock', stat: 'TECH', category: 'Technique Skills', x2: false },
  { id: 'pick_pocket', name: 'Pick Pocket', stat: 'TECH', category: 'Technique Skills', x2: false },
  { id: 'sea_vehicle_tech', name: 'Sea Vehicle Tech', stat: 'TECH', category: 'Technique Skills', x2: false },
  { id: 'weaponstech', name: 'Weaponstech', stat: 'TECH', category: 'Technique Skills', x2: false }
];

const KNOWN_SUBSKILL_DEFINITIONS = [
  { id: 'contortionist_hands', parentId: 'contortionist', name: 'Contortionist (Hands)', stat: 'DEX', category: 'Body Skills', x2: false, isSubskill: true, sourceTag: 'CYBERWARE' },
  { id: 'perception_hearing', parentId: 'perception', name: 'Perception (Hearing)', stat: 'INT', category: 'Awareness Skills', x2: false, isSubskill: true, sourceTag: 'CYBERWARE' },
  { id: 'acting_impersonation', parentId: 'acting', name: 'Acting (Impersonation)', stat: 'COOL', category: 'Performance Skills', x2: false, isSubskill: true, sourceTag: 'CYBERWARE' },
  { id: 'resist_torture_drugs_alcohol', parentId: 'resist_torture_drugs', name: 'Resist Torture/Drugs (Alcohol)', stat: 'WILL', category: 'Body Skills', x2: false, isSubskill: true, sourceTag: 'CYBERWARE' },
  { id: 'stealth_naked', parentId: 'stealth', name: 'Stealth (Naked)', stat: 'DEX', category: 'Body Skills', x2: false, isSubskill: true, sourceTag: 'CYBERWARE' },
  { id: 'stealth_digital_optics', parentId: 'stealth', name: 'Stealth (vs Digital Optics)', stat: 'DEX', category: 'Body Skills', x2: false, isSubskill: true, sourceTag: 'CYBERWARE' }
];

// ---------- Martial Arts (core rulebook, and Interface RED Vol. 4) ----------
// Each form is its own x2 DEX Fighting Skill (id martial_arts_<form>); the sheet adds the skill when the form is picked.
// Special Moves: DEX + the form's skill + 1d10 against the DV. Move text is a short summary, not the book's wording.
// source: where the form is from (MARTIAL_ARTS_SOURCES); note: a rule of the form itself, beyond its moves.
const MARTIAL_ARTS_SOURCES = [['core', 'Core Rulebook'], ['ir4', 'Interface RED Vol. 4']];
const MARTIAL_ARTS_FORMS = [
  { id: 'aikido', source: 'core', name: 'Aikido', moves: [
    { name: 'Disarming Combination', req: 'Hit the same target with a Brawling Attack and a Martial Arts Attack this Turn.', effect: 'DV15: take one thing they hold, or knock it to the floor.' },
    { name: 'Iron Grip', req: 'You have a target Grabbed that isn\'t already in an Iron Grip.', effect: 'DV15: −2 to their escape attempts, and no Ranged Attacks until the Grapple ends.' }] },
  { id: 'judo', source: 'core', name: 'Judo', moves: [
    { name: 'Counter Throw', req: 'You dodged every Melee Attack made at you since your last Turn.', effect: 'DV15: throw one target in melee range whose attack you dodged. It can\'t be avoided.' },
    { name: 'Grab Escape', req: 'Hit someone grappling you with 2 Melee Attacks this Turn.', effect: 'DV15: escape the Grapple, and they suffer a Broken Arm (your pick of arm).' }] },
  { id: 'karate', source: 'core', name: 'Karate', moves: [
    { name: 'Armor Breaking Combination', req: 'Hit the same target with a Melee Weapon and a Martial Arts Attack this Turn.', effect: 'DV15: their worn armor ablates by 2 more.' },
    { name: 'Bone Breaking Strike', req: 'WILL 8+.', effect: 'One strike in place of both Martial Arts Attacks. A hit adds Broken Ribs; aimed at the head (−8), Cracked Skull.' }] },
  { id: 'taekwondo', source: 'core', name: 'Taekwondo', moves: [
    { name: 'Pressure Point Strike', req: 'WILL 8+.', effect: 'One strike in place of both Martial Arts Attacks. A hit adds Spinal Injury; aimed at the head (−8), Brain Injury.' },
    { name: 'Flying Kick', req: 'MOVE 8+, and you moved at least 4 m/yds this Turn.', effect: 'In place of both attacks, lunge up to 4 m/yds. A hit deals damage, knocks them Prone and off any open vehicle.' }] },
  { id: 'arasaka_te', name: 'Arasaka-te', source: 'ir4', moves: [
    { name: 'Counter Strike', req: 'Your Turn, and since your last Turn you took damage from a Brawling, Martial Arts or Melee Weapon Attack.', effect: 'DV15: for the rest of your Turn, your Martial Arts or Melee Weapon Aimed Shots at whoever hurt you that way are at −5 instead of −8.' },
    { name: 'Escape Hold', req: 'Your Turn, and you are the defender in a Grapple.', effect: 'DV15: you are out of the Grapple.' }] },
  { id: 'arnis', name: 'Arnis', source: 'ir4', moves: [
    { name: 'Coordinated Combination', req: 'Hit the same target with two Martial Arts (Arnis) Attacks, or two Melee Weapon Attacks with Light or Medium Melee Weapons (or ones in cyberware or a Battleglove), this Turn.', effect: 'DV15: that target suffers Torn Muscle, with no Bonus Damage.' },
    { name: 'Disarming Technique', req: 'Your Turn, wielding a Melee Weapon, and you dodged every Melee Weapon Attack at you since your last Turn (at least one).', effect: 'DV15: one Melee Weapon held by someone in melee range who attacked you with one since your last Turn goes into your hands or onto the floor.' }] },
  { id: 'boxing', name: 'Boxing', source: 'ir4', moves: [
    { name: 'Knockout Punch', req: 'BODY 8+.', effect: 'One strike in place of both Martial Arts Attacks, at −5 and at the head like an Aimed Shot. A hit adds Broken Jaw (not a second one).' },
    { name: 'Punch Combination', req: 'Hit the same target with two Brawling Attacks this Turn.', effect: 'DV15: one more Brawling Attack at that target.' }] },
  { id: 'capoeira', name: 'Capoeira', source: 'ir4', moves: [
    { name: 'Rhythmic Recovery', req: 'You missed with a Martial Arts (Capoeira) Attack this Turn.', effect: 'DV15: one Brawling Attack at a target in melee range.' },
    { name: 'Slash Dance', req: 'This Turn you caused a Critical Injury with a Light or Medium Melee Weapon (or one in cyberware or a Battleglove), or spent more than 3 Luck on an attack with one or on Rhythmic Recovery.', effect: 'DV15: one Martial Arts (Capoeira) Attack at a target in melee range.' }] },
  { id: 'choy_li_fut', name: 'Choy Li Fut', source: 'ir4', moves: [
    { name: 'Shaolin Step', req: 'MOVE 6+, your Turn, you dodged every Attack at you since your last Turn (at least one), and you haven\'t Run this Turn.', effect: 'DV15: take the Run Action without spending an Action (no second Run this Turn).' },
    { name: 'Sweeping Fist', req: 'MOVE 6+, and you hit the same target with two Martial Arts (Choy Li Fut) Attacks this Turn.', effect: 'DV15: one Brawling Attack at someone else in melee range you haven\'t hit this Turn.' }] },
  { id: 'drunken_fist', name: 'Drunken Fist', source: 'ir4', moves: [
    { name: 'Environmental Improvisation', req: 'LUCK 4+ (the STAT, not the pool).', effect: 'DV13: pick an item or cover in melee range. If the GM agrees it would hurt, your Brawling Attacks near it ignore half armor this Turn; the GM may raise their damage, up to 4d6.' },
    { name: 'Lucky Stumble', req: 'LUCK 4+ (the STAT), and you are hit at by an Attack you aren\'t aware of.', effect: 'DV15, even unconscious: you may dodge it as if you could dodge bullets. The first success each session also gives back 2 spent Luck (never above LUCK).' }] },
  { id: 'gun_fu', name: 'Gun Fu', source: 'ir4', note: 'Your Martial Arts (Gun Fu) Skill can\'t be higher than your Handgun Skill. Gun Fu attacks fire your weapon: they use its ammo (and the ammo\'s effects) and fail without it.', moves: [
    { name: 'Combat Reload', req: 'Hit with a Martial Arts (Gun Fu) Attack, and you haven\'t Reloaded this Turn.', effect: 'DV15: reload a weapon you\'re wielding without spending an Action.' },
    { name: 'Woo Technique', req: 'Handgun 4+ or Combat Awareness 1, your Turn, holding a one-handed ROF 2 weapon fired with Handgun.', effect: 'DV15: this Turn your Gun Fu attacks reach 25 m/yds, count as Melee Attacks, ignore half armor and can be dodged by anyone, and deal the weapon\'s damage if that is higher.' }] },
  { id: 'jujutsu', name: 'Jujutsu', source: 'ir4', moves: [
    { name: 'Aiki', req: 'You hit with a Martial Arts Attack (not Gun Fu) and are about to damage them.', effect: 'DV15: for the rest of the Turn, your Brawling and Martial Arts damage against them uses their BODY instead of yours.' },
    { name: 'Throwing Technique', req: 'WILL 6+, and you hit the same target with two Martial Arts (Jujutsu) Attacks this Turn.', effect: 'DV15: Throw that target in melee range, even without a Grapple. You may use their BODY for the throw\'s damage.' }] },
  { id: 'kendo', name: 'Kendo', source: 'ir4', moves: [
    { name: 'Cut the Bullet', req: 'WILL 8+, Melee Weapon 6+, aware of the attacker, wielding a melee weapon, and shot with a Single Shot (or caught in an explosive\'s blast).', effect: 'Against their Attack Check: succeed and it does no damage; fail and it hits you (an explosive goes off centred on you). You may draw a handy melee weapon for this and stow it after, for free.' },
    { name: 'Ki Ken Tai no Ichi', req: 'You are in combat.', effect: 'As an Action, DV15: your first Melee Weapon attack next Turn is an Aimed Shot at −2 instead of −8.' }] },
  { id: 'krav_maga', name: 'Krav Maga', source: 'ir4', moves: [
    { name: 'Contact Combat', req: 'This Turn you caused a Critical Injury with an Aikido, Boxing, Judo, Karate, Krav Maga or Wrestling Martial Arts Attack or Special Move.', effect: 'DV15: one Brawling Attack at that target.' },
    { name: 'Punishing Blow', req: 'You dodged every Attack at you since your last Turn, at least one of them a Melee Attack.', effect: 'DV15: one Brawling Attack at someone who made a Melee Attack at you since your last Turn.' }] },
  { id: 'kung_fu', name: 'Kung Fu', source: 'ir4', moves: [
    { name: 'Five Forms', req: 'Kung Fu 4+.', effect: 'One strike in place of both attacks. Pick two of Crane (Damaged Eye, no Bonus Damage), Dragon (+1 to your next Attack at them this combat), Leopard (+2 MOVE this Turn), Snake (1 Luck back) and Tiger (their armor ablates 1 more). A hit gives the first; your next Melee hit on a later Turn this combat gives the second.' },
    { name: 'Superior Stance', req: 'Your Turn, and you hit with a Martial Arts Attack this Turn.', effect: 'DV17: move to the top of the Initiative order.' }] },
  { id: 'kyudo', name: 'Kyudo', source: 'ir4', moves: [
    { name: 'Hassetsu', req: 'Not Prone or grappled, wielding a weapon fired with Archery (you may draw one for this).', effect: 'As an Action, DV15: take a Kyudo stance. Your first ROF 1 Archery attack each Turn does +2d6. Moving more than 6 m/yds on your Turn, taking melee damage, being grappled, knocked Prone or disarmed of it, or the combat ending breaks the stance.' },
    { name: 'Zaiteki', req: 'You hit with an Aimed Shot from a weapon fired with Archery this Turn.', effect: 'DV15: regain up to 2 spent Luck.' }] },
  { id: 'militech_commando', name: 'Militech Commando Training', source: 'ir4', moves: [
    { name: 'Combat Knife Training', req: 'Your first attack this Turn is with a Light or Medium Melee Weapon.', effect: 'DV15: until the end of the Turn that weapon does 4d6, but its ROF is 1.' },
    { name: 'Commando Disarm', req: 'You have two or more hands free.', effect: 'As an Action, against the Brawling Check of a target in melee range holding a weapon: succeed and one of their weapons is yours, and you may attack them with it as if you hadn\'t used an Action.' }] },
  { id: 'muay_thai', name: 'Muay Thai', source: 'ir4', moves: [
    { name: 'Conditioned Ferocity', req: 'Your Turn, and you damaged someone with a Martial Arts Attack since the start of your last Turn.', effect: 'DV15: until the end of the Turn, your Brawling Attacks do +1d6 (4d6 at most) and get +1.' },
    { name: 'Conditioned Power', req: 'Your Turn, and you damaged someone with a Brawling Attack since the start of your last Turn.', effect: 'DV15: your next Martial Arts Attack this Turn does +1d6.' }] },
  { id: 'multiarm_melee', name: 'Multiarm Melee', source: 'ir4', moves: [
    { name: 'Armed & Dangerous', req: 'Your Turn, and you have more arms than the target of your Brawling Attack.', effect: 'Before rolling, DV15 (DV17 if you already used it this Turn): roll the d10 twice and keep the better; or make Aimed Shots at −5 instead of −8; or, as a Solo, reassign Combat Awareness for free.' },
    { name: 'Smack Together', req: 'BODY 6+, and you are the attacker in two or more Grapples.', effect: 'As an Action, DV15: everyone defending in your Grapples takes your BODY straight to HP.' }] },
  { id: 'panzerfaust', name: 'PanzerFaust', source: 'ir4', moves: [
    { name: 'Borg Fist', req: 'BODY 10+.', effect: 'One strike in place of both attacks, at a target in melee range with lower BODY than yours: a hit deals 5d6 (6d6 if your Humanity is below 0).' },
    { name: 'Inner Chrome', req: 'Full Body Conversion or Humanity below 0, in combat, and cyberware of yours damaged, disabled or inoperable.', effect: 'DV11, +2 per piece affected: it all works again until the end of combat, and your cyberware can\'t be damaged until your next Turn (for the whole combat, destruction included, if your Humanity is below 0 and the DV was 15+).' }] },
  { id: 'silat', name: 'Silat', source: 'ir4', moves: [
    { name: 'Internal Power', req: 'WILL 6+, and you hit the same target with two Martial Arts (Silat) Attacks or two Light or Medium Melee Weapon Attacks.', effect: 'DV15: one Brawling Attack at a target in melee range.' },
    { name: 'Violent Leverage', req: 'Your Turn, and this Turn you started a Grapple with someone you hadn\'t grappled this combat.', effect: 'DV15: one Melee Weapon Attack at a target in melee range.' }] },
  { id: 'sov_system', name: 'Sov-System', source: 'ir4', moves: [
    { name: 'Dirty Blow', req: 'BODY 4+.', effect: 'One strike in place of both attacks: a hit adds a random Body Critical Injury (Foreign Object is rolled again).' },
    { name: 'Revenge Strike', req: 'BODY 4+, your Turn, and a Melee Attack or Special Move gave you a Critical Injury since your last Turn.', effect: 'DV15: one Martial Arts (Sov-System) Attack at whoever did it. If it causes a Critical Injury, regain up to 2 Luck.' }] },
  { id: 'sumo', name: 'Sumo', source: 'ir4', moves: [
    { name: 'Deashi', req: 'BODY 7+, and you are about to be grappled or thrown.', effect: 'DV15: you aren\'t, and you may move yourself and them up to 6 m/yds (3 squares) in any direction.' },
    { name: 'Niramiai', req: 'COOL 4+, and you are in a Facedown.', effect: 'DV15: +2 to your Facedown.' }] },
  { id: 'tai_chi', name: 'Tai Chi', source: 'ir4', moves: [
    { name: 'Joint Manipulation', req: 'Someone in melee range missed you with a Melee Attack.', effect: 'DV15: one of their hands is unusable until the end of their next Turn (it doesn\'t drop what it holds).' },
    { name: 'Lu', req: 'WILL 8+, and someone in melee range just succeeded at a Special Move.', effect: 'Against a DV of their roll: their Special Move fails, unless they Lu back and beat your roll.' }] },
  { id: 'thamoc', name: 'Thamoc', source: 'ir4', moves: [
    { name: 'Advantaged Position', req: 'Your Turn, and you are the attacker in a Grapple.', effect: 'DV15: for the rest of your Turn, your Martial Arts or Melee Weapon Aimed Shots at the target you\'re grappling are at −5 instead of −8.' },
    { name: 'Weapon Retention', req: 'You are about to be disarmed, by any means.', effect: 'DV15: you keep the weapon.' }] },
  { id: 'thrash_sambo', name: 'Thrash Sambo', source: 'ir4', moves: [
    { name: 'Grit', req: 'You are about to suffer a Critical Injury.', effect: 'DV15: no Bonus Damage from it (you still suffer its effect).' },
    { name: 'Thick Skin', req: 'You are taking damage from a Melee Attack.', effect: 'DV15: 2 less damage, or 4 less from a Martial Arts Attack.' }] },
  { id: 'wrestling', name: 'Wrestling', source: 'ir4', moves: [
    { name: 'Chokehold', req: 'Your Turn, you are the attacker in a Grapple, and you haven\'t Choked this Turn.', effect: 'DV15: use the Choke Action (not on the same target again this Turn).' },
    { name: 'Reversal', req: 'Your Turn, and you are the defender in a Grapple.', effect: 'DV15: you become the attacker.' }] }
];
// every form can use these
const MARTIAL_ARTS_SHARED = [
  { name: 'Recovery', req: 'None.', effect: 'When you Get Up, DV13: getting up costs no Action.' }
];
const martialArtsSkillId = formId => `martial_arts_${formId}`;

const WEAPON_SKILL_IDS = [
  'handgun',
  'shoulder_arms',
  'heavy_weapons',
  'autofire',
  'archery',
  'athletics',   // thrown weapons: grenades, knives
  'pilot_air_vehicle',   // the Militech Archimedes
  'melee_weapon',
  'brawling',
  'martial_arts'
];

const CYBERWARE_DATA = {
  cyberaudio: [
    {
      group: 'Foundation',
      items: [
        { name: 'Cyberaudio Suite', col1: '7', col2: '2', notes: '', optionSlots: 3, slotsUsed: 0 },
        { name: 'Discount Cyberaudio Suite', col1: '3', col2: '2', notes: 'Visible ear component. One Cyberaudio Suite per user', optionSlots: 1, slotsUsed: 0 }
      ]
    },
    {
      group: 'Options',
      items: [
        { name: 'Amplified Hearing', col1: '3', col2: '2', notes: '1 Slot. +2 Perception (hearing)', slotsUsed: 1 },
        { name: 'Audio Recorder', col1: '2', col2: '2', notes: '1 Slot. Records audio to memory chip/link', slotsUsed: 1 },
        { name: 'Bug Detector', col1: '2', col2: '2', notes: '1 Slot. Beeps within 2m of taps/bugs', slotsUsed: 1 },
        { name: 'Homing Tracer', col1: '2', col2: '2', notes: '1 Slot. Follow linked tracer up to 1 mile', slotsUsed: 1 },
        { name: 'Internal Agent', col1: '3', col2: '2', notes: '1 Slot. Built-in Agent AI & phone', slotsUsed: 1 },
        { name: 'Level Damper', col1: '2', col2: '2', notes: '1 Slot. Immune to loud noises/flashbangs', slotsUsed: 1 },
        { name: 'Radio Communicator', col1: '2', col2: '2', notes: '1 Slot. Walkie-talkie range 1 mile', slotsUsed: 1 },
        { name: 'Radio Scanner/Music Player', col1: '2', col2: '2', notes: '1 Slot. Scan radio bands & play music', slotsUsed: 1 },
        { name: 'Radar Detector', col1: '2', col2: '2', notes: '1 Slot. Beeps within 100m of active radar', slotsUsed: 1 },
        { name: 'Scrambler/Descrambler', col1: '2', col2: '2', notes: '1 Slot. Encrypt/decrypt communications', slotsUsed: 1 },
        { name: 'Voice Stress Analyzer', col1: '3', col2: '2', notes: '1 Slot. +2 Human Perception & Interrogation', slotsUsed: 1 }
      ]
    }
  ],
  neural: [
    {
      group: 'Foundation',
      items: [
        { name: 'Neural Link', col1: '7', col2: '2', notes: '', optionSlots: 5, slotsUsed: 0 },
        { name: 'Neuroport', col1: '7', col2: '2', notes: 'Includes Interface Plugs, 2 Chipware Sockets, Chyron, Virtuality, Holophone & Biomonitor', optionSlots: 5, slotsUsed: 0 },
        { name: 'Neuroport (CC)', col1: '0', col2: '0', notes: 'Includes Interface Plugs, 2 Chipware Sockets, Chyron, Virtuality, Holophone & Biomonitor', optionSlots: 5, slotsUsed: 0 }
      ]
    },
    {
      group: 'Options',
      items: [
        { name: 'Braindance Recorder', col1: '7', col2: '2', notes: '1 Slot. Records BD experience to chip', slotsUsed: 1 },
        { name: 'Chipware Socket', col1: '7', col2: '2', notes: '1 Slot. Holds 1 piece of Chipware', slotsUsed: 1 },
        { name: 'Budget Chipware Socket', col1: '7', col2: '2', notes: '1 Slot. Holds 1 piece of Chipware (cheap)', slotsUsed: 1 },
        { name: 'Ex-Disk', col1: '3', col2: '2', notes: '1 Slot. Requires Neuroport Cyberdeck Port. +1 Hardware-only Cyberdeck slot; 2 Ex-Disks = +1 NET Action', slotsUsed: 1 },
        { name: 'Self-ICE', col1: '3', col2: '2', notes: '1 Slot. +1 Neuroport Passwall (max 3). Passwall DV 6 / 8 / 10 at 1 / 2 / 3 installs', slotsUsed: 1, maxInstalls: 3 },
        { name: 'Interface Plugs', col1: '7', col2: '2', notes: '1 Slot. Direct neural link to smartguns/decks/vehicles', slotsUsed: 1 },
        { name: 'Kerenzikov', col1: '14', col2: '2', notes: '1 Slot. Permanent +2 to Initiative', slotsUsed: 1 },
        { name: 'Sandevistan', col1: '7', col2: '2', notes: '1 Slot. Activate (Action): +3 Initiative for 1 min (1hr cooldown)', slotsUsed: 1 },
        { name: 'Reflex Co-Processor', col1: '14', col2: '2', notes: '1 Slot. Dodge bullets even if REF < 8', slotsUsed: 1 },
        { name: 'Subdermal Grip', col1: '3', col2: '2', notes: '1 Slot. Smartgun link in palm (requires Neural Link)', slotsUsed: 1 },
      ]
    }
  ],
  chipware: [
    {
      group: 'Chipware',
      items: [
        { name: 'Chemical Analyzer', col1: '3', col2: '2', notes: '1 Socket. Test substances for chemical composition', slotsUsed: 1 },
        { name: 'Explicit Memory Stim', col1: '3', col2: '2', notes: '1 Socket. +2 Concentration', slotsUsed: 1 },
        { name: 'Memory Chip', col1: '0', col2: '0', notes: '1 Socket. Digital data storage', slotsUsed: 1 },
        { name: 'Olfactory Boost', col1: '7', col2: '2', notes: '1 Socket. Track scents via Tracking skill', slotsUsed: 1 },
        { name: 'Pain Editor', col1: '14', col2: '2', notes: '1 Socket. Ignore Seriously Wounded penalties', slotsUsed: 1 },
        { name: 'PoserChip', col1: '3', col2: '2', notes: '1 Socket. +4 Acting (Impersonation) of programmed person', slotsUsed: 1 },
        { name: 'Tactile Boost', col1: '7', col2: '2', notes: '1 Socket. Detect motion through surfaces within 20m', slotsUsed: 1 }
      ]
    }
  ],
  eye: [
    {
      group: 'Foundation',
      items: [
        { name: 'Cybereye', col1: '7', col2: '2', notes: '', optionSlots: 3, slotsUsed: 0 }
      ]
    },
    {
      group: 'Options',
      items: [
        { name: 'Anti-Dazzle', col1: '2', col2: '2', notes: '1 Slot (Pair). Immune to flashbangs/blinding light', slotsUsed: 1 },
        { name: 'Chipware Compartment', col1: '3', col2: '2', notes: '3 Slots. Conceals up to 4 pieces of Chipware without a Check', slotsUsed: 3 },
        { name: 'Chyron', col1: '2', col2: '2', notes: '1 Slot. Heads-up display (HUD) in vision', slotsUsed: 1 },
        { name: 'Color Shift', col1: '2', col2: '2', notes: '1 Slot. Change eye color/pattern at will', slotsUsed: 1 },
        { name: 'Dartgun', col1: '2', col2: '2', notes: '3 Slots. Concealed 1-shot exotic dartgun', slotsUsed: 3 },
        { name: 'Image Enhance', col1: '3', col2: '2', notes: '1 Slot (Pair). +2 Perception, Lip Reading, Conceal/Reveal', slotsUsed: 1 },
        { name: 'Low Light/IR/UV', col1: '3', col2: '2', notes: '2 Slots (Pair). Ignore darkness/smoke penalties', slotsUsed: 2 },
        { name: 'MicroOptics', col1: '2', col2: '2', notes: '1 Slot. Up to 400x microscopic zoom', slotsUsed: 1 },
        { name: 'MicroVideo', col1: '2', col2: '2', notes: '2 Slots. Record video to memory chip/link', slotsUsed: 2 },
        { name: 'Radiation Detector', col1: '3', col2: '2', notes: '1 Slot. Detect radiation within 100m', slotsUsed: 1 },
        { name: 'Targeting Scope', col1: '3', col2: '2', notes: '1 Slot. +1 to Aimed Shots', slotsUsed: 1 },
        { name: 'TeleOptics', col1: '3', col2: '2', notes: '1 Slot. Telescope up to 800m; +1 single-shot ranged >= 51m', slotsUsed: 1 },
        { name: 'VIC Jammer', col1: '3', col2: '2', notes: '1 Slot (Pair). +2 Stealth vs digital optics/cameras', slotsUsed: 1 },
        { name: 'Virtuality', col1: '2', col2: '2', notes: '1 Slot (Pair). Project Netspace overlay without goggles', slotsUsed: 1 }
      ]
    }
  ],
  arm: [
    {
      group: 'Foundation',
      items: [
        { name: 'Cyberarm', col1: '7', col2: '2', notes: 'Includes a free Cyberhand', optionSlots: 4, slotsUsed: 0, grantsFreeHand: true },
        { name: 'Neo-Soviet Cyberarm', col1: '7', col2: '2', notes: 'Includes a free Cyberhand', optionSlots: 4, slotsUsed: 0, grantsFreeHand: true },
        { name: 'Meat Arm', col1: '0', col2: '0', notes: 'Biological arm', optionSlots: 0, slotsUsed: 0 },
        { name: 'Radline Arc-Thrower Cyberarm', col1: '14', col2: '2', notes: 'Built-in Arc-Thrower replaces the hand', optionSlots: 2, slotsUsed: 0, disablesPairedHand: true }
      ]
    },
    {
      group: 'Options',
      items: [
        { name: 'Big Knucks', col1: '3', col2: '2', notes: '1 Slot. Medium Melee Weapon (2d6) in knuckles', slotsUsed: 1 },
        { name: 'Cyberdeck', col1: '3', col2: '2', notes: '3 Slots. Built-in Cyberdeck (8 Option Slots)', slotsUsed: 3 },
        { name: 'Integrated Cyberdeck Upgrade', col1: '3', col2: '2', notes: '1 Slot. +1 Option Slot on integrated Cyberdeck', slotsUsed: 1 },
        { name: 'Extra-Jointed Cyberlimb Upgrade', col1: '3', col2: '2', notes: '1 Slot. +2 Contortionist (max 8)', slotsUsed: 1 },
        { name: 'Gorilla Arm', col1: '14', col2: '2', notes: '2 Slots. Excellent Heavy Melee (3d6). Wield as BODY 11; pair: Choke, Slam and pry as BODY 11', slotsUsed: 2 },
        { name: 'Grapple Hand', col1: '3', col2: '2', notes: '1 Slot. Fires rocket-propelled grapple line (30m)', slotsUsed: 1 },
        { name: 'Hardened Shielding', col1: '3', col2: '2', notes: '1 Slot. Limb & options immune to EMP/Microwavers', slotsUsed: 1 },
        { name: 'Mantis Blade', col1: '14', col2: '2', notes: '2 Slots. Excellent Heavy Melee (3d6), concealable, free draw. Pair: no climbing penalty', slotsUsed: 2 },
        { name: 'Medscanner', col1: '7', col2: '2', notes: '2 Slots. Built-in Medscanner (+2 First Aid & Paramedic)', slotsUsed: 2 },
        { name: 'Monowire', col1: '7', col2: '2', notes: '1 Slot. Exotic Heavy Melee (3d6), concealable, 6 m/yds reach. Crits: roll twice, pick one', slotsUsed: 1 },
        { name: 'Popup Grenade Launcher', col1: '7', col2: '2', notes: '2 Slots. Concealed 1-shot Grenade Launcher', slotsUsed: 2 },
        { name: 'Popup Melee Weapon', col1: '7', col2: '2', notes: '2 Slots. Concealed Light/Medium/Heavy Melee Weapon', slotsUsed: 2 },
        { name: 'Popup Ranged Weapon', col1: '7', col2: '2', notes: '2 Slots. Concealed 1-handed Ranged Weapon', slotsUsed: 2 },
        { name: 'Popup Shield', col1: '7', col2: '2', notes: '3 Slots. Concealed Bulletproof Shield (10 HP)', slotsUsed: 3 },
        { name: 'Quick Change Mount', col1: '7', col2: '2', notes: '1 Slot. Swap Cyberarm in 1 Action', slotsUsed: 1 },
        { name: 'Raven Mc MicroWaldo', col1: '7', col2: '2', notes: '1 Slot. +1 to Surgery checks', slotsUsed: 1 },
        { name: 'Rippers', col1: '3', col2: '2', notes: '1 Slot. Medium Melee Weapon (2d6) retractable claws', slotsUsed: 1 },
        { name: 'Scratchers', col1: '2', col2: '2', notes: '1 Slot. Light Melee Weapon (1d6) fingernails', slotsUsed: 1 },
        { name: 'Shoulder Cam', col1: '7', col2: '2', notes: '2 Slots. Pop-up video camera on shoulder', slotsUsed: 2 },
        { name: 'Slice \'N Dice', col1: '3', col2: '2', notes: '1 Slot. Medium Melee Weapon (2d6) monowire whip', slotsUsed: 1 },
        { name: 'Subdermal Grip', col1: '3', col2: '2', notes: '0 Arm Slots. Uses 1 Neuralware slot (requires Neural Link). Smartgun link in palm', slotsUsed: 0 },
        { name: 'Techscanner', col1: '7', col2: '2', notes: '2 Slots. Built-in Techscanner (+2 Tech skills)', slotsUsed: 2 },
        { name: 'Tool Hand', col1: '3', col2: '2', notes: '1 Slot. Fingers contain screwdriver, wrench, soldering iron, etc.', slotsUsed: 1 },
        { name: 'Wolvers', col1: '7', col2: '2', notes: '1 Slot. Heavy Melee Weapon (3d6) long claws', slotsUsed: 1 }
      ]
    },
    {
      group: 'Coverings',
      items: [
        { name: 'Plastic Covering', col1: '0', col2: '0', notes: '0 Slots. Cosmetic plastic finish', slotsUsed: 0 },
        { name: 'Realskinn™ Covering', col1: '0', col2: '0', notes: '0 Slots. Looks & feels like real skin', slotsUsed: 0 },
        { name: 'Superchrome® Covering', col1: '0', col2: '0', notes: '0 Slots. Metallic mirror finish (+2 Wardrobe & Style)', slotsUsed: 0 }
      ]
    }
  ],
  hand: [
    {
      group: 'Foundation',
      items: [
        { name: 'Cyberhand', col1: '2', col2: '2', notes: '', optionSlots: 0, slotsUsed: 0 },
        { name: 'Modular Finger Cyberhand', col1: '3', col2: '2', notes: '', optionSlots: 5, slotsUsed: 0 },
        { name: 'Enthusiast Cyberhand', col1: '7', col2: '2', notes: '1 Arm Slot. Heavy reinforced hand', optionSlots: 0, slotsUsed: 0, armSlotsUsed: 1 },
        { name: 'Gunhand', col1: '7', col2: '2', notes: '2 Arm Slots. Built-in Very Heavy Pistol', optionSlots: 0, slotsUsed: 0, armSlotsUsed: 2 }
      ]
    },
    {
      group: 'Options',
      items: [
        { name: 'Rocklin Augmentics Quick Digits', col1: '3', col2: '2', notes: '1 Slot (Pair). Language (Sign). Pair: +1 Conceal/Reveal, First Aid, Forgery, Paramedic, Pick Lock, Pick Pocket, Language (Sign); Contortionist (Hands)', slotsUsed: 1 },
        { name: 'Cyberfinger (Utility)', col1: '2', col2: '2', notes: '1 Finger Slot. Lighter, lockpick, dart, or flash finger', slotsUsed: 1 }
      ]
    }
  ],
  leg: [
    {
      group: 'Foundation',
      items: [
        { name: 'Cyberleg', col1: '3', col2: '2', notes: '', optionSlots: 3, slotsUsed: 0 },
        { name: 'Meat Leg', col1: '0', col2: '0', notes: 'Biological leg', optionSlots: 0, slotsUsed: 0 },
        { name: 'Standard Foot', col1: '2', col2: '2', notes: 'Resembles a normal foot', optionSlots: 0, slotsUsed: 0 }
      ]
    },
    {
      group: 'Options',
      items: [
        { name: 'Extra-Jointed Cyberlimb', col1: '3', col2: '2', notes: '1 Slot. +2 Contortionist (max 8)', slotsUsed: 1 },
        { name: 'Grip Foot', col1: '3', col2: '2', notes: '1 Slot (Pair). Climb vertical surfaces at full MOVE', slotsUsed: 1 },
        { name: 'Hardened Shielding', col1: '3', col2: '2', notes: '1 Slot. Leg & options immune to EMP/Microwavers', slotsUsed: 1 },
        { name: 'Jump Booster', col1: '3', col2: '2', notes: '2 Slots (Pair). Negate jump movement penalty', slotsUsed: 2 },
        { name: 'Skate Foot', col1: '3', col2: '2', notes: '1 Slot (Pair). +6m movement when using Run Action', slotsUsed: 1 },
        { name: 'Talon Foot', col1: '3', col2: '2', notes: '1 Slot. Light Melee Weapon (1d6) retractable blade', slotsUsed: 1 },
        { name: 'Web Foot', col1: '3', col2: '2', notes: '1 Slot (Pair). Swim at full MOVE', slotsUsed: 1 }
      ]
    },
    {
      group: 'Coverings',
      items: [
        { name: 'Plastic Covering', col1: '0', col2: '0', notes: '0 Slots. Cosmetic plastic finish', slotsUsed: 0 },
        { name: 'Realskinn™ Covering', col1: '0', col2: '0', notes: '0 Slots. Looks & feels like real skin', slotsUsed: 0 },
        { name: 'Superchrome® Covering', col1: '0', col2: '0', notes: '0 Slots. Metallic mirror finish (+2 Wardrobe & Style)', slotsUsed: 0 }
      ]
    }
  ],
  internal: [
    {
      group: 'Internal Cyberware',
      items: [
        { name: 'Appetite Controller', col1: '7', col2: '2', notes: '1 Slot. Requires Biomonitor. Manage/ignore hunger; ignores hunger-related long-term environmental HL', slotsUsed: 1 },
        { name: 'AudioVox', col1: '3', col2: '2', notes: '1 Slot. Voice synthesizer; +2 Acting & Play Instrument (Singing)', slotsUsed: 1 },
        { name: 'Contraceptive Implant', col1: '0', col2: '0', notes: '1 Slot. Prevents pregnancy', slotsUsed: 1 },
        { name: 'Cyberliver', col1: '3', col2: '2', notes: '1 Slot. +6 Resist Torture/Drugs (Alcohol)', slotsUsed: 1 },
        { name: 'Cybersnake', col1: '14', col2: '2', notes: '1 Slot. Throat-mounted tentacle: Very Heavy Melee Weapon (4d6), concealed without a Check', slotsUsed: 1 },
        { name: 'Enhanced Antibodies', col1: '2', col2: '2', notes: '1 Slot. Heal BODY x 2 HP per day of rest', slotsUsed: 1 },
        { name: 'Firebreather', col1: '14', col2: '2', notes: '2 Slots. Throat-mounted exotic shotgun, 1 incendiary shell; concealed without a Check', slotsUsed: 2 },
        { name: 'Gills', col1: '7', col2: '2', notes: '1 Slot. Breathe underwater', slotsUsed: 1 },
        { name: 'Grafted Muscle/Bone Lace', col1: '14', col2: '2', notes: '1 Slot. +2 BODY (max 10); recalculates HP & Death Save', slotsUsed: 1 },
        { name: 'Independent Air Supply', col1: '2', col2: '2', notes: '1 Slot. 30 minutes of breathable oxygen', slotsUsed: 1 },
        { name: 'Midnight Lady™ Sexual Implant', col1: '7', col2: '2', notes: '1 Slot. Enhanced sexual performance', slotsUsed: 1 },
        { name: 'Mr. Studd™ Sexual Implant', col1: '7', col2: '2', notes: '1 Slot. Enhanced sexual performance', slotsUsed: 1 },
        { name: 'NeuTongue', col1: '7', col2: '2', notes: '1 Slot. Alters sense of taste; deactivate at will without an Action', slotsUsed: 1 },
        { name: 'Nasal Filters', col1: '2', col2: '2', notes: '1 Slot. Immune to inhalable gases/fumes', slotsUsed: 1 },
        { name: 'Radar/Sonar Implant', col1: '7', col2: '2', notes: '1 Slot. Scan terrain/movement within 50m', slotsUsed: 1 },
        { name: 'Toxin Binders', col1: '2', col2: '2', notes: '1 Slot. +2 Resist Torture/Drugs', slotsUsed: 1 },
        { name: 'Vampyres', col1: '14', col2: '2', notes: '1 Slot. Light Melee Weapon (1d6) fangs + poison vial', slotsUsed: 1 }
      ]
    }
  ],
  external: [
    {
      group: 'External Cyberware',
      items: [
        { name: 'Combat Jaw', col1: '14', col2: '2', notes: '2 Slots. Hydraulic jaw: Very Heavy Melee Weapon', slotsUsed: 2 },
        { name: 'Combat Tail', col1: '14', col2: '2', notes: '2 Slots. Requires Neural Link. Weaponized tail: Heavy Melee Weapon (-4 for non-weapon tasks)', slotsUsed: 2 },
        { name: 'FBC Chameleon Coating', col1: '7', col2: '2', notes: '1 Slot. FBC only. After 1 min still, cloak vs all vision (DV17 Perception to spot); breaks on moving 2+ m/yds. 2nd/3rd install: 30s/9s', slotsUsed: 1 },
        { name: 'Hidden Holster', col1: '7', col2: '2', notes: '1 Slot. Conceal weapon inside body cavity', slotsUsed: 1 },
        { name: 'Skin Weave', col1: '7', col2: '2', notes: '1 Slot. SP7 Head & Body armor (regenerates 1 SP/day)', slotsUsed: 1 },
        { name: 'Subdermal Armor', col1: '14', col2: '2', notes: '1 Slot. SP11 Head & Body armor (regenerates 1 SP/day)', slotsUsed: 1 },
        { name: 'Subdermal Pocket', col1: '3', col2: '2', notes: '1 Slot. 2" x 4" concealed storage pocket', slotsUsed: 1 },
        { name: 'Heavy Subdermal Plating', col1: '14', col2: '2', notes: '2 Slots. SP13 Head & Body armor (-2 Armor Penalty)', slotsUsed: 2 },
        { name: 'Dragoon Plating', col1: '14', col2: '2', notes: '2 Slots. SP15 Head & Body armor (-2 Armor Penalty)', slotsUsed: 2 },
        { name: 'Dragoon Plating, MG', col1: '14', col2: '2', notes: '3 Slots. SP18 Head & Body armor (-3 Armor Penalty)', slotsUsed: 3 }
      ]
    }
  ],
  fashionware: [
    {
      group: 'Fashionware',
      items: [
        { name: 'Biomonitor', col1: '0', col2: '0', notes: '1 Slot. LED readout of vitals & health', slotsUsed: 1 },
        { name: 'Chemskin', col1: '0', col2: '0', notes: '1 Slot. +2 Personal Grooming with Techhair', slotsUsed: 1 },
        { name: 'EMP Threading', col1: '0', col2: '0', notes: '1 Slot. Thin metallic circuit lines on skin', slotsUsed: 1 },
        { name: 'Heuristic Health Monitor', col1: '0', col2: '0', notes: '1 Slot. Requires Biomonitor. Know your own current HP at a glance', slotsUsed: 1 },
        { name: 'Light Tattoo', col1: '0', col2: '0', notes: '1 Slot. Glowing subdermal tattoo (3+ = +2 Wardrobe & Style)', slotsUsed: 1 },
        { name: 'Mood Eyes', col1: '0', col2: '0', notes: '1 Slot. Requires Neural Link. Eye color shows your current mood; can be switched off any time; faking a mood is a DV21 Acting Check', slotsUsed: 1 },
        { name: 'Shift Tacts', col1: '0', col2: '0', notes: '1 Slot. Color-changing contact lenses', slotsUsed: 1 },
        { name: 'Skinwatch', col1: '0', col2: '0', notes: '1 Slot. Subdermal LED timepiece', slotsUsed: 1 },
        { name: 'Techhair', col1: '0', col2: '0', notes: '1 Slot. Color/light-emitting artificial hair', slotsUsed: 1 },
        { name: 'Turn-On-Show-Offs', col1: '0', col2: '0', notes: '1 Slot. Illuminated fashion implants (3+ = +2 Wardrobe & Style)', slotsUsed: 1 },
        { name: 'Holophone', col1: '0', col2: '0', notes: '1 Slot. Built-in holographic communicator', slotsUsed: 1 }
      ]
    }
  ],
  'linear-frame': [
    {
      group: 'Borgware',
      items: [
        { name: 'Artificial Shoulder Mount', col1: '14', col2: '4', notes: 'Mount 2 extra Cyberarms below original arms', slotsUsed: 0 },
        { name: 'Implanted Linear Frame Sigma', col1: '14', col2: '4', notes: 'Sets BODY to 12 (requires BODY 6 & Grafted Muscle/Bone Lace)', slotsUsed: 0 },
        { name: 'Implanted Linear Frame Beta', col1: '14', col2: '4', notes: 'Sets BODY to 14 (requires BODY 8 & 2x Grafted Muscle/Bone Lace)', slotsUsed: 0 },
        { name: 'Implanted Linear Frame Vermilion', col1: '14', col2: '4', notes: 'Sets BODY to 14; +2 Athletics', slotsUsed: 0 },
        { name: 'Implanted Linear Frame Omega', col1: '14', col2: '4', notes: 'Sets BODY to 16', slotsUsed: 0 },
        { name: 'Kiroshi MonoVision', col1: '14', col2: '4', notes: 'Replaces both eyes with single visor (3 paired optic slots)', slotsUsed: 0 },
        { name: 'MultiOptic Mount', col1: '14', col2: '4', notes: 'Mount up to 5 additional Cybereyes', slotsUsed: 0 },
        { name: 'Sensor Array', col1: '14', col2: '4', notes: 'Grants 5 Cyberaudio Option Slots', slotsUsed: 0 }
      ]
    }
  ]
};

const NEUROPORT_PACKAGE = [
  { category: 'neural', name: 'Interface Plugs' },
  { category: 'neural', name: 'Chipware Socket' },
  { category: 'neural', name: 'Chipware Socket' },
  { category: 'eye', name: 'Chyron' },
  { category: 'eye', name: 'Virtuality' },
  { category: 'fashionware', name: 'Biomonitor' },
  { category: 'fashionware', name: 'Holophone' }
];

const TECH_MAKER_APPLICABLE_SKILLS = new Set([
  'air_vehicle_tech',
  'basic_tech',
  'cybertech',
  'electronics_security_tech',
  'land_vehicle_tech',
  'sea_vehicle_tech',
  'weaponstech'
]);

const CRITICAL_INJURIES_CATALOG = [
  { id: 'brain_injury', name: 'Brain Injury', location: 'Head', effect: '-2 to all Actions. Base Death Save Penalty is increased by +1.', quickFix: 'N/A', treatment: 'Surgery DV17', mods: { allActions: -2, deathSavePenalty: 1 } },
  { id: 'broken_arm', name: 'Broken Arm', location: 'Body', effect: 'The Broken Arm cannot be used. You drop any items in that hand immediately.', quickFix: 'Paramedic DV13', treatment: 'Paramedic DV15 or Surgery DV13', mods: {} },
  { id: 'broken_jaw', name: 'Broken Jaw', location: 'Head', effect: '-4 to all Actions involving speech.', quickFix: 'Paramedic DV13', treatment: 'Paramedic/Surgery DV13', mods: {} },
  { id: 'broken_leg', name: 'Broken Leg', location: 'Body', effect: '-4 to MOVE (minimum 1).', quickFix: 'Paramedic DV13', treatment: 'Paramedic DV15 or Surgery DV13', mods: { stats: { MOVE: -4 } } },
  { id: 'broken_ribs', name: 'Broken Ribs', location: 'Body', effect: 'At the end of every Turn where you move further than 4m/yds on foot, re-suffer this Critical Injury\'s Bonus Damage directly to HP.', quickFix: 'Paramedic DV13', treatment: 'Paramedic DV15 or Surgery DV13', mods: {} },
  { id: 'collapsed_lung', name: 'Collapsed Lung', location: 'Body', effect: '-2 to MOVE (minimum 1).', quickFix: 'Paramedic DV15', treatment: 'Surgery DV15', mods: { stats: { MOVE: -2 } } },
  { id: 'concussion', name: 'Concussion', location: 'Head', effect: '-2 to all Actions.', quickFix: 'First Aid or Paramedic DV13', treatment: 'Quick Fix removes Injury Effect permanently', mods: { allActions: -2 } },
  { id: 'cracked_skull', name: 'Cracked Skull', location: 'Head', effect: 'Aimed Shots to your Head multiply the damage that gets through your SP by 3 instead of 2.', quickFix: 'Paramedic DV15', treatment: 'Paramedic/Surgery DV15', mods: {} },
  { id: 'crushed_fingers', name: 'Crushed Fingers', location: 'Body', effect: '-4 to all Actions involving that hand.', quickFix: 'Paramedic DV13', treatment: 'Surgery DV15', mods: {} },
  { id: 'crushed_windpipe', name: 'Crushed Windpipe', location: 'Head', effect: 'You cannot speak. Base Death Save Penalty is increased by +1.', quickFix: 'N/A', treatment: 'Surgery DV15', mods: { deathSavePenalty: 1 } },
  { id: 'damaged_ear', name: 'Damaged Ear', location: 'Head', effect: 'Whenever you move further than 4m/yds on foot in a Turn, you cannot take a Move Action on your next Turn. Additionally, -2 to Perception Checks involving hearing.', quickFix: 'Paramedic DV13', treatment: 'Surgery DV13', mods: { subskills: { perception_hearing: -2 } } },
  { id: 'damaged_eye', name: 'Damaged Eye', location: 'Head', effect: '-2 to Ranged Attacks & Perception Checks involving vision.', quickFix: 'Paramedic DV15', treatment: 'Surgery DV13', mods: {} },
  { id: 'dismembered_arm', name: 'Dismembered Arm', location: 'Body', effect: 'The Dismembered Arm is gone. You drop any items in that hand immediately. Base Death Save Penalty is increased by +1.', quickFix: 'N/A', treatment: 'Surgery DV17', mods: { deathSavePenalty: 1 } },
  { id: 'dismembered_hand', name: 'Dismembered Hand', location: 'Body', effect: 'The Dismembered Hand is gone. You drop any items in that hand immediately. Base Death Save Penalty is increased by +1.', quickFix: 'N/A', treatment: 'Surgery DV17', mods: { deathSavePenalty: 1 } },
  { id: 'dismembered_leg', name: 'Dismembered Leg', location: 'Body', effect: 'The Dismembered Leg is gone. -6 to MOVE (minimum 1). You cannot dodge attacks. Base Death Save Penalty is increased by +1.', quickFix: 'N/A', treatment: 'Surgery DV17', mods: { stats: { MOVE: -6 }, deathSavePenalty: 1 } },
  { id: 'foreign_object', name: 'Foreign Object', location: 'Body / Head', effect: 'At the end of every Turn where you move further than 4m/yds on foot, re-suffer this Critical Injury\'s Bonus Damage directly to HP.', quickFix: 'First Aid or Paramedic DV13', treatment: 'Quick Fix removes Injury Effect permanently', mods: {} },
  { id: 'lost_ear', name: 'Lost Ear', location: 'Head', effect: 'Whenever you move further than 4m/yds on foot in a Turn, you cannot take a Move Action on your next Turn. -4 to Perception Checks involving hearing. Base Death Save Penalty +1.', quickFix: 'N/A', treatment: 'Surgery DV17', mods: { deathSavePenalty: 1, subskills: { perception_hearing: -4 } } },
  { id: 'lost_eye', name: 'Lost Eye', location: 'Head', effect: '-4 to Ranged Attacks & Perception Checks involving vision. Base Death Save Penalty is increased by +1.', quickFix: 'N/A', treatment: 'Surgery DV17', mods: { deathSavePenalty: 1 } },
  { id: 'spinal_injury', name: 'Spinal Injury', location: 'Body', effect: 'Next Turn, you cannot take an Action, but you can still take a Move Action.', quickFix: 'Paramedic DV15', treatment: 'Surgery DV15', mods: {} },
  { id: 'torn_muscle', name: 'Torn Muscle', location: 'Body', effect: '-2 to Melee Attacks.', quickFix: 'First Aid or Paramedic DV13', treatment: 'Quick Fix removes Injury Effect permanently', mods: {} },
  { id: 'whiplash', name: 'Whiplash', location: 'Head', effect: 'Base Death Save Penalty is increased by +1.', quickFix: 'First Aid or Paramedic DV13', treatment: 'Quick Fix removes Injury Effect permanently', mods: { deathSavePenalty: 1 } }
];

const DRUG_CATALOG = [
  { id: 'black_lace', name: 'Black Lace', source: 'Core Rulebook', cost: '50eb', dv: 17, primarySummary: '24h: 2d6 HL (refunded if DV17 resisted); ignore Seriously Wounded penalties.', secondarySummary: 'DV17: 2d6 HL permanent; Addicted (-2 REF when not high).', primary: { ignoreSeriouslyWounded: true }, addicted: { statsWhenNotHigh: { REF: -2 } } },
  { id: 'blue_glass', name: 'Blue Glass', source: 'Core Rulebook', cost: '20eb', dv: 15, primarySummary: '4h: Periodically "flash out" (lose Turn Action). Reversed if addicted (immune to flashing out).', secondarySummary: 'DV15: Addicted (flash out ~1/hr unless high on Blue Glass).', primary: {}, addicted: {} },
  { id: 'boost', name: 'Boost', source: 'Core Rulebook', cost: '50eb', dv: 17, primarySummary: '24h: +2 INT (can exceed 8).', secondarySummary: 'DV17: Addicted (-2 INT permanently while addicted).', primary: { stats: { INT: 2 } }, addicted: { statsAlways: { INT: -2 } } },
  { id: 'smash', name: 'Smash', source: 'Core Rulebook', cost: '10eb', dv: 15, primarySummary: '4h: +2 Acting, Contortionist, Conversation, Dance, Human Perception, Persuasion.', secondarySummary: 'DV15: Addicted (-2 to all 6 listed skills + intense cravings).', primary: { skills: { acting: 2, contortionist: 2, conversation: 2, dance: 2, human_perception: 2, persuasion: 2 } }, addicted: { skillsAlways: { acting: -2, contortionist: -2, conversation: -2, dance: -2, human_perception: -2, persuasion: -2 } } },
  { id: 'synthcoke', name: 'Synthcoke', source: 'Core Rulebook', cost: '20eb', dv: 15, primarySummary: '4h: +1 REF (can exceed 8); bouts of paranoia.', secondarySummary: 'DV15: Addicted (-2 REF unless currently high).', primary: { stats: { REF: 1 } }, addicted: { statsWhenNotHigh: { REF: -2 } } },
  { id: 'berserker', name: 'Berserker', source: "Hornet's Pharmacy", cost: '100eb', dv: 17, primarySummary: '10m: No Crit Bonus Damage; halve Seriously/Mortally Wounded & Facedown penalties; hyper-aggressive.', secondarySummary: 'DV17: 2 HL; Addicted (+1 Base Death Save Penalty).', primary: { halveWoundPenalties: true }, addicted: { deathSavePenalty: 1 } },
  { id: 'prime_time', name: 'Prime Time', source: "Hornet's Pharmacy", cost: '50eb', dv: 17, primarySummary: '4h: 4d6 temp HL (min 0 HUM); +2 COOL & +2 WILL (no HP gain).', secondarySummary: 'DV17: 1 HL; Addicted (-2 COOL unless currently high).', primary: { stats: { COOL: 2, WILL: 2 }, noWillHp: true }, addicted: { statsWhenNotHigh: { COOL: -2 } } },
  { id: 'sixgun', name: 'Sixgun', source: "Hornet's Pharmacy", cost: '100eb', dv: 17, primarySummary: '4h: -2 MOVE & -2 REF (min 1); +2 Speed Jacked In; Safe Jack Out; 1 HL for +1 NET Action/turn.', secondarySummary: 'DV17: Addicted (-2 Speed while Jacked In unless currently high).', primary: { stats: { MOVE: -2, REF: -2 }, minMoveRef1: true }, addicted: {} },
  { id: 'timewarp', name: 'Timewarp', source: "Hornet's Pharmacy", cost: '100eb', dv: 17, primarySummary: '1m: +3 to Initiative rolls (or +3 to current Initiative mid-combat).', secondarySummary: 'DV17: Addicted (-2 Initiative unless currently high).', primary: { initiative: 3 }, addicted: { initiativeWhenNotHigh: -2 } },
  { id: 'emerald_city', name: 'Emerald City', source: 'Jumpstart Kit Worldbook', cost: '225eb', dv: 15, primarySummary: '8h: Ignore Seriously Wounded penalties; periodic hallucinations (may confuse friend/foe).', secondarySummary: 'DV15: Addicted (occasional hallucinations).', primary: { ignoreSeriouslyWounded: true }, addicted: {} },
  { id: 'piranha_smash', name: 'Piranha Smash', source: 'Black Chrome+ / IR4', cost: '10eb', dv: 9, primarySummary: '4h: +2 Acting, Contortionist, Conversation, Dance, Human Perception, Persuasion (lime-flavored).', secondarySummary: 'DV9: Addicted (-2 to all 6 listed skills).', primary: { skills: { acting: 2, contortionist: 2, conversation: 2, dance: 2, human_perception: 2, persuasion: 2 } }, addicted: { skillsAlways: { acting: -2, contortionist: -2, conversation: -2, dance: -2, human_perception: -2, persuasion: -2 } } },
  { id: 'immunoblockers', name: 'Immunoblockers', source: 'Edgerunners Mission Kit', cost: '100eb', dv: 21, primarySummary: '1 Month: Immediately restores 2d6 HUM (up to Max HUM allowed by therapy).', secondarySummary: 'DV21: Restored HUM is lost; -2 to all Checks for 60 seconds (20 Rounds). Inject 2 doses within that time or take 4d6 HL. Not addictive.', primary: {}, addicted: {} },
  { id: 'red_lace', name: 'Red Lace', source: 'Interface RED Vol. 5', cost: '110eb', dv: 17, primarySummary: '24h: 1d6 HL if not already addicted to Red Lace. Melee damage 5s count as 6s for Critical Injuries. If addicted to Black Lace, its REF penalty is removed while high.', secondarySummary: 'DV17: Addicted (-2 DEX when not high; increased impulsive behavior).', primary: { suppressBlackLaceWithdrawal: true }, addicted: { statsWhenNotHigh: { DEX: -2 } } },
  { id: 'white_lace', name: 'White Lace', source: 'Interface RED Vol. 5', cost: '20eb', dv: 15, primarySummary: '12h: 1d6 HL (returned unless the Secondary Effect hits). If not addicted to Black Lace, ignore Seriously Wounded penalties. If addicted to Black or Red Lace, their REF/DEX reductions are removed while high.', secondarySummary: 'DV15: HL from the Primary Effect isn\'t returned. If not already addicted to Black Lace, you are now (REF -2 unless currently on Black Lace).', primary: { ignoreSeriouslyWoundedUnlessBlackLaceAddict: true, suppressLaceWithdrawal: true }, addicted: { addictedAs: 'black_lace' } },
  { id: 'mindfire', name: 'Mindfire', source: 'Interface RED Vol. 5', cost: '50eb', dv: 15, primarySummary: '1 Minute (20 Rounds): DV15 Resist Torture/Drugs Check. A user without a Pain Editor who fails takes 1 damage directly to HP at the end of each Turn (1 per 3 seconds out of combat), never below 1 HP.', secondarySummary: 'DV15: Not addictive. A user without a Pain Editor who failed the Check takes 1d6 HL.', primary: {}, addicted: {} },
  { id: 'mortalis', name: 'Mortalis', source: 'Interface RED Vol. 5', cost: '250eb', dv: 13, primarySummary: '9 seconds (3 Rounds): non-FBC users make a DV21 Resist Torture/Drugs Check or suffer the Mortally Wounded downsides (no Death Saves). Enhanced Antibodies: only until the end of the next Round.', secondarySummary: 'DV13: Not addictive. Non-FBC users make a Death Save; on a failure they suffer Brain Injury and Concussion (no Bonus Damage) instead of dying.', primary: {}, addicted: {} },
  { id: 'rime', name: 'Rime', source: 'Interface RED Vol. 5', cost: '60eb', dv: 15, primarySummary: '24h: REF -2 unless you have a Cyberspine (can\'t lower REF below 6). Without a Cyberspine, you feel chills where the GM signals.', secondarySummary: 'DV15: Not addictive. Users without a Cyberspine take 1d6 HL.', primary: { stats: { REF: -2 }, statFloors: { REF: 6 } }, addicted: {} },
  { id: 'terrifier', name: 'Terrifier', source: 'Interface RED Vol. 5', cost: '40eb', dv: 17, primarySummary: '24h: Users without Speedware or a Berserk Implant make a DV15 Resist Torture/Drugs Check or take -2 to all Actions against any human they saw or interacted with in the first minute after dosing. Doesn\'t stack with other penalties; ends immediately if Berserker or Prime Time takes effect.', secondarySummary: 'DV17: Not addictive. A user without Speedware or a Berserk Implant who failed the Check re-suffers the Primary Effect against the same characters only.', primary: {}, addicted: {} },
  { id: 'anti_cerebral', name: 'Anti-Cerebral', source: 'Interface RED Vol. 5', cost: '60eb', dv: 17, primarySummary: 'No duration: 1d6 HL on dosing, then immediately roll against the Secondary Effect.', secondarySummary: 'DV17: Not addictive. 1d6 HL.', primary: {}, addicted: {} },
  { id: 'deliriant', name: 'Deliriant', source: 'Interface RED Vol. 5', cost: '50eb', dv: 17, primarySummary: '10 Minutes: DV17 Resist Torture/Drugs Check or suffer Damaged Ear, Damaged Eye and Torn Muscle Critical Injuries for the duration (no Bonus Damage; Cybereyes avoid Damaged Eye).', secondarySummary: 'DV17: Not addictive. 1d6 HL if currently addicted to Blue Glass.', primary: {}, addicted: {} }
];

// Structured per-drug data (durations, HL dice, DVs, interactions) layered onto the catalog
const DRUG_EXTRAS = {
  black_lace:   { duration: { value: 24, unit: 'h' }, hl: { dose: { dice: '2d6', refundable: true }, secondary: { dice: '2d6' } } },
  blue_glass:   { duration: { value: 4, unit: 'h' } },
  boost:        { duration: { value: 24, unit: 'h' } },
  smash:        { duration: { value: 4, unit: 'h' } },
  synthcoke:    { duration: { value: 4, unit: 'h' } },
  berserker:    { duration: { value: 10, unit: 'min' }, hl: { secondary: { dice: '2' } } },
  prime_time:   { duration: { value: 4, unit: 'h' }, hl: { dose: { dice: '4d6', temporary: true }, secondary: { dice: '1' } } },
  sixgun:       { duration: { value: 4, unit: 'h' }, hl: { dose: { dice: '1' } } },
  timewarp:     { duration: { value: 1, unit: 'min' } },
  emerald_city: { duration: { value: 8, unit: 'h' } },
  piranha_smash:{ duration: { value: 4, unit: 'h' } },
  immunoblockers:{ duration: { value: 1, unit: 'month' }, addictive: false },
  red_lace:     { duration: { value: 24, unit: 'h' }, hl: { dose: { dice: '1d6', skipIfAddicted: true } } },
  white_lace:   { duration: { value: 12, unit: 'h' }, hl: { dose: { dice: '1d6', refundable: true } } },
  mindfire:     { duration: { value: 1, unit: 'min' }, primaryDv: 15, addictive: false, exemptIf: ['Pain Editor'], ongoingDamage: { amount: 1, per: 'Turn', minHp: 1 }, hl: { secondary: { dice: '1d6' } } },
  mortalis:     { duration: { value: 9, unit: 's' }, primaryDv: 21, addictive: false },
  rime:         { duration: { value: 24, unit: 'h' }, addictive: false, exemptIf: ['Cyberspine'], hl: { secondary: { dice: '1d6' } } },
  terrifier:    { duration: { value: 24, unit: 'h' }, primaryDv: 15, addictive: false, exemptIf: ['Kerenzikov', 'Sandevistan', 'Berserk Implant'], endsIfActive: ['berserker', 'prime_time'] },
  anti_cerebral:{ addictive: false, hl: { dose: { dice: '1d6' }, secondary: { dice: '1d6' } } },
  deliriant:    { duration: { value: 10, unit: 'min' }, primaryDv: 17, addictive: false, hl: { secondary: { dice: '1d6', onlyIfAddictedTo: 'blue_glass' } } }
};
DRUG_CATALOG.forEach(d => { if (DRUG_EXTRAS[d.id]) Object.assign(d, DRUG_EXTRAS[d.id]); });
// Lace interactions expressed with the generic keys
(function () {
  const byId = id => DRUG_CATALOG.find(d => d.id === id);
  const red = byId('red_lace'); if (red) { red.primary = { suppressWithdrawalOf: ['black_lace'] }; }
  const white = byId('white_lace'); if (white) { white.primary = { ignoreSeriouslyWoundedUnlessAddictedTo: 'black_lace', suppressWithdrawalOf: ['black_lace', 'red_lace'] }; }
  const terr = byId('terrifier'); if (terr) { terr.primary = { allActionsMod: { value: -2, auto: false } }; }
})();


const CYBERWARE_EFFECTS = {
  'Superchrome® Covering': { skills: { wardrobe_style: 2 }, maxPerCharacter: 1 },
  'Light Tattoo': { setBonus: { key: 'LIGHT_TATTOO_SET', threshold: 3, skills: { wardrobe_style: 2 } } },
  'Turn-On-Show-Offs': { setBonus: { key: 'LIGHT_TATTOO_SET', threshold: 3, skills: { wardrobe_style: 2 } } },
  'Amplified Hearing': { subskills: { perception_hearing: 2 }, maxPerCharacter: 1 },
  'Voice Stress Analyzer': { skills: { human_perception: 2, interrogation: 2 }, maxPerCharacter: 1 },
  'Image Enhance': { requiresPaired: true, skills: { perception: 2, lip_reading: 2, conceal_reveal_object: 2 }, maxPerCharacter: 2 },
  'VIC Jammer': { requiresPaired: true, subskills: { stealth_digital_optics: 2 }, maxPerCharacter: 2 },
  'Extra-Jointed Cyberlimb': { skills: { contortionist: 2 }, maxCap: { contortionist: 8 } },
  'Extra-Jointed Cyberlimb Upgrade': { skills: { contortionist: 2 }, maxCap: { contortionist: 8 } },
  'Medscanner': { skills: { first_aid: 2, paramedic: 2 }, maxPerCharacter: 1 },
  'Techscanner': { skills: Object.fromEntries(Array.from(TECH_MAKER_APPLICABLE_SKILLS).map(id => [id, 2])), maxPerCharacter: 1 },
  'Rocklin Augmentics Quick Digits': {
    requiresPaired: true,
    skills: {
      conceal_reveal_object: 1,
      first_aid: 1,
      forgery: 1,
      language_sign: 1,
      paramedic: 1,
      pick_lock: 1,
      pick_pocket: 1
    },
    subskills: { contortionist_hands: 1 },
    maxPerCharacter: 2
  },
  'Pain Editor': { ignoreWoundPenalty: true },
  'PoserChip': { subskills: { acting_impersonation: 4 }, maxPerCharacter: 1 },
  'Explicit Memory Stim': { skills: { concentration: 2 }, maxPerCharacter: 1 },
  'Grafted Muscle/Bone Lace': { attributes: { BODY: 2 }, maxCap: { BODY: 10 } },
  'Implanted Linear Frame Sigma': { attributeOverrides: { BODY: 12 } },
  'Implanted Linear Frame Beta': { attributeOverrides: { BODY: 14 } },
  'Implanted Linear Frame Vermilion': { attributeOverrides: { BODY: 14 }, skills: { athletics: 2 }, maxPerCharacter: 1 },
  'Implanted Linear Frame Omega': { attributeOverrides: { BODY: 16 } },
  'Heavy Subdermal Plating': { armorPenalty: -2 },
  'Dragoon Plating': { armorPenalty: -2 },
  'Dragoon Plating, MG': { armorPenalty: -3 },
  'AudioVox': { skills: { acting: 2, play_instrument_singing: 2 }, maxPerCharacter: 1 },
  'Toxin Binders': { skills: { resist_torture_drugs: 2 }, maxPerCharacter: 1 },
  'Cyberliver': { subskills: { resist_torture_drugs_alcohol: 6 }, maxPerCharacter: 1 },
  'Kerenzikov': { initiativeBonus: 2 },
  'Sandevistan': { initiativeBonus: 3 },
  'Raven Mc MicroWaldo': { surgeryBonus: 1 }
};
