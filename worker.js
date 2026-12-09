/*
  worker.js: Sapling's small server on Cloudflare Workers.
  /api/news?q=... returns recent headlines for a topic (from Google News RSS),
  so the lobby can show a roundup without any API key. Everything else is
  served as the static site.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
const decode = (s) => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra }
});

async function news(url) {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 120);
  if (!q) return json({ error: 'Add a topic with ?q=' }, 400);
  const rss = `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:7d')}&hl=en-US&gl=US&ceid=US:en`;
  const r = await fetch(rss, { cf: { cacheTtl: 1800, cacheEverything: true }, headers: { 'User-Agent': 'Sapling student project' } });
  if (!r.ok) return json({ error: 'Headlines are unavailable right now.' }, 502);
  const xml = await r.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 8).map((m) => {
    const get = (t) => decode((m[1].match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1]);
    const source = get('source');
    let title = get('title');
    if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3));
    return { title, link: get('link'), source, date: get('pubDate') };
  }).filter((i) => i.title && /^https?:\/\//.test(i.link));
  return json({ q, items }, 200, { 'Cache-Control': 'public, max-age=1800' });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/news') {
      try { return await news(url); } catch (e) { return json({ error: 'Headlines are unavailable right now.' }, 502); }
    }
    return env.ASSETS.fetch(request);
  }
};
