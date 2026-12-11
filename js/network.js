/*
  network.js: draws the network map with a small force layout (no libraries).
  People connect to whoever introduced them (or to you), and to their firm.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = Sapling.esc;
  const data = Sapling.load();
  const NS = 'http://www.w3.org/2000/svg';
  const W = 900, H = 640;

  const firmName = (s) => String(s || '').replace(/\(.*?\)/g, '').trim();
  const firmKey = (s) => firmName(s).toLowerCase();
  const byName = (n) => {
    const k = String(n || '').toLowerCase().replace(/\(.*?\)/g, '').trim();
    if (!k) return null;
    return data.contacts.find((c) => c.name.toLowerCase() === k) ||
      data.contacts.find((c) => k.startsWith(c.name.toLowerCase() + ' ') || c.name.toLowerCase().startsWith(k + ' ')) || null;
  };

  function chain(c) {
    const path = [c];
    const seen = new Set([c.id]);
    let cur = c;
    while (cur && cur.introducedBy) {
      const up = byName(cur.introducedBy);
      if (!up || seen.has(up.id)) { if (!up) path.push({ name: cur.introducedBy, external: true }); break; }
      path.push(up); seen.add(up.id); cur = up;
    }
    return path.reverse();
  }

  function build() {
    const ind = $('f-industry').value;
    const showReach = $('show-reach').checked;
    const people = data.contacts.filter((c) => (!ind || c.industry === ind) && (showReach || c.status !== 'to-reach'));
    const nodes = [{ id: 'you', kind: 'you', label: (data.profile && data.profile.name.split(' ')[0]) || 'You', x: W / 2, y: H / 2, fixed: true }];
    const saved = data.mapPositions || {};
    // Same starting spots every visit (from each id), so the map doesn't reshuffle when you come back.
    const jitter = (id, k) => { let h = 2166136261; for (const ch of id + k) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) / 4294967295) - 0.5; };
    const place = (n) => { const p = saved[n.id]; if (p && isFinite(p.x) && isFinite(p.y)) { n.x = p.x; n.y = p.y; n.fixed = true; } return n; };
    place(nodes[0]);
    const links = [];
    const index = {};
    people.forEach((c) => {
      const n = place({ id: c.id, kind: c.status, label: c.name, c, x: W / 2 + jitter(c.id, 'x') * 400, y: H / 2 + jitter(c.id, 'y') * 300 });
      nodes.push(n); index[c.id] = n;
    });
    const firms = {};
    people.forEach((c) => {
      const k = firmKey(c.firm);
      if (!k) return;
      (firms[k] = firms[k] || { label: firmName(c.firm), members: [] }).members.push(c);
    });
    Object.entries(firms).forEach(([k, f]) => {
      if (f.members.length < 2 && f.members[0].status !== 'to-reach') return;
      const n = place({ id: 'firm:' + k, kind: 'firm', label: f.label, members: f.members, x: W / 2 + jitter(k, 'x') * 500, y: H / 2 + jitter(k, 'y') * 360 });
      nodes.push(n); index[n.id] = n;
      f.members.forEach((c) => links.push({ s: n, t: index[c.id], kind: 'firm' }));
    });
    people.forEach((c) => {
      if (c.status === 'to-reach') return;
      const up = c.introducedBy ? byName(c.introducedBy) : null;
      const src = up && index[up.id] ? index[up.id] : nodes[0];
      links.push({ s: src, t: index[c.id], kind: 'intro' });
    });
    return { nodes, links };
  }

  function layout({ nodes, links }) {
    for (let it = 0; it < 320; it++) {
      const alpha = 1 - it / 320;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let d2 = dx * dx + dy * dy || 0.01;
          if (d2 > 160000) continue;
          const f = 3200 / d2 * alpha;
          const d = Math.sqrt(d2);
          dx /= d; dy /= d;
          if (!a.fixed) { a.x -= dx * f; a.y -= dy * f; }
          if (!b.fixed) { b.x += dx * f; b.y += dy * f; }
        }
      }
      links.forEach((l) => {
        const rest = l.kind === 'intro' ? (l.s.kind === 'you' ? 150 : 110) : 60;
        const dx = l.t.x - l.s.x, dy = l.t.y - l.s.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const f = (d - rest) * 0.04 * alpha;
        if (!l.s.fixed) { l.s.x += dx / d * f; l.s.y += dy / d * f; }
        if (!l.t.fixed) { l.t.x -= dx / d * f; l.t.y -= dy / d * f; }
      });
      nodes.forEach((n) => {
        if (n.fixed) return;
        n.x += (W / 2 - n.x) * 0.006 * alpha;
        n.y += (H / 2 - n.y) * 0.006 * alpha;
      });
    }
  }

  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
    if (parent) parent.appendChild(e);
    return e;
  };

  function depths(graph) {
    const adj = new Map();
    graph.links.forEach((l) => {
      if (!adj.has(l.s.id)) adj.set(l.s.id, []);
      if (!adj.has(l.t.id)) adj.set(l.t.id, []);
      adj.get(l.s.id).push(l.t); adj.get(l.t.id).push(l.s);
    });
    const d = new Map([['you', 0]]);
    const q = [graph.nodes[0]];
    while (q.length) {
      const n = q.shift();
      (adj.get(n.id) || []).forEach((m) => { if (!d.has(m.id)) { d.set(m.id, d.get(n.id) + 1); q.push(m); } });
    }
    let max = 0; d.forEach((v) => { max = Math.max(max, v); });
    graph.nodes.forEach((n) => { if (!d.has(n.id)) d.set(n.id, max + 1); });
    return d;
  }

  function draw(graph) {
    const depth = depths(graph);
    const step = 0.32;
    const svg = $('map');
    svg.innerHTML = '';
    const xs = graph.nodes.map((n) => n.x), ys = graph.nodes.map((n) => n.y);
    const pad = 70;
    const minX = Math.min(...xs) - pad, minY = Math.min(...ys) - pad;
    const w = Math.max(...xs) - minX + pad, h = Math.max(...ys) - minY + pad;
    svg.setAttribute('viewBox', `${minX} ${minY} ${w} ${h}`);
    const gl = el('g', {}, svg);
    graph.links.forEach((l) => {
      const d = Math.max(depth.get(l.s.id), depth.get(l.t.id));
      l.el = el('line', { x1: l.s.x, y1: l.s.y, x2: l.t.x, y2: l.t.y, class: 'edge grow-line ' + l.kind, pathLength: 1, style: `animation-delay:${(d - 1) * step + 0.15}s` }, gl);
    });
    const gn = el('g', {}, svg);
    graph.nodes.forEach((n) => {
      const outer = el('g', { class: 'node ' + n.kind, tabindex: n.kind === 'you' ? -1 : 0, role: 'button', 'aria-label': n.label, transform: `translate(${n.x},${n.y})` }, gn);
      const g = el('g', { class: 'sprout', style: `animation-delay:${depth.get(n.id) * step + 0.05}s` }, outer);
      if (n.kind === 'firm') el('rect', { x: -7, y: -7, width: 14, height: 14, rx: 3 }, g);
      else el('circle', { r: n.kind === 'you' ? 16 : n.kind === 'to-reach' ? 6 : 10 }, g);
      const showLabel = n.kind !== 'to-reach';
      if (showLabel) {
        const t = el('text', { y: n.kind === 'you' ? 32 : n.kind === 'firm' ? -12 : 24, 'text-anchor': 'middle' }, g);
        t.textContent = n.label;
      }
      const title = el('title', {}, g);
      title.textContent = n.kind === 'firm' ? `${n.label} (${n.members.length})` : n.label;
      const pick = () => select(n, graph);
      n.el = outer;
      outer.addEventListener('pointerdown', (e) => startDrag(e, n, graph, svg));
      outer.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    });
  }

  // Drag anyone to rearrange the map. Connections stay the same; the branches stretch to follow.
  function svgPoint(svg, e) {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }

  function startDrag(e, n, graph, svg) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    const p0 = svgPoint(svg, e);
    const off = { x: n.x - p0.x, y: n.y - p0.y };
    const lines = graph.links.filter((l) => l.s === n || l.t === n);
    let moved = false;
    const move = (ev) => {
      const p = svgPoint(svg, ev);
      if (!moved && Math.hypot(p.x - p0.x, p.y - p0.y) < 4) return;
      if (!moved) { moved = true; const sp = n.el.querySelector('.sprout'); if (sp) sp.classList.remove('sprout'); n.el.parentNode.appendChild(n.el); n.el.classList.add('dragging'); lines.forEach((l) => l.el.classList.remove('grow-line')); }
      n.x = p.x + off.x; n.y = p.y + off.y;
      n.el.setAttribute('transform', `translate(${n.x},${n.y})`);
      lines.forEach((l) => {
        if (l.s === n) { l.el.setAttribute('x1', n.x); l.el.setAttribute('y1', n.y); }
        if (l.t === n) { l.el.setAttribute('x2', n.x); l.el.setAttribute('y2', n.y); }
      });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      n.el.classList.remove('dragging');
      if (moved) {
        data.mapPositions = data.mapPositions || {};
        data.mapPositions[n.id] = { x: Math.round(n.x), y: Math.round(n.y) };
        Sapling.save(data);
        $('reset-layout').hidden = false;
      } else {
        select(n, graph);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  function select(n, graph) {
    document.querySelectorAll('#map .node').forEach((x) => x.classList.remove('sel'));
    const side = $('side');
    if (n.kind === 'you') return;
    const g = [...document.querySelectorAll('#map .node')].find((x) => x.getAttribute('aria-label') === n.label);
    if (g) g.classList.add('sel');
    if (n.kind === 'firm') {
      side.innerHTML = `<h2>${esc(n.label)}</h2><p class="muted">${n.members.length} ${n.members.length === 1 ? 'person' : 'people'} in your map</p>
        <ul>${n.members.map((c) => `<li><strong>${esc(c.name)}</strong>${c.role ? `, ${esc(c.role)}` : ''} <span class="muted small">(${esc(statusLabel(c.status))})</span></li>`).join('')}</ul>`;
      return;
    }
    const c = n.c;
    const path = chain(c);
    const others = data.contacts.filter((x) => x.id !== c.id && firmKey(x.firm) && firmKey(x.firm) === firmKey(c.firm));
    const warm = others.filter((x) => x.status === 'talked' || x.status === 'ongoing');
    side.innerHTML = `<h2>${esc(c.name)}</h2>
      <p class="muted">${esc([c.role, c.firm].filter(Boolean).join(' at '))}</p>
      <p><span class="pill s-${esc(c.status)}">${esc(statusLabel(c.status))}</span></p>
      ${c.status !== 'to-reach' ? `<h3>How you're connected</h3><p class="chain">You → ${path.map((p) => esc(p.name)).join(' → ')}</p>` : ''}
      ${c.connection ? `<p class="small"><strong>Connection:</strong> ${esc(c.connection)}</p>` : ''}
      ${c.notes ? `<p class="small">${esc(c.notes)}</p>` : ''}
      ${c.nextStep ? `<p class="small"><strong>Next step:</strong> ${esc(c.nextStep)}</p>` : ''}
      ${c.status === 'to-reach' && warm.length ? `<p class="tie-in small"><strong>Warm path:</strong> you already know ${warm.map((x) => esc(x.name)).join(', ')} at ${esc(firmName(c.firm))}. Ask them first.</p>` : ''}
      ${others.length ? `<h3>Others at ${esc(firmName(c.firm))}</h3><ul class="small">${others.map((x) => `<li>${esc(x.name)}${x.role ? `, ${esc(x.role)}` : ''}</li>`).join('')}</ul>` : ''}
      <p><a href="contacts.html">Edit in Contacts</a></p>`;
  }

  const statusLabel = (s) => ({ 'to-reach': 'To reach out', 'reached-out': 'Reached out', talked: 'Talked', ongoing: 'Ongoing relationship' }[s] || s);

  function render() {
    if (!data.contacts.length) {
      $('map').outerHTML = '<p class="muted">Add contacts first, or load your Sapling backup from the Lobby, and your map will grow here.</p>';
      return;
    }
    const graph = build();
    layout(graph);
    draw(graph);
  }

  function init() {
    const used = [...new Set(data.contacts.map((c) => c.industry))].sort();
    $('f-industry').innerHTML = '<option value="">All industries</option>' + used.map((i) => `<option>${esc(i)}</option>`).join('');
    render();
    $('f-industry').addEventListener('change', render);
    $('show-reach').addEventListener('change', render);
    $('reset-layout').hidden = !data.mapPositions || !Object.keys(data.mapPositions).length;
    $('reset-layout').addEventListener('click', () => {
      delete data.mapPositions;
      Sapling.save(data);
      $('reset-layout').hidden = true;
      render();
    });
  }

  init();
})();
