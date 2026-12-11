/*
  work.js: the "My work" page. Your experience, role first: where you did it, what you were
  responsible for, and an outline for talking about it in an interview. The filters come from
  your own data (the places you've been), so it fits any student at any school.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = Sapling.esc;
  let data = Sapling.load();
  let where = 'all';
  let editingId = null;
  const MAX_FILE = 15 * 1024 * 1024;

  // Plain words anyone recognizes. "role first" kinds lead with the role; the rest lead with what it was.
  const KINDS = {
    job: { one: 'Job or internship', roleFirst: true, asks: ['Walk me through your experience there.', 'Tell me about a time you had to learn something quickly.'] },
    org: { one: 'Club, team or organization', roleFirst: true, asks: ['Tell me about a leadership role you have had.', 'Tell me about a time you took initiative.'] },
    competition: { one: 'Competition', asks: ['Tell me about a time you worked on a team.', 'How did you handle a tight deadline?'] },
    project: { one: 'Project (class, club or your own)', asks: ["Walk me through a project you're proud of.", 'What would you do differently next time?'] },
    interview: { one: 'Interview or application task', asks: ['Walk me through how you approached it.', 'What did you learn from it?'] },
    other: { one: 'Something else', asks: ['Tell me about yourself.', "What's something you've done that isn't on your resume?"] },
    source: { one: 'Something you read or follow', asks: ['What do you read to stay current?'] },
    resume: { one: 'Resume', asks: ['Walk me through your resume.'] }
  };
  // Older Sapling versions used finance-club categories. Map them to the plain ones.
  const OLD = { 'club-role': 'org', 'case-competition': 'competition', 'stock-pitch': 'project', 'sector-report': 'project', 'interview-case': 'interview' };

  const uid = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const fmtSize = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const notice = (msg) => { $('notice').textContent = msg; $('notice').hidden = false; };
  const orgKey = (s) => String(s || '').replace(/\(.*?\)/g, '').trim().toLowerCase();
  const lines = (s) => String(s || '').split(/\n+/).map((x) => x.replace(/^[-•*]\s*/, '').trim()).filter(Boolean);
  const isExperience = (i) => i.type !== 'source' && i.type !== 'resume';
  const kind = (i) => KINDS[i.type] || KINDS.other;
  const name = (i) => (kind(i).roleFirst ? i.myRole || i.title : i.title || i.myRole) || 'Untitled';

  function migrate() {
    let changed = false;
    data.library.forEach((i) => {
      if (OLD[i.type]) {
        if (i.type === 'club-role' && i.title) {
          // The old title was the role ("Director of Marketing"); the old role field was the level ("E-board").
          const extra = i.myRole && !i.title.toLowerCase().includes(i.myRole.toLowerCase()) ? ` (${i.myRole})` : '';
          i.myRole = i.title + extra;
          i.title = '';
        }
        // A report or pitch done in a role ("Industrials Sector Leader") reads best role first.
        i.type = (i.type === 'sector-report' || i.type === 'stock-pitch') && i.myRole ? 'org' : OLD[i.type];
        changed = true;
      }
    });
    if (changed) Sapling.save(data);
  }

  function renderTabs() {
    // One filter for each place you've done more than one thing, so the filters fit your own experience
    const seen = new Map(), count = {};
    data.library.filter(isExperience).forEach((i) => { const k = orgKey(i.org); if (!k) return; count[k] = (count[k] || 0) + 1; if (!seen.has(k)) seen.set(k, i.org.replace(/\(.*?\)/g, '').trim()); });
    [...seen.keys()].forEach((k) => { if (count[k] < 2) seen.delete(k); });
    if (where !== 'all' && !seen.has(where)) where = 'all';
    if (!seen.size) { $('tabs').innerHTML = ''; return; }
    const list = [['all', 'Everything']].concat([...seen.entries()]);
    $('tabs').innerHTML = list.map(([k, l]) =>
      `<button type="button" role="tab" class="tab${where === k ? ' on' : ''}" aria-selected="${where === k}" data-tab="${esc(k)}">${esc(l)}</button>`).join('');
  }

  function outline(it) {
    const rows = [];
    rows.push(['Where and when', [it.org, it.date].filter(Boolean).join(', ') || 'Add where and when']);
    if (it.myRole) rows.push(['My role', it.myRole]);
    if (it.duties) rows.push(['What I was responsible for', lines(it.duties).join('; ')]);
    if (it.whatIDid) rows.push(['Something I did', it.whatIDid]);
    if (it.result) rows.push(['What came of it', it.result]);
    if (it.skills) rows.push(['What it shows', it.skills]);
    return rows;
  }

  function card(it) {
    const k = kind(it);
    const files = (it.files || []).map((f) => `<li><button type="button" class="link-btn" data-file="${esc(f.id)}" data-name="${esc(f.name)}">${esc(f.name)}</button> <span class="muted small">${fmtSize(f.size)}</span></li>`).join('');
    const second = k.roleFirst ? it.title : it.myRole && it.title ? it.myRole : '';
    const duties = lines(it.duties);
    const missing = [];
    if (!duties.length && !it.whatIDid) missing.push('what you were responsible for');
    if (!it.result) missing.push('what came of it');
    return `<article class="panel work-card grow-in">
      <div class="work-top"><span class="badge">${esc(k.one)}</span><button class="btn ghost small" type="button" data-edit="${esc(it.id)}" aria-label="Edit ${esc(name(it))}">Edit</button></div>
      <h3>${esc(name(it))}</h3>
      <p class="muted small">${esc([second, it.org, it.date].filter(Boolean).join(' · '))}</p>
      ${duties.length ? `<p class="duty-head">What you were responsible for</p><ul class="duties">${duties.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : it.whatIDid ? `<p>${esc(it.whatIDid)}</p>` : ''}
      <details class="outline"><summary>How to talk about it</summary><dl>${outline(it).map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
        <p class="small muted">Good for questions like:</p><ul class="small">${k.asks.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></details>
      ${missing.length ? `<p class="small hint-line">Add ${missing.join(' and ')} to finish this.</p>` : ''}
      ${files ? `<ul class="file-list">${files}</ul>` : ''}
      ${it.link ? `<p class="small"><a href="${esc(it.link)}" target="_blank" rel="noopener">Open link</a></p>` : ''}
    </article>`;
  }

  function render() {
    renderTabs();
    const exp = data.library.filter(isExperience);
    const list = exp.filter((i) => where === 'all' || orgKey(i.org) === where);
    $('items').innerHTML = !exp.length
      ? '<div class="panel muted">Nothing here yet. Add a job, a role in a club or team, a competition, a project, or anything else you have done.</div>'
      : list.map(card).join('');

    const sources = data.library.filter((i) => i.type === 'source');
    $('sources').innerHTML = sources.length
      ? sources.map((s) => `<li><strong>${esc(s.title)}</strong>${s.whatIDid ? `: ${esc(s.whatIDid)}` : ''} <button type="button" class="link-btn small" data-edit="${esc(s.id)}">Edit</button></li>`).join('')
      : '<li class="muted">Nothing yet. Add a newsletter, paper, podcast or tool you actually use.</li>';

    const resumes = data.library.filter((i) => i.type === 'resume');
    $('resumes').hidden = !resumes.length;
    $('resume-list').innerHTML = resumes.flatMap((r) => (r.files || []).map((f) => `<li><button type="button" class="link-btn" data-file="${esc(f.id)}" data-name="${esc(f.name)}">${esc(f.name)}</button> <span class="muted small">${esc(r.date || '')}</span></li>`)).join('');
  }

  function setLabels(type) {
    const src = type === 'source';
    document.querySelectorAll('.hide-source').forEach((el) => { el.hidden = src; });
    $('role-label').textContent = src ? 'Name' : 'Your role';
    $('did-label').textContent = src ? 'How you use it' : 'Something specific you did or made';
    $('work-form').elements.myRole.placeholder = src ? 'A newsletter, paper, podcast or tool' : 'Treasurer, intern, team member...';
  }

  function openForm(it, type) {
    const f = $('work-form');
    f.reset();
    editingId = it ? it.id : null;
    $('form-title').textContent = it ? `Edit ${it.type === 'source' ? it.title : name(it)}` : type === 'source' ? 'Add something you read' : 'Add experience';
    $('delete').hidden = !it;
    $('form-error').hidden = true;
    if (it) {
      ['type', 'title', 'org', 'date', 'myRole', 'link', 'whatIDid', 'result', 'skills', 'duties'].forEach((k) => { if (f.elements[k]) f.elements[k].value = it[k] || ''; });
      if (it.type === 'source') f.elements.myRole.value = it.title || '';
    } else f.elements.type.value = type || 'org';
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
    ['type', 'title', 'org', 'date', 'myRole', 'link', 'whatIDid', 'result', 'skills', 'duties'].forEach((k) => { it[k] = (f.elements[k].value || '').trim(); });
    if (it.type === 'source') { it.title = it.myRole; it.myRole = ''; }
    if (!it.myRole && !it.title) { err.textContent = it.type === 'source' ? 'Enter its name first.' : 'Enter your role first.'; err.hidden = false; f.elements.myRole.focus(); return; }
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
    if (target.type !== 'source' && where !== 'all' && orgKey(target.org) !== where) where = 'all';
    notice(`Saved ${target.type === 'source' ? target.title : name(target)}.`);
    render();
  }

  async function download(id, fileName) {
    const blob = await Sapling.getFile(id);
    if (!blob) { notice(`${fileName} isn't stored in this browser. Load the backup that has it, or re-add the file.`); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function init() {
    migrate();
    Sapling.noEnterSubmit($('work-form'));
    $('type-select').innerHTML = Object.entries(KINDS).filter(([k]) => k !== 'resume').map(([k, t]) => `<option value="${k}">${esc(t.one)}</option>`).join('');
    render();
    $('add').addEventListener('click', () => openForm(null));
    $('add-source').addEventListener('click', () => openForm(null, 'source'));
    $('cancel').addEventListener('click', () => { $('work-form').hidden = true; });
    $('work-form').addEventListener('submit', saveForm);
    $('work-form').elements.type.addEventListener('change', (e) => setLabels(e.target.value));
    $('work-form').elements.myRole.addEventListener('input', () => { $('form-error').hidden = true; });
    $('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { where = b.dataset.tab; render(); } });
    document.querySelector('main').addEventListener('click', (e) => {
      if (e.target.closest('#work-form')) return;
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
      const label = it && (it.type === 'source' ? it.title : name(it));
      if (!it || !confirm(`Delete ${label}? This can't be undone.`)) return;
      (it.files || []).forEach((x) => Sapling.delFile(x.id).catch(() => {}));
      data.library = data.library.filter((x) => x.id !== editingId);
      Sapling.save(data);
      $('work-form').hidden = true;
      notice(`Deleted ${label}.`);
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
