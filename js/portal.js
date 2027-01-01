// Shared by the GM Portal and the Player Portal: escaping, the theme (device + account), sign-in,
// the status toast, word-start search, the HQ catalogue and the custom dropdowns.
// Classic script, loaded before each portal's own script: what it calls on the page (app, renderAuthState, ...)
// is the portal's, looked up when it runs.
'use strict';
const numOr = (v, d) => (v === '' || v == null || !isFinite(Number(v))) ? d : Number(v);
function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const isPic = v => typeof v === 'string' && v.startsWith('data:image/');

function roleChips(roles) {
  const list = (Array.isArray(roles) ? roles : []).filter(r => r && r.role);
  if (!list.length) return '<span class="tag">No role</span>';
  return list.map(r => `<span class="tag">${escapeHtml(r.role)}${Number(r.rank) ? ` <b>${Number(r.rank)}</b>` : ''}</span>`).join('');
}

// ---------------------------------------------------------------------
// Theme: shared with the sheet and the NET tool (device + account)
// ---------------------------------------------------------------------
function getSavedTheme() {
  let t = null; try { t = localStorage.getItem(THEME_KEY); } catch (_) { /* storage off */ }
  return (t === 'dark' || t === 'light') ? t : null;
}
function syncThemeToggle() {
  const dark = document.documentElement.classList.contains('theme-dark');
  const btn = document.getElementById('themeToggle');
  if (!btn) return;
  btn.firstElementChild.textContent = dark ? '☀' : '☾';
  btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
  btn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  btn.setAttribute('aria-label', btn.title);
}
function applyTheme(theme, persist) {
  document.documentElement.classList.toggle('theme-dark', theme === 'dark');
  if (persist) { try { localStorage.setItem(THEME_KEY, theme); } catch (_) { /* storage off */ } }
  syncThemeToggle();
}
async function saveThemeToAccount(theme) {
  if (!app.client || !app.user) return;
  if (app.user.user_metadata && app.user.user_metadata[THEME_META_KEY] === theme) return;
  try {
    const { data, error } = await app.client.auth.updateUser({ data: { [THEME_META_KEY]: theme } });
    if (!error && data?.user) app.user = data.user;
  } catch (_) { /* theme still applies on this device */ }
}
function syncThemeWithAccount(user) {
  const acct = user?.user_metadata?.[THEME_META_KEY];
  if (acct === 'dark' || acct === 'light') applyTheme(acct, true);
  else { const local = getSavedTheme(); if (local) saveThemeToAccount(local); }
}
// The saved session can hold an old copy of the account's settings (e.g. the theme was changed on
// the sheet since). Ask the server for the current ones and apply the account's theme.
async function refreshAccountTheme() {
  if (!app.client || !app.user) return;
  try {
    const { data, error } = await app.client.auth.getUser();
    if (error || !data?.user) { syncThemeWithAccount(app.user); return; }
    app.user = data.user;
    syncThemeWithAccount(data.user);
  } catch (_) {
    syncThemeWithAccount(app.user);
  }
}

function toggleTheme() {
  const theme = document.documentElement.classList.contains('theme-dark') ? 'light' : 'dark';
  applyTheme(theme, true);
  saveThemeToAccount(theme);
}
window.addEventListener('storage', e => { if (e.key === THEME_KEY && (e.newValue === 'dark' || e.newValue === 'light')) applyTheme(e.newValue, false); });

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

// ---------------------------------------------------------------------
// Sign in
// ---------------------------------------------------------------------
function setAuthMsg(text, ok) {
  const el = document.getElementById('authMsg');
  el.textContent = text || '';
  el.classList.toggle('ok', Boolean(text && ok));
}
async function signIn() {
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  if (!email || !password) { setAuthMsg('Enter your email and password.'); return; }
  setAuthMsg('Signing in…', true);
  const { error } = await app.client.auth.signInWithPassword({ email, password });
  if (error) setAuthMsg(error.message || 'Sign-in failed.');
  else document.getElementById('authPassword').value = '';
}
async function signUp() {
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  if (!email || !password) { setAuthMsg('Enter an email and a password first.'); return; }
  const { data, error } = await app.client.auth.signUp({ email, password });
  if (error) setAuthMsg(error.message || 'Could not create the account.');
  else if (!data?.session) setAuthMsg('Account created. Check your email to confirm it, then sign in.', true);
  document.getElementById('authPassword').value = '';
}

// messages go to the status box in the bottom right, like the character sheet
let toastTimer = null;
function showToast(msg, long) {
  const el = document.getElementById('statusToast');
  const msgEl = document.getElementById('statusToastMsg');
  if (!el || !msgEl) return;
  msgEl.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), long ? 5000 : 2600);
}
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

// a box with a black title bar, inside a pop-up
function boxHtml(title, inner, meta) {
  return `<div class="subpanel"><div class="subpanel-bar"><span>${title}</span>${meta ? `<span class="subpanel-meta">${meta}</span>` : ''}</div><div class="subpanel-body">${inner}</div></div>`;
}

// an HP bar: how full it is, and the words on it
const hpBarHtml = (hp, max, text) => `<div class="hp-bar"><progress value="${Math.max(0, Number(hp) || 0)}" max="${Number(max) || 1}" aria-label="HP"></progress><span>${text}</span></div>`;
