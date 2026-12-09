/*
  app.js: profile setup, needs assessment, the console-style lobby, and the roundup.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const PATHS = ['Investment banking', 'Wealth management', 'Consulting', 'Corporate finance', 'Accounting', 'Equity research', 'Private equity or VC', 'Entrepreneurship'];

  const STAGES = [
    { id: 'starting', label: 'Just getting started' },
    { id: 'resume', label: 'Have a resume, no calls yet' },
    { id: 'networking', label: 'Networking: had a few calls' },
    { id: 'applying', label: 'Applying to internships' },
    { id: 'interviewing', label: 'Interviewing' }
  ];

  const RESOURCES = {
    'FactSet': 'Pull comps and recent deals for a firm before an interview.',
    'Wall Street Journal': 'Read one article a day on your target sector so you can talk markets on calls.',
    'New York Times': 'Skim the business section for big-picture context.',
    'IBISWorld': 'Pull an industry report before talking to someone who covers that sector.',
    'Bloomberg Terminal': 'Check market data and news for the sector you want to work in.',
    'PitchBook': "Look up a firm's recent deals and portfolio before you reach out.",
    'Capital IQ': "Research a company's financials and comparable companies.",
    'LinkedIn Learning': 'Take a short Excel or financial modeling course.',
    'Handshake': 'Find postings and employer info sessions at your school.'
  };

  const RESUME_LABELS = { yes: 'Solid', 'needs-work': 'Needs work', no: 'Not yet' };
  const CLOSED = ['Not selected', 'Declined', 'Accepted'];

  const ICONS = {
    next: '<path d="M5 12l4 4L19 6"/>',
    roundup: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h10M7 13h6M7 16h8"/>',
    contacts: '<circle cx="9" cy="9" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M3 19c.8-3 3.2-4.5 6-4.5s5.2 1.5 6 4.5M15 15.2c2.6-.4 4.6.8 5.5 3.3"/>',
    network: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="17" r="2"/><circle cx="19" cy="17" r="2"/><circle cx="12" cy="13" r="2"/><path d="M12 7v4M10.4 14.2l-3.8 2M13.6 14.2l3.8 2"/>',
    applications: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12h18"/>',
    work: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'
  };

  const $ = (id) => document.getElementById(id);
  const esc = Sapling.esc;
  let data = Sapling.load();
  let selected = 0;
  let topic = null;
  let firstShelf = true;

  const inDays = (d) => { const [y, m, dd] = d.split('-').map(Number); const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(y, m - 1, dd) - t) / 86400000); };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;

  function buildForm() {
    $('paths').innerHTML = PATHS.map((p) =>
      `<label class="chip"><input type="checkbox" name="paths" value="${esc(p)}">${esc(p)}</label>`).join('');
    $('stages').innerHTML = STAGES.map((s, i) =>
      `<label class="chip"><input type="radio" name="stage" value="${s.id}"${i === 0 ? ' checked' : ''}>${esc(s.label)}</label>`).join('');
    $('resources').innerHTML = Object.keys(RESOURCES).map((r) =>
      `<label class="chip"><input type="checkbox" name="resources" value="${esc(r)}">${esc(r)}</label>`).join('');
  }

  const FIELDS = ['name', 'school', 'gradYear', 'major', 'hometown', 'calls', 'sectors', 'otherResources'];

  function fillForm(p) {
    const f = $('profile-form');
    FIELDS.forEach((k) => { if (p[k] != null && f.elements[k]) f.elements[k].value = p[k]; });
    f.querySelectorAll('input[name="paths"]').forEach((i) => { i.checked = (p.paths || []).includes(i.value); });
    f.querySelectorAll('input[name="resources"]').forEach((i) => { i.checked = (p.resources || []).includes(i.value); });
    f.querySelectorAll('input[name="stage"]').forEach((i) => { i.checked = i.value === p.stage; });
    f.querySelectorAll('input[name="resume"]').forEach((i) => { i.checked = i.value === p.resume; });
  }

  function readForm() {
    const f = $('profile-form');
    const checked = (name) => [...f.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);
    const p = {};
    FIELDS.forEach((k) => { p[k] = (f.elements[k].value || '').trim(); });
    p.calls = Math.max(0, parseInt(p.calls, 10) || 0);
    p.paths = checked('paths');
    p.stage = checked('stage')[0] || 'starting';
    p.resume = checked('resume')[0] || 'no';
    p.resources = checked('resources');
    return p;
  }

  function nextSteps(p) {
    const steps = [];
    const due = data.contacts.filter((c) => c.nextDate && inDays(c.nextDate) <= 0);
    if (due.length) {
      steps.push(`Follow up with ${due.slice(0, 3).map((c) => c.name + (c.firm ? ' (' + c.firm + ')' : '')).join(', ')}${due.length > 3 ? ` and ${due.length - 3} more` : ''}. Their next step is due.`);
    }
    data.applications.forEach((a) => {
      if (CLOSED.includes(a.status)) return;
      if (a.deadline && inDays(a.deadline) >= 0 && inDays(a.deadline) <= 7) steps.push(`${a.firm} application is due in ${plural(inDays(a.deadline), 'day')}.`);
      if (a.nextDate && inDays(a.nextDate) >= 0 && inDays(a.nextDate) <= 7) steps.push(`${a.firm}: ${a.nextStep || 'next step'} in ${plural(inDays(a.nextDate), 'day')}. Open Applications for prep links and who you know there.`);
    });
    const noNext = data.contacts.filter((c) => (c.status === 'talked' || c.status === 'ongoing') && !c.nextStep);
    if (noNext.length) {
      steps.push(`${noNext.length === 1 ? "1 person you've" : noNext.length + " people you've"} talked to ${noNext.length === 1 ? 'has' : 'have'} no next step. Add one before reaching out to someone new.`);
    }
    if (p.resume === 'no') steps.push('Build your resume first. Everything else in Sapling builds on it.');
    if (p.resume === 'needs-work') steps.push('Get your resume reviewed at your career center before your next application.');
    if (p.calls === 0) {
      steps.push('Line up your first three conversations. Start with alumni from your school or clubs, since they are the most likely to say yes.');
    } else if (p.calls <= 5) {
      steps.push("Follow up with the people you've already talked to before reaching out to new ones. Going deeper beats going wider.");
    } else {
      steps.push(`You've had ${p.calls} calls. Pick your three strongest relationships and plan a specific follow-up for each.`);
    }
    const thin = data.library.filter((i) => i.type !== 'source' && (!i.whatIDid || !i.result));
    if (thin.length) steps.push(`Finish the talking outline for ${thin.length === 1 ? thin[0].title : thin.length + ' items in My work'} so you can speak to ${thin.length === 1 ? 'it' : 'them'} without notes.`);
    if (p.stage === 'applying' && !data.applications.length) steps.push('Add each application and its deadline in Applications so nothing slips.');
    if (p.stage === 'interviewing') steps.push('Prep for each interview: research the firm, its recent deals, and the questions it tends to ask.');
    if ((p.paths || []).includes('Investment banking') || (p.paths || []).includes('Private equity or VC')) {
      steps.push('Get comfortable walking through the three financial statements and basic valuation. Early interviews test both.');
    } else if ((p.paths || []).includes('Wealth management')) {
      steps.push('Be ready to talk about the markets and how you would explain an investment to a client.');
    }
    return steps.slice(0, 7);
  }

  function longestChain() {
    const byName = (n) => data.contacts.find((c) => c.name.toLowerCase() === String(n || '').toLowerCase().replace(/\(.*?\)/g, '').trim());
    let best = [];
    data.contacts.filter((c) => c.status !== 'to-reach').forEach((c) => {
      const path = [c.name];
      const seen = new Set([c.id]);
      let cur = c;
      while (cur && cur.introducedBy) {
        const up = byName(cur.introducedBy);
        if (!up || seen.has(up.id)) break;
        path.unshift(up.name); seen.add(up.id); cur = up;
      }
      if (path.length > best.length) best = path;
    });
    return best;
  }

  function roundupTopics(p) {
    const list = [];
    String(p.sectors || '').split(',').map((s) => s.trim()).filter(Boolean).forEach((s) => list.push(s.replace(/\s*\(.*?\)\s*/g, ' ').trim()));
    data.applications.filter((a) => !CLOSED.includes(a.status) && a.status !== 'Deciding whether to apply').slice(0, 3)
      .forEach((a) => list.push(a.firm));
    (p.paths || []).slice(0, 1).forEach((x) => list.push(x));
    return [...new Set(list)].slice(0, 6);
  }

  function tiles(p, steps) {
    const talked = data.contacts.filter((c) => c.status === 'talked' || c.status === 'ongoing');
    const firms = new Set(talked.map((c) => (c.firm || '').replace(/\(.*?\)/g, '').trim()).filter(Boolean));
    const active = data.applications.filter((a) => !CLOSED.includes(a.status));
    const nextApp = active.find((a) => a.nextStep);
    const thin = data.library.filter((i) => i.type !== 'source' && (!i.whatIDid || !i.result)).length;
    const chain = longestChain();
    return [
      { id: 'next', label: 'Next steps', title: plural(steps.length, 'next step'), body: steps.slice(0, 2).map(esc).join('<br><br>') || 'Nothing pressing. Nice work.', action: ['See all', '#next-panel'] },
      { id: 'roundup', label: 'Roundup', title: 'Your roundup', body: `This week's headlines for ${esc(roundupTopics(p).slice(0, 3).join(', ') || 'your sectors')}.`, action: ['Read headlines', '#roundup-panel'] },
      { id: 'contacts', label: 'Contacts', title: plural(data.contacts.length, 'contact'), body: data.contacts.length ? `${talked.length} you've talked to, ${data.contacts.length - talked.length} to reach out to.` : 'Add the people you have met, or import a spreadsheet.', action: ['Open Contacts', 'contacts.html'] },
      { id: 'network', label: 'Network map', title: 'Your network', body: talked.length ? `${plural(talked.length, 'person', 'people')} across ${plural(firms.size, 'firm')}.${chain.length > 2 ? `<br>Longest intro chain: You → ${chain.map(esc).join(' → ')}` : ''}` : 'Your map grows as you talk to people.', action: ['Open the map', 'network.html'] },
      { id: 'applications', label: 'Applications', title: plural(data.applications.length, 'application'), body: data.applications.length ? `${active.length} still open.${nextApp ? `<br>Next: ${esc(nextApp.firm)}, ${esc(nextApp.nextStep)}` : ''}` : 'Track where you applied and what is due.', action: ['Open Applications', 'applications.html'] },
      { id: 'work', label: 'My work', title: plural(data.library.length, 'item'), body: data.library.length ? (thin ? `${plural(thin, 'talking outline')} to finish.` : 'Every outline is ready.') : 'Add your case comps, pitches, and reports.', action: ['Open My work', 'work.html'] }
    ];
  }

  function renderShelf(list) {
    $('shelf').innerHTML = list.map((t, i) =>
      `<button type="button" class="shelf-tile${i === selected ? ' on' : ''}${firstShelf ? ' grow-in' : ''}" role="tab" aria-selected="${i === selected}" aria-label="${esc(t.label)}" data-i="${i}">
        <svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[t.id]}</svg><span class="lbl">${esc(t.label)}</span></button>`).join('');
    firstShelf = false;
    const t = list[selected];
    const [label, href] = t.action;
    $('spotlight').innerHTML = `<h2>${esc(t.title)}</h2><p>${t.body}</p>${href.startsWith('#')
      ? `<button type="button" class="btn light" data-scroll="${href}">${esc(label)}</button>`
      : `<a class="btn light" href="${href}">${esc(label)}</a>`}`;
  }

  const ago = (d) => {
    const t = Date.parse(d);
    if (!t) return '';
    const h = Math.round((Date.now() - t) / 3600000);
    return h < 1 ? 'just now' : h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
  };

  async function loadHeadlines(q) {
    const box = $('headlines');
    const fallback = `<li class="muted">Headlines couldn't load right now. <a href="https://news.google.com/search?q=${encodeURIComponent(q)}" target="_blank" rel="noopener">See ${esc(q)} on Google News</a>.</li>`;
    const draw = (items) => {
      box.innerHTML = items.slice(0, 6).map((i) =>
        `<li class="grow-row"><a href="${esc(i.link)}" target="_blank" rel="noopener">${esc(i.title)}</a><span class="muted small">${esc([i.source, ago(i.date)].filter(Boolean).join(' · '))}</span></li>`).join('');
    };
    const cacheKey = 'sapling.news.' + q;
    try {
      const hit = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      if (hit && Date.now() - hit.t < 30 * 60000) { draw(hit.items); return; }
    } catch (e) { /* no cache */ }
    if (location.protocol === 'file:') { box.innerHTML = fallback; return; }
    box.innerHTML = '<li class="muted">Loading headlines...</li>';
    try {
      const r = await fetch('/api/news?q=' + encodeURIComponent(q));
      if (!r.ok) throw new Error('bad');
      const j = await r.json();
      if (!j.items || !j.items.length) throw new Error('empty');
      try { sessionStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), items: j.items })); } catch (e) { /* ignore */ }
      if (topic === q) draw(j.items);
    } catch (e) {
      if (topic === q) box.innerHTML = fallback;
    }
  }

  function renderRoundup(p) {
    const topics = roundupTopics(p);
    if (!topics.length) {
      $('topics').innerHTML = '';
      $('headlines').innerHTML = '<li class="muted">Add the sectors you follow to your profile to get a roundup.</li>';
      return;
    }
    if (!topics.includes(topic)) topic = topics[0];
    $('topics').innerHTML = topics.map((t) =>
      `<button type="button" class="chip${t === topic ? ' on' : ''}" role="tab" aria-selected="${t === topic}" data-topic="${esc(t)}">${esc(t)}</button>`).join('');
    loadHeadlines(topic);
  }

  function renderLobby() {
    const p = data.profile;
    const first = p.name.split(/\s+/)[0] || p.name;
    $('hello').textContent = `Hi, ${first}`;
    $('sample-note').hidden = !data.sample;
    const bits = [p.school, p.gradYear ? `Class of ${p.gradYear}` : '', p.major].filter(Boolean);
    $('summary').textContent = bits.join(' · ') + ((p.paths || []).length ? ` · Interested in ${p.paths.join(', ')}` : '');

    const steps = nextSteps(p);
    $('next-steps').innerHTML = steps.map((s) => `<li class="grow-row">${esc(s)}</li>`).join('');
    renderShelf(tiles(p, steps));

    const stage = STAGES.find((s) => s.id === p.stage);
    $('status').innerHTML = [
      ['Stage', stage ? stage.label : ''],
      ['Networking calls', String(p.calls)],
      ['Resume', RESUME_LABELS[p.resume] || ''],
      ['Sectors', p.sectors || 'Not set'],
      ['Hometown', p.hometown || 'Not set']
    ].map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');

    const items = (p.resources || []).map((r) => `<li><strong>${esc(r)}</strong><span>${esc(RESOURCES[r] || '')}</span></li>`);
    if (p.otherResources) items.push(`<li><strong>Also available</strong><span>${esc(p.otherResources)}</span></li>`);
    $('resource-list').innerHTML = items.length ? items.join('') : '<li class="muted">No resources added yet. Edit your profile to add the ones your school gives you.</li>';
    renderRoundup(p);
  }

  function show(view) {
    $('setup').hidden = view !== 'setup';
    $('lobby').hidden = view !== 'lobby';
    if (view === 'lobby') renderLobby();
    window.scrollTo(0, 0);
  }

  function handleImport(input, errEl) {
    const file = input.files[0];
    if (!file) return;
    Sapling.importFile(file).then((loaded) => {
      data = loaded;
      if (errEl) errEl.hidden = true;
      show(data.profile ? 'lobby' : 'setup');
    }).catch(() => {
      if (errEl) { errEl.textContent = "That file isn't a Sapling backup."; errEl.hidden = false; }
    });
    input.value = '';
  }

  function moveTo(i) {
    selected = i;
    renderShelf(tiles(data.profile, nextSteps(data.profile)));
    $('shelf').querySelector(`[data-i="${i}"]`).focus();
  }

  function init() {
    buildForm();

    $('profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const p = readForm();
      const err = $('form-error');
      if (!p.name) {
        err.textContent = 'Enter your name first.';
        err.hidden = false;
        $('profile-form').elements.name.focus();
        return;
      }
      err.hidden = true;
      data.profile = p;
      delete data.sample;
      if (!Sapling.save(data)) {
        err.textContent = "Couldn't save in this browser. Check that cookies and site data are allowed.";
        err.hidden = false;
        return;
      }
      show('lobby');
    });
    $('profile-form').elements.name.addEventListener('input', () => { $('form-error').hidden = true; });

    $('edit-profile').addEventListener('click', () => { fillForm(data.profile); show('setup'); });
    $('export').addEventListener('click', () => Sapling.exportFile(data));
    $('import').addEventListener('change', (e) => handleImport(e.target, $('import-error')));
    $('import-setup').addEventListener('change', (e) => handleImport(e.target, $('form-error')));
    $('try-sample').addEventListener('click', () => {
      if (data.contacts.length && !confirm('Load sample data? It replaces what is in this browser. Download a backup first if you want to keep it.')) return;
      fetch('sample-data.json').then((r) => r.json()).then((sample) => {
        data = Object.assign(Sapling.empty(), sample);
        Sapling.save(data);
        show('lobby');
      }).catch(() => { $('form-error').textContent = "Couldn't load the sample data. Try again on the live site."; $('form-error').hidden = false; });
    });

    $('shelf').addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      const i = Number(b.dataset.i);
      if (i === selected) { $('spotlight').querySelector('.btn').click(); return; }
      moveTo(i);
    });
    $('shelf').addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const n = $('shelf').children.length;
      moveTo(e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (selected + (e.key === 'ArrowRight' ? 1 : n - 1)) % n);
    });
    $('spotlight').addEventListener('click', (e) => {
      const b = e.target.closest('[data-scroll]');
      if (b) document.querySelector(b.dataset.scroll).scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('topics').addEventListener('click', (e) => {
      const b = e.target.closest('[data-topic]');
      if (!b) return;
      topic = b.dataset.topic;
      renderRoundup(data.profile);
    });

    show(data.profile ? 'lobby' : 'setup');
  }

  init();
})();
