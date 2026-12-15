/*
  app.js: profile setup, needs assessment, the console-style lobby, and the roundup.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const PATHS = ['Investment banking', 'Wealth management', 'Consulting', 'Corporate finance', 'Accounting', 'Equity research',
    'Private equity or VC', 'Sales and trading', 'Real estate', 'Entrepreneurship'];

  // Each sector chip has a search phrase tuned to pull useful market news, not generic listicles.
  const SECTORS = {
    'Industrials': 'industrials sector stocks',
    'Financial institutions (FIG)': 'bank stocks financial institutions',
    'Technology (TMT)': 'tech stocks earnings',
    'Healthcare': 'healthcare stocks',
    'Consumer and retail': 'consumer retail stocks',
    'Food, beverage and ag': 'food beverage agriculture industry',
    'Energy and power': 'energy stocks oil power',
    'Real estate': 'commercial real estate market',
    'Infrastructure': 'infrastructure investment',
    'Aerospace and defense': 'aerospace defense stocks'
  };
  const SECTOR_MATCH = [
    [/industrial/i, 'Industrials'], [/\bfig\b|financial inst|bank/i, 'Financial institutions (FIG)'], [/\btmt\b|tech/i, 'Technology (TMT)'],
    [/health/i, 'Healthcare'], [/consumer|retail/i, 'Consumer and retail'], [/food|beverage|\bag\b|agri/i, 'Food, beverage and ag'],
    [/energy|power|oil/i, 'Energy and power'], [/real estate/i, 'Real estate'], [/infrastructure/i, 'Infrastructure'], [/aero|defen/i, 'Aerospace and defense']
  ];
  const INTERVIEWED = ['Interviewing', 'Final round done', 'Offer'];

  const PLACES = ['Seattle, WA', 'New York, NY', 'San Francisco, CA', 'Los Angeles, CA', 'Chicago, IL', 'Boston, MA', 'Denver, CO',
    'Dallas, TX', 'Charlotte, NC', 'Portland, OR', 'Spokane, WA', 'Open to anywhere'];

  const STAGES = [
    { id: 'exploring', label: 'Exploring which path fits' },
    { id: 'resume', label: 'Building my resume' },
    { id: 'networking', label: 'Networking' },
    { id: 'applying', label: 'Applying' },
    { id: 'interviewing', label: 'Interviewing' },
    { id: 'waiting', label: 'Waiting to hear back' },
    { id: 'offer', label: 'Have an offer' }
  ];
  const OLD_STAGE = { starting: 'exploring', resume: 'resume', networking: 'networking', applying: 'applying', interviewing: 'interviewing' };

  const RESOURCES = {
    'FactSet': 'Pull comps and recent deals for a firm before an interview.',
    'Wall Street Journal': 'Read one article a day on your target sector so you can talk markets on calls.',
    'New York Times': 'Skim the business section for big-picture context.',
    'IBISWorld': 'Pull an industry report before talking to someone who covers that sector.',
    'Bloomberg Terminal': 'Check market data and news for the sector you want to work in.',
    'PitchBook': "Look up a firm's recent deals and portfolio before you reach out.",
    'Capital IQ': "Research a company's financials and comparable companies.",
    'LinkedIn': "Find alumni at a firm and see who you're connected to before reaching out.",
    "Your school's job platform": 'Postings, employer info sessions and career advising (Handshake, or your school’s own, like ZagsIgnite).'
  };
  const OLD_RESOURCE = { 'LinkedIn Learning': 'LinkedIn', 'Handshake': "Your school's job platform" };

  const RESUME_CHECKS = [
    { id: 'onePage', label: 'Fits on one page' },
    { id: 'eduFirst', label: 'Education is at the top, with your school, expected graduation and GPA if it helps' },
    { id: 'verbs', label: 'Each bullet starts with a strong action verb (built, led, analyzed)' },
    { id: 'numbers', label: 'Bullets show results, with a number where you can' },
    { id: 'clubs', label: 'Club roles, pitches and case competitions are written up like real experience' },
    { id: 'skills', label: 'Skills line names real tools (Excel, PowerPoint, FactSet)' },
    { id: 'format', label: 'Same fonts, dates and spacing all the way down' },
    { id: 'pdf', label: 'Saved as a PDF with your name in the file name' }
  ];

  const TAILOR = {
    'Investment banking': 'Lead with anything deal-like: pitches, valuation work, case competitions. Keep Skills technical (Excel, modeling, FactSet).',
    'Private equity or VC': 'Show investment judgment: pitches with a clear thesis, startup or VC competitions, and any modeling.',
    'Wealth management': 'Show client-facing and communication work, your interest in markets, and progress on the SIE.',
    'Consulting': 'Frame bullets as problem, action and result, with teamwork and impact up front.',
    'Corporate finance': 'Highlight analysis, budgeting or forecasting, and Excel accuracy.',
    'Accounting': 'Highlight accuracy, any accounting coursework or tax work, and CPA plans if you have them.',
    'Equity research': 'Lead with stock pitches and sector reports, and how your calls turned out.',
    'Sales and trading': 'Show quick thinking under pressure, markets knowledge and any trading competitions.',
    'Real estate': 'Show any property, development or REIT analysis and modeling.',
    'Entrepreneurship': 'Show things you started or built, and what came of them.'
  };

  const ACTION_VERBS = /^(achieved|advised|analy[sz]ed|assessed|assisted|authored|automated|built|calculated|collaborated|compiled|conducted|coordinated|created|delivered|designed|developed|directed|drafted|drove|evaluated|executed|expanded|facilitated|forecasted|generated|grew|guided|helped|identified|implemented|improved|increased|initiated|launched|led|managed|marketed|mentored|modeled|negotiated|organized|oversaw|partnered|performed|pitched|planned|prepared|presented|produced|recruited|reduced|researched|reviewed|served|spearheaded|streamlined|supported|taught|trained|valued|won|wrote)\b/i;

  const ICONS = {
    next: '<path d="M5 12l4 4L19 6"/>',
    roundup: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h10M7 13h6M7 16h8"/>',
    contacts: '<circle cx="9" cy="9" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M3 19c.8-3 3.2-4.5 6-4.5s5.2 1.5 6 4.5M15 15.2c2.6-.4 4.6.8 5.5 3.3"/>',
    network: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="17" r="2"/><circle cx="19" cy="17" r="2"/><circle cx="12" cy="13" r="2"/><path d="M12 7v4M10.4 14.2l-3.8 2M13.6 14.2l3.8 2"/>',
    applications: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12h18"/>',
    work: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'
  };
  const CLOSED = ['Not selected', 'Declined', 'Accepted'];

  const $ = (id) => document.getElementById(id);
  const esc = Sapling.esc;
  let data = Sapling.load();
  let selected = 0;
  let topic = null;
  let firstShelf = true;
  let autoChecked = new Set();

  const inDays = (d) => { const [y, m, dd] = d.split('-').map(Number); const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(y, m - 1, dd) - t) / 86400000); };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;
  const talkedTo = () => data.contacts.filter((c) => c.status === 'talked' || c.status === 'ongoing');

  // Bring older profiles up to date: one stage becomes a list, call counts come from Contacts, resources renamed.
  function migrate(p) {
    if (!p) return p;
    if (!Array.isArray(p.stages)) p.stages = p.stage ? [OLD_STAGE[p.stage] || p.stage] : [];
    delete p.stage;
    delete p.calls;
    p.resources = [...new Set((p.resources || []).map((r) => OLD_RESOURCE[r] || r))];
    if (!Array.isArray(p.places)) p.places = [];
    if (!Array.isArray(p.sectorList)) {
      const text = String(p.sectors || '');
      p.sectorList = [...new Set(SECTOR_MATCH.filter(([re]) => re.test(text)).map(([, name]) => name))];
      if (p.sectorList.length) p.sectors = '';
    }
    if (!Array.isArray(p.resumeChecks)) {
      p.resumeChecks = [];
      p.noResume = p.resume === 'no';
    }
    delete p.resume;
    return p;
  }

  function resumeStatus(p) {
    if (p.noResume) return { key: 'none', label: 'Not yet' };
    const n = (p.resumeChecks || []).length;
    if (n >= 7) return { key: 'solid', label: `Solid (${n} of 8)` };
    if (n >= 4) return { key: 'work', label: `Needs some work (${n} of 8)` };
    return { key: 'start', label: n ? `Needs work (${n} of 8)` : 'Not checked yet' };
  }

  function buildForm() {
    const chip = (name, value, label, type = 'checkbox') =>
      `<label class="chip"><input type="${type}" name="${name}" value="${esc(value)}">${esc(label || value)}</label>`;
    $('paths').innerHTML = PATHS.map((x) => chip('paths', x)).join('');
    $('places').innerHTML = PLACES.map((x) => chip('places', x)).join('');
    $('sectors').innerHTML = Object.keys(SECTORS).map((x) => chip('sectorList', x)).join('');
    $('stages').innerHTML = STAGES.map((x) => chip('stages', x.id, x.label)).join('');
    $('resources').innerHTML = Object.keys(RESOURCES).map((x) => chip('resources', x)).join('');
    $('resume-items').innerHTML = RESUME_CHECKS.map((c) =>
      `<label class="chip check"><input type="checkbox" name="resumeChecks" value="${c.id}">${esc(c.label)}<span class="auto" data-auto="${c.id}" hidden>checked from your PDF</span></label>`).join('');
    updateResumeUI();
  }

  function updateResumeUI() {
    const f = $('profile-form');
    const none = f.elements.noResume.checked;
    $('resume-check').hidden = none;
    const n = f.querySelectorAll('input[name="resumeChecks"]:checked').length;
    $('resume-score').textContent = `${n} of ${RESUME_CHECKS.length}`;
    f.querySelectorAll('[data-auto]').forEach((el) => { el.hidden = !autoChecked.has(el.dataset.auto); });
    const paths = [...f.querySelectorAll('input[name="paths"]:checked')].map((i) => i.value);
    const tips = paths.filter((x) => TAILOR[x]).map((x) => `<li><strong>${esc(x)}:</strong> ${esc(TAILOR[x])}</li>`);
    $('tailor-tips').innerHTML = `<p class="small"><strong>Tailoring.</strong> Keep one resume per path, not one per firm. For a specific firm, reorder bullets so the most relevant work comes first, and name coverage that matches theirs (for example, food, beverage and ag work for a food and ag boutique).</p>`
      + (tips.length ? `<ul class="small">${tips.join('')}</ul>` : '<p class="small muted">Pick your career paths above to see tips for each.</p>');
  }

  const FIELDS = ['name', 'school', 'gradYear', 'major', 'hometown', 'sectors', 'otherPlaces', 'otherPaths', 'experience', 'otherResources'];

  function fillForm(p) {
    const f = $('profile-form');
    FIELDS.forEach((k) => { if (f.elements[k]) f.elements[k].value = p[k] != null ? p[k] : ''; });
    const set = (name, list) => f.querySelectorAll(`input[name="${name}"]`).forEach((i) => { i.checked = (list || []).includes(i.value); });
    set('paths', p.paths); set('places', p.places); set('sectorList', p.sectorList); set('stages', p.stages); set('resources', p.resources); set('resumeChecks', p.resumeChecks);
    f.elements.noResume.checked = !!p.noResume;
    updateResumeUI();
  }

  function readForm() {
    const f = $('profile-form');
    const checked = (name) => [...f.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);
    const p = {};
    FIELDS.forEach((k) => { p[k] = (f.elements[k].value || '').trim(); });
    p.paths = checked('paths');
    p.places = checked('places');
    p.sectorList = checked('sectorList');
    p.stages = checked('stages');
    p.resources = checked('resources');
    p.resumeChecks = checked('resumeChecks');
    p.noResume = f.elements.noResume.checked;
    return p;
  }

  // ---- Resume PDF: read it in the browser, fill in experience, and check what can be checked ----
  async function pdfLines(file) {
    const lib = window.pdfjsLib;
    if (!lib) throw new Error('reader missing');
    lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
    const lines = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      const rows = new Map();
      content.items.forEach((it) => {
        if (!it.str.trim()) return;
        const y = Math.round(it.transform[5] / 3);
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y).push(it);
      });
      [...rows.keys()].sort((a, b) => b - a).forEach((y) => {
        lines.push(rows.get(y).sort((a, b) => a.transform[4] - b.transform[4]).map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim());
      });
    }
    return { lines, pages: doc.numPages };
  }

  const DATE = /\b(19|20)\d{2}\b|\bpresent\b/i;
  const HEAD = /^(education|experience|work experience|professional experience|leadership|leadership experience|activities|skills|skills,? activities.*|interests|projects|certifications|honors)\b/i;
  const BULLET = /^[•●▪■◦\-–*]\s*/;

  function assessResume({ lines, pages }, name) {
    const text = lines.join('\n');
    const idx = (re) => lines.findIndex((l) => re.test(l) && l.length < 60);
    const edu = idx(/^education\b/i), exp = idx(/experience\b/i);
    const bullets = lines.filter((l) => BULLET.test(l)).map((l) => l.replace(BULLET, ''));
    const verbShare = bullets.length ? bullets.filter((b) => ACTION_VERBS.test(b)).length / bullets.length : 0;
    const numShare = bullets.length ? bullets.filter((b) => /\d/.test(b)).length / bullets.length : 0;
    const found = new Set();
    if (pages === 1) found.add('onePage');
    if (edu >= 0 && (exp < 0 || edu < exp)) found.add('eduFirst');
    if (bullets.length && verbShare >= 0.7) found.add('verbs');
    if (bullets.length && numShare >= 0.4) found.add('numbers');
    if (/\b(excel|powerpoint|factset|bloomberg|capital iq|pitchbook|python|tableau)\b/i.test(text)) found.add('skills');
    const who = String($('profile-form').elements.name.value || '').toLowerCase().split(/\s+/).filter((w) => w.length > 1);
    if (who.some((w) => name.toLowerCase().includes(w))) found.add('pdf');
    // experience: lines in the experience and leadership sections that carry a date and aren't bullets
    const exper = [];
    let inExp = false;
    lines.forEach((l) => {
      if (HEAD.test(l) && l.length < 60) { inExp = /experience|leadership|activities/i.test(l) && !/skills/i.test(l); return; }
      if (inExp && !BULLET.test(l) && DATE.test(l) && l.length < 140) exper.push(l);
    });
    return { found, exper: exper.slice(0, 10), bullets: bullets.length, verbShare, numShare, pages };
  }

  async function handleResume(file) {
    const status = $('resume-status');
    status.hidden = false;
    status.textContent = 'Reading your resume...';
    try {
      const parsed = await pdfLines(file);
      const r = assessResume(parsed, file.name);
      const f = $('profile-form');
      autoChecked = r.found;
      f.querySelectorAll('input[name="resumeChecks"]').forEach((i) => { if (r.found.has(i.value)) i.checked = true; });
      f.elements.noResume.checked = false;
      if (r.exper.length && !f.elements.experience.value.trim()) f.elements.experience.value = r.exper.join('\n');
      updateResumeUI();
      // keep the file with your work
      const id = 'w' + Date.now().toString(36);
      await Sapling.putFile(id, file);
      let item = data.library.find((i) => i.type === 'resume');
      if (!item) { item = { id: 'w' + Math.random().toString(36).slice(2, 9), type: 'resume', title: 'My resume', org: '', date: '', myRole: '', whatIDid: '', result: '', skills: '', link: '', files: [] }; data.library.push(item); }
      item.files.push({ id, name: file.name, size: file.size, type: file.type });
      Sapling.save(data);
      const bits = [`${plural(r.pages, 'page')}`, `${plural(r.bullets, 'bullet')}`];
      if (r.bullets) bits.push(`${Math.round(r.verbShare * 100)}% start with an action verb`, `${Math.round(r.numShare * 100)}% have a number`);
      status.textContent = `Read it: ${bits.join(', ')}. ${r.exper.length ? `Filled in ${plural(r.exper.length, 'experience line')} below, so check them.` : 'Add your experience below.'} Saved in My work. Tick anything else that's true.`;
    } catch (e) {
      status.textContent = "Couldn't read that PDF here. It may be a scanned image. You can still fill in the check by hand.";
    }
  }

  function nextSteps(p) {
    const steps = [];
    const stages = p.stages || [];
    const due = data.contacts.filter((c) => c.nextDate && inDays(c.nextDate) <= 0);
    if (due.length === 1) {
      steps.push({ t: `Follow up with ${due[0].name}${due[0].firm ? ' (' + due[0].firm + ')' : ''}. Your next step with them is due.`, go: `contacts.html#plan=${due[0].id}`, cta: 'Plan it' });
    } else if (due.length) {
      steps.push({ t: `Follow up with ${due.slice(0, 3).map((c) => c.name + (c.firm ? ' (' + c.firm + ')' : '')).join(', ')}${due.length > 3 ? ` and ${due.length - 3} more` : ''}. Their next steps are due.`, go: 'contacts.html#due', cta: 'See who' });
    }
    data.applications.forEach((a) => {
      if (CLOSED.includes(a.status)) return;
      const dl = a.deadline ? inDays(a.deadline) : null;
      if (dl !== null && dl >= 0 && dl <= 7) steps.push({ t: `${a.firm} application is due ${dl === 0 ? 'today' : 'in ' + plural(dl, 'day')}.`, go: `applications.html#app=${a.id}`, cta: 'Open it' });
      const nd = a.nextDate ? inDays(a.nextDate) : null;
      if (nd !== null && nd >= 0 && nd <= 7) steps.push({ t: `${a.firm}: ${a.nextStep || 'next step'} ${nd === 0 ? 'today' : 'in ' + plural(nd, 'day')}. Your prep and the people you know there are ready.`, go: `applications.html#app=${a.id}`, cta: 'Prep' });
    });
    const talked = talkedTo();
    const noNext = talked.filter((c) => !c.nextStep);
    if (noNext.length) {
      steps.push({ t: `${noNext.length === 1 ? "1 person you've" : noNext.length + " people you've"} talked to ${noNext.length === 1 ? 'has' : 'have'} no next step. Add one before reaching out to someone new.`, go: noNext.length === 1 ? `contacts.html#plan=${noNext[0].id}` : 'contacts.html#no-next', cta: noNext.length === 1 ? 'Plan it' : 'See who' });
    }
    const rs = resumeStatus(p);
    if (rs.key === 'none') steps.push({ t: 'Build your resume first. Start from one of the templates in your profile.', go: 'app.html#resume', cta: 'Templates' });
    else if (rs.key !== 'solid') {
      const missing = RESUME_CHECKS.filter((c) => !(p.resumeChecks || []).includes(c.id)).slice(0, 2).map((c) => c.label.toLowerCase());
      steps.push({ t: `Tighten your resume: ${missing.join('; ')}.`, go: 'app.html#resume', cta: 'Resume check' });
    }
    const places = (p.places || []).filter((x) => x !== 'Open to anywhere').concat(String(p.otherPlaces || '').split(/[;\n]/).map((x) => x.trim()).filter(Boolean));
    places.slice(0, 2).forEach((place) => {
      const city = Sapling.metro(place);
      const there = data.contacts.filter((c) => c.location && Sapling.metro(c.location) === city);
      const warm = there.filter((c) => c.status === 'talked' || c.status === 'ongoing');
      const cityName = city;
      const li = 'https://www.linkedin.com/search/results/people/?keywords=' + encodeURIComponent(`${p.school || ''} ${cityName} finance`.trim());
      if (!there.length) steps.push({ t: `You'd like to work in ${cityName}, but nobody in your contacts is there yet. Look for alumni there on LinkedIn.`, go: li, cta: 'Search LinkedIn', ext: true });
      else if (!warm.length) steps.push({ t: `You'd like to work in ${cityName}. You have ${plural(there.length, 'person', 'people')} there to reach out to, but haven't talked to anyone yet.`, go: 'contacts.html', cta: 'Contacts' });
    });
    if (!talked.length) {
      steps.push({ t: 'Line up your first three conversations. Start with alumni from your school or clubs, since they are the most likely to say yes.', go: 'contacts.html#add', cta: 'Add someone' });
    } else if (talked.length <= 5) {
      steps.push({ t: "Follow up with the people you've already talked to before reaching out to new ones. Going deeper beats going wider.", go: 'contacts.html', cta: 'Contacts' });
    } else {
      steps.push({ t: `You've talked to ${talked.length} people. Pick your three strongest relationships and plan a specific follow-up for each.`, go: 'contacts.html', cta: 'Contacts' });
    }
    const thin = data.library.filter((i) => !['source', 'resume'].includes(i.type) && ((!i.whatIDid && !i.duties) || !i.result));
    const workName = (i) => (['job', 'org', 'club-role'].includes(i.type) ? i.myRole || i.title : i.title || i.myRole) || 'one of your roles';
    if (thin.length) steps.push({ t: `Add what you were responsible for and what came of it for ${thin.length === 1 ? workName(thin[0]) : thin.length + ' things in My work'}, so you can talk about ${thin.length === 1 ? 'it' : 'them'} without notes.`, go: thin.length === 1 ? `work.html#edit=${thin[0].id}` : 'work.html', cta: 'Finish it' });
    if (stages.includes('applying') && !data.applications.length) steps.push({ t: 'Add each application and its deadline in Applications so nothing slips.', go: 'applications.html#add', cta: 'Add one' });
    if (stages.includes('interviewing')) steps.push({ t: 'Prep for each interview: research the firm, its recent deals, and the questions it tends to ask.', go: 'applications.html', cta: 'Applications' });
    if (stages.includes('waiting')) steps.push({ t: "While you wait: if a firm said when you'd hear back and that date has passed, a short, polite check-in is fine.", go: 'applications.html', cta: 'Applications' });
    if ((p.paths || []).includes('Investment banking') || (p.paths || []).includes('Private equity or VC')) {
      steps.push({ t: 'Get comfortable walking through the three financial statements and basic valuation. Early interviews test both.', go: 'https://www.wallstreetoasis.com/resources/interviews/investment-banking-interview-questions-answers', cta: 'Practice questions', ext: true });
    } else if ((p.paths || []).includes('Wealth management')) {
      steps.push({ t: 'Be ready to talk about the markets and how you would explain an investment to a client.', go: '#roundup-panel', cta: 'Your roundup' });
    }
    return steps.slice(0, 8);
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
    (p.sectorList || []).forEach((x) => list.push({ label: x, q: SECTORS[x] || x }));
    String(p.sectors || '').split(/[;\n]/).map((x) => x.trim()).filter(Boolean).forEach((x) => list.push({ label: x, q: `${x} industry news` }));
    data.applications.filter((a) => INTERVIEWED.includes(a.status)).slice(0, 3)
      .forEach((a) => list.push({ label: a.firm, q: `"${a.firm.replace(/"/g, '')}"`, firm: true }));
    const seen = new Set();
    return list.filter((t) => !seen.has(t.label) && seen.add(t.label)).slice(0, 8);
  }

  function tiles(p, steps) {
    const talked = data.contacts.filter((c) => c.status === 'talked' || c.status === 'ongoing');
    const firms = new Set(talked.map((c) => (c.firm || '').replace(/\(.*?\)/g, '').trim()).filter(Boolean));
    const active = data.applications.filter((a) => !CLOSED.includes(a.status));
    const nextApp = active.find((a) => a.nextStep);
    const exp = data.library.filter((i) => i.type !== 'source' && i.type !== 'resume');
    const thin = exp.filter((i) => (!i.whatIDid && !i.duties) || !i.result).length;
    const chain = longestChain();
    return [
      { id: 'next', label: 'Next steps', title: plural(steps.length, 'next step'), body: steps.slice(0, 2).map((x) => esc(x.t)).join('<br><br>') || 'Nothing pressing. Nice work.', action: ['See all', '#next-panel'] },
      { id: 'roundup', label: 'Roundup', title: 'Your roundup', body: `This week's headlines for ${esc(roundupTopics(p).slice(0, 3).map((t) => t.label).join(', ') || 'your sectors')}.`, action: ['Read headlines', '#roundup-panel'] },
      { id: 'contacts', label: 'Contacts', title: plural(data.contacts.length, 'contact'), body: data.contacts.length ? `${talked.length} you've talked to, ${data.contacts.length - talked.length} to reach out to.` : 'Add the people you have met, or import a spreadsheet.', action: ['Open Contacts', 'contacts.html'] },
      { id: 'network', label: 'Network map', title: 'Your network', body: talked.length ? `${plural(talked.length, 'person', 'people')} across ${plural(firms.size, 'firm')}.${chain.length > 2 ? `<br>Longest intro chain: You → ${chain.map(esc).join(' → ')}` : ''}` : 'Your web grows as you talk to people.', action: ['Open your web', 'network.html'] },
      { id: 'applications', label: 'Applications', title: plural(data.applications.length, 'application'), body: data.applications.length ? `${active.length} still open.${nextApp ? `<br>Next: ${esc(nextApp.firm)}, ${esc(nextApp.nextStep)}` : ''}` : 'Track where you applied and what is due.', action: ['Open Applications', 'applications.html'] },
      { id: 'work', label: 'My work', title: exp.length ? plural(exp.length, 'role or project', 'roles and projects') : 'Your experience', body: exp.length ? (thin ? `${thin} still ${thin === 1 ? 'needs' : 'need'} what you were responsible for or what came of it.` : 'Every one is ready to talk about.') : 'Add your jobs, club roles, competitions and projects.', action: ['Open My work', 'work.html'] }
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

  async function loadHeadlines(t) {
    const box = $('headlines');
    const fallback = `<li class="muted">No fresh headlines came back for ${esc(t.label)} right now. <a href="https://news.google.com/search?q=${encodeURIComponent(t.q + ' when:7d')}" target="_blank" rel="noopener">See this week's on Google News</a>.</li>`;
    const draw = (items) => {
      box.innerHTML = items.slice(0, 6).map((i) =>
        `<li class="grow-row"><a href="${esc(i.link)}" target="_blank" rel="noopener">${esc(i.title)}</a><span class="muted small">${esc([i.source, ago(i.date)].filter(Boolean).join(' · '))}</span></li>`).join('')
        + (t.firm ? `<li class="muted small">You've interviewed here, so bring one of these up as a question in your next conversation with the team.</li>` : '');
    };
    const cacheKey = 'sapling.news2.' + t.q;
    try {
      const hit = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      if (hit && Date.now() - hit.t < 30 * 60000) { draw(hit.items); return; }
    } catch (e) { /* no cache */ }
    if (location.protocol === 'file:') { box.innerHTML = fallback; return; }
    box.innerHTML = '<li class="muted">Loading this week\'s headlines...</li>';
    try {
      const r = await fetch('/api/news?q=' + encodeURIComponent(t.q));
      if (!r.ok) throw new Error('bad');
      const j = await r.json();
      if (!j.items || !j.items.length) throw new Error('empty');
      try { sessionStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), items: j.items })); } catch (e) { /* ignore */ }
      if (topic === t.label) draw(j.items);
    } catch (e) {
      if (topic === t.label) box.innerHTML = fallback;
    }
  }

  function renderRoundup(p) {
    const topics = roundupTopics(p);
    if (!topics.length) {
      $('topics').innerHTML = '';
      $('headlines').innerHTML = '<li class="muted">Pick the sectors you follow in your profile to get a roundup.</li>';
      return;
    }
    if (!topics.some((t) => t.label === topic)) topic = topics[0].label;
    $('topics').innerHTML = topics.map((t) =>
      `<button type="button" class="chip${t.label === topic ? ' on' : ''}${t.firm ? ' firm-chip' : ''}" role="tab" aria-selected="${t.label === topic}" data-topic="${esc(t.label)}">${esc(t.label)}${t.firm ? ' <span class="tagline">interviewed</span>' : ''}</button>`).join('');
    loadHeadlines(topics.find((t) => t.label === topic));
  }

  // Greeting changes with the time of day, picked once per visit so it doesn't flicker on redraws
  let hi = null;
  function greeting(name) {
    if (!hi) {
      const h = new Date().getHours();
      const sets = h >= 5 && h < 12 ? ['Good morning, {n}', 'Morning, {n}', 'Hi, {n}', 'Welcome back, {n}']
        : h >= 12 && h < 17 ? ['Good afternoon, {n}', 'Hello, {n}', 'Hi, {n}', 'Welcome back, {n}']
        : h >= 17 && h < 22 ? ['Good evening, {n}', 'Evening, {n}', 'Hello, {n}', 'Welcome back, {n}']
        : ['Up late, {n}?', 'Still at it, {n}', 'Hello, {n}', 'Welcome back, {n}'];
      hi = sets[Math.floor(Math.random() * sets.length)];
      if (Sapling.isFresh() && !(data.contacts || []).length) hi = 'Welcome, {n}';
    }
    return hi.replace('{n}', name);
  }

  function renderLobby() {
    const p = data.profile;
    const first = p.name.split(/\s+/)[0] || p.name;
    $('hello').textContent = greeting(first);
    // Old versions saved the demo over a student's own data. If that happened here, say how to get it back.
    const overwritten = data.sample && !Sapling.isDemo();
    $('sample-note').hidden = !overwritten;
    if (overwritten) $('sample-note').innerHTML = 'This browser is showing the demo where your own Sapling should be. Load your backup under "Keep your data safe" below to bring yours back.';
    $('undo-load').hidden = !Sapling.hasPrevious();
    const bits = [p.school, p.gradYear ? `Class of ${p.gradYear}` : '', p.major].filter(Boolean);
    const allPaths = (p.paths || []).concat(p.otherPaths ? [p.otherPaths] : []);
    $('summary').textContent = bits.join(' · ') + (allPaths.length ? ` · Interested in ${allPaths.join(', ')}` : '');

    const steps = nextSteps(p);
    $('next-steps').innerHTML = steps.map((x) => `<li class="grow-row"><div class="step-row"><span>${esc(x.t)}</span>${x.go ? `<a class="step-go" href="${esc(x.go)}"${x.ext ? ' target="_blank" rel="noopener"' : ''}>${esc(x.cta)}${x.ext ? ' <span aria-hidden="true">↗</span>' : ''}</a>` : ''}</div></li>`).join('');
    renderShelf(tiles(p, steps));

    const stageText = (p.stages || []).map((id) => (STAGES.find((x) => x.id === id) || {}).label).filter(Boolean).join(', ');
    const places = (p.places || []).concat(p.otherPlaces ? [p.otherPlaces] : []).join('; ');
    const exp = String(p.experience || '').split('\n').filter((x) => x.trim()).length;
    $('status').innerHTML = [
      ['Right now', stageText || 'Not set'],
      ["People you've talked to", `${talkedTo().length} (from Contacts)`],
      ['Resume', resumeStatus(p).label],
      ['Experience', exp ? plural(exp, 'entry', 'entries') : 'Not added'],
      ['Open to working in', places || 'Not set'],
      ['Sectors', (p.sectorList || []).concat(p.sectors ? [p.sectors] : []).join(', ') || 'Not set'],
      ['Hometown', p.hometown || 'Not set']
    ].map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');

    const items = (p.resources || []).map((r) => `<li><strong>${esc(r)}</strong><span>${esc(RESOURCES[r] || '')}</span></li>`);
    if (p.otherResources) items.push(`<li><strong>Also available</strong><span>${esc(p.otherResources)}</span></li>`);
    $('resource-list').innerHTML = items.length ? items.join('') : '<li class="muted">No resources added yet. Edit your profile to add the ones your school gives you.</li>';
    renderRoundup(p);
  }

  // The sample data is written as if today were its "anchor" date. Shift every date so the demo always looks current.
  function shiftDates(obj, days) {
    const move = (v) => {
      const d = new Date(v + 'T12:00:00');
      d.setDate(d.getDate() + days);
      return d.toISOString().slice(0, 10);
    };
    const walk = (o) => {
      if (Array.isArray(o)) return o.map(walk);
      if (o && typeof o === 'object') { Object.keys(o).forEach((k) => { o[k] = walk(o[k]); }); return o; }
      return typeof o === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o) ? move(o) : o;
    };
    return walk(obj);
  }

  function loadSample() {
    fetch('sample-data.json').then((r) => r.json()).then((sample) => {
      const anchor = sample.anchor;
      delete sample.anchor;
      if (anchor) {
        const today = new Date(); today.setHours(12, 0, 0, 0);
        const days = Math.round((today - new Date(anchor + 'T12:00:00')) / 86400000);
        shiftDates(sample, days);
      }
      // The demo goes in its own place (see store.js), then this tab reloads into demo mode
      if (!Sapling.enterDemo(sample)) { $('form-error').textContent = "Couldn't start the demo in this browser."; $('form-error').hidden = false; return; }
      location.replace('app.html');
    }).catch(() => { $('form-error').textContent = "Couldn't load the sample data. Try again on the live site."; $('form-error').hidden = false; });
  }

  function show(view) {
    if (data.profile) migrate(data.profile);
    $('setup').hidden = view !== 'setup';
    $('lobby').hidden = view !== 'lobby';
    $('choose').hidden = view !== 'choose';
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
    Sapling.noEnterSubmit($('profile-form'));
    $('profile-form').addEventListener('change', (e) => {
      if (['resumeChecks', 'noResume', 'paths'].includes(e.target.name)) updateResumeUI();
    });
    $('resume-file').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) handleResume(f); e.target.value = ''; });

    $('edit-profile').addEventListener('click', () => { migrate(data.profile); autoChecked = new Set(); $('resume-status').hidden = true; fillForm(data.profile); show('setup'); });
    $('export').addEventListener('click', () => Sapling.exportFile(data));
    $('import').addEventListener('change', (e) => handleImport(e.target, $('import-error')));
    $('import-setup').addEventListener('change', (e) => handleImport(e.target, $('form-error')));
    $('try-sample').addEventListener('click', loadSample);
    $('try-sample-top').addEventListener('click', loadSample);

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

    // Bone meal (dump.js) saves straight to storage, then asks the Lobby to redraw
    $('undo-load').addEventListener('click', () => {
      if (!confirm('Go back to what was here before you loaded that backup?')) return;
      if (Sapling.restorePrevious()) location.reload();
    });
    window.addEventListener('sapling:changed', () => { data = Sapling.load(); if (data.profile) renderLobby(); });
    // "Start your own": leave the demo or a fresh profile first, then if this browser already
    // has someone's Sapling, ask whether to open it or start a fresh one for someone else
    $('choose-mine').addEventListener('click', () => show('lobby'));
    $('choose-fresh').addEventListener('click', () => { if (Sapling.enterFresh()) location.replace('app.html'); });
    if (/[?&]start\b/.test(location.search)) {
      if (Sapling.isDemo() || Sapling.isFresh()) { Sapling.exitDemo(); location.replace('app.html?start'); return; }
      history.replaceState(null, '', 'app.html');
      const owner = Sapling.ownerName();
      if (owner && data.profile) {
        $('choose-sub').textContent = `It belongs to ${owner}. Open it, or start a fresh profile to show someone how Sapling works (or to make their own).`;
        $('choose-mine').textContent = `Open ${owner}'s`;
        show('choose'); return;
      }
    }
    const hash = location.hash;
    if (hash === '#demo') { history.replaceState(null, '', 'app.html'); if (Sapling.isDemo()) { show('lobby'); return; } loadSample(); return; }
    if (hash === '#profile' && data.profile) { history.replaceState(null, '', 'app.html'); $('edit-profile').click(); return; }
    if (hash === '#resume' && data.profile) { history.replaceState(null, '', 'app.html'); $('edit-profile').click(); setTimeout(() => $('resume-box').scrollIntoView({ block: 'start' }), 50); return; }
    show(data.profile ? 'lobby' : 'setup');
  }

  init();
})();
