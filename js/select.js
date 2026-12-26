// =============================================================================
// Dropdowns: one custom menu for every page (sheet, NET builder, GM and Player Portals, home)
// =============================================================================
// Every <select> a page draws is turned into one automatically; the real <select> stays underneath (hidden)
// and fires 'change' as before. syncCustomSelect(select) redraws one after its options change.
// Type to search: typing opens a focused dropdown, filters it, and arrows / Enter / Escape work as in a list.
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
  if (!selectEl) return;
  if (!selectEl._cpWrap) { enhanceSelect(selectEl); return; }   // not dressed up yet: do it now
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
  if (selectEl.classList.contains('entity-select-input')) wrap.classList.add('entity-select-input');   // the NET builder's row layout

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

// pages redraw with innerHTML: dress up any <select> that appears, and drop menus whose select is gone
// (a page can load this in its <head>: the watching starts once the body is there)
const whenBody = fn => (document.body ? fn() : document.addEventListener('DOMContentLoaded', fn, { once: true }));
whenBody(() => new MutationObserver(muts => {
  let added = false;
  muts.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && (n.tagName === 'SELECT' || n.querySelector?.('select'))) added = true; }));
  if (added) enhanceAllSelects(document);
  document.querySelectorAll('body > .cp-select-menu').forEach(menu => {
    if (![...document.querySelectorAll('select')].some(sel => sel._cpMenu === menu)) menu.remove();
  });
}).observe(document.body, { childList: true, subtree: true }));
whenBody(() => enhanceAllSelects(document));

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
    input.className = 'cp-select-search sticky top-0 z-[3] block box-border w-full h-[34px] max-sm:h-[40px] m-0 px-2 py-0 border-0 border-b-2 border-solid border-netred-crimson rounded-none outline-none shadow-none bg-inherit text-black font-mono text-[11px] max-sm:text-[16px] font-bold leading-[1.3] placeholder:text-black/35 [.theme-dark_&]:text-[#e9e9ec] [.theme-dark_&]:placeholder:text-[#e9e9ec]/35'; // same look as the list items (Tailwind)
    input.placeholder = 'Search...';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('data-no-autosave', 'true');
    input.setAttribute('aria-label', 'Search this list');
    input.addEventListener('input', (e) => { e.stopPropagation(); filter(menu); });
    input.addEventListener('change', (e) => e.stopPropagation());
    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('focus', () => window.cpSearchHold());
    // the same text size as this list's items (phones keep 16px, so the page doesn't zoom in)
    const sample = menu.querySelector('.cp-select-item');
    if (sample && !touch) input.style.fontSize = getComputedStyle(sample).fontSize;
    const none = document.createElement('div');
    none.className = 'cp-select-none';
    none.textContent = 'No matches';
    none.hidden = true;
    menu.prepend(input);
    menu.append(none);
    return input;
  }

  whenBody(() => new MutationObserver(muts => muts.forEach(m => {
    const menu = m.target;
    if (!menu.classList?.contains('cp-select-menu')) return;
    const open = menu.classList.contains('open');
    const wasOpen = String(m.oldValue || '').split(' ').includes('open');
    if (!open || wasOpen) return;
    const input = ensureSearch(menu);
    // on phones the keyboard only comes up if you tap the search box
    if (!touch) input.focus({ preventScroll: true });
  })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true }));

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
