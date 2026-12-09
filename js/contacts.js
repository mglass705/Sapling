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

  function render() {
    const q = $('q').value.trim().toLowerCase();
    const fi = $('f-industry').value;
    const fs = $('f-status').value;
    const list = data.contacts.filter((c) =>
      (!fi || c.industry === fi) &&
      (!fs || (fs === 'due' ? isDue(c) : c.status === fs)) &&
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
          const name = c.linkedin ? `<a href="${esc(c.linkedin)}" target="_blank" rel="noopener">${esc(c.name)}</a>` : esc(c.name);
          const next = c.nextStep ? `${esc(c.nextStep)}${c.nextDate ? `<br><span class="${isDue(c) ? 'due' : 'muted'} small">${isDue(c) ? 'Due ' : ''}${esc(fmtDate(c.nextDate))}</span>` : ''}` : '<span class="muted">None</span>';
          return `<tr>
            <td data-label="Name">${name}${c.introducedBy ? `<br><span class="muted small">via ${esc(c.introducedBy)}</span>` : ''}</td>
            <td data-label="Role">${esc(c.role)}</td>
            <td data-label="Connection">${esc(c.connection)}</td>
            <td data-label="Status"><span class="pill s-${esc(c.status)}">${esc(STATUS[c.status] || c.status)}</span></td>
            <td data-label="Last talked">${esc(fmtDate(c.lastTalked)) || '<span class="muted">Never</span>'}</td>
            <td data-label="Next step">${next}</td>
            <td><button class="btn ghost small" type="button" data-edit="${esc(c.id)}" aria-label="Edit ${esc(c.name)}">Edit</button></td>
          </tr>`;
        }).join('');
        return `<div class="firm"><h3>${esc(firm)}</h3>
          <table class="contacts"><thead><tr><th>Name</th><th>Role</th><th>Connection</th><th>Status</th><th>Last talked</th><th>Next step</th><th><span class="sr-only">Edit</span></th></tr></thead>
          <tbody>${rows}</tbody></table></div>`;
      }).join('');
      return `<section class="panel industry"><h2>${esc(ind)} <span class="count">${count}</span></h2>${firmHtml}</section>`;
    }).join('');
  }

  function openForm(c) {
    const f = $('contact-form');
    f.reset();
    editingId = c ? c.id : null;
    $('form-title').textContent = c ? `Edit ${c.name}` : 'Add a contact';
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
    options($('status-select'), Object.entries(STATUS));
    options($('f-status'), [['due', 'Follow-up due']].concat(Object.entries(STATUS)), 'All statuses');
    refreshLists();
    render();

    $('add').addEventListener('click', () => openForm(null));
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
    $('groups').addEventListener('click', (e) => {
      const id = e.target.closest('[data-edit]')?.dataset.edit;
      if (id) openForm(data.contacts.find((c) => c.id === id));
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
  }

  init();
})();
