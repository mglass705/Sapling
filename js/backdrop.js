/*
  backdrop.js: the living web behind every page. It is your own Sapling (or the demo for a new
  visitor) drawn dim and slowly turning, picking up at the same angle as the last page, so
  moving around the site feels like one continuous space. Scrolling tilts it a little.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
(() => {
  const canvas = document.getElementById('backdrop');
  if (!canvas || !window.SaplingWeb) return;
  const SW = SaplingWeb;
  const SPIN = 0.00009;
  const home = document.body.classList.contains('home');
  const ctx = canvas.getContext('2d');
  let graph, cam, basePitch, running = false, last = 0, t0 = 0, grow = false, savedAt = 0, W = 0, H = 0;

  function resize() {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    if (Math.round(w * dpr) !== canvas.width || Math.round(h * dpr) !== canvas.height) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    W = w; H = h;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // How bright the web is: full on the home page's opening screen, fading as you scroll into content
  function strength() {
    if (!home) return 0.42;
    const fade = Math.min(1, window.scrollY / (H * 0.8));
    return 1 - fade * 0.58;
  }

  function frame(now) {
    resize();
    ctx.clearRect(0, 0, W, H);
    cam.pitch = basePitch + Math.min(0.5, window.scrollY * 0.00035);
    SW.project(graph, cam, W, H);
    SW.draw(ctx, graph, { now, t0, grow, alpha: strength(), lineBoost: home ? 1.1 : 0.9 });
  }

  function tick(now) {
    if (!running) return;
    const dt = Math.min(64, now - (last || now));
    if (dt < 30 && last) { requestAnimationFrame(tick); return; } // about 30 frames a second is plenty for a backdrop
    last = now;
    cam.yaw += dt * SPIN;
    frame(now);
    if (now - savedAt > 500) { SW.saveCamera(cam, basePitch); savedAt = now; }
    requestAnimationFrame(tick);
  }
  function run() { if (running || SW.reduce) return; running = true; last = 0; requestAnimationFrame(tick); }

  SW.source().then(({ data }) => {
    graph = SW.layout(SW.build(data));
    cam = SW.camera(graph);
    basePitch = cam.pitch;
    SW.catchUp(cam, SPIN);
    grow = SW.growing();
    t0 = performance.now();
    if (SW.reduce) { frame(performance.now()); window.addEventListener('scroll', () => frame(performance.now()), { passive: true }); window.addEventListener('resize', () => frame(performance.now())); return; }
    run();
    document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else run(); });
    window.addEventListener('pagehide', () => SW.saveCamera(cam, basePitch));
    document.addEventListener('click', (e) => { if (e.target.closest('a[href]')) SW.saveCamera(cam, basePitch); });
  });
})();
