// Shared by the GM Portal and the Player Portal: the battlemap (Battlemap.create), shots (the ROLLS tickets, with the
// defender's DODGE / TAKE DV on theirs, result text), the map weapon card, and firing a map weapon.
// Each portal supplies shotLanded(), shotsChanged(), errText() and its side of firing (setMapWeaponHost).
'use strict';

// ---- The map's overlays: the aiming cursor tag and the roll card ----
// Drawn by this script, so both portals get the same markup (it runs at the end of <body>).
document.body.insertAdjacentHTML('afterbegin', `
<!-- follows the pointer while aiming: left click fires, right click cancels -->
<div id="aimTip" class="fixed z-[70] pointer-events-none hidden flex-col gap-1 px-1.5 py-1 bg-netred-border text-white text-[11px] font-black uppercase tracking-wider leading-none shadow-[3px_3px_0_rgba(0,0,0,0.35)]" aria-hidden="true"><span class="flex items-center gap-1.5"><svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true"><rect x="0.75" y="0.75" width="8.5" height="12.5" rx="4.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 0.75 A4.25 4.25 0 0 0 0.75 5 V6 H5 Z" fill="#ff4d52"/><line x1="5" y1="0.75" x2="5" y2="6" stroke="currentColor" stroke-width="1.2"/><line x1="0.75" y1="6" x2="9.25" y2="6" stroke="currentColor" stroke-width="1.2"/></svg><span id="aimTipAct">FIRE</span></span><span class="flex items-center gap-1.5"><svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true"><rect x="0.75" y="0.75" width="8.5" height="12.5" rx="4.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 0.75 A4.25 4.25 0 0 1 9.25 5 V6 H5 Z" fill="#ff4d52"/><line x1="5" y1="0.75" x2="5" y2="6" stroke="currentColor" stroke-width="1.2"/><line x1="0.75" y1="6" x2="9.25" y2="6" stroke="currentColor" stroke-width="1.2"/></svg>CANCEL</span><span id="aimRange" class="pt-1 border-0 border-t border-solid border-white/30"></span></div>
<div id="rollCard" class="fixed inset-0 z-[75] hidden items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="rollCardTitle" onclick="if (event.target === this) closeRollCard()">
  <div id="rollCardBox" class="red-box w-full max-w-sm outline-none" tabindex="-1">
    <div class="section-bar"><div class="section-bar-title"><span>ROLL</span></div></div>
    <div id="rollCardBody" class="p-3 space-y-3"></div>
  </div>
</div>
`);
// ---- Shots on the battlemap ----
// The ROLLS tickets (the defender answers on theirs) and the roll card.
// Same code in both portals; shotsChanged() is each page's own refresh.
const shotDice = d => d && Array.isArray(d.dice) ? d.dice.map((n, i) => i ? (n < 0 ? ` − ${-n}` : ` + ${n}`) : String(n)).join('') : '';
// what the loaded ammo did on top: the resist check, Smart's second try, a second injury, fire, other notes
// (ticket: the ticket's line, where a Night City Tarot card's own words are left to its strip)
function ammoOutcomeText(a, ticket = false) {
  const out = [];
  if (a.smart) out.push(`Smart second try: ${a.smart.total}${a.hit ? ', a hit' : ', a miss'}.`);
  if (a.resist) out.push(`${a.resist.skill} ${a.resist.total} vs DV ${a.resist.dv}: ${a.resist.ok ? 'resisted' : 'failed'}${!a.resist.ok && a.through ? `, ${a.through} to HP` : ''}.`);
  if (a.crit2Name) out.push(`Second injury: ${a.crit2Name}.`);
  if (a.ignited) out.push('On fire.');
  const eff = a.effect && ticket && a.tarot ? a.effect.replace(`Tarot, ${a.tarot.name}: ${a.tarot.text}`, '').trim() : a.effect;
  if (eff) out.push(eff);
  return out.join(' ');
}
// an area attack's record of the volley itself (no one caught, or a missed explosive the GM placed): the roll and the cover it hit
const volleyRow = a => a.targetKind === 'area' || a.targetKind === 'place' || a.targetKind === 'move';
function coverHitsText(a) {
  const hits = a.coverHits && typeof a.coverHits === 'object' ? Object.values(a.coverHits) : [];
  if (!hits.length) return '';
  const total = hits.reduce((n, h) => n + (Number(h && h.dmg) || 0), 0);
  return hits.length === 1 ? `${total} damage to cover` : `${total} damage to ${hits.length} cover squares`;
}
// what the defender rolled against: Evasion against melee, a dodge or the range DV against a shot
const defenceWord = a => a.melee ? 'EVADE' : a.choice === 'dodge' ? 'DODGE' : a.area === 'blast' ? 'BLAST' : 'DV';
// half the armour (rounded up): the weapon's HALF SP switch, on for melee weapons and Martial Arts unless switched off
const MELEE_LABELS = { weapon: 'MELEE', brawling: 'BRAWLING', martial: 'MARTIAL ARTS' };
const halvesSp = a => typeof a.halfSp === 'boolean' ? a.halfSp : a.melee === 'weapon' || a.melee === 'martial';
// damage line: the dice, then (where this viewer may see them) armour and HP before → after
function shotDamageHtml(a) {
  if (!a.hit || a.dmgTotal == null || !a.dmgDice) return '';
  const d = a.dmgDice, add = Number(d.add) || 0;
  const sum = `${(d.dice || []).join(' + ')}${add ? (add > 0 ? ` + ${add}` : ` − ${-add}`) : ''}`;
  const roll = a.dmgMult ? `(${sum}) × ${a.dmgMult} = ${a.dmgTotal}` : `${sum} = ${a.dmgTotal}`;
  const shield = a.useShield ? `SHIELD ${a.shieldBefore} → ${a.shieldAfter}${a.shieldAfter === 0 ? ' · <b class="text-netred-crimson">BROKEN</b>' : ''}` : '';
  // an explosive that broke the shield carried on to its holder: the shield line, then what reached them
  const through = a.useShield && a.spBefore != null;
  const after = a.targetKind === 'cover'
    ? `COVER ${a.hpBefore} → ${a.hpAfter}${a.hpAfter === 0 ? ' · <b class="text-netred-crimson">DESTROYED</b>' : ''}`
    : a.useShield && !through
    ? shield
    : a.hpBefore != null
    ? `${a.loc === 'head' ? 'HEAD ' : ''}SP ${a.spBefore}${halvesSp(a) ? ` (½ = ${Math.ceil(a.spBefore / 2)})` : ''} → ${a.spAfter} · HP ${a.hpBefore} → ${a.hpAfter}${a.loc === 'head' ? ' (×2)' : ''}`
    : `${a.through} to HP`;
  // a Critical Injury: from the dice, or the one a Martial Arts strike move adds
  return `<div class="text-[11px] text-netred-muted">DMG ${roll}${a.crit ? ` · <b class="text-netred-crimson">CRIT${a.critName ? ` ${escapeHtml(a.critName.toUpperCase())}` : ''} +5</b>` : (a.move || a.aim === 'leg') && a.critName ? ` · <b class="text-netred-crimson">${escapeHtml(a.critName.toUpperCase())} +5</b>` : ''}</div>
    ${through ? `<div class="text-[11px] text-netred-ink">${shield}</div>` : ''}<div class="text-[11px] text-netred-ink">${after}</div>`;
}
// a scrolling list keeps its place when its panel is redrawn (by data-scroll key; a new key starts at the top)
function withScrollKept(el, render) {
  const at = {};
  el.querySelectorAll('[data-scroll]').forEach(x => { at[x.dataset.scroll] = x.scrollTop; });
  render();
  el.querySelectorAll('[data-scroll]').forEach(x => { if (x.dataset.scroll in at) x.scrollTop = at[x.dataset.scroll]; });
}
function shotsListHtml(list) {
  return `<ul class="m-0 p-0 list-none h-[560px] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex flex-col gap-2" data-scroll="shots">${(list || []).map(shotItemHtml).join('')}</ul>`;
}
// ---- A ticket in the ROLLS list ----
// One card per roll: a title strip (who, and the weapon and anything that changed the roll), the roll against what it
// had to beat with a flag for how it went, then one line for what it did. The full arithmetic is on the roll card.
const TICKET_CUT = '[clip-path:polygon(0_0,calc(100%-10px)_0,100%_10px,100%_100%,10px_100%,0_calc(100%-10px))]';
const TICKET_CUT_IN = '[clip-path:polygon(0_0,calc(100%-9.4px)_0,100%_9.4px,100%_100%,9.4px_100%,0_calc(100%-9.4px))]';
const FLAG_TONE = { red: 'bg-netred-crimson text-white', grey: 'bg-gray-200 text-netred-ink', green: 'bg-netred-shared text-white' };
const LINE_TONE = { red: 'text-netred-crimson', grey: 'text-netred-muted', green: 'text-netred-green' };
// t: { names, detail, score, flag: [text, tone], line: [text, tone] }, pending: a red ticket, body: more under the line,
// li: the list item's own attributes, click: the ticket opens the roll card
function ticketHtml(t, { pending = false, body = '', li = '', click = false, dice = '', revealEnd = 0, id = '' } = {}) {
  // the flag and the line wait for the dice; the score says … for the roll until then
  const reveal = revealAt(revealEnd), scorePre = revealEnd > Date.now() ? String(t.score).replace(/^-?\d+/, '…') : null;
  t.plainNames = String(t.names).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const detail = t.detail ? `<span class="min-w-0 truncate text-[10px] font-black uppercase tracking-[.08em] text-[#d4d4d8]" title="${escapeHtml(t.detail)}">${escapeHtml(t.detail)}</span>` : '';
  const scoreAt = scorePre != null && scorePre !== t.score ? revealAt(revealEnd, scorePre, t.score) : '';
  return `<li${id ? ` data-ticket="${escapeHtml(id)}"` : ''} class="group list-none p-[1.5px] ${pending ? 'bg-netred-crimson' : 'bg-[#111] dark:bg-[#52525b]'} ${TICKET_CUT}${click ? ' cursor-pointer' : ''}"${li}>
    <div class="bg-white ${TICKET_CUT_IN}${click ? ' group-hover:bg-netred-tint' : ''}">
      <div class="flex items-center justify-between gap-2 px-2 py-[5px] ${pending ? 'bg-netred-crimson' : 'bg-netred-border'} text-white">
        ${t.fullNames && t.fullNames !== t.plainNames
          ? `<span class="shrink-0 max-w-[62%] truncate text-[11px] font-black uppercase tracking-[.08em]" title="${escapeHtml(t.fullNames)}"><span class="sr-only">${escapeHtml(t.fullNames)}</span><span aria-hidden="true">${t.names}</span></span>`
          : `<span class="shrink-0 max-w-[62%] truncate text-[11px] font-black uppercase tracking-[.08em]">${t.names}</span>`}${detail}
      </div>
      <div class="flex items-center justify-between gap-2 px-2 py-[7px]">
        <span class="min-w-0 text-[13px] font-black text-netred-ink"${scoreAt}>${scoreAt ? scorePre : t.score}</span>
        ${t.flag ? `<span class="shrink-0 px-2 py-[3px] text-[11px] font-black uppercase tracking-[.08em] ${FLAG_TONE[t.flag[1]]}"${reveal}>${escapeHtml(t.flag[0])}</span>` : ''}
      </div>${dice}
      ${(t.line && t.line[0]) || t.sp ? `<div class="flex items-start justify-between gap-2 px-2 ${dice ? 'pt-1.5 ' : ''}pb-[7px] text-[11px] font-black uppercase tracking-[.06em]"${reveal}>
        <span class="min-w-0 ${LINE_TONE[(t.line && t.line[1]) || 'grey']}">${escapeHtml((t.line && t.line[0]) || '')}</span>${t.sp ? `<span class="shrink-0 text-netred-muted">${escapeHtml(t.sp)}</span>` : ''}</div>` : ''}${body}
    </div>
  </li>`;
}
// a name in a title strip: over 12 letters, the first word and the rest as initials ("Militech S. O."), or one long word cut
// short ("Cyberpsychot…"). The full name is on the strip's title and label.
const NAME_MAX = 12;
function shortName(n) {
  const s = String(n ?? '').trim();
  if (s.length <= NAME_MAX) return s;
  const words = s.split(/\s+/);
  if (words.length > 1) {
    const short = `${words[0]} ${words.slice(1).map(w => `${w[0]}.`).join(' ')}`;
    if (short.length <= NAME_MAX + 4) return short;
  }
  return `${s.slice(0, NAME_MAX - 1)}…`;
}
const tName = n => escapeHtml(shortName(n));
const GRAPPLE_WORDS = { grab: 'Grab', take: 'Take item', escape: 'Escape', choke: 'Choke', throw: 'Throw', release: 'Release', shield: 'Human shield' };
// the small print in the title strip: the weapon, its range, and what changed the roll
function shotDetail(a, withWeapon) {
  // what changed the roll first, the weapon last (a long name is what gets cut off)
  return [a.loc === 'head' || a.aim === 'head' ? 'Head' : a.aim === 'leg' ? 'Leg' : a.aim === 'item' ? 'Held item' : '',
    a.auto ? `Autofire ×${a.autoMult || 3}` : '', a.area === 'shell' ? 'Shells' : a.area === 'blast' ? 'Blast' : a.area === 'suppress' ? 'Suppressive' : '',
    a.ammo && a.ammo !== 'Basic' ? a.ammo : '', a.move && a.targetKind !== 'move' ? a.move.name : '', a.smoke ? 'Smoke −4' : '',
    withWeapon ? a.weapon : ''].filter(Boolean).join(' · ');
}
// HP lost on a hit (or what reached the shield or the cover)
function shotHitLine(a) {
  const out = [];
  if (a.note && /^Human Shield/.test(a.note)) out.push(a.note.replace(/\.$/, ''));
  if (a.useShield && a.spBefore == null) out.push(a.shieldAfter === 0 ? 'Shield broken' : `−${(a.shieldBefore ?? 0) - (a.shieldAfter ?? 0)} shield HP`);
  else if (!a.resist) {
    const lost = a.hpBefore != null ? a.hpBefore - a.hpAfter : Number(a.through) || 0;
    if (a.useShield) out.push('Shield broken');
    out.push(lost > 0 ? `−${lost} HP` : 'No damage');
  }
  const crit = a.crit ? (a.critName || 'Critical injury') : (a.move || a.aim === 'leg') && a.critName ? a.critName : '';
  if (crit) out.push(crit);
  const extra = ammoOutcomeText(a, true);
  if (extra) out.push(extra.replace(/\.$/, ''));
  return out.join(' · ');
}
// the ticket's words for one shot
function shotTicket(a) {
  const named = volleyRow(a);
  const t = {
    names: a.targetKind === 'move' ? `${tName(a.attacker)} · ${tName(a.move ? a.move.name : a.target)}`
      : named && a.targetKind !== 'place' ? `${tName(a.attacker)} · ${tName(a.weapon)}` : `${tName(a.attacker)} → ${tName(a.target)}`,
    fullNames: a.targetKind === 'move' ? `${a.attacker} · ${a.move ? a.move.name : a.target}`
      : named && a.targetKind !== 'place' ? `${a.attacker} · ${a.weapon}` : `${a.attacker} → ${a.target}`,
    detail: a.grapple ? GRAPPLE_WORDS[a.grapple.kind] || 'Grapple' : shotDetail(a, !(named && a.targetKind !== 'place') && a.targetKind !== 'move'),
    score: '', flag: null, line: null
  };
  const vs = word => `${a.atkTotal ?? '—'} vs ${word}`;
  const dim = '<span class="text-netred-muted">—</span>';
  if (a.status === 'reversed') {
    t.score = vs(`${defenceWord(a) === 'EVADE' ? 'Evade' : defenceWord(a) === 'DODGE' ? 'Dodge' : 'DV'} ${a.defTotal ?? '—'}`);
    t.flag = ['Reversed', 'grey']; t.line = [a.hit ? 'Was a hit' : 'Was a miss', 'grey'];
  } else if (a.status === 'cancelled') {
    t.score = dim; t.flag = ['Fell through', 'grey']; t.line = [a.note || '', 'grey'];
  } else if (a.targetKind === 'cover' && a.status === 'resolved') {
    t.score = 'No roll'; t.flag = ['Hit', 'red'];
    t.line = [a.hpAfter === 0 ? 'Cover destroyed' : `−${(a.hpBefore ?? 0) - (a.hpAfter ?? 0)} cover HP`, 'red'];
  } else if (a.status === 'pending' && a.targetKind === 'place') {
    t.score = vs(`DV ${a.dv}`); t.flag = ['Miss', 'grey']; t.line = ['The GM places it', 'grey'];
  } else if (a.status === 'roll' || a.status === 'damage') {
    // a player's own roll to press: the defence is set (their dodge is rolled), the attack (or its damage) is theirs
    const def = a.choice === 'dodge' ? `${a.melee ? 'Evade' : 'Dodge'} ${a.defTotal}` : a.defTotal != null ? `DV ${a.defTotal}` : 'the blast';
    t.score = a.status === 'roll' ? `${dim} vs ${def}` : vs(def);
    t.flag = a.status === 'damage' ? ['Hit', 'red'] : a.myRoll ? ['Your roll', 'red'] : a.forThem ? [`Waiting on ${a.attacker}`, 'grey'] : ['Waiting', 'grey'];
  } else if (a.status === 'resist') {
    // hit: the target's resist still to roll (Suppressive Fire's Concentration against the attack, or the round's resist against its DV)
    const r = a.resist || {};
    t.score = a.area === 'suppress' || a.grapple ? `${a.atkTotal ?? '—'} vs ${dim}` : `${r.skill || 'Resist'} vs DV ${r.dv ?? '—'}`;
    t.flag = a.myResist ? ['Your roll', 'red'] : a.area === 'suppress' || a.grapple ? ['Waiting', 'grey'] : ['Hit', 'red'];
    t.line = [a.myResist ? '' : `Waiting on ${a.target}`, 'grey'];
  } else if (a.status !== 'resolved') {
    t.score = `${dim} vs ${a.melee ? 'Evade' : a.dv != null ? `DV ${a.dv}` : 'DV'}`;
    t.flag = a.mine ? ['Your call', 'red'] : ['Waiting', 'grey'];
    if (a.defendForThem) t.line = [`Waiting on ${a.target}`, 'grey'];
  } else if (a.grapple) {
    const k = a.grapple.kind;
    if (['grab', 'take', 'escape'].includes(k)) { t.score = `${a.atkTotal} vs ${a.defTotal}`; t.flag = a.hit ? ['Won', 'red'] : ['Lost', 'grey']; t.line = [[String(a.note || '').replace(/^[^.:]*: -?\d+ vs -?\d+\.\s*/, '').replace(/\.$/, ''), a.gmRolled ? 'Rolled by the GM' : ''].filter(Boolean).join(' · '), a.hit ? 'red' : 'grey']; }
    else if (['choke', 'throw'].includes(k)) { t.score = GRAPPLE_WORDS[k]; t.flag = ['No armor', 'red']; t.line = [`−${a.hpBefore != null ? a.hpBefore - a.hpAfter : a.dmgTotal} HP`, 'red']; }
    else { t.score = GRAPPLE_WORDS[k] || 'Grapple'; t.flag = ['Done', 'grey']; t.line = [a.note ? a.note.replace(/\.$/, '') : '', 'grey']; }
  } else if (a.targetKind === 'move') {
    t.score = a.dv == null ? vs('their roll') : vs(`DV ${a.dv}`);
    t.flag = a.dv == null ? ['Rolled', 'grey'] : a.hit ? ['Success', 'red'] : ['Failed', 'grey'];
    t.line = [a.move && a.move.effect && (a.hit || a.dv == null) ? a.move.effect.replace(/\.$/, '') : '', 'red'];
  } else if (a.area === 'suppress' && (a.targetKind === 'pc' || a.targetKind === 'npc')) {
    // one target's Concentration against the Suppressive Fire
    t.score = vs((a.resist && a.resist.total) ?? '—');
    t.flag = a.hit ? ['Suppressed', 'red'] : ['Holds', 'grey'];
    t.line = [[a.hit ? 'Next move: into cover' : '', a.gmRolled ? 'Rolled by the GM' : ''].filter(Boolean).join(' · '), a.hit ? 'red' : 'grey'];
  } else if (a.area === 'suppress') {
    const list = a.suppress || [], out = list.filter(r => r.suppressed);
    t.score = list.length ? `${out.length} of ${list.length} suppressed` : 'No one in range';
    t.flag = out.length ? ['Suppressed', 'red'] : ['No effect', 'grey'];
    t.line = [out.map(r => r.name).join(', '), 'red'];
  } else if (volleyRow(a)) {
    t.score = vs(`DV ${a.dv ?? 13}`); t.flag = a.hit ? ['On target', 'grey'] : ['Miss', 'grey'];
    t.line = [[a.targetKind === 'place' ? (a.note || '').replace(/\.$/, '') : a.hit || a.area === 'blast' ? 'No one caught' : '', coverHitsText(a)].filter(Boolean).join(' · '), 'grey'];
  } else {
    t.score = a.area === 'blast' && a.defTotal == null ? 'In the blast' : vs(`${defenceWord(a) === 'EVADE' ? 'Evade' : defenceWord(a) === 'DODGE' ? 'Dodge' : defenceWord(a) === 'BLAST' ? 'Blast' : 'DV'} ${a.defTotal}`);
    t.flag = a.tarot ? ['Tarot', a.hit ? 'red' : 'grey'] : a.hit ? [`${a.crit ? 'Crit' : 'Hit'}${a.dmgMult ? ` ×${a.dmgMult}` : ''}`, 'red'] : ['Miss', 'grey'];
    t.line = a.hit ? [shotHitLine(a), 'red'] : [a.choice === 'dodge' ? (a.melee ? 'Evaded' : 'Dodged') : ammoOutcomeText(a, true).replace(/\.$/, ''), 'grey'];
    if (a.gmRolled) t.line = [[t.line[0], 'Rolled by the GM'].filter(Boolean).join(' · '), t.line[1]];
    if (a.tarotFrom) t.score = /^Wheel/.test(a.note || '') ? 'Went wild' : 'Passed through';
    if (a.hit && a.spLost > 0) t.sp = `−${a.spLost} SP`;   // what it took off their armour
    if (a.tarotSend && !(rollHost && rollHost.gm)) t.line = ['Waiting on the GM: a new target', 'grey'];
  }
  return t;
}
// ---- Dice on a ticket ----
// A roll that lands while the page is open plays out: each die tumbles, then lands (a d10's 10 or 1 chains the next one),
// then the total and the result stamp in. It only happens once, and not with Reduce motion (the dice are simply there).
const MOTION_KEY = 'cpred_motion_v1';
function motionReduced() {
  try { if (localStorage.getItem(MOTION_KEY) === 'reduce') return true; } catch (_) { /* fine: no storage */ }
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
const diceSeen = {};    // shot id -> parts that had dice when this page last saw it ('atk', 'def', 'dmg')
const diceAnim = {};    // 'id:part' -> when its dice started rolling
const luckPass = {};    // shot id -> when Luck tipped it over
const DIE_ROLL = 520, DIE_STEP = 560, DIE_SPREAD = 240, DIE_SPREAD_MAX = 1200;
// damage dice land one after another, 240ms apart, but a big pool still lands within about 1.2s of the first
const dieSpread = n => n > 1 ? Math.min(DIE_SPREAD, Math.round(DIE_SPREAD_MAX / (n - 1))) : DIE_SPREAD;
// a roll's dice as faces: a d10 that chains (10 adds, 1 takes off) or damage d6s
function diceFaces(part, d) {
  const list = d && Array.isArray(d.dice) ? d.dice : [];
  const spread = dieSpread(list.length);
  return list.map((n, i) => ({ face: Math.abs(Number(n) || 0), sign: part === 'dmg' || !i ? '' : n < 0 ? '−' : '+', sides: part === 'dmg' ? 6 : 10, first: !i, spread }));
}
// when part's dice are all down, counted from start
function diceLength(part, n) { return part === 'dmg' ? DIE_ROLL + Math.max(0, n - 1) * dieSpread(n) + 80 : Math.max(0, n - 1) * DIE_STEP + DIE_ROLL + 80; }
// a part's dice: the attack, the dodge, the resist (Concentration against Suppressive Fire, a round's resist), the damage
const partDice = (a, p) => p === 'atk' ? a.atkDice : p === 'def' ? a.defDice : p === 'res' ? (a.resist && Array.isArray(a.resist.dice) ? { dice: a.resist.dice } : null) : a.dmgDice;
function diceDown(id) {
  let end = 0;
  ['def', 'atk', 'res', 'dmg'].forEach(p => { const t = diceAnim[`${id}:${p}`], a = shotById[id]; if (t && a) end = Math.max(end, t + diceLength(p, diceFaces(p, partDice(a, p)).length)); });
  return end;
}
// everything that waits for the dice also waits for a Night City Tarot card to play out
const diceEnd = id => { const end = diceDown(id), a = shotById[id]; return end && a && a.tarot && diceAnim[`${id}:dmg`] ? end + TAROT_HOLD : end; };
// the parts of a shot with dice on it now
function diceParts(a) {
  const has = { def: a.defDice && (a.choice === 'dodge' || a.grapple), atk: a.atkDice && a.status !== 'pending' && a.status !== 'roll',
    res: !!partDice(a, 'res'), dmg: a.dmgDice && Array.isArray(a.dmgDice.dice) };
  return diceOrder(a).filter(p => has[p]);
}
// the order a shot's dice come in: a dodge is rolled before the attack; a grapple's attacker goes first
const diceOrder = a => a.grapple ? ['atk', 'def', 'dmg'] : ['def', 'atk', 'res', 'dmg'];
// dice that weren't there last time start rolling now (one after another, in that order)
function noteDice(a, animate) {
  const before = diceSeen[a.id] || [], now = diceParts(a), t0 = Date.now();
  let at = t0;
  diceOrder(a).forEach(p => {
    if (!now.includes(p) || before.includes(p)) return;
    if (animate && !motionReduced()) { diceAnim[`${a.id}:${p}`] = at; at += diceLength(p, diceFaces(p, partDice(a, p)).length); }
  });
  diceSeen[a.id] = now;
  if (at > t0) startDiceTicker();
  if (a.tarot && diceAnim[`${a.id}:dmg`] && at > t0) setTimeout(() => playTarot(a.id), Math.max(0, diceDown(a.id) - Date.now()));
  // the attack's animation on the map: once it's settled (below)
  settleFx(a, animate);
}
const fxPlayed = {};   // shot ids and area groups whose animation has played
const fxQueued = {};   // area groups whose animation is waiting on the last dice
// A token's HP bar keeps what it showed before an attack until that attack's animation has played, then shows the
// change. tokenId -> { key (the attack or its group), hp (its HP before, where the row says), pct (the bar as it was) }
const hpHold = {}, hpShown = {};
const HOLD_MAX = 60000;   // a hold that's never released (an attack deleted before it played) lets go after a minute
function holdHp(a) {
  const key = a.group ? `group:${a.group}` : a.id, tok = a.targetToken;
  if (!tok || volleyRow(a) || fxPlayed[key] || ['cancelled', 'reversed'].includes(a.status)) return;
  if (hpHold[tok] && hpHold[tok].key !== key) return;   // an earlier attack's change still to show first
  const h = hpHold[tok] || (hpHold[tok] = { key, at: Date.now(), pct: tok in hpShown ? hpShown[tok] : null });
  if (h.hp == null && a.hpBefore != null) h.hp = Number(a.hpBefore);
}
function releaseHp(key) {
  let any = false;
  Object.keys(hpHold).forEach(tok => { if (hpHold[tok].key === key || Date.now() - hpHold[tok].at > HOLD_MAX) { delete hpHold[tok]; any = true; } });
  if (any && app.bm && !app.bm.busy()) app.bm.render();
}
// the bar a token shows: held through an attack's animation (above), else its HP now
function shownPct(tokId, pct, hpMax) {
  const h = hpHold[tokId];
  if (h && Date.now() - h.at > HOLD_MAX) delete hpHold[tokId];
  else if (h) return h.hp != null && hpMax > 0 ? Math.max(0, Math.min(1, h.hp / hpMax)) : h.pct != null ? h.pct : pct;
  hpShown[tokId] = pct;
  return pct;
}
// An attack's animation plays when it's settled: everyone it's aimed at has answered (DODGE or TAKE DV, Evasion, a
// resist roll) and its damage is rolled, as the last of those dice land. An area attack (an explosive, shells,
// Suppressive Fire) plays once for its whole group. One already settled when the page first looks plays nothing.
const FX_WAITING = ['pending', 'roll', 'damage', 'resist'];
function settleFx(a, animate) {
  const key = a.group ? `group:${a.group}` : a.id;
  if (fxPlayed[key] || fxQueued[key]) return;
  if (animate) holdHp(a);
  if (['cancelled', 'reversed'].includes(a.status)) releaseHp(key);
  const rows = a.group ? Object.values(shotById).filter(x => x.group === a.group) : [a];
  if (!rows.length || rows.some(x => FX_WAITING.includes(x.status) || x.placing)) return;
  if (!animate) { fxPlayed[key] = true; releaseHp(key); return; }
  fxQueued[key] = true;
  const lead = rows.find(x => !volleyRow(x)) || rows[0];
  const end = Math.max(0, ...rows.map(x => diceEnd(x.id)));
  setTimeout(() => { delete fxQueued[key]; shotFx(lead.id); }, Math.max(0, end - Date.now()));
}
// which animation a shot gets: its kind of attack, then the weapon's range table
function fxKind(a) {
  const tb = String(a.wtable || ''), wn = String(a.weapon || '');
  if (a.grapple) return 'grapple';
  if (a.targetKind === 'move' || a.melee === 'martial') return 'martial';
  if (a.melee === 'brawling') return 'brawl';
  if (a.melee) return 'melee';
  if (a.area === 'suppress') return 'suppress';
  if (/flame/i.test(wn) || /flame/i.test(tb)) return 'flame';
  if (a.area === 'shell') return 'shotgun';
  if (/rocket|missile/i.test(tb)) return 'rocket';
  if (/grenade/i.test(tb) || a.area === 'blast') return 'grenade';
  if (/bow/i.test(tb)) return 'bow';
  if (/sniper|anti-materiel|marksman|scout/i.test(tb)) return 'sniper';
  if (a.auto) return 'auto';
  if (/smg|machine pistol/i.test(tb)) return 'smg';
  if (/shotgun/i.test(tb)) return 'rifle';   // a slug: one heavy line, no spread (shells are the area attack above)
  if (/rifle|carbine|machine gun/i.test(tb)) return 'rifle';
  return 'pistol';
}
// the middle of the squares a group's targets stand on (the map's own positions)
function groupMid(group) {
  const d = app.bm && app.bm.data(); if (!d) return null;
  const pts = group.map(x => (d.tokens || []).find(t => t.id === x.targetToken)).filter(Boolean).map(t => Battlemap.posOf(t, d.playerPos));
  if (!pts.length) return null;
  return { x: Math.round(pts.reduce((n, p) => n + p.x, 0) / pts.length), y: Math.round(pts.reduce((n, p) => n + p.y, 0) / pts.length) };
}
const cellOf = k => { const m = /^(-?\d+),(-?\d+)$/.exec(String(k || '')); return m ? { x: +m[1], y: +m[2] } : null; };
function shotFx(id) {
  const a = shotById[id]; if (!a) return;
  // an area attack plays once for the whole group (each one caught has its own row, all landing together)
  const key = a.group ? `group:${a.group}` : a.id;
  if (!app.bm || !app.bm.playFx || motionReduced()) { fxPlayed[key] = true; releaseHp(key); return; }
  if (fxPlayed[key]) return; fxPlayed[key] = true;
  setTimeout(() => releaseHp(key), Battlemap.FX_LEN);   // the HP bars show the change as it finishes
  const kind = fxKind(a), group = a.group ? Object.values(shotById).filter(x => x.group === a.group && !volleyRow(x)) : [];
  // where it went: an explosive's square, else the one shot at; a cone or a volley at the middle of who it caught
  const swept = Array.isArray(a.suppress) ? a.suppress.map(r => ({ targetToken: r.token })) : [];
  const mid = !cellOf(a.center) && (group.length || swept.length) ? groupMid(group.length ? group : swept) : null;
  const to = cellOf(a.center) || mid || cellOf(a.targetToken) || a.targetToken;
  const lost = a.hpBefore != null && a.hpAfter != null ? a.hpBefore - a.hpAfter : Number(a.through) || 0;
  const text = volleyRow(a) || group.length > 1 ? (a.hit || a.area === 'blast' || group.length > 1 ? 'AREA' : 'MISS') : a.ignited ? 'ON FIRE' : a.status === 'damage' || a.dmgTotal == null ? 'HIT' : lost > 0 ? `−${lost} HP` : 'NO DAMAGE';
  app.bm.playFx({ id: key, kind, from: a.attackerToken, to, hit: !!a.hit || a.area === 'blast' || group.some(x => x.hit), text, mult: a.auto ? a.autoMult || 3 : 0,
    zone: (group.length ? group : swept).map(x => x.targetToken),
    marked: group.length ? (a.area === 'suppress' ? group.filter(x => x.hit).map(x => x.targetToken) : []) : Array.isArray(a.suppress) ? a.suppress.filter(r => r.suppressed).map(r => r.token) : [] });
}
// one die's markup, as it is right now, so a redraw mid-roll changes nothing: not up yet (invisible), in the air (the plain
// colour and any face, tumbling: a 10 doesn't show red early), or down (its own look). The ticker moves it along.
function dieLook(f) {
  return f.sides === 6
    ? (f.face === 6 ? 'bg-netred-crimson text-white border-netred-crimson' : 'bg-white text-netred-ink border-netred-ink dark:border-[#e9e9ec]')
    : f.first && f.face === 10 ? 'bg-netred-crimson text-white border-netred-crimson'
    : f.first && f.face === 1 ? 'bg-gray-200 text-netred-muted border-transparent' : 'bg-netred-border text-white border-transparent';
}
const DIE_AIR = { 6: 'bg-white text-netred-ink border-netred-ink dark:border-[#e9e9ec]', 10: 'bg-netred-border text-white border-transparent' };
function dieHtml(f, part, i, start, small) {
  const size = small ? 'w-6 h-6 text-[12px]' : 'w-[30px] h-[30px] text-[15px]', base = `inline-flex shrink-0 items-center justify-center ${size} box-border border-[1.5px] border-solid font-black`;
  const sign = f.sign ? `<span class="${small ? 'text-[11px]' : 'text-[13px]'} font-black">${f.sign}</span>` : '';
  const now = Date.now(), from = part === 'dmg' ? start : start + i * DIE_STEP, until = part === 'dmg' ? start + DIE_ROLL + i * (f.spread || DIE_SPREAD) : from + DIE_ROLL;
  const glow = f.glow && now < f.glow ? ` data-glow-until="${f.glow}"` : '';
  if (glow) startDiceTicker();
  if (!start || now >= until) return `${sign}<span class="${base} ${dieLook(f)}${glow ? ' motion-safe:animate-tarot-six' : ''}"${glow}>${f.face}</span>`;
  const up = now >= from, face = 1 + Math.floor(Math.random() * f.sides);
  startDiceTicker();   // drawn in the air: the ticker lands it (it stops when there's nothing on screen to move)
  return `${sign}<span class="${base} ${DIE_AIR[f.sides]}${up ? ' motion-safe:animate-die-tumble' : ' invisible'}" data-roll-from="${from}" data-roll-until="${until}" data-face="${f.face}" data-sides="${f.sides}" data-look="${dieLook(f)}" data-air="${DIE_AIR[f.sides]}"${glow}>${face}</span>`;
}
// something that waits for the dice: hidden until they're down (pre: what it says until then, final: what it says after)
function revealAt(end, pre, finalHtml) {
  if (!(end > Date.now())) return '';
  startDiceTicker();
  return pre != null ? ` data-reveal-at="${end}" data-final="${escapeHtml(finalHtml)}"` : ` data-reveal-at="${end}" data-hide=""`;
}
const revealAttrs = (id, pre, finalHtml) => revealAt(diceEnd(id), pre, finalHtml);
// the text of something that waits: pre until the dice are down
const revealText = (end, pre, finalHtml) => end > Date.now() ? escapeHtml(pre) : finalHtml;
// a ticket's row of dice: the label (what's added), the dice, any Luck, the total
function diceRowHtml(a, part) {
  const d = partDice(a, part), faces = diceFaces(part, d);
  if (!faces.length) return '';
  const start = diceAnim[`${a.id}:${part}`] || 0;
  if (part === 'dmg' && a.tarot && start) { const g = diceDown(a.id) + TAROT_GLOW; faces.forEach(f => { if (f.face === 6) f.glow = g; }); }
  const chip = part === 'dmg' ? tarotChip(a) : '';
  const luck = part === 'atk' ? a.atkLuck : part === 'def' ? a.defLuck : 0;
  const total = part === 'atk' ? a.atkTotal : part === 'def' ? a.defTotal : part === 'res' ? a.resist.total : a.dmgTotal;
  const label = part === 'res' ? `${a.resist.skill} ${a.resist.base}` : part === 'dmg' ? (a.targetKind === 'cover' ? 'Damage to cover' : 'Damage')
    : part === 'def' ? `${a.grapple ? 'Theirs' : a.melee ? 'Evade' : 'Dodge'} ${(a.defTotal ?? 0) - (Number(d.total) || 0) - (a.defLuck || 0)}`
    : `${a.grapple ? 'Brawling' : a.targetKind === 'move' ? 'Martial arts' : 'Attack'} ${a.atk}`;
  const pass = luckPass[a.id] && Date.now() - luckPass[a.id] < 900 && luck ? ' motion-safe:animate-luck-pass' : '';
  return `<div class="flex flex-wrap items-center gap-1.5 px-2 py-1.5 border-0 border-t border-solid ${part === 'dmg' ? 'border-gray-300' : 'border-netred-border'}${pass}">
      <span class="text-[10px] font-black uppercase tracking-[.08em] text-netred-muted">${escapeHtml(label)}</span>
      ${faces.map((f, i) => dieHtml(f, part, i, start)).join('')}
      ${luck ? `<span class="text-[10px] font-black uppercase tracking-[.06em] bg-netred-crimson text-white px-1.5 py-[3px]${pass ? ' motion-safe:animate-die-rise' : ''}">+${luck} Luck</span>` : ''}
      ${part === 'dmg' && a.crit ? `<span class="shrink-0 text-[11px] font-black bg-netred-crimson text-white px-1.5 py-[3px]"${revealAttrs(a.id)}>+5</span>` : ''}
      ${chip ? `<span class="shrink-0 text-[11px] font-black bg-netred-crimson text-white px-1.5 py-[3px]"${revealAttrs(a.id)}>${chip}</span>` : ''}
      <span class="ml-auto shrink-0 whitespace-nowrap text-[13px] font-black text-netred-ink"${revealAttrs(a.id, '= …', `= ${total ?? '—'}`)}>${revealText(diceEnd(a.id), '= …', `= ${total ?? '—'}`)}</span>
    </div>${part === 'dmg' && a.tarot ? tarotStripHtml(a) : ''}`;
}
// ---- Night City Tarot ----
// Wheel of Fortune / The Star off a ranged attack: the GM sends the shot on (a new target at random or picked on the map;
// The Star can hit the same one again when there's no one else)
function tarotSendHtml(a) {
  const id = escapeHtml(a.id), on = !!(app.aim && app.aim.tarot === a.id), off = app.rollBusy || app.cached ? ' disabled' : '';
  const b = (cls, how, label, pressed) => `<button type="button" class="${cls} w-full disabled:opacity-[.45] disabled:cursor-not-allowed" data-act="tarot-${how}" onclick="event.stopPropagation(); tarotSend('${id}', '${how}')" onkeydown="event.stopPropagation()"${pressed != null ? ` aria-pressed="${pressed}"` : ''}${off}>${label}</button>`;
  return `<div class="px-2 pt-2 pb-2 grid grid-cols-2 gap-1.5"${revealAttrs(a.id)}>${a.tarotSend === 'wheel'
    ? b('btn-red', 'random', 'RANDOM TARGET') + b('btn-dark', 'pick', on ? 'CANCEL' : 'PICK TARGET', on)
    : b('btn-red', 'pick', on ? 'CANCEL' : 'SECOND TARGET', on) + b('btn-dark', 'same', 'SAME ONE AGAIN')}</div>`;
}
async function tarotSend(id, how, token) {
  const a = shotById[id]; if (!a || !app.bm || app.cached || app.rollBusy) return;
  if (how === 'pick' && !token) {   // click someone on the map (the original target isn't a new one)
    if (app.aim) { const was = app.aim.tarot; stopMapAim(); if (was === id) { shotsChanged(); return; } }
    app.aim = { tarot: id, tokenId: a.attackerToken, index: null, prevTool: app.bm.tool(), area: null, skip: a.targetToken };
    app.bm.setTool('target'); mapWeaponHost.redraw(); shotsChanged();
    return;
  }
  const data = await rollCardCall('campaign_tarot_send', { p_attack_id: id, p_how: how, p_token: token || null }); if (!data) { shotsChanged(); return; }
  [data.from, data.attack].forEach(x => { if (x && x.id) { shotById[x.id] = x; shotSeen[x.id] = x.status; } });
  if (rollHost && rollHost.placed) await rollHost.placed({ attack: data.from, attacks: [data.attack] });
  shotsChanged();
}
// Three or more 6s on a single target's damage draw a Major Arcana card instead of a typical Critical Injury (the server
// draws it and does what can be done on the map). The 6s glow, the card rises face down over the ROLLS list, flips with a
// glitch, holds to be read, then drops into the ticket as a strip. With Reduce motion it's simply there.
const TAROT_GLOW = 4300, TAROT_HOLD = 4700;
// what the card adds to the damage row
const TAROT_HURT = { priestess: 1, hermit: 2, hanged: 2, moon: 2, judgement: 2, devil: 2 };
function tarotChip(a) {
  const id = a.tarot && a.tarot.id;
  if (!id || !a.hit) return '';
  if (id === 'strength') return '+25';
  if (id === 'hierophant') return '×2';
  const n = TAROT_HURT[id] || (id === 'star' && a.melee ? 2 : 0);
  return n ? `+${5 * n}` : '';
}
// the strip under the damage: numeral, TAROT · name, what it does
function tarotStripHtml(a) {
  const c = a.tarot;
  return `<div class="flex items-start gap-2 px-2 py-1.5 bg-[#111] text-white"${revealAttrs(a.id)}>
      <span class="inline-flex shrink-0 items-center justify-center min-w-[22px] h-[30px] px-0.5 box-border border-[1.5px] border-solid border-netred-crimson text-[10px] font-black text-[#ff4d52]">${escapeHtml(c.num)}</span>
      <span class="flex min-w-0 flex-col"><span class="text-[11px] font-black uppercase tracking-[.08em]">Tarot · ${escapeHtml(c.name)}</span><span class="text-[10px] text-[#d4d4d8]">${escapeHtml(c.text)}</span></span>
    </div>`;
}
// each card's symbol (110 × 110, drawn in red lines): our own, not the printed deck's art
const TAROT_GLYPH = {
  fool: '<circle cx="55" cy="32" r="12"/><path d="M20 92 L55 52 L90 92"/><path d="M14 92 H96"/>',
  magician: '<path d="M55 30 V57 M43 38 H67 M37 48 H73"/><path d="M30 77 C30 57 50 57 55 77 C60 97 80 97 80 77 C80 57 60 57 55 77 C50 97 30 97 30 77 Z"/>',
  priestess: '<path d="M30 20 V90 M80 20 V90"/><circle cx="55" cy="55" r="14"/>',
  empress: '<path d="M20 70 L30 35 L45 60 L55 25 L65 60 L80 35 L90 70 Z"/><path d="M20 82 H90"/>',
  emperor: '<rect x="25" y="25" width="60" height="60"/><path d="M25 25 L85 85 M85 25 L25 85"/>',
  hierophant: '<path d="M55 15 V95 M35 35 H75 M40 55 H70 M45 75 H65"/>',
  lovers: '<circle cx="40" cy="55" r="24"/><circle cx="70" cy="55" r="24"/><path d="M55 20 V90"/>',
  chariot: '<path d="M85 35 L85 73 L25 73 Z" /><circle cx="35" cy="82" r="7"/><circle cx="75" cy="82" r="7"/>',
  strength: '<path d="M20 80 L55 20 L90 80 Z"/><path d="M38 80 L55 50 L72 80"/><circle cx="55" cy="92" r="6" fill="#b20000"/>',
  hermit: '<path d="M55 15 L80 95 H30 Z"/><circle cx="55" cy="55" r="8" fill="#b20000"/>',
  wheel: '<circle cx="55" cy="55" r="36"/><circle cx="55" cy="55" r="10"/><path d="M55 19 V91 M19 55 H91 M30 30 L80 80 M80 30 L30 80"/>',
  justice: '<path d="M55 15 V95 M20 35 H90"/><path d="M20 35 L10 65 H30 Z M90 35 L80 65 H100 Z"/>',
  hanged: '<path d="M20 18 H90 M55 18 V45"/><circle cx="55" cy="80" r="12"/><path d="M55 45 V68"/>',
  death: '<path d="M25 85 L55 20 L85 85"/><path d="M35 65 H75"/><path d="M15 95 H95"/>',
  temperance: '<path d="M25 30 H50 L45 60 H30 Z M60 50 H85 L80 80 H65 Z"/><path d="M47 45 C55 45 60 50 62 55"/>',
  devil: '<path d="M30 20 L40 45 M80 20 L70 45"/><path d="M30 45 H80 L55 95 Z"/>',
  tower: '<rect x="35" y="25" width="40" height="70"/><path d="M35 25 L45 12 L55 25 L65 12 L75 25"/><path d="M80 15 L60 50 L72 50 L52 85"/>',
  star: '<path d="M55 12 L65 45 L98 55 L65 65 L55 98 L45 65 L12 55 L45 45 Z"/>',
  moon: '<path d="M70 18 A38 38 0 1 0 70 92 A28 28 0 1 1 70 18 Z"/>',
  sun: '<circle cx="55" cy="55" r="20"/><path d="M55 12 V25 M55 85 V98 M12 55 H25 M85 55 H98 M25 25 L34 34 M76 76 L85 85 M85 25 L76 34 M34 76 L25 85"/>',
  judgement: '<path d="M20 70 L80 40 V90 L20 70 Z"/><path d="M80 40 L95 30 M80 65 H98 M80 90 L95 100"/>',
  world: '<ellipse cx="55" cy="55" rx="28" ry="40"/><path d="M27 55 H83 M55 15 V95"/>'
};
// the card itself, face down then face up. It turns edge-on, swaps sides, and turns back: no 3D backface needed, so it
// flips the same in every browser.
function tarotCardHtml(c) {
  const cut = '[clip-path:polygon(0_0,calc(100%-16px)_0,100%_16px,100%_100%,16px_100%,0_calc(100%-16px))]';
  return `<div class="w-[190px] h-[300px] [perspective:900px]" data-tarot-card>
      <div class="relative w-full h-full" data-tarot-flip>
        <div class="absolute inset-0 bg-[#111] border-2 border-solid border-netred-crimson box-border flex items-center justify-center ${cut}" data-tarot-back>
          <svg width="150" height="250" viewBox="0 0 150 250" aria-hidden="true"><rect x="8" y="8" width="134" height="234" fill="none" stroke="#b20000" stroke-width="1.5"/><rect x="18" y="18" width="114" height="214" fill="none" stroke="#6e0000" stroke-width="1"/><path d="M75 40 L115 125 L75 210 L35 125 Z" fill="none" stroke="#b20000" stroke-width="2"/><path d="M75 70 L100 125 L75 180 L50 125 Z" fill="none" stroke="#ff4d52" stroke-width="1"/><circle cx="75" cy="125" r="10" fill="#b20000"/><path d="M18 60 H45 M105 60 H132 M18 190 H45 M105 190 H132" stroke="#6e0000" stroke-width="1"/></svg>
        </div>
        <div class="hidden absolute inset-0 bg-[#fff] text-[#111] border-2 border-solid border-[#111] box-border overflow-hidden ${cut}" data-tarot-front>
          <div class="absolute inset-0 flex flex-col" data-tarot-face>
            <div class="flex items-center justify-between bg-[#111] text-white px-2.5 py-2"><span class="text-[18px] font-black text-[#ff4d52]">${escapeHtml(c.num)}</span><span class="text-[10px] font-black tracking-[.12em] text-[#d4d4d8]">TAROT</span></div>
            <div class="flex flex-1 min-h-0 items-center justify-center bg-[#fff4f4]"><svg width="96" height="96" viewBox="0 0 110 110" aria-hidden="true"><g fill="none" stroke="#b20000" stroke-width="3">${TAROT_GLYPH[c.id] || ''}</g></svg></div>
            <div class="px-2.5 pt-2 pb-3 border-0 border-t-2 border-solid border-[#111]"><div class="text-[15px] font-black tracking-[.06em]">${escapeHtml(c.name)}</div><div class="text-[10px] leading-snug text-[#444] mt-0.5">${escapeHtml(c.text)}</div></div>
          </div>
          <div class="absolute inset-x-0 h-[18%] -top-[20%] bg-[linear-gradient(180deg,rgba(178,0,0,0),rgba(178,0,0,.35),rgba(178,0,0,0))]" data-tarot-scan></div>
        </div>
      </div>
    </div>`;
}
// play a shot's card over the ROLLS list, then let the ticket show it
const tarotPlayed = {};
function playTarot(id) {
  const a = shotById[id], list = document.querySelector('[data-scroll="rolls"]');
  if (!a || !a.tarot || tarotPlayed[id] || motionReduced()) return;
  tarotPlayed[id] = true;
  const box = list && list.getBoundingClientRect();
  if (!box || !box.width || !box.height) return;   // the ROLLS list isn't on screen: the ticket just shows it
  const veil = document.createElement('div');
  veil.className = 'fixed z-[60] pointer-events-none flex items-center justify-center bg-[rgba(17,17,17,.55)] motion-safe:animate-tarot-fade';
  veil.setAttribute('aria-hidden', 'true');
  Object.assign(veil.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  veil.innerHTML = tarotCardHtml(a.tarot);
  const at = (ms, fn) => setTimeout(fn, ms), q = sel => veil.querySelector(sel);
  at(900, () => { document.body.appendChild(veil); q('[data-tarot-card]').classList.add('motion-safe:animate-tarot-rise'); });   // up, face down
  at(1600, () => q('[data-tarot-flip]').classList.add('motion-safe:animate-tarot-flip-out'));   // edge-on…
  at(1950, () => {                                                                                // …face up, with a glitch
    q('[data-tarot-back]').classList.add('hidden'); q('[data-tarot-front]').classList.remove('hidden');
    const f = q('[data-tarot-flip]'); f.classList.remove('motion-safe:animate-tarot-flip-out'); f.classList.add('motion-safe:animate-tarot-flip-in');
    q('[data-tarot-face]').classList.add('motion-safe:animate-tarot-glitch');
  });
  at(2700, () => { q('[data-tarot-scan]').classList.add('motion-safe:animate-tarot-scan'); });   // held to be read
  at(4300, () => { const c = q('[data-tarot-card]'); c.classList.remove('motion-safe:animate-tarot-rise'); c.classList.add('motion-safe:animate-tarot-settle'); });
  at(TAROT_HOLD, () => veil.remove());
}
// spin the dice in the air, land them, and show what waited for them
let diceTicker = null;
function startDiceTicker() {
  if (diceTicker) return;
  diceTicker = setInterval(() => {
    const now = Date.now();
    let busy = false;
    document.querySelectorAll('[data-roll-until]').forEach(el => {
      const from = Number(el.dataset.rollFrom), until = Number(el.dataset.rollUntil);
      if (now < from) { busy = true; return; }
      if (now < until) {
        el.classList.remove('invisible'); el.classList.add('motion-safe:animate-die-tumble');
        el.textContent = String(1 + Math.floor(Math.random() * (Number(el.dataset.sides) || 10)));
        busy = true; return;
      }
      // down: its face and its own look, with a little bounce
      el.textContent = el.dataset.face;
      el.classList.remove('invisible', 'motion-safe:animate-die-tumble', ...String(el.dataset.air).split(' '));
      el.classList.add(...String(el.dataset.look).split(' '), el.dataset.glowUntil ? 'motion-safe:animate-tarot-six' : 'motion-safe:animate-die-land');
      ['rollFrom', 'rollUntil', 'face', 'sides', 'look', 'air'].forEach(k => delete el.dataset[k]);
    });
    document.querySelectorAll('[data-glow-until]:not([data-roll-until])').forEach(el => {   // a card's 6s stop glowing as it settles
      if (now < Number(el.dataset.glowUntil)) { busy = true; return; }
      el.classList.remove('motion-safe:animate-tarot-six'); delete el.dataset.glowUntil;
    });
    document.querySelectorAll('[data-reveal-at]').forEach(el => {
      if (now < Number(el.dataset.revealAt)) { busy = true; return; }
      if (el.dataset.final != null) el.innerHTML = el.dataset.final;   // our own markup, escaped when it was drawn
      el.classList.add('motion-safe:animate-die-stamp');
      ['revealAt', 'final', 'hide'].forEach(k => delete el.dataset[k]);
    });
    if (!busy) { clearInterval(diceTicker); diceTicker = null; }
  }, 55);
}
// a roll that isn't a shot (an initiative roll, a Death Save): when its dice are down, and what waits for that
const looseEnd = (start, n) => start ? start + diceLength('atk', n) : 0;

// ---- ROLL ATTACK / ROLL DAMAGE (the shooter's player), ROLL FOR THEM (the GM) ----
// ROLL CONCENTRATION (or the round's resist) on a ticket: the target's, or the GM's for them
async function resistShot(id) {
  const a = shotById[id]; if (!a || app.rollShotBusy || app.cached) return;
  app.rollShotBusy = true; syncShotTicket(id);
  let data = null, error = null;
  try { ({ data, error } = await app.client.rpc('campaign_attack_resist', { p_attack_id: id })); }
  catch (e) { error = { message: String(e?.message || e) }; }
  app.rollShotBusy = false;
  if (error) { syncShotTicket(id); showToast(errText(error), true); return; }
  Object.assign(a, data && data.attack ? data.attack : {});
  noteDice(a, true);
  syncShotTicket(id);
  if (data && data.conditions && rollHost && rollHost.conditionsChanged) await rollHost.conditionsChanged(a.targetToken, data.conditions);
  if (a.grapple) mapTakeGrip(data);   // a Grab or Escape played out: who holds whom
  if (rollHost && rollHost.attackChanged) await rollHost.attackChanged(a);
  shotsChanged();
}
async function evadeForThem(id, choice) {
  const a = shotById[id]; if (!a || app.rollShotBusy || app.cached) return;
  app.rollShotBusy = true; syncShotTicket(id);
  let data = null, error = null;
  try { ({ data, error } = await app.client.rpc('campaign_attack_defend', { p_attack_id: id, p_choice: choice === 'dv' ? 'dv' : 'dodge', p_shield: false, p_human: false })); }
  catch (e) { error = { message: String(e?.message || e) }; }
  app.rollShotBusy = false;
  if (error) { syncShotTicket(id); showToast(errText(error), true); return; }
  Object.assign(a, data || {});
  noteDice(a, true);
  syncShotTicket(id);
  if (rollHost && rollHost.attackChanged) await rollHost.attackChanged(a);
  shotsChanged();
}
async function rollShot(id) {
  const a = shotById[id]; if (!a || app.rollShotBusy || app.cached) return;
  app.rollShotBusy = true; syncShotTicket(id);
  let data = null, error = null;
  try { ({ data, error } = await app.client.rpc('campaign_attack_roll', { p_attack_id: id })); }
  catch (e) { error = { message: String(e?.message || e) }; }
  app.rollShotBusy = false;
  if (error) { syncShotTicket(id); showToast(errText(error), true); return; }
  Object.assign(a, data);
  noteDice(a, true);
  syncShotTicket(id);
  shotsChanged();   // the shooter hears how it went once the dice are down (noteShots)
}
// redraw one ticket where it stands
function syncShotTicket(id) {
  const el = document.querySelector(`[data-ticket="${CSS.escape(id)}"]`), a = shotById[id];
  if (!el || !a) return;
  const focus = document.activeElement && el.contains(document.activeElement) ? document.activeElement.getAttribute('data-act') : '';
  el.outerHTML = shotItemHtml(a);
  if (focus) document.querySelector(`[data-ticket="${CSS.escape(id)}"] [data-act="${focus}"]`)?.focus();
  startDiceTicker();
}
// ---- Luck, offered on the ticket when the roll fell short (and the viewer has enough to make it) ----
const luckPick = {};   // 'id:side' -> points picked
function luckShort(a) {
  if (rollHost && rollHost.gm) return null;   // the GM's NPCs keep Luck on the roll card
  if (volleyRow(a) || a.grapple || a.targetKind === 'cover' || a.atkTotal == null || a.defTotal == null) return null;
  if (a.status === 'resolved' && !a.hit && a.iShoot && a.luckAtk > 0) { const n = a.defTotal - a.atkTotal + 1; if (n > 0 && n <= a.luckAtk) return { side: 'atk', n, have: a.luckAtk }; }
  if ((a.status === 'damage' || (a.status === 'resolved' && a.hit)) && a.choice === 'dodge' && a.iDefend && a.luckDef > 0) {
    const n = a.atkTotal - a.defTotal; if (n > 0 && n <= a.luckDef) return { side: 'def', n, have: a.luckDef };
  }
  return null;
}
function luckOfferHtml(a, s) {
  const k = `${a.id}:${s.side}`, n = Math.min(s.have, Math.max(s.n, luckPick[k] || s.n)), off = app.luckBusy || app.cached ? ' disabled' : '';
  const tick = 'w-8 border-0 bg-netred-ember text-white text-[15px] font-black cursor-pointer hover:bg-netred-crimson disabled:opacity-[.45] disabled:cursor-not-allowed disabled:hover:bg-netred-ember';
  return `<div class="flex items-center gap-1.5 px-2 py-1.5 bg-netred-tint border-0 border-t border-solid border-gray-300"${revealAttrs(a.id)}>
      <span class="flex-1 text-[11px] font-black uppercase tracking-[.06em] text-netred-crimson">Short by ${s.n}</span>
      <button type="button" class="${tick}" data-act="luck-down" aria-label="Less Luck" onclick="pickTicketLuck('${escapeHtml(a.id)}', '${s.side}', -1)"${n <= s.n || off ? ' disabled' : ''}>−</button>
      <span class="w-7 text-center text-[15px] font-black text-netred-ink" aria-live="polite">${n}</span>
      <button type="button" class="${tick}" data-act="luck-up" aria-label="More Luck" onclick="pickTicketLuck('${escapeHtml(a.id)}', '${s.side}', 1)"${n >= s.have || off ? ' disabled' : ''}>+</button>
      <button type="button" class="btn-red" data-act="luck-spend" onclick="spendTicketLuck('${escapeHtml(a.id)}', '${s.side}')"${off}>SPEND LUCK</button>
    </div>`;
}
function pickTicketLuck(id, side, by) {
  const a = shotById[id], s = a && luckShort(a); if (!s) return;
  const k = `${id}:${side}`; luckPick[k] = Math.min(s.have, Math.max(s.n, (luckPick[k] || s.n) + by)); syncShotTicket(id);
}
async function spendTicketLuck(id, side) {
  const a = shotById[id], s = a && luckShort(a); if (!s || app.luckBusy) return;
  const n = Math.min(s.have, Math.max(s.n, luckPick[`${id}:${side}`] || s.n));
  app.luckBusy = true; syncShotTicket(id);
  let data = null, error = null;
  try { ({ data, error } = await app.client.rpc('campaign_attack_luck', { p_attack_id: id, p_side: side, p_points: n })); }
  catch (e) { error = { message: String(e?.message || e) }; }
  app.luckBusy = false;
  if (error) { syncShotTicket(id); showToast(errText(error), true); return; }
  const b = data && data.attack ? data.attack : a, wasHit = !!a.hit;
  Object.assign(a, b);
  // it went the viewer's way: the dice row flashes and the new total stamps in
  if ((side === 'atk' && !wasHit && a.hit) || (side === 'def' && wasHit && !a.hit)) luckPass[id] = Date.now();
  delete luckPick[`${id}:${side}`];
  noteDice(a, true);
  syncShotTicket(id);
  if (rollHost && rollHost.attackChanged) await rollHost.attackChanged(a);
  shotsChanged();
}
// the ticket's ROLL buttons: the shooter's own, or the GM's for them
function rollButtonsHtml(a) {
  const off = app.rollShotBusy || app.cached ? ' disabled' : '';
  if (a.tarotSend && rollHost && rollHost.gm) return tarotSendHtml(a);
  if (a.myRoll) return `<div class="px-2 pb-2"${revealAttrs(a.id)}><button type="button" class="btn-red w-full" data-act="roll" onclick="rollShot('${escapeHtml(a.id)}')"${off}>${a.status === 'damage' ? `ROLL DAMAGE${a.dmg ? ` · ${escapeHtml(String(a.dmg).toUpperCase())}` : ''}` : 'ROLL ATTACK'}</button></div>`;
  // a defence waiting on a player: the GM can answer it for them (Evasion against melee, DODGE or TAKE DV against a shot)
  if (a.defendForThem) {
    const b = 'w-full min-h-[44px] disabled:opacity-[.45] disabled:cursor-not-allowed', id = escapeHtml(a.id);
    if (a.melee || !a.canDodge) return `<div class="px-2 pb-2"${revealAttrs(a.id)}><button type="button" class="btn-dark ${b}" data-act="evade" onclick="evadeForThem('${id}', '${a.melee ? 'dodge' : 'dv'}')"${off}>ROLL FOR THEM</button></div>`;
    return `<div class="grid grid-cols-2 gap-1.5 px-2 pb-2"${revealAttrs(a.id)}>
      <button type="button" class="btn-red ${b}" data-act="dodge" onclick="evadeForThem('${id}', 'dodge')"${off}>DODGE</button>
      <button type="button" class="btn-dark ${b}" data-act="dv" onclick="evadeForThem('${id}', 'dv')"${off}>${a.area === 'blast' ? 'TAKE IT' : `TAKE DV${a.dv != null ? ` ${a.dv}` : ''}`}</button>
    </div>`;
  }
  if (a.forThem) return `<div class="px-2 pb-2"${revealAttrs(a.id)}><button type="button" class="btn-dark w-full" data-act="roll" onclick="rollShot('${escapeHtml(a.id)}')"${off}>ROLL FOR THEM</button></div>`;
  // a resist to roll: the target's own button (like DODGE), or the GM's for them
  if (a.status === 'resist' && (a.myResist || a.resistForThem)) {
    const mine = a.myResist, skill = String((a.resist && a.resist.skill) || 'Resist').toUpperCase();
    return `<div class="px-2 pb-2"${revealAttrs(a.id)}><button type="button" class="${mine ? 'btn-red' : 'btn-dark'} w-full min-h-[44px] disabled:opacity-[.45] disabled:cursor-not-allowed" data-act="resist" onclick="resistShot('${escapeHtml(a.id)}')"${off}>${mine ? `ROLL ${escapeHtml(skill)}` : 'ROLL FOR THEM'}</button></div>`;
  }
  return '';
}

// one shot in the ROLLS list: a pending one this viewer answers carries the choice; one with dice shows them; a rolled one
// opens its roll card (the full arithmetic)
function shotItemHtml(a) {
  shotById[a.id] = a;   // the roll card reads it from here
  noteDice(a, shotsPrimed);   // new dice roll out now, however this ticket came to be drawn (not on the page's first look)
  const t = shotTicket(a), single = !volleyRow(a) && !a.grapple && a.targetKind !== 'cover';
  const dice = diceParts(a).map(p => diceRowHtml(a, p)).join('');
  const revealEnd = diceEnd(a.id);
  const s = single ? luckShort(a) : null;
  const extra = (s ? luckOfferHtml(a, s) : '') + rollButtonsHtml(a);
  if (defending && a.id === defending.id) return ticketHtml(t, { pending: true, dice, body: defendHtml(a), li: ' id="defendCard"', id: a.id, revealEnd });
  const click = a.status !== 'pending' && a.status !== 'roll' && !(a.status === 'damage' && (a.myRoll || a.forThem)) && !(a.status === 'resist' && (a.myResist || a.resistForThem)) && !s;
  return ticketHtml(t, { pending: (a.status === 'pending' && a.mine) || a.myRoll || a.myResist, click, dice, body: extra, revealEnd, id: a.id, li: click
    ? ` role="button" tabindex="0" aria-label="Roll details" onclick="openRollCard('${escapeHtml(a.id)}')" onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openRollCard('${escapeHtml(a.id)}'); }"` : '' });
}
// a shot, a line at a time: who at whom, the weapon, the result, the attack roll, the defence roll, the damage, what it did
function shotLinesHtml(a) {
  const head = `<div class="text-[12px] text-netred-ink"><b>${escapeHtml(a.attacker)}</b> → <b>${escapeHtml(a.target)}</b></div>
    <div class="text-[11px] text-netred-muted">${escapeHtml(a.weapon)}${a.dmg ? ` · ${escapeHtml(a.dmg)}` : ''}${a.auto ? ` · AUTOFIRE ×${a.autoMult || 3}` : ''}${a.melee ? ` · ${MELEE_LABELS[a.melee] || 'MELEE'}` : ''}${a.area ? ` · ${a.area === 'shell' ? 'SHELLS' : a.area === 'suppress' ? 'SUPPRESSIVE FIRE' : 'BLAST'}` : ''}${a.ammo && a.ammo !== 'Basic' ? ` · ${escapeHtml(a.ammo.toUpperCase())}` : ''}${a.grapple ? ` · <b class="text-netred-crimson">${({ grab: 'GRAB', take: 'TAKE ITEM', escape: 'ESCAPE', choke: 'CHOKE', throw: 'THROW', release: 'RELEASE', shield: 'HUMAN SHIELD' })[a.grapple.kind] || 'GRAPPLE'}</b>` : ''}${a.move && a.targetKind !== 'move' ? ` · <b class="text-netred-crimson">${escapeHtml(String(a.move.name).toUpperCase())}</b>` : ''}${a.loc === 'head' ? ' · <b class="text-netred-crimson">HEAD</b>' : a.aim === 'leg' ? ' · <b class="text-netred-crimson">LEG</b>' : a.aim === 'item' ? ' · <b class="text-netred-crimson">HELD ITEM</b>' : ''}</div>`;
  const res = a.status === 'reversed'
    ? `<div class="text-[12px] font-black uppercase text-netred-muted">REVERSED</div>
       <div class="text-[11px] text-netred-muted">WAS ${a.hit ? 'A HIT' : 'A MISS'}: ${a.atkTotal ?? '—'} vs ${defenceWord(a)} ${a.defTotal ?? '—'}</div>`
    : a.targetKind === 'cover' && a.status === 'resolved'
    ? `<div class="text-[12px] font-black uppercase text-netred-crimson">HIT <span class="font-bold">COVER · NO ROLL</span></div>${shotDamageHtml(a)}`
    : a.status === 'cancelled'
    ? `<div class="text-[11px] font-black uppercase tracking-wider text-netred-muted">Fell through</div><div class="text-[11px] text-netred-muted">${escapeHtml(a.note || '')}</div>`
    : a.status === 'pending' && a.targetKind === 'place'
    ? `<div class="text-[12px] font-black uppercase text-netred-muted">MISS <span class="font-bold">${a.atkTotal} vs DV ${a.dv} · THE GM PLACES IT</span></div>`
    : a.status !== 'resolved'
    ? `<div class="text-[11px] font-black uppercase tracking-wider text-netred-muted">${a.mine ? 'Your call' : 'Waiting'}</div>`
    : a.grapple
    ? (['grab', 'take', 'escape'].includes(a.grapple.kind)
      ? `<div class="text-[12px] font-black uppercase ${a.hit ? 'text-netred-crimson' : 'text-netred-muted'}">${a.hit ? 'WON' : 'LOST'} <span class="font-bold">${a.atkTotal} vs ${a.defTotal}</span></div>
       <div class="text-[11px] text-netred-muted">BRAWLING ${a.atk} + ${shotDice(a.atkDice)} · THEIRS ${a.defTotal - (Number(a.defDice && a.defDice.total) || 0)} + ${shotDice(a.defDice)}</div>`
      : ['choke', 'throw'].includes(a.grapple.kind)
      ? `<div class="text-[12px] font-black uppercase text-netred-crimson">${a.dmgTotal} TO HP <span class="font-bold">· BODY, NO ARMOR</span></div>${a.hpBefore != null ? `
       <div class="text-[11px] text-netred-ink">HP ${a.hpBefore} → ${a.hpAfter}</div>` : ''}`
      : '') + (a.note ? `<div class="text-[11px] font-bold text-netred-ink">${escapeHtml(a.note)}</div>` : '')
    : a.targetKind === 'move'
    ? `<div class="text-[12px] font-black uppercase ${a.hit ? 'text-netred-crimson' : 'text-netred-muted'}">${a.dv == null ? `${a.atkTotal} <span class="font-bold">VS THEIR ROLL</span>` : `${a.hit ? 'SUCCESS' : 'FAILED'} <span class="font-bold">${a.atkTotal} vs DV ${a.dv}</span>`}</div>
       <div class="text-[11px] text-netred-muted">${escapeHtml(a.weapon)} ${a.atk} + ${shotDice(a.atkDice)}</div>${a.move && a.move.effect ? `
       <div class="text-[11px] text-netred-muted">${escapeHtml(a.move.effect)}</div>` : ''}`
    : a.area === 'suppress'
    ? `<div class="text-[12px] font-black uppercase ${a.hit ? 'text-netred-crimson' : 'text-netred-muted'}">${(a.suppress || []).length ? `${(a.suppress || []).filter(r => r.suppressed).length} OF ${(a.suppress || []).length} SUPPRESSED` : 'NO ONE IN RANGE'}</div>
       <div class="text-[11px] text-netred-muted">ATK ${a.atk} + ${shotDice(a.atkDice)} = ${a.atkTotal}</div>${(a.suppress || []).map(r => `
       <div class="text-[11px] ${r.suppressed ? 'text-netred-crimson font-black' : 'text-netred-muted'}">${escapeHtml(r.name)}: ${r.base} + ${shotDice(r.dice)} = ${r.total}${r.smoke ? ' · SMOKE' : ''} · ${r.suppressed ? 'SUPPRESSED' : 'HOLDS'}</div>`).join('')}`
    : volleyRow(a)
    ? `<div class="text-[12px] font-black uppercase ${a.hit ? 'text-netred-crimson' : 'text-netred-muted'}">${a.hit ? 'ON TARGET' : 'MISS'} <span class="font-bold">${a.atkTotal} vs DV ${a.dv ?? 13} · ${a.targetKind === 'place' ? 'PLACED BY THE GM' : 'NO ONE CAUGHT'}</span></div>
       <div class="text-[11px] text-netred-muted">ATK ${a.atk} + ${shotDice(a.atkDice)}${a.smoke ? ' · SMOKE −4' : ''}</div>${a.dmgTotal != null && (a.hit || a.area === 'blast') ? `
       <div class="text-[11px] text-netred-muted">DMG ${(a.dmgDice && a.dmgDice.dice || []).join(' + ')} = ${a.dmgTotal}</div>` : ''}${a.targetKind === 'place' && a.note ? `<div class="text-[11px] text-netred-muted">${escapeHtml(a.note)}</div>` : ''}${coverHitsText(a) ? `<div class="text-[11px] font-bold text-netred-ink">${escapeHtml(coverHitsText(a).toUpperCase())}</div>` : ''}`
    : `${a.note && /^Human Shield/.test(a.note) ? `<div class="text-[11px] font-black uppercase text-netred-crimson">${escapeHtml(a.note)}</div>` : ''}<div class="text-[12px] font-black uppercase ${a.hit ? 'text-netred-crimson' : 'text-netred-muted'}">${a.hit ? 'HIT' : 'MISS'} <span class="font-bold">${a.area === 'blast' && a.defTotal == null ? 'IN THE BLAST' : `${a.atkTotal} vs ${defenceWord(a)} ${a.defTotal}`}${a.rangeM != null ? ` · ${a.rangeM} M` : ''}</span></div>
       <div class="text-[11px] text-netred-muted">ATK ${a.atk} + ${shotDice(a.atkDice)}${a.atkLuck ? ` + LUCK ${a.atkLuck}` : ''}${a.smoke ? ' · SMOKE −4' : ''}</div>${a.choice === 'dodge' && a.defDice ? `
       <div class="text-[11px] text-netred-muted">${defenceWord(a)} ${a.defTotal - (Number(a.defDice.total) || 0) - (a.defLuck || 0)} + ${shotDice(a.defDice)}${a.defLuck ? ` + LUCK ${a.defLuck}` : ''}</div>` : ''}${a.resist ? '' : shotDamageHtml(a)}${ammoOutcomeText(a) ? `<div class="text-[11px] font-bold ${a.ignited || (a.resist && !a.resist.ok) ? 'text-netred-crimson' : 'text-netred-ink'}">${escapeHtml(ammoOutcomeText(a))}</div>` : ''}`;
  return head + res;
}
let defending = null;      // the oldest shot this viewer answers: its ticket carries the choice
const shotSeen = {};       // shot id -> last status seen, so the shooter hears when theirs is rolled
let shotsPrimed = false;
const shotById = {};
let defendShield = false, defendHuman = false;
function noteShots(list) {
  (list || []).forEach(a => {
    shotById[a.id] = a;
    const was = shotSeen[a.id], waiting = s => s === 'pending' || s === 'roll' || s === 'damage';
    noteDice(a, shotsPrimed);
    if (shotsPrimed && a.status === 'resolved' && shotSeen[a.id] !== 'resolved') shotLanded(a);
    shotSeen[a.id] = a.status;
  });
  shotsPrimed = true;
  const waiting = (list || []).filter(a => a.mine).sort((x, y) => String(x.at).localeCompare(String(y.at)));
  if (defending && (app.defendBusy || waiting.some(a => a.id === defending.id))) {
    defending = waiting.find(a => a.id === defending.id) || defending;   // still on it (newest copy)
    return;
  }
  const next = waiting[0] || null;
  if (!next || !defending || next.id !== defending.id) { defendShield = false; defendHuman = false; }
  defending = next;
}
// what the defender can pick. Two ways to defend (a shot they can dodge): DODGE or TAKE DV, with any shield as a
// switch above them. One way (melee is always Evasion; no dodging under REF 8): the shields are the choice.
// Nothing to pick never gets here: the server rolls it at once.
function defendOptions(a) {
  return { twoWays: !a.melee && !!a.canDodge, shieldHp: Number(a.shieldHp) || 0, human: a.humanShield ? String(a.humanShield) : '' };
}
function defendHtml(a) {
  const o = defendOptions(a), off = app.defendBusy || app.cached ? ' disabled' : '';
  const btn = 'w-full min-h-[44px] disabled:opacity-[.45] disabled:cursor-not-allowed';
  // a shield switch: white with a black outline (the fill is ::before, inset by the outline), black on hover, red when on
  const toggle = (id, on, label, fn) => `<button type="button" id="${id}" class="relative isolate ${btn} border-0 font-mono text-[11px] font-black uppercase tracking-[.08em] cursor-pointer
    [clip-path:polygon(0_0,100%_0,100%_calc(100%-7px),calc(100%-7px)_100%,0_100%)]
    before:absolute before:inset-[1.5px] before:-z-10 before:[clip-path:polygon(0_0,100%_0,100%_calc(100%-6.4px),calc(100%-6.4px)_100%,0_100%)]
    ${on ? 'bg-[#b20000] text-white before:bg-transparent'
         : 'bg-[#111] dark:bg-[#a3a3ad] text-netred-ink before:bg-white enabled:hover:bg-[#111] enabled:hover:text-white enabled:hover:before:bg-transparent dark:enabled:hover:bg-black'}" aria-pressed="${on}" onclick="${fn}()"${off}>${escapeHtml(label)}</button>`;
  if (o.twoWays) {
    return `<div class="flex flex-col gap-1.5 px-2 pb-2">
      ${o.shieldHp > 0 ? toggle('defendShield', defendShield, `${defendShield ? 'Blocking with shield' : 'Use shield'} · ${o.shieldHp} HP`, 'toggleDefendShield') : ''}
      ${o.human ? toggle('defendHuman', defendHuman, `${defendHuman ? 'Shielding with' : 'Use'} ${o.human}${defendHuman ? '' : ' as shield'}`, 'toggleDefendHuman') : ''}
      <div class="grid grid-cols-2 gap-1.5">
        <button type="button" id="defendDodge" class="btn-red ${btn}" onclick="answerShot('dodge')"${off || (defendHuman ? ' disabled' : '')}>DODGE</button>
        <button type="button" id="defendDv" class="btn-dark ${btn}" onclick="answerShot('dv')"${off}>${a.area === 'blast' ? 'TAKE IT' : `TAKE DV${a.dv != null ? ` ${a.dv}` : ''}`}</button>
      </div>
    </div>`;
  }
  const pick = [o.shieldHp > 0 ? `<button type="button" id="defendShield" class="btn-red ${btn}" onclick="answerShot('', { shield: true })" aria-label="Block with your shield (${o.shieldHp} HP)"${off}>BLOCK</button>` : '',
    o.human ? `<button type="button" id="defendHuman" class="btn-red ${btn}" onclick="answerShot('', { human: true })"${off}>USE ${escapeHtml(o.human.toUpperCase())}</button>` : '',
    `<button type="button" id="defendNone" class="${a.melee && !o.shieldHp && !o.human ? 'btn-red' : 'btn-dark'} ${btn}" onclick="answerShot('', {})"${off}>${a.melee && !o.shieldHp && !o.human ? 'ROLL EVASION' : 'NO SHIELD'}</button>`].filter(Boolean);
  return `<div class="grid ${pick.length > 2 ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 px-2 pb-2">${pick.join('')}</div>`;
}
// redraw just the ticket being answered (a switch flipped, or busy)
function syncDefendShield() {
  const el = document.getElementById('defendCard'); if (!el || !defending) return;
  const focus = document.activeElement && el.contains(document.activeElement) ? document.activeElement.id : '';
  el.outerHTML = shotItemHtml(defending);
  if (focus) document.getElementById(focus)?.focus();
}
function toggleDefendShield() { defendShield = !defendShield; if (defendShield) defendHuman = false; syncDefendShield(); }
function toggleDefendHuman() { defendHuman = !defendHuman; if (defendHuman) defendShield = false; syncDefendShield(); }
// choice: 'dodge' or 'dv'; pick (one way to defend): which shield, if any
async function answerShot(choice, pick) {
  const a = defending; if (!a || app.defendBusy) return;
  const o = defendOptions(a);
  const shield = pick ? !!pick.shield : defendShield, human = pick ? !!pick.human : defendHuman;
  const how = pick ? (a.melee ? 'dodge' : 'dv') : human ? 'dv' : choice;
  app.defendBusy = true; syncDefendShield();
  let data = null, error = null;
  try { ({ data, error } = await app.client.rpc('campaign_attack_defend', { p_attack_id: a.id, p_choice: how, p_shield: shield && o.shieldHp > 0, p_human: human && !!o.human })); }
  catch (e) { error = { message: String(e?.message || e) }; }
  app.defendBusy = false;
  if (error && !/already been rolled|isn't there/i.test(String(error.message || ''))) {
    syncDefendShield();
    showToast(errText(error), true);
    return;
  }
  a.mine = false; defending = null; defendShield = false; defendHuman = false;
  if (data) {
    Object.assign(a, data); shotById[a.id] = a; noteDice(a, true);   // a dodge's dice roll out on the ticket
  }
  shotsChanged();
}

// A square-grid battlemap drawn as SVG. 1 square = 2 m (CP RED); diagonals count as one square.
//   data: { name, live, cols, rows, cells: { "x,y": "wall" | "cover" }, shapes: [{ id, x, y, w, h, color, text }],
//           labels: [{ id, x, y, text }], tokens: [{ id, kind: pc|npc|other, sheetId, npcId, label, shape, color, x, y, at, hidden }],
//           playerPos: { tokenId: { x, y, at } } }  (playerPos = moves players made; the newer of that and x/y wins)
const Battlemap = (() => {
  const COLORS = { green: '#15803d', red: '#b20000', grey: '#6b6b75', black: '#111111' };
  const SHAPES = [['circle', 'Circle'], ['square', 'Square'], ['diamond', 'Diamond'], ['triangle', 'Triangle'], ['hex', 'Hexagon']];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const uid = p => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  function normalize(d) {
    d.cols = int(d.cols, 5, 80, 30);
    d.rows = int(d.rows, 5, 80, 20);
    if (!d.cells || typeof d.cells !== 'object' || Array.isArray(d.cells)) d.cells = {};
    ['shapes', 'labels', 'tokens'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
    if (!d.playerPos || typeof d.playerPos !== 'object' || Array.isArray(d.playerPos)) d.playerPos = {};
    ['coverHp', 'coverDmg', 'burning', 'conditions', 'heights', 'playerElev', 'cellZ', 'smoke', 'grapples', 'inHand', 'taken', 'dropped', 'empress', 'broken'].forEach(k => { if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = {}; });
    return d;
  }
  function posOf(t, playerPos) {
    const p = playerPos && playerPos[t.id];
    if (p && Number(p.at) > (Number(t.at) || 0)) return { x: int(p.x, 0, 999, 0), y: int(p.y, 0, 999, 0) };
    return { x: int(t.x, 0, 999, 0), y: int(t.y, 0, 999, 0) };
  }
  const distance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  // ---- Line of sight (the server's los_block works the same way; a test checks they agree) ----
  // The line runs centre to centre. A wall on it blocks the shot; so does standing cover that isn't next to the shooter
  // (a target behind cover is shot through the cover first; cover beside you is what you shoot from). The two
  // squares at the ends never block, and a line that only touches a square's corner gets past it.
  // where the line from a to b enters square (x, y), as a fraction of the way (null if it misses)
  // where along the line (0 to 1) it is inside square x,y: [enters, leaves], or null if it misses it
  function lineSpan(a, b, x, y) {
    const e = 0.001, x0 = a.x + .5, y0 = a.y + .5, dx = b.x - a.x, dy = b.y - a.y;
    let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, x0 - (x + e)], [dx, (x + 1 - e) - x0], [-dy, y0 - (y + e)], [dy, (y + 1 - e) - y0]]) {
      if (p === 0) { if (q < 0) return null; continue; }
      const r = q / p;
      if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
    return t0 <= t1 ? [t0, t1] : null;
  }
  function lineEnters(a, b, x, y) { const sp = lineSpan(a, b, x, y); return sp ? sp[0] : null; }
  // ---- Elevation (ground_at / token_elev / token_eye / dist3_m on the server work the same way) ----
  // each square's ground height in metres (data.heights), and a token's height above it: the GM's on the token (elev, elevAt),
  // a player's own in data.playerElev, newest wins
  // heights run from -30 m (pits, basements) to 30 m
  const zClamp = v => Math.max(-30, Math.min(30, Math.trunc(Number(v) || 0)));
  const groundAt = (d, p) => zClamp(d.heights && d.heights[`${p.x},${p.y}`]);
  function elevOf(t, d) {
    const p = d.playerElev && d.playerElev[t.id];
    return zClamp(p && Number(p.at) > (Number(t.elevAt) || 0) ? p.z : t.elev);
  }
  // the height a wall or cover square stands at: where it was placed (data.cellZ), else the ground under it
  const cellBase = (d, k) => (d.cellZ && k in d.cellZ ? zClamp(d.cellZ[k]) : groundAt(d, { x: +k.split(',')[0], y: +k.split(',')[1] }));
  // how solid a height looks from the view height: its own level solid; above it see-through, fading the higher it is;
  // below it dimmed, more the deeper it is (never gone)
  function levelOpacity(z, vz) {
    if (vz == null || z === vz) return 1;
    const steps = Math.abs(z - vz) / 2;
    return z > vz ? Math.max(.08, .45 - .07 * (steps - 1)) : Math.max(.2, .65 - .07 * (steps - 1));
  }
  // walls are a floor tall (4 m) and cover 1 m, from where they stand
  const WALL_TALL = 4, COVER_TALL = 1;
  // a token for line of sight: its square, and its eyes 1 m above where it stands
  function eyeOf(d, t) { const p = posOf(t, d.playerPos); return { x: p.x, y: p.y, z: groundAt(d, p) + elevOf(t, d) + 1 }; }
  // squares between two places, height counted like a diagonal: the largest of across, down and up (2 m a square)
  const dist3 = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.ceil(Math.abs((a.z || 0) - (b.z || 0)) / 2));
  // ---- Area attacks (attack_area on the server works the same way) ----
  // shotgun shells: the 3 x 3 squares in front of the shooter, facing the nearest of 8 directions towards the pointer;
  // explosives: the 5 x 5 squares around the square picked. Walls and cover between the gun (or the blast) and a square keep it out.
  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  function dirTo(from, to) { const k = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 4)); return DIRS[((k % 8) + 8) % 8]; }
  function inShell(from, dir, p) {
    const [dx, dy] = dir, ax = (p.x - from.x) * dx, ay = (p.y - from.y) * dy;
    if (dx && dy) return ax >= 1 && ax <= 3 && ay >= 1 && ay <= 3;
    return dx ? ax >= 1 && ax <= 3 && Math.abs(p.y - from.y) <= 1 : ay >= 1 && ay <= 3 && Math.abs(p.x - from.x) <= 1;
  }
  // the squares an area attack covers (clear: nothing blocks it), the tokens caught, and its facing or centre
  function areaOf(d, kind, from, at, shooterId) {
    const cells = [], dir = kind === 'shell' ? dirTo(from, at) : null, c = kind === 'blast' ? at : null;
    const shooter = (d.tokens || []).find(t => t.id === shooterId);
    const fe = shooter ? eyeOf(d, shooter) : { x: from.x, y: from.y, z: groundAt(d, from) + 1 };
    const cz = c ? groundAt(d, c) : 0;
    for (let x = 0; x < d.cols; x++) for (let y = 0; y < d.rows; y++) {
      const p = { x, y };
      if (kind === 'shell' ? !inShell(from, dir, p) : dist3({ x, y, z: groundAt(d, p) }, { x: c.x, y: c.y, z: cz }) > 2) continue;
      cells.push({ x, y, clear: !losBlock(d, kind === 'shell' ? fe : c, p, true) });
    }
    // who is caught: in the area across the map, close enough in height (the cone spreads 45 degrees up and down; a blast reaches
    // 2 squares up and down), and nothing in the way
    const tokens = (d.tokens || []).filter(t => (t.kind === 'pc' || t.kind === 'npc') && !(kind === 'shell' && t.id === shooterId)).filter(t => {
      const te = eyeOf(d, t);
      if (kind === 'shell') return inShell(from, dir, te) && Math.ceil(Math.abs(te.z - fe.z) / 2) <= Math.max(Math.abs(te.x - fe.x), Math.abs(te.y - fe.y)) && !losBlock(d, fe, te, true);
      return dist3({ x: te.x, y: te.y, z: te.z - 1 }, { x: c.x, y: c.y, z: cz }) <= 2 && !losBlock(d, c, te, true);
    });
    return { kind, cells, tokens, dir, center: c };
  }
  // the first square that blocks the line from a to b ({ x, y }, with z: eye height in metres): { k, kind: wall | terrain | cover, t } or null.
  // Walls always block; raised ground blocks a line that passes below its top; cover (1 m tall) a line no higher than 1 m above its ground.
  // strict (area attacks): cover next to a blocks too; a single shot fires over cover right beside the shooter
  // ---- Grapples (the server's grapple_holder / grapple_held): d.grapples { attackerToken: { target, on, shield, chokes } } ----
  function grappleHolder(d, id) { const g = (d && d.grapples) || {}; return Object.keys(g).find(k => g[k] && g[k].on === true && g[k].target === id) || null; }
  function grappleHeld(d, id) { const g = d && d.grapples && d.grapples[id]; return g && g.on === true ? g.target : null; }
  // ---- Smoke (the server's smoke_on_line works the same way) ----
  // d.smoke: { id: { x, y, z, on, at } } — a 5 x 5 square cloud around x,y, from the ground z up 4 m.
  // a, b: { x, y, z } (z in metres, as eyeOf gives). True when the line goes into, out of or through a cloud that's on.
  const SMOKE_REACH = 2, SMOKE_TALL = 4;
  function smokeClouds(d) { return Object.entries((d && d.smoke && typeof d.smoke === 'object' && !Array.isArray(d.smoke)) ? d.smoke : {}).filter(([, c]) => c && c.on === true).map(([id, c]) => ({ id, x: Math.round(Number(c.x) || 0), y: Math.round(Number(c.y) || 0), z: Math.round(Number(c.z) || 0) })); }
  function smokeOnLine(d, a, b) {
    const e = 0.001, p0 = [a.x + .5, a.y + .5, a.z], dd = [b.x - a.x, b.y - a.y, b.z - a.z];
    return smokeClouds(d).some(c => {
      const lo = [c.x - SMOKE_REACH + e, c.y - SMOKE_REACH + e, c.z + e], hi = [c.x + SMOKE_REACH + 1 - e, c.y + SMOKE_REACH + 1 - e, c.z + SMOKE_TALL - e];
      let t0 = 0, t1 = 1;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(dd[i]) < 1e-9) { if (p0[i] < lo[i] || p0[i] > hi[i]) return false; continue; }
        const ta = (lo[i] - p0[i]) / dd[i], tb = (hi[i] - p0[i]) / dd[i];
        t0 = Math.max(t0, Math.min(ta, tb)); t1 = Math.min(t1, Math.max(ta, tb));
        if (t0 > t1) return false;
      }
      return true;
    });
  }
  function losBlock(d, a, b, strict) {
    const za = a.z != null ? a.z : groundAt(d, a) + 1, zb = b.z != null ? b.z : groundAt(d, b) + 1;
    // squares to check: those with walls, cover or a height set; below 0 m every square counts (its ground is in the way)
    const keys = new Set(Object.keys(d.cells || {}).concat(Object.keys(d.heights || {})));
    if (Math.min(za, zb) < 0) for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) keys.add(`${x},${y}`);
    let best = null;
    keys.forEach(k => {
      if (!/^\d{1,3},\d{1,3}$/.test(k)) return;
      const [x, y] = k.split(',').map(Number);
      if (x < Math.min(a.x, b.x) || x > Math.max(a.x, b.x) || y < Math.min(a.y, b.y) || y > Math.max(a.y, b.y)) return;
      if ((x === a.x && y === a.y) || (x === b.x && y === b.y)) return;
      const sp = lineSpan(a, b, x, y); if (!sp) return;
      const v = (d.cells || {})[k], g = groundAt(d, { x, y }), z0 = za + (zb - za) * sp[0], z1 = za + (zb - za) * sp[1];
      const zmin = Math.min(z0, z1), zmax = Math.max(z0, z1), base = v ? cellBase(d, k) : g;
      const kind = zmin < g - 1e-9 ? 'terrain'
        : v === 'wall' && zmin < base + WALL_TALL - 1e-9 && zmax > base - 1e-9 ? 'wall'
        : v === 'cover' && !coverState(d, k).destroyed && (strict || distance(a, { x, y }) > 1) && zmin <= base + COVER_TALL + 1e-9 && zmax > base - 1e-9 ? 'cover' : null;
      if (!kind) return;
      if (!best || sp[0] < best.t || (sp[0] === best.t && k < best.k)) best = { k, kind, t: sp[0] };
    });
    return best;
  }
  function initials(name) {
    const w = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!w.length) return '?';
    return (w.length === 1 ? w[0].slice(0, 2) : w[0][0] + w[w.length - 1][0]).toUpperCase();
  }
  function tokenColor(t, info) {
    if (t.color && COLORS[t.color]) return COLORS[t.color];
    if (t.kind === 'pc') return COLORS.green;
    if (t.kind === 'npc') {
      const a = info.att;
      return a === 'hostile' || a === 'unfriendly' ? COLORS.red : a === 'friendly' || a === 'ally' ? COLORS.green : COLORS.grey;
    }
    return COLORS.black;
  }
  function defaultShape(kind) { return kind === 'pc' ? 'circle' : kind === 'npc' ? 'square' : 'diamond'; }
  function shapeSvg(shape, cx, cy, r, attrs) {
    const pts = n => Array.from({ length: n }, (_, i) => {
      const a = (Math.PI * 2 * i / n) - Math.PI / 2;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
    if (shape === 'square') return `<rect x="${cx - r * .94}" y="${cy - r * .94}" width="${r * 1.88}" height="${r * 1.88}" ${attrs}/>`;
    if (shape === 'diamond') return `<polygon points="${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}" ${attrs}/>`;
    if (shape === 'triangle') return `<polygon points="${pts(3)}" ${attrs} transform="translate(0 ${r * .18})"/>`;
    if (shape === 'hex') return `<polygon points="${pts(6)}" ${attrs}/>`;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" ${attrs}/>`;
  }
  const STATE_PCT = { ok: 1, hurt: .7, serious: .35, down: 0 };
  // Cover hit points by the core rulebook (material and thickness); attacks on cover always hit, armour doesn't apply
  const COVER_TYPES = [['steel-thick', 'Steel, thick', 50], ['steel-thin', 'Steel, thin', 25], ['stone-thick', 'Stone, thick', 40], ['stone-thin', 'Stone, thin', 20],
    ['glass-thick', 'Bulletproof glass, thick', 30], ['glass-thin', 'Bulletproof glass, thin', 15], ['concrete-thick', 'Concrete, thick', 25], ['concrete-thin', 'Concrete, thin', 15],
    ['wood-thick', 'Wood, thick', 20], ['wood-thin', 'Wood, thin', 10], ['plaster-thick', 'Plaster / foam / plastic, thick', 15], ['plaster-thin', 'Plaster / foam / plastic, thin', 5]];
  const COVER_DEFAULT = 'concrete-thick';
  // a cover square's state: material, HP left, destroyed at 0. Each piece of cover has its own id (coverHp[k].id), and
  // damage only counts against the piece it was done to: cover put down where other cover stood starts whole.
  const coverId = (d, k) => (d.coverHp && d.coverHp[k] && d.coverHp[k].id) || null;
  function coverState(d, k) {
    const type = COVER_TYPES.find(c => c[0] === (d.coverHp && d.coverHp[k] && d.coverHp[k].type)) || COVER_TYPES.find(c => c[0] === COVER_DEFAULT);
    const e = d.coverDmg && d.coverDmg[k];
    const dmg = e && (e.id || null) === coverId(d, k) ? Math.max(0, Math.round(Number(e.dmg) || 0)) : 0;
    const hp = Math.max(0, type[2] - dmg);
    return { type: type[0], label: type[1], max: type[2], hp, destroyed: hp <= 0 };
  }
  // the map sits a few pixels down, so a health bar over a token in the top row still shows
  const PAD = 10;


  // ---- HUD attack animations (one language for every weapon): a lock tick at the attacker, a thin vector out with
  // packets along it, corner brackets snapping onto the target, a jitter on a hit, and a black readout tag. Times are
  // counted from the attack, so a redraw mid-way carries on where it was. Nothing plays under Reduce motion. ----
  const FX_LEN = 2000;
  const FXC = { draw: 'motion-safe:animate-fx-draw', inout: 'motion-safe:animate-fx-inout', pulse: 'motion-safe:animate-fx-pulse', tag: 'motion-safe:animate-fx-tag',
    lock: 'motion-safe:animate-fx-lock [transform-box:fill-box] [transform-origin:center]', ring: 'motion-safe:animate-fx-ring [transform-box:fill-box] [transform-origin:center]',
    jit: 'motion-safe:animate-fx-jit' };
  function fxSvg(f, P, cell, now) {
    const z = cell / 40, el = now - f.start, out = [];
    const v = (d, t, extra) => `style="--d:${Math.round(d - el)}ms;--t:${t}ms${extra ? `;${extra}` : ''}"`;
    const n = x => x.toFixed(1), A = P.a, T = P.t;
    if (!A || !T) return '';
    const dx = T.x - A.x, dy = T.y - A.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const M = { x: A.x + ux * 18 * z, y: A.y + uy * 18 * z };   // the muzzle: the attacker's edge toward them
    const RED = '#b20000', HOT = '#ff4d52', GREY = '#6b6b75';
    const line = (a, b, d, t, o = {}) => { const len = Math.hypot(b.x - a.x, b.y - a.y);
      out.push(`<g opacity="0" class="${FXC.inout}" ${v(d, t + (o.hold ?? 500) + 200)}><line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}" stroke="${o.col || RED}" stroke-width="${(o.w || 1.5) * z}"`
        + (o.dash ? ` stroke-dasharray="${o.dash}"/>` : ` stroke-dasharray="${n(len)}" class="${FXC.draw}" ${v(d, t, `--len:${n(len)}px;stroke-dashoffset:${n(len)}px`)}/>`) + '</g>'); };
    const pulse = (path, d, t, o = {}) => out.push(o.shape === 'arrow'
      ? `<path d="M${-6 * z} 0 L${6 * z} 0 M${2 * z} ${-4 * z} L${6 * z} 0 L${2 * z} ${4 * z}" fill="none" stroke="${HOT}" stroke-width="${2 * z}" opacity="0" class="${FXC.pulse}" ${v(d, t, `offset-path:path('${path}');offset-rotate:auto;--e:${o.ease || 'linear'}`)}/>`
      : o.shape === 'box' ? `<rect x="${-4 * z}" y="${-4 * z}" width="${8 * z}" height="${8 * z}" fill="none" stroke="${HOT}" stroke-width="${2 * z}" opacity="0" class="${FXC.pulse}" ${v(d, t, `offset-path:path('${path}');--e:${o.ease || 'linear'}`)}/>`
      : o.shape === 'rocket' ? `<rect x="${-6 * z}" y="${-3 * z}" width="${12 * z}" height="${6 * z}" fill="${HOT}" opacity="0" class="${FXC.pulse}" ${v(d, t, `offset-path:path('${path}');offset-rotate:auto;--e:${o.ease || 'linear'}`)}/>`
      : `<circle r="${(o.r || 2.5) * z}" fill="${o.col || HOT}" opacity="0" class="${FXC.pulse}" ${v(d, t, `offset-path:path('${path}')`)}/>`);
    const seg = (a, b) => `M${n(a.x)} ${n(a.y)} L${n(b.x)} ${n(b.y)}`;
    const bracket = (c, d, o = {}) => { const r = (o.r || 24) * z, k = Math.max(8 * z, r * .3), x = c.x, y = c.y;
      out.push(`<path d="M${n(x - r)} ${n(y - r + k)} V${n(y - r)} H${n(x - r + k)} M${n(x + r - k)} ${n(y - r)} H${n(x + r)} V${n(y - r + k)} M${n(x + r)} ${n(y + r - k)} V${n(y + r)} H${n(x + r - k)} M${n(x - r + k)} ${n(y + r)} H${n(x - r)} V${n(y + r - k)}" fill="none" stroke="${o.col || RED}" stroke-width="${2 * z}" opacity="0" class="${FXC.lock}" ${v(d, o.t || 700)}/>`); };
    const tick = () => { const r = 22 * z; out.push(`<path d="M${n(A.x - r)} ${n(A.y - 6 * z)} V${n(A.y - r)} H${n(A.x - r + 6 * z)} M${n(A.x + r)} ${n(A.y + 6 * z)} V${n(A.y + r)} H${n(A.x + r - 6 * z)}" fill="none" stroke="${RED}" stroke-width="${1.5 * z}" opacity="0" class="${FXC.lock}" ${v(0, 500)}/>`); };
    const tag = (c, d, text, o = {}) => { const fs = 11 * z, w = String(text).length * 7.6 * z + 10 * z, y = c.y + (o.dy ?? -30) * z;
      out.push(`<g opacity="0" class="${FXC.tag}" ${v(d, 1000)}><rect x="${n(c.x - w / 2)}" y="${n(y - 11 * z)}" width="${n(w)}" height="${n(16 * z)}" fill="#111111"/><text x="${n(c.x)}" y="${n(y + z)}" text-anchor="middle" font-size="${n(fs)}" font-weight="900" font-family="Courier New, Courier, monospace" letter-spacing="1" fill="${o.col || HOT}">${esc(text)}</text></g>`); };
    const jit = (c, d) => { const r = 19 * z; out.push(`<rect x="${n(c.x - r)}" y="${n(c.y - r)}" width="${n(2 * r)}" height="${n(2 * r)}" fill="none" stroke="${HOT}" stroke-width="${2 * z}" opacity="0" class="${FXC.jit}" ${v(d, 220)}/>`); };
    const hex = (c, d, R, t) => { const p = [0, 1, 2, 3, 4, 5].map(i => `${n(c.x + R * z * Math.cos(Math.PI / 3 * i + Math.PI / 6))},${n(c.y + R * z * Math.sin(Math.PI / 3 * i + Math.PI / 6))}`).join(' ');
      out.push(`<polygon points="${p}" fill="none" stroke="${RED}" stroke-width="${1.5 * z}" opacity="0" class="${FXC.ring}" ${v(d, t || 600)}/>`); };
    const chev = (c, d) => out.push(`<path d="M${n(c.x - 10 * z)} ${n(c.y + 6 * z)} L${n(c.x)} ${n(c.y - 5 * z)} L${n(c.x + 10 * z)} ${n(c.y + 6 * z)}" fill="none" stroke="${HOT}" stroke-width="${2.5 * z}" opacity="0" class="${FXC.tag}" ${v(d, 520)}/>`);
    const xmark = (c, d) => out.push(`<path d="M${n(c.x - 4 * z)} ${n(c.y - 4 * z)} L${n(c.x + 4 * z)} ${n(c.y + 4 * z)} M${n(c.x + 4 * z)} ${n(c.y - 4 * z)} L${n(c.x - 4 * z)} ${n(c.y + 4 * z)}" stroke="${RED}" stroke-width="${1.5 * z}" opacity="0" class="${FXC.inout}" ${v(d, 900)}/>`);
    const perp = (c, k) => ({ x: c.x - uy * k * z, y: c.y + ux * k * z });
    const along = (c, k) => ({ x: c.x + ux * k * z, y: c.y + uy * k * z });
    const arc = (a, b, lift) => { const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, q = { x: m.x - uy * lift * z * (ux < 0 ? -1 : 1), y: m.y - Math.abs(ux) * lift * z - (ux === 0 ? lift * z : 0) };
      return `M${n(a.x)} ${n(a.y)} Q${n(q.x)} ${n(q.y)} ${n(b.x)} ${n(b.y)}`; };
    const hit = f.hit, text = f.text || (hit ? 'HIT' : 'MISS');
    // the end: brackets lock on (on everyone an area attack caught), a jitter on a hit, the readout tag
    const end = d => {
      const on = f.zone && f.zone.length ? f.zone : [T];
      if (hit) { on.forEach(c => { bracket(c, d - 200); jit(c, d); }); tag(f.zone && f.zone.length ? { x: T.x, y: Math.min(...on.map(c => c.y)) } : T, d, text); }
      else { bracket(T, d - 200, { col: GREY }); tag(T, d, 'MISS', { col: '#d4d4d8' }); }
    };
    tick();
    const k = f.kind;
    if (!hit && ['pistol', 'smg', 'auto', 'rifle', 'sniper'].includes(k)) {   // a miss: a grey lock that breaks
      const past = perp(along(T, 40), -30); line(M, past, 60, 200, { col: GREY }); pulse(seg(M, past), 120, 180, { col: GREY }); bracket(T, 100, { col: GREY }); tag(T, 300, 'MISS', { col: '#d4d4d8' });
    } else if (k === 'pistol') { line(M, T, 60, 180); pulse(seg(M, T), 120, 160); end(300); }
    else if (k === 'smg') { line(M, T, 60, 180); [-3, 0, 3].forEach((o, i) => pulse(seg(M, perp(T, o)), 120 + i * 80, 150)); end(360); }
    else if (k === 'auto') { line(M, T, 60, 160, { dash: `${4 * z} ${4 * z}` }); [[-4, -8], [3, 6], [0, -2], [5, 9], [-3, 3], [2, -9], [-5, 5], [4, -4]].forEach(([a, b], i) => pulse(seg(M, perp(along(T, a), b)), 100 + i * 55, 140, { r: 2 })); end(300); if (f.mult) tag(T, 300, `×${f.mult}`, { dy: 34, col: '#d4d4d8' }); }
    else if (k === 'rifle') { line(M, T, 60, 150, { w: 2.5 }); pulse(seg(M, T), 110, 130, { r: 3.5 }); end(260); }
    else if (k === 'shotgun') { [-26, -13, 0, 13, 26].forEach(o => { const p = perp(along(T, -30), o); line(M, p, 60, 150, { w: 1 }); pulse(seg(M, p), 100, 140, { r: 2 }); }); end(260); }
    else if (k === 'sniper') { bracket(T, 0, { r: 30, col: GREY, t: 800 }); line(M, T, 600, 90, { w: 1 }); pulse(seg(M, T), 620, 80, { r: 3, col: '#ffffff' }); end(720); }
    else if (k === 'bow') { const pa = arc(M, T, 30); out.push(`<g opacity="0" class="${FXC.inout}" ${v(60, 1100)}><path d="${pa}" fill="none" stroke="${RED}" stroke-width="${z}" stroke-dasharray="${3 * z} ${5 * z}"/></g>`); pulse(pa, 120, 420, { shape: 'arrow' }); end(540); }
    else if (k === 'grenade') { const pa = arc(M, T, 70); out.push(`<g opacity="0" class="${FXC.inout}" ${v(60, 1300)}><path d="${pa}" fill="none" stroke="${RED}" stroke-width="${z}" stroke-dasharray="${3 * z} ${5 * z}"/></g>`); pulse(pa, 60, 600, { shape: 'box', ease: 'cubic-bezier(.35,0,.65,1)' }); hex(T, 660, 46); hex(T, 760, 70, 700); end(700); }
    else if (k === 'rocket') { line(M, T, 60, 380, { dash: `${10 * z} ${4 * z}` }); pulse(seg(M, T), 60, 380, { shape: 'rocket', ease: 'cubic-bezier(.5,0,.9,.6)' }); hex(T, 440, 60); hex(T, 540, 92, 700); end(500); }
    else if (k === 'flame') {
      const ang = Math.atan2(dy, dx), CL = Math.max(L + 20 * z, 120 * z), sp = .34, e1 = { x: M.x + CL * Math.cos(ang - sp), y: M.y + CL * Math.sin(ang - sp) }, e2 = { x: M.x + CL * Math.cos(ang + sp), y: M.y + CL * Math.sin(ang + sp) };
      out.push(`<g opacity="0" class="${FXC.inout}" ${v(40, 1500)}><path d="M${n(M.x)} ${n(M.y)} L${n(e1.x)} ${n(e1.y)} M${n(M.x)} ${n(M.y)} L${n(e2.x)} ${n(e2.y)}" stroke="${RED}" stroke-width="${1.5 * z}" stroke-dasharray="${6 * z} ${4 * z}" fill="none"/><path d="M${n(e1.x)} ${n(e1.y)} A${n(CL)} ${n(CL)} 0 0 1 ${n(e2.x)} ${n(e2.y)}" stroke="${RED}" stroke-width="${2.5 * z}" fill="none"/></g>`);
      [[.55, -.25], [.85, .2], [.7, 0], [.95, -.1], [.45, .22], [.8, -.3]].forEach(([r, o], i) => { const p = { x: M.x + CL * r * Math.cos(ang + o), y: M.y + CL * r * Math.sin(ang + o) }; pulse(seg(M, p), 120 + i * 60, 130, { r: 2 }); chev({ x: p.x, y: p.y - 8 * z }, 240 + i * 60); });
      (f.zone && f.zone.length ? f.zone : [T]).forEach(c => bracket(c, 420)); jit(T, 460); tag(T, 620, f.text || 'ON FIRE', { dy: -34 });
    } else if (k === 'suppress') {
      const Z = f.zone && f.zone.length ? f.zone : [T], cx = Z.reduce((a, c) => a + c.x, 0) / Z.length, cy = Z.reduce((a, c) => a + c.y, 0) / Z.length;
      const R = Math.max(70, ...Z.map(c => Math.max(Math.abs(c.x - cx), Math.abs(c.y - cy)) / z + 34)), C = { x: cx, y: cy };
      bracket(C, 0, { r: R, t: 1500 });
      [[-50, -30], [40, 28], [-10, -40], [55, -18], [-60, 20], [10, 40], [25, -35], [-30, 5]].forEach(([a, b], i) => { const p = { x: cx + a * z * R / 70, y: cy + b * z * R / 70 }; pulse(seg(M, p), 120 + i * 70, 140, { r: 2 }); xmark(p, 260 + i * 70); });
      (f.marked || []).forEach(c => { bracket(c, 700, { r: 22 }); tag(c, 800, 'SUPPRESSED', { col: '#d4d4d8' }); });
    } else if (k === 'melee') { const s1 = perp(along(T, -10), -24), s2 = perp(along(T, 10), 24);
      out.push(`<path d="M${n(s1.x)} ${n(s1.y)} Q${n(T.x + ux * 30 * z)} ${n(T.y + uy * 30 * z)} ${n(s2.x)} ${n(s2.y)}" fill="none" stroke="${HOT}" stroke-width="${2.5 * z}" stroke-dasharray="${80 * z}" opacity="0" class="${FXC.draw}" ${v(120, 180, `--len:${80 * z}px;stroke-dashoffset:${80 * z}px`)}/>`); end(300); }
    else if (k === 'brawl' || k === 'martial') {
      (k === 'brawl' ? [0] : [0, 1]).forEach(i => { const c = perp(along(T, -26), (i ? 6 : -6) * (k === 'brawl' ? 0 : 1)), a = perp(along(c, -6), -8), b = perp(along(c, -6), 8);
        out.push(`<path d="M${n(a.x)} ${n(a.y)} L${n(c.x)} ${n(c.y)} L${n(b.x)} ${n(b.y)}" fill="none" stroke="${HOT}" stroke-width="${2.5 * z}" opacity="0" class="${FXC.inout}" ${v(100 + i * 160, 300)}/>`); });
      end(k === 'brawl' ? 220 : 380); }
    else if (k === 'grapple') { const mid = { x: (A.x + T.x) / 2, y: (A.y + T.y) / 2 }, a = along(A, 17), b = along(T, -17);
      out.push(`<g opacity="0" class="${FXC.inout}" ${v(100, 1200)}><line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}" stroke="#111111" stroke-width="${2 * z}" stroke-dasharray="${4 * z} ${3 * z}"/><rect x="${n(mid.x - 4 * z)}" y="${n(mid.y - 4 * z)}" width="${n(8 * z)}" height="${n(8 * z)}" fill="${RED}"/></g>`);
      if (hit) { bracket(T, 150); tag(T, 300, f.text || 'GRAPPLED'); } else end(300); }
    else { line(M, T, 60, 180); pulse(seg(M, T), 120, 160); end(300); }
    return `<g data-fx="${esc(f.id)}">${out.join('')}</g>`;
  }
  function create(host, opts) {
    const o = Object.assign({ editable: false, cell: 32, tokenInfo: () => ({}), canMove: () => false, canTarget: () => false, canTargetCell: () => false, onChange() {}, onMove() {}, onSelect() {}, onTarget() {}, onTargetCell() {} }, opts || {});
    host.innerHTML = '<div class="bm-scroll"><svg class="bm-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Battlemap"></svg></div>';
    const scroller = host.querySelector('.bm-scroll');
    const svg = host.querySelector('svg');
    // the height this person views the map from (the page keeps it): higher things see-through, lower ones dimmed
    const viewZ = () => (o.viewZ ? zClampView(o.viewZ()) : null);
    // the mouse wheel zooms, keeping the square under the pointer where it is
    scroller.addEventListener('wheel', e => {
      if (e.ctrlKey && !e.deltaY) return;
      e.preventDefault();
      const step = e.deltaY < 0 ? 1 : -1, next = Math.min(64, Math.max(16, cell + step * 8)); if (next === cell) return;
      const r0 = svg.getBoundingClientRect(), mx = (e.clientX - r0.left) / cell, my = (e.clientY - r0.top - PAD) / cell;
      cell = next; render();
      const r1 = svg.getBoundingClientRect();
      scroller.scrollLeft += (r1.left + mx * cell) - e.clientX; scroller.scrollTop += (r1.top + PAD + my * cell) - e.clientY;
      o.onZoom && o.onZoom(cell);
    }, { passive: false });
    let data = normalize({});
    let cell = o.cell;
    let tool = 'select';
    let sel = null;     // { type: 'token' | 'shape' | 'label', id }
    let drag = null;    // what the pointer is doing
    let ruler = null;   // { a, b }
    let aim = null;     // the aim line while firing: { from, to } (squares)
    let fxList = [];    // attack animations playing: { id, kind, from, to, zone, marked, hit, text, start }
    // where a token or a square is, in the SVG's own pixels (the middle of its square)
    const fxAt = p => { if (!p) return null; if (typeof p === 'string') { const t = byId(visibleTokens(), p); if (!t) return null; const q = posOf(t, data.playerPos); return { x: q.x * cell + cell / 2, y: q.y * cell + cell / 2 }; }
      return { x: p.x * cell + cell / 2, y: p.y * cell + cell / 2 }; };
    function fxNow() {
      const now = Date.now(); fxList = fxList.filter(f => now - f.start < FX_LEN);
      return fxList.map(f => { const a = fxAt(f.from), t = fxAt(f.to); if (!a || !t) return '';
        return fxSvg(Object.assign({}, f, { zone: (f.zone || []).map(fxAt).filter(Boolean), marked: (f.marked || []).map(fxAt).filter(Boolean) }), { a, t }, cell, now); }).join('');
    }

    const cellAt = e => {
      const r = svg.getBoundingClientRect();
      return { x: Math.floor((e.clientX - r.left) / cell), y: Math.floor((e.clientY - r.top - PAD) / cell) };
    };
    const inside = p => p.x >= 0 && p.y >= 0 && p.x < data.cols && p.y < data.rows;
    const clampCell = p => ({ x: Math.min(data.cols - 1, Math.max(0, p.x)), y: Math.min(data.rows - 1, Math.max(0, p.y)) });
    const visibleTokens = () => data.tokens.filter(t => o.editable || !t.hidden);
    const byId = (list, id) => list.find(x => x.id === id) || null;

    function render() {
      const W = data.cols * cell, H = data.rows * cell;
      svg.setAttribute('width', W); svg.setAttribute('height', H + PAD); svg.setAttribute('viewBox', `0 ${-PAD} ${W} ${H + PAD}`);
      const out = [];
      // health bar just above a token or a cover square: red on a dark track with a light edge, so it shows on anything
      const hpBar = (x, y, pct) => `<rect class="bm-hp-bg" x="${x * cell + cell * .16}" y="${y * cell - 8}" width="${cell * .68}" height="5"/><rect class="bm-hp" x="${x * cell + cell * .16 + 1}" y="${y * cell - 7}" width="${Math.max(0, (cell * .68 - 2) * pct).toFixed(1)}" height="3"/>`;
      const bars = [];
      out.push(`<defs>
        <pattern id="bmGrid" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse"><path d="M ${cell} 0 L 0 0 0 ${cell}" class="bm-gridline" fill="none"/></pattern>
        <pattern id="bmHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="bm-cover-bg"/><line x1="0" y1="0" x2="0" y2="6" class="bm-cover-line"/></pattern>
      </defs>`);
      // everything sits at a height (raised ground, what stands on it, tokens up off it), drawn lowest first so higher things
      // cover lower ones; with a view height, higher than the view is see-through, the view's own level solid, lower dimmed
      const vz = viewZ(), levels = new Map(), level = z => { if (!levels.has(z)) levels.set(z, { out: [], bars: [] }); return levels.get(z); };
      const ground = level(0);
      // the map's background goes under everything: a pit or basement shows through the ground it's dug into
      out.push(`<rect class="bm-bg" width="${W}" height="${H}"/>`);
      ground.out.push(`<rect width="${W}" height="${H}" fill="url(#bmGrid)"/>`);
      // raised ground: the higher, the darker, with an edge where the height changes; at the view height it's solid
      const hs = data.heights || {}, edges = new Map();
      Object.keys(hs).forEach(k => {
        const h = zClamp(hs[k]); if (!h) return;
        const [x, y] = k.split(',').map(Number); if (!(x >= 0 && y >= 0 && x < data.cols && y < data.rows)) return;
        level(h).out.push(`<rect data-height="${k}" x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}" class="fill-[#6b6b75] pointer-events-none" fill-opacity="${vz === h ? 1 : Math.min(.42, .035 * Math.abs(h)).toFixed(3)}"><title>Ground ${h > 0 ? `${h} m up` : `${-h} m down`}</title></rect>`);
        const at = (dx, dy) => zClamp(hs[`${x + dx},${y + dy}`]), e = edges.get(h) || [];
        if (at(0, -1) !== h) e.push([x, y, x + 1, y]);
        if (at(0, 1) !== h) e.push([x, y + 1, x + 1, y + 1]);
        if (at(-1, 0) !== h) e.push([x, y, x, y + 1]);
        if (at(1, 0) !== h) e.push([x + 1, y, x + 1, y + 1]);
        edges.set(h, e);
      });
      edges.forEach((e, h) => level(h).out.push(`<path class="fill-none stroke-[#6b6b75] [stroke-width:1.5] pointer-events-none" d="${e.map(([a, b, c2, d2]) => `M${a * cell} ${b * cell}L${c2 * cell} ${d2 * cell}`).join('')}"/>`));
      Object.keys(data.cells).forEach(k => {
        const [x, y] = k.split(',').map(Number);
        if (!(x >= 0 && y >= 0 && x < data.cols && y < data.rows)) return;
        const v = data.cells[k], L = level(cellBase(data, k)), out = L.out, bars = L.bars;
        if (v === 'wall') out.push(`<rect class="bm-wall" x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}"/>`);
        else if (v === 'cover') {
          const c = coverState(data, k), on = sel && sel.type === 'cell' && sel.id === k;
          if (c.destroyed) { if (o.editable) out.push(`<rect data-cell="${k}" class="bm-cover-gone${on ? ' is-sel' : ''}" x="${x * cell + 2}" y="${y * cell + 2}" width="${cell - 4}" height="${cell - 4}"><title>${esc(c.label)} · destroyed</title></rect>`); return; }
          const aim = tool === 'target' && o.canTargetCell(k, c);
          out.push(`<rect data-cell="${k}" class="bm-cover${on ? ' is-sel' : ''}${aim ? ' can-target' : ''}" x="${x * cell + 1}" y="${y * cell + 1}" width="${cell - 2}" height="${cell - 2}" fill="url(#bmHatch)"><title>${esc(c.label)} · ${c.hp}/${c.max} HP</title></rect>`);
          if (c.hp < c.max) bars.push(hpBar(x, y, c.hp / c.max));
        }
      });
      {
      data.shapes.forEach(s => {
        const out = level(zClamp(s.z)).out;
        // black areas follow the theme (dark ink on light, light ink on dark)
        const col = s.color && s.color !== 'black' && COLORS[s.color] ? COLORS[s.color] : 'var(--bm-ink)';
        const on = sel && sel.type === 'shape' && sel.id === s.id;
        out.push(`<g data-shape="${esc(s.id)}" class="bm-shape${on ? ' is-sel' : ''}">
          <rect x="${s.x * cell + 2}" y="${s.y * cell + 2}" width="${Math.max(1, s.w) * cell - 4}" height="${Math.max(1, s.h) * cell - 4}" style="fill:${col};fill-opacity:.07;stroke:${col};stroke-width:2"/>
          ${String(s.text || '').trim() ? `<text x="${s.x * cell + 7}" y="${s.y * cell + 15}" class="bm-shape-text" style="fill:${col}">${esc(s.text)}</text>` : ''}
        </g>`);
      });
      data.labels.forEach(l => {
        const out = level(zClamp(l.z)).out;
        const on = sel && sel.type === 'label' && sel.id === l.id;
        out.push(`<text data-label="${esc(l.id)}" class="bm-label${on ? ' is-sel' : ''}" x="${l.x * cell + cell / 2}" y="${l.y * cell + cell / 2}" dominant-baseline="central" text-anchor="middle">${esc(String(l.text || '').trim() || 'Label')}</text>`);
      });
      }
      visibleTokens().forEach(t => {
        let p = posOf(t, data.playerPos);
        if (drag && drag.kind === 'token' && drag.id === t.id) p = drag.at;
        const L = level(groundAt(data, p) + elevOf(t, data)), out = L.out, bars = L.bars;
        const info = o.tokenInfo(t) || {};
        const cx = p.x * cell + cell / 2, cy = p.y * cell + cell / 2, r = cell * .47;
        const col = tokenColor(t, info);
        const on = sel && sel.type === 'token' && sel.id === t.id;
        const name = String(t.label || '').trim() || info.name || (t.kind === 'pc' ? 'Character' : t.kind === 'npc' ? 'NPC' : 'Token');
        let pct = null;
        if (Number(info.hpMax) > 0) pct = Math.max(0, Math.min(1, (Number(info.hp) || 0) / Number(info.hpMax)));
        else if (info.hpState && info.hpState in STATE_PCT) pct = STATE_PCT[info.hpState];
        if (pct !== null) pct = shownPct(t.id, pct, Number(info.hpMax) || 0);   // held until an attack's animation has played
        const down = pct === 0;
        out.push(`<g data-token="${esc(t.id)}" role="img" aria-label="${esc(name)}${Number(info.hpMax) > 0 ? ` · ${Number(info.hp) || 0}/${Number(info.hpMax)} HP` : ''}${t.hidden ? ' · hidden from players' : ''}" class="bm-token${on ? ' is-sel' : ''}${t.hidden ? ' is-hidden' : ''}${info.mine ? ' is-mine' : ''}${down ? ' is-down' : ''}${o.canMove(t) ? ' can-move' : ''}${tool === 'target' && o.canTarget(t) ? ' can-target' : ''}">
          ${on ? shapeSvg(t.shape || defaultShape(t.kind), cx, cy, r + 2, 'class="bm-ring"') : ''}
          ${shapeSvg(t.shape || defaultShape(t.kind), cx, cy, r, `fill="${col}" class="bm-tok-body${col === COLORS.black ? ' is-black' : ''}"`)}
          <text x="${cx}" y="${cy}" class="bm-tok-text" dominant-baseline="central" text-anchor="middle" font-size="${Math.max(9, cell * .36)}">${esc(initials(name))}</text>
        </g>`);
        if (pct !== null) bars.push(hpBar(p.x, p.y, pct));
        // on fire: a small flame at the token's top right
        if (data.burning && data.burning[t.id] && data.burning[t.id].on === true) {
          const fx = p.x * cell + cell * .82, fy = p.y * cell + cell * .2, k = Math.max(5, cell * .2);
          bars.push(`<path data-burning="${esc(t.id)}" class="fill-netred-crimson stroke-white [stroke-width:1]" d="M ${fx} ${fy - k} C ${fx + k * .9} ${fy - k * .2} ${fx + k * .7} ${fy + k * .8} ${fx} ${fy + k * .8} C ${fx - k * .7} ${fy + k * .8} ${fx - k * .9} ${fy} ${fx - k * .2} ${fy - k * .4} C ${fx - k * .1} ${fy - k * .1} ${fx + k * .1} ${fy - k * .5} ${fx} ${fy - k} Z"><title>On fire</title></path>`);
        }
        // off the ground (climbing, a drone): a small black tag at the top left with the height above it
        const up = elevOf(t, data);
        if (up > 0) {
          const w = Math.max(22, cell * .7), h = Math.max(11, cell * .36), x = (p.x + 1) * cell - w * .55, y = p.y * cell - h * .2;   // on the top right corner, clear of the initials
          bars.push(`<g data-elev="${esc(t.id)}" class="pointer-events-none"><title>${up} m above the ground</title><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" class="fill-[#111111] stroke-white [stroke-width:1.5]"/>`
            + `<text x="${(x + w / 2).toFixed(1)}" y="${(y + h / 2 + .5).toFixed(1)}" dominant-baseline="central" text-anchor="middle" font-size="${(h * .68).toFixed(1)}" class="fill-white font-mono font-black">+${up}M</text></g>`);
        }
        // conditions: a row of small squares along the token's foot (black Prone, grey Unconscious, red: injuries that last a minute)
        const cd = tokenConditions(data, t.id), marks = [];
        if (cd.prone) marks.push(['P', 'fill-[#111111]', 'Prone']);
        if (cd.unconscious) marks.push(['U', 'fill-[#6b6b75]', 'Unconscious']);
        if (cd.suppressed) marks.push(['S', 'fill-[#111111]', 'Suppressed: their next move goes to getting into cover']);
        if (grappleHeld(data, t.id)) marks.push(['G', 'fill-[#111111]', 'Grappling']);
        if (grappleHolder(data, t.id)) marks.push(['H', 'fill-[#6b6b75]', 'Held in a Grapple']);
        const timed = cd.timed.filter(x => x.injuryId !== 'tarot_justice');
        if (timed.length) marks.push([String(timed.length), 'fill-netred-crimson', `${timed.map(x => x.name || x.injuryId).join(', ')} (1 minute)`]);
        // Night City Tarot on the map: The Empress's crits waiting on them, Justice, a weapon stuck in someone, one destroyed
        const emp = empressOn(data, t.id);
        if (emp) marks.push(['III', 'fill-netred-crimson', `The Empress: ${emp} more hit${emp === 1 ? ' is a Critical Injury' : 's are Critical Injuries'}`]);
        if (cd.timed.some(x => x.injuryId === 'tarot_justice')) marks.push(['J', 'fill-netred-crimson', 'Justice: −5 to Evasion against melee, no dodging ranged attacks (1 minute)']);
        const stuck = data.dropped && data.dropped[t.id] && data.dropped[t.id].on === true && data.dropped[t.id].stuck ? data.dropped[t.id] : null;
        if (stuck) marks.push(['D', 'fill-[#111111]', `${stuck.name || 'Weapon'} stuck in ${stuck.stuck}`]);
        const broke = brokenOf(data, t.id);
        if (broke.length) marks.push(['X', 'fill-[#6b6b75]', broke.map(b => `${b.name || 'Weapon'} destroyed`).join(', ')]);
        if (marks.length) {
          const s = Math.max(10, cell * .42), gap = 2, y = p.y * cell + cell - s * .6;
          let x = p.x * cell + cell / 2 - (marks.length * s + (marks.length - 1) * gap) / 2;
          bars.push(`<g data-conditions="${esc(t.id)}" class="pointer-events-none">${marks.map(([txt, cls, title]) => {
            const g = `<g><title>${esc(title)}</title><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" class="${cls} stroke-white [stroke-width:1.5]"/>`
              + `<text x="${(x + s / 2).toFixed(1)}" y="${(y + s / 2 + .5).toFixed(1)}" dominant-baseline="central" text-anchor="middle" font-size="${(s * .58).toFixed(1)}" class="fill-white font-mono font-black">${esc(txt)}</text></g>`;
            x += s + gap; return g;
          }).join('')}</g>`);
        }
      });
      // each height in turn, its bars over its own tokens (a bar is never hidden under a token beside it)
      [...levels.keys()].sort((a, b) => a - b).forEach(z => {
        const L = levels.get(z), op = levelOpacity(z, vz);
        out.push(`<g data-level="${z}" class="bm-level"${op < 1 ? ` opacity="${op}"` : ''}>${L.out.join('')}${L.bars.join('')}</g>`);
      });
      // smoke clouds: a grey haze over their 5 x 5 squares (cut at the map's edge), dimmed like the level they sit on
      smokeClouds(data).forEach(c => {
        const x0 = Math.max(0, c.x - SMOKE_REACH), y0 = Math.max(0, c.y - SMOKE_REACH), x1 = Math.min(data.cols, c.x + SMOKE_REACH + 1), y1 = Math.min(data.rows, c.y + SMOKE_REACH + 1);
        if (x1 <= x0 || y1 <= y0) return;
        const op = levelOpacity(c.z, vz), tw = Math.max(40, cell * 1.5), th = Math.max(12, cell * .36);
        out.push(`<g data-smoke="${esc(c.id)}" class="pointer-events-none"${op < 1 ? ` opacity="${op}"` : ''}><title>Smoke: −4 to attacks into, out of or through it (1 minute)</title>`
          + `<rect x="${x0 * cell}" y="${y0 * cell}" width="${(x1 - x0) * cell}" height="${(y1 - y0) * cell}" class="fill-[#6b6b75] [fill-opacity:.42] stroke-[#3f3f46] [stroke-width:2] [stroke-dasharray:6_4]"/>`
          + `<rect x="${x0 * cell + 3}" y="${y0 * cell + 3}" width="${tw.toFixed(1)}" height="${th.toFixed(1)}" class="fill-[#3f3f46]"/>`
          + `<text x="${(x0 * cell + 3 + tw / 2).toFixed(1)}" y="${(y0 * cell + 3 + th / 2 + .5).toFixed(1)}" dominant-baseline="central" text-anchor="middle" font-size="${(th * .66).toFixed(1)}" class="fill-white font-mono font-black">SMOKE</text></g>`);
      });
      if (drag && drag.kind === 'rect') {
        const a = drag.a, b = drag.b, x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
        out.push(`<rect class="bm-preview" x="${x * cell + 2}" y="${y * cell + 2}" width="${(Math.abs(a.x - b.x) + 1) * cell - 4}" height="${(Math.abs(a.y - b.y) + 1) * cell - 4}"/>`);
      }
      const rl = ruler;
      if (rl) {
        const d = distance(rl.a, rl.b);
        const x1 = rl.a.x * cell + cell / 2, y1 = rl.a.y * cell + cell / 2, x2 = rl.b.x * cell + cell / 2, y2 = rl.b.y * cell + cell / 2;
        const tx = Math.min(W - 60, Math.max(4, x2 + 10)), ty = Math.max(14, y2 - 10);
        out.push(`<g class="bm-ruler"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><circle cx="${x1}" cy="${y1}" r="3"/><circle cx="${x2}" cy="${y2}" r="3"/>
          <rect x="${tx - 4}" y="${ty - 12}" width="${String(`${d} sq · ${d * 2} m`).length * 7 + 8}" height="17" class="bm-ruler-box"/><text x="${tx}" y="${ty}">${d} sq · ${d * 2} m</text></g>`);
      }
      out.push(`<g class="bm-fx pointer-events-none" aria-hidden="true">${fxNow()}</g>`);
      out.push(`<g class="bm-aim pointer-events-none">${aimSvg()}</g>`);
      svg.innerHTML = out.join('');
      svg.dataset.tool = tool;
    }
    // the aim line: shooter to the square under the pointer, stopped where a wall or cover blocks it (an X marks the spot)
    function aimSvg() {
      if (!aim || (aim.from.x === aim.to.x && aim.from.y === aim.to.y)) return '';
      if (aim.area) return areaSvg();
      const c = p => [p.x * cell + cell / 2, p.y * cell + cell / 2];
      const [x1, y1] = c(aim.from), [x2, y2] = c(aim.to), blk = losBlock(data, aim.from, aim.to);
      const t = blk ? blk.t : 1, ex = x1 + (x2 - x1) * t, ey = y1 + (y2 - y1) * t, r = Math.max(4, cell * .18);
      return `<line x1="${x1}" y1="${y1}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" class="stroke-netred-crimson [stroke-width:2.5] [stroke-dasharray:7_5] [stroke-linecap:round]"/>
        <circle cx="${x1}" cy="${y1}" r="3" class="fill-netred-crimson"/>
        ${blk ? `<path d="M ${ex - r} ${ey - r} L ${ex + r} ${ey + r} M ${ex + r} ${ey - r} L ${ex - r} ${ey + r}" class="stroke-netred-crimson [stroke-width:3] [stroke-linecap:round]"/>`
              : `<circle cx="${x2}" cy="${y2}" r="${Math.max(3, cell * .12)}" class="fill-none stroke-netred-crimson [stroke-width:2]"/>`}`;
    }

    // shells: a cone from the shooter over the 3 x 3 squares it covers; explosives: the aim line, then the 5 x 5 blast field
    function areaSvg() {
      const A = areaOf(data, aim.area, aim.from, aim.to, aim.shooterId);
      const sq = q => `<rect x="${q.x * cell + 1}" y="${q.y * cell + 1}" width="${cell - 2}" height="${cell - 2}" class="${q.clear ? 'fill-netred-crimson [fill-opacity:.18]' : 'fill-none stroke-netred-crimson [stroke-width:1] [stroke-dasharray:3_3]'}"/>`;
      let out = A.cells.map(sq).join('');
      if (aim.area === 'shell') {
        const [dx, dy] = A.dir, f = aim.from, cx = f.x * cell + cell / 2, cy = f.y * cell + cell / 2;
        // the block's corners; the cone fans from the shooter to its far edge
        const x0 = dx > 0 ? f.x + 1 : dx < 0 ? f.x - 3 : f.x - 1, y0 = dy > 0 ? f.y + 1 : dy < 0 ? f.y - 3 : f.y - 1;
        let corners = [[x0, y0], [x0 + 3, y0], [x0 + 3, y0 + 3], [x0, y0 + 3]].map(([x, y]) => [x * cell, y * cell]);
        // a diagonal block touches the shooter at one corner: leave that one out; then fan across in angle order (symmetric either way)
        if (dx && dy) { const near = corners.reduce((b, p, i) => (Math.hypot(p[0] - cx, p[1] - cy) < Math.hypot(corners[b][0] - cx, corners[b][1] - cy) ? i : b), 0); corners = corners.filter((_, i) => i !== near); }
        const face = Math.atan2(dy, dx), rel = p => { let r = Math.atan2(p[1] - cy, p[0] - cx) - face; while (r <= -Math.PI) r += 2 * Math.PI; while (r > Math.PI) r -= 2 * Math.PI; return r; };
        const pts = [[cx, cy], ...corners.sort((p, q) => rel(p) - rel(q))];
        out += `<polygon points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" class="fill-netred-crimson [fill-opacity:.08] stroke-netred-crimson [stroke-width:2] [stroke-dasharray:7_5] [stroke-linejoin:round]"/>
          <circle cx="${cx}" cy="${cy}" r="3" class="fill-netred-crimson"/>`;
      } else {
        const [x1, y1] = [aim.from.x * cell + cell / 2, aim.from.y * cell + cell / 2], [x2, y2] = [aim.to.x * cell + cell / 2, aim.to.y * cell + cell / 2];
        const blk = losBlock(data, aim.from, aim.to), t = blk ? blk.t : 1, ex = x1 + (x2 - x1) * t, ey = y1 + (y2 - y1) * t, r = Math.max(4, cell * .18);
        out = blk ? '' : out + `<rect x="${(aim.to.x - 2) * cell}" y="${(aim.to.y - 2) * cell}" width="${cell * 5}" height="${cell * 5}" class="fill-none stroke-netred-crimson [stroke-width:2]"/>
          <rect x="${aim.to.x * cell + 2}" y="${aim.to.y * cell + 2}" width="${cell - 4}" height="${cell - 4}" class="fill-none stroke-netred-crimson [stroke-width:2.5]"/>`;
        out += `<line x1="${x1}" y1="${y1}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" class="stroke-netred-crimson [stroke-width:2.5] [stroke-dasharray:7_5] [stroke-linecap:round]"/><circle cx="${x1}" cy="${y1}" r="3" class="fill-netred-crimson"/>
          ${blk ? `<path d="M ${ex - r} ${ey - r} L ${ex + r} ${ey + r} M ${ex + r} ${ey - r} L ${ex - r} ${ey + r}" class="stroke-netred-crimson [stroke-width:3] [stroke-linecap:round]"/>` : ''}`;
      }
      // whoever's caught gets a ring
      A.tokens.forEach(t => { const p = posOf(t, data.playerPos); out += `<circle cx="${p.x * cell + cell / 2}" cy="${p.y * cell + cell / 2}" r="${cell * .54}" class="fill-none stroke-netred-crimson [stroke-width:2.5]"/>`; });
      return out;
    }
    function select(next) {
      sel = next;
      o.onSelect(sel);
      render();
    }
    function paint(p) {
      if (!inside(p)) return;
      const k = `${p.x},${p.y}`;
      if (tool === 'height') {
        // raise or lower the ground here to the height being painted (0: back to flat)
        const h = zClamp(o.paintHeight ? o.paintHeight() : 2);
        if ((data.heights[k] || 0) !== h) { if (h) data.heights[k] = h; else delete data.heights[k]; drag.changed = true; }
        return;
      }
      // walls and cover go in at the view height (no note needed when that's the ground there)
      const vz = viewZ(), base = vz == null || vz === groundAt(data, p) ? null : vz;
      if ((data.cellZ[k] ?? null) !== base) { if (base == null) delete data.cellZ[k]; else data.cellZ[k] = base; drag.changed = true; }
      if (data.cells[k] !== tool) {
        data.cells[k] = tool; drag.changed = true;
        // new cover is a new piece, whole: the old square's damage belongs to the old piece's id
        if (tool === 'cover') { data.coverHp[k] = { id: uid('cv') }; delete data.coverDmg[k]; }
        else delete data.coverHp[k];
      }
    }
    // drag the map around inside its scroll box
    const startPan = (e, deselect) => { drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, sl: scroller.scrollLeft, st: scroller.scrollTop, moved: false, deselect }; };
    svg.addEventListener('pointerdown', e => {
      if (e.button === 1) { startPan(e, false); try { svg.setPointerCapture(e.pointerId); } catch (_) { /* fine */ } e.preventDefault(); return; }
      if (e.button !== 0) return;
      // pointerdown is cancelled below (no text selection while dragging), so let go of any focused field here
      if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();
      const p = cellAt(e);
      const tokEl = e.target.closest('[data-token]'), shapeEl = e.target.closest('[data-shape]'), labelEl = e.target.closest('[data-label]');
      if (tool !== 'ruler') ruler = null;
      if (tool === 'target' && o.areaAim && o.areaAim()) {
        if (inside(p)) o.onTargetArea(p);   // an area attack: the square clicked sets its facing (shells) or its centre
        return;
      }
      if (tool === 'target') {
        // aiming: a click on a token (or a cover square) that can be targeted picks it; anything else is ignored
        const t = tokEl && byId(data.tokens, tokEl.dataset.token);
        if (t) { if (o.canTarget(t)) o.onTarget(t); return; }
        const k = `${p.x},${p.y}`;
        if (inside(p) && data.cells[k] === 'cover') { const c = coverState(data, k); if (!c.destroyed && o.canTargetCell(k, c)) { o.onTargetCell(k, c); return; } }
        startPan(e, false);   // anything else: drag the map
        try { svg.setPointerCapture(e.pointerId); } catch (_) { /* fine */ }
        e.preventDefault();
        return;
      }
      if (tool === 'ruler') {
        ruler = { a: clampCell(p), b: clampCell(p) };
        drag = { kind: 'ruler' };
      } else if (tool === 'select') {
        let picked = false;   // this press selected something
        if (tokEl) {
          const t = byId(data.tokens, tokEl.dataset.token);
          if (o.editable || (t && o.canMove(t))) { select({ type: 'token', id: t.id }); picked = true; }
          if (t && o.canMove(t) && (o.editable || !grappleHolder(data, t.id))) drag = { kind: 'token', id: t.id, from: posOf(t, data.playerPos), at: posOf(t, data.playerPos), off: { x: p.x - posOf(t, data.playerPos).x, y: p.y - posOf(t, data.playerPos).y } };
        } else if (o.editable && labelEl) {
          const l = byId(data.labels, labelEl.dataset.label);
          select({ type: 'label', id: l.id }); picked = true;
          drag = { kind: 'label', id: l.id, start: p, orig: { x: l.x, y: l.y } };
        } else if (o.editable && shapeEl) {
          const s = byId(data.shapes, shapeEl.dataset.shape);
          select({ type: 'shape', id: s.id }); picked = true;
          drag = { kind: 'shape', id: s.id, start: p, orig: { x: s.x, y: s.y } };
        } else if (o.editable && inside(p) && data.cells[`${p.x},${p.y}`] === 'cover') {
          select({ type: 'cell', id: `${p.x},${p.y}` }); picked = true;   // a cover square: its material and HP in the side panel
        }
        // nothing to pick up here: drag the map (a plain click still clears the selection)
        if (!drag) startPan(e, !picked && !tokEl);
      } else if (!o.editable) {
        return;
      } else if (tool === 'wall' || tool === 'cover' || tool === 'height') {
        drag = { kind: 'paint', changed: false };
        paint(p);
      } else if (tool === 'rect') {
        drag = { kind: 'rect', a: clampCell(p), b: clampCell(p) };
      } else if (tool === 'label') {
        if (!inside(p)) return;
        const l = { id: uid('lb'), x: p.x, y: p.y, text: 'Label', z: viewZ() || 0 };
        data.labels.push(l);
        o.onChange('edit');
        tool = 'select';
        o.onTool && o.onTool(tool);
        select({ type: 'label', id: l.id });
        return;
      }
      if (drag) { try { svg.setPointerCapture(e.pointerId); } catch (_) { /* fine */ } }
      render();
      e.preventDefault();
    });
    svg.addEventListener('pointermove', e => {
      if (!drag) return;
      if (drag.kind === 'pan') {
        const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;   // a click, so far
        drag.moved = true; svg.classList.add('cursor-grabbing');
        scroller.scrollLeft = drag.sl - dx; scroller.scrollTop = drag.st - dy;
        return;
      }
      const p = cellAt(e);
      if (drag.kind === 'ruler') { ruler.b = clampCell(p); render(); return; }
      if (drag.kind === 'paint') { const before = drag.changed; paint(p); if (drag.changed !== before || drag.changed) render(); return; }
      if (drag.kind === 'rect') { drag.b = clampCell(p); render(); return; }
      if (drag.kind === 'token') {
        const at = clampCell({ x: p.x - drag.off.x, y: p.y - drag.off.y });
        if (at.x !== drag.at.x || at.y !== drag.at.y) { drag.at = at; render(); }
        return;
      }
      if (drag.kind === 'label' || drag.kind === 'shape') {
        const list = drag.kind === 'label' ? data.labels : data.shapes;
        const it = byId(list, drag.id); if (!it) return;
        const w = drag.kind === 'shape' ? Math.max(1, it.w) : 1, h = drag.kind === 'shape' ? Math.max(1, it.h) : 1;
        const nx = Math.min(data.cols - w, Math.max(0, drag.orig.x + p.x - drag.start.x));
        const ny = Math.min(data.rows - h, Math.max(0, drag.orig.y + p.y - drag.start.y));
        if (nx !== it.x || ny !== it.y) { it.x = nx; it.y = ny; drag.moved = true; render(); }
      }
    });
    const finish = () => {
      const d = drag; drag = null;
      if (!d) return;
      if (d.kind === 'pan') { svg.classList.remove('cursor-grabbing'); if (!d.moved && d.deselect && sel) select(null); return; }
      if (d.kind === 'paint' && d.changed) o.onChange('edit');
      else if ((d.kind === 'label' || d.kind === 'shape') && d.moved) o.onChange('edit');
      else if (d.kind === 'rect') {
        const x = Math.min(d.a.x, d.b.x), y = Math.min(d.a.y, d.b.y), w = Math.abs(d.a.x - d.b.x) + 1, h = Math.abs(d.a.y - d.b.y) + 1;
        if (w > 1 || h > 1) {
          const s = { id: uid('sh'), x, y, w, h, color: 'black', text: '', z: viewZ() || 0 };
          data.shapes.push(s);
          o.onChange('edit');
          tool = 'select'; o.onTool && o.onTool(tool);
          select({ type: 'shape', id: s.id });
          return;
        }
      } else if (d.kind === 'token' && (d.at.x !== d.from.x || d.at.y !== d.from.y)) {
        const t = byId(data.tokens, d.id);
        if (t) {
          if (!o.editable && data.cells[`${d.at.x},${d.at.y}`] === 'wall') { render(); return; }
          // whoever they hold comes along, the same step (kept on the map and off walls; the server does the same for players)
          const heldId = grappleHeld(data, t.id), h = heldId && byId(data.tokens, heldId);
          const hp = h && posOf(h, data.playerPos), hx = h && Math.max(0, Math.min(data.cols - 1, hp.x + d.at.x - d.from.x)), hy = h && Math.max(0, Math.min(data.rows - 1, hp.y + d.at.y - d.from.y));
          const hto = h && (data.cells[`${hx},${hy}`] === 'wall' || (hx === d.at.x && hy === d.at.y) ? d.from : { x: hx, y: hy });
          if (o.editable) {
            t.x = d.at.x; t.y = d.at.y; t.at = Date.now();
            if (h) { h.x = hto.x; h.y = hto.y; h.at = Date.now(); }
            o.onChange('move');
          } else {
            const prev = data.playerPos[t.id]; data.playerPos[t.id] = { x: d.at.x, y: d.at.y, at: Date.now() + 1e12 };
            if (h) { if (h.kind === 'pc') data.playerPos[h.id] = { x: hto.x, y: hto.y, at: Date.now() + 1e12 }; else { h.x = hto.x; h.y = hto.y; h.at = Date.now() + 1e12; } }
            o.onMove(t, d.at.x, d.at.y, prev);
          }
        }
      }
      render();
    };
    svg.addEventListener('pointerup', finish);
    svg.addEventListener('pointercancel', finish);
    // right click erases what's under the pointer: a token, then a label, an area, a wall or cover square
    function eraseAt(e) {
      const tokEl = e.target.closest('[data-token]'), labelEl = e.target.closest('[data-label]'), shapeEl = e.target.closest('[data-shape]');
      const p = cellAt(e), k = `${p.x},${p.y}`;
      let gone = null;
      if (tokEl) { gone = { type: 'token', id: tokEl.dataset.token }; data.tokens = data.tokens.filter(t => t.id !== gone.id); delete data.playerPos[gone.id]; }
      else if (labelEl) { gone = { type: 'label', id: labelEl.dataset.label }; data.labels = data.labels.filter(l => l.id !== gone.id); }
      else if (shapeEl) { gone = { type: 'shape', id: shapeEl.dataset.shape }; data.shapes = data.shapes.filter(x => x.id !== gone.id); }
      else if (inside(p) && data.cells[k]) { gone = { type: 'cell', id: k }; delete data.cells[k]; delete data.coverHp[k]; delete data.cellZ[k]; }
      else if (inside(p) && data.heights[k]) { gone = { type: 'height', id: k }; delete data.heights[k]; }   // raised ground back to flat
      if (!gone) return false;
      if (sel && sel.type === gone.type && sel.id === gone.id) { sel = null; o.onSelect(null); }
      return true;
    }
    svg.addEventListener('contextmenu', e => {
      if (!o.editable || tool === 'target' || drag) return;
      e.preventDefault();
      if (eraseAt(e)) { render(); o.onChange('edit'); }
    });

    return {
      el: host,
      renderView() { render(); },
      setData(d) { data = normalize(d || {}); if (sel && !(sel.type === 'cell' ? data.cells[sel.id] === 'cover' : byId(sel.type === 'token' ? data.tokens : sel.type === 'shape' ? data.shapes : data.labels, sel.id))) { sel = null; o.onSelect(null); } if (!drag) render(); },
      data: () => data,
      cellAt,   // the square under a pointer event
      render() { if (!drag) render(); },
      busy: () => Boolean(drag),
      setTool(t) { tool = t; if (t !== 'ruler') ruler = null; render(); },
      tool: () => tool,
      selected: () => sel,
      select,
      clearRuler() { ruler = null; render(); },
      // the aim line (null clears it); only its own layer is redrawn
      setAim(next) {
        const same = (aim && next && aim.area === next.area && aim.from.x === next.from.x && aim.from.y === next.from.y && aim.to.x === next.to.x && aim.to.y === next.to.y) || (!aim && !next);
        aim = next; if (same) return;
        const g = svg.querySelector('.bm-aim'); if (g) g.innerHTML = aimSvg(); else render();
      },
      zoom(step) { cell = Math.min(64, Math.max(16, cell + step * 8)); render(); return cell; },
      // play an attack's animation (only its own layer is redrawn); it clears itself when it's done
      playFx(f) {
        if (fxList.some(x => x.id === f.id)) return;
        fxList.push(Object.assign({ start: Date.now() }, f));
        const g = svg.querySelector('.bm-fx'); if (g) g.innerHTML = fxNow(); else render();
        setTimeout(() => { const g2 = svg.querySelector('.bm-fx'); if (g2) g2.innerHTML = fxNow(); }, FX_LEN + 50);
      },
      cellSize: () => cell,
      deleteSelected() {
        if (!sel || !o.editable) return false;
        if (sel.type === 'cell') { delete data.cells[sel.id]; delete data.coverHp[sel.id]; delete data.cellZ[sel.id]; select(null); o.onChange('edit'); return true; }
        const key = sel.type === 'token' ? 'tokens' : sel.type === 'shape' ? 'shapes' : 'labels';
        data[key] = data[key].filter(x => x.id !== sel.id);
        if (sel.type === 'token') delete data.playerPos[sel.id];
        select(null);
        o.onChange('edit');
        return true;
      },
      // first free square near the middle of what's on screen
      freeCell() {
        const taken = new Set(data.tokens.map(t => { const p = posOf(t, data.playerPos); return `${p.x},${p.y}`; }));
        const cx = Math.floor((scroller.scrollLeft + scroller.clientWidth / 2) / cell), cy = Math.floor((scroller.scrollTop + scroller.clientHeight / 2) / cell);
        for (let r = 0; r < Math.max(data.cols, data.rows); r++) {
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const p = { x: cx + dx, y: cy + dy };
            if (inside(p) && !taken.has(`${p.x},${p.y}`) && data.cells[`${p.x},${p.y}`] !== 'wall') return p;
          }
        }
        return { x: 0, y: 0 };
      }
    };
  }
  return { create, normalize, FX_LEN, posOf, distance, losBlock, smokeOnLine, grappleHolder, grappleHeld, smokeClouds, SMOKE_REACH, areaOf, dirTo, groundAt, cellBase, elevOf, eyeOf, dist3, levelOpacity, COLORS, SHAPES, defaultShape, uid, initials, COVER_TYPES, COVER_DEFAULT, coverState, coverId };
})();

// ---- The map weapon card (the same in both portals) ----
// act: { tokenId, index, waiting, choices } for a weapon this viewer fires (their character's, or the GM's NPC),
// which gets the mode tabs, the ammo select, HEAD / FIRE / RELOAD; without it the card is read-only
// the ammo in a weapon card's magazine: { caliber, type } (a character's comes as 'Caliber|Type', an NPC's as the type)
function cardLoaded(w, act) {
  const l = act && act.choices && act.choices.loaded ? String(act.choices.loaded) : '';
  if (l.includes('|')) { const [caliber, type] = l.split('|'); return { caliber, type }; }
  return { caliber: (w && w.caliber) || null, type: l || (w && w.loaded) || null };
}
// shotgun shells fire at an area in front; grenades and rockets at a square
const mapAreaKind = ld => ld && ld.caliber === 'Shotgun Shell' ? 'shell' : ld && (ld.caliber === 'Grenade' || ld.caliber === 'Rocket') ? 'blast' : null;
function mapWeaponHtml(w, act, none) {
  if (!w) return `<p class="bm-weapon-none">${escapeHtml(none || 'No weapons on the sheet.')}</p>`;
  const off = app.cached || app.ammoBusy ? 'disabled' : '';
  const tid = act ? escapeHtml(act.tokenId) : '';
  const aiming = !!(act && app.aim && app.aim.tokenId === act.tokenId && app.aim.index === act.index);
  // one shot at a time: FIRE waits while the last one is still with the defender
  const waiting = !!(act && act.waiting);
  const stat = (label, v) => `<div class="bm-weapon-stat"><span>${label}</span><b>${escapeHtml(String(v || '\u2014'))}</b></div>`;
  const modes = Array.isArray(w.modes) && w.modes.length > 1 ? w.modes : [];
  // aimed head shots: a single shot that rolls damage (not autofire, not suppressive)
  const ld = cardLoaded(w, act), loadedType = ld.type;
  // no head shots: Explosive ammo, and area attacks (shells, grenades, rockets)
  const noAim = !!(loadedType && window.CPCombat.ammoInfo(loadedType)?.rules.noAimed) || !!mapAreaKind(ld);
  const mv = act ? mapPickedMove(act.tokenId, act.index, w) : null;
  // a Special Move: a strike may go at the head (Bone Breaking, Pressure Point) or always does (Knockout Punch); a rolled move never
  const canAim = mv ? !!mv.canHead : !w.auto && mapHasDamage(w) && !noAim;
  // the Aimed Shot picked: HEAD, LEG or ITEM (a strike move: the head only)
  const aimAt = !act ? null : mv && mv.head ? 'head' : canAim && (!mv || app.aimAt === 'head') ? app.aimAt || null : null;
  const atk = aimAt ? (n => `${n >= 0 ? '+' : ''}${n}`)((parseInt(w.atk, 10) || 0) - (aimAt === 'head' && mv && mv.headAtk ? mv.headAtk : 8)) : w.atk;
  const aimTab = (k, label, title) => `<button type="button" class="wpn-tab ${aimAt === k ? 'btn-red' : 'btn-outline'} px-2.5 py-[3px] text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" aria-pressed="${aimAt === k}" onclick="mapAim('${k}')" title="${title}"
      ${canAim && !(mv && mv.head) && (!mv || k === 'head') && !off && !waiting && !aiming ? '' : 'disabled'}>${label}</button>`;
  const fireLabel = mv && !mv.strike ? 'ROLL MOVE' : w.melee ? 'ATTACK' : 'FIRE';
  // a bow or crossbow: no magazine (no MAG count, no RELOAD), each shot takes an arrow of the picked type
  const noMag = !w.melee && w.table === 'Bow' && !w.mag;
  return `<div class="bm-weapon">
      <div class="bm-weapon-name">${escapeHtml(w.name || 'Weapon')}${w.mode && !(act && modes.length) ? ` <em>${escapeHtml(w.mode)}</em>` : ''}</div>
      ${w.skill ? `<div class="bm-weapon-skill">${escapeHtml(w.skill)}</div>` : ''}
      ${act && modes.length ? `<div class="wpn-tabs mb-2" role="group" aria-label="Firing mode">${modes.map((md, k) =>
        `<button type="button" class="wpn-tab ${k === (w.modeIdx || 0) ? 'btn-red' : 'btn-outline'} px-2.5 py-[3px] text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" aria-pressed="${k === (w.modeIdx || 0)}" onclick="mapWeaponMode('${tid}', ${act.index}, ${k})" ${off || (aiming || waiting ? 'disabled' : '')}>${escapeHtml(md.label || `Mode ${k + 1}`)}</button>`).join('')}</div>` : ''}
      <div class="bm-weapon-stats">${stat('ATK', atk)}${stat(w.auto && w.mult ? `DMG ×${w.mult}` : 'DMG', w.dmg)}${stat('ROF', w.rof)}${w.melee ? stat('REACH', `${w.reach || 2} M`) : noMag ? '' : stat('MAG', w.mag)}</div>
      ${act && mapDroppedHere(act) ? `<div class="flex items-center justify-between gap-1.5 mt-2"><span class="text-[11px] font-black uppercase text-netred-crimson">${mapDroppedHere(act).stuck ? `STUCK IN ${escapeHtml(String(mapDroppedHere(act).stuck).toUpperCase())}` : 'ON THE FLOOR'}</span>
        <button type="button" class="btn-outline px-2 py-[3px] text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapCondition('${tid}', 'clear', 'dropped')" ${off}>${mapDroppedHere(act).stuck ? 'PULL OUT' : 'PICK UP'}</button></div>` : ''}
      ${act && mapBrokenHere(act) ? `<div class="mt-2 text-[11px] font-black uppercase text-netred-crimson">DESTROYED</div>` : ''}
      ${act && w.ammo === true && act.choices ? mapAmmoSelectHtml(act, aiming || waiting) : ''}
      ${act && w.melee === 'martial' && Array.isArray(w.moves) && w.moves.length ? mapMoveSelectHtml(w, act, aiming || waiting) : ''}
      ${act && w.melee === 'grab' ? mapGrabActionsHtml(act, off, aiming, waiting) : ''}
      ${act && (w.ammo === true || w.melee || noMag) && w.melee !== 'grab' ? `<div class="flex items-center gap-1.5 mt-2" role="group" aria-label="Aimed Shot">
        <span class="text-[11px] font-black tracking-[.08em] text-netred-ink">AIM</span>
        <div class="wpn-tabs">${aimTab('head', 'HEAD', 'Aimed Shot at the head: −8, damage through the armour doubled')}${aimTab('leg', 'LEG', 'Aimed Shot at a leg: −8, damage through the armour breaks it')}${aimTab('item', 'ITEM', 'Aimed Shot at what they hold: −8, damage through the armour makes them drop it')}</div>
      </div>
      <div class="grid ${w.melee || noMag ? 'grid-cols-1' : 'grid-cols-[minmax(0,1fr)_auto]'} gap-1.5 mt-2">
        <div class="flex items-stretch gap-0.5 min-w-0" role="group" aria-label="${w.melee ? 'Attack' : 'Fire'}">
          <button type="button" class="btn-red flex-1 min-w-0 disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapWeaponFire('${tid}', ${act.index})" aria-pressed="${aiming}" ${off || (waiting || mapBrokenHere(act) ? 'disabled' : '')}>${aiming ? 'CANCEL' : waiting ? 'WAITING' : fireLabel}</button>
        </div>
        ${w.melee || noMag ? '' : `<button type="button" class="btn-outline px-3 disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapWeaponAmmo('${tid}', ${act.index}, 'reload')" ${off || (aiming ? 'disabled' : '')}>RELOAD</button>`}
      </div>` : ''}
    </div>`;
}
// the weapon card showing was knocked out of their hand (an Aimed Shot at it)
function mapDroppedHere(act) {
  const d = app.bm && app.bm.data(), x = d && d.dropped && d.dropped[act.tokenId];
  return x && x.on === true && x.i === act.index ? x : null;
}
// the weapon card showing was destroyed (The Hierophant)
function mapBrokenHere(act) {
  const d = app.bm && app.bm.data(), x = d && d.broken && d.broken[`${act.tokenId}|${act.index}`];
  return !!(x && x.on === true);
}
// which ammo is in the magazine; picking one swaps it in and fills up. choices: { loaded, opts: [{ k, label }] }
function mapAmmoSelectHtml(act, busy) {
  const c = act.choices, opts = Array.isArray(c.opts) ? c.opts : [];
  const off = app.cached || app.ammoBusy || busy;
  const listed = opts.some(o => o.k === c.loaded);
  return `<label class="f-field mt-2"><span class="f-label">Ammo</span><select class="field-input" aria-label="Ammo to load" onchange="mapWeaponLoad('${escapeHtml(act.tokenId)}', ${act.index}, this.value)" ${off || !opts.length ? 'disabled' : ''}>
      ${listed ? '' : `<option value="" selected disabled>${opts.length ? 'Select ammo...' : 'No ammo in storage'}</option>`}
      ${opts.map(o => `<option value="${escapeHtml(o.k)}" ${o.k === c.loaded ? 'selected' : ''}>${escapeHtml(o.label || o.k)}</option>`).join('')}
    </select></label>`;
}

// a map tool button (MOVE, RULER, WALL...): the same tabs as the weapon card's firing modes
function mapToolButtonHtml(key, label, on, onclick) {
  return `<button type="button" class="wpn-tab ${on ? 'btn-red' : 'btn-outline'} px-2.5 py-[3px] text-[11px]" data-tool="${key}" aria-pressed="${on}" onclick="${onclick}">${label}</button>`;
}

// ---- Firing a map weapon (the same in both portals) ----
// FIRE aims: the next click on another character, NPC or cover square is the target (right click or Escape
// cancels); HEAD aims the next single shot at the head; RELOAD, the ammo select and the mode tabs change the
// magazine. The server rolls and pays for everything. Each portal plugs in its own side with setMapWeaponHost:
//   weapon(tokenId, index)        the weapon card that token fires with (or null)
//   call(tokenId, index, params)  its RPC ({ p_action, p_target, p_aim, p_ammo, p_mode }) -> { data, error }
//   done(tokenId, index, data)    take in the answer (the weapon's new card, a shot, ...)
//   redraw()                      redraw the map's tools and side panel
//   changed(shot)                 something others should hear about changed
let mapWeaponHost = null;
function setMapWeaponHost(host) { mapWeaponHost = host; }
// Martial Arts Special Moves: the one picked on a weapon card (by token and weapon), or null for an ordinary attack
const mapMoves = {};
function mapPickedMove(tokenId, index, w) {
  const name = mapMoves[`${tokenId}:${index}`];
  const m = name && w && Array.isArray(w.moves) ? w.moves.find(x => x.name === name) : null;
  return m && !m.unmet ? m : null;   // a move they no longer qualify for isn't picked
}
function mapPickMove(tokenId, index, name) {
  if (name) mapMoves[`${tokenId}:${index}`] = name; else delete mapMoves[`${tokenId}:${index}`];
  app.aimAt = null;
  if (app.aim) stopMapAim(); else mapWeaponHost.redraw();
}
// ---- The Grab card: HOLD or TAKE, then GRAB someone in reach; holding someone: CHOKE, THROW, HUMAN SHIELD, RELEASE; held: ESCAPE ----
const grabModes = {};   // tokenId -> 'grab' (hold them) | 'take' (what they're holding)
function mapGrabMode(tokenId, mode) { grabModes[tokenId] = mode === 'take' ? 'take' : 'grab'; if (app.aim) stopMapAim(); else mapWeaponHost.redraw(); }
function mapGrabActionsHtml(act, off, aiming, waiting) {
  const d = app.bm ? app.bm.data() : null, tid = escapeHtml(act.tokenId), i = act.index;
  const name = id => { const t = d && d.tokens.find(x => x.id === id); return t ? (mapWeaponHost.tokenName ? mapWeaponHost.tokenName(t) : (t.label || 'them')) : 'them'; };
  const dis = off || waiting ? 'disabled' : '';
  const btn = (cls, act2, label, extra) => `<button type="button" class="${cls} w-full disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapWeaponAmmo('${tid}', ${i}, 'fire', '${act2}')" ${extra || ''} ${dis}>${label}</button>`;
  const heldBy = d && Battlemap.grappleHolder(d, act.tokenId), holding = d && Battlemap.grappleHeld(d, act.tokenId);
  if (heldBy) return `<div class="mt-2 text-[11px] font-black uppercase text-netred-crimson">HELD BY ${escapeHtml(name(heldBy))}</div>
    <div class="grid grid-cols-1 gap-1.5 mt-1.5">${btn('btn-red', 'escape', 'ESCAPE')}</div>`;
  if (holding) {
    const g = d.grapples[act.tokenId] || {};
    return `<div class="mt-2 text-[11px] font-black uppercase text-netred-crimson">HOLDING ${escapeHtml(name(holding))}${g.chokes ? ` <span class="text-netred-muted">· ${g.chokes} OF 3 CHOKES</span>` : ''}</div>
      <div class="grid grid-cols-2 gap-1.5 mt-1.5">${btn('btn-red', 'choke', 'CHOKE')}${btn('btn-red', 'throw', 'THROW')}
        <button type="button" class="${g.shield ? 'btn-red' : 'wpn-tab btn-outline'} w-full text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" aria-pressed="${!!g.shield}" onclick="mapWeaponAmmo('${tid}', ${i}, 'fire', 'shield')" ${dis}>${g.shield ? 'DROP SHIELD' : 'HUMAN SHIELD'}</button>
        ${btn('btn-outline', 'release', 'RELEASE')}</div>`;
  }
  const mode = grabModes[act.tokenId] || 'grab', hand = d && d.inHand && d.inHand[act.tokenId] && d.inHand[act.tokenId].on === true ? d.inHand[act.tokenId] : null;
  const tab = (m, label) => `<button type="button" class="wpn-tab ${mode === m ? 'btn-red' : 'btn-outline'} px-2.5 py-[3px] text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" aria-pressed="${mode === m}" onclick="mapGrabMode('${tid}', '${m}')" ${aiming || dis ? 'disabled' : ''}>${label}</button>`;
  return `<div class="wpn-tabs mt-2" role="group" aria-label="Grab to">${tab('grab', 'HOLD')}${tab('take', 'TAKE ITEM')}</div>
    ${hand ? `<div class="flex items-center justify-between gap-1.5 mt-2"><span class="text-[11px] font-black uppercase text-netred-ink">IN HAND <span class="text-netred-muted">· ${escapeHtml(hand.name || 'Weapon')}${hand.two ? ' · BOTH HANDS' : ''}</span></span>
      <button type="button" class="btn-outline px-2 py-[3px] text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapWeaponAmmo('${tid}', ${i}, 'fire', 'stow')" ${aiming || dis ? 'disabled' : ''}>STOW</button></div>` : ''}
    <div class="grid grid-cols-1 gap-1.5 mt-2"><button type="button" class="btn-red w-full disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapWeaponFire('${tid}', ${i})" aria-pressed="${aiming}" ${off || (waiting ? 'disabled' : '')}>${aiming ? 'CANCEL' : waiting ? 'WAITING' : mode === 'take' ? 'TAKE' : 'GRAB'}</button></div>`;
}
function mapMoveSelectHtml(w, act, busy) {
  const mv = mapPickedMove(act.tokenId, act.index, w), off = app.cached || app.ammoBusy || busy;
  return `<label class="f-field mt-2"><span class="f-label">Special move</span><select class="field-input" aria-label="Special move" onchange="mapPickMove('${escapeHtml(act.tokenId)}', ${act.index}, this.value)" ${off ? 'disabled' : ''}>
      <option value="" ${mv ? '' : 'selected'}>None: a Martial Arts Attack</option>
      ${w.moves.map(m => `<option value="${escapeHtml(m.name)}" ${mv && mv.name === m.name ? 'selected' : ''} ${m.unmet ? 'disabled' : ''}>${escapeHtml(m.name)}${m.unmet ? ` · needs ${escapeHtml(m.unmet)}` : m.strike ? ' · strike' : m.dv != null ? ` · DV ${m.dv}` : ''}</option>`).join('')}
    </select></label>${mv ? `
    <div class="mt-1.5 text-[11px] leading-snug text-netred-muted"><b class="text-netred-ink">NEEDS</b> ${escapeHtml(mv.req)}</div>
    <div class="mt-1 text-[11px] leading-snug text-netred-muted"><b class="text-netred-ink">DOES</b> ${escapeHtml(mv.effect)}</div>
    ${mv.name === 'Five Forms' ? mapFiveFormsHtml(act, off) : ''}` : ''}`;
}
// Five Forms: the form a hit gives now, and the one the next melee hit on them (on a later Turn) gives
const FIVE_FORMS = [['crane', 'Crane'], ['dragon', 'Dragon'], ['leopard', 'Leopard'], ['snake', 'Snake'], ['tiger', 'Tiger']];
const fiveFormPicks = {};
function mapFiveForms(tokenId, index) { const k = `${tokenId}:${index}`; return fiveFormPicks[k] || (fiveFormPicks[k] = ['crane', 'tiger']); }
function mapPickFiveForm(tokenId, index, slot, v) {
  const f = mapFiveForms(tokenId, index); f[slot] = v;
  if (f[0] === f[1]) f[1 - slot] = FIVE_FORMS.map(x => x[0]).find(x => x !== v);
  mapWeaponHost.redraw();
}
function mapFiveFormsHtml(act, off) {
  const f = mapFiveForms(act.tokenId, act.index), tid = escapeHtml(act.tokenId);
  const sel = (slot, label) => `<label class="f-field"><span class="f-label">${label}</span><select class="field-input" aria-label="Five Forms: ${label}" onchange="mapPickFiveForm('${tid}', ${act.index}, ${slot}, this.value)" ${off ? 'disabled' : ''}>
      ${FIVE_FORMS.map(([k, n]) => `<option value="${k}" ${f[slot] === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
  return `<div class="grid grid-cols-2 gap-1.5 mt-2">${sel(0, 'On this hit')}${sel(1, 'On the next')}</div>`;
}
const mapHasDamage = w => /\d+\s*d\s*\d+/i.test(String(w && w.dmg || ''));
// an Autofire weapon's Suppressive mode (the server's is_suppressive): Autofire skill, no damage
const mapIsSuppressive = w => !!w && !w.melee && !w.auto && String(w.skill || '').trim().toLowerCase() === 'autofire' && !mapHasDamage(w);
function mapAim(k) { app.aimAt = app.aimAt === k ? null : k; mapWeaponHost.redraw(); }
function mapWeaponFire(tokenId, index) {
  if (!app.bm || app.cached || app.ammoBusy) return;
  if (app.aim) { stopMapAim(); return; }
  const w = mapWeaponHost.weapon(tokenId, index); if (!w) return;
  if (/^0\//.test(String(w.mag || ''))) { showToast('Magazine empty. Reload first.', true); return; }
  // a Special Move that isn't a strike: rolled now, no target
  const mv = mapPickedMove(tokenId, index, w);
  if (mv && !mv.strike) { mapWeaponAmmo(tokenId, index, 'fire', `move:${mv.name}`); return; }
  // Grab: the next click is who (in reach)
  if (w.melee === 'grab') { app.aim = { tokenId, index, prevTool: app.bm.tool(), area: null }; app.bm.setTool('target'); mapWeaponHost.redraw(); return; }
  // Suppressive Fire: everyone in range rolls to hold their ground (the server finds who); any other mode with no damage: spend the rounds
  if (mapIsSuppressive(w)) { mapWeaponAmmo(tokenId, index, 'fire', 'suppress'); return; }
  if (!mapHasDamage(w)) { mapWeaponAmmo(tokenId, index, 'fire', null); return; }
  app.aim = { tokenId, index, prevTool: app.bm.tool(), area: mapAreaKind(mapWeaponHost.loaded ? mapWeaponHost.loaded(tokenId, index) : null) };
  app.bm.setTool('target');
  mapWeaponHost.redraw();
}
function showAimTip(e) {
  const tip = document.getElementById('aimTip'); if (!tip) return;
  const on = !!(app.aim && e && e.pointerType === 'mouse');
  // the aim line follows the pointer (a touch screen shows none: there's no hover)
  if (app.bm) {
    // melee has no line to draw: it's whoever is in reach
    const shooter = on && !mapWeaponHost.weapon(app.aim.tokenId, app.aim.index)?.melee && app.bm.data().tokens.find(t => t.id === app.aim.tokenId);
    const p = on && (app.aim.place ? placeClamp(app.aim.place, app.bm.cellAt(e)) : app.bm.cellAt(e)), d = app.bm.data();
    const from = shooter && (app.aim.place ? placeAimedAt(app.aim.place) : null) || (shooter && Battlemap.eyeOf(d, shooter));
    // the line runs eyes to eyes, so it stops where height (a roof, cover) really blocks it
    const there = shooter && !app.aim.area && d.tokens.find(t => t.id !== shooter.id && (t.kind === 'pc' || t.kind === 'npc') && !t.hidden && (b => b.x === p.x && b.y === p.y)(Battlemap.posOf(t, d.playerPos)));
    const to = there ? Battlemap.eyeOf(d, there) : p;
    app.bm.setAim(shooter && p.x >= 0 && p.y >= 0 && p.x < d.cols && p.y < d.rows ? { from, to, area: app.aim.area, shooterId: shooter.id } : null);
  }
  tip.classList.toggle('hidden', !on); tip.classList.toggle('flex', on);
  if (on) {
    tip.style.left = `${e.clientX + 16}px`; tip.style.top = `${e.clientY + 18}px`;
    document.getElementById('aimRange').textContent = aimRangeText(e);
    const w = app.aim.place ? null : mapWeaponHost.weapon(app.aim.tokenId, app.aim.index);
    document.getElementById('aimTipAct').textContent = app.aim.place ? 'PLACE' : w && w.melee === 'grab' ? ((grabModes[app.aim.tokenId] || 'grab') === 'take' ? 'TAKE' : 'GRAB') : w && w.melee ? 'ATTACK' : 'FIRE';
  }
}
// distance from the shooter to the square under the pointer, and the DV there (the same tables the server rolls against)
function aimRangeText(e) {
  const bm = app.bm, aim = app.aim; if (!bm || !aim) return '';
  const data = bm.data(), shooter = data.tokens.find(t => t.id === aim.tokenId);
  if (aim.place) {   // a missed explosive: how far from where it was aimed, and who it catches there
    const p = placeClamp(aim.place, bm.cellAt(e)), at = placeAimedAt(aim.place); if (!shooter || !at || p.x < 0 || p.y < 0 || p.x >= data.cols || p.y >= data.rows) return '';
    return `${2 * Battlemap.distance(at, p)} M OFF · ${Battlemap.areaOf(data, 'blast', Battlemap.posOf(shooter, data.playerPos), p, shooter.id).tokens.length} CAUGHT`;
  }
  const w = mapWeaponHost.weapon(aim.tokenId, aim.index); if (!shooter || !w) return '';
  const p = bm.cellAt(e), from = Battlemap.posOf(shooter, data.playerPos);
  if (p.x < 0 || p.y < 0 || p.x >= data.cols || p.y >= data.rows) return '';
  // eyes to eyes: a character or NPC on that square, or the ground there; height counts like a diagonal (a square is 2 m/yds)
  const fe = Battlemap.eyeOf(data, shooter);
  const there = data.tokens.find(t => t.id !== shooter.id && (t.kind === 'pc' || t.kind === 'npc') && !t.hidden && (b => b.x === p.x && b.y === p.y)(Battlemap.posOf(t, data.playerPos)));
  const te = there ? Battlemap.eyeOf(data, there) : { x: p.x, y: p.y, z: Battlemap.groundAt(data, p) + 1 };
  const m = 2 * Battlemap.dist3(fe, te), dz = te.z - fe.z;
  const updown = dz > 0 ? ` · ${dz} M UP` : dz < 0 ? ` · ${-dz} M DOWN` : '';
  const blocked = b => `${m} M${updown} · ${b.kind === 'wall' ? 'NO LINE OF SIGHT' : b.kind === 'terrain' ? 'HIGHER GROUND IN THE WAY' : 'BEHIND COVER'}`;
  // smoke into, out of or through: -4 (not with low-light / IR / UV eyes or an IR scope)
  const smoke = (a, b) => !w.seesSmoke && !w.melee && Battlemap.smokeOnLine(data, a, b) ? ' · SMOKE −4' : '';
  if (aim.area) {
    const A = Battlemap.areaOf(data, aim.area, from, p, shooter.id), caught = `${A.tokens.length} CAUGHT`;
    if (aim.area === 'shell') { const [dx, dy] = Battlemap.dirTo(from, p); return `SHELLS · DV 13${smoke(fe, { x: from.x + 2 * dx, y: from.y + 2 * dy, z: fe.z })} · ${caught}`; }
    const ground = { x: p.x, y: p.y, z: Battlemap.groundAt(data, p) + 1 }, mb = 2 * Battlemap.dist3({ x: fe.x, y: fe.y, z: fe.z - 1 }, { x: p.x, y: p.y, z: ground.z - 1 });
    const b = Battlemap.losBlock(data, fe, ground);
    const ud = ground.z - fe.z > 0 ? ` · ${ground.z - fe.z} M UP` : ground.z - fe.z < 0 ? ` · ${fe.z - ground.z} M DOWN` : '';
    if (b) return `${mb} M${ud} · ${b.kind === 'wall' ? 'NO LINE OF SIGHT' : b.kind === 'terrain' ? 'HIGHER GROUND IN THE WAY' : 'BEHIND COVER'}`;
    const dvb = w.table ? window.CPCombat.singleDv(w.table, mb) : null;
    return dvb == null ? `${mb} M${ud} · ${w.table ? 'OUT OF RANGE' : 'NO RANGE TABLE'}` : `${mb} M${ud} · DV ${dvb}${smoke(fe, ground)} · ${caught}`;
  }
  const blk = Battlemap.losBlock(data, fe, te);
  if (blk) return blocked(blk);
  if (w.melee) { const mv = mapPickedMove(aim.tokenId, aim.index, w), reach = (mv && mv.reach) || w.reach || 2; return m <= reach ? `${m} M${updown} · IN REACH` : `${m} M${updown} · OUT OF REACH`; }
  const C = window.CPCombat;
  if (w.auto ? !w.autoType : !w.table) return `${m} M${updown} · NO RANGE TABLE`;
  const dv = w.auto ? C.autofireDv(w.autoType, m) : C.singleDv(w.table, m);
  return dv == null ? `${m} M${updown} · OUT OF RANGE` : `${m} M${updown} · DV ${dv}${!w.auto && m >= 51 && w.atkFar ? ` · +${w.atkFar} ATK` : ''}${smoke(fe, te)}`;
}
// leave aiming; keepTool: the caller is switching to another tool itself
function stopMapAim(keepTool) {
  if (!app.aim) return;
  const prev = app.aim.prevTool; app.aim = null;
  if (app.bm) app.bm.setAim(null);
  showAimTip(null);
  if (app.bm && !keepTool) app.bm.setTool(prev && prev !== 'target' ? prev : 'select');
  mapWeaponHost.redraw();
}
function mapCanTarget(t) {
  return !!(app.aim && !app.cached && t && t.id !== app.aim.tokenId && t.id !== app.aim.skip && (t.kind === 'pc' || t.kind === 'npc'));
}
// the map's targeting options for Battlemap.create (tokens and cover squares)
function mapTargetOptions() {
  return {
    canTarget: t => mapCanTarget(t),
    onTarget: t => { const aim = app.aim; if (!aim || !mapCanTarget(t)) return; stopMapAim(); if (aim.tarot) tarotSend(aim.tarot, 'pick', t.id); else mapWeaponAmmo(aim.tokenId, aim.index, 'fire', t.id); },
    // cover squares can be shot too (always hit, damage off their HP)
    canTargetCell: () => !!(app.aim && !app.cached && !app.aim.area && !app.aim.tarot && !mapWeaponHost.weapon(app.aim.tokenId, app.aim.index)?.melee),
    // an area attack: any square, clicked, fires it (shells face it; an explosive goes off there)
    areaAim: () => !!(app.aim && app.aim.area && !app.cached),
    onTargetArea: p => {
      const aim = app.aim; if (!aim || !app.bm) return;
      if (aim.place) { const q = placeClamp(aim.place, p); stopMapAim(); placeBlast(aim.place, q); return; }
      const d = app.bm.data(), shooter = d.tokens.find(t => t.id === aim.tokenId); if (!shooter) return;
      const from = Battlemap.posOf(shooter, d.playerPos);
      if (aim.area === 'shell' && p.x === from.x && p.y === from.y) return;   // no facing from your own square
      const spec = aim.area === 'shell' ? `area:${Battlemap.dirTo(from, p).join(',')}` : `blast:${p.x},${p.y}`;
      stopMapAim(); mapWeaponAmmo(aim.tokenId, aim.index, 'fire', spec);
    },
    onTargetCell: k => { const aim = app.aim; if (!aim) return; stopMapAim(); mapWeaponAmmo(aim.tokenId, aim.index, 'fire', `cell:${k}`); }
  };
}
// the cursor tag follows the pointer over the map while aiming
function mapAimTipOn(host) {
  app.aim = null; showAimTip(null);
  host.onpointermove = e => { if (app.aim) showAimTip(e); };
  host.onpointerleave = () => showAimTip(null);
}
function mapWeaponLoad(tokenId, index, key) { if (key) mapWeaponAmmo(tokenId, index, 'load', null, key); }
function mapWeaponMode(tokenId, index, k) {
  const w = mapWeaponHost.weapon(tokenId, index);
  if (w && !app.aim && (w.modeIdx || 0) !== k) mapWeaponAmmo(tokenId, index, 'mode', null, null, k);
}
async function mapWeaponAmmo(tokenId, index, action, target, ammo, mode) {
  if (app.cached || app.ammoBusy) return;
  const w = mapWeaponHost.weapon(tokenId, index); if (!w) return;
  // at a character or NPC: a Martial Arts strike move ('move:<name>', '|head' aimed at the head), else HEAD for an aimed shot
  const atToken = target && target !== 'suppress' && !/^(cell|area|blast|move|grab|take):/.test(String(target)) && !(w.melee === 'grab' && ['choke', 'throw', 'release', 'escape', 'shield', 'stow'].includes(target));
  const mv = atToken ? mapPickedMove(tokenId, index, w) : null;
  if (atToken && w.melee === 'grab') target = `${grabModes[tokenId] || 'grab'}:${target}`;
  const aimFor = () => !atToken || w.melee === 'grab' ? null : mv && mv.strike ? `move:${mv.name}${mv.name === 'Five Forms' ? `|ff:${mapFiveForms(tokenId, index).join(',')}` : app.aimAt === 'head' && mv.canHead ? '|head' : ''}` : app.aimAt && !w.auto ? app.aimAt : null;
  app.ammoBusy = true; mapWeaponHost.redraw();
  let data = null, error = null;
  try {
    ({ data, error } = await mapWeaponHost.call(tokenId, index, { p_action: action, p_target: target || null,
      p_aim: aimFor(),
      p_ammo: ammo || null, p_mode: Number.isInteger(mode) ? mode : null }));
  } catch (e) { error = { message: String(e?.message || e) }; }
  app.ammoBusy = false;
  if (error) { mapWeaponHost.redraw(); showToast(errText(error), true); return; }
  data = data || {};
  const shot = data.attack || null;
  // every row an area attack made (Suppressive Fire: one per target in range): kept here, so its animation covers all of
  // them, also those this page's list of rolls doesn't carry
  (Array.isArray(data.attacks) ? data.attacks : []).forEach(a => { shotSeen[a.id] = a.status; if (a && a.id && !shotById[a.id]) shotById[a.id] = a; });
  if (shot) { shotSeen[shot.id] = shot.status; app.aimAt = null; }   // an Aimed Shot is one shot: the aim comes off
  // the HP bars of everyone it hit keep what they showed until its animation has played
  if (!motionReduced()) [shot].concat(Array.isArray(data.attacks) ? data.attacks : []).forEach(a => { if (a && a.id) holdHp(a); });
  if (shot && shot.move) delete mapMoves[`${tokenId}:${index}`];   // and a Special Move is used once
  await mapWeaponHost.done(tokenId, index, data);
  mapTakeGrip(data);
  // a Choke or Throw changed the one held's marks
  if (shot && shot.grapple && data.conditions && rollHost && rollHost.conditionsChanged && data.conditions[shot.targetToken]) await rollHost.conditionsChanged(shot.targetToken, data.conditions[shot.targetToken]);
  // Suppressive Fire: the Suppressed marks it gave
  if (shot && shot.area === 'suppress' && data.conditions && rollHost && rollHost.conditionsChanged) {
    for (const r of (shot.suppress || []).filter(r => r.suppressed)) await rollHost.conditionsChanged(r.token, data.conditions[r.token]);
    for (const x of (data.attacks || []).filter(x => x.hit && x.targetToken && data.conditions[x.targetToken])) await rollHost.conditionsChanged(x.targetToken, data.conditions[x.targetToken]);
  }
  mapWeaponHost.redraw();
  if (data.changed || shot) mapWeaponHost.changed(shot);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && app.aim) { e.preventDefault(); stopMapAim(); } });
// right click cancels aiming (and doesn't open the browser menu while aiming)
document.addEventListener('contextmenu', e => { if (app.aim) { e.preventDefault(); stopMapAim(); } });

// ---------- Initiative: the order on the map, rolled by the server; the GM moves the turn marker by hand ----------
// The page says where the order is and how to send an action:
//   setInitHost({ gm, data(), act(action, token) -> { data, error }, set(data), redraw() })
let initHost = null;
function setInitHost(host) { initHost = host; }
// the panel's body, or '' when there's nobody to order
const initSeen = {};   // token -> the roll this page last saw
let initPrimed = false;
function initiativeHtml() {
  const init = initHost && initHost.data(), gm = initHost && initHost.gm;
  const list = init && Array.isArray(init.entries) ? init.entries : [];
  if (!list.length) return '';
  const busy = app.initBusy || app.cached;
  // the current turn on top, then the turns after it, looping round to the top of the order; unrolled at the bottom
  const rolled = list.filter(e => e.total != null), unrolled = list.filter(e => e.total == null);
  const at = Math.max(0, rolled.findIndex(e => e.token === init.current));
  const shown = rolled.slice(at).concat(rolled.slice(0, at), unrolled);
  const wrapAt = at > 0 ? rolled[0].token : null;   // where the order starts again
  // a roll that lands while the page is open rolls out (once; not on the first look, or with Reduce motion)
  list.forEach(e => {
    const k = e.total != null ? `${e.total}:${JSON.stringify(e.dice || null)}` : '';
    if (initPrimed && k && initSeen[e.token] !== k && e.dice && !motionReduced()) { diceAnim[`init:${e.token}`] = Date.now(); startDiceTicker(); }
    initSeen[e.token] = k;
  });
  initPrimed = true;
  const rows = shown.map(e => {
    const cur = e.token === init.current, rolled = e.total != null;
    const kind = e.mine ? 'You' : e.kind === 'pc' ? 'Player' : 'NPC';
    const faces = rolled && (gm || e.mine) && e.dice ? diceFaces('atk', e.dice) : [];
    const start = faces.length ? diceAnim[`init:${e.token}`] || 0 : 0, end = looseEnd(start, faces.length);
    const how = rolled && (gm || e.mine) ? ` · INIT ${e.base}` : '';
    const dice = faces.length ? `<span class="flex items-center gap-1"><span class="text-[11px] font-black text-netred-muted">+</span>${faces.map((f, i) => dieHtml(f, 'atk', i, start, true)).join('')}</span>` : '';
    const roll = !rolled && (gm || e.mine)
      ? `<button type="button" class="${gm ? 'btn-outline' : 'btn-red'} px-2 text-[10px] disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="initAct('roll', '${escapeHtml(e.token)}')" ${busy ? 'disabled' : ''}>ROLL</button>` : '';
    // one line a row: the name, then whose it is (and how it was rolled), the roll on the right
    return `<li class="flex items-center gap-2 py-1 px-1.5 min-h-[26px]${cur ? ' bg-netred-tint shadow-[inset_3px_0_0_#b20000]' : ''}${e.token === wrapAt ? ' !border-t-2 !border-netred-crimson' : ''}"${cur ? ' aria-current="true"' : ''}>
        <span class="w-3 text-netred-crimson text-[11px] font-black" aria-hidden="true">${cur ? '&#9654;' : ''}</span>
        <span class="flex-1 min-w-0 flex items-baseline gap-1.5"><span class="shrink-0 max-w-[60%] truncate text-[12px] font-black uppercase">${escapeHtml(e.name)}</span>
        <span class="min-w-0 truncate text-[10px] text-netred-muted">${kind}${e.hidden ? ' · hidden' : ''}${how}</span></span>
        ${roll}
        ${dice}<span class="w-7 text-right text-[14px] font-black ${rolled ? 'text-netred-crimson' : 'text-netred-muted'}"${rolled ? revealAt(end, '…', String(e.total)) : ''}>${rolled ? revealText(end, '…', String(e.total)) : '\u2014'}</span>
      </li>`;
  }).join('');
  const anyRolled = list.some(e => e.total != null), npcsLeft = list.some(e => e.kind === 'npc' && e.total == null);
  const btn = (cls, action, label, on) => `<button type="button" class="${cls} flex-1 disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="initAct('${action}')" ${busy || !on ? 'disabled' : ''}>${label}</button>`;
  return `<ul class="m-0 p-0 list-none divide-y divide-gray-300 h-[236px] overflow-y-auto pr-1" data-scroll="init:${escapeHtml(init.current || '')}">${rows}</ul>${gm ? `
    <div class="flex gap-1.5 pt-2 border-0 border-t border-solid border-gray-300">${btn('btn-outline', 'back', 'BACK', anyRolled)}${btn('btn-red', 'next', 'NEXT', anyRolled)}</div>
    <div class="flex gap-1.5">${btn('btn-outline', 'roll_npcs', 'ROLL NPCS', npcsLeft)}${btn('btn-outline', 'clear', 'CLEAR', anyRolled)}</div>` : ''}`;
}
async function initAct(action, token) {
  if (!initHost || app.initBusy || app.cached) return;
  app.initBusy = true; initHost.redraw();
  let data = null, error = null;
  try { ({ data, error } = await initHost.act(action, token || null)); }
  catch (e) { error = { message: String(e?.message || e) }; }
  app.initBusy = false;
  if (error) showToast(errText(error), true);
  else if (data) initHost.set(data);
  initHost.redraw();
}

// ---------- A rolled shot's card: Luck after the roll (the shooter on the attack, the dodger on the dodge), and the
// GM's DELETE (it's taken back first: damage off, rounds and Luck back, then it leaves the list) ----------
function rollCardActions(a) {
  if (!a) return null;
  const rolled = a.status === 'resolved' && a.targetKind !== 'cover' && !volleyRow(a) && !a.grapple;
  const act = { atk: rolled && !!a.iShoot, def: rolled && !!a.iDefend && a.choice === 'dodge',
                del: !!(rollHost && rollHost.gm) && a.status !== 'pending' };
  return act.atk || act.def || act.del ? act : null;
}
let rollCardId = null;
function openRollCard(id) {
  const a = shotById[id]; if (!a || a.status === 'pending' || app.cached) return;
  const act = rollCardActions(a) || {};
  rollCardId = id;
  const luckRow = (side, label) => `<div class="grid grid-cols-[minmax(0,1fr)_64px_auto] items-center gap-2">
      <span class="f-label m-0">${label}</span>
      <input type="number" id="rcLuck_${side}" class="field-input text-center font-black" min="1" max="10" value="1" aria-label="${label}: points">
      <button type="button" class="btn-red disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="spendShotLuck('${side}')">SPEND</button>
    </div>`;
  document.getElementById('rollCardBody').innerHTML = `
    <div id="rollCardTitle" class="flex flex-col gap-0.5">${shotLinesHtml(a)}</div>
    ${act.atk ? luckRow('atk', 'LUCK ON THE ATTACK') : ''}
    ${act.def ? luckRow('def', `LUCK ON THE ${defenceWord(a) === 'EVADE' ? 'EVADE' : 'DODGE'}`) : ''}
    ${act.del ? `<div class="pt-3 border-0 border-t border-solid border-gray-300">
      <button type="button" class="btn-dark w-full" onclick="deleteShot()">DELETE</button>
    </div>` : ''}
    <div><button type="button" class="btn-outline w-full" onclick="closeRollCard()">CLOSE</button></div>`;
  const card = document.getElementById('rollCard'); card.classList.remove('hidden'); card.classList.add('flex');
  setTimeout(() => document.getElementById('rollCardBox')?.focus(), 0);
}
function closeRollCard() {
  rollCardId = null;
  const card = document.getElementById('rollCard'); if (card) { card.classList.add('hidden'); card.classList.remove('flex'); }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && rollCardId) closeRollCard(); });
// one call for the card's buttons; after it, the lists and anything the roll changed are fetched again
// ---- A missed explosive (GM only): it still goes off, wherever the GM puts it ----
// PLACE IT aims like a grenade, the field following the pointer from the square it was aimed at; the click sets it off there
const placeAimedAt = id => { const a = shotById[id], m = /^(\d+),(\d+)$/.exec(String(a && a.aimed || '')); return m ? { x: Number(m[1]), y: Number(m[2]) } : null; };
// it lands somewhere in the area it was aimed at (the 5 x 5 around that square): a square outside is pulled back to its edge
const PLACE_REACH = 2;
function placeClamp(id, p) {
  const at = placeAimedAt(id); if (!at || !p) return p;
  return { x: Math.max(at.x - PLACE_REACH, Math.min(at.x + PLACE_REACH, p.x)), y: Math.max(at.y - PLACE_REACH, Math.min(at.y + PLACE_REACH, p.y)) };
}
function placeBlastHtml(a) {
  const on = !!(app.aim && app.aim.place === a.id);
  return `<div class="text-[12px] text-netred-ink"><b>${escapeHtml(a.attacker)}</b> · ${escapeHtml(a.weapon)}</div>
    <div class="text-[11px] text-netred-muted">MISSED: ${a.atkTotal} vs DV ${a.dv}${a.ammo && a.ammo !== 'Basic' ? ` · ${escapeHtml(a.ammo.toUpperCase())}` : ''}</div>
    <button type="button" class="btn-red w-full mt-2 disabled:opacity-[.45] disabled:cursor-not-allowed" aria-pressed="${on}" onclick="startBlastPlace('${escapeHtml(a.id)}')" ${app.rollBusy || app.cached ? 'disabled' : ''}>${on ? 'CANCEL' : 'PLACE IT'}</button>`;
}
function startBlastPlace(id) {
  if (!app.bm || app.cached || app.rollBusy) return;
  if (app.aim) { const was = app.aim.place; stopMapAim(); if (was === id) return; }
  const a = shotById[id]; if (!a || !a.placing) return;
  app.aim = { place: id, tokenId: a.attackerToken, index: null, prevTool: app.bm.tool(), area: 'blast' };
  app.bm.setTool('target');
  mapWeaponHost.redraw();
}
async function placeBlast(id, p) {
  const data = await rollCardCall('campaign_blast_place', { p_attack_id: id, p_x: p.x, p_y: p.y }); if (!data) { mapWeaponHost.redraw(); return; }
  const a = shotById[id]; if (a && data.attack) Object.assign(a, data.attack);
  shotSeen[id] = 'resolved';
  (Array.isArray(data.attacks) ? data.attacks : []).forEach(x => { shotSeen[x.id] = x.status; shotById[x.id] = x; });
  if (rollHost && rollHost.placed) await rollHost.placed(data);
  shotsChanged();
}
async function rollCardCall(fn, args) {
  if (app.rollBusy) return null;
  app.rollBusy = true;
  document.querySelectorAll('#rollCardBody button').forEach(b => { b.disabled = true; });
  let data = null, error = null;
  try { ({ data, error } = await app.client.rpc(fn, args)); } catch (e) { error = { message: String(e?.message || e) }; }
  app.rollBusy = false;
  document.querySelectorAll('#rollCardBody button').forEach(b => { b.disabled = false; });
  if (error) { showToast(errText(error), true); return null; }
  return data || {};
}
async function spendShotLuck(side) {
  const a = shotById[rollCardId]; if (!a) return;
  const n = Math.round(Number(document.getElementById(`rcLuck_${side}`)?.value) || 0);
  if (n < 1 || n > 10) { showToast('Spend 1 to 10 Luck.', true); return; }
  const data = await rollCardCall('campaign_attack_luck', { p_attack_id: a.id, p_side: side, p_points: n }); if (!data) return;
  const b = data.attack || a;
  shotById[b.id] = b; shotSeen[b.id] = b.status;
  closeRollCard();
  if (rollHost && rollHost.attackChanged) await rollHost.attackChanged(b);
  shotsChanged();
}
async function deleteShot() {
  const a = shotById[rollCardId]; if (!a) return;
  closeRollCard();
  if (rollHost && rollHost.confirm && !(await rollHost.confirm('Delete this roll?', `${a.attacker} → ${a.target}: what it did is undone (damage off, rounds and Luck back) and it leaves the list.`, 'DELETE'))) return;
  const data = await rollCardCall('campaign_attack_delete', { p_attack_id: a.id }); if (!data) return;
  delete shotById[a.id];
  if (rollHost && rollHost.attackChanged) await rollHost.attackChanged(a);   // the HP, armour, Luck and magazines it put back
  shotsChanged();
}

// ---------- Other rolls on the map (Death Saves), and the ROLLS list that holds them with the shots ----------
// The page says how to call the server: setRollHost({ call(fn, args) -> { data, error }, done(roll) })
let rollHost = null;
function setRollHost(host) { rollHost = host; }
const rollSeen = {};
let rollsPrimed = false;
// a new roll by someone else: say so once
function noteRolls(list) {
  (list || []).forEach(r => {
    if (rollsPrimed && !rollSeen[r.id]) {
      noteRollDice(r, true);
    }
    rollSeen[r.id] = true;
  });
  rollsPrimed = true;
}
// a Death Save's die rolls out once, the first time it's seen (whatever draws it first)
const rollDiceSeen = {};
function noteRollDice(r, animate) {
  if (r.id in rollDiceSeen) return;
  rollDiceSeen[r.id] = true;
  if (animate && r.kind === 'death_save' && !motionReduced()) { diceAnim[`roll:${r.id}`] = Date.now(); startDiceTicker(); }
}
const rollById = {};
function rollItemHtml(r) {
  rollById[r.id] = r;
  noteRollDice(r, rollsPrimed);
  const del = rollDeleteAttrs(r);
  if (r.kind === 'burn') return ticketHtml({ names: tName(r.name), fullNames: r.name, detail: `${FIRE_WORDS[r.detail] || 'Mildly'} on fire`, score: 'Burns at the start of their turn', flag: [`−${r.roll} HP`, 'red'], line: [r.target != null ? `${r.target} HP left` : '', 'grey'] }, del);
  if (r.kind === 'fire_out') return ticketHtml({ names: tName(r.name), fullNames: r.name, detail: 'On fire', score: 'Fire out', flag: ['Put out', 'grey'] }, del);
  const start = diceAnim[`roll:${r.id}`] || 0, end = looseEnd(start, 1), score = `${r.roll + (r.penalty || 0)} vs BODY ${r.target}`;
  const dice = `<div class="flex items-center gap-1.5 px-2 py-1.5 border-0 border-t border-solid border-netred-border">
      <span class="text-[10px] font-black uppercase tracking-[.08em] text-netred-muted">D10${r.penalty ? ` + ${r.penalty} penalty` : ''}</span>
      ${dieHtml({ face: r.roll, sign: '', sides: 10, first: false }, 'atk', 0, start)}
      <span class="ml-auto text-[13px] font-black text-netred-ink"${revealAt(end, '= …', `= ${r.roll + (r.penalty || 0)}`)}>${revealText(end, '= …', `= ${r.roll + (r.penalty || 0)}`)}</span>
    </div>`;
  return ticketHtml({ names: tName(r.name), fullNames: r.name, detail: 'Death save', score,
    flag: r.success ? ['Survives', 'green'] : ['Dies', 'red'], line: [r.roll === 10 ? 'A 10 always fails' : '', 'grey'] },
    Object.assign({ dice, revealEnd: end }, del));
}
// the GM: a roll's ticket opens DELETE (asked first, in the page), which takes back what it did
function rollDeleteAttrs(r) {
  if (!(rollHost && rollHost.gm) || app.cached) return { id: `roll:${r.id}` };
  const id = escapeHtml(r.id);
  return { id: `roll:${r.id}`, click: true, li: ` role="button" tabindex="0" aria-label="Delete this roll" onclick="deleteRoll('${id}')" onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); deleteRoll('${id}'); }"` };
}
const ROLL_UNDO = { burn: 'the HP it burned comes back', fire_out: 'they\'re on fire again', death_save: 'what it did is undone' };
async function deleteRoll(id) {
  const r = rollById[id]; if (!r || !rollHost || app.rollBusy || app.cached) return;
  if (rollHost.confirm && !(await rollHost.confirm('Delete this roll?', `${r.name}: ${ROLL_UNDO[r.kind] || 'it'} and it leaves the list.`, 'DELETE'))) return;
  app.rollBusy = true;
  let data = null, error = null;
  try { ({ data, error } = await app.client.rpc('campaign_roll_delete', { p_roll_id: id })); } catch (e) { error = { message: String(e?.message || e) }; }
  app.rollBusy = false;
  if (error) { showToast(errText(error), true); return; }
  delete rollById[id];
  if (rollHost.rollDeleted) await rollHost.rollDeleted(r);
}
// shots and other rolls, newest first, in one scrolling list
function rollsListHtml(shots, rolls) {
  const items = (shots || []).map(a => ({ at: String(a.at || ''), shot: a })).concat((rolls || []).map(r => ({ at: String(r.at || ''), roll: r })))
    .sort((x, y) => y.at.localeCompare(x.at));
  // the one this viewer answers comes first, even from another live map
  if (defending) { const i = items.findIndex(x => x.shot && x.shot.id === defending.id); items.unshift(i >= 0 ? items.splice(i, 1)[0] : { shot: defending }); }
  if (!items.length) return '<p class="empty-note">None yet.</p>';
  return `<ul class="m-0 p-0 list-none h-[560px] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex flex-col gap-2" data-scroll="rolls">${items.map(x => x.shot ? shotItemHtml(x.shot) : rollItemHtml(x.roll)).join('')}</ul>`;
}

async function mapBurning(tokenId, action) {
  if (!rollHost || app.rollBusy || app.cached) return;
  app.rollBusy = true;
  let data = null, error = null;
  try { ({ data, error } = await rollHost.call('campaign_burning_act', { p_token: tokenId, p_action: action })); }
  catch (e) { error = { message: String(e?.message || e) }; }
  app.rollBusy = false;
  if (error) { showToast(errText(error), true); rollHost.done(null); return; }
  if (data && data.burning && app.bm) { const d = app.bm.data(); d.burning = data.burning; if (!app.bm.busy()) app.bm.setData(d); }
  const r = data && data.roll;
  if (r) rollSeen[r.id] = true;
  rollHost.done(r);
}
// ---- Elevation controls (both portals) ----
// the VIEW control in the map toolbar: the height you view the map from, -30 to 30 m, with - and + either side
const VIEW_MIN = -30, VIEW_MAX = 30;
const zClampView = v => Math.max(VIEW_MIN, Math.min(VIEW_MAX, ELEV_STEP * Math.round((Number(v) || 0) / ELEV_STEP)));
const viewControlHtml = (z, onStep) => `<span class="flex items-center gap-1.5" role="group" aria-label="View height">
    <span class="text-[11px] font-black tracking-[.08em]">VIEW</span>
    <button type="button" class="step-btn disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="${onStep}(-1)" aria-label="View from lower" ${z <= VIEW_MIN ? 'disabled' : ''}>&minus;</button>
    <span class="field-input w-[64px] text-center font-black" data-view-value aria-live="polite">${z} M</span>
    <button type="button" class="step-btn is-plus disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="${onStep}(1)" aria-label="View from higher" ${z >= VIEW_MAX ? 'disabled' : ''}>+</button>
  </span>`;
// elevation: the height the HEIGHT tool paints, and a token's height above the ground: 0 to 30 m, 2 m (a square) at a time
const ELEV_MIN = -30, ELEV_MAX = 30, ELEV_STEP = 2;   // heights in metres: pits and basements below 0
// each person's view height per map (map_view_get / map_view_set): read once when the map opens, saved a moment after the last change
const mapViews = {}, mapViewTimers = {};
const mapViewOf = mapId => mapViews[mapId] || 0;
async function loadMapView(client, mapId) {
  if (mapId in mapViews) return mapViews[mapId];
  let data = null, error = null;
  try { ({ data, error } = await client.rpc('map_view_get', { p_map_id: mapId })); } catch (e) { error = e; }
  if (!error && !(mapId in mapViews)) mapViews[mapId] = zClampView(data);
  return mapViewOf(mapId);
}
function setMapView(client, mapId, z) {
  mapViews[mapId] = zClampView(z);
  clearTimeout(mapViewTimers[mapId]);
  mapViewTimers[mapId] = setTimeout(async () => {
    let error = null;
    try { ({ error } = await client.rpc('map_view_set', { p_map_id: mapId, p_z: mapViews[mapId] })); } catch (e) { error = { message: String(e?.message || e) }; }
    if (error) showToast(errText(error), true);
  }, 400);
}
const elevClamp = v => Math.max(ELEV_MIN, Math.min(ELEV_MAX, ELEV_STEP * Math.round((Number(v) || 0) / ELEV_STEP)));
const elevStepperHtml = (value, onStep, label) => `<span class="flex items-center gap-1.5" role="group" aria-label="${label}">
    <button type="button" class="step-btn disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="${onStep}(-${ELEV_STEP})" aria-label="${label}: lower" ${value <= ELEV_MIN ? 'disabled' : ''}>&minus;</button>
    <span class="field-input flex-1 min-w-[56px] text-center font-black" aria-live="polite">${value} M</span>
    <button type="button" class="step-btn is-plus disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="${onStep}(${ELEV_STEP})" aria-label="${label}: raise" ${value >= ELEV_MAX ? 'disabled' : ''}>+</button>
  </span>`;
// ---- Conditions on a token: Prone, Unconscious, and the injuries a failed resist gives for a minute ----
// The GM turns Prone and Unconscious on and off and clears anything; a player can get their own character up (clear Prone).
function tokenConditions(d, id) {
  const c = d && d.conditions && d.conditions[id];
  return { prone: !!(c && c.prone === true), unconscious: !!(c && c.unconscious === true), suppressed: !!(c && c.suppressed === true), timed: c && Array.isArray(c.timed) ? c.timed : [] };
}
const hasConditions = c => c.prone || c.unconscious || c.suppressed || c.timed.length > 0;
// the panel's body; opts: { gm, mine } (mine: the viewer's own character). Empty for a player with nothing to show.
// on fire: Mildly, Strongly or Deadly (2, 4 or 6 HP at the start of each of their turns), or not (null)
const FIRE_WORDS = { mild: 'Mildly', strong: 'Strongly', deadly: 'Deadly' };
const burnHp = l => (l === 'deadly' ? 6 : l === 'strong' ? 4 : 2);
function burningOf(d, tokenId) {
  const b = d && d.burning && d.burning[tokenId];
  return b && b.on === true ? (FIRE_WORDS[b.level] ? b.level : 'mild') : null;
}
// Critical Injuries in the conditions list: name, where, quick-fixed; the full effect on hover. QUICK FIX (not for the ones
// that can't be) and HEAL for whoever looks after them: a character's own player, the GM for an NPC.
function critInfo(id) {
  const cat = typeof CRITICAL_INJURIES_CATALOG !== 'undefined' ? CRITICAL_INJURIES_CATALOG : [];
  return cat.find(c => c.id === id) || null;
}
const NO_QUICK_FIX = ['brain_injury', 'crushed_windpipe', 'dismembered_arm', 'dismembered_hand', 'dismembered_leg', 'lost_ear', 'lost_eye'];
function injuriesHtml(tokenId, list, fix, off) {
  if (!list.length) return '';
  const tid = escapeHtml(tokenId);
  return `<div class="pt-2 text-[11px] font-black uppercase tracking-[.08em] text-netred-muted">Critical injuries</div>` + list.map(({ x, i }) => {
    const c = critInfo(x.injuryId), name = (c && c.name) || x.name || String(x.injuryId).replace(/_/g, ' ');
    const sub = [c && c.location, x.quickFixed ? 'quick-fixed' : ''].filter(Boolean).join(' · ');
    const canQf = fix && !x.quickFixed && !NO_QUICK_FIX.includes(x.injuryId);
    return `<div class="flex items-center justify-between gap-1.5 py-1 border-0 border-b border-solid border-gray-300 last:border-b-0">
      <span class="min-w-0 text-[12px] font-black uppercase text-netred-crimson"${c && c.effect ? ` title="${escapeHtml(c.effect)}"` : ''}>${escapeHtml(name)}${sub ? ` <em class="not-italic font-bold text-netred-muted">· ${escapeHtml(sub)}</em>` : ''}</span>
      ${fix ? `<span class="flex shrink-0 gap-1">${canQf ? `<button type="button" class="btn-outline px-2 text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapInjury('${tid}', ${i}, 'quickfix')" aria-label="Quick fix ${escapeHtml(name)}" ${off}>QUICK FIX</button>` : ''}<button type="button" class="btn-dark px-2 text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapInjury('${tid}', ${i}, 'heal')" aria-label="Heal ${escapeHtml(name)}" ${off}>HEAL</button></span>` : ''}
    </div>`;
  }).join('');
}
async function mapInjury(tokenId, index, action) {
  if (!rollHost || app.rollBusy || app.cached) return;
  app.rollBusy = true;
  let data = null, error = null;
  try { ({ data, error } = await rollHost.call('campaign_injury_act', { p_token: tokenId, p_index: index, p_action: action })); }
  catch (e) { error = { message: String(e?.message || e) }; }
  app.rollBusy = false;
  if (error) { showToast(errText(error), true); rollHost.done(null); return; }
  if (rollHost.injuriesChanged) await rollHost.injuriesChanged(tokenId, data && data.injuries);
  else rollHost.done(null);
}
// The Empress's guaranteed crits waiting on a token (from anyone), and the weapons of one The Hierophant destroyed
function empressOn(d, tokenId) {
  return Object.values((d && d.empress) || {}).filter(e => e && e.on === true && e.target === tokenId).reduce((n, e) => n + Math.max(0, Number(e.left) || 0), 0);
}
function brokenOf(d, tokenId) {
  return Object.values((d && d.broken) || {}).filter(b => b && b.on === true && b.token === tokenId);
}
function conditionsHtml(tokenId, d, opts) {
  const c = tokenConditions(d, tokenId), gm = !!(opts && opts.gm), mine = !!(opts && opts.mine);
  // a Grapple, and a weapon taken in one
  const holding = Battlemap.grappleHeld(d, tokenId), heldBy = Battlemap.grappleHolder(d, tokenId);
  const taken = d && d.taken && d.taken[tokenId] && d.taken[tokenId].on === true ? d.taken[tokenId] : null;
  const dropped = d && d.dropped && d.dropped[tokenId] && d.dropped[tokenId].on === true ? d.dropped[tokenId] : null;
  const emp = empressOn(d, tokenId), broke = brokenOf(d, tokenId), fire = burningOf(d, tokenId);
  // Critical Injuries (not the minute-long ones, which have their own rows): opts.injuries, opts.fix: QUICK FIX and HEAL
  const injuries = (Array.isArray(opts && opts.injuries) ? opts.injuries : []).map((x, i) => ({ x, i })).filter(({ x }) => x && x.injuryId && x.timed !== true);
  const grip = !!(holding || heldBy || taken || dropped || emp || broke.length || fire || injuries.length);
  if (!gm && !hasConditions(c) && !grip) return '';
  const off = app.rollBusy || app.cached ? 'disabled' : '', tid = escapeHtml(tokenId);
  const row = (label, key, opts2) => `<div class="flex items-center justify-between gap-1.5 py-1 border-0 border-b border-solid border-gray-300 last:border-b-0">
      <span class="text-[12px] font-black uppercase ${opts2.red ? 'text-netred-crimson' : 'text-netred-ink'}">${escapeHtml(label)}${opts2.sub ? ` <em class="not-italic font-bold text-netred-muted">· ${escapeHtml(opts2.sub)}</em>` : ''}</span>
      ${opts2.clear ? `<button type="button" class="btn-remove-x disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapCondition('${tid}', 'clear', '${escapeHtml(key)}')" aria-label="Clear ${escapeHtml(label)}" ${off}>×</button>` : ''}
    </div>`;
  // on fire: PUT OUT (the GM for anyone, a player for their own character)
  const fireRow = fire ? `<div class="flex items-center justify-between gap-1.5 py-1 border-0 border-b border-solid border-gray-300 last:border-b-0">
      <span class="text-[12px] font-black uppercase text-netred-crimson">${FIRE_WORDS[fire]} on Fire <em class="not-italic font-bold text-netred-muted">· ${burnHp(fire)} HP at turn start</em></span>
      ${gm || mine ? `<button type="button" class="btn-dark shrink-0 px-2.5 text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapBurning('${tid}', 'out')" ${off}>PUT OUT</button>` : ''}
    </div>` : '';
  const list = [
    fireRow,
    c.prone ? row('Prone', 'prone', { clear: gm || mine }) : '',
    c.unconscious ? row('Unconscious', 'unconscious', { clear: gm }) : '',
    c.suppressed ? row('Suppressed', 'suppressed', { sub: 'their turn', clear: gm }) : '',
    holding ? row('Grappling', 'grapple', { sub: d.grapples[tokenId].shield ? 'human shield' : (d.grapples[tokenId].chokes ? `${d.grapples[tokenId].chokes} choke${d.grapples[tokenId].chokes === 1 ? '' : 's'}` : ''), clear: gm }) : '',
    heldBy ? row('Held in a Grapple', 'grapple', { clear: gm }) : '',
    taken ? row(`${taken.name || 'Weapon'} taken`, 'taken', { clear: gm }) : '',
    dropped ? (dropped.stuck ? row(`${dropped.name || 'Weapon'} stuck in ${dropped.stuck}`, 'dropped', { sub: 'disarmed', clear: gm || mine })
      : row(`${dropped.name || 'Weapon'} dropped`, 'dropped', { sub: 'on the floor', clear: gm || mine })) : '',
    ...broke.map(b => row(`${b.name || 'Weapon'} destroyed`, `broken:${b.i}`, { sub: 'the Hierophant', clear: gm })),
    emp ? row('The Empress', 'empress', { red: true, sub: `${emp} more crit${emp === 1 ? '' : 's'}`, clear: gm }) : '',
    ...c.timed.map(x => row(x.name || x.injuryId, x.injuryId, { red: true, sub: '1 min', clear: gm }))
  ].join('') + injuriesHtml(tokenId, injuries, !!(opts && opts.fix), off);
  if (!gm) return `<div class="grid">${list}</div>`;
  const fireTab = lvl => `<button type="button" class="wpn-tab ${fire === lvl ? 'btn-red' : 'btn-outline'} text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" aria-pressed="${fire === lvl}" onclick="mapBurning('${tid}', '${lvl}')" ${off}>${lvl.toUpperCase()}</button>`;
  const toggle = (key, label, on) => `<button type="button" class="wpn-tab ${on ? 'btn-red' : 'btn-outline'} text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" aria-pressed="${on}" onclick="mapCondition('${tid}', 'toggle', '${key}')" ${off}>${label}</button>`;
  return `${list ? `<div class="grid">${list}</div>` : '<p class="empty-note">None.</p>'}
    <div class="grid grid-cols-2 gap-1.5 mt-2.5">${toggle('prone', 'PRONE', c.prone)}${toggle('unconscious', 'UNCONSCIOUS', c.unconscious)}</div>
    <div class="mt-2.5 text-[11px] font-black uppercase tracking-[.08em] text-netred-ink" id="fireLbl_${tid}">On fire</div>
    <div class="grid grid-cols-3 gap-1.5 mt-1" role="group" aria-labelledby="fireLbl_${tid}">${fireTab('mild')}${fireTab('strong')}${fireTab('deadly')}</div>
    <button type="button" class="btn-red w-full mt-1.5 text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapCondition('${tid}', 'clear_all')" ${(hasConditions(c) || fire) && !off ? '' : 'disabled'}>CLEAR ALL</button>`;
}
// the grapple state a server answer carries (grapples, inHand, taken) goes into the map at once
function mapTakeGrip(data) {
  if (!data || !app.bm) return;
  const d = app.bm.data(); let any = false;
  ['grapples', 'inHand', 'taken', 'dropped', 'empress', 'broken'].forEach(k => { if (data[k] && typeof data[k] === 'object') { d[k] = data[k]; any = true; } });
  if (any && !app.bm.busy()) app.bm.setData(d);
}
async function mapCondition(tokenId, action, key) {
  if (!rollHost || app.rollBusy || app.cached) return;
  app.rollBusy = true;
  let data = null, error = null;
  try { ({ data, error } = await rollHost.call('campaign_condition_act', { p_token: tokenId, p_action: action, p_key: key || null })); }
  catch (e) { error = { message: String(e?.message || e) }; }
  app.rollBusy = false;
  if (error) { showToast(errText(error), true); rollHost.done(null); return; }
  mapTakeGrip(data);
  if (rollHost.conditionsChanged) await rollHost.conditionsChanged(tokenId, data && data.conditions);
  else rollHost.done(null);
}
// a Mortally Wounded character or NPC: the Death Save button
function deathSaveHtml(tokenId, hp, hpMax) {
  if (!(Number(hpMax) > 0) || Number(hp) > 0) return '';
  return `<button type="button" class="btn-red w-full disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapDeathSave('${escapeHtml(tokenId)}')" ${app.rollBusy || app.cached ? 'disabled' : ''}>DEATH SAVE</button>`;
}
async function mapDeathSave(tokenId) {
  if (!rollHost || app.rollBusy || app.cached) return;
  app.rollBusy = true;
  let data = null, error = null;
  try { ({ data, error } = await rollHost.call('campaign_death_save', { p_token: tokenId })); }
  catch (e) { error = { message: String(e?.message || e) }; }
  app.rollBusy = false;
  if (error) { showToast(errText(error), true); rollHost.done(null); return; }
  const r = data && data.roll;
  // your own Death Save rolls out on its ticket too
  if (r) {
    rollSeen[r.id] = true;
    noteRollDice(r, true);
  }
  rollHost.done(r);
}
