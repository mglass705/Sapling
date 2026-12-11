/*
  dump.js: the Lobby's brain dump. Type or paste anything, and AI (through Sapling's server,
  /api/dump) sorts it into new people, updates to people you know, applications and experience.
  Nothing is added until you check it and press "Add the checked ones".
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const $ = (id) => document.getElementById(id);
  if (!$('dump-panel')) return;
  const esc = Sapling.esc;
  const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const key = (s) => String(s || '').replace(/\(.*?\)/g, '').trim().toLowerCase();
  const STATUS = { 'to-reach': 'To reach out', 'reached-out': 'Reached out', talked: 'Talked', ongoing: 'Ongoing relationship' };
  const KIND = { job: 'Job or internship', org: 'Club, team or organization', competition: 'Competition', project: 'Project', interview: 'Interview or application task', other: 'Something else' };
  const fmt = (d) => { if (!d) return ''; const t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
  let plan = null; // the reviewed list: [{group, item, apply()}]

  function status(msg, bad) {
    $('dump-status').textContent = msg || '';
    $('dump-status').classList.toggle('due', !!bad);
  }

  // Is AI switched on for this site? Ask once, without spending anything.
  fetch('/api/ai').then((r) => r.ok ? r.json() : { ready: false }).catch(() => ({ ready: false })).then(({ ready }) => {
    const badge = $('ai-badge');
    badge.hidden = false;
    badge.textContent = ready ? 'AI on' : 'AI off';
    badge.classList.toggle('on', !!ready);
    if (!ready) {
      $('dump-go').disabled = true;
      status("The brain dump needs AI, which isn't switched on for this copy of Sapling yet.");
    }
  });

  function build(res, data) {
    const rows = [];
    const byName = (n) => data.contacts.find((c) => c.name.toLowerCase() === String(n || '').toLowerCase().trim());
    const byFirm = (f) => data.applications.find((a) => key(a.firm) === key(f));

    (res.contacts || []).forEach((c) => {
      const existing = byName(c.match) || byName(c.name);
      if (existing) {
        const changes = [];
        if (c.status && c.status !== existing.status) changes.push(`status: ${STATUS[c.status]}`);
        if (c.lastTalked && c.lastTalked !== existing.lastTalked) changes.push(`last talked: ${fmt(c.lastTalked)}`);
        if (c.nextStep) changes.push(`next step: ${c.nextStep}${c.nextDate ? ' (' + fmt(c.nextDate) + ')' : ''}`);
        if (c.notes) changes.push('adds notes');
        ['firm', 'role', 'location', 'industry'].forEach((k) => { if (c[k] && !existing[k]) changes.push(`${k}: ${c[k]}`); });
        if (!changes.length) return;
        rows.push({ group: 'Updates to people you know', title: existing.name, detail: changes.join(' · '), notes: c.notes,
          apply: () => {
            if (c.status) existing.status = c.status;
            if (c.lastTalked && (!existing.lastTalked || c.lastTalked > existing.lastTalked)) existing.lastTalked = c.lastTalked;
            if (c.nextStep) { existing.nextStep = c.nextStep; existing.nextDate = c.nextDate || ''; }
            if (c.notes) existing.notes = (existing.notes ? existing.notes.trim() + '\n\n' : '') + `From your brain dump, ${fmt(today())}:\n` + c.notes;
            ['firm', 'role', 'location', 'industry', 'connection', 'introducedBy'].forEach((k) => { if (c[k] && !existing[k]) existing[k] = c[k]; });
            return 'updated';
          } });
      } else if (c.name) {
        rows.push({ group: 'New people', title: c.name, detail: [[c.role, c.firm].filter(Boolean).join(' at '), STATUS[c.status], c.nextStep && `next: ${c.nextStep}`].filter(Boolean).join(' · '), notes: c.notes,
          apply: () => {
            data.contacts.push({ id: uid('c'), name: c.name, firm: c.firm, industry: c.industry || 'Other', role: c.role, location: c.location, connection: c.connection,
              introducedBy: c.introducedBy, status: c.status || 'talked', lastTalked: c.lastTalked, nextStep: c.nextStep, nextDate: c.nextDate, linkedin: '', notes: c.notes });
            return 'person';
          } });
      }
    });

    (res.applications || []).forEach((a) => {
      const existing = byFirm(a.match) || byFirm(a.firm);
      if (existing) {
        const changes = [];
        if (a.status && a.status !== existing.status) changes.push(`status: ${a.status}`);
        if (a.deadline && a.deadline !== existing.deadline) changes.push(`deadline: ${fmt(a.deadline)}`);
        if (a.nextStep) changes.push(`next: ${a.nextStep}${a.nextDate ? ' (' + fmt(a.nextDate) + ')' : ''}`);
        if (a.notes) changes.push('adds notes');
        if (!changes.length) return;
        rows.push({ group: 'Applications', title: `${existing.firm} (update)`, detail: changes.join(' · '),
          apply: () => {
            ['status', 'deadline', 'date', 'role', 'location'].forEach((k) => { if (a[k]) existing[k] = a[k]; });
            if (a.nextStep) { existing.nextStep = a.nextStep; existing.nextDate = a.nextDate || ''; }
            if (a.notes) existing.notes = (existing.notes ? existing.notes.trim() + '\n' : '') + a.notes;
            return 'appUpdated';
          } });
      } else if (a.firm) {
        rows.push({ group: 'Applications', title: a.firm, detail: [a.role, a.status || 'Researching', a.deadline && `due ${fmt(a.deadline)}`].filter(Boolean).join(' · '),
          apply: () => {
            data.applications.push({ id: uid('a'), firm: a.firm, role: a.role, location: a.location, status: a.status || 'Researching', deadline: a.deadline, date: a.date,
              nextStep: a.nextStep, nextDate: a.nextDate, link: '', notes: a.notes });
            return 'app';
          } });
      }
    });

    (res.experiences || []).forEach((x) => {
      rows.push({ group: 'Experience for My work', title: x.myRole || x.title, detail: [KIND[x.type], x.org, x.date].filter(Boolean).join(' · '), notes: x.duties,
        apply: () => {
          data.library.push({ id: uid('w'), type: x.type, myRole: x.myRole, title: x.title, org: x.org, date: x.date, duties: x.duties, whatIDid: x.whatIDid, result: x.result, skills: x.skills, link: '', files: [] });
          return 'work';
        } });
    });
    return rows;
  }

  function review(rows) {
    const box = $('dump-review');
    if (!rows.length) { box.hidden = true; status("Didn't find any people, applications or experience in that. Try adding names, firms or what you did."); return; }
    const groups = [...new Set(rows.map((r) => r.group))];
    box.innerHTML = `<p class="dump-head">Here's what Sapling found. Uncheck anything that's wrong.</p>
      ${groups.map((g) => `<h3>${esc(g)}</h3><ul class="dump-list">${rows.map((r, i) => r.group !== g ? '' : `
        <li><label class="dump-item"><input type="checkbox" data-row="${i}" checked>
          <span><strong>${esc(r.title)}</strong>${r.detail ? `<span class="muted small"> · ${esc(r.detail)}</span>` : ''}
          ${r.notes ? `<span class="dump-notes">${esc(r.notes)}</span>` : ''}</span></label></li>`).join('')}</ul>`).join('')}
      <div class="row mt"><button class="btn" type="button" id="dump-apply">Add the checked ones</button><button class="btn ghost" type="button" id="dump-cancel">Start over</button></div>`;
    box.hidden = false;
    status('');
  }

  $('dump-go').addEventListener('click', async () => {
    const text = $('dump-text').value.trim();
    if (text.length < 10) { status('Write a little more first.', true); return; }
    const data = Sapling.load();
    $('dump-go').disabled = true;
    status('Reading it...');
    try {
      const r = await fetch('/api/dump', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text, today: today(), people: data.contacts.map((c) => ({ name: c.name, firm: c.firm })), firms: data.applications.map((a) => a.firm) })
      });
      const res = await r.json().catch(() => ({}));
      if (!r.ok) { status(res.error || 'Something went wrong. Try again.', true); return; }
      plan = { data, rows: build(res, data) };
      review(plan.rows);
    } catch (e) {
      status("Couldn't reach Sapling's server. Check your connection and try again.", true);
    } finally {
      $('dump-go').disabled = false;
    }
  });

  $('dump-review').addEventListener('click', (e) => {
    if (e.target.id === 'dump-cancel') { $('dump-review').hidden = true; plan = null; status(''); return; }
    if (e.target.id !== 'dump-apply' || !plan) return;
    const counts = {};
    $('dump-review').querySelectorAll('input[data-row]:checked').forEach((cb) => {
      const kind = plan.rows[Number(cb.dataset.row)].apply();
      counts[kind] = (counts[kind] || 0) + 1;
    });
    Sapling.save(plan.data);
    const n = (k, one, many) => counts[k] ? `${counts[k]} ${counts[k] === 1 ? one : many}` : '';
    const said = [n('person', 'new person', 'new people'), n('updated', 'person updated', 'people updated'), n('app', 'application', 'applications'),
      n('appUpdated', 'application updated', 'applications updated'), n('work', 'experience', 'experiences')].filter(Boolean);
    $('dump-review').hidden = true;
    $('dump-text').value = '';
    plan = null;
    status(said.length ? `Added: ${said.join(', ')}.` : 'Nothing was checked, so nothing changed.');
    window.dispatchEvent(new Event('sapling:changed'));
  });
})();
