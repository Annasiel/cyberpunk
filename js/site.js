// What every page shares: the theme, the account, and text made safe for HTML.
// Classic script, loaded first in <head> and not deferred, so the theme is on before anything is drawn.
'use strict';

// ---------- The database (Supabase). This key is public by design: the server's rules decide who sees what. ----------
const SUPABASE_URL = 'https://uqunjccerypqfycyctjr.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_-esM-BG26Eaj5R82s_C_XA_nQ-TfMEv';

// The page's own { client, user } once it has one: pages keep these in different places.
let account = { client: null, user: null };
function useAccount(pageAccount) { account = pageAccount; }

// ---------- Text ----------
// text someone typed, made safe to put in HTML
function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// "Mara Voss" -> MV, for a card with no picture
function initials(name) {
  const words = String(name || '?').trim().split(/\s+/).filter(Boolean);
  return escapeHtml(((words[0]?.[0] || '?') + (words[1]?.[0] || '')).toUpperCase());
}

// ---------- Firefox for Android ----------
// Its address bar sliding in and out makes bottom-pinned bars jump (Mozilla bug 1797964). On phones the page
// scrolls inside <body> instead, so that bar never hides (base.css).
if (/Android/i.test(navigator.userAgent) && /Firefox\//.test(navigator.userAgent)) document.documentElement.classList.add('ff-android');

// ---------- Theme ----------
// Kept on this device and, signed in, in the account, so every page and device matches.
// With nothing chosen yet, it follows the device's own setting.
const THEME_KEY = 'cpred_theme_v1';
const THEME_META_KEY = 'cpred_theme';
const deviceIsDark = window.matchMedia('(prefers-color-scheme: dark)');
const isTheme = t => t === 'dark' || t === 'light';
const isDark = () => document.documentElement.classList.contains('theme-dark');

function getSavedTheme() {
  let t = null;
  try { t = localStorage.getItem(THEME_KEY); } catch (_) { /* storage off */ }
  return isTheme(t) ? t : null;
}
function applyTheme(theme, persist) {
  document.documentElement.classList.toggle('theme-dark', theme === 'dark');
  if (persist) { try { localStorage.setItem(THEME_KEY, theme); } catch (_) { /* storage off */ } }
  syncThemeToggle();
}
// the header button shows what a click switches to
function syncThemeToggle() {
  const button = document.getElementById('themeToggle');
  if (!button) return;
  button.querySelector('.nav-icon').textContent = isDark() ? '☀' : '☾';
  button.setAttribute('aria-pressed', isDark());
  button.title = isDark() ? 'Switch to light mode' : 'Switch to dark mode';
  button.setAttribute('aria-label', button.title);
}
function toggleTheme() {
  const theme = isDark() ? 'light' : 'dark';
  applyTheme(theme, true);
  saveThemeToAccount(theme);
}
async function saveThemeToAccount(theme) {
  if (!account.client || !account.user || account.user.user_metadata?.[THEME_META_KEY] === theme) return;
  try {
    const { data, error } = await account.client.auth.updateUser({ data: { [THEME_META_KEY]: theme } });
    if (!error && data?.user) account.user = data.user;
  } catch (_) { /* it still applies on this device */ }
}
// on sign-in the account's theme wins; an account with none takes this device's choice
function syncThemeWithAccount(user) {
  if (!user) return;
  const theme = user.user_metadata?.[THEME_META_KEY], saved = getSavedTheme();
  if (isTheme(theme)) applyTheme(theme, true);
  else if (saved) saveThemeToAccount(saved);
}
// The saved session can hold an old copy of the account (the theme was changed on another device since): ask for the current one.
async function refreshAccountTheme() {
  if (!account.client || !account.user) return;
  try {
    const { data, error } = await account.client.auth.getUser();
    if (!error && data?.user) account.user = data.user;
  } catch (_) { /* use what we have */ }
  syncThemeWithAccount(account.user);
}

applyTheme(getSavedTheme() || (deviceIsDark.matches ? 'dark' : 'light'), false);
document.addEventListener('DOMContentLoaded', syncThemeToggle);
deviceIsDark.addEventListener('change', e => { if (!getSavedTheme()) applyTheme(e.matches ? 'dark' : 'light', false); });
window.addEventListener('storage', e => { if (e.key === THEME_KEY && isTheme(e.newValue)) applyTheme(e.newValue, false); });   // changed in another tab

// ---------- Sign in: the card on Home and both portals ----------
function setAuthMsg(text, ok) {
  const el = document.getElementById('authMsg');
  el.textContent = text || '';
  el.classList.toggle('ok', Boolean(text && ok));
}
async function signIn() {
  const email = document.getElementById('authEmail').value.trim(), password = document.getElementById('authPassword');
  if (!email || !password.value) { setAuthMsg('Enter your email and password.'); return; }
  setAuthMsg('Signing in…', true);
  const { error } = await account.client.auth.signInWithPassword({ email, password: password.value });
  if (error) setAuthMsg(error.message || 'Sign-in failed.');
  else password.value = '';
}
async function signUp() {
  const email = document.getElementById('authEmail').value.trim(), password = document.getElementById('authPassword');
  if (!email || !password.value) { setAuthMsg('Enter an email and a password first.'); return; }
  const { data, error } = await account.client.auth.signUp({ email, password: password.value });
  if (error) setAuthMsg(error.message || 'Could not create the account.');
  else if (!data?.session) setAuthMsg('Account created. Check your email to confirm it, then sign in.', true);
  password.value = '';
}
