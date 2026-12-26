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
  if (!list.length) return '<span>No role</span>';
  return list.map(r => `<span>${escapeHtml(r.role)}${Number(r.rank) ? `<b>${Number(r.rank)}</b>` : ''}</span>`).join('');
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
  btn.querySelector('.tt-icon').textContent = dark ? '☀' : '☾';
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
// Sign in
// ---------------------------------------------------------------------
function setAuthMsg(text, ok) {
  const el = document.getElementById('authMsg');
  el.textContent = text || '';
  el.className = `cp-auth-msg ${text && ok ? 'ok' : ''}`;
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

// ---------- Dropdowns: the same custom menus as the character sheet ----------
// (copied from the sheet's enhanceSelect / syncCustomSelect, plus type-to-search). Every <select> the
// page draws is turned into one automatically; the real <select> stays underneath and fires 'change'.
let activeOpenCpMenu = null;
function closeAllCustomSelects() {
  document.querySelectorAll('.cp-select-wrap.open').forEach(w => w.classList.remove('open'));
  document.querySelectorAll('.cp-select-menu.open').forEach(m => m.classList.remove('open'));
  activeOpenCpMenu = null;
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.cp-select-wrap') && !e.target.closest('.cp-select-menu')) closeAllCustomSelects();
});
window.addEventListener('resize', () => {
  if (window.cpSearchHold && window.cpSearchHold()) return;
  closeAllCustomSelects();
});
window.addEventListener('scroll', (e) => {
  if (window.cpSearchHold && window.cpSearchHold()) return;
  if (activeOpenCpMenu && e.target !== activeOpenCpMenu && !activeOpenCpMenu.contains(e.target)) closeAllCustomSelects();
}, { capture: true, passive: true });

function syncCustomSelect(selectEl) {
  if (!selectEl || !selectEl._cpWrap) return;
  const btn = selectEl._cpBtn;
  const menu = selectEl._cpMenu;
  const selectedOpt = selectEl.options[selectEl.selectedIndex];
  btn.textContent = selectedOpt ? selectedOpt.textContent : '';
  btn.disabled = Boolean(selectEl.disabled);

  menu.innerHTML = '';
  Array.from(selectEl.children).forEach(child => {
    if (child.tagName === 'OPTGROUP') {
      const lbl = document.createElement('div');
      lbl.className = 'cp-select-group-label';
      lbl.textContent = child.label;
      menu.appendChild(lbl);

      Array.from(child.children).forEach(opt => {
        menu.appendChild(buildCustomSelectItem(selectEl, opt));
      });
    } else if (child.tagName === 'OPTION') {
      menu.appendChild(buildCustomSelectItem(selectEl, child));
    }
  });
}

function buildCustomSelectItem(selectEl, opt) {
  const item = document.createElement('div');
  item.className = 'cp-select-item';
  if (opt.selected) item.classList.add('selected');
  if (opt.disabled) item.classList.add('disabled');
  item.textContent = opt.textContent;
  item.addEventListener('click', (e) => {
    e.stopPropagation();
    if (opt.disabled) return;
    selectEl.value = opt.value;
    selectEl.dispatchEvent(new Event('change', { bubbles: true }));
    closeAllCustomSelects();
  });
  return item;
}

function enhanceSelect(selectEl) {
  if (!selectEl) return;
  if (selectEl._cpWrap) {
    syncCustomSelect(selectEl);
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'cp-select-wrap';
  if (selectEl.classList.contains('flex-1')) wrap.classList.add('flex-1', 'min-w-0');
  if (selectEl.classList.contains('w-24')) wrap.classList.add('w-24', 'shrink-0');
  if (selectEl.classList.contains('w-28')) wrap.classList.add('w-28', 'shrink-0');

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cp-select-btn';

  const menu = document.createElement('div');
  menu.className = 'cp-select-menu';
  document.body.appendChild(menu);

  selectEl.classList.add('hidden');
  selectEl.parentNode.insertBefore(wrap, selectEl);
  wrap.appendChild(btn);
  wrap.appendChild(selectEl);

  selectEl._cpWrap = wrap;
  selectEl._cpBtn = btn;
  selectEl._cpMenu = menu;

  selectEl.addEventListener('change', () => {
    syncCustomSelect(selectEl);
  });

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (btn.disabled) return;
    const isAlreadyOpen = wrap.classList.contains('open');
    closeAllCustomSelects();
    if (!isAlreadyOpen) {
      syncCustomSelect(selectEl);
      const rect = btn.getBoundingClientRect();
      const isMobile = window.innerWidth < 640;
      const viewportPad = 8;
      const desiredMin = isMobile ? Math.max(rect.width, window.innerWidth - viewportPad * 2) : Math.max(rect.width, 280);
      const finalWidth = Math.min(desiredMin, window.innerWidth - viewportPad * 2);
      menu.style.width = `${finalWidth}px`;
      menu.style.minWidth = `${finalWidth}px`;
      menu.style.maxWidth = `${window.innerWidth - viewportPad * 2}px`;
      menu.style.left = isMobile
        ? `${viewportPad}px`
        : `${Math.max(viewportPad, Math.min(rect.left, window.innerWidth - finalWidth - viewportPad))}px`;
      const spaceBelow = window.innerHeight - rect.bottom;
      // the list never runs off the screen: it is only as tall as the room on the side it opens to (260px at most)
      const above = spaceBelow < 200 && rect.top > 220;
      menu.dataset.fit = `${Math.max(120, Math.min(260, (above ? rect.top : spaceBelow) - 3 - viewportPad))}px`;
      menu.style.maxHeight = menu.dataset.fit;
      if (above) {
        menu.style.top = 'auto';
        menu.style.bottom = `${window.innerHeight - rect.top + 3}px`;
      } else {
        menu.style.bottom = 'auto';
        menu.style.top = `${rect.bottom + 3}px`;
      }
      wrap.classList.add('open');
      menu.classList.add('open');
      activeOpenCpMenu = menu;
    }
  });

  syncCustomSelect(selectEl);
}

function enhanceAllSelects(root = document) {
  root.querySelectorAll('select').forEach(sel => {
    enhanceSelect(sel);
    if (sel._cpWrap && sel.classList.contains('w-full')) {
      sel._cpWrap.classList.add('w-full');
    }
  });
}

// the portals redraw with innerHTML: dress up any <select> that appears, and drop menus whose select is gone
new MutationObserver(muts => {
  let added = false;
  muts.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && (n.tagName === 'SELECT' || n.querySelector?.('select'))) added = true; }));
  if (added) enhanceAllSelects(document);
  document.querySelectorAll('body > .cp-select-menu').forEach(menu => {
    if (![...document.querySelectorAll('select')].some(sel => sel._cpMenu === menu)) menu.remove();
  });
}).observe(document.body, { childList: true, subtree: true });
enhanceAllSelects(document);

// ---------- Type to search in the dropdowns ----------
(function () {
  const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const openMenu = () => document.querySelector('.cp-select-menu.open');
  const openBtn = () => document.querySelector('.cp-select-wrap.open > .cp-select-btn');
  const shown = (menu) => [...menu.querySelectorAll('.cp-select-item:not(.disabled)')].filter(el => !el.hidden);

  // the resize/scroll handlers ask this, so the phone keyboard opening doesn't close the list
  window.cpSearchHold = function () {
    const el = document.activeElement;
    if (!touch || !el || !el.classList.contains('cp-select-search')) return false;
    fitAboveKeyboard(el.closest('.cp-select-menu'));
    return true;
  };
  function fitAboveKeyboard(menu) {
    const vv = window.visualViewport;
    if (!menu || !vv) return;
    Object.assign(menu.style, { left: '8px', width: `${vv.width - 16}px`, minWidth: '0', maxWidth: `${vv.width - 16}px`, top: `${vv.offsetTop + 8}px`, bottom: 'auto', maxHeight: `${Math.min(320, vv.height - 16)}px` });
  }
  window.visualViewport?.addEventListener('resize', () => window.cpSearchHold());

  function highlight(menu, item) {
    menu.querySelectorAll('.cp-select-item.is-active').forEach(el => el.classList.remove('is-active'));
    if (item) { item.classList.add('is-active'); item.scrollIntoView({ block: 'nearest' }); }
  }
  function filter(menu) {
    const words = menu.querySelector('.cp-select-search').value.toLowerCase().split(/\s+/).filter(Boolean);
    let group = '', label = null, any = false;
    const above = menu.dataset.above === '1';
    [...menu.children].forEach(el => {
      if (el.classList.contains('cp-select-group-label')) {
        label = el; el.hidden = true; group = el.textContent.toLowerCase();
      } else if (el.classList.contains('cp-select-item')) {
        const text = `${group} ${el.textContent.toLowerCase()}`;
        el.hidden = !words.every(w => text.includes(w));
        if (!el.hidden) { any = true; if (label) label.hidden = false; }
      }
    });
    menu.querySelector('.cp-select-none').hidden = any;
    highlight(menu, words.length ? shown(menu)[0] : null);
    const btn = openBtn();
    if (above && btn && !(touch && document.activeElement?.classList.contains('cp-select-search'))) {
      menu.style.top = `${Math.max(6, btn.getBoundingClientRect().top - menu.offsetHeight - 3)}px`;
      menu.style.bottom = 'auto';
    }
  }
  function ensureSearch(menu) {
    let input = menu.querySelector('.cp-select-search');
    if (input) return input;
    const btn = openBtn();
    menu.style.maxHeight = menu.dataset.fit || '';   // back to what fits where it opened
    menu.style.width = `${menu.offsetWidth}px`; // keep the width steady while filtering
    menu.dataset.above = btn && menu.getBoundingClientRect().top < btn.getBoundingClientRect().top ? '1' : '0';
    input = document.createElement('input');
    input.type = 'text';
    input.className = 'cp-select-search sticky top-0 z-[3] block box-border w-full h-[34px] max-sm:h-[40px] m-0 px-2 py-0 border-0 border-b-2 border-solid border-netred-crimson rounded-none outline-none shadow-none bg-inherit text-black font-mono text-[11px] font-bold leading-[1.3] placeholder:text-black/35 [.theme-dark_&]:text-[#e9e9ec] [.theme-dark_&]:placeholder:text-[#e9e9ec]/35'; // same look as the list items (Tailwind)
    input.placeholder = 'Type to search\u2026';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('data-no-autosave', 'true');
    input.setAttribute('aria-label', 'Search this list');
    input.addEventListener('input', (e) => { e.stopPropagation(); filter(menu); });
    input.addEventListener('change', (e) => e.stopPropagation());
    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('focus', () => window.cpSearchHold());
    const none = document.createElement('div');
    none.className = 'cp-select-none';
    none.textContent = 'No matches';
    none.hidden = true;
    menu.prepend(input);
    menu.append(none);
    return input;
  }

  new MutationObserver(muts => muts.forEach(m => {
    const menu = m.target;
    if (!menu.classList?.contains('cp-select-menu')) return;
    const open = menu.classList.contains('open');
    const wasOpen = String(m.oldValue || '').split(' ').includes('open');
    if (!open || wasOpen) return;
    const input = ensureSearch(menu);
    // on phones the keyboard only comes up if you tap the search box
    if (!touch) input.focus({ preventScroll: true });
  })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });

  function close(refocus) {
    const btn = openBtn();
    closeAllCustomSelects();
    if (refocus && btn) btn.focus({ preventScroll: true });
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    let menu = openMenu();
    const printable = e.key.length === 1 && e.key !== ' ';
    const t = e.target;
    if (!menu) {
      // typing on a closed, focused dropdown opens it
      if (!printable || !t.classList?.contains('cp-select-btn') || t.disabled) return;
      e.preventDefault(); e.stopPropagation();
      t.click();
      menu = openMenu();
      if (!menu) return;
      const input = ensureSearch(menu);
      input.value = e.key;
      input.focus({ preventScroll: true });
      filter(menu);
      return;
    }
    const input = ensureSearch(menu);
    if (t !== input && t.matches?.('input, textarea')) return;
    if (e.key === 'Tab') { close(true); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); e.stopPropagation();
      const list = shown(menu);
      const at = list.findIndex(el => el.classList.contains('is-active'));
      const next = at < 0 ? 0 : (at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
      highlight(menu, list[next]);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault(); e.stopPropagation();
      const item = menu.querySelector('.cp-select-item.is-active:not([hidden])');
      if (item) { const btn = openBtn(); item.click(); btn?.focus({ preventScroll: true }); }
      return;
    }
    if (printable && t !== input) {
      e.preventDefault(); e.stopPropagation();
      input.value += e.key;
      input.focus({ preventScroll: true });
      filter(menu);
    }
  }, true);
})();

// a titled sub-box (black bar, the sheet's sub-section): the item modals group their fields with it
function boxHtml(title, inner, meta) {
  return `<div class="dark-box"><div class="sub-section-bar"><span>${title}</span>${meta ? `<span class="sub-section-bar-meta">${meta}</span>` : ''}</div><div class="p-2.5 space-y-2">${inner}</div></div>`;
}
