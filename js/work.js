/*
  work.js: the "My work" library. Stores experience and files, and turns each
  item into an outline for talking about it in calls and interviews.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = Sapling.esc;
  let data = Sapling.load();
  let tab = 'all';
  let editingId = null;
  const MAX_FILE = 15 * 1024 * 1024;

  const TYPES = {
    'case-competition': { label: 'Case competitions', one: 'Case competition', asks: ['Tell me about a time you worked on a team.', 'Walk me through a project you are proud of.'] },
    'stock-pitch': { label: 'Stock pitches', one: 'Stock pitch', asks: ['Pitch me a stock.', 'Walk me through an investment idea and the risks.'] },
    'sector-report': { label: 'Sector reports', one: 'Sector report', asks: ["What's happening in a sector you follow?", 'How do you stay current on the markets?'] },
    'interview-case': { label: 'Interview cases', one: 'Interview case', asks: ['Walk me through how you approached the case.', 'What would you do differently?'] },
    'club-role': { label: 'Club roles', one: 'Club role', asks: ['Tell me about a leadership role.', 'Tell me about a time you took initiative.'] },
    'project': { label: 'Projects and events', one: 'Project or event', asks: ['Tell me about something you built or organized.', 'Why are you interested in finance?'] },
    'resume': { label: 'Resumes', one: 'Resume', asks: ['Walk me through your resume.', 'Tell me about yourself.'] },
    'source': { label: 'Sources I use', one: 'Source', asks: ['What do you read to stay current?'] }
  };

  const uid = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const fmtSize = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const notice = (msg) => { $('notice').textContent = msg; $('notice').hidden = false; };

  function renderTabs() {
    const counts = {};
    data.library.forEach((i) => { counts[i.type] = (counts[i.type] || 0) + 1; });
    const list = [['all', 'All', data.library.length]].concat(Object.entries(TYPES).map(([k, t]) => [k, t.label, counts[k] || 0]));
    $('tabs').innerHTML = list.map(([k, l, n]) =>
      `<button type="button" role="tab" class="tab${tab === k ? ' on' : ''}" aria-selected="${tab === k}" data-tab="${k}">${esc(l)} <span>${n}</span></button>`).join('');
  }

  function outline(it) {
    const rows = [];
    rows.push(['What it was', [it.title, it.org, it.date].filter(Boolean).join(', ')]);
    if (it.myRole) rows.push(['My role', it.myRole]);
    if (it.whatIDid) rows.push(['What I did', it.whatIDid]);
    if (it.result) rows.push(['What came of it', it.result]);
    if (it.skills) rows.push(['What it shows', it.skills]);
    return rows;
  }

  function renderSourcesAnswer() {
    const sources = data.library.filter((i) => i.type === 'source');
    const box = $('sources-answer');
    if (!sources.length || (tab !== 'all' && tab !== 'source')) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `<h2>When someone asks what you read</h2>
      <p class="muted">Name these, and say how you use each one. Specific beats long.</p>
      <ul class="answer-list">${sources.map((s) => `<li><strong>${esc(s.title)}</strong>${s.whatIDid ? `: ${esc(s.whatIDid)}` : ''}</li>`).join('')}</ul>`;
  }

  function render() {
    renderTabs();
    renderSourcesAnswer();
    const list = data.library.filter((i) => tab === 'all' || i.type === tab);
    if (!data.library.length) {
      $('items').innerHTML = '<div class="panel muted">Nothing here yet. Add a case competition, stock pitch, sector report, or anything else you have done.</div>';
      return;
    }
    $('items').innerHTML = list.map((it) => {
      const t = TYPES[it.type] || TYPES.project;
      const files = (it.files || []).map((f) => `<li><button type="button" class="link-btn" data-file="${esc(f.id)}" data-name="${esc(f.name)}">${esc(f.name)}</button> <span class="muted small">${fmtSize(f.size)}</span></li>`).join('');
      const body = it.type === 'resume'
        ? `<p class="small muted">Your latest resume, kept with your work. Check it from your profile.</p>`
        : it.type === 'source'
        ? `<p>${esc(it.whatIDid) || '<span class="muted">Add how you use it.</span>'}</p>`
        : `<details class="outline"><summary>Talking outline</summary><dl>${outline(it).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
           <p class="small muted">Good for questions like:</p><ul class="small">${t.asks.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></details>
           ${!it.whatIDid || !it.result ? '<p class="small due">Add what you did and what came of it to finish this outline.</p>' : ''}`;
      return `<article class="panel work-card grow-in">
        <div class="work-top"><span class="badge">${esc(t.one)}</span><button class="btn ghost small" type="button" data-edit="${esc(it.id)}" aria-label="Edit ${esc(it.title)}">Edit</button></div>
        <h3>${esc(it.title)}</h3>
        ${it.type !== 'source' ? `<p class="muted small">${esc([it.org, it.date, it.myRole].filter(Boolean).join(' · '))}</p>` : ''}
        ${body}
        ${files ? `<ul class="file-list">${files}</ul>` : ''}
        ${it.link ? `<p class="small"><a href="${esc(it.link)}" target="_blank" rel="noopener">Open link</a></p>` : ''}
      </article>`;
    }).join('') || '<div class="panel muted">Nothing in this tab yet.</div>';
  }

  function setLabels(type) {
    const src = type === 'source';
    document.querySelectorAll('.hide-source').forEach((el) => { el.hidden = src; });
    $('title-label').textContent = src ? 'Source name' : 'Title';
    $('did-label').textContent = src ? 'How you use it' : 'What you did';
  }

  function openForm(it) {
    const f = $('work-form');
    f.reset();
    editingId = it ? it.id : null;
    $('form-title').textContent = it ? `Edit ${it.title}` : 'Add work';
    $('delete').hidden = !it;
    $('form-error').hidden = true;
    if (it) ['type', 'title', 'org', 'date', 'myRole', 'link', 'whatIDid', 'result', 'skills'].forEach((k) => { f.elements[k].value = it[k] || ''; });
    else f.elements.type.value = tab !== 'all' ? tab : 'sector-report';
    $('current-files').innerHTML = it && it.files && it.files.length
      ? it.files.map((x) => `<li>${esc(x.name)} <button type="button" class="link-btn danger-text" data-remove="${esc(x.id)}">Remove</button></li>`).join('') : '';
    setLabels(f.elements.type.value);
    f.hidden = false;
    f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function saveForm(e) {
    e.preventDefault();
    const f = $('work-form');
    const err = $('form-error');
    const it = {};
    ['type', 'title', 'org', 'date', 'myRole', 'link', 'whatIDid', 'result', 'skills'].forEach((k) => { it[k] = (f.elements[k].value || '').trim(); });
    if (!it.title) { err.textContent = 'Enter a title first.'; err.hidden = false; f.elements.title.focus(); return; }
    const picked = [...f.elements.files.files];
    const tooBig = picked.find((x) => x.size > MAX_FILE);
    if (tooBig) { err.textContent = `${tooBig.name} is over 15 MB. Add a link to it instead.`; err.hidden = false; return; }
    let target = editingId ? data.library.find((x) => x.id === editingId) : null;
    if (!target) { target = { id: uid(), files: [] }; data.library.push(target); }
    Object.assign(target, it);
    target.files = target.files || [];
    try {
      for (const file of picked) {
        const id = uid();
        await Sapling.putFile(id, file);
        target.files.push({ id, name: file.name, size: file.size, type: file.type });
      }
    } catch (x) {
      err.textContent = "Couldn't store that file in this browser. Try a smaller file or add a link instead.";
      err.hidden = false;
    }
    Sapling.save(data);
    f.hidden = true;
    notice(`Saved ${it.title}.`);
    render();
  }

  async function download(id, name) {
    const blob = await Sapling.getFile(id);
    if (!blob) { notice(`${name} isn't stored in this browser. Load the backup that has it, or re-add the file.`); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function init() {
    Sapling.noEnterSubmit($('work-form'));
    $('type-select').innerHTML = Object.entries(TYPES).map(([k, t]) => `<option value="${k}">${esc(t.one)}</option>`).join('');
    render();
    $('add').addEventListener('click', () => openForm(null));
    $('cancel').addEventListener('click', () => { $('work-form').hidden = true; });
    $('work-form').addEventListener('submit', saveForm);
    $('work-form').elements.type.addEventListener('change', (e) => setLabels(e.target.value));
    $('work-form').elements.title.addEventListener('input', () => { $('form-error').hidden = true; });
    $('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; render(); } });
    $('items').addEventListener('click', (e) => {
      const ed = e.target.closest('[data-edit]');
      if (ed) openForm(data.library.find((x) => x.id === ed.dataset.edit));
      const fl = e.target.closest('[data-file]');
      if (fl) download(fl.dataset.file, fl.dataset.name);
    });
    $('current-files').addEventListener('click', (e) => {
      const rm = e.target.closest('[data-remove]');
      if (!rm || !editingId) return;
      const it = data.library.find((x) => x.id === editingId);
      it.files = it.files.filter((x) => x.id !== rm.dataset.remove);
      Sapling.delFile(rm.dataset.remove).catch(() => {});
      Sapling.save(data);
      rm.parentElement.remove();
      render();
    });
    $('delete').addEventListener('click', () => {
      const it = data.library.find((x) => x.id === editingId);
      if (!it || !confirm(`Delete ${it.title}? This can't be undone.`)) return;
      (it.files || []).forEach((x) => Sapling.delFile(x.id).catch(() => {}));
      data.library = data.library.filter((x) => x.id !== editingId);
      Sapling.save(data);
      $('work-form').hidden = true;
      notice(`Deleted ${it.title}.`);
      render();
    });

    // Links from the Lobby's next steps: #edit=<id>, #add
    const h = decodeURIComponent(location.hash.slice(1));
    if (h) {
      history.replaceState(null, '', location.pathname);
      const it = h.startsWith('edit=') && data.library.find((x) => x.id === h.slice(5));
      if (h === 'add') openForm(null);
      else if (it) openForm(it);
    }
  }

  init();
})();
