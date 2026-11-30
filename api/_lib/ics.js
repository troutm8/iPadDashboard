import IcalExpander from 'ical-expander';

const pad = (n) => String(n).padStart(2, '0');
const dateOnly = (t) => `${t.year}-${pad(t.month)}-${pad(t.day)}`;

function shape(item, start, end, calendar) {
  const allDay = Boolean(start.isDate);
  return {
    title: (item.summary || 'Untitled').trim(),
    location: (item.location || '').split('\n')[0].trim(),
    calendar,
    allDay,
    // All-day events carry plain dates (end is exclusive) so the viewer's
    // time zone can never shift them onto the wrong day.
    start: allDay ? dateOnly(start) : start.toJSDate().toISOString(),
    end: allDay ? dateOnly(end) : end.toJSDate().toISOString(),
  };
}

function isCancelled(item) {
  const status = item.component && item.component.getFirstPropertyValue('status');
  return String(status || '').toUpperCase() === 'CANCELLED';
}

/** Expand one ICS feed into the events that fall between two Dates. */
export function expandFeed(ics, from, to) {
  const expander = new IcalExpander({ ics, maxIterations: 2000 });
  const calendar = expander.component.getFirstPropertyValue('x-wr-calname') || '';
  const { events, occurrences } = expander.between(from, to);
  const out = [];
  for (const e of events) {
    if (!isCancelled(e)) out.push(shape(e, e.startDate, e.endDate, calendar));
  }
  for (const o of occurrences) {
    if (!isCancelled(o.item)) out.push(shape(o.item, o.startDate, o.endDate, calendar));
  }
  return out;
}

export function sortEvents(events) {
  return events.sort((a, b) => {
    const ka = a.start.slice(0, 10);
    const kb = b.start.slice(0, 10);
    if (a.allDay !== b.allDay && ka === kb) return a.allDay ? -1 : 1;
    return new Date(a.start) - new Date(b.start) || a.title.localeCompare(b.title);
  });
}
