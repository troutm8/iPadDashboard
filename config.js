// Everything you are likely to change lives in this file.
window.DASHBOARD_CONFIG = {
  // How long a panel stays up when it has no "seconds" of its own.
  defaultSeconds: 45,

  // Panels rotate in this order. Remove a line to drop a panel.
  panels: [
    { id: 'calendar', type: 'calendar', title: 'Calendar', seconds: 40 },
    { id: 'weather', type: 'weather', title: 'Weather', seconds: 30 },
    { id: 'barracuda', type: 'frame', title: 'Barracuda', url: 'https://barracuda-dashboard.vercel.app/' },
    { id: 'sharks', type: 'frame', title: 'Sharks', url: 'https://sharks-dashboard-tawny.vercel.app/' },
    { id: 'sealions', type: 'frame', title: 'Sea Lions', url: 'https://sealions-dashboard.vercel.app/' },
    { id: 'cabin', type: 'frame', title: 'Cabin', url: 'https://cabin-conditions.vercel.app/' },
    { id: 'volleyball', type: 'frame', title: 'Volleyball', url: 'https://ncaa-womens-volleyball.vercel.app/' },
  ],

  // An embedded dashboard is reloaded while it is off screen once it is this old.
  frameRefreshMinutes: 15,

  weather: {
    refreshMinutes: 15,
    locations: [
      { name: 'San Jose', region: 'California', lat: 37.3382, lon: -121.8863 },
      { name: 'Twain Harte', region: 'California', lat: 38.0397, lon: -120.2327 },
      { name: 'Anchorage', region: 'Alaska', lat: 61.2181, lon: -149.9003 },
      { name: 'Henderson', region: 'Nevada', lat: 36.0395, lon: -114.9817 },
    ],
  },

  calendar: {
    refreshMinutes: 10,
    daysAhead: 6, // days shown after today
  },

  // Dim clock overnight. Tap the screen to wake it for a while.
  night: { start: '22:00', end: '06:00', wakeSeconds: 120 },

  // The whole page reloads itself once a day at this time.
  reloadAt: '04:00',
};
