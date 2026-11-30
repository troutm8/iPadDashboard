import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expandFeed, sortEvents } from '../api/_lib/ics.js';

const ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//test//EN
X-WR-CALNAME:Family
BEGIN:VTIMEZONE
TZID:America/Los_Angeles
BEGIN:STANDARD
DTSTART:20071104T020000
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
TZOFFSETFROM:-0700
TZOFFSETTO:-0800
TZNAME:PST
END:STANDARD
BEGIN:DAYLIGHT
DTSTART:20070311T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU
TZOFFSETFROM:-0800
TZOFFSETTO:-0700
TZNAME:PDT
END:DAYLIGHT
END:VTIMEZONE
BEGIN:VEVENT
UID:one
DTSTART;TZID=America/Los_Angeles:20261201T173000
DTEND;TZID=America/Los_Angeles:20261201T190000
SUMMARY:Hockey practice
LOCATION:Sharks Ice\\nSan Jose
END:VEVENT
BEGIN:VEVENT
UID:weekly
DTSTART;TZID=America/Los_Angeles:20261102T080000
DTEND;TZID=America/Los_Angeles:20261102T083000
RRULE:FREQ=WEEKLY;BYDAY=MO
EXDATE;TZID=America/Los_Angeles:20261207T080000
SUMMARY:School drop-off
END:VEVENT
BEGIN:VEVENT
UID:allday
DTSTART;VALUE=DATE:20261203
DTEND;VALUE=DATE:20261205
SUMMARY:Cabin trip
END:VEVENT
BEGIN:VEVENT
UID:gone
DTSTART;TZID=America/Los_Angeles:20261202T100000
DTEND;TZID=America/Los_Angeles:20261202T110000
STATUS:CANCELLED
SUMMARY:Cancelled thing
END:VEVENT
END:VCALENDAR`;

const from = new Date('2026-11-30T08:00:00Z');
const to = new Date('2026-12-14T08:00:00Z');
const events = sortEvents(expandFeed(ICS, from, to));
const titled = (t) => events.filter((e) => e.title === t);

test('timed events convert to the right instant', () => {
  const [e] = titled('Hockey practice');
  assert.equal(e.start, '2026-12-02T01:30:00.000Z');
  assert.equal(e.location, 'Sharks Ice');
  assert.equal(e.calendar, 'Family');
});

test('weekly events repeat and honor skipped dates', () => {
  const starts = titled('School drop-off').map((e) => e.start);
  assert.deepEqual(starts, ['2026-11-30T16:00:00.000Z']);
});

test('all-day events keep plain dates', () => {
  const [e] = titled('Cabin trip');
  assert.deepEqual([e.allDay, e.start, e.end], [true, '2026-12-03', '2026-12-05']);
});

test('cancelled events are dropped', () => {
  assert.equal(titled('Cancelled thing').length, 0);
});
