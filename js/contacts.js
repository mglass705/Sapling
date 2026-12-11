/*
  contacts.js: the contacts table, grouped by industry, then firm, then role.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = Sapling.esc;
  let data = Sapling.load();
  let editingId = null;

  const STATUS = {
    'to-reach': 'To reach out',
    'reached-out': 'Reached out',
    'talked': 'Talked',
    'ongoing': 'Ongoing relationship'
  };
  const INDUSTRIES = ['Investment banking', 'Wealth management', 'Asset management', 'Private equity', 'Venture capital',
    'Consulting', 'Corporate finance', 'Accounting', 'Equity research', 'Real estate', 'Valuation', 'Other'];
  const INDUSTRY_ALIASES = { ib: 'Investment banking', pe: 'Private equity', vc: 'Venture capital', wm: 'Wealth management', am: 'Asset management' };

  const RANKS = [
    [/managing director|\bmd\b|partner|principal|board|\bcto\b|\bceo\b|\bcoo\b|founder/i, 0],
    [/\bvp\b|vice president|director|senior manager/i, 1],
    [/senior associate|\bmanager\b/i, 2],
    [/associate|advisor|specialist|trader|banker|sales/i, 3],
    [/senior analyst/i, 4],
    [/analyst/i, 5],
    [/intern|student/i, 7]
  ];
  const rank = (role) => { for (const [re, r] of RANKS) if (re.test(role || '')) return r; return 6; };
  const today = () => new Date().toISOString().slice(0, 10);
  const isDue = (c) => c.nextDate && c.nextDate <= today();
  const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function normIndustry(v) {
    const s = String(v || '').trim();
    if (!s) return 'Other';
    const alias = INDUSTRY_ALIASES[s.toLowerCase()];
    if (alias) return alias;
    const hit = INDUSTRIES.find((i) => i.toLowerCase() === s.toLowerCase());
    return hit || s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  }

  function fmtDate(d) {
    if (!d) return '';
    const [y, m, day] = d.split('-').map(Number);
    return new Date(y, m - 1, day).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function options(el, list, withAll) {
    el.innerHTML = (withAll ? `<option value="">${esc(withAll)}</option>` : '') +
      list.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
  }

  function refreshLists() {
    const industries = [...new Set(INDUSTRIES.concat(data.contacts.map((c) => c.industry)))];
    options($('industry-select'), industries.map((i) => [i, i]));
    const keep = $('f-industry').value;
    const used = [...new Set(data.contacts.map((c) => c.industry))].sort();
    options($('f-industry'), used.map((i) => [i, i]), 'All industries');
    $('f-industry').value = used.includes(keep) ? keep : '';
    $('firm-list').innerHTML = [...new Set(data.contacts.map((c) => c.firm).filter(Boolean))].sort().map((f) => `<option value="${esc(f)}">`).join('');
    $('name-list').innerHTML = data.contacts.map((c) => `<option value="${esc(c.name)}">`).join('');
  }

  // Same person entered twice (by hand, an import, or Bone meal) shows up as two people. Offer to merge.
  function dupes() {
    const by = {};
    data.contacts.forEach((c) => { const k = c.name.trim().toLowerCase().replace(/\s+/g, ' '); (by[k] = by[k] || []).push(c); });
    return Object.values(by).filter((g) => g.length > 1);
  }
  function renderDupes() {
    const groups = dupes();
    const box = $('dupes');
    if (!groups.length) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `<strong>${groups.length === 1 ? 'One person is' : groups.length + ' people are'} in here twice.</strong> That's why their details can look different in different places.
      <ul>${groups.map((g, i) => `<li>${esc(g[0].name)}: ${g.map((c) => esc([c.role, c.firm].filter(Boolean).join(' at ') || 'no details')).join(' / ')}
        <button type="button" class="link-btn" data-merge="${i}">Merge into one</button></li>`).join('')}</ul>
      <span class="small">Merging keeps the newest details (the entry you added or edited last), fills any gaps from the other, and keeps both sets of notes.</span>`;
  }
  function merge(group) {
    const order = group.slice().sort((a, b) => (a.updatedAt || '').localeCompare(b.updatedAt || '') || data.contacts.indexOf(a) - data.contacts.indexOf(b));
    const keep = order[order.length - 1];
    order.slice(0, -1).forEach((old) => {
      Object.keys(old).forEach((k) => { if (!keep[k] && old[k]) keep[k] = old[k]; });
      if (old.notes && keep.notes && !keep.notes.includes(old.notes.trim())) keep.notes = keep.notes.trim() + '\n\n' + old.notes.trim();
      if (old.lastTalked && (!keep.lastTalked || old.lastTalked > keep.lastTalked)) keep.lastTalked = old.lastTalked;
      const rankOf = (st) => ['to-reach', 'reached-out', 'talked', 'ongoing'].indexOf(st);
      if (rankOf(old.status) > rankOf(keep.status)) keep.status = old.status;
      data.contacts = data.contacts.filter((c) => c !== old);
    });
    keep.updatedAt = new Date().toISOString();
    Sapling.save(data);
    notice(`Merged ${keep.name} into one: ${[keep.role, keep.firm].filter(Boolean).join(' at ')}. Edit them if anything's off.`);
    refreshLists();
    render();
  }

  function render() {
    renderDupes();
    const q = $('q').value.trim().toLowerCase();
    const fi = $('f-industry').value;
    const fs = $('f-status').value;
    const list = data.contacts.filter((c) =>
      (!fi || c.industry === fi) &&
      (!fs || (fs === 'due' ? isDue(c) : fs === 'nonext' ? ((c.status === 'talked' || c.status === 'ongoing') && !c.nextStep) : c.status === fs)) &&
      (!q || [c.name, c.firm, c.role, c.notes, c.connection, c.location].join(' ').toLowerCase().includes(q)));

    const talked = data.contacts.filter((c) => c.status === 'talked' || c.status === 'ongoing').length;
    const due = data.contacts.filter(isDue).length;
    $('stats').textContent = `${data.contacts.length} contacts · ${talked} you've talked to · ${due} follow-up${due === 1 ? '' : 's'} due`;

    if (!data.contacts.length) {
      $('groups').innerHTML = '<div class="panel muted">No contacts yet. Add one, import a spreadsheet, or load your Sapling backup from the Lobby.</div>';
      return;
    }
    if (!list.length) {
      $('groups').innerHTML = '<div class="panel muted">No contacts match those filters.</div>';
      return;
    }

    const byIndustry = {};
    list.forEach((c) => {
      (byIndustry[c.industry] = byIndustry[c.industry] || {});
      const firm = c.firm || 'No firm listed';
      (byIndustry[c.industry][firm] = byIndustry[c.industry][firm] || []).push(c);
    });

    $('groups').innerHTML = Object.keys(byIndustry).sort().map((ind) => {
      const firms = byIndustry[ind];
      const count = Object.values(firms).reduce((n, a) => n + a.length, 0);
      const firmHtml = Object.keys(firms).sort().map((firm) => {
        const rows = firms[firm].sort((a, b) => rank(a.role) - rank(b.role) || a.name.localeCompare(b.name)).map((c) => {
          const profile = /^https?:\/\//i.test(c.linkedin || '') ? ` <a class="profile-link" href="${esc(c.linkedin)}" target="_blank" rel="noopener" aria-label="${esc(c.name)}'s profile">${/linkedin\.com/i.test(c.linkedin) ? 'LinkedIn' : 'Profile'} ↗</a>` : '';
          const name = `<strong class="c-name">${esc(c.name)}</strong>${profile}`;
          const next = c.nextStep ? `${esc(c.nextStep)}${c.nextDate ? `<br><span class="${isDue(c) ? 'due' : 'muted'} small">${isDue(c) ? 'Due ' : ''}${esc(fmtDate(c.nextDate))}</span>` : ''}` : '<span class="muted">None</span>';
          return `<tr class="grow-row">
            <td data-label="Name">${name}${c.introducedBy ? `<br><span class="muted small">via ${esc(c.introducedBy)}</span>` : ''}</td>
            <td data-label="Role">${esc(c.role)}</td>
            <td data-label="Connection">${esc(c.connection)}</td>
            <td data-label="Status"><span class="pill s-${esc(c.status)}">${esc(STATUS[c.status] || c.status)}</span></td>
            <td data-label="Last talked">${esc(fmtDate(c.lastTalked)) || '<span class="muted">Never</span>'}</td>
            <td data-label="Next step">${next}</td>
            <td class="row-actions">${c.status === 'talked' || c.status === 'ongoing' ? `<button class="btn small" type="button" data-plan="${esc(c.id)}" aria-label="Plan a follow-up with ${esc(c.name)}">Plan follow-up</button>` : ''}<button class="btn ghost small" type="button" data-edit="${esc(c.id)}" aria-label="Edit ${esc(c.name)}">Edit</button></td>
          </tr>`;
        }).join('');
        return `<div class="firm"><h3>${esc(firm)}</h3>
          <table class="contacts"><colgroup><col class="c-name"><col class="c-role"><col class="c-conn"><col class="c-status"><col class="c-last"><col class="c-next"><col class="c-act"></colgroup><thead><tr><th>Name</th><th>Role</th><th>Connection</th><th>Status</th><th>Last talked</th><th>Next step</th><th><span class="sr-only">Edit</span></th></tr></thead>
          <tbody>${rows}</tbody></table></div>`;
      }).join('');
      return `<section class="panel industry grow-in"><h2>${esc(ind)} <span class="count">${count}</span></h2>${firmHtml}</section>`;
    }).join('');
  }

  const ADVICE = /recommend|advice|advised|suggest|told me|takeaway|should|offered|referred|introduc|consider|get .* experience/i;
  function adviceFrom(notes) {
    const sentences = String(notes || '').split(/\n+|(?<=[.!?])\s+/).map((x) => x.replace(/^[-•*\s]+/, '').trim()).filter((x) => x && !/:$/.test(x));
    const hit = sentences.map((x) => x.trim()).find((x) => ADVICE.test(x));
    return hit || '';
  }

  function planFor(c) {
    const p = data.profile || {};
    const first = c.name.split(/\s+/)[0];
    const home = String(p.hometown || '').split(',')[0].trim();
    const city = String(c.location || '').split(',')[0].trim();
    const nearby = home && city && (city === home || (/seattle|bellevue|redmond|kirkland|mercer island/i.test(city) && /seattle|bellevue|redmond|kirkland|mercer island/i.test(home)));
    const firm = String(c.firm || '').replace(/\(.*?\)/g, '').trim();
    const apps = data.applications.filter((a) => firm && a.firm && (a.firm.toLowerCase().includes(firm.toLowerCase()) || firm.toLowerCase().includes(a.firm.toLowerCase())) && !['Not selected', 'Declined'].includes(a.status));
    const lastTip = adviceFrom(c.notes);
    const recap = String(c.notes || '').trim();
    const topics = [];
    if (lastTip) topics.push(['Close the loop on their advice', `From your notes: "${esc(lastTip)}" Tell them what you did with it. People remember when their advice gets used.`]);
    else if (recap) topics.push(['Pick up where you left off', `From your notes: "${esc(recap.length > 180 ? recap.slice(0, 177) + '...' : recap)}" Start from there so it feels like a continuation, not a restart.`]);
    if (firm) topics.push([`What's new at ${firm}`, `Bring one recent headline about ${esc(firm)} or its sector and ask how it affects their work. <a href="https://news.google.com/search?q=${encodeURIComponent('"' + firm + '"')}" target="_blank" rel="noopener">Find one</a>`]);
    topics.push(['Their path, one level deeper', `Ask about a decision they made, not their whole story: why ${c.role ? 'their role as ' + esc(c.role) : 'their current role'}, what surprised them, or what they would do differently.`]);
    if (apps.length) topics.push(['Your application there', `You applied to ${esc(apps[0].role || firm)} (${esc(apps[0].status)}). Ask what the team values in interns, without asking for a favor up front.`]);
    topics.push(['One update that connects to them', 'Share one thing from your semester that ties to what they told you or what they do. A link, not a highlight reel.']);
    topics.push(['Something you can offer', 'A Gonzaga or club update they would care about, an article you read, or an intro to someone in your network.']);
    const meet = nearby ? `grab coffee while I'm back in ${home} over winter break` : 'catch up on a quick call over winter break';
    const draft = `Hi ${first},

I hope your December is going well. Thanks again for your time${c.lastTalked ? '' : ' earlier this fall'}. ${lastTip ? 'Your advice stuck with me, and since we talked I [what you did with it].' : 'Since we talked, I [one update that connects to our conversation].'}

I'd love to ${meet} if you have 30 minutes. I have a couple of questions about ${firm ? '[a recent development at ' + firm + ']' : '[a topic from your last conversation]'} and [one more specific question].

Would any day the week of [date] work for you?

Thanks,
${(p.name || '').split(/\s+/)[0] || '[Your name]'}`;
    return { topics, draft, meet: nearby ? 'Coffee in person' : 'Call or video chat', first };
  }

  function openPlan(c) {
    const { topics, draft, meet, first } = planFor(c);
    const box = $('plan');
    box.innerHTML = `<div class="work-top"><h2>Follow-up with ${esc(c.name)}</h2><button class="btn ghost small" type="button" id="close-plan">Close</button></div>
      <p class="muted">${esc(meet)}${c.firm ? ' · ' + esc(c.firm) : ''}. Give ${esc(first)} a reason to say yes: a few specific things to talk about, not just "can we meet?"</p>
      <h3>What to talk about</h3>
      <ol class="topics">${topics.map(([t, d]) => `<li><strong>${esc(t)}</strong><br><span class="small">${d}</span></li>`).join('')}</ol>
      <h3>Draft message</h3>
      <p class="small muted">Fill in the brackets in your own words. Sapling never sends anything for you.</p>
      <label class="sr-only" for="plan-draft">Draft message</label>
      <textarea id="plan-draft" rows="12">${esc(draft)}</textarea>
      <div class="row mt"><button class="btn" type="button" id="copy-draft">Copy message</button><span class="muted small" id="copy-status" role="status"></span></div>`;
    box.hidden = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('close-plan').addEventListener('click', () => { box.hidden = true; });
    $('copy-draft').addEventListener('click', () => {
      const t = $('plan-draft');
      const done = () => { $('copy-status').textContent = 'Copied.'; };
      if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(done, () => { t.select(); document.execCommand('copy'); done(); });
      else { t.select(); document.execCommand('copy'); done(); }
    });
  }

  // ---- Tidy notes: AI when it's switched on, simple sorting rules otherwise ----
  const SORT = [
    ['Advice they gave', /recommend|advice|advised|suggest|should|told me|takeaway|consider|make sure|focus on|tip/i],
    ['People or intros mentioned', /introduc|referred|intro to|connect(?:ed)? me|put me in touch|knows /i],
    ['Next steps', /follow up|next step|coffee|send (?:my|him|her|them)|email|meet up|reach out|plan to|over (?:winter|summer|thanksgiving) break|will /i]
  ];
  function tidyLocal(notes) {
    const parts = String(notes).split(/\n+|(?<=[.!?])\s+|;\s*/).map((x) => x.replace(/^[-•*\s]+/, '').trim()).filter((x) => x.length > 2);
    const groups = { 'What we talked about': [] };
    SORT.forEach(([h]) => { groups[h] = []; });
    parts.forEach((x) => {
      const line = x.charAt(0).toUpperCase() + x.slice(1).replace(/\s+/g, ' ');
      const hit = SORT.find(([, re]) => re.test(line));
      groups[hit ? hit[0] : 'What we talked about'].push(line.replace(/[.!]?$/, '.'));
    });
    return Object.entries(groups).filter(([, v]) => v.length).map(([h, v]) => `${h}:\n${v.map((x) => '- ' + x).join('\n')}`).join('\n\n');
  }

  async function tidyNotes() {
    const f = $('contact-form');
    const notes = f.elements.notes.value.trim();
    if (!notes) { $('tidy-note').textContent = 'Type some notes first.'; return; }
    $('tidy').disabled = true;
    $('tidy-note').textContent = 'Tidying...';
    let out = '', how = '';
    if (location.protocol !== 'file:') {
      try {
        const r = await fetch('/api/tidy', { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ notes, name: f.elements.name.value, role: f.elements.role.value, firm: f.elements.firm.value }) });
        if (r.ok) { out = (await r.json()).notes || ''; how = 'Tidied by AI. Check it says what you meant before using it.'; }
      } catch (e) { /* fall back below */ }
    }
    if (!out) { out = tidyLocal(notes); how = "Sorted with Sapling's built-in rules (AI tidying isn't switched on yet). Check it before using it."; }
    $('tidy-how').textContent = how;
    $('tidy-out').textContent = out;
    $('tidy-preview').hidden = false;
    $('tidy').disabled = false;
    $('tidy-note').textContent = 'Sorts your notes into what you talked about, advice, intros and next steps.';
  }

  function openForm(c) {
    const f = $('contact-form');
    f.reset();
    editingId = c ? c.id : null;
    $('form-title').textContent = c ? `Edit ${c.name}` : 'Add a contact';
    $('tidy-preview').hidden = true;
    $('delete').hidden = !c;
    $('form-error').hidden = true;
    if (c) Object.keys(c).forEach((k) => { if (f.elements[k]) f.elements[k].value = c[k] || ''; });
    else { f.elements.status.value = 'to-reach'; f.elements.industry.value = 'Investment banking'; }
    f.hidden = false;
    f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    f.elements.name.focus();
  }

  function saveForm(e) {
    e.preventDefault();
    const f = $('contact-form');
    const fields = ['name', 'firm', 'industry', 'role', 'location', 'connection', 'introducedBy', 'status', 'lastTalked', 'nextStep', 'nextDate', 'linkedin', 'notes'];
    const c = {};
    fields.forEach((k) => { c[k] = (f.elements[k].value || '').trim(); });
    if (!c.name) {
      $('form-error').textContent = 'Enter a name first.';
      $('form-error').hidden = false;
      f.elements.name.focus();
      return;
    }
    c.updatedAt = new Date().toISOString();
    if (editingId) {
      Object.assign(data.contacts.find((x) => x.id === editingId), c);
    } else {
      c.id = uid();
      data.contacts.push(c);
    }
    Sapling.save(data);
    f.hidden = true;
    notice(`Saved ${c.name}.`);
    refreshLists();
    render();
  }

  function notice(msg) {
    $('notice').textContent = msg;
    $('notice').hidden = false;
  }

  function parseCSV(text) {
    const rows = [];
    let row = [], field = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += ch;
    }
    if (field || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function importCSV(text) {
    const rows = parseCSV(text.replace(/^﻿/, ''));
    const headerAt = rows.findIndex((r) => r.some((c) => /^(name|first name|full name)$/i.test(c.trim())));
    if (headerAt < 0) throw new Error('no header');
    const head = rows[headerAt].map((h) => h.trim().toLowerCase());
    const col = (...names) => head.findIndex((h) => names.includes(h));
    const ix = {
      name: col('name', 'full name'), first: col('first name'), last: col('last name'),
      firm: col('firm', 'company', 'organization'), industry: col('industry', 'sector'),
      role: col('position', 'role', 'title', 'job title'), connection: col('connection to gu', 'connection', 'how connected'),
      linkedin: col('linkedin', 'url', 'profile url', 'linkedin url'), location: col('location', 'city')
    };
    const isLinkedIn = ix.first >= 0 && ix.last >= 0 && col('connected on') >= 0;
    const seen = new Set(data.contacts.map((c) => (c.name + '|' + c.firm).toLowerCase()));
    let added = 0, skipped = 0;
    rows.slice(headerAt + 1).forEach((r) => {
      const get = (i) => (i >= 0 && r[i] != null ? String(r[i]).trim() : '');
      const name = get(ix.name) || [get(ix.first), get(ix.last)].filter(Boolean).join(' ');
      if (!name) return;
      const firm = get(ix.firm);
      const key = (name + '|' + firm).toLowerCase();
      if (seen.has(key)) { skipped++; return; }
      seen.add(key);
      data.contacts.push({
        id: uid(), name, firm, industry: normIndustry(get(ix.industry)), role: get(ix.role),
        location: get(ix.location), connection: get(ix.connection) || (isLinkedIn ? 'LinkedIn connection' : ''),
        introducedBy: '', status: 'to-reach', lastTalked: '', nextStep: '', nextDate: '',
        linkedin: get(ix.linkedin), notes: ''
      });
      added++;
    });
    Sapling.save(data);
    return { added, skipped };
  }

  function init() {
    Sapling.noEnterSubmit($('contact-form'));
    options($('status-select'), Object.entries(STATUS));
    options($('f-status'), [['due', 'Follow-up due'], ['nonext', 'Talked, no next step']].concat(Object.entries(STATUS)), 'All statuses');
    refreshLists();
    render();

    $('add').addEventListener('click', () => openForm(null));
    $('tidy').addEventListener('click', tidyNotes);
    $('tidy-use').addEventListener('click', () => { $('contact-form').elements.notes.value = $('tidy-out').textContent; $('tidy-preview').hidden = true; });
    $('tidy-keep').addEventListener('click', () => { $('tidy-preview').hidden = true; });
    $('cancel').addEventListener('click', () => { $('contact-form').hidden = true; });
    $('contact-form').addEventListener('submit', saveForm);
    $('contact-form').elements.name.addEventListener('input', () => { $('form-error').hidden = true; });
    $('delete').addEventListener('click', () => {
      const c = data.contacts.find((x) => x.id === editingId);
      if (!c || !confirm(`Delete ${c.name}? This can't be undone.`)) return;
      data.contacts = data.contacts.filter((x) => x.id !== editingId);
      Sapling.save(data);
      $('contact-form').hidden = true;
      notice(`Deleted ${c.name}.`);
      refreshLists();
      render();
    });
    $('dupes').addEventListener('click', (e) => {
      const b = e.target.closest('[data-merge]');
      if (b) merge(dupes()[Number(b.dataset.merge)]);
    });
    $('groups').addEventListener('click', (e) => {
      const id = e.target.closest('[data-edit]')?.dataset.edit;
      if (id) openForm(data.contacts.find((c) => c.id === id));
      const pid = e.target.closest('[data-plan]')?.dataset.plan;
      if (pid) openPlan(data.contacts.find((c) => c.id === pid));
    });
    ['q', 'f-industry', 'f-status'].forEach((id) => $(id).addEventListener('input', render));
    $('csv').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      file.text().then((text) => {
        const { added, skipped } = importCSV(text);
        notice(`Added ${added} contact${added === 1 ? '' : 's'}${skipped ? `, skipped ${skipped} already in your list` : ''}.`);
        refreshLists();
        render();
      }).catch(() => notice("Couldn't read that file. Make sure it's a CSV with a Name column."));
      e.target.value = '';
    });

    // Links from the Lobby's next steps: #plan=<id>, #edit=<id>, #due, #no-next, #add
    const h = decodeURIComponent(location.hash.slice(1));
    if (h) {
      history.replaceState(null, '', location.pathname);
      const byId = (id) => data.contacts.find((c) => c.id === id);
      if (h === 'add') openForm(null);
      else if (h === 'due' || h === 'no-next') { $('f-status').value = h === 'due' ? 'due' : 'nonext'; render(); }
      else if (h.startsWith('plan=') && byId(h.slice(5))) openPlan(byId(h.slice(5)));
      else if (h.startsWith('edit=') && byId(h.slice(5))) openForm(byId(h.slice(5)));
    }
  }

  init();
})();
