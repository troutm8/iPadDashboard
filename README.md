# iPad Dashboard

A single page that turns an old iPad into an always-on home dashboard. It rotates between a family calendar, weather for four places, and four existing dashboards, and dims to a clock overnight.

## Panels

| Panel | Source |
| --- | --- |
| Calendar | iCloud calendar feed, read by `api/calendar.js` |
| Weather | Open-Meteo (free, no account): San Jose, Twain Harte, Anchorage, Henderson |
| Barracuda | https://barracuda-dashboard.vercel.app/ |
| Sharks | https://sharks-dashboard-tawny.vercel.app/ |
| Cabin | https://cabin-conditions.vercel.app/ |
| Volleyball | https://ncaa-womens-volleyball.vercel.app/ |

Panel order, timing, weather locations, and night hours are all in `config.js`.

## Deploy on Vercel

1. In Vercel, choose **Add New > Project** and import this repo. No build settings are needed.
2. Add the environment variables below under **Settings > Environment Variables**, then redeploy.

| Variable | Required | Purpose |
| --- | --- | --- |
| `CALENDAR_ICS_URLS` | For the calendar | One or more calendar feed addresses, separated by commas. `webcal://` addresses are fine. |
| `DASHBOARD_KEY` | Recommended | Any long random string. When set, calendar data is only returned to a page opened with `?key=<that string>`. |
| `DASHBOARD_TZ` | No | Time zone for events that carry none. Defaults to `America/Los_Angeles`. |

### Getting the iCloud calendar address

1. Open Calendar on a Mac or iPhone, or icloud.com/calendar.
2. Open the sharing settings for the calendar you want on the wall.
3. Turn on **Public Calendar** and copy the link it shows. It starts with `webcal://`.
4. Paste it into `CALENDAR_ICS_URLS`. Repeat for more calendars and separate them with commas.

A public calendar link is read-only, but anyone who has the link can read that calendar. This project keeps the link on the server and never sends it to the iPad. Set `DASHBOARD_KEY` as well so the events themselves are not readable by anyone who finds the dashboard address.

## Set up the iPad

1. Open the dashboard address in Safari. If you set a key, add `?key=<your key>` to the end.
2. Tap **Share > Add to Home Screen**, then open it from the Home Screen so it runs full screen.
3. **Settings > Display & Brightness > Auto-Lock > Never.**
4. **Settings > Accessibility > Guided Access**: turn it on, then triple-click the top button while the dashboard is open to lock the iPad to it.

## Using it

- The bar at the bottom has previous, pause, and next buttons, and a tab for each panel.
- Embedded dashboards stay fully interactive. Pause the rotation first if you want to explore one.
- Between 10 PM and 6 AM the screen shows a dim clock. Tap it to wake the dashboard for two minutes.
- Embedded dashboards reload off screen every 15 minutes, and the whole page reloads at 4 AM.

## Run it locally

```
npm install
CALENDAR_ICS_URLS="webcal://..." npm run dev
npm test
```
