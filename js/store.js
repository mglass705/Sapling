/*
  store.js: keeps all of a student's Sapling data in their own browser.
  Nothing is sent to a server. Backups are a downloadable JSON file.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
const Sapling = (() => {
  // Your own data and the demo live in separate places, so trying the demo can never touch yours.
  // Demo mode lasts for this browser tab only; closing the tab or pressing "Exit demo" ends it.
  // A "fresh" profile (for showing someone else how to set up Sapling) also gets its own place, so it never touches yours.
  const REAL = 'sapling.v1', DEMO = 'sapling.demo', FRESH = 'sapling.fresh', PREV = 'sapling.v1.before-load';
  const mode = () => { try { return sessionStorage.getItem('sapling.mode') || ''; } catch (e) { return ''; } };
  const isDemo = () => mode() === 'demo';
  const isFresh = () => mode() === 'fresh';
  const KEY = isDemo() ? DEMO : isFresh() ? FRESH : REAL;
  const empty = () => ({ profile: null, contacts: [], applications: [], library: [], updated: null });

  function enterDemo(sample) {
    try { sessionStorage.setItem('sapling.mode', 'demo'); localStorage.setItem(DEMO, JSON.stringify(Object.assign(empty(), sample, { sample: true, updated: new Date().toISOString() }))); } catch (e) { return false; }
    return true;
  }
  function enterFresh() {
    try { sessionStorage.setItem('sapling.mode', 'fresh'); localStorage.removeItem(FRESH); } catch (e) { return false; }
    return true;
  }
  // The first name on this browser's own Sapling, if it has one (used to ask "open yours, or start fresh?")
  function ownerName() {
    try { const r = JSON.parse(localStorage.getItem(REAL) || 'null'); return r && r.profile && !r.sample ? String(r.profile.name || '').split(/\s+/)[0] : ''; } catch (e) { return ''; }
  }
  function exitDemo() { try { sessionStorage.removeItem('sapling.mode'); } catch (e) { /* fine */ } }
  // One step back: the data that was here before a backup was loaded over it
  function hasPrevious() { try { return KEY === REAL && !!localStorage.getItem(PREV); } catch (e) { return false; } }
  function restorePrevious() {
    try { const old = localStorage.getItem(PREV); if (!old) return false; localStorage.setItem(PREV, localStorage.getItem(REAL) || ''); localStorage.setItem(REAL, old); return true; } catch (e) { return false; }
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? Object.assign(empty(), JSON.parse(raw)) : empty();
    } catch (e) {
      return empty();
    }
  }

  let ownSave = '';
  function save(data) {
    data.updated = new Date().toISOString();
    ownSave = data.updated;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function openDB() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('sapling-files', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  function fileOp(mode, fn) {
    return openDB().then((db) => new Promise((res, rej) => {
      const t = db.transaction('files', mode);
      const req = fn(t.objectStore('files'));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
    }));
  }
  const putFile = (id, blob) => fileOp('readwrite', (st) => st.put(blob, id));
  const getFile = (id) => fileOp('readonly', (st) => st.get(id));
  const delFile = (id) => fileOp('readwrite', (st) => st.delete(id));
  const toDataURL = (blob) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });

  async function exportFile(data) {
    const out = JSON.parse(JSON.stringify(data));
    out.files = {};
    for (const item of data.library || []) {
      for (const f of item.files || []) {
        try { const blob = await getFile(f.id); if (blob) out.files[f.id] = await toDataURL(blob); } catch (e) { /* skip unreadable file */ }
      }
    }
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sapling-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function importFile(file) {
    const parsed = JSON.parse(await file.text());
    if (typeof parsed !== 'object' || parsed === null || !('contacts' in parsed || 'profile' in parsed)) throw new Error('Not a Sapling backup');
    const files = parsed.files || {};
    delete parsed.files;
    for (const id of Object.keys(files)) {
      try { await putFile(id, await (await fetch(files[id])).blob()); } catch (e) { /* skip */ }
    }
    const data = Object.assign(empty(), parsed);
    delete data.sample;
    try { const cur = localStorage.getItem(KEY); if (cur && KEY === REAL) localStorage.setItem(PREV, cur); } catch (e) { /* fine */ }
    save(data);
    return data;
  }

  // Pressing Enter in a text box moves to the next field instead of saving and closing the form.
  function noEnterSubmit(form) {
    form.addEventListener('keydown', (e) => {
      const t = e.target;
      if (e.key !== 'Enter' || t.tagName !== 'INPUT' || ['checkbox', 'radio', 'file', 'submit', 'button'].includes(t.type)) return;
      e.preventDefault();
      const fields = [...form.querySelectorAll('input:not([type=hidden]):not([type=file]), select, textarea')].filter((x) => !x.disabled && x.offsetParent);
      const next = fields[fields.indexOf(t) + 1];
      if (next) next.focus();
    });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Metro areas: suburbs and nicknames count as the city people actually mean
  const METROS = [
    ['Seattle', /\b(seattle|bellevue|kirkland|redmond|bothell|issaquah|sammamish|renton|tukwila|mercer island|lynnwood|everett|tacoma|woodinville|kent)\b/i],
    ['New York', /\b(new york|nyc|ny,?\s*ny|manhattan|brooklyn|queens|bronx|jersey city|hoboken|stamford|greenwich|white plains)\b|^\s*ny\s*$/i],
    ['San Francisco', /\b(san francisco|sf|bay area|palo alto|menlo park|san mateo|oakland|san jose|mountain view|redwood city)\b/i],
    ['Los Angeles', /\b(los angeles|la|santa monica|beverly hills|century city|pasadena|irvine|newport beach)\b/i],
    ['Chicago', /\b(chicago|evanston|oak brook|naperville)\b/i],
    ['Boston', /\b(boston|cambridge)\b/i],
    ['Portland', /\b(portland|lake oswego|beaverton|vancouver,?\s*wa)\b/i],
    ['Spokane', /\b(spokane|liberty lake|coeur d'alene)\b/i],
    ['Dallas', /\b(dallas|fort worth|plano|irving)\b/i],
    ['Denver', /\b(denver|boulder)\b/i],
    ['Charlotte', /\bcharlotte\b/i],
    ['Raleigh', /\b(raleigh|durham|chapel hill)\b/i]
  ];
  function metro(loc) {
    const s = String(loc || '').trim();
    if (!s) return '';
    const hit = METROS.find(([, re]) => re.test(s));
    return hit ? hit[0] : s.split(/,|\sand\s|\sarea\b/i)[0].replace(/\(.*?\)/g, '').trim();
  }

  // If Sapling changes in another tab, or the browser shows a saved copy of this page after "Back",
  // reload so the page never shows old details. If you're in the middle of a form, ask instead.
  const loadedAt = (load().updated) || '';
  function stale() { const u = load().updated || ''; return u !== loadedAt && u !== ownSave; }
  function freshen() {
    if (!stale()) return;
    const busy = [...document.querySelectorAll('form')].some((f) => !f.hidden && f.offsetParent && f.id !== 'test-form');
    if (!busy) { location.reload(); return; }
    if (document.getElementById('stale-note')) return;
    const n = document.createElement('p');
    n.id = 'stale-note';
    n.className = 'notice stale-note';
    n.innerHTML = 'Sapling was updated somewhere else. <button type="button" class="link-btn">Refresh to see it</button>';
    n.querySelector('button').addEventListener('click', () => location.reload());
    (document.querySelector('main') || document.body).prepend(n);
  }
  window.addEventListener('pageshow', (e) => { if (e.persisted) freshen(); });
  window.addEventListener('storage', (e) => { if (e.key === KEY) freshen(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) freshen(); });

  // A strip across every page while you're in the demo
  document.addEventListener('DOMContentLoaded', () => {
    if (!isDemo() && !isFresh()) return;
    const bar = document.createElement('div');
    bar.className = 'demo-bar';
    bar.innerHTML = isDemo()
      ? '<span><strong>Demo:</strong> made-up people. Your own Sapling is saved separately and untouched.</span> <button type="button">Exit demo</button>'
      : '<span><strong>Fresh profile:</strong> kept separate in this tab, so your own Sapling is untouched. Download a backup from the Lobby to keep this one.</span> <button type="button">Back to mine</button>';
    bar.querySelector('button').addEventListener('click', () => { exitDemo(); location.href = 'app.html'; });
    document.body.prepend(bar);
    document.body.classList.add('in-demo');
  });

  return { load, save, exportFile, importFile, esc, empty, putFile, getFile, delFile, noEnterSubmit, metro, isDemo, isFresh, enterDemo, enterFresh, ownerName, exitDemo, hasPrevious, restorePrevious };
})();
