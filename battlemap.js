// Shared by the GM Portal and the Player Portal: the battlemap (Battlemap.create), shots (the defender's
// DODGE / TAKE DV card, the shots list, result text), the map weapon card, and firing a map weapon.
// Each portal supplies shotLanded(), shotsChanged(), errText() and its side of firing (setMapWeaponHost).
'use strict';

// ---- The map's overlays: the aiming cursor tag and the defender's card ----
// Drawn by this script, so both portals get the same markup (it runs at the end of <body>).
document.body.insertAdjacentHTML('afterbegin', `
<!-- follows the pointer while aiming: left click fires, right click cancels -->
<div id="aimTip" class="fixed z-[70] pointer-events-none hidden flex-col gap-1 px-1.5 py-1 bg-netred-border text-white text-[11px] font-black uppercase tracking-wider leading-none shadow-[3px_3px_0_rgba(0,0,0,0.35)]" aria-hidden="true"><span class="flex items-center gap-1.5"><svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true"><rect x="0.75" y="0.75" width="8.5" height="12.5" rx="4.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 0.75 A4.25 4.25 0 0 0 0.75 5 V6 H5 Z" fill="#ff4d52"/><line x1="5" y1="0.75" x2="5" y2="6" stroke="currentColor" stroke-width="1.2"/><line x1="0.75" y1="6" x2="9.25" y2="6" stroke="currentColor" stroke-width="1.2"/></svg>FIRE</span><span class="flex items-center gap-1.5"><svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true"><rect x="0.75" y="0.75" width="8.5" height="12.5" rx="4.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 0.75 A4.25 4.25 0 0 1 9.25 5 V6 H5 Z" fill="#ff4d52"/><line x1="5" y1="0.75" x2="5" y2="6" stroke="currentColor" stroke-width="1.2"/><line x1="0.75" y1="6" x2="9.25" y2="6" stroke="currentColor" stroke-width="1.2"/></svg>CANCEL</span><span id="aimRange" class="pt-1 border-0 border-t border-solid border-white/30"></span></div>
<!-- a shot at someone this viewer answers for: DODGE or TAKE DV (only closes by answering) -->
<div id="defendCard" class="fixed inset-0 z-[75] hidden items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="defendTitle">
  <div id="defendBox" class="red-box w-full max-w-sm outline-none" tabindex="-1">
    <div class="section-bar"><div class="section-bar-title"><span>INCOMING FIRE</span></div></div>
    <div class="p-3 space-y-3">
      <div>
        <div id="defendTitle" class="text-[15px] font-black uppercase text-netred-ink"></div>
        <div id="defendWeapon" class="text-[12px] font-bold text-netred-muted mt-0.5"></div>
      </div>
      <button type="button" id="defendShield" class="btn-outline w-full hidden disabled:opacity-[.45] disabled:cursor-not-allowed" aria-pressed="false" onclick="toggleDefendShield()"></button>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="defendDodge" class="btn-red w-full disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="answerShot('dodge')">DODGE</button>
        <button type="button" id="defendDv" class="btn-outline w-full disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="answerShot('dv')">TAKE DV</button>
      </div>
    </div>
  </div>
</div>
`);
// ---- Shots on the battlemap ----
// The defender's card (DODGE / TAKE DV), the recent-shots list and the shooter's result message.
// Same code in both portals; shotsChanged() is each page's own refresh.
const shotDice = d => d && Array.isArray(d.dice) ? d.dice.map((n, i) => i ? (n < 0 ? ` − ${-n}` : ` + ${n}`) : String(n)).join('') : '';
function shotResultText(a) {
  if (a.targetKind === 'cover') return `${a.dmgTotal ?? 0} damage to the cover${a.hpAfter === 0 ? ', destroyed' : `, ${a.hpAfter}/${a.hpMax} HP left`}.`;
  const dmg = !(a.hit && a.dmgTotal != null) ? ''
    : a.useShield ? ` ${a.dmgTotal} damage to the shield${a.shieldAfter === 0 ? ', it breaks' : ''}.`
    : ` ${a.dmgTotal} damage${a.loc === 'head' ? ' to the head' : ''}${a.crit ? `, critical injury${a.critName ? `: ${a.critName}` : ''}` : ''}, ${a.through} to HP.`;
  return `${a.hit ? 'Hit' : 'Miss'}: ${a.atkTotal} vs ${a.choice === 'dodge' ? 'dodge' : 'DV'} ${a.defTotal}${a.rangeM != null ? ` at ${a.rangeM} m` : ''}.${dmg}`;
}
// damage line: the dice, then (where this viewer may see them) armour and HP before → after
function shotDamageHtml(a) {
  if (!a.hit || a.dmgTotal == null || !a.dmgDice) return '';
  const d = a.dmgDice, add = Number(d.add) || 0;
  const sum = `${(d.dice || []).join(' + ')}${add ? (add > 0 ? ` + ${add}` : ` − ${-add}`) : ''}`;
  const roll = a.dmgMult ? `(${sum}) × ${a.dmgMult} = ${a.dmgTotal}` : `${sum} = ${a.dmgTotal}`;
  const after = a.targetKind === 'cover'
    ? ` · COVER ${a.hpBefore} → ${a.hpAfter}${a.hpAfter === 0 ? ' · <b class="text-netred-crimson">DESTROYED</b>' : ''}`
    : a.useShield
    ? ` · SHIELD ${a.shieldBefore} → ${a.shieldAfter}${a.shieldAfter === 0 ? ' · <b class="text-netred-crimson">BROKEN</b>' : ''}`
    : a.hpBefore != null
    ? ` · ${a.loc === 'head' ? 'HEAD ' : ''}SP ${a.spBefore} → ${a.spAfter} · HP ${a.hpBefore} → ${a.hpAfter}${a.loc === 'head' ? ' (×2)' : ''}`
    : ` · ${a.through} to HP`;
  return `<div class="text-[11px] text-netred-muted">DMG ${roll}${a.crit ? ` · <b class="text-netred-crimson">CRIT${a.critName ? ` ${escapeHtml(a.critName.toUpperCase())}` : ''} +5</b>` : ''}${after}</div>`;
}
// what the shooter hears once it's rolled: what it cost, then the result (or why it fell through)
function shotOutcomeText(a) {
  if (a.status === 'cancelled') return `Shot at ${a.target} fell through: ${a.note || 'no ammo.'}`;
  const fired = String(a.fireMsg || '').replace(/^(Fired [^.]*)\./, `$1 at ${a.target}.`);
  return `${fired} ${shotResultText(a)}`.trim();
}
// a scrolling list keeps its place when its panel is redrawn (by data-scroll key; a new key starts at the top)
function withScrollKept(el, render) {
  const at = {};
  el.querySelectorAll('[data-scroll]').forEach(x => { at[x.dataset.scroll] = x.scrollTop; });
  render();
  el.querySelectorAll('[data-scroll]').forEach(x => { if (x.dataset.scroll in at) x.scrollTop = at[x.dataset.scroll]; });
}
function shotsListHtml(list) {
  return `<ul class="m-0 p-0 list-none h-[300px] overflow-y-auto pr-1" data-scroll="shots">${(list || []).map(a => {
    const head = `<div class="text-[12px] text-netred-ink"><b>${escapeHtml(a.attacker)}</b> → <b>${escapeHtml(a.target)}</b></div>
      <div class="text-[11px] text-netred-muted">${escapeHtml(a.weapon)}${a.dmg ? ` · ${escapeHtml(a.dmg)}` : ''}${a.auto ? ` · AUTOFIRE ×${a.autoMult || 3}` : ''}${a.loc === 'head' ? ' · <b class="text-netred-crimson">HEAD</b>' : ''}</div>`;
    const res = a.targetKind === 'cover' && a.status === 'resolved'
      ? `<div class="text-[12px] font-black uppercase text-netred-crimson">HIT <span class="font-bold">COVER · NO ROLL</span></div>${shotDamageHtml(a)}`
      : a.status === 'cancelled'
      ? `<div class="text-[11px] font-black uppercase tracking-wider text-netred-muted">Fell through</div><div class="text-[11px] text-netred-muted">${escapeHtml(a.note || '')}</div>`
      : a.status !== 'resolved'
      ? `<div class="text-[11px] font-black uppercase tracking-wider text-netred-muted">${a.mine ? 'Your call' : 'Waiting'}</div>`
      : `<div class="text-[12px] font-black uppercase ${a.hit ? 'text-netred-crimson' : 'text-netred-muted'}">${a.hit ? 'HIT' : 'MISS'} <span class="font-bold">${a.atkTotal} vs ${a.choice === 'dodge' ? 'DODGE' : 'DV'} ${a.defTotal}${a.rangeM != null ? ` · ${a.rangeM} M` : ''}</span></div>
         <div class="text-[11px] text-netred-muted">ATK ${a.atk} + ${shotDice(a.atkDice)}${a.choice === 'dodge' && a.defDice ? ` · DODGE ${a.defTotal - (Number(a.defDice.total) || 0)} + ${shotDice(a.defDice)}` : ''}</div>${shotDamageHtml(a)}`;
    return `<li class="py-1.5 border-0 border-t border-solid border-gray-300 first:border-t-0 first:pt-0">${head}${res}</li>`;
  }).join('')}</ul>`;
}
let defending = null;      // the shot the card is showing
const shotSeen = {};       // shot id -> last status seen, so the shooter hears when theirs is rolled
let shotsPrimed = false;
function noteShots(list) {
  (list || []).forEach(a => {
    if (shotsPrimed && a.byMe && a.status !== 'pending' && shotSeen[a.id] === 'pending') showToast(shotOutcomeText(a));
    if (shotsPrimed && a.status === 'resolved' && shotSeen[a.id] !== 'resolved') shotLanded(a);
    shotSeen[a.id] = a.status;
  });
  shotsPrimed = true;
  const card = document.getElementById('defendCard'); if (!card) return;
  const waiting = (list || []).filter(a => a.mine).sort((x, y) => String(x.at).localeCompare(String(y.at)));
  if (defending && (app.defendBusy || waiting.some(a => a.id === defending.id))) return; // still on it
  defending = waiting[0] || null;
  if (!defending) { card.classList.add('hidden'); card.classList.remove('flex'); return; }
  document.getElementById('defendTitle').textContent = `${defending.attacker} fires at ${defending.target}`;
  document.getElementById('defendWeapon').textContent = [defending.weapon, `ATK ${defending.atk >= 0 ? '+' : ''}${defending.atk}`, defending.dmg ? `DMG ${defending.dmg}` : '',
    defending.dv != null ? `DV ${defending.dv} AT ${defending.rangeM} M` : '',
    defending.auto ? `AUTOFIRE ×${defending.autoMult || 3}` : '', defending.loc === 'head' ? 'AIMED AT THE HEAD' : ''].filter(Boolean).join(' · ');
  ['defendDodge', 'defendDv', 'defendShield'].forEach(id => { document.getElementById(id).disabled = false; });
  // dodging needs REF 8+; a shield is offered while it has HP
  const dodgeBtn = document.getElementById('defendDodge');
  dodgeBtn.disabled = !defending.canDodge;
  dodgeBtn.title = defending.canDodge ? '' : "Can't dodge: REF under 8";
  defendShield = false; syncDefendShield();
  card.classList.remove('hidden'); card.classList.add('flex');
  setTimeout(() => document.getElementById('defendBox')?.focus(), 0); // focus the card itself, like any dialog
}
let defendShield = false;
function syncDefendShield() {
  const btn = document.getElementById('defendShield'); if (!btn) return;
  const hp = defending ? Number(defending.shieldHp) || 0 : 0;
  btn.classList.toggle('hidden', hp <= 0);
  btn.classList.toggle('btn-dark', defendShield); btn.classList.toggle('btn-outline', !defendShield);
  btn.setAttribute('aria-pressed', String(defendShield));
  btn.textContent = `${defendShield ? 'BLOCKING WITH SHIELD' : 'USE SHIELD'} · ${hp} HP`;
}
function toggleDefendShield() { defendShield = !defendShield; syncDefendShield(); }
async function answerShot(choice) {
  const a = defending; if (!a || app.defendBusy) return;
  app.defendBusy = true;
  ['defendDodge', 'defendDv', 'defendShield'].forEach(id => { document.getElementById(id).disabled = true; });
  let data = null, error = null;
  try { ({ data, error } = await app.client.rpc('campaign_attack_defend', { p_attack_id: a.id, p_choice: choice, p_shield: defendShield && (Number(a.shieldHp) || 0) > 0 })); }
  catch (e) { error = { message: String(e?.message || e) }; }
  app.defendBusy = false;
  if (error && !/already been rolled|isn't there/i.test(String(error.message || ''))) {
    ['defendDv', 'defendShield'].forEach(id => { document.getElementById(id).disabled = false; });
    document.getElementById('defendDodge').disabled = !a.canDodge;
    showToast(errText(error), true);
    return;
  }
  a.mine = false; defending = null;
  const card = document.getElementById('defendCard'); card.classList.add('hidden'); card.classList.remove('flex');
  if (data) { Object.assign(a, data); showToast(data.status === 'cancelled' ? `${data.attacker}'s shot fell through: ${data.note || ''}` : `${data.target}: ${shotResultText(data)}`); }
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
    ['coverHp', 'coverDmg'].forEach(k => { if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = {}; });
    return d;
  }
  function posOf(t, playerPos) {
    const p = playerPos && playerPos[t.id];
    if (p && Number(p.at) > (Number(t.at) || 0)) return { x: int(p.x, 0, 999, 0), y: int(p.y, 0, 999, 0) };
    return { x: int(t.x, 0, 999, 0), y: int(t.y, 0, 999, 0) };
  }
  const distance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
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
  // a cover square's state: material, HP left (damage is kept per square, newest entry wins), destroyed at 0
  function coverState(d, k) {
    const type = COVER_TYPES.find(c => c[0] === (d.coverHp && d.coverHp[k] && d.coverHp[k].type)) || COVER_TYPES.find(c => c[0] === COVER_DEFAULT);
    const dmg = Math.max(0, Math.round(Number(d.coverDmg && d.coverDmg[k] && d.coverDmg[k].dmg) || 0));
    const hp = Math.max(0, type[2] - dmg);
    return { type: type[0], label: type[1], max: type[2], hp, destroyed: hp <= 0 };
  }
  // the map sits a few pixels down, so a health bar over a token in the top row still shows
  const PAD = 6;

  function create(host, opts) {
    const o = Object.assign({ editable: false, cell: 32, tokenInfo: () => ({}), canMove: () => false, canTarget: () => false, canTargetCell: () => false, onChange() {}, onMove() {}, onSelect() {}, onTarget() {}, onTargetCell() {} }, opts || {});
    host.innerHTML = '<div class="bm-scroll"><svg class="bm-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Battlemap"></svg></div>';
    const scroller = host.querySelector('.bm-scroll');
    const svg = host.querySelector('svg');
    let data = normalize({});
    let cell = o.cell;
    let tool = 'select';
    let sel = null;     // { type: 'token' | 'shape' | 'label', id }
    let drag = null;    // what the pointer is doing
    let ruler = null;   // { a, b }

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
      const hpBar = (x, y, pct) => `<rect class="bm-hp-bg" x="${x * cell + cell * .16}" y="${y * cell - 4}" width="${cell * .68}" height="5"/><rect class="bm-hp" x="${x * cell + cell * .16 + 1}" y="${y * cell - 3}" width="${Math.max(0, (cell * .68 - 2) * pct).toFixed(1)}" height="3"/>`;
      const bars = [];
      out.push(`<defs>
        <pattern id="bmGrid" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse"><path d="M ${cell} 0 L 0 0 0 ${cell}" class="bm-gridline" fill="none"/></pattern>
        <pattern id="bmHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="bm-cover-bg"/><line x1="0" y1="0" x2="0" y2="6" class="bm-cover-line"/></pattern>
      </defs>`);
      out.push(`<rect class="bm-bg" width="${W}" height="${H}"/><rect width="${W}" height="${H}" fill="url(#bmGrid)"/>`);
      Object.keys(data.cells).forEach(k => {
        const [x, y] = k.split(',').map(Number);
        if (!(x >= 0 && y >= 0 && x < data.cols && y < data.rows)) return;
        const v = data.cells[k];
        if (v === 'wall') out.push(`<rect class="bm-wall" x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}"/>`);
        else if (v === 'cover') {
          const c = coverState(data, k), on = sel && sel.type === 'cell' && sel.id === k;
          if (c.destroyed) { if (o.editable) out.push(`<rect data-cell="${k}" class="bm-cover-gone${on ? ' is-sel' : ''}" x="${x * cell + 2}" y="${y * cell + 2}" width="${cell - 4}" height="${cell - 4}"><title>${esc(c.label)} · destroyed</title></rect>`); return; }
          const aim = tool === 'target' && o.canTargetCell(k, c);
          out.push(`<rect data-cell="${k}" class="bm-cover${on ? ' is-sel' : ''}${aim ? ' can-target' : ''}" x="${x * cell + 1}" y="${y * cell + 1}" width="${cell - 2}" height="${cell - 2}" fill="url(#bmHatch)"><title>${esc(c.label)} · ${c.hp}/${c.max} HP</title></rect>`);
          if (c.hp < c.max) bars.push(hpBar(x, y, c.hp / c.max));
        }
      });
      data.shapes.forEach(s => {
        // black areas follow the theme (dark ink on light, light ink on dark)
        const col = s.color && s.color !== 'black' && COLORS[s.color] ? COLORS[s.color] : 'var(--bm-ink)';
        const on = sel && sel.type === 'shape' && sel.id === s.id;
        out.push(`<g data-shape="${esc(s.id)}" class="bm-shape${on ? ' is-sel' : ''}">
          <rect x="${s.x * cell + 2}" y="${s.y * cell + 2}" width="${Math.max(1, s.w) * cell - 4}" height="${Math.max(1, s.h) * cell - 4}" style="fill:${col};fill-opacity:.07;stroke:${col};stroke-width:2"/>
          ${String(s.text || '').trim() ? `<text x="${s.x * cell + 7}" y="${s.y * cell + 15}" class="bm-shape-text" style="fill:${col}">${esc(s.text)}</text>` : ''}
        </g>`);
      });
      data.labels.forEach(l => {
        const on = sel && sel.type === 'label' && sel.id === l.id;
        out.push(`<text data-label="${esc(l.id)}" class="bm-label${on ? ' is-sel' : ''}" x="${l.x * cell + cell / 2}" y="${l.y * cell + cell / 2}" dominant-baseline="central" text-anchor="middle">${esc(String(l.text || '').trim() || 'Label')}</text>`);
      });
      visibleTokens().forEach(t => {
        let p = posOf(t, data.playerPos);
        if (drag && drag.kind === 'token' && drag.id === t.id) p = drag.at;
        const info = o.tokenInfo(t) || {};
        const cx = p.x * cell + cell / 2, cy = p.y * cell + cell / 2, r = cell * .47;
        const col = tokenColor(t, info);
        const on = sel && sel.type === 'token' && sel.id === t.id;
        const name = String(t.label || '').trim() || info.name || (t.kind === 'pc' ? 'Character' : t.kind === 'npc' ? 'NPC' : 'Token');
        let pct = null;
        if (Number(info.hpMax) > 0) pct = Math.max(0, Math.min(1, (Number(info.hp) || 0) / Number(info.hpMax)));
        else if (info.hpState && info.hpState in STATE_PCT) pct = STATE_PCT[info.hpState];
        const down = pct === 0;
        out.push(`<g data-token="${esc(t.id)}" class="bm-token${on ? ' is-sel' : ''}${t.hidden ? ' is-hidden' : ''}${info.mine ? ' is-mine' : ''}${down ? ' is-down' : ''}${o.canMove(t) ? ' can-move' : ''}${tool === 'target' && o.canTarget(t) ? ' can-target' : ''}">
          <title>${esc(name)}${Number(info.hpMax) > 0 ? ` · ${Number(info.hp) || 0}/${Number(info.hpMax)} HP` : ''}${t.hidden ? ' · hidden from players' : ''}</title>
          ${on ? shapeSvg(t.shape || defaultShape(t.kind), cx, cy, r + 2, 'class="bm-ring"') : ''}
          ${shapeSvg(t.shape || defaultShape(t.kind), cx, cy, r, `fill="${col}" class="bm-tok-body${col === COLORS.black ? ' is-black' : ''}"`)}
          <text x="${cx}" y="${cy}" class="bm-tok-text" dominant-baseline="central" text-anchor="middle" font-size="${Math.max(9, cell * .36)}">${esc(initials(name))}</text>
        </g>`);
        if (pct !== null) bars.push(hpBar(p.x, p.y, pct));
      });
      out.push(...bars); // on top of every token, so a bar is never hidden under the token above it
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
      svg.innerHTML = out.join('');
      svg.dataset.tool = tool;
    }

    function select(next) {
      sel = next;
      o.onSelect(sel);
      render();
    }
    function paint(p) {
      if (!inside(p)) return;
      const k = `${p.x},${p.y}`;
      if (tool === 'erase') { if (data.cells[k]) { delete data.cells[k]; delete data.coverHp[k]; drag.changed = true; } return; }
      if (data.cells[k] !== tool) {
        data.cells[k] = tool; drag.changed = true;
        // new cover starts whole (an old square's damage doesn't carry over)
        if (tool === 'cover' && data.coverDmg[k]) data.coverDmg[k] = { dmg: 0, at: Date.now() };
        if (tool !== 'cover') delete data.coverHp[k];
      }
    }
    svg.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      // pointerdown is cancelled below (no text selection while dragging), so let go of any focused field here
      if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();
      const p = cellAt(e);
      const tokEl = e.target.closest('[data-token]'), shapeEl = e.target.closest('[data-shape]'), labelEl = e.target.closest('[data-label]');
      if (tool !== 'ruler') ruler = null;
      if (tool === 'target') {
        // aiming: a click on a token (or a cover square) that can be targeted picks it; anything else is ignored
        const t = tokEl && byId(data.tokens, tokEl.dataset.token);
        if (t) { if (o.canTarget(t)) o.onTarget(t); return; }
        const k = `${p.x},${p.y}`;
        if (inside(p) && data.cells[k] === 'cover') { const c = coverState(data, k); if (!c.destroyed && o.canTargetCell(k, c)) o.onTargetCell(k, c); }
        return;
      }
      if (tool === 'ruler') {
        ruler = { a: clampCell(p), b: clampCell(p) };
        drag = { kind: 'ruler' };
      } else if (tool === 'select') {
        if (tokEl) {
          const t = byId(data.tokens, tokEl.dataset.token);
          if (o.editable || (t && o.canMove(t))) select({ type: 'token', id: t.id });
          if (t && o.canMove(t)) drag = { kind: 'token', id: t.id, from: posOf(t, data.playerPos), at: posOf(t, data.playerPos), off: { x: p.x - posOf(t, data.playerPos).x, y: p.y - posOf(t, data.playerPos).y } };
        } else if (o.editable && labelEl) {
          const l = byId(data.labels, labelEl.dataset.label);
          select({ type: 'label', id: l.id });
          drag = { kind: 'label', id: l.id, start: p, orig: { x: l.x, y: l.y } };
        } else if (o.editable && shapeEl) {
          const s = byId(data.shapes, shapeEl.dataset.shape);
          select({ type: 'shape', id: s.id });
          drag = { kind: 'shape', id: s.id, start: p, orig: { x: s.x, y: s.y } };
        } else if (o.editable && inside(p) && data.cells[`${p.x},${p.y}`] === 'cover') {
          select({ type: 'cell', id: `${p.x},${p.y}` });   // a cover square: its material and HP in the side panel
        } else if (sel) select(null);
      } else if (!o.editable) {
        return;
      } else if (tool === 'wall' || tool === 'cover' || tool === 'erase') {
        drag = { kind: 'paint', changed: false };
        paint(p);
      } else if (tool === 'rect') {
        drag = { kind: 'rect', a: clampCell(p), b: clampCell(p) };
      } else if (tool === 'label') {
        if (!inside(p)) return;
        const l = { id: uid('lb'), x: p.x, y: p.y, text: 'Label' };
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
      if (d.kind === 'paint' && d.changed) o.onChange('edit');
      else if ((d.kind === 'label' || d.kind === 'shape') && d.moved) o.onChange('edit');
      else if (d.kind === 'rect') {
        const x = Math.min(d.a.x, d.b.x), y = Math.min(d.a.y, d.b.y), w = Math.abs(d.a.x - d.b.x) + 1, h = Math.abs(d.a.y - d.b.y) + 1;
        if (w > 1 || h > 1) {
          const s = { id: uid('sh'), x, y, w, h, color: 'black', text: '' };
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
          if (o.editable) { t.x = d.at.x; t.y = d.at.y; t.at = Date.now(); o.onChange('move'); }
          else { const prev = data.playerPos[t.id]; data.playerPos[t.id] = { x: d.at.x, y: d.at.y, at: Date.now() + 1e12 }; o.onMove(t, d.at.x, d.at.y, prev); }
        }
      }
      render();
    };
    svg.addEventListener('pointerup', finish);
    svg.addEventListener('pointercancel', finish);

    return {
      el: host,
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
      zoom(step) { cell = Math.min(64, Math.max(16, cell + step * 8)); render(); return cell; },
      cellSize: () => cell,
      deleteSelected() {
        if (!sel || !o.editable) return false;
        if (sel.type === 'cell') { delete data.cells[sel.id]; delete data.coverHp[sel.id]; select(null); o.onChange('edit'); return true; }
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
  return { create, normalize, posOf, distance, COLORS, SHAPES, defaultShape, uid, initials, COVER_TYPES, COVER_DEFAULT, coverState };
})();

// ---- The map weapon card (the same in both portals) ----
// act: { tokenId, index, waiting, choices } for a weapon this viewer fires (their character's, or the GM's NPC),
// which gets the mode tabs, the ammo select, HEAD / FIRE / RELOAD; without it the card is read-only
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
  const canAim = !w.auto && mapHasDamage(w);
  const head = !!(act && app.aimHead && canAim);
  const atk = head ? (n => `${n >= 0 ? '+' : ''}${n}`)((parseInt(w.atk, 10) || 0) - 8) : w.atk;
  return `<div class="bm-weapon">
      <div class="bm-weapon-name">${escapeHtml(w.name || 'Weapon')}${w.mode && !(act && modes.length) ? ` <em>${escapeHtml(w.mode)}</em>` : ''}</div>
      ${w.skill ? `<div class="bm-weapon-skill">${escapeHtml(w.skill)}</div>` : ''}
      ${act && modes.length ? `<div class="wpn-tabs mb-2" role="group" aria-label="Firing mode">${modes.map((md, k) =>
        `<button type="button" class="wpn-tab ${k === (w.modeIdx || 0) ? 'btn-red' : 'btn-outline'} px-2.5 py-[3px] text-[11px] disabled:opacity-[.45] disabled:cursor-not-allowed" aria-pressed="${k === (w.modeIdx || 0)}" onclick="mapWeaponMode('${tid}', ${act.index}, ${k})" ${off || (aiming || waiting ? 'disabled' : '')}>${escapeHtml(md.label || `Mode ${k + 1}`)}</button>`).join('')}</div>` : ''}
      <div class="bm-weapon-stats">${stat('ATK', atk)}${stat(w.auto && w.mult ? `DMG ×${w.mult}` : 'DMG', w.dmg)}${stat('ROF', w.rof)}${stat('MAG', w.mag)}</div>
      ${act && w.ammo === true && act.choices ? mapAmmoSelectHtml(act, aiming || waiting) : ''}
      ${act && w.ammo === true ? `<div class="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5 mt-2">
        <!-- FIRE with its HEAD switch attached: one control, the switch on the left, FIRE's cut corner closing it off -->
        <div class="flex items-stretch min-w-0" role="group" aria-label="Fire">
          <button type="button" role="switch" aria-checked="${head}" onclick="toggleAimHead()"
            class="flex shrink-0 items-center gap-1.5 px-2 border-[1.5px] border-r-0 border-solid text-[11px] font-bold uppercase tracking-[.04em] cursor-pointer disabled:opacity-[.45] disabled:cursor-not-allowed ${head
              ? 'bg-netred-ember border-netred-ember text-white hover:enabled:bg-netred-crimsonDark hover:enabled:border-netred-crimsonDark'
              : 'bg-white border-netred-crimson text-netred-crimson hover:enabled:bg-netred-tint'}"
            title="Aimed shot at the head: −8 to hit, damage through the armour doubled" ${canAim && !off && !waiting && !aiming ? '' : 'disabled'}>
            <span class="block w-2.5 h-2.5 border-[1.5px] border-solid border-current ${head ? 'bg-netred-crimson' : ''}" aria-hidden="true"></span>HEAD
          </button>
          <button type="button" class="btn-red flex-1 min-w-0 disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapWeaponFire('${tid}', ${act.index})" aria-pressed="${aiming}" ${off || (waiting ? 'disabled' : '')}>${aiming ? 'CANCEL' : waiting ? 'WAITING' : 'FIRE'}</button>
        </div>
        <button type="button" class="btn-outline px-3 disabled:opacity-[.45] disabled:cursor-not-allowed" onclick="mapWeaponAmmo('${tid}', ${act.index}, 'reload')" ${off || (aiming ? 'disabled' : '')}>RELOAD</button>
      </div>` : ''}
    </div>`;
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
//   waitingFor(shot)              who a pending shot waits on, for the toast
let mapWeaponHost = null;
function setMapWeaponHost(host) { mapWeaponHost = host; }
const mapHasDamage = w => /\d+\s*d\s*\d+/i.test(String(w && w.dmg || ''));
function toggleAimHead() { app.aimHead = !app.aimHead; mapWeaponHost.redraw(); }
function mapWeaponFire(tokenId, index) {
  if (!app.bm || app.cached || app.ammoBusy) return;
  if (app.aim) { stopMapAim(); return; }
  const w = mapWeaponHost.weapon(tokenId, index); if (!w) return;
  if (/^0\//.test(String(w.mag || ''))) { showToast('Magazine empty. Reload first.', true); return; }
  // a mode with no damage (suppressive fire) isn't fired at anyone: spend the rounds now
  if (!mapHasDamage(w)) { mapWeaponAmmo(tokenId, index, 'fire', null); return; }
  app.aim = { tokenId, index, prevTool: app.bm.tool() };
  app.bm.setTool('target');
  mapWeaponHost.redraw();
}
function showAimTip(e) {
  const tip = document.getElementById('aimTip'); if (!tip) return;
  const on = !!(app.aim && e && e.pointerType === 'mouse');
  tip.classList.toggle('hidden', !on); tip.classList.toggle('flex', on);
  if (on) {
    tip.style.left = `${e.clientX + 16}px`; tip.style.top = `${e.clientY + 18}px`;
    document.getElementById('aimRange').textContent = aimRangeText(e);
  }
}
// distance from the shooter to the square under the pointer, and the DV there (the same tables the server rolls against)
function aimRangeText(e) {
  const bm = app.bm, aim = app.aim; if (!bm || !aim) return '';
  const data = bm.data(), shooter = data.tokens.find(t => t.id === aim.tokenId);
  const w = mapWeaponHost.weapon(aim.tokenId, aim.index); if (!shooter || !w) return '';
  const p = bm.cellAt(e), from = Battlemap.posOf(shooter, data.playerPos);
  if (p.x < 0 || p.y < 0 || p.x >= data.cols || p.y >= data.rows) return '';
  const m = 2 * Battlemap.distance(from, p);   // a square is 2 m/yds
  const C = window.CPCombat;
  if (w.auto ? !w.autoType : !w.table) return `${m} M · NO RANGE TABLE`;
  const dv = w.auto ? C.autofireDv(w.autoType, m) : C.singleDv(w.table, m);
  return dv == null ? `${m} M · OUT OF RANGE` : `${m} M · DV ${dv}${!w.auto && m >= 51 && w.atkFar ? ` · +${w.atkFar} ATK` : ''}`;
}
// leave aiming; keepTool: the caller is switching to another tool itself
function stopMapAim(keepTool) {
  if (!app.aim) return;
  const prev = app.aim.prevTool; app.aim = null;
  showAimTip(null);
  if (app.bm && !keepTool) app.bm.setTool(prev && prev !== 'target' ? prev : 'select');
  mapWeaponHost.redraw();
}
function mapCanTarget(t) {
  return !!(app.aim && !app.cached && t && t.id !== app.aim.tokenId && (t.kind === 'pc' || t.kind === 'npc'));
}
// the map's targeting options for Battlemap.create (tokens and cover squares)
function mapTargetOptions() {
  return {
    canTarget: t => mapCanTarget(t),
    onTarget: t => { const aim = app.aim; if (!aim || !mapCanTarget(t)) return; stopMapAim(); mapWeaponAmmo(aim.tokenId, aim.index, 'fire', t.id); },
    // cover squares can be shot too (always hit, damage off their HP)
    canTargetCell: () => !!(app.aim && !app.cached),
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
  app.ammoBusy = true; mapWeaponHost.redraw();
  let data = null, error = null;
  try {
    ({ data, error } = await mapWeaponHost.call(tokenId, index, { p_action: action, p_target: target || null,
      p_aim: target && !String(target).startsWith('cell:') && app.aimHead && !w.auto ? 'head' : null,
      p_ammo: ammo || null, p_mode: Number.isInteger(mode) ? mode : null }));
  } catch (e) { error = { message: String(e?.message || e) }; }
  app.ammoBusy = false;
  if (error) { mapWeaponHost.redraw(); showToast(errText(error), true); return; }
  data = data || {};
  const shot = data.attack || null;
  if (shot) { shotSeen[shot.id] = shot.status; app.aimHead = false; }   // an aimed shot is one shot: HEAD switches off
  await mapWeaponHost.done(tokenId, index, data);
  mapWeaponHost.redraw();
  if (shot) showToast(shot.status === 'pending' ? `${shot.loc === 'head' ? 'Aimed at the head. ' : ''}Waiting for ${mapWeaponHost.waitingFor(shot)}.` : shotOutcomeText(shot));
  else if (data.msg) showToast(data.msg);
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
  const rows = shown.map(e => {
    const cur = e.token === init.current, rolled = e.total != null;
    const kind = e.mine ? 'You' : e.kind === 'pc' ? 'Player' : 'NPC';
    const how = rolled && (gm || e.mine) ? ` · INIT ${e.base} + ${shotDice(e.dice)}` : '';
    const roll = !rolled && (gm || e.mine)
      ? `<button type="button" class="${gm ? 'btn-outline' : 'btn-red'} px-2 py-[3px] text-[11px]" onclick="initAct('roll', '${escapeHtml(e.token)}')" ${busy ? 'disabled' : ''}>ROLL</button>` : '';
    return `<li class="flex items-center gap-2 py-1.5 px-1.5${cur ? ' bg-netred-tint shadow-[inset_3px_0_0_#b20000]' : ''}${e.token === wrapAt ? ' !border-t-2 !border-netred-crimson' : ''}"${cur ? ' aria-current="true"' : ''}>
        <span class="w-3 text-netred-crimson text-[11px] font-black" aria-hidden="true">${cur ? '&#9654;' : ''}</span>
        <span class="flex-1 min-w-0"><span class="block text-[12px] font-black uppercase truncate">${escapeHtml(e.name)}${e.hidden ? ' <span class="text-netred-muted">· hidden</span>' : ''}</span>
        <span class="block text-[11px] text-netred-muted">${kind}${how}</span></span>
        ${roll}
        <span class="w-8 text-right text-[16px] font-black ${rolled ? 'text-netred-crimson' : 'text-netred-muted'}">${rolled ? e.total : '\u2014'}</span>
      </li>`;
  }).join('');
  const anyRolled = list.some(e => e.total != null), npcsLeft = list.some(e => e.kind === 'npc' && e.total == null);
  const btn = (cls, action, label, on) => `<button type="button" class="${cls} flex-1" onclick="initAct('${action}')" ${busy || !on ? 'disabled' : ''}>${label}</button>`;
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
