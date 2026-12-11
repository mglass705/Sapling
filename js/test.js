/*
  test.js: the "Test Sapling" feedback page. Turns a tester's answers into plain text
  they can copy or download and send to Matthew. Nothing is sent to a server.
  Author: Matthew Glass (mglass2), BMIS 235 Final Project
  Written by Claude Code (AI) at Matthew's direction.
*/
(function () {
  const $ = (id) => document.getElementById(id);
  const form = $('test-form');
  const KEY = 'sapling.test';

  const QUESTIONS = [
    ['t1', 't1note', '1. Get set up'],
    ['t2', 't2note', '2. Add someone and tidy notes'],
    ['t3', 't3note', '3. Would you send the follow-up draft?'],
    ['t4', 't4note', '4. Add an application'],
    ['t5', 't5note', '5. Are the next steps useful?']
  ];

  function val(name) {
    const el = form.elements[name];
    if (!el) return '';
    if (el instanceof RadioNodeList) return el.value || '';
    return (el.value || '').trim();
  }

  function asText() {
    const lines = ['Sapling test feedback' + (val('who') ? ' from ' + val('who') : ''), new Date().toLocaleDateString(), ''];
    QUESTIONS.forEach(([pick, note, label]) => {
      lines.push(`${label}: ${val(pick) || 'no answer'}`);
      if (val(note)) lines.push(`   ${val(note)}`);
    });
    lines.push('');
    lines.push(`How I track recruiting now: ${val('now') || 'no answer'}`);
    lines.push(`How useful (1 to 5): ${val('useful') || 'no answer'}`);
    lines.push(`One thing I'd change: ${val('change') || 'no answer'}`);
    return lines.join('\n');
  }

  function save() {
    const all = {};
    Array.from(form.elements).forEach((el) => {
      if (!el.name) return;
      if (el.type === 'radio') { if (el.checked) all[el.name] = el.value; } else all[el.name] = el.value;
    });
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* storage can be off; the form still works */ }
  }

  function restore() {
    let all = {};
    try { all = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { all = {}; }
    Object.entries(all).forEach(([k, v]) => {
      const el = form.elements[k];
      if (!el) return;
      if (el instanceof RadioNodeList) Array.from(el).forEach((r) => { r.checked = r.value === v; });
      else el.value = v;
    });
  }

  function show(text) {
    $('out').textContent = text;
    $('out').hidden = false;
  }

  form.addEventListener('input', save);
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
  });

  $('copy').addEventListener('click', () => {
    const text = asText();
    show(text);
    const done = () => { $('status').textContent = 'Copied. Paste it in a message to Matthew.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => { $('status').textContent = 'Copy it from the box below.'; });
    } else {
      $('status').textContent = 'Copy it from the box below.';
    }
  });

  $('download').addEventListener('click', () => {
    const text = asText();
    show(text);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = 'Sapling feedback' + (val('who') ? ' ' + val('who').replace(/[^\w ]/g, '') : '') + '.txt';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    $('status').textContent = 'Downloaded.';
  });

  restore();
})();
