# Garage Mahal TV: developer notes

For future-you (or a developer you hire). Everyday changes (beers, order, timing) only need `settings.js`; see the README. This file explains how everything works underneath.

## What this is

A static website: plain HTML, CSS and JavaScript, no build step, no framework, no server of our own. It is hosted free on GitHub Pages at **https://garagemahalbeers.com** and rotates through full-screen displays on the bar TV (Fire TV Stick, Silk browser). Code is deliberately old-style JavaScript (`var`, no arrow functions) so older TV browsers cope.

| File | What it does |
|---|---|
| `index.html` | Loads the fonts, `styles.css`, `settings.js`, `app.js` and an empty `<div id="stage">` |
| `settings.js` | The only file normal edits touch: bar name, beers, screen order, timings, season months |
| `app.js` | All logic: fetch data, build each screen's HTML, rotate, ticker, nightly reload |
| `styles.css` | All visuals, one section per screen/theme |
| `README.md` | Plain-language steps for the owner |
| `DEVELOPING.md` | This file |

## How it runs

1. The page is laid out as a fixed 1920x1080 "stage" and scaled with a CSS transform to fit any screen (`fit()` in `app.js`).
2. `buildScreens()` loads sports news first (the headlines feed the scrolling ticker), then walks the `order` list in `settings.js`. Each id (`welcome`, `taps`, `nfl`, ... `bracket`, `events`, `news`) produces zero or more screens as `{ html, seconds, section }`.
3. `loop()` shows each screen for its `seconds`, crossfading layers. After the last one it rebuilds everything, so data refreshes every cycle.
4. If one id fails (network error, changed data), that id is skipped and the rest still run. If everything fails, the tap list shows.
5. At `reloadHour` (default 4 a.m.) the page reloads itself so the TV picks up new code.

### Caching

`cached(key, ttlMinutes, loader)` stores small, already-trimmed data in `localStorage` under `bartv:<key>`. If the network fails it falls back to the last good copy. TTLs: standings 15 min, rankings 30, news 10, events 5, bracket 3.

### The scrolling ticker

One headline string is used on every screen. Each screen's ticker starts at the scroll position the previous one reached (`TICK_T0`, `animation-delay` set in `show()`), so it never restarts when screens change. A full pass takes roughly `length x 0.2` seconds.

### Season filtering

`seasons` in `settings.js` lists the months (1-12) each league shows. Outside those months the league's screens are skipped. `showAlways: true` overrides this for testing. `bracket` is also limited in code to March 15 to April 10.

## Settings reference (`settings.js`)

| Key | Meaning |
|---|---|
| `barName` | Shown on the welcome and tap screens |
| `taps` | The beers: `{ name, style }`. Up to 4 fit |
| `welcomeTagline` | Fixed welcome line. Leave `""` for a different line each weekday |
| `workerUrl` | Address of the Cloudflare events helper (empty until set up) |
| `order` | Screen order. Choices: `welcome, taps, nfl, nba, nhl, mlb, cfb, cbb, bracket, events, news` |
| `seconds` | Time per screen type: `welcome, taps, standings, events, news` (optional `bracket`) |
| `seasons` | Months each league is shown |
| `showAlways` | `true` ignores seasons |
| `eventScreens` | Event pages to show (4 events each) |
| `timezone` | e.g. `America/New_York` |
| `reloadHour` | Hour (0-23) for the nightly self-reload |

## Screens and where the data comes from

Sports data comes from ESPN's **unofficial** public JSON (no key). It can change without notice; if a screen goes blank, this is the first suspect.

| Screen | Endpoint (base `https://site.api.espn.com`) |
|---|---|
| NFL / NBA / NHL / MLB standings | `/apis/v2/sports/{sport}/{league}/standings?level=3` |
| College football and basketball standings | same, with `football/college-football` and `basketball/mens-college-basketball` |
| AP Top 25 (both) | `/apis/site/v2/sports/{sport}/{league}/rankings` (the "AP Top 25" poll) |
| News and ticker | `/apis/site/v2/sports/{sport}/{league}/news?limit=6` |
| March Madness bracket | `/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=YYYYMMDD&groups=100&limit=100`, one request per day |

### ESPN quirks we handle (`normalizeStandings` and helpers)

- Stats are looked up **by name** (`wins`, `losses`, `ties`, `winPercent`, `points`, `overall`, `vs. Conf.`); each stat appears several times (overall, home, road, ...) and the first match is the overall one.
- NBA teams arrive unsorted, so we sort ourselves (win % for most leagues, points for NHL, conference record then wins for college).
- NHL shows `W-L-OT` plus points; NFL shows ties only when a team has one.
- College conferences have no divisions; Sun Belt style sub-groups are flattened.
- Early in a college season every conference record is 0-0, so ordering falls back to wins.

### March Madness bracket

- Active only March 15 to April 10 (`bracketDays()`); otherwise it returns nothing and the screen is skipped.
- Each game's headline ("... East Region - 1st Round") gives region and round; `curatedRank.current` is the seed. First Four games are ignored.
- Per region: round-of-64 games are ordered by the standard seed order (1,8,5,4,6,3,7,2). Later rounds are placed by finding which round-of-64 slot the teams came from. Games not yet played show the known winners and "TBD".
- Output is one page per region plus a Final Four and championship page. Live games get an orange outline.
- Tested against the real 2026 tournament (63 games). To retest: in the browser console run `BAR_TV.bracketScreens(await BAR_TV.loadBracket(['20260319', ...]))` with a list of dates.

### Events (Ticketmaster plus Google Calendar): helper not live yet

- The events screen only appears when `workerUrl` is set. A small **Cloudflare Worker** (free) is planned to merge the bar's public Google Calendar with Ticketmaster events around Raleigh-Durham and return JSON.
- The app expects `GET {workerUrl}/events` to return `{ "events": [ { "date": "YYYY-MM-DD", "time": "HH:MM" or "", "title": "...", "place": "...", "source": "bar" or "local" } ] }`. Events with source `bar` get an "AT THE BAR" tag.
- API keys (Ticketmaster, Google) must live **only** in Cloudflare secrets, never in this repository.

## Common changes

**Change a color or look:** each screen has its own block in `styles.css`. Standings themes are CSS variables on `.st[data-theme=...]` (`--bg`, `--fill`, `--text`, ...). Fonts load in `index.html`.

**Add a league:**
1. Add it to `LEAGUES` in `app.js` (label and ESPN path) and its months to `seasons` in `settings.js`.
2. Add its id to `order`.
3. If its standings have divisions, add a layout row in `LAYOUT`; if it behaves like college (conferences only) reuse the `cfb`/`cbb` code paths.
4. Add a `.st[data-theme=yourid]` block in `styles.css`.

**Change what a screen shows:** the screen builders are `tapScreen`, `welcomeScreen`, `standingsScreens`, `top25Screen`, `cfbConfScreens`, `eventScreens`, `newsScreens` and `regionScreen` / `finalFourScreen` in `app.js`.

## Deploying changes

- The site republishes automatically about a minute after any commit to `main`.
- Edit on GitHub: open the file, click the pencil, change it, "Commit changes". Undo from the file's **History**.
- Or clone the repo, edit locally, `git push`.
- Browsers keep a saved copy for up to about 10 minutes, so a TV may show old settings briefly (the nightly reload picks everything up).
- After any code edit, load the site once and open the browser console to check for red errors. `window.BAR_TV.buildScreens()` should resolve to a list of screens.

## Domain and hosting

- Hosting: GitHub Pages, branch `main`, folder `/ (root)`. Keep the `CNAME` file GitHub maintains.
- Domain: `garagemahalbeers.com`, registered at Cloudflare. DNS records, all **DNS only (grey cloud)**:
  - `A @` to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
  - `CNAME www` to `garagemahal100-prog.github.io`
- Keep records on DNS only so GitHub can issue the HTTPS certificate. Turn on **Enforce HTTPS** in repo Settings, Pages, once available.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Screen missing | League out of season, or ESPN data changed; check the console |
| Only the tap list shows | Every data source failed; check internet, then the console |
| A league never appears | Its id is not in `order`, or its month is not in `seasons` |
| Old text on the TV | Wait about 10 minutes, or reload the page |
| Page blank after an edit | A typo in `settings.js` (missing comma or quote); use **History** to undo |
| Events screen missing | `workerUrl` is empty or the helper is down (expected until set up) |

## Security notes

- The repo is public by design and holds no secrets: only layouts, the beer list and public sports feeds.
- Keep API keys in Cloudflare secrets. Restrict the Google key to the Calendar API.
- Turn on two-step login for the GitHub, Cloudflare and Google accounts; they are what controls the site.
- Do not add other collaborators to the repo unless needed.
- Commits are public. GitHub's "Keep my email addresses private" setting is on, so new commits use a GitHub no-reply address. Commits made before it was switched on (December 6, 2026) still show the account email. Keep the setting on, and if you ever commit from the command line, set your git email to the no-reply address shown in GitHub Settings, Emails.
- When the events helper (Cloudflare Worker) is built: allow `GET` only, return just the event fields listed above, never echo keys or raw upstream responses, and cache results so the public address cannot be used to burn through API quotas.
- Never paste keys, passwords or one-time codes into the repo, issues, commit messages or chat tools.
