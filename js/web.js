/*
  web.js: the engine behind Sapling's glowing 3D web. It turns your Sapling data into dots and
  connections, lays them out in 3D, and draws them on a canvas. Used by the Brain (the Network
  tab) and by the living backdrop behind every other page, so both show the same web from the
  same angle and moving between pages feels like one continuous space.
  The look is inspired by The Brain (github.com/Hastur-HP/The-Brain, MIT license). This code is
  written from scratch: plain 2D canvas, no libraries, no WebGL.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
window.SaplingWeb = (() => {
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
  const RANK = ['Deciding whether to apply', 'Researching', 'Applied', 'Interviewing', 'Final round done', 'Offer', 'Accepted'];
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const clean = (s) => String(s || '').replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
  const key = (s) => clean(s).toLowerCase();
  const cityOf = (s) => clean(String(s || '').split(/,|\sand\s|\sarea\b/i)[0]);
  function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
  const store = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* fine without it */ } }
  };

  // ---------- Your data, as dots and connections ----------
  function build(data) {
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
    const city = (name) => { const c = Sapling.metro(name); return c ? add('c:' + c.toLowerCase(), 'city', c) : null; };
    const industry = (name) => add('i:' + key(name), 'industry', clean(name));
    const byName = (n) => {
      const k = key(n);
      return k ? data.contacts.find((c) => c.name.toLowerCase() === k) || data.contacts.find((c) => k.startsWith(c.name.toLowerCase() + ' ')) : null;
    };

    data.contacts.forEach((c) => add('p:' + c.id, 'person', c.name, { c, dim: c.status === 'to-reach' }));
    data.contacts.forEach((c) => {
      const n = byId.get('p:' + c.id);
      const up = c.introducedBy ? byName(c.introducedBy) : null;
      if (up && up.id !== c.id) { n.up = byId.get('p:' + up.id); link(n.up, n, 'intro'); }
      else if (c.status !== 'to-reach') link(you, n, 'knows');
      if (c.firm) {
        const f = firm(c.firm);
        link(n, f, 'works');
        if (c.industry) { const ind = industry(c.industry); link(f, ind, 'industry'); link(n, ind, 'field'); }
      } else if (c.industry) link(n, industry(c.industry), 'industry');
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
    (data.library || []).filter((i) => !['source', 'resume'].includes(i.type)).forEach((it) => {
      const label = (['job', 'org', 'club-role'].includes(it.type) ? it.myRole || it.title : it.title || it.myRole) || 'Untitled';
      const w = add('w:' + it.id, 'work', label, { it });
      const org = key(it.org);
      const atFirm = org && firmKeys.find(([k]) => org.startsWith(k));
      if (atFirm) { link(w, atFirm[1], 'work'); link(you, w, 'work'); }
      else if (org) { const club = add('o:' + org, 'club', clean(it.org)); link(you, club, 'club'); link(club, w, 'work'); }
      else link(you, w, 'work');
    });

    const depth = new Map([[you, 0]]);
    const q = [you];
    while (q.length) { const n = q.shift(); n.nb.forEach((m) => { if (!depth.has(m)) { depth.set(m, depth.get(n) + 1); q.push(m); } }); }
    nodes.forEach((n) => { n.depth = depth.has(n) ? depth.get(n) : 5; });
    const g = { nodes, links, byId };
    g.sig = nodes.length + ':' + links.length + ':' + hash(nodes.map((n) => n.id).join('|') + links.map((l) => l.s.id + l.t.id).join('|')).toFixed(8);
    return g;
  }

  // ---------- Lay it out in 3D (same input always gives the same shape) ----------
  function layout(g) {
    const { nodes, links } = g;
    const N = nodes.length;
    const cached = store.get('sapling.webLayout');
    const size = (n) => TYPES[n.type].r + Math.min(7, Math.sqrt(n.deg) * (n.type === 'person' ? 0.7 : 1.1));
    if (cached && cached.sig === g.sig) {
      nodes.forEach((n) => { const p = cached.pos[n.id] || [0, 0, 0]; n.x = p[0]; n.y = p[1]; n.z = p[2]; n.r = size(n); });
      g.radius = cached.radius;
      return g;
    }
    const spread = 90 + Math.sqrt(N) * 22;
    nodes.forEach((n) => {
      if (n.fixed) { n.x = n.y = n.z = 0; return; }
      const th = hash(n.id + 'a') * Math.PI * 2, ph = Math.acos(2 * hash(n.id + 'b') - 1), r = spread * (0.4 + hash(n.id + 'c') * 0.6);
      n.x = r * Math.sin(ph) * Math.cos(th); n.y = r * Math.sin(ph) * Math.sin(th); n.z = r * Math.cos(ph);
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
    const pos = {};
    nodes.forEach((n) => { max = Math.max(max, Math.hypot(n.x, n.y, n.z)); n.r = size(n); pos[n.id] = [Math.round(n.x * 10) / 10, Math.round(n.y * 10) / 10, Math.round(n.z * 10) / 10]; });
    g.radius = max;
    store.set('sapling.webLayout', { sig: g.sig, pos, radius: max });
    return g;
  }

  // ---------- One camera, shared across pages ----------
  function camera(g) {
    const base = Math.max(260, g.radius * 2.3);
    const saved = store.get('sapling.cam') || {};
    return { yaw: typeof saved.yaw === 'number' ? saved.yaw : 0.6, pitch: typeof saved.pitch === 'number' ? saved.pitch : -0.25, base, dist: base, td: base, fx: 0, fy: 0, fz: 0, tx: 0, ty: 0, tz: 0 };
  }
  function saveCamera(cam, pitch) { store.set('sapling.cam', { yaw: cam.yaw % (Math.PI * 2), pitch: typeof pitch === 'number' ? pitch : cam.pitch, at: Date.now() }); }
  // Where the spin would be now, so a page that loads a moment later picks up mid-turn
  function catchUp(cam, speed) {
    const saved = store.get('sapling.cam');
    if (saved && saved.at && !reduce) cam.yaw += Math.min(4000, Date.now() - saved.at) * speed;
  }
  // The web grows out from you once per visit; after that it's simply there
  function growing() {
    if (reduce) return false;
    if (store.get('sapling.grown')) return false;
    store.set('sapling.grown', true);
    return true;
  }

  // ---------- Drawing ----------
  function rgba(hex, a) {
    const v = parseInt(hex.slice(1), 16);
    return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
  }
  const glows = {};
  function glow(color) {
    if (glows[color]) return glows[color];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(color, 1));
    gr.addColorStop(0.14, rgba(color, 0.95));
    gr.addColorStop(0.32, rgba(color, 0.38));
    gr.addColorStop(0.6, rgba(color, 0.08));
    gr.addColorStop(1, rgba(color, 0));
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    glows[color] = c;
    return c;
  }
  const focal = (W, H) => Math.min(W, H) * (W < 560 ? 1.3 : 0.95);

  function project(g, cam, W, H, hidden) {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const F = focal(W, H), cx = W / 2, cyy = H / 2 + (cam.shiftY || 0);
    g.nodes.forEach((n) => {
      const x = n.x - cam.fx, y = n.y - cam.fy, z = n.z - cam.fz;
      const x1 = x * cy - z * sy, z1 = x * sy + z * cy;
      const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      const zz = z2 + cam.dist;
      n.vis = zz > 20 && !(hidden && hidden.has(n.type));
      const sc = F / Math.max(zz, 20);
      n.sx = cx + x1 * sc; n.sy = cyy + y2 * sc; n.sz = zz; n.sc = sc;
      n.fade = Math.max(0.22, Math.min(1, 1.35 - (zz / cam.dist) * 0.55));
    });
  }

  function bornAt(n, now, t0, grow) {
    if (!grow) return 1;
    const t = (now - t0 - n.depth * 260 - hash(n.id) * 160) / 420;
    return Math.max(0, Math.min(1, t));
  }

  // opts: { now, t0, grow, sel, hover, alpha (0-1 overall), lineBoost }
  function draw(ctx, g, opts) {
    const o = Object.assign({ alpha: 1, lineBoost: 1 }, opts);
    const sel = o.sel, hover = o.hover;
    const near = sel ? new Set([sel, ...sel.nb]) : null;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    g.links.forEach((l) => {
      const a = l.s, b = l.t;
      if (!a.vis || !b.vis) return;
      const gr = Math.min(bornAt(a, o.now, o.t0, o.grow), bornAt(b, o.now, o.t0, o.grow));
      if (!gr) return;
      const on = sel && (a === sel || b === sel);
      let alpha = (l.kind === 'reach' || l.kind === 'wants' ? 0.12 : l.kind === 'field' ? 0.16 : 0.32) * Math.min(a.fade, b.fade) * gr * o.lineBoost;
      if (sel) alpha = on ? 0.85 * gr : alpha * 0.25;
      if (hover && (a === hover || b === hover) && !on) alpha = Math.max(alpha, 0.5);
      const col = on ? TYPES[a === sel ? b.type : a.type].color : l.kind === 'field' ? '#d8b4fe' : '#c6ecd5';
      ctx.strokeStyle = rgba(col, Math.min(1, alpha * o.alpha));
      ctx.lineWidth = on ? 1.5 : 0.9;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(a.sx + (b.sx - a.sx) * gr, a.sy + (b.sy - a.sy) * gr);
      ctx.stroke();
    });
    const order = g.nodes.filter((n) => n.vis).sort((a, b) => b.sz - a.sz);
    order.forEach((n) => {
      const gr = bornAt(n, o.now, o.t0, o.grow);
      if (!gr) return;
      const col = TYPES[n.type].color;
      let alpha = n.fade * gr * (n.dim ? 0.55 : 1) * o.alpha;
      if (near && !near.has(n)) alpha *= 0.18;
      const s = Math.max(1.2, n.r * n.sc * 0.55) * (n === hover || n === sel ? 1.35 : 1);
      ctx.globalAlpha = Math.min(1, alpha);
      const gs = n.type === 'you' ? s * 5 : s * 3.6;
      ctx.drawImage(glow(col), n.sx - gs, n.sy - gs, gs * 2, gs * 2);
      ctx.fillStyle = n.type === 'you' ? '#ffffff' : col;
      ctx.beginPath(); ctx.arc(n.sx, n.sy, Math.max(1, s * 0.6), 0, Math.PI * 2); ctx.fill();
      if (n.app) { ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(n.sx, n.sy, s * 1.5, 0, Math.PI * 2); ctx.stroke(); }
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    return order;
  }

  // The data to show: yours, or the made-up demo for a first-time visitor
  function source() {
    const data = Sapling.load();
    if (data.contacts.length || data.profile) return Promise.resolve({ data, sample: false });
    return fetch('sample-data.json').then((r) => r.json()).then((s) => ({ data: Object.assign(Sapling.empty(), s), sample: true }))
      .catch(() => ({ data, sample: false }));
  }

  return { TYPES, RANK, reduce, clean, key, hash, rgba, glow, build, layout, camera, saveCamera, catchUp, growing, project, draw, bornAt, source, focal, store };
})();
