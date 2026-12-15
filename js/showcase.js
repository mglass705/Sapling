/*
  showcase.js: steps through the Showcase one part at a time (arrow keys, space, clicks or the
  buttons), keeps a timer for the two-minute limit, and copies the three problem lines from
  the home page so they are only ever written in one place.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const $ = (id) => document.getElementById(id);
  const scenes = [...document.querySelectorAll('.scene')];
  // The timer keeps running while you're out demoing the live site, and picks back up when you return
  const T_KEY = 'sapling.showStart';
  const getStart = () => { try { return Number(sessionStorage.getItem(T_KEY)) || 0; } catch (e) { return 0; } };
  const setStart = (v) => { try { if (v) sessionStorage.setItem(T_KEY, String(v)); else sessionStorage.removeItem(T_KEY); } catch (e) { /* fine */ } };
  let at = 0, started = getStart();
  if (started && Date.now() - started > 30 * 60 * 1000) { started = 0; setStart(0); } // stale from an earlier run

  function show(n, push) {
    at = Math.max(0, Math.min(scenes.length - 1, n));
    const go = () => {
      scenes.forEach((s, i) => { s.classList.toggle('on', i === at); s.setAttribute('aria-hidden', String(i !== at)); });
      $('count').textContent = `${at + 1} / ${scenes.length}`;
      [...$('dots').children].forEach((d, i) => d.setAttribute('aria-current', i === at ? 'step' : 'false'));
      $('prev').disabled = at === 0;
      $('next').disabled = at === scenes.length - 1;
    };
    if (document.startViewTransition && push) {
      const vt = document.startViewTransition(go);
      [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p && p.catch(() => {})); // a page change mid-fade is fine
    } else go();
    if (!started && at > 0) { started = Date.now(); setStart(started); }
    history.replaceState(null, '', '#' + scenes[at].id);
  }

  $('dots').innerHTML = scenes.map((s, i) => `<button type="button" aria-label="Go to ${s.getAttribute('aria-label')}" data-go="${i}"></button>`).join('');
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) { e.preventDefault(); show(Number(b.dataset.go), true); } });
  $('prev').addEventListener('click', () => show(at - 1, true));
  $('next').addEventListener('click', () => show(at + 1, true));
  $('full').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); });
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea')) return;
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); show(at + 1, true); }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); show(at - 1, true); }
    if (e.key === 'Home') show(0, true);
    if (e.key === 'End') show(scenes.length - 1, true);
    if (e.key === 'f' || e.key === 'F') $('full').click();
    if (e.key === 't' || e.key === 'T') { started = 0; setStart(0); } // back to 0:00, starts again on the next move
  });
  // Click the stage itself (not a link or button) to move forward
  $('stage').addEventListener('click', (e) => { if (!e.target.closest('a, button')) show(at + 1, true); });

  setInterval(() => {
    const s = started ? Math.floor((Date.now() - started) / 1000) : 0;
    const t = $('timer');
    t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    t.classList.toggle('over', s > 120);
  }, 500);

  // Matthew's own words live on the home page. Copy them in, exactly as written.
  fetch('index.html').then((r) => r.text()).then((html) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const lines = doc.querySelector('.problem-lines');
    if (lines) $('problem').innerHTML = lines.innerHTML;
    $('problem').querySelectorAll('.placeholder').forEach((p) => { p.textContent = 'Not written yet. Write it on the home page and it shows up here.'; });
  }).catch(() => {
    $('problem').innerHTML = '<div><dd>Open the home page to read the problem statement.</dd></div>';
  });

  const start = scenes.findIndex((sc) => '#' + sc.id === location.hash);
  show(start > 0 ? start : 0, false);
  window.addEventListener('hashchange', () => { const i = scenes.findIndex((sc) => '#' + sc.id === location.hash); if (i >= 0 && i !== at) show(i, true); });
})();
