// Reads one or more private calendar feeds (iCloud "Public Calendar" links
// work) and returns the next two weeks of events as JSON. The feed addresses
// stay on the server in CALENDAR_ICS_URLS and are never sent to the iPad.
import { expandFeed, sortEvents } from './_lib/ics.js';

// Feeds with "floating" times (no zone) are read in this zone.
process.env.TZ = process.env.DASHBOARD_TZ || 'America/Los_Angeles';

const DAY = 24 * 60 * 60 * 1000;

function feedUrls() {
  return (process.env.CALENDAR_ICS_URLS || process.env.CALENDAR_ICS_URL || '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((u) => u.replace(/^webcal:\/\//i, 'https://'));
}

export default async function handler(req, res) {
  const key = process.env.DASHBOARD_KEY;
  if (key) {
    const given = new URL(req.url, 'http://localhost').searchParams.get('key');
    if (given !== key) {
      res.statusCode = 401;
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({ error: 'bad_key' }));
    }
  }

  const urls = feedUrls();
  if (!urls.length) {
    res.statusCode = 501;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'not_configured' }));
  }

  const from = new Date(Date.now() - DAY);
  const to = new Date(Date.now() + 14 * DAY);
  const events = [];
  const failed = [];

  await Promise.all(
    urls.map(async (url, i) => {
      try {
        const r = await fetch(url, { headers: { 'User-Agent': 'ipad-dashboard' } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        events.push(...expandFeed(await r.text(), from, to));
      } catch (err) {
        failed.push({ feed: i + 1, reason: String(err.message || err) });
      }
    })
  );

  if (failed.length === urls.length) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'feeds_unreachable', failed }));
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', key ? 'private, max-age=300' : 's-maxage=300, stale-while-revalidate=600');
  res.end(JSON.stringify({ updated: new Date().toISOString(), events: sortEvents(events), failed }));
}
