(() => {
  'use strict';

  const CFG = window.DASHBOARD_CONFIG;
  const $ = (id) => document.getElementById(id);
  const MIN = 60 * 1000;

  function h(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  // A key in the page address (?key=...) is remembered and sent with calendar requests.
  let KEY = new URLSearchParams(location.search).get('key');
  try {
    if (KEY) localStorage.setItem('dashboard-key', KEY);
    else KEY = localStorage.getItem('dashboard-key');
  } catch (e) { /* storage unavailable: the key in the address still works */ }

  // ---------------------------------------------------------------- panels

  const stage = $('stage');
  const tabs = $('tabs');
  const panels = CFG.panels.map((p, i) => {
    const el = h('section', 'panel' + (p.type === 'frame' ? '' : ' native'));
    el.id = 'panel-' + p.id;
    const state = { ...p, el, loadedAt: 0 };
    if (p.type === 'frame') {
      const frame = h('iframe');
      frame.title = p.title;
      frame.setAttribute('allow', 'fullscreen');
      frame.src = p.url;
      state.frame = frame;
      state.loadedAt = Date.now();
      el.appendChild(frame);
    }
    stage.appendChild(el);

    const tab = h('button', 'tab', p.title);
    tab.setAttribute('role', 'tab');
    tab.addEventListener('click', () => show(i));
    tabs.appendChild(tab);
    state.tab = tab;
    return state;
  });

  // -------------------------------------------------------------- rotation

  let current = -1;
  let shownAt = 0;
  let paused = false;
  let pausedAt = 0;
  const bar = $('progress').firstElementChild;

  function show(i) {
    const n = panels.length;
    const next = ((i % n) + n) % n;
    const prev = panels[current];
    if (prev && next !== current) {
      prev.el.classList.remove('on');
      prev.tab.setAttribute('aria-selected', 'false');
      // Refresh a stale embedded dashboard once it has faded out of view.
      if (prev.frame && Date.now() - prev.loadedAt > CFG.frameRefreshMinutes * MIN) {
        setTimeout(() => {
          if (panels[current] !== prev) { prev.frame.src = prev.url; prev.loadedAt = Date.now(); }
        }, 900);
      }
    }
    current = next;
    panels[current].el.classList.add('on');
    panels[current].tab.setAttribute('aria-selected', 'true');
    shownAt = Date.now();
    if (paused) pausedAt = shownAt;
  }

  function setPaused(v) {
    if (v === paused) return;
    paused = v;
    if (paused) pausedAt = Date.now();
    else shownAt += Date.now() - pausedAt;
    $('pause').setAttribute('aria-pressed', String(paused));
    $('pause').setAttribute('aria-label', paused ? 'Resume rotation' : 'Pause rotation');
  }

  $('prev').addEventListener('click', () => show(current - 1));
  $('next').addEventListener('click', () => show(current + 1));
  $('pause').addEventListener('click', () => setPaused(!paused));

  // ----------------------------------------------------------------- clock

  const fmtTime = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
  const fmtDay = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const fmtLong = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  const minutesOf = (hhmm) => { const [a, b] = hhmm.split(':').map(Number); return a * 60 + b; };

  function isNight(now) {
    if (!CFG.night) return false;
    const m = now.getHours() * 60 + now.getMinutes();
    const s = minutesOf(CFG.night.start);
    const e = minutesOf(CFG.night.end);
    return s > e ? (m >= s || m < e) : (m >= s && m < e);
  }

  let awakeUntil = 0;
  let lastMinute = -1;
  let reloadArmed = false;
  const night = $('night');

  night.addEventListener('click', () => {
    awakeUntil = Date.now() + CFG.night.wakeSeconds * 1000;
    tick();
  });

  function tick() {
    const now = new Date();
    const sleeping = isNight(now) && Date.now() > awakeUntil;
    if (sleeping !== !night.hidden) {
      night.hidden = !sleeping;
      if (!sleeping) shownAt = Date.now();
    }

    if (now.getMinutes() !== lastMinute) {
      lastMinute = now.getMinutes();
      $('clock').replaceChildren(h('span', '', fmtDay.format(now)), fmtTime.format(now));
      $('night-time').textContent = fmtTime.format(now).replace(/\s?[AP]M/, '');
      $('night-date').textContent = fmtLong.format(now);
      // Nudge the night clock around so it never sits on the same pixels.
      const dx = ((now.getMinutes() * 7) % 21) - 10;
      const dy = ((now.getMinutes() * 5) % 17) - 8;
      $('night-inner').style.transform = `translate(${dx}vw, ${dy}vh)`;
      if (panels.some((p) => p.type === 'calendar')) renderCalendar();

      // Daily reload keeps a page that runs for weeks from going stale.
      const m = now.getHours() * 60 + now.getMinutes();
      if (m === minutesOf(CFG.reloadAt)) {
        if (reloadArmed && navigator.onLine) location.reload();
      } else reloadArmed = true;
    }

    if (sleeping || paused) return;
    const total = (panels[current].seconds || CFG.defaultSeconds) * 1000;
    const done = (Date.now() - shownAt) / total;
    bar.style.width = Math.min(100, done * 100) + '%';
    if (done >= 1) show(current + 1);
  }

  // --------------------------------------------------------------- weather

  const WX = [
    [[0, 1], 'Clear', 'clear'], [[2], 'Partly cloudy', 'partly'], [[3], 'Overcast', 'cloud'],
    [[45, 48], 'Fog', 'fog'], [[51, 53, 55, 56, 57], 'Drizzle', 'rain'],
    [[61, 63, 65, 66, 67], 'Rain', 'rain'], [[80, 81, 82], 'Showers', 'rain'],
    [[71, 73, 75, 77, 85, 86], 'Snow', 'snow'], [[95, 96, 99], 'Thunderstorm', 'storm'],
  ];
  const wxInfo = (code) => {
    const hit = WX.find((w) => w[0].includes(code));
    return hit ? { label: hit[1], kind: hit[2] } : { label: '', kind: 'cloud' };
  };

  const CLOUD = '<path d="M7 18h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 9.2 4.4 4.4 0 0 0 7 18z"/>';
  const ICONS = {
    clear: '<g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></g>',
    night: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
    partly: '<g class="sun"><circle cx="8" cy="8" r="3"/><path d="M8 2v1.5M2 8h1.5M3.8 3.8l1 1M12.2 3.8l-1 1"/></g><path d="M9 19h8.5a3.5 3.5 0 0 0 .5-6.96A4.8 4.8 0 0 0 9 11.4 3.9 3.9 0 0 0 9 19z"/>',
    cloud: CLOUD,
    fog: '<path d="M7 13h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 4.2 4.4 4.4 0 0 0 7 13z"/><path d="M5 17h14M7 20.5h10"/>',
    rain: '<path d="M7 15h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 6.2 4.4 4.4 0 0 0 7 15z"/><path class="wet" d="M9 18l-1 3M13 18l-1 3M17 18l-1 3"/>',
    snow: '<path d="M7 15h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 6.2 4.4 4.4 0 0 0 7 15z"/><path class="wet" d="M8.5 18.5v.01M12 20.5v.01M15.5 18.5v.01M10.2 21.5v.01M13.8 17.8v.01" stroke-width="2.4"/>',
    storm: '<path d="M7 15h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 6.2 4.4 4.4 0 0 0 7 15z"/><path class="sun" d="M12.5 15.5l-2 3.2h3l-2 3.3"/>',
  };
  function icon(kind) {
    const span = h('span');
    span.innerHTML = `<svg class="wi" viewBox="0 0 24 24" aria-hidden="true">${ICONS[kind] || CLOUD}</svg>`;
    return span.firstChild;
  }

  const weatherPanel = panels.find((p) => p.type === 'weather');
  let weatherData = null;

  async function loadWeather() {
    if (!weatherPanel) return;
    const locs = CFG.weather.locations;
    const q = new URLSearchParams({
      latitude: locs.map((l) => l.lat).join(','),
      longitude: locs.map((l) => l.lon).join(','),
      current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      temperature_unit: 'fahrenheit',
      wind_speed_unit: 'mph',
      timezone: 'auto',
      forecast_days: '5',
    });
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?' + q);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json();
      weatherData = Array.isArray(data) ? data : [data];
    } catch (e) {
      if (!weatherData) return renderNotice(weatherPanel.el, 'Weather is unavailable', 'It will try again in a few minutes.');
    }
    renderWeather();
  }

  function renderWeather() {
    const grid = h('div', 'wx');
    CFG.weather.locations.forEach((loc, i) => {
      const d = weatherData[i];
      if (!d || !d.current) return;
      const cur = d.current;
      const info = wxInfo(cur.weather_code);
      const card = h('article', 'city');
      const local = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: d.timezone }).format(new Date());
      card.append(h('div', 'city-name', loc.name), h('div', 'city-sub', `${loc.region} · ${local}`));

      const now = h('div', 'city-now');
      now.append(icon(info.kind === 'clear' && !cur.is_day ? 'night' : info.kind), h('div', 'temp', Math.round(cur.temperature_2m) + '°'));
      card.append(now, h('div', 'cond', info.label),
        h('div', 'detail', `Feels ${Math.round(cur.apparent_temperature)}° · Wind ${Math.round(cur.wind_speed_10m)} mph`));

      const list = h('ul', 'days');
      d.daily.time.forEach((day, k) => {
        const li = h('li');
        const name = k === 0 ? 'Today' : new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(new Date(day + 'T12:00:00Z'));
        const pop = d.daily.precipitation_probability_max[k];
        const hl = h('span', 'hl');
        hl.append(h('b', '', Math.round(d.daily.temperature_2m_max[k]) + '°'), h('span', '', Math.round(d.daily.temperature_2m_min[k]) + '°'));
        li.append(h('span', '', name), icon(wxInfo(d.daily.weather_code[k]).kind), h('span', 'pop', pop >= 20 ? pop + '%' : ''), hl);
        list.appendChild(li);
      });
      card.appendChild(list);
      grid.appendChild(card);
    });
    weatherPanel.el.replaceChildren(h('div', 'eyebrow', 'Weather'), grid);
  }

  // -------------------------------------------------------------- calendar

  const calPanel = panels.find((p) => p.type === 'calendar');
  let calEvents = null;
  let calNotice = ['Loading calendar', ''];
  let calTouchedAt = 0; // last time someone scrolled today's list by hand
  const CAL_IDLE = 2 * MIN; // after this long untouched, the list goes back to following the day

  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const shortTime = (d) => fmtTime.format(d).replace(':00', '').replace(' ', '').toLowerCase();

  async function loadCalendar() {
    if (!calPanel) return;
    try {
      const r = await fetch('api/calendar' + (KEY ? '?key=' + encodeURIComponent(KEY) : ''));
      if (r.status === 501 || r.status === 404) {
        calEvents = null;
        calNotice = ['Calendar is not connected yet', 'Add the calendar feed address in the Vercel project settings, as described in the README.'];
      } else if (r.status === 401) {
        calEvents = null;
        calNotice = ['Calendar needs the dashboard key', 'Open this page once with ?key= and your key at the end of the address.'];
      } else if (!r.ok) {
        throw new Error('HTTP ' + r.status);
      } else {
        calEvents = (await r.json()).events;
      }
    } catch (e) {
      if (!calEvents) calNotice = ['Calendar is unavailable', 'It will try again in a few minutes.'];
    }
    renderCalendar();
  }

  /** Events that touch a given local day, already in display order. */
  function eventsOn(day) {
    const key = dayKey(day);
    const start = day.getTime();
    const end = addDays(day, 1).getTime();
    return calEvents.filter((e) => {
      if (e.allDay) return e.start <= key && key < (e.end > e.start ? e.end : dayKey(addDays(day, 1)));
      const s = new Date(e.start).getTime();
      const f = new Date(e.end).getTime();
      return (s >= start && s < end) || (s < start && f > start);
    }).sort((a, b) => (b.allDay - a.allDay) || (new Date(a.start) - new Date(b.start)));
  }

  function renderNotice(el, title, body) {
    const n = h('div', 'notice');
    n.append(h('b', '', title), body);
    el.replaceChildren(n);
  }

  function renderCalendar() {
    if (!calPanel) return;
    if (!calEvents) return renderNotice(calPanel.el, calNotice[0], calNotice[1]);

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const oldList = calPanel.el.querySelector('.events');
    const keptScroll = oldList ? oldList.scrollTop : 0;
    let ul = null;

    const left = h('div', 'today');
    const date = h('div', 'today-date');
    date.append(new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(now), h('br'),
      h('span', '', new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }).format(now)));
    left.append(h('div', 'eyebrow', 'Today'), date);

    const todays = eventsOn(today);
    if (!todays.length) left.appendChild(h('div', 'empty', 'Nothing on the calendar today.'));
    else {
      ul = h('ul', 'events');
      todays.forEach((e) => {
        const s = new Date(e.start);
        const f = new Date(e.end);
        const carried = !e.allDay && s < today;
        const li = h('li', 'ev' + (e.allDay ? ' allday' : f <= now ? ' past' : s <= now ? ' now' : ''));
        const body = h('div');
        body.appendChild(h('div', 'ev-title', e.title));
        if (e.location) body.appendChild(h('div', 'ev-where', e.location));
        li.append(h('div', 'ev-time', e.allDay ? 'All day' : carried ? 'Until ' + shortTime(f) : fmtTime.format(s)), body);
        ul.appendChild(li);
      });
      // A touch or a wheel means a person is reading: hold this panel and leave the list where they put it.
      const touched = () => { calTouchedAt = shownAt = Date.now(); if (paused) pausedAt = shownAt; };
      ul.addEventListener('touchstart', touched, { passive: true });
      ul.addEventListener('touchmove', touched, { passive: true });
      ul.addEventListener('wheel', touched, { passive: true });
      ul.addEventListener('scroll', () => fadeEdges(ul), { passive: true });
      left.appendChild(ul);
    }

    const week = h('div', 'week');
    for (let i = 1; i <= CFG.calendar.daysAhead; i++) {
      const d = addDays(today, i);
      const list = eventsOn(d);
      const card = h('article', 'day');
      const head = h('div', 'day-head');
      head.append(h('span', 'day-name', i === 1 ? 'Tomorrow' : new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(d)),
        h('span', 'day-num', new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d)));
      const ul = h('ul', 'mini');
      const room = 5;
      list.slice(0, list.length > room ? room - 1 : room).forEach((e) => {
        const li = h('li');
        if (!e.allDay && new Date(e.start) >= d) li.appendChild(h('time', '', shortTime(new Date(e.start))));
        li.append(e.title);
        ul.appendChild(li);
      });
      if (list.length > room) ul.appendChild(h('li', 'more', `+${list.length - room + 1} more`));
      if (!list.length) ul.appendChild(h('li', 'none', 'Nothing scheduled'));
      card.append(head, ul);
      week.appendChild(card);
    }

    const grid = h('div', 'cal');
    grid.append(left, week);
    calPanel.el.replaceChildren(grid);

    if (ul) {
      if (Date.now() - calTouchedAt < CAL_IDLE) ul.scrollTop = keptScroll;
      else {
        // Left alone, a long day keeps what is happening now or next in view.
        const next = ul.querySelector('.ev:not(.past):not(.allday)');
        const below = next && next.offsetTop + next.offsetHeight > ul.clientHeight;
        ul.scrollTop = below ? next.offsetTop : 0;
      }
      fadeEdges(ul);
    }
  }

  /** Soften whichever edge of today's list has more events beyond it. */
  function fadeEdges(ul) {
    const more = ul.scrollHeight - ul.clientHeight - ul.scrollTop;
    ul.style.setProperty('--fade-top', ul.scrollTop > 1 ? '28px' : '0px');
    ul.style.setProperty('--fade-bottom', more > 1 ? '28px' : '0px');
  }

  // ------------------------------------------------------------------ boot

  // Keep the screen awake where the browser allows it (Auto-Lock: Never covers the rest).
  async function stayAwake() {
    try { if ('wakeLock' in navigator) await navigator.wakeLock.request('screen'); } catch (e) { /* not granted */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) stayAwake(); });
  stayAwake();

  if (weatherPanel) renderNotice(weatherPanel.el, 'Loading weather', '');
  renderCalendar();
  loadWeather();
  loadCalendar();
  setInterval(loadWeather, CFG.weather.refreshMinutes * MIN);
  setInterval(loadCalendar, CFG.calendar.refreshMinutes * MIN);

  show(0);
  tick();
  setInterval(tick, 250);
})();
