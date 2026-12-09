/*
  app.js: profile setup, needs assessment, and the lobby dashboard.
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

  const $ = (id) => document.getElementById(id);
  const esc = Sapling.esc;
  let data = Sapling.load();

  function buildForm() {
    $('paths').innerHTML = PATHS.map((p) =>
      `<label class="chip"><input type="checkbox" name="paths" value="${esc(p)}">${esc(p)}</label>`).join('');
    $('stages').innerHTML = STAGES.map((s, i) =>
      `<label class="chip"><input type="radio" name="stage" value="${s.id}"${i === 0 ? ' checked' : ''}>${esc(s.label)}</label>`).join('');
    $('resources').innerHTML = Object.keys(RESOURCES).map((r) =>
      `<label class="chip"><input type="checkbox" name="resources" value="${esc(r)}">${esc(r)}</label>`).join('');
  }

  function fillForm(p) {
    const f = $('profile-form');
    ['name', 'school', 'gradYear', 'major', 'hometown', 'calls', 'otherResources'].forEach((k) => {
      if (p[k] != null && f.elements[k]) f.elements[k].value = p[k];
    });
    f.querySelectorAll('input[name="paths"]').forEach((i) => { i.checked = p.paths.includes(i.value); });
    f.querySelectorAll('input[name="resources"]').forEach((i) => { i.checked = p.resources.includes(i.value); });
    f.querySelectorAll('input[name="stage"]').forEach((i) => { i.checked = i.value === p.stage; });
    f.querySelectorAll('input[name="resume"]').forEach((i) => { i.checked = i.value === p.resume; });
  }

  function readForm() {
    const f = $('profile-form');
    const checked = (name) => [...f.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);
    return {
      name: f.elements.name.value.trim(),
      school: f.elements.school.value.trim(),
      gradYear: f.elements.gradYear.value,
      major: f.elements.major.value.trim(),
      hometown: f.elements.hometown.value.trim(),
      calls: Math.max(0, parseInt(f.elements.calls.value, 10) || 0),
      paths: checked('paths'),
      stage: (checked('stage')[0]) || 'starting',
      resume: (checked('resume')[0]) || 'no',
      resources: checked('resources'),
      otherResources: f.elements.otherResources.value.trim()
    };
  }

  function nextSteps(p) {
    const steps = [];
    const today = new Date().toISOString().slice(0, 10);
    const due = data.contacts.filter((c) => c.nextDate && c.nextDate <= today);
    if (due.length) {
      steps.push(`Follow up with ${due.slice(0, 3).map((c) => c.name + (c.firm ? ' (' + c.firm + ')' : '')).join(', ')}${due.length > 3 ? ` and ${due.length - 3} more` : ''}. Their next step is due.`);
    }
    const inDays = (d) => { const [y, m, dd] = d.split('-').map(Number); const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(y, m - 1, dd) - t) / 86400000); };
    data.applications.forEach((a) => {
      if (['Not selected', 'Declined', 'Accepted'].includes(a.status)) return;
      if (a.deadline && inDays(a.deadline) >= 0 && inDays(a.deadline) <= 7) steps.push(`${a.firm} application is due in ${inDays(a.deadline)} day${inDays(a.deadline) === 1 ? '' : 's'}.`);
      if (a.nextDate && inDays(a.nextDate) >= 0 && inDays(a.nextDate) <= 7) steps.push(`${a.firm}: ${a.nextStep || 'next step'} in ${inDays(a.nextDate)} day${inDays(a.nextDate) === 1 ? '' : 's'}. Open Applications for prep links and who you know there.`);
    });
    const noNext = data.contacts.filter((c) => (c.status === 'talked' || c.status === 'ongoing') && !c.nextStep);
    if (noNext.length) {
      steps.push(`${noNext.length} ${noNext.length === 1 ? 'person you\'ve' : 'people you\'ve'} talked to ${noNext.length === 1 ? 'has' : 'have'} no next step. Add one before reaching out to someone new.`);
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

    if (p.stage === 'applying' && !data.applications.length) steps.push('Add each application and its deadline in Applications so nothing slips.');
    const thin = data.library.filter((i) => i.type !== 'source' && (!i.whatIDid || !i.result));
    if (thin.length) steps.push(`Finish the talking outline for ${thin.length === 1 ? thin[0].title : thin.length + ' items in My work'} so you can speak to ${thin.length === 1 ? 'it' : 'them'} without notes.`);
    if (p.stage === 'interviewing') steps.push('Prep for each interview: research the firm, its recent deals, and the questions it tends to ask.');

    if (p.paths.includes('Investment banking') || p.paths.includes('Private equity or VC')) {
      steps.push('Get comfortable walking through the three financial statements and basic valuation. Early interviews test both.');
    } else if (p.paths.includes('Wealth management')) {
      steps.push('Be ready to talk about the markets and how you would explain an investment to a client.');
    }

    if (p.resources.includes('Wall Street Journal') && p.calls > 0) {
      steps.push('Before your next call, read one recent article about the person\'s firm or sector so you have something specific to ask.');
    }
    return steps.slice(0, 7);
  }

  function renderLobby() {
    const p = data.profile;
    const first = p.name.split(/\s+/)[0] || p.name;
    $('hello').textContent = `Hi, ${first}`;
    const bits = [p.school, p.gradYear ? `Class of ${p.gradYear}` : '', p.major].filter(Boolean);
    $('summary').textContent = bits.join(' · ') + (p.paths.length ? ` · Interested in ${p.paths.join(', ')}` : '');

    const n = data.contacts.length;
    $('contact-count').textContent = n ? `${n} contact${n === 1 ? '' : 's'}` : 'Add your first';
    const a = data.applications.length;
    $('app-count').textContent = a ? `${a} application${a === 1 ? '' : 's'}` : 'Add your first';
    const w = data.library.length;
    $('work-count').textContent = w ? `${w} item${w === 1 ? '' : 's'}` : 'Add your first';
    $('next-steps').innerHTML = nextSteps(p).map((s) => `<li>${esc(s)}</li>`).join('');

    const stage = STAGES.find((s) => s.id === p.stage);
    $('status').innerHTML = [
      ['Stage', stage ? stage.label : ''],
      ['Networking calls', String(p.calls)],
      ['Resume', RESUME_LABELS[p.resume] || ''],
      ['Hometown', p.hometown || 'Not set']
    ].map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');

    const items = p.resources.map((r) => `<li><strong>${esc(r)}</strong><span>${esc(RESOURCES[r] || '')}</span></li>`);
    if (p.otherResources) items.push(`<li><strong>Also available</strong><span>${esc(p.otherResources)}</span></li>`);
    $('resource-list').innerHTML = items.length ? items.join('') : '<li class="muted">No resources added yet. Edit your profile to add the ones your school gives you.</li>';
  }

  function show(view) {
    $('setup').hidden = view !== 'setup';
    $('lobby').hidden = view !== 'lobby';
    if (view === 'lobby') renderLobby();
    window.scrollTo(0, 0);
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
      if (!Sapling.save(data)) {
        err.textContent = "Couldn't save in this browser. Check that cookies and site data are allowed.";
        err.hidden = false;
        return;
      }
      show('lobby');
    });

    $('profile-form').elements.name.addEventListener('input', () => { $('form-error').hidden = true; });

    $('edit-profile').addEventListener('click', () => {
      fillForm(data.profile);
      show('setup');
    });

    $('export').addEventListener('click', () => Sapling.exportFile(data));

    $('import').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      Sapling.importFile(file).then((loaded) => {
        data = loaded;
        $('import-error').hidden = true;
        show(data.profile ? 'lobby' : 'setup');
      }).catch(() => {
        $('import-error').textContent = "That file isn't a Sapling backup.";
        $('import-error').hidden = false;
      });
      e.target.value = '';
    });

    show(data.profile ? 'lobby' : 'setup');
  }

  init();
})();
