/*
  worker.js: Sapling's small server on Cloudflare Workers.
  - /api/news?q=...  This week's headlines for a topic. Asks Google News, GDELT and Bing News
    at the same time, keeps only stories from the last 10 days, removes duplicates, newest first.
  - /api/tidy        (POST) Turns a contact's rough call notes into clean, organized notes with AI.
    Works only after an Anthropic API key is saved in Cloudflare as the secret ANTHROPIC_API_KEY.
  Everything else is served as the static site.
  Author: Matthew Glass (mglass2). Written by Claude Code (AI) at Matthew's direction.
*/
const MAX_AGE_DAYS = 10;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const decode = (s) => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();

const cleanSource = (s) => {
  let out = decode(s);
  try { out = decodeURIComponent(out); } catch (e) { /* leave as is */ }
  return out.replace(/\s+on MSN$/i, '').trim();
};

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra }
});

async function get(url, accept) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': UA, Accept: accept }, cf: { cacheTtl: 1800 } });
    return r.ok ? await r.text() : '';
  } finally {
    clearTimeout(timer);
  }
}

function parseRss(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 25).map((m) => {
    const tag = (t) => decode((m[1].match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1]);
    const source = cleanSource(tag('source') || tag('News:Source'));
    let title = tag('title');
    if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3));
    return { title, link: tag('link'), source, date: tag('pubDate') };
  });
}

async function google(q) {
  const u = `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:7d')}&hl=en-US&gl=US&ceid=US:en`;
  return parseRss(await get(u, 'application/rss+xml, application/xml, text/xml'));
}

async function bing(q) {
  const u = `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&qft=${encodeURIComponent('interval="7"')}&setlang=en-us`;
  return parseRss(await get(u, 'application/rss+xml, application/xml, text/xml'));
}

async function gdelt(q) {
  const u = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q + ' sourcelang:english')}&mode=ArtList&maxrecords=25&timespan=7d&sort=DateDesc&format=json`;
  const text = await get(u, 'application/json');
  let j;
  try { j = JSON.parse(text); } catch (e) { return []; }
  const iso = (d) => (/^\d{8}T\d{6}Z$/.test(d || '') ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${d.slice(9, 11)}:${d.slice(11, 13)}:${d.slice(13, 15)}Z` : '');
  return (j.articles || []).map((a) => ({ title: decode(a.title), link: a.url, source: cleanSource(a.domain), date: iso(a.seendate) }));
}

async function news(url) {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 160);
  if (!q) return json({ error: 'Add a topic with ?q=' }, 400);
  const names = ['google', 'gdelt', 'bing'];
  const results = await Promise.allSettled([google(q), gdelt(q), bing(q)]);
  const cutoff = Date.now() - MAX_AGE_DAYS * 86400000;
  const seen = new Set();
  const tried = {};
  const items = [];
  results.forEach((r, i) => {
    const list = r.status === 'fulfilled' ? r.value : [];
    tried[names[i]] = r.status === 'fulfilled' ? list.length : 'error';
    list.forEach((it) => {
      const t = Date.parse(it.date);
      if (!it.title || !/^https?:\/\//.test(it.link || '') || !t || t < cutoff || t > Date.now() + 3600000) return;
      const key = it.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 70);
      if (seen.has(key)) return;
      seen.add(key);
      items.push({ ...it, date: new Date(t).toISOString(), from: names[i] });
    });
  });
  items.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const body = { q, items: items.slice(0, 10) };
  if (url.searchParams.get('debug')) body.tried = tried;
  return json(body, items.length ? 200 : 502, items.length ? { 'Cache-Control': 'public, max-age=1800' } : {});
}

async function tidy(request, env) {
  if (!env.ANTHROPIC_API_KEY) return json({ error: 'AI is not set up yet.' }, 501);
  let input;
  try { input = await request.json(); } catch (e) { return json({ error: 'Send JSON.' }, 400); }
  const notes = String(input.notes || '').slice(0, 6000);
  if (!notes.trim()) return json({ error: 'No notes to tidy.' }, 400);
  const who = [input.name, input.role, input.firm].filter(Boolean).join(', ').slice(0, 200);
  const prompt = `These are a college student's rough notes from a networking conversation with ${who || 'a professional'}.
Rewrite them as clean notes the student can scan before their next conversation with this person.
Use these short sections, leaving out any that the notes don't cover:
What we talked about:
Advice they gave:
People or intros mentioned:
Next steps:
Use short lines starting with "- ". Keep every fact, name, number and date from the notes, and add nothing that isn't in them.
Plain wording, no em dashes, no buzzwords. Reply with only the notes.

Notes:
${notes}`;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: env.SAPLING_MODEL || 'claude-haiku-5-5', max_tokens: 800, messages: [{ role: 'user', content: prompt }] })
  });
  if (!r.ok) return json({ error: 'The AI service did not answer.' }, 502);
  const j = await r.json();
  const text = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
  return text ? json({ notes: text }) : json({ error: 'Empty answer.' }, 502);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/api/news' || url.pathname === '/api/news/') return await news(url);
      if (url.pathname === '/api/tidy' && request.method === 'POST') return await tidy(request, env);
      if (url.pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    } catch (e) {
      return json({ error: 'Something went wrong on the server.' }, 500);
    }
    return env.ASSETS.fetch(request);
  }
};
