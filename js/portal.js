// Shared by the GM Portal and the Player Portal: starting up, the copy each browser keeps, reduced motion,
// word-start search, NPC and gig words, and the HQ catalogue.
// Classic script, loaded before each portal's own script: what it calls on the page (app, renderAuthState, ...)
// is the portal's, looked up when it runs.
'use strict';
// ---------------------------------------------------------------------
// Starting up
// ---------------------------------------------------------------------
// an id handed over in the link (?c=, ?npc=), which then leaves the address bar
function takeLinkId(name) {
  try {
    const url = new URL(location.href), id = (url.searchParams.get(name) || '').trim().toLowerCase();
    url.searchParams.delete(name);
    history.replaceState(null, '', url.pathname + url.search + url.hash);
    return /^[0-9a-f-]{36}$/.test(id) ? id : '';
  } catch (_) { return ''; }
}
function openLinkedCampaign() {
  const id = takeLinkId('c');
  try { if (id) localStorage.setItem(SELECTED_KEY, id); } catch (_) { /* storage off: the last campaign opens */ }
}
const selectedCampaign = () => app.campaigns.find(c => c.id === app.selectedId) || null;

// options: for the database client   signedOut(): forget what belonged to the account
function startPortal({ options, signedOut }) {
  useAccount(app);
  if (!window.supabase?.createClient) {
    document.getElementById('authBox').hidden = false;
    setAuthMsg('Couldn\'t load the database library. Check your connection and reload.');
    return;
  }
  const open = first => {   // someone signed in
    setTimeout(refreshAccountTheme, 0);   // not awaited inside the auth callback
    if (first) showCache(app.user.id);
    setTimeout(loadCampaigns, 0);
    startRefreshing();
  };
  app.client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, options);
  app.client.auth.onAuthStateChange((event, session) => {
    const before = app.user?.id || null;
    app.user = session?.user || null;
    renderAuthState();
    if (app.user && app.user.id !== before) open(!before);
    if (!app.user) {
      setCached(false);
      clearInterval(app.refreshTimer);
      clearInterval(app.mapTimer);
      signedOut();
    }
  });
  renderAuthState();
  // in case the first sign-in event was missed
  app.client.auth.getSession().then(({ data }) => {
    if (!data?.session?.user || app.user) return;
    app.user = data.session.user;
    renderAuthState();
    open(true);
  }).catch(() => { /* the sign-in form stays up */ });
}

// ---------------------------------------------------------------------
// Instant start: this browser's copy of the last data it saw, shown while the real data loads.
// Look-only until then: see setCached.
// ---------------------------------------------------------------------
function setCached(on) {
  app.cached = on;
  document.body.classList.toggle('is-stale', on);
}
let keepTimer = null;
function keepCopy(contents) {   // contents(): what to keep, asked for once things settle
  if (!app.user || app.cached) return;
  clearTimeout(keepTimer);
  keepTimer = setTimeout(() => {
    if (!app.user) return;
    const copy = { user: app.user.id, at: Date.now(), ...contents() };
    const put = v => { try { localStorage.setItem(CACHE_KEY, v); return true; } catch (_) { return false; } };
    // pictures can be big: if the whole lot doesn't fit, keep everything but them
    if (!put(JSON.stringify(copy))) put(JSON.stringify(copy, (k, v) => (isPic(v) ? '' : v)));
  }, 400);
}
// this account's copy, if it's under two weeks old
function keptCopy(userId) {
  let c = null;
  try { c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (_) { /* none */ }
  return c && c.user === userId && Array.isArray(c.campaigns) && Date.now() - (Number(c.at) || 0) <= 14 * 864e5 ? c : null;
}

// ---------------------------------------------------------------------
// Small things both portals show
// ---------------------------------------------------------------------
const GIG_STATUS = [['open', 'Available'], ['active', 'In progress'], ['completed', 'Completed'], ['failed', 'Failed']];
const NPC_STATUS = [['active', 'Active'], ['down', 'Down'], ['dead', 'Dead'], ['missing', 'Missing']];
const ATTITUDES = [['hostile', 'Hostile'], ['unfriendly', 'Unfriendly'], ['neutral', 'Neutral'], ['friendly', 'Friendly'], ['ally', 'Ally']];
const labelOf = (list, key, fallback) => (list.find(x => x[0] === key) || [null, fallback])[1];

// Role: one of the ten roles or Other (same list as sheet contacts; stored as "occupation"). NPCs made
// before the field existed get one from their Title text (stored as "role") until the GM picks one.
const NPC_OCCS = ['Rockerboy', 'Solo', 'Netrunner', 'Tech', 'Medtech', 'Media', 'Exec', 'Lawman', 'Fixer', 'Nomad', 'Other'];
function npcOccupation(npc) {
  if (NPC_OCCS.includes(npc.occupation)) return npc.occupation;
  if (npc.occupation === '') return '';
  const title = String(npc.role || '').toLowerCase();
  return NPC_OCCS.find(o => o !== 'Other' && new RegExp(`\\b${o.toLowerCase()}s?\\b`).test(title)) || (title.trim() ? 'Other' : '');
}
// "1,000 eb · 80 IP"
function gigPayoutText(pay) {
  const eb = numOr(pay?.eb, 0), ip = numOr(pay?.ip, 0);
  return [eb ? `${eb.toLocaleString('en-US')} eb` : '', ip ? `${ip} IP` : ''].filter(Boolean).join(' · ');
}
function withParam(base, key, value) {
  try { const url = new URL(base, location.href); url.searchParams.set(key, value); return url.toString(); }
  catch (_) { return `${base}${base.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(value)}`; }
}

const numOr = (v, d) => (v === '' || v == null || !isFinite(Number(v))) ? d : Number(v);

const isPic = v => typeof v === 'string' && v.startsWith('data:image/');

function roleChips(roles) {
  const list = (Array.isArray(roles) ? roles : []).filter(r => r && r.role);
  if (!list.length) return '<span class="tag">No role</span>';
  return list.map(r => `<span class="tag">${escapeHtml(r.role)}${Number(r.rank) ? ` <b>${Number(r.rank)}</b>` : ''}</span>`).join('');
}

// ---------------------------------------------------------------------
// Reduce motion: this device's own choice (the dice on the ROLLS tickets land without rolling); the device's
// own reduce-motion setting counts too (battlemap.js motionReduced)
// ---------------------------------------------------------------------
function syncMotionToggle() {
  const btn = document.getElementById('motionToggle'); if (!btn) return;
  let on = false; try { on = localStorage.getItem('cpred_motion_v1') === 'reduce'; } catch (_) { /* storage off */ }
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.title = on ? 'Reduce motion: on' : 'Reduce motion: off';
  btn.setAttribute('aria-label', 'Reduce motion');
  // red when on
  btn.firstElementChild.classList.toggle('is-on', on);
}
function toggleMotion() {
  try {
    if (localStorage.getItem('cpred_motion_v1') === 'reduce') localStorage.removeItem('cpred_motion_v1');
    else localStorage.setItem('cpred_motion_v1', 'reduce');
  } catch (_) { /* storage off: nothing to keep */ }
  syncMotionToggle();
}
window.addEventListener('storage', e => { if (e.key === 'cpred_motion_v1') syncMotionToggle(); });
document.addEventListener('DOMContentLoaded', syncMotionToggle);

function flash(text, ok) { showToast(text, !ok); }

// Search: every typed word has to match the start of a word ("tech" finds Tech, not Medtech;
// "fix" finds Fixer; "guild boss" finds "Fixers guild boss").
function searchMatch(text, q) {
  const terms = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const t = String(text || '').toLowerCase();
  return terms.every(term => new RegExp(`(^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t));
}

// ---------------------------------------------------------------------
// Headquarters (No Place Like Home DLC). Effects are short summaries; the DLC has the full text.
// Every Improvement and every Upgrade costs 40 HQ IP. HQ IP comes from completed gigs
// (the same amount as the gig's IP) plus any adjustments the GM makes.
// ---------------------------------------------------------------------
const HQ_COST = 40;
const HQ_CATALOG = [
  { key: 'evidence_wall', name: 'Evidence Wall', base: 'Lawmen and Medias get +2 to the investigation skills it lists.', upgrade: 'Lawmen\'s bonus becomes +3. Medias add +1 to their Credibility Rank for the Believability of stories worked up here.' },
  { key: 'garage', name: 'Garage', base: 'Comes with a Compact Groundcar the crew owns but can\'t sell.', upgrade: 'A Nomad can spend a week of downtime to re-pick their Moto Role Ability choices, if all their vehicles are repaired and running.' },
  { key: 'lockup', name: 'Lockup', base: 'A soundproofed cell for one prisoner. Breaking out takes BODY 13 or more.', upgrade: 'Holds up to three prisoners. Lawmen get +2 to Interrogation against anyone held a day or longer.' },
  { key: 'lounge', name: 'Lounge', base: 'Fixers get +2 to the social skills it lists during in-person meetings held here.', upgrade: 'Fixers and Medias get +2 to checks for setting up in-person meetings with their contacts and sources.' },
  { key: 'medbay', name: 'Medbay', base: 'The crew heal as if their BODY were 2 higher. Medtechs get +2 to First Aid, Paramedic and Surgery.', upgrade: 'Medtechs can Upgrade, Fabricate and Invent street drugs with Science (Chemistry), as a Maker would.' },
  { key: 'morale_boost', name: 'Morale Boost', base: 'Monthly Lifestyle costs 50eb less per crew member.', tiers: [
    '1d6/2 Humanity back each month',
    'Heal as if BODY were 1 higher (stacks with Medbay)',
    '+1 LUCK',
    '1d6 Humanity back each month (replaces tier 1)',
    'Fixers +2 to Trading for pay raises; everyone else can haggle 20%',
    'Hustles: roll twice, keep either result',
    'Another +1 LUCK',
    'Hustles: roll twice, collect both (replaces tier 6)',
    '2d6, keep the highest, Humanity back each month (replaces tier 4)',
    'A custom benefit worked out with the GM'
  ] },
  { key: 'rent_reduction', name: 'Rent Reduction', base: 'Rent drops one category on the Real Estate table (corp-provided rows skipped). A Cube Hotel room drops to 100eb a month. No effect on rent-free HQs.', upgrade: 'One more bed (a room with GM approval) at no extra housing cost. Can be taken again, up to double the original beds.', maxUpgrades: 20 },
  { key: 'server_room', name: 'Server Room', base: 'The HQ gets its own NET Architecture, with 20,000eb of Home Security 2045 defenses to spend on it. No resale; unspent eb is lost.', upgrade: 'Netrunners can Upgrade, Fabricate and Invent cyberdecks, hardware and programs as a Maker, using Interface as their Expertise.' },
  { key: 'studio', name: 'Studio', base: 'Rockerboys get +2 to the artistic skills it lists while working here.', upgrade: 'A Rockerboy can spend downtime weeks polishing one project for stacking +2s. A natural 1 on a related check wipes them.' },
  { key: 'training_area', name: 'Training Area', base: 'Spend a week drilling one listed combat or athletic skill for +1 until the next mission\'s IP award.', upgrade: 'Solos drill two skills at once.' },
  { key: 'workshop', name: 'Workshop', base: 'When a Tech uses Upgrade, Fabrication or Invention Expertise here, they bank the same time on a second project.', upgrade: 'A third project at once.' },
  { key: 'workstation', name: 'Workstation', base: 'One Exec Team Member becomes a full crew member, earning IP and a pay share while the Workstation stays.', upgrade: 'That Team Member stays loyal no matter what and only leaves if betrayed. If an upgraded Workstation is lost, restoring it comes before any other spending, or they leave.' }
];
const hqDef = key => HQ_CATALOG.find(x => x.key === key) || null;
const hqMaxUpgrades = def => def.tiers ? def.tiers.length : (def.maxUpgrades || 1);
// what one installed Improvement does at its level, as HTML lines
function hqEffectHtml(def, level) {
  const lv = Math.max(0, Number(level) || 0);
  const base = `<p class="hq-fx"><b>Base</b>${escapeHtml(def.base)}</p>`;
  if (def.tiers) {
    return base + (lv ? `<ol class="hq-tiers">${def.tiers.slice(0, lv).map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ol>` : '')
      + (lv < def.tiers.length ? `<p class="hq-fx is-next"><b>Next</b>${escapeHtml(def.tiers[lv])}</p>` : '');
  }
  if (def.maxUpgrades > 1) {
    return base + `<p class="hq-fx ${lv ? '' : 'is-next'}"><b>${lv ? `Upgraded ×${lv}` : 'Upgrade'}</b>${escapeHtml(def.upgrade)}</p>`;
  }
  return base + `<p class="hq-fx ${lv ? '' : 'is-next'}"><b>${lv ? 'Upgraded' : 'Upgrade'}</b>${escapeHtml(def.upgrade)}</p>`;
}
function hqLevelLabel(def, level) {
  const lv = Math.max(0, Number(level) || 0);
  if (!lv) return 'Base';
  if (def.tiers) return `Tier ${lv}/${def.tiers.length}`;
  if (def.maxUpgrades > 1) return `+${lv} bed${lv === 1 ? '' : 's'}`;
  return 'Upgraded';
}

// an HP bar: how full it is, and the words on it
const hpBarHtml = (hp, max, text) => `<div class="hp-bar"><progress value="${Math.max(0, Number(hp) || 0)}" max="${Number(max) || 1}" aria-label="HP"></progress><span>${text}</span></div>`;
