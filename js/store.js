/*
  store.js: keeps all of a student's Sapling data in their own browser.
  Nothing is sent to a server. Backups are a downloadable JSON file.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
const Sapling = (() => {
  const KEY = 'sapling.v1';
  const empty = () => ({ profile: null, contacts: [], applications: [], library: [], updated: null });

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? Object.assign(empty(), JSON.parse(raw)) : empty();
    } catch (e) {
      return empty();
    }
  }

  function save(data) {
    data.updated = new Date().toISOString();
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

  return { load, save, exportFile, importFile, esc, empty, putFile, getFile, delFile, noEnterSubmit };
})();
