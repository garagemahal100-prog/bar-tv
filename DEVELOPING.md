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

The ticker mixes up to 30 league headlines with up to 48 extra items from `tickerExtra()` in `extras.js`: today's live and final scores, headlines for the teams we follow, headlines from the more-leagues list, and next games within two days. The extra items are shuffled each time the rotation rebuilds, so a different slice leads each cycle and the same stories do not keep opening the ticker.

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

**Color rules (house rule):** never pair orange with blue, and never pair orange with green; those are the Florida and Miami color schemes and the bar avoids them. Orange is fine on brown, garnet, black or white. Current themes: NFL red and navy, NBA orange on brown, NHL ice blue and red, MLB green with cream and red, college football garnet and orange, college basketball and the March Madness bracket purple and silver, events neon pink and cyan, news amber on black, welcome screen the four team colors (Hurricanes, Buccaneers, Rays, Seminoles). Check any new league or screen against this before shipping.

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

## Extra screens (extras.js, extras.css, trivia.js)

All the newer screens live in `extras.js` so `app.js` stays small. `app.js` shares its helpers through `window.BAR_CORE` and asks `window.BAR_EXTRA` to build any screen name it does not know. A failed feed just hides that one screen.

| Screen name | What it shows | Data |
| --- | --- | --- |
| `ourteams` | Headlines and next game for the Canes, Lightning, Bucs, Rays, then FSU football, basketball and baseball | ESPN `news?team=ID` and `teams/ID/schedule` |
| `ontv` | Today's games with channel, start time and spread/over-under | ESPN scoreboards, day set with `dates=YYYYMMDD` in the bar's time zone |
| `odds` | Betting odds page: today's upcoming games with the favorite, the opening line, how the line and the total have moved since it opened (up or down arrow with the size of the move), and the over/under, 8 per page | Same ESPN scoreboards as `ontv` (DraftKings lines). Hidden by `showOdds: false` or by deleting `"odds"` from `order` |
| `poll` | "Who wins tonight?": the day's best game (our teams first, then ranked, then national), live vote bars, a QR code to vote from a phone, and Bar's Record (how often the crowd's pick won, all time and this week) | Cloudflare Worker `worker/worker.js` with a `VOTES` KV binding. Hidden until `pollUrl` is set in `settings.js` |
| `scoreboard` | Live and final scores, our teams first | same scoreboard data (refreshed right before each screen is shown) |
| `playoffs` | NFL, NBA and NHL seeds (in-season only) plus College Football Playoff rankings (Nov to Jan) | standings `playoffSeed`, ESPN rankings |
| `more` | Headlines from soccer, WNBA, UFC, F1, NASCAR, PGA and tennis | ESPN `news` per league |
| `countdowns` | Next game for each team, plus holidays and big sports dates | team schedules, rules in `bigDates()` |
| `trivia` | A new question every 30 minutes (on the hour and half hour), answer revealed after about 60 percent of the screen time | `trivia.js` |
| `forecast` | 5 days for Cary, NC 27513 | Open-Meteo (no key needed) |

Team ids: Hurricanes 7, Lightning 20, Bucs 27, Rays 30, FSU 52 (football, basketball and baseball each use their own ESPN league path). Edit the `TEAMS` list in `extras.js` to change them.

**Odds:** the On TV screen shows ESPN's DraftKings spread and over/under, for information only. Set `showOdds: false` in `settings.js` to hide it. The responsible-gambling line stays on the screen whenever odds are shown. No betting links are used.

**Countdowns:** holidays are rule-based and roll forward by themselves. Sports dates in the `FIXED` list (Super Bowl, Daytona 500, Selection Sunday, Opening Day, Final Four, Masters, NFL Draft, Kentucky Derby, Indy 500, All-Star Game) are 2027 dates; past ones drop off automatically, so add next year's when they are announced. Your own dates go in `countdowns` in `settings.js`.

**Trivia:** add questions at the end of the list in `trivia.js` as `["Question?", "Right answer", "Wrong 1", "Wrong 2", "Wrong 3"]`. The questions go in order, one per half hour, and the list starts over after the last one (64 questions is about 32 hours, so add more to avoid repeats). The right answer moves between A to D by itself.

**Forecast:** change `WX` in `extras.js` (latitude, longitude, label) to move it. Icons are plain white line drawings so no orange shows up next to the blue.

**Screens that refresh themselves:** a screen object may have a `fresh()` function. `app.js` calls it just before showing the screen, so scores and TV listings are current even late in a long rotation.

## Security notes

- The repo is public by design and holds no secrets: only layouts, the beer list and public sports feeds.
- Keep API keys in Cloudflare secrets. Restrict the Google key to the Calendar API.
- Turn on two-step login for the GitHub, Cloudflare and Google accounts; they are what controls the site.
- Do not add other collaborators to the repo unless needed.
