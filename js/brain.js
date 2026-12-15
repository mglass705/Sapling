/*
  brain.js: the Network tab. Your whole Sapling as one glowing 3D web that fills the screen:
  spin it, zoom, search, and click anything to see what it is and what it connects to.
  Uses the shared engine in web.js, so it is the same web (same shape, same angle) that floats
  behind every other page, just brought forward and lit up.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = Sapling.esc;
  const SW = SaplingWeb;
  const TYPES = SW.TYPES;
  const SPIN = 0.00009;
  const STATUS = { 'to-reach': 'To reach out', 'reached-out': 'Reached out', talked: 'Talked', ongoing: 'Ongoing relationship' };

  let graph, canvas, ctx, cam, sample = false;
  let W = 0, H = 0, dpr = 1, running = false, last = 0, t0 = 0, grow = false;
  const IDLE = 2000; // spin resumes 2 seconds after you stop moving the map
  let helpOpen = (() => { try { return localStorage.getItem('sapling.mapHelp') !== 'closed'; } catch (e) { return true; } })();
  let spin = !SW.reduce, showNames = false, sel = null, hover = null, idleAt = 0, savedAt = 0;
  const hidden = new Set();

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    if (Math.round(r.width * dpr) !== canvas.width || Math.round(r.height * dpr) !== canvas.height) {
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
    }
    W = r.width; H = r.height;
  }

  function frame(now) {
    resize();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    SW.project(graph, cam, W, H, hidden);
    const order = SW.draw(ctx, graph, { now, t0, grow, sel, hover });
    labels(order, sel ? new Set([sel, ...sel.nb]) : null, now);
  }

  function labels(order, near, now) {
    const want = [];
    const ready = (n) => n && n.vis && SW.bornAt(n, now, t0, grow) > 0.6;
    const push = (n, strong) => { if (ready(n) && !want.some((w) => w.n === n)) want.push({ n, strong }); };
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
      const size = strong || n.type === 'you' ? 14 : 12;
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
      ctx.fillStyle = strong ? '#ffffff' : SW.rgba('#e3efe7', near && !near.has(n) ? 0.4 : n.fade);
      ctx.fillText(text, x, y);
    });
  }

  function tick(now) {
    if (!running) return;
    const dt = Math.min(64, now - (last || now));
    last = now;
    if (spin && !drag && now > idleAt) cam.yaw += dt * SPIN;
    const k = 1 - Math.pow(0.0025, dt / 1000);
    cam.fx += (cam.tx - cam.fx) * k; cam.fy += (cam.ty - cam.fy) * k; cam.fz += (cam.tz - cam.fz) * k;
    cam.dist += (cam.td - cam.dist) * k;
    // On a phone the card covers the lower half, so lift the picked dot into the top half
    const lift = sel && W < 761 ? -H * 0.2 : 0;
    cam.shiftY = (cam.shiftY || 0) + (lift - (cam.shiftY || 0)) * k;
    frame(now);
    if (now - savedAt > 500 && !sel) { SW.saveCamera(cam); savedAt = now; }
    requestAnimationFrame(tick);
  }
  function run() { if (running) return; running = true; last = 0; requestAnimationFrame(tick); }

  function pick(x, y) {
    let best = null, bd = Infinity;
    graph.nodes.forEach((n) => {
      if (!n.vis) return;
      const r = Math.max(12, n.r * n.sc * 1.2);
      const d = Math.hypot(n.sx - x, n.sy - y);
      if (d < r && d - n.sc * 2 < bd) { bd = d - n.sc * 2; best = n; }
    });
    return best;
  }

  function select(n) {
    sel = n || null;
    if (sel) { cam.tx = sel.x; cam.ty = sel.y; cam.tz = sel.z; cam.td = Math.max(cam.base * 0.45, Math.min(cam.td, cam.base * 0.75)); }
    else { cam.tx = cam.ty = cam.tz = 0; cam.td = cam.base; }
    card();
    idleAt = performance.now() + IDLE;
  }

  // ---------- Dragging, pinching, scrolling ----------
  let drag = null;
  const pointers = new Map();
  const clampDist = (d) => Math.max(cam.base * 0.25, Math.min(cam.base * 3, d));
  const spread = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  function onDown(e) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag = { x: e.clientX, y: e.clientY, moved: 0, pinch: pointers.size === 2 ? spread() : 0, d0: cam.td };
    canvas.classList.add('grabbing');
  }
  function onMove(e) {
    const r = canvas.getBoundingClientRect();
    if (!drag) {
      const h = pick(e.clientX - r.left, e.clientY - r.top);
      if (h !== hover) { hover = h; canvas.style.cursor = h ? 'pointer' : ''; }
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && drag.pinch) { cam.td = clampDist(drag.d0 * (drag.pinch / Math.max(20, spread()))); drag.moved = 99; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    cam.yaw += dx * 0.006;
    cam.pitch = Math.max(-1.35, Math.min(1.35, cam.pitch + dy * 0.006));
    drag.x = e.clientX; drag.y = e.clientY;
    idleAt = performance.now() + IDLE;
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

  // ---------- The card ----------
  const chip = (n) => `<button type="button" class="brain-chip" data-node="${esc(n.id)}"><i style="background:${TYPES[n.type].color}"></i>${esc(n.label)}</button>`;
  function chainOf(n) {
    const path = [n];
    const seen = new Set([n]);
    let cur = n;
    while (cur.up && !seen.has(cur.up)) { path.push(cur.up); seen.add(cur.up); cur = cur.up; }
    return path.reverse();
  }
  function card() {
    const box = $('brain-card');
    box.classList.toggle('empty', !sel);
    box.hidden = !sel && !helpOpen;
    $('brain-help').setAttribute('aria-pressed', String(!sel && helpOpen));
    const x = `<button type="button" class="brain-x" id="brain-x" aria-label="${sel ? 'Close' : 'Hide these tips'}" title="${sel ? 'Close' : 'Hide these tips'}">&times;</button>`;
    if (!sel) {
      box.innerHTML = x + `<p class="brain-kicker">${sample ? 'Demo: made-up people' : 'Your recruiting, as one web'}</p>
        <h3>Click anything</h3>
        <p>Drag to spin, scroll or pinch to zoom. Each dot is something in your Sapling, and each line is a real connection: who introduced you, where people work, where they are, and what you've done.</p>
        ${sample ? '<p><a href="app.html">Build your own profile</a> or <a href="contacts.html#add">add a contact</a> and this becomes your web.</p>' : ''}`;
      return;
    }
    const n = sel, c = n.c, rows = [];
    let head = `<p class="brain-kicker" style="color:${TYPES[n.type].color} !important">${esc(TYPES[n.type].one)}</p><h3>${esc(n.label)}</h3>`;
    let links = '';
    if (n.type === 'person') {
      head += `<p>${esc([c.role, c.firm].filter(Boolean).join(' at '))}</p>`;
      rows.push(['Status', STATUS[c.status] || c.status]);
      const chain = chainOf(n);
      if (chain.length > 1) rows.push(['How you reached them', ['You'].concat(chain.map((m) => m.label)).join(' → ')]);
      else if (c.connection) rows.push(['How you met', c.connection]);
      if (c.lastTalked) rows.push(['Last talked', c.lastTalked]);
      if (c.nextStep) rows.push(['Next step', c.nextStep + (c.nextDate ? ` (${c.nextDate})` : '')]);
      if (c.notes) rows.push(['Notes', c.notes.length > 160 ? c.notes.slice(0, 157) + '...' : c.notes]);
      const profile = /^https?:\/\//i.test(c.linkedin || '') ? ` <a href="${esc(c.linkedin)}" target="_blank" rel="noopener">${/linkedin\.com/i.test(c.linkedin) ? 'LinkedIn' : 'Profile'} ↗</a>` : '';
      links = (sample ? '' : `<a href="contacts.html#edit=${esc(c.id)}">Open in Contacts</a>${c.status === 'talked' || c.status === 'ongoing' ? ` <a href="contacts.html#plan=${esc(c.id)}">Plan follow-up</a>` : ''}`) + profile;
    } else if (n.type === 'firm') {
      const people = n.nb.filter((m) => m.type === 'person');
      rows.push(['People you know', people.length ? String(people.length) : 'None yet']);
      if (n.app) { rows.push(['Your application', `${n.app.status}${n.app.role ? ', ' + n.app.role : ''}`]); if (!sample) links = `<a href="applications.html#app=${esc(n.app.id)}">Open the application</a>`; }
    } else if (n.type === 'city') {
      const people = n.nb.filter((m) => m.type === 'person');
      rows.push(['People there', String(people.length)]);
      if (n.wanted) rows.push(['', people.length ? "You'd like to work here." : "You'd like to work here, but you don't know anyone yet."]);
    } else if (n.type === 'industry') {
      rows.push(['Firms', String(n.nb.filter((m) => m.type === 'firm').length)], ['People', String(n.nb.filter((m) => m.type === 'person').length)]);
    } else if (n.type === 'work') {
      const it = n.it;
      head += `<p>${esc([it.org, it.date, it.myRole].filter(Boolean).join(' · '))}</p>`;
      if (it.result) rows.push(['What came of it', it.result]);
      if (!sample) links = `<a href="work.html#edit=${esc(it.id)}">Open in My work</a>`;
    } else if (n.type === 'sector') {
      rows.push(['', "You follow this sector, so its headlines are in your Lobby's roundup."]);
      links = '<a href="app.html#roundup-panel">See the roundup</a>';
    } else if (n.type === 'you') {
      const count = (t) => graph.nodes.filter((m) => m.type === t).length;
      rows.push(['People', String(count('person'))], ['Firms', String(count('firm'))], ['Cities', String(count('city'))]);
    }
    const nb = n.nb.slice().sort((a, b) => b.deg - a.deg);
    box.innerHTML = x + `${head}
      ${rows.length ? `<dl>${rows.map(([k, v]) => `<div>${k ? `<dt>${esc(k)}</dt>` : ''}<dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      ${links ? `<p class="brain-links">${links}</p>` : ''}
      ${nb.length ? `<p class="brain-kicker">Connected to ${nb.length}</p><div class="brain-chips">${nb.slice(0, 18).map(chip).join('')}${nb.length > 18 ? `<span class="muted">and ${nb.length - 18} more</span>` : ''}</div>` : ''}
      <p><button type="button" class="link-btn" id="brain-clear">Back to everything</button></p>`;
  }

  function legend() {
    const counts = {};
    graph.nodes.forEach((n) => { counts[n.type] = (counts[n.type] || 0) + 1; });
    const nN = graph.nodes.length, nL = graph.links.length;
    $('brain-stats').innerHTML = `<b>${nN}</b> ${nN === 1 ? 'thing' : 'things'} · <b>${nL}</b> ${nL === 1 ? 'connection' : 'connections'}`;
    $('brain-types').innerHTML = Object.entries(TYPES).filter(([t]) => counts[t] && t !== 'you').map(([t, v]) =>
      `<label class="brain-type"><input type="checkbox" data-type="${t}" ${hidden.has(t) ? '' : 'checked'}><i style="background:${v.color}"></i>${esc(v.label)} <span>${counts[t]}</span></label>`).join('');
    $('brain-names').innerHTML = graph.nodes.map((n) => `<option value="${esc(n.label)}"></option>`).join('');
  }

  // ---------- Start ----------
  function start(src) {
    sample = src.sample;
    canvas = $('brain-canvas');
    ctx = canvas.getContext('2d');
    graph = SW.layout(SW.build(src.data));
    cam = SW.camera(graph);
    SW.catchUp(cam, SPIN);
    grow = SW.growing();
    t0 = performance.now();
    if (window.matchMedia('(min-width: 761px)').matches) $('brain-filter').open = true;
    $('brain-spin').setAttribute('aria-pressed', String(spin));
    legend();
    card();

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', () => { if (!drag) hover = null; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.td = clampDist(cam.td * Math.exp(e.deltaY * 0.0012)); idleAt = performance.now() + IDLE; }, { passive: false });
    canvas.addEventListener('keydown', (e) => {
      const moves = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] };
      if (moves[e.key]) { e.preventDefault(); cam.yaw += moves[e.key][0]; cam.pitch = Math.max(-1.35, Math.min(1.35, cam.pitch + moves[e.key][1])); idleAt = performance.now() + IDLE; }
      if (e.key === '+' || e.key === '=') cam.td = clampDist(cam.td * 0.85);
      if (e.key === '-') cam.td = clampDist(cam.td / 0.85);
      if (e.key === 'Escape') select(null);
    });
    $('brain-card').addEventListener('click', (e) => {
      const b = e.target.closest('[data-node]');
      if (b) select(graph.byId.get(b.dataset.node));
      if (e.target.id === 'brain-clear') select(null);
      if (e.target.closest && e.target.closest('#brain-x')) {
        if (sel) select(null);
        else { helpOpen = false; try { localStorage.setItem('sapling.mapHelp', 'closed'); } catch (err) { /* fine */ } card(); }
      }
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
      if (n) { hidden.delete(n.type); legend(); select(n); e.target.value = ''; e.target.placeholder = 'Name, firm, city...'; }
      else { e.target.placeholder = 'No match. Try a first or last name.'; e.target.value = ''; }
    });
    $('brain-zoom-in').addEventListener('click', () => { cam.td = clampDist(cam.td * 0.8); });
    $('brain-zoom-out').addEventListener('click', () => { cam.td = clampDist(cam.td / 0.8); });
    $('brain-help').addEventListener('click', () => {
      if (sel) select(null);
      helpOpen = !helpOpen;
      try { localStorage.setItem('sapling.mapHelp', helpOpen ? 'open' : 'closed'); } catch (e) { /* fine */ }
      card();
    });
    $('brain-reset').addEventListener('click', () => { hidden.clear(); legend(); cam.pitch = -0.25; select(null); });
    $('brain-spin').addEventListener('click', (e) => { spin = !spin; e.currentTarget.setAttribute('aria-pressed', String(spin)); idleAt = 0; });
    $('brain-names-btn').addEventListener('click', (e) => { showNames = !showNames; e.currentTarget.setAttribute('aria-pressed', String(showNames)); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else run(); });
    window.addEventListener('pagehide', () => SW.saveCamera(cam));
    document.querySelectorAll('a[href]').forEach((a) => a.addEventListener('click', () => SW.saveCamera(cam)));
    run();
  }

  SW.source().then(start);
})();
