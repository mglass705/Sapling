/*
  theme.js: Light, Dark or System (follows your device). It runs before the page draws so there
  is no flash of the wrong colors, remembers your choice in this browser, and adds the switch to
  the menu. The Network map always stays dark, since its glowing web is made for a dark stage.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(function () {
  var KEY = 'sapling.theme';
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pref() {
    try { return localStorage.getItem(KEY) || 'dark'; } catch (e) { return 'dark'; }
  }
  function resolve(p) {
    if (root.hasAttribute('data-stage')) return 'dark';
    if (p === 'light' || p === 'dark') return p;
    return media && media.matches ? 'light' : 'dark';
  }
  function apply(p) {
    var t = resolve(p);
    root.setAttribute('data-theme', t);
    root.setAttribute('data-theme-pref', p);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'light' ? '#f5f6f2' : '#050907');
  }
  apply(pref());

  if (media && media.addEventListener) media.addEventListener('change', function () { if (pref() === 'system') apply('system'); });

  var ICONS = {
    light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>',
    dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 14.6A8.5 8.5 0 0 1 9.4 3.8a8.5 8.5 0 1 0 10.8 10.8z"/></svg>',
    system: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 16.5v4"/></svg>'
  };
  var NAMES = { light: 'Light', dark: 'Dark', system: 'System' };

  function sync() {
    var p = pref();
    var buttons = document.querySelectorAll('.theme-switch button');
    for (var i = 0; i < buttons.length; i++) buttons[i].setAttribute('aria-pressed', String(buttons[i].getAttribute('data-theme-choice') === p));
  }
  function choose(p) {
    try { localStorage.setItem(KEY, p); } catch (e) { /* the choice just won't be remembered */ }
    var go = function () { apply(p); sync(); };
    if (document.startViewTransition && !reduce) document.startViewTransition(go); else go();
  }
  window.addEventListener('storage', function (e) { if (e.key === KEY) { apply(pref()); sync(); } });

  // Opened from the Showcase? Remember it for this visit and offer a way back.
  try { if (/[?&]from=showcase\b/.test(location.search)) sessionStorage.setItem('sapling.fromShow', '1'); } catch (e) { /* fine */ }
  document.addEventListener('DOMContentLoaded', function () {
    var fromShow = false;
    try { fromShow = sessionStorage.getItem('sapling.fromShow') === '1'; } catch (e) { fromShow = false; }
    if (fromShow && !document.body.classList.contains('show')) {
      var back = document.createElement('a');
      back.href = 'showcase.html#home';
      back.className = 'back-to-show';
      back.textContent = '← Back to presentation';
      back.addEventListener('click', function () { try { sessionStorage.removeItem('sapling.fromShow'); } catch (e) { /* fine */ } });
      document.body.appendChild(back);
    }
  });
  document.addEventListener('DOMContentLoaded', function () {
    var head = document.querySelector('.site-head .wrap');
    if (!head || root.hasAttribute('data-stage')) return;
    var box = document.createElement('div');
    box.className = 'theme-switch';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Color theme');
    ['light', 'dark', 'system'].forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-theme-choice', p);
      b.setAttribute('aria-label', NAMES[p] + ' theme');
      b.title = NAMES[p] + (p === 'system' ? ' (match my device)' : '');
      b.innerHTML = ICONS[p];
      b.addEventListener('click', function () { choose(p); });
      box.appendChild(b);
    });
    head.appendChild(box);
    sync();
  });
})();
