/*
  brain.js: the "Brain" view on the Network map page. Everything in your Sapling (people, firms,
  industries, cities, clubs, your work, your applications) drawn as one glowing 3D web that you
  can spin, zoom, search and click.
  The look is inspired by the 3D knowledge graph in The Brain (github.com/Hastur-HP/The-Brain,
  MIT license). This file is written from scratch on a plain 2D canvas, with no libraries and no
  WebGL, so it runs on phones and needs nothing from another site.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = Sapling.esc;

  const TYPES = {
    you: { label: 'You', one: 'You', color: '#ffffff', r: 9 },
    person: { label: 'People', one: 'Person', color: '#4ade80', r: 3.2 },
    firm: { label: 'Firms', one: 'Firm', color: '#fbbf24', r: 3.6 },
    industry: { label: 'Industries', one: 'Industry', color: '#c084fc', r: 5 },
    city: { label: 'Cities', one: 'City', color: '#22d3ee', r: 4.2 },
    club: { label: 'Clubs and groups', one: 'Club or group', color: '#f472b6', r: 4.2 },
    work: { label: 'Your work', one: 'Your work', color: '#fb923c', r: 3.4 },
    sector: { label: 'Sectors you follow', one: 'Sector you follow', color: '#60a5fa', r: 4.2 }
  };
  const REST = { knows: 58, intro: 44, works: 26, industry: 66, field: 80, city: 70, applied: 72, located: 64, wants: 105, sector: 82, club: 56, work: 34, reach: 115 };
  const STATUS = { 'to-reach': 'To reach out', 'reached-out': 'Reached out', talked: 'Talked', ongoing: 'Ongoing relationship' };
  const RANK = ['Deciding whether to apply', 'Researching', 'Applied', 'Interviewing', 'Final round done', 'Offer', 'Accepted'];
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let data, graph, canvas, ctx, started = false, running = false;
  let W = 0, H = 0, dpr = 1;
  const cam = { yaw: 0.6, pitch: -0.25, dist: 700, fx: 0, fy: 0, fz: 0, tx: 0, ty: 0, tz: 0, td: 700, base: 700 };
  let spin = !reduce, showNames = false, sel = null, hover = null, hidden = new Set(), t0 = 0, last = 0, idleAt = 0;
  const glows = {};

  // ---------- Build the web from Sapling's data ----------
  const clean = (s) => String(s || '').replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
  const key = (s) => clean(s).toLowerCase();
  const cityOf = (s) => clean(String(s || '').split(/,|\sand\s|\sarea\b/i)[0]);
  function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }

  function build() {
    const nodes = [], links = [], byId = new Map(), seen = new Set();
    const add = (id, type, label, extra) => {
      if (byId.has(id)) return byId.get(id);
      const n = Object.assign({ id, type, label, deg: 0, nb: [] }, extra || {});
      nodes.push(n); byId.set(id, n);
      return n;
    };
    const link = (a, b, kind) => {
      if (!a || !b || a === b) return;
      const k = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id;
      if (seen.has(k)) return;
      seen.add(k);
      links.push({ s: a, t: b, kind });
      a.deg++; b.deg++; a.nb.push(b); b.nb.push(a);
    };
    const p = data.profile || {};
    const you = add('you', 'you', clean(p.name).split(' ')[0] || 'You', { fixed: true, profile: p });
    const firm = (name) => add('f:' + key(name), 'firm', clean(name));
    const city = (name) => { const c = cityOf(name); return c ? add('c:' + c.toLowerCase(), 'city', c) : null; };
    const byName = (n) => {
      const k = key(n);
      return k ? data.contacts.find((c) => c.name.toLowerCase() === k) || data.contacts.find((c) => k.startsWith(c.name.toLowerCase() + ' ')) : null;
    };

    data.contacts.forEach((c) => add('p:' + c.id, 'person', c.name, { c, dim: c.status === 'to-reach' }));
    data.contacts.forEach((c) => {
      const n = byId.get('p:' + c.id);
      const up = c.introducedBy ? byName(c.introducedBy) : null;
      if (up && up.id !== c.id) link(byId.get('p:' + up.id), n, 'intro');
      else if (c.status !== 'to-reach') link(you, n, 'knows');
      if (c.firm) {
        const f = firm(c.firm);
        link(n, f, 'works');
        if (c.industry) {
          const ind = add('i:' + key(c.industry), 'industry', clean(c.industry));
          link(f, ind, 'industry');
          link(n, ind, 'field');
        }
      } else if (c.industry) link(n, add('i:' + key(c.industry), 'industry', clean(c.industry)), 'industry');
      const ct = city(c.location);
      if (ct) link(n, ct, 'city');
      if (!n.deg) link(you, n, 'reach');
    });

    data.applications.forEach((a) => {
      if (!a.firm) return;
      const f = firm(a.firm);
      if (!f.app || RANK.indexOf(a.status) > RANK.indexOf(f.app.status)) f.app = a;
      link(you, f, 'applied');
      const ct = city(a.location);
      if (ct) link(f, ct, 'located');
    });

    (p.places || []).concat(String(p.otherPlaces || '').split(/[;\n]/)).forEach((pl) => {
      if (!pl || /anywhere/i.test(pl)) return;
      const ct = city(pl);
      if (ct) { ct.wanted = true; link(you, ct, 'wants'); }
    });
    (p.sectorList || []).forEach((s) => link(you, add('s:' + key(s), 'sector', clean(s)), 'sector'));

    const firmKeys = nodes.filter((n) => n.type === 'firm').map((n) => [n.id.slice(2), n]).filter(([k]) => k.length > 2);
    data.library.filter((i) => !['source', 'resume'].includes(i.type)).forEach((it) => {
      const w = add('w:' + it.id, 'work', it.title || 'Untitled', { it });
      const org = key(it.org);
      const atFirm = org && firmKeys.find(([k]) => org.startsWith(k));
      if (atFirm) { link(w, atFirm[1], 'work'); link(you, w, 'work'); }
      else if (org) { const club = add('o:' + org, 'club', clean(it.org)); link(you, club, 'club'); link(club, w, 'work'); }
      else link(you, w, 'work');
    });

    // How far each thing is from you, for the growing animation
    const depth = new Map([[you, 0]]);
    const q = [you];
    while (q.length) { const n = q.shift(); n.nb.forEach((m) => { if (!depth.has(m)) { depth.set(m, depth.get(n) + 1); q.push(m); } }); }
    nodes.forEach((n) => { n.depth = depth.has(n) ? depth.get(n) : 5; });
    return { nodes, links, byId };
  }

  function layout(g) {
    const { nodes, links } = g;
    const N = nodes.length;
    const spread = 90 + Math.sqrt(N) * 22;
    nodes.forEach((n) => {
      if (n.fixed) { n.x = n.y = n.z = 0; return; }
      const th = hash(n.id + 'a') * Math.PI * 2, ph = Math.acos(2 * hash(n.id + 'b') - 1), r = spread * (0.4 + hash(n.id + 'c') * 0.6);
      n.x = r * Math.sin(ph) * Math.cos(th); n.y = r * Math.sin(ph) * Math.sin(th); n.z = r * Math.cos(ph);
      n.vx = n.vy = n.vz = 0;
    });
    const K = 1100 + N * 4;
    const steps = N > 250 ? 220 : 320;
    for (let it = 0; it < steps; it++) {
      const a = 1 - it / steps;
      for (let i = 0; i < N; i++) {
        const A = nodes[i];
        for (let j = i + 1; j < N; j++) {
          const B = nodes[j];
          let dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z;
          let d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > 160000) continue;
          if (d2 < 1) { dx = hash(A.id + B.id) - 0.5; dy = 0.3; dz = -0.2; d2 = 1; }
          const f = (K / d2) * a, d = Math.sqrt(d2);
          const fx = (dx / d) * f, fy = (dy / d) * f, fz = (dz / d) * f;
          if (!A.fixed) { A.x -= fx; A.y -= fy; A.z -= fz; }
          if (!B.fixed) { B.x += fx; B.y += fy; B.z += fz; }
        }
      }
      links.forEach((l) => {
        const dx = l.t.x - l.s.x, dy = l.t.y - l.s.y, dz = l.t.z - l.s.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        const f = (d - (REST[l.kind] || 70)) * 0.045 * a;
        const fx = (dx / d) * f, fy = (dy / d) * f, fz = (dz / d) * f;
        const ws = l.s.fixed ? 0 : l.t.fixed ? 2 : 1, wt = l.t.fixed ? 0 : l.s.fixed ? 2 : 1;
        l.s.x += fx * ws; l.s.y += fy * ws; l.s.z += fz * ws;
        l.t.x -= fx * wt; l.t.y -= fy * wt; l.t.z -= fz * wt;
      });
      nodes.forEach((n) => { if (n.fixed) return; n.x -= n.x * 0.012 * a; n.y -= n.y * 0.012 * a; n.z -= n.z * 0.012 * a; });
    }
    let max = 1;
    nodes.forEach((n) => { max = Math.max(max, Math.hypot(n.x, n.y, n.z)); n.r = TYPES[n.type].r + Math.min(7, Math.sqrt(n.deg) * (n.type === 'person' ? 0.7 : 1.1)); });
    g.radius = max;
  }

  // ---------- Drawing ----------
  function rgba(hex, a) {
    const v = parseInt(hex.slice(1), 16);
    return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
  }
  function glow(color) {
    if (glows[color]) return glows[color];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(color, 1));
    gr.addColorStop(0.14, rgba(color, 0.95));
    gr.addColorStop(0.32, rgba(color, 0.38));
    gr.addColorStop(0.6, rgba(color, 0.08));
    gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    glows[color] = c;
    return c;
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    if (Math.round(r.width * dpr) !== canvas.width || Math.round(r.height * dpr) !== canvas.height) {
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
    }
    W = r.width; H = r.height;
  }

  function project() {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const F = Math.min(W, H) * (W < 560 ? 1.3 : 0.95);
    graph.nodes.forEach((n) => {
      const x = n.x - cam.fx, y = n.y - cam.fy, z = n.z - cam.fz;
      const x1 = x * cy - z * sy, z1 = x * sy + z * cy;
      const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      const zz = z2 + cam.dist;
      n.vis = zz > 20 && !hidden.has(n.type);
      const sc = F / Math.max(zz, 20);
      n.sx = W / 2 + x1 * sc; n.sy = H / 2 + y2 * sc; n.sz = zz; n.sc = sc;
      n.fade = Math.max(0.22, Math.min(1, 1.35 - (zz / cam.dist) * 0.55));
    });
  }

  function born(n, now) {
    if (reduce) return 1;
    const t = (now - t0 - n.depth * 260 - hash(n.id) * 160) / 420;
    return Math.max(0, Math.min(1, t));
  }

  function draw(now) {
    resize();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    project();
    const near = sel ? new Set([sel, ...sel.nb]) : null;

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    graph.links.forEach((l) => {
      const a = l.s, b = l.t;
      if (!a.vis || !b.vis) return;
      const g = Math.min(born(a, now), born(b, now));
      if (!g) return;
      const on = sel && (a === sel || b === sel);
      let alpha = (l.kind === 'reach' || l.kind === 'wants' ? 0.12 : l.kind === 'field' ? 0.16 : 0.32) * Math.min(a.fade, b.fade) * g;
      if (sel) alpha = on ? 0.85 * g : alpha * 0.25;
      if (hover && (a === hover || b === hover) && !on) alpha = Math.max(alpha, 0.5);
      const col = on ? TYPES[a === sel ? b.type : a.type].color : l.kind === 'field' ? '#d8b4fe' : '#c6ecd5';
      ctx.strokeStyle = rgba(col, alpha);
      ctx.lineWidth = on ? 1.5 : 0.9;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      // Grow the line from the older end while it's being born
      ctx.lineTo(a.sx + (b.sx - a.sx) * g, a.sy + (b.sy - a.sy) * g);
      ctx.stroke();
    });

    const order = graph.nodes.filter((n) => n.vis).sort((a, b) => b.sz - a.sz);
    order.forEach((n) => {
      const g = born(n, now);
      if (!g) return;
      const col = TYPES[n.type].color;
      let alpha = n.fade * g * (n.dim ? 0.55 : 1);
      if (near && !near.has(n)) alpha *= 0.18;
      const s = Math.max(1.2, n.r * n.sc * 0.55) * (n === hover || n === sel ? 1.35 : 1);
      ctx.globalAlpha = alpha;
      const gs = n.type === 'you' ? s * 5 : s * 3.6;
      ctx.drawImage(glow(col), n.sx - gs, n.sy - gs, gs * 2, gs * 2);
      ctx.fillStyle = n.type === 'you' ? '#ffffff' : rgba(col, 1);
      ctx.beginPath(); ctx.arc(n.sx, n.sy, Math.max(1, s * 0.6), 0, Math.PI * 2); ctx.fill();
      if (n.app) { ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(n.sx, n.sy, s * 1.5, 0, Math.PI * 2); ctx.stroke(); }
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    labels(order, near, now);
  }

  function labels(order, near, now) {
    const want = [];
    const push = (n, strong) => { if (n && n.vis && born(n, now) > 0.6 && !want.some((w) => w.n === n)) want.push({ n, strong }); };
    push(sel, true); push(hover, true);
    if (!sel) push(graph.byId.get('you'), true);
    if (sel) sel.nb.forEach((n) => push(n, false));
    order.slice().reverse().forEach((n) => {
      if (showNames) push(n, false);
      else if (!sel && (['industry', 'city', 'sector'].includes(n.type) || ((n.type === 'firm' && (n.deg >= 4 || n.app)) || n.type === 'club') && n.sc > 1.35)) push(n, false);
    });
    ctx.textBaseline = 'middle';
    const boxes = [];
    want.forEach(({ n, strong }) => {
      const size = strong ? 14 : n.type === 'you' ? 14 : 12;
      ctx.font = `${strong || n.type === 'you' ? 700 : 600} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
      const text = n.label.length > 28 ? n.label.slice(0, 27) + '…' : n.label;
      const w = ctx.measureText(text).width;
      const x = n.sx + Math.max(6, n.r * n.sc * 0.6) + 4, y = n.sy;
      const box = [x - 3, y - size / 2 - 2, x + w + 3, y + size / 2 + 2];
      if (!strong && boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return;
      if (x > W || y < 0 || y > H) return;
      boxes.push(box);
      ctx.fillStyle = 'rgba(4,8,6,.62)';
      ctx.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
      ctx.fillStyle = strong ? '#ffffff' : rgba(TYPES[n.type].color === '#ffffff' ? '#ffffff' : '#e3efe7', near && !near.has(n) ? 0.4 : n.fade);
      ctx.fillText(text, x, y);
    });
  }

  // ---------- Camera and interaction ----------
  function tick(now) {
    if (!running) return;
    const dt = Math.min(64, now - (last || now));
    last = now;
    if (spin && !drag && now > idleAt) cam.yaw += dt * 0.00009;
    const k = 1 - Math.pow(0.0025, dt / 1000);
    cam.fx += (cam.tx - cam.fx) * k; cam.fy += (cam.ty - cam.fy) * k; cam.fz += (cam.tz - cam.fz) * k;
    cam.dist += (cam.td - cam.dist) * k;
    draw(now);
    requestAnimationFrame(tick);
  }

  function pick(x, y) {
    let best = null, bd = Infinity;
    graph.nodes.forEach((n) => {
      if (!n.vis) return;
      const r = Math.max(10, n.r * n.sc * 1.2);
      const d = Math.hypot(n.sx - x, n.sy - y);
      if (d < r && d - n.sc * 2 < bd) { bd = d - n.sc * 2; best = n; }
    });
    return best;
  }

  function select(n, fly) {
    sel = n || null;
    if (sel && fly !== false) { cam.tx = sel.x; cam.ty = sel.y; cam.tz = sel.z; cam.td = Math.max(cam.base * 0.45, Math.min(cam.td, cam.base * 0.75)); }
    if (!sel) { cam.tx = cam.ty = cam.tz = 0; cam.td = cam.base; }
    card();
    idleAt = performance.now() + 6000;
  }

  let drag = null;
  const pointers = new Map();
  function onDown(e) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag = { x: e.clientX, y: e.clientY, moved: 0, pinch: pointers.size === 2 ? dist2() : 0, d0: cam.td };
    canvas.classList.add('grabbing');
  }
  function dist2() { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
  function onMove(e) {
    const r = canvas.getBoundingClientRect();
    if (!drag) {
      const h = pick(e.clientX - r.left, e.clientY - r.top);
      if (h !== hover) { hover = h; canvas.style.cursor = h ? 'pointer' : ''; }
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && drag.pinch) { cam.td = clampDist(drag.d0 * (drag.pinch / Math.max(20, dist2()))); drag.moved = 99; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    cam.yaw += dx * 0.006;
    cam.pitch = Math.max(-1.35, Math.min(1.35, cam.pitch + dy * 0.006));
    drag.x = e.clientX; drag.y = e.clientY;
    idleAt = performance.now() + 4000;
  }
  function onUp(e) {
    pointers.delete(e.pointerId);
    if (!drag) return;
    if (drag.moved < 6) {
      const r = canvas.getBoundingClientRect();
      select(pick(e.clientX - r.left, e.clientY - r.top));
    }
    if (!pointers.size) { drag = null; canvas.classList.remove('grabbing'); }
  }
  const clampDist = (d) => Math.max(cam.base * 0.25, Math.min(cam.base * 3, d));

  // ---------- Panels ----------
  const btn = (n) => `<button type="button" class="brain-chip" data-node="${esc(n.id)}"><i style="background:${TYPES[n.type].color}"></i>${esc(n.label)}</button>`;
  function card() {
    const box = $('brain-card');
    if (!sel) {
      const people = graph.nodes.filter((n) => n.type === 'person').length;
      box.innerHTML = `<p class="brain-kicker">Your recruiting, as one web</p>
        <h3>Click anything</h3>
        <p>Drag to spin, scroll or pinch to zoom. Each dot is something in your Sapling, and each line is a real connection: who introduced you, where people work, where they are, and what you've done.</p>
        ${people ? '' : '<p>Add contacts and applications and your web will grow here.</p>'}`;
      return;
    }
    const n = sel, c = n.c, rows = [];
    let head = `<p class="brain-kicker" style="color:${TYPES[n.type].color}">${esc(TYPES[n.type].one)}</p><h3>${esc(n.label)}</h3>`;
    let links = '';
    if (n.type === 'person') {
      head += `<p>${esc([c.role, c.firm].filter(Boolean).join(' at '))}</p>`;
      rows.push(['Status', STATUS[c.status] || c.status]);
      if (c.connection || c.introducedBy) rows.push(['How you met', [c.connection, c.introducedBy ? 'via ' + c.introducedBy : ''].filter(Boolean).join(', ')]);
      if (c.lastTalked) rows.push(['Last talked', c.lastTalked]);
      if (c.nextStep) rows.push(['Next step', c.nextStep + (c.nextDate ? ` (${c.nextDate})` : '')]);
      if (c.notes) rows.push(['Notes', c.notes.length > 160 ? c.notes.slice(0, 157) + '...' : c.notes]);
      links = `<a href="contacts.html#edit=${esc(c.id)}">Open in Contacts</a>${c.status === 'talked' || c.status === 'ongoing' ? ` <a href="contacts.html#plan=${esc(c.id)}">Plan follow-up</a>` : ''}`;
    } else if (n.type === 'firm') {
      const people = n.nb.filter((m) => m.type === 'person');
      rows.push(['People you know', people.length ? String(people.length) : 'None yet']);
      if (n.app) { rows.push(['Your application', `${n.app.status}${n.app.role ? ', ' + n.app.role : ''}`]); links = `<a href="applications.html#app=${esc(n.app.id)}">Open the application</a>`; }
    } else if (n.type === 'city') {
      const people = n.nb.filter((m) => m.type === 'person');
      rows.push(['People there', String(people.length)]);
      if (n.wanted) rows.push(['', people.length ? "You'd like to work here." : "You'd like to work here, but you don't know anyone yet."]);
    } else if (n.type === 'industry') {
      rows.push(['Firms', String(n.nb.filter((m) => m.type === 'firm').length)]);
    } else if (n.type === 'work') {
      const it = n.it;
      head += `<p>${esc([it.org, it.date, it.myRole].filter(Boolean).join(' · '))}</p>`;
      if (it.result) rows.push(['What came of it', it.result]);
      links = `<a href="work.html#edit=${esc(it.id)}">Open in My work</a>`;
    } else if (n.type === 'sector') {
      rows.push(['', "You follow this sector, so its headlines are in your Lobby's roundup."]);
      links = '<a href="app.html#roundup-panel">See the roundup</a>';
    } else if (n.type === 'you') {
      const count = (t) => graph.nodes.filter((m) => m.type === t).length;
      rows.push(['People', String(count('person'))], ['Firms', String(count('firm'))], ['Cities', String(count('city'))]);
    }
    const nb = n.nb.slice().sort((a, b) => b.deg - a.deg);
    box.innerHTML = `${head}
      ${rows.length ? `<dl>${rows.map(([k, v]) => `<div>${k ? `<dt>${esc(k)}</dt>` : ''}<dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      ${links ? `<p class="brain-links">${links}</p>` : ''}
      ${nb.length ? `<p class="brain-kicker">Connected to ${nb.length}</p><div class="brain-chips">${nb.slice(0, 18).map(btn).join('')}${nb.length > 18 ? `<span class="muted">and ${nb.length - 18} more</span>` : ''}</div>` : ''}
      <p><button type="button" class="link-btn" id="brain-clear">Back to everything</button></p>`;
  }

  function legend() {
    const counts = {};
    graph.nodes.forEach((n) => { counts[n.type] = (counts[n.type] || 0) + 1; });
    const nN = graph.nodes.length, nL = graph.links.length;
    $('brain-stats').innerHTML = `<b>${nN}</b> ${nN === 1 ? 'thing' : 'things'} · <b>${nL}</b> ${nL === 1 ? 'connection' : 'connections'}`;
    $('brain-types').innerHTML = Object.entries(TYPES).filter(([t]) => counts[t] && t !== 'you').map(([t, v]) =>
      `<label class="brain-type"><input type="checkbox" data-type="${t}" ${hidden.has(t) ? '' : 'checked'}><i style="background:${v.color}"></i>${esc(v.label)} <span>${counts[t]}</span></label>`).join('');
    const list = $('brain-names');
    list.innerHTML = graph.nodes.map((n) => `<option value="${esc(n.label)}"></option>`).join('');
  }

  // ---------- Start up ----------
  function start() {
    if (started) { running || run(); return; }
    started = true;
    data = Sapling.load();
    canvas = $('brain-canvas');
    ctx = canvas.getContext('2d');
    graph = build();
    layout(graph);
    cam.base = cam.td = cam.dist = Math.max(260, graph.radius * 2.3);
    legend();
    card();
    $('brain-spin').setAttribute('aria-pressed', String(spin));

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', () => { if (!drag) hover = null; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.td = clampDist(cam.td * Math.exp(e.deltaY * 0.0012)); idleAt = performance.now() + 3000; }, { passive: false });
    canvas.addEventListener('keydown', (e) => {
      const moves = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] };
      if (moves[e.key]) { e.preventDefault(); cam.yaw += moves[e.key][0]; cam.pitch = Math.max(-1.35, Math.min(1.35, cam.pitch + moves[e.key][1])); idleAt = performance.now() + 4000; }
      if (e.key === '+' || e.key === '=') cam.td = clampDist(cam.td * 0.85);
      if (e.key === '-') cam.td = clampDist(cam.td / 0.85);
      if (e.key === 'Escape') select(null);
    });
    $('brain-card').addEventListener('click', (e) => {
      const b = e.target.closest('[data-node]');
      if (b) select(graph.byId.get(b.dataset.node));
      if (e.target.id === 'brain-clear') select(null);
    });
    $('brain-types').addEventListener('change', (e) => {
      const t = e.target.dataset.type;
      if (!t) return;
      if (e.target.checked) hidden.delete(t); else hidden.add(t);
      if (sel && hidden.has(sel.type)) select(null);
    });
    $('brain-search').addEventListener('change', (e) => {
      const q = e.target.value.trim().toLowerCase();
      if (!q) return;
      const n = graph.nodes.find((m) => m.label.toLowerCase() === q) || graph.nodes.find((m) => m.label.toLowerCase().includes(q));
      if (n) { hidden.delete(n.type); legend(); select(n); e.target.value = ''; }
      else { e.target.placeholder = 'No match. Try a first or last name.'; e.target.value = ''; }
    });
    $('brain-zoom-in').addEventListener('click', () => { cam.td = clampDist(cam.td * 0.8); });
    $('brain-zoom-out').addEventListener('click', () => { cam.td = clampDist(cam.td / 0.8); });
    $('brain-reset').addEventListener('click', () => { hidden.clear(); legend(); cam.pitch = -0.25; select(null); });
    $('brain-spin').addEventListener('click', (e) => { spin = !spin; e.currentTarget.setAttribute('aria-pressed', String(spin)); idleAt = 0; });
    $('brain-names-btn').addEventListener('click', (e) => { showNames = !showNames; e.currentTarget.setAttribute('aria-pressed', String(showNames)); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else if (!$('brain-view').hidden) run(); });
    t0 = performance.now();
    run();
  }
  function run() { running = true; last = 0; requestAnimationFrame(tick); }
  function stop() { running = false; }

  // ---------- Map / Brain switch ----------
  function view(which) {
    const brain = which === 'brain';
    $('map-view').hidden = brain;
    $('brain-view').hidden = !brain;
    $('tab-map').setAttribute('aria-selected', String(!brain));
    $('tab-brain').setAttribute('aria-selected', String(brain));
    try { localStorage.setItem('sapling.netView', which); } catch (e) { /* fine without it */ }
    if (brain) start(); else stop();
  }
  $('tab-map').addEventListener('click', () => view('map'));
  $('tab-brain').addEventListener('click', () => view('brain'));
  let saved = 'map';
  try { saved = localStorage.getItem('sapling.netView') || 'map'; } catch (e) { saved = 'map'; }
  if (location.hash === '#brain') { saved = 'brain'; history.replaceState(null, '', location.pathname); }
  view(saved);
})();
