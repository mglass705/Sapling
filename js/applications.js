/*
  applications.js: the applications tracker. Shows each application's status,
  deadline countdown, the people you already know at that firm, and prep links.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = Sapling.esc;
  let data = Sapling.load();
  let editingId = null;

  const GROUPS = [
    ['Getting ready', ['Researching', 'Deciding whether to apply']],
    ['In progress', ['Applied', 'Interviewing', 'Final round done']],
    ['Outcomes', ['Offer', 'Accepted', 'Not selected', 'Declined']]
  ];
  const STATUSES = GROUPS.flatMap((g) => g[1]);
  const uid = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const today = () => new Date().toISOString().slice(0, 10);
  const notice = (msg) => { $('notice').textContent = msg; $('notice').hidden = false; };

  function daysUntil(d) {
    const [y, m, day] = d.split('-').map(Number);
    const t = new Date(); t.setHours(0, 0, 0, 0);
    return Math.round((new Date(y, m - 1, day) - t) / 86400000);
  }
  function fmtDate(d) {
    if (!d) return '';
    const [y, m, day] = d.split('-').map(Number);
    return new Date(y, m - 1, day).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function when(d, label) {
    if (!d) return '';
    const n = daysUntil(d);
    const rel = n < 0 ? `${-n} day${n === -1 ? '' : 's'} ago` : n === 0 ? 'today' : `in ${n} day${n === 1 ? '' : 's'}`;
    const cls = n >= 0 && n <= 7 ? 'due' : 'muted';
    return `<p class="small"><strong>${esc(label)}:</strong> ${esc(fmtDate(d))} <span class="${cls}">(${rel})</span></p>`;
  }

  const firmKey = (s) => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\b(private wealth|wealth advisors|investment advisors|capital|partners|group|llc|inc|co)\b/g, ' ').replace(/\s+/g, ' ').trim();
  function peopleAt(firm, reach) {
    const k = firmKey(firm);
    if (!k) return [];
    return data.contacts.filter((c) => {
      const ck = firmKey(c.firm);
      return ck && (ck.includes(k) || k.includes(ck)) && (reach ? c.status === 'to-reach' : c.status !== 'to-reach');
    });
  }

  function prepLinks(a) {
    const q = encodeURIComponent;
    const f = a.firm;
    return [
      ['Recent news', `https://news.google.com/search?q=${q('"' + f + '"')}`],
      ['WSJ search', `https://www.wsj.com/search?query=${q(f)}`],
      ['Interview questions (Wall Street Oasis)', `https://www.google.com/search?q=${q('site:wallstreetoasis.com ' + f + ' interview questions')}`],
      ['Interview reviews (Glassdoor)', `https://www.google.com/search?q=${q('site:glassdoor.com ' + f + ' intern interview')}`],
      ['People on LinkedIn', `https://www.linkedin.com/search/results/people/?keywords=${q(f + ' Gonzaga')}`]
    ];
  }

  const STEPS = ['Researching', 'Applied', 'Interviewing', 'Final round', 'Offer'];
  const STEP_OF = { 'Researching': 0, 'Deciding whether to apply': 0, 'Applied': 1, 'Interviewing': 2, 'Final round done': 3, 'Offer': 4, 'Accepted': 4 };

  function tracker(a) {
    const closed = a.status === 'Not selected' || a.status === 'Declined';
    const at = STEP_OF[a.status] != null ? STEP_OF[a.status] : 0;
    const label = closed ? a.status : `Step ${at + 1} of ${STEPS.length}: ${STEPS[at]}`;
    return `<div class="tracker${closed ? ' closed' : ''}" role="img" aria-label="${esc(label)}">${STEPS.map((st, i) =>
      `<span class="tk${!closed && i <= at ? ' done' : ''}${!closed && i === at ? ' now' : ''}"><i></i><b>${esc(st)}</b></span>`).join('')}</div>`;
  }

  function coverAngle(a, people) {
    const firm = esc(a.firm);
    return `<details class="outline"><summary>Cover letter angle</summary>
      <p class="small">Lead with a problem this team has and how you'd help, not a list of your traits.</p>
      <ol class="small angle">
        <li><strong>Their problem:</strong> what does ${firm}'s team, or the clients it serves, need help with right now? <a href="https://news.google.com/search?q=${encodeURIComponent('"' + a.firm + '" when:30d')}" target="_blank" rel="noopener">Recent ${firm} news</a></li>
        <li><strong>Your proof:</strong> one thing you've done that shows you can help with it. Pull it from My work.</li>
        <li><strong>Why them:</strong> ${people.length ? `mention what you learned from ${esc(people[0].name)}, and name them if they're okay with it.` : 'one specific thing about this firm that you could not say about any other.'}</li>
      </ol></details>`;
  }

  function card(a) {
    const people = peopleAt(a.firm);
    const toReach = peopleAt(a.firm, true);
    const active = !['Not selected', 'Declined', 'Accepted'].includes(a.status);
    return `<article class="panel app-card grow-in" id="app-${esc(a.id)}">
      <div class="work-top"><span class="pill ${a.status === 'Not selected' || a.status === 'Declined' ? 's-to-reach' : a.status === 'Offer' || a.status === 'Accepted' ? 's-ongoing' : 's-talked'}">${esc(a.status)}</span>
        <button class="btn ghost small" type="button" data-edit="${esc(a.id)}" aria-label="Edit ${esc(a.firm)}">Edit</button></div>
      <h3>${esc(a.firm)}</h3>
      <p class="muted small">${esc([a.role, a.location].filter(Boolean).join(' · '))}</p>
      ${tracker(a)}
      ${active ? when(a.deadline, 'Deadline') : ''}
      ${a.nextStep ? `<p class="small"><strong>Next:</strong> ${esc(a.nextStep)}</p>` : ''}
      ${active ? when(a.nextDate, 'Next step date') : ''}
      ${a.date ? `<p class="small muted">Applied ${esc(fmtDate(a.date))}</p>` : ''}
      ${a.notes ? `<p class="small">${esc(a.notes)}</p>` : ''}
      ${people.length ? `<div class="tie-in"><p class="small"><strong>People you know here</strong></p><ul class="small">${people.map((c) =>
        `<li><strong>${esc(c.name)}</strong>${c.role ? `, ${esc(c.role)}` : ''}${c.notes ? `<br><span class="muted">${esc(c.notes)}</span>` : ''}</li>`).join('')}</ul>
        <p class="small muted">Mention them by name in your interview or cover letter.</p></div>` : ''}
      ${toReach.length ? `<details class="outline"><summary>${toReach.length} on your list to reach out to</summary><ul class="small">${toReach.slice(0, 8).map((c) =>
        `<li>${c.linkedin ? `<a href="${esc(c.linkedin)}" target="_blank" rel="noopener">${esc(c.name)}</a>` : esc(c.name)}${c.role ? `, ${esc(c.role)}` : ''}${c.connection ? ` <span class="muted">(${esc(c.connection)})</span>` : ''}</li>`).join('')}</ul>
        ${people.length ? '<p class="small muted">Ask the people you already know here to introduce you first.</p>' : ''}</details>` : ''}
      ${active && (STEP_OF[a.status] || 0) < 2 ? coverAngle(a, people) : ''}
      ${active ? `<details class="outline"><summary>${(STEP_OF[a.status] || 0) >= 2 ? 'Interview prep' : 'Research'} for ${esc(a.firm)}</summary><ul class="small">${prepLinks(a).map(([l, u]) =>
        `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)}</a></li>`).join('')}</ul></details>` : ''}
      ${a.link ? `<p class="small"><a href="${esc(a.link)}" target="_blank" rel="noopener">Open posting</a></p>` : ''}
    </article>`;
  }

  function render() {
    const apps = data.applications;
    const active = apps.filter((a) => GROUPS[1][1].includes(a.status)).length;
    const soon = apps.filter((a) => [a.deadline, a.nextDate].some((d) => d && daysUntil(d) >= 0 && daysUntil(d) <= 7)).length;
    $('stats').textContent = `${apps.length} application${apps.length === 1 ? '' : 's'} · ${active} in progress · ${soon} with something due this week`;
    $('firm-list').innerHTML = [...new Set(data.contacts.map((c) => c.firm).filter(Boolean))].sort().map((f) => `<option value="${esc(f)}">`).join('');
    if (!apps.length) {
      $('groups').innerHTML = '<div class="panel muted">No applications yet. Add the first one, even if you are still deciding whether to apply.</div>';
      return;
    }
    const known = new Set(STATUSES);
    const groups = GROUPS.map(([name, sts]) => [name, apps.filter((a) => sts.includes(a.status))]);
    const other = apps.filter((a) => !known.has(a.status));
    if (other.length) groups[0][1].push(...other);
    const sortKey = (a) => [a.nextDate, a.deadline].filter((d) => d && d >= today()).sort()[0] || '9999';
    $('groups').innerHTML = groups.filter(([, list]) => list.length).map(([name, list]) =>
      `<section><h2>${esc(name)} <span class="count">${list.length}</span></h2>
       <div class="work-grid">${list.sort((a, b) => sortKey(a).localeCompare(sortKey(b))).map(card).join('')}</div></section>`).join('');
  }

  function openForm(a) {
    const f = $('app-form');
    f.reset();
    editingId = a ? a.id : null;
    $('form-title').textContent = a ? `Edit ${a.firm}` : 'Add an application';
    $('delete').hidden = !a;
    $('form-error').hidden = true;
    if (a) ['firm', 'role', 'location', 'status', 'deadline', 'date', 'nextStep', 'nextDate', 'link', 'notes'].forEach((k) => { f.elements[k].value = a[k] || ''; });
    else f.elements.status.value = 'Researching';
    f.hidden = false;
    f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function init() {
    Sapling.noEnterSubmit($('app-form'));
    $('status-select').innerHTML = STATUSES.map((s) => `<option>${esc(s)}</option>`).join('');
    render();
    $('add').addEventListener('click', () => openForm(null));
    $('cancel').addEventListener('click', () => { $('app-form').hidden = true; });
    $('app-form').elements.firm.addEventListener('input', () => { $('form-error').hidden = true; });
    $('app-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = $('app-form');
      const a = {};
      ['firm', 'role', 'location', 'status', 'deadline', 'date', 'nextStep', 'nextDate', 'link', 'notes'].forEach((k) => { a[k] = (f.elements[k].value || '').trim(); });
      if (!a.firm) { $('form-error').textContent = 'Enter the firm first.'; $('form-error').hidden = false; f.elements.firm.focus(); return; }
      if (editingId) Object.assign(data.applications.find((x) => x.id === editingId), a);
      else { a.id = uid(); data.applications.push(a); }
      Sapling.save(data);
      f.hidden = true;
      notice(`Saved ${a.firm}.`);
      render();
    });
    $('delete').addEventListener('click', () => {
      const a = data.applications.find((x) => x.id === editingId);
      if (!a || !confirm(`Delete the ${a.firm} application? This can't be undone.`)) return;
      data.applications = data.applications.filter((x) => x.id !== editingId);
      Sapling.save(data);
      $('app-form').hidden = true;
      notice(`Deleted ${a.firm}.`);
      render();
    });
    $('groups').addEventListener('click', (e) => {
      const ed = e.target.closest('[data-edit]');
      if (ed) openForm(data.applications.find((x) => x.id === ed.dataset.edit));
    });

    // Links from the Lobby's next steps: #app=<id>, #edit=<id>, #add
    const h = decodeURIComponent(location.hash.slice(1));
    if (h) {
      history.replaceState(null, '', location.pathname);
      const byId = (id) => data.applications.find((a) => a.id === id);
      if (h === 'add') openForm(null);
      else if (h.startsWith('edit=') && byId(h.slice(5))) openForm(byId(h.slice(5)));
      else if (h.startsWith('app=') && $('app-' + h.slice(4))) {
        const el = $('app-' + h.slice(4));
        el.scrollIntoView({ block: 'center' });
        el.classList.add('flash');
        el.querySelectorAll('details').forEach((d) => { if (/prep|research/i.test(d.querySelector('summary').textContent)) d.open = true; });
      }
    }
  }

  init();
})();
