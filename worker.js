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

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function parseItems(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 8).map((m) => {
    const get = (t) => decode((m[1].match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1]);
    let source = get('source') || get('News:Source');
    let title = get('title');
    if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3));
    return { title, link: get('link'), source, date: get('pubDate') };
  }).filter((i) => i.title && /^https?:\/\//.test(i.link));
}

async function fromFeed(feedUrl) {
  const r = await fetch(feedUrl, { headers: { 'User-Agent': UA, 'Accept': 'application/rss+xml, application/xml, text/xml' }, cf: { cacheTtl: 1800 } });
  if (!r.ok) return [];
  return parseItems(await r.text());
}

async function fromGdelt(q) {
  const u = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q + ' sourcelang:english')}&mode=ArtList&maxrecords=12&timespan=7d&sort=DateDesc&format=json`;
  const r = await fetch(u, { headers: { 'User-Agent': UA }, cf: { cacheTtl: 1800 } });
  if (!r.ok) return [];
  const text = await r.text();
  let j;
  try { j = JSON.parse(text); } catch (e) { return []; }
  const toISO = (d) => (/^\d{8}T\d{6}Z$/.test(d || '') ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${d.slice(9, 11)}:${d.slice(11, 13)}:${d.slice(13, 15)}Z` : '');
  return (j.articles || []).map((a) => ({ title: decode(a.title), link: a.url, source: a.domain || '', date: toISO(a.seendate) }))
    .filter((i) => i.title && /^https?:\/\//.test(i.link)).slice(0, 8);
}

async function news(url) {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 120);
  if (!q) return json({ error: 'Add a topic with ?q=' }, 400);
  const feeds = [
    `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:7d')}&hl=en-US&gl=US&ceid=US:en`,
    `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss`
  ];
  const tried = [];
  const sources = [() => fromFeed(feeds[0]), () => fromGdelt(q), () => fromFeed(feeds[1])];
  const names = ['google', 'gdelt', 'bing'];
  for (let i = 0; i < sources.length; i++) {
    try {
      const items = await sources[i]();
      tried.push(names[i] + ':' + items.length);
      if (items.length) return json({ q, items, source: names[i] }, 200, { 'Cache-Control': 'public, max-age=1800' });
    } catch (e) {
      tried.push(names[i] + ':error');
    }
  }
  return json({ error: 'Headlines are unavailable right now.', tried }, 502);
}
async function unusedOldLoop(feeds, tried, q) {
  for (const f of feeds) {
    try {
      const items = await fromFeed(f);
      tried.push(new URL(f).hostname + ':' + items.length);
      if (items.length) return json({ q, items }, 200, { 'Cache-Control': 'public, max-age=1800' });
    } catch (e) {
      tried.push(new URL(f).hostname + ':error');
    }
  }
  return json({ error: 'Headlines are unavailable right now.', tried }, 502);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/news' || url.pathname === '/api/news/') {
      try { return await news(url); } catch (e) { return json({ error: 'Headlines are unavailable right now.' }, 502); }
    }
    return env.ASSETS.fetch(request);
  }
};
