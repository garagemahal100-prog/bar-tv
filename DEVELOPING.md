# Garage Mahal TV: developer notes

For future-you (or a developer you hire). Everyday changes (beers, order, timing) only need `settings.js`; see the README. This file explains how everything works underneath.

## Keep these docs current (rule for every change)

Every change to the site, the Worker or the household portal must update the docs **in the same push**:

- `DEVELOPING.md` (this file): how it works, files, routes, stored data, how to deploy.
- `DESIGN.md`: how it looks, why it looks that way, and the UI mockups.
- `README.md`: only if the owner's own steps change.

Checklist: new file goes in the Site map; new Worker route or stored key goes in the Worker section; new or changed screen gets a wireframe (and a reason) in `DESIGN.md`; bump the "Last updated" line below.

**Never write the household PIN, a password, an API key or a token into any file in this repo.** Docs may name a Cloudflare secret (for example `HOME_PIN`) but never its value.

Last updated: 2026-12-14.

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
| `DESIGN.md` | Look, layout reasons and UI mockups for every surface |

That table is the original TV site only. Every other page (mobile, desktop, household portal, school) is in **Site map** further down.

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
| `workerUrl` | Optional separate events/ESPN helper address. Leave empty: the one Worker below (`pollUrl`) does the job |
| `pollUrl` | Address of the Cloudflare Worker (events, voting, check-in, taps, household). Used by the TV, mobile, desktop, portal and school pages |
| `seatgeekId` | SeatGeek client ID for nearby events. A client ID is meant to be visible in a web page; it is not a password |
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

### Events (Worker `/events`, live)

- The events screen appears when `pollUrl` (or `workerUrl`) is set. The Worker merges the bar's own events (added in the portal, Bar tab), the bar Google Calendar, and Ticketmaster events near Raleigh-Durham. SeatGeek events are added in the browser.
- The bar's own events are guaranteed a slot: any of them in the next 45 days replaces the last "other" event if the page would otherwise be full, and the page stays in date order (`pickEvents` in `app.js` for the TV with 8 slots and `m.js` for the phone with 16).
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
| Events screen missing | Worker address not set, or the Worker is down; open the Worker address plus /events in a browser |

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

## Site map (every page)

| Page | Audience | What it is |
|---|---|---|
| `index.html`, `app.js`, `extras.js` | Bar TV (public) | The rotating TV display described above |
| `m.html`, `m.js`, `m.css` | Phones (public) | Mobile site: tabs Tonight, Events, Sports, Games; five team pennants |
| `m-team.html`, `m-team.js`, `m-roast.js` | Phones (public) | One page per team (Canes, Bolts, Bucs, Rays, Noles): news, schedule and the trash talk |
| `m-games.js`, `m-games.css` | Phones (public) | Eight quick games: Pennant Tap, Tap Pour, Trash Talk Roulette, Bar Bingo, Spear Toss, Booty Hunt, Sports Trivia, Storm Surge. Scores are saved on the phone only, except the Booty Hunt board |
| `desktop.html`, `desktop.js`, `desktop.css` | Computers (public) | Three-column dashboard: At the bar, Sports, Events. **No household content.** Linked from the mobile footer |
| `checkin.html`, `vote.html` | Guests (public) | Check-in with the rotating code and the "Who wins tonight?" vote |
| `openbadge.js` | TV and mobile | Shows the Open/Closed badge from the Worker `/open` |
| `home.html`, `home.js`, `home.css` | Household TV (private, paired) | 1920x1080 household display: month, week, school, agenda, to do, reminders |
| `manage.html` | Household phones (PIN) | The management portal. Tabs: To do, Reminders, TV, School, Birthdays, Bar |
| `school.html` | Household phones (PIN) | Read-only bookmarkable drop off and pickup page |
| `icon-portal.png`, `icon-bar.png`, `icon-school.png`, `icon-tv.png` | Browser tabs and iPhone home screens | 180x180 icons (corners filled with the border color so iOS shows no black corners). Portal icon: `manage.html` and `home.html`. Bar icon: `m.html`. School icon: `school.html`. Bar TV icon (wooden Garage Mahal sign logo): `index.html`. `desktop.html`, `checkin.html` and `vote.html` have no icon yet |

Shared: `settings.js` is loaded by every page. `m.css` is also used by the desktop page. Pages are plain HTML and JavaScript; no build step.

### Desktop page maintenance

`desktop.js` is a copy of `m.js` with the tab code at the end replaced, so every panel loads at once and refreshes every 3 minutes. If you change shared logic in `m.js` (data loading, cards, sports views), make the same change in `desktop.js`.

## Worker (Cloudflare, name `long-union-d53f`)

One Worker serves everything dynamic. Its source is **not stored in this repo**; the live copy is the code in the Cloudflare dashboard (Workers and Pages, then the Worker, then Edit code). Keep a backup copy somewhere private.

### Routes

| Route | Who | Purpose |
|---|---|---|
| `/espn/...` | public | Passes ESPN's public data through with the header browsers need |
| `/events` | public | Bar events plus Google Calendar plus Ticketmaster |
| `/poll`, `/vote` (POST) | public | "Who wins tonight?" votes and Bar's Record |
| `/checkin` (POST), `/checkin/code`, `/checkin/board` | public | Guest check-in, rotating code, leaderboard (one board per calendar year, resets Jan 1) |
| `/dig` (POST), `/dig/board` | public | Booty Hunt bar leaderboard |
| `/taps`, `/open` | public (read) | Live beer list and the Open/Closed badge |
| `/taps/edit`, `/open/edit`, `/events/edit` (POST) | PIN | Edited from the portal's Bar tab |
| `/home` | PIN or TV key | Household calendar, to do list and reminders |
| `/home/edit` (POST) | PIN; a TV key may only check off a to-do or mark a reminder done | Edit the to do list and reminders |
| `/home/pair` | TV | Pairs a household TV; the TV then holds a key in its browser |
| `/school` | PIN or TV key | Drop off and pickup for a week (`?week=YYYY-MM-DD`) |
| `/school/edit` (POST) | PIN | Save a week, or the usual week |

### Settings (names only; values live in Cloudflare, never here)

`TICKETMASTER_KEY`, `GOOGLE_API_KEY`, `GOOGLE_CALENDAR_ID`, `HOME_PIN`, `HOME_ICAL` (secrets or variables), `TIMEZONE`, `LAT`, `LON`, `RADIUS` (optional), and the KV binding `VOTES`.

### Stored data (KV namespace `VOTES`)

| Key | Holds |
|---|---|
| votes and `m:` keys | Vote tallies and the Bar's Record |
| `ci:*` | Check-in secret, rotating code and yearly boards |
| `dig:board` | Booty Hunt board |
| `o:cfg` | Open/Closed badge |
| `b:taps`, `b:events` | Live taps and the bar's own events |
| `h:todos`, `h:rem`, `h:tvs`, `h:pair:*` | Household to do list, reminders, paired TVs, pairing codes |
| `h:bdays` | Household birthdays: `{ id, name, m, d, y? }` (month, day, optional birth year) |
| `s:def` | School: the usual week (drop off and pickup only) |
| `s:wk:<monday>` | School: one week's own choices, expires after 400 days |

### Sign-in rules

- The PIN is sent in a header and checked in the Worker against `HOME_PIN`. Twelve wrong tries from one address lock that address out for a while.
- A signed-in phone keeps the PIN in its own browser storage (`homepin`). Signing out clears it. A paired TV keeps a TV key (`hometv`) that can read, check off a to-do and mark a reminder done, and nothing else (no adding, deleting or editing).
- Public pages never load household data. The desktop page contains no household code at all.

### Performance rule

Cloudflare's free plan allows about 10 ms of CPU per request. The `/home` route is polled every minute by the household TV, so it builds its time-zone formatter once per zone, skips past recurring events cheaply, and caches the parsed calendar for 5 minutes. Keep any new code on that route equally light.

## Household portal and school tracker

- **Birthday card:** the portal Birthdays tab edits `h:bdays` (`kind: bday`, ops `add` and `del`, PIN only; the `/home` response includes `bdays`). `bdayPage` in `home.js` is the first page of the rotation and returns nothing, so is skipped, except on someone's birthday (a Feb 29 birthday shows on Feb 28 in other years). It shows the name large over `birthday.jpg` (or `birthday.png`) in the repo root, with the age if a birth year is stored. Two birthdays on one day share one card. To change the picture, upload a new 1920x1080 `birthday.jpg` (about 150 KB) and bump the `?v=` on `home.css` in `home.html`.
- **To do categories:** Home, Errands, Financial, Kids/School, Appointments (includes car and vehicle appointments), Yard, Shopping and Other. A to-do stores `cat` (one of `home, errands, money, kids, appts, yard, shop, other`). While typing, the portal highlights a suggestion from keywords (`catGuess`, `CATRX` in `manage.html` and the same copy in `home.js`: keep both in step); you can tap another chip. An item with no saved `cat` (older items) is sorted by the same keywords each time it is shown, and moving it saves the choice (`op: cat`). The portal has sub-tabs (All plus each category that has open items). The TV groups open items under colored headings in this order.
- **Finished to-dos clear the next day:** checking one off stores `dt` (the household-time date). Once that date has passed, the Worker hides it (`/home`) and deletes it on the next save (`pruneTodos`). Un-checking the same day removes `dt`. Items finished before this feature get today's date the first time the list is saved.
- `manage.html` School tab mirrors the display: a **Drop Off** block and a **Pick Up** block; each day lists William and Olivia with Chris and Anna buttons and a Closed button per child. Tapping the chosen name again clears it.
- Stored shape: `kids` has `w` (William) and `o` (Olivia), each an array of 5 days (Monday to Friday) of `{ c: 0|1, d: 'c'|'a'|'', p: 'c'|'a'|'' }` where `c` is closed, `d` drop off, `p` pickup, `'c'` Chris, `'a'` Anna.
- "Save this week" writes `s:wk:<monday>`. "Use this for every week" also writes `s:def` (closed days are never copied into the usual week).
- Reading a week: its own record wins, else the usual week, else blank. On Saturday and Sunday the default week is next week.
- Touchscreens: tap an event or reminder on the month, week or agenda page to open a detail card (title, full date, time, place; repeat for reminders). The page timer pauses while it is open; tap anywhere to close, or it closes after 30 seconds and paging resumes 8 seconds later. Events and reminders carry `data-tap` indexes into a list rebuilt each page (`TAP` in `home.js`).
- Touchscreens: tap a to-do to check it off (tap again to undo). On the Maintenance page, tap an item once to arm it ("tap again to mark done"), and again within 4 seconds to confirm. The TV sends `POST /home/edit` with its TV key; the Worker accepts a TV key only for `todo/toggle` and `rem/done` (`tvOk` in `handleHomeEdit`). Deploy the Worker before relying on this.
- Desktop: left and right arrow keys change page (Escape closes a detail card), and a two-finger sideways swipe on a trackpad changes page (about 80 px of sideways scrolling; it waits for the swipe to finish before accepting another). Mostly vertical scrolling is left alone. Mouse click-and-drag is deliberately not supported, to avoid clashing with clicks on events and to-dos.
- Touchscreens: swipe left for the next household page and swipe right for the previous one (`next(dir)` in `home.js`). The normal timer keeps running and restarts from the page you land on. A swipe needs at least 60 px sideways, mostly horizontal, under 0.9 seconds.
- The TV slide (`schoolPage` in `home.js`) sits after the Week page, is skipped when the week is blank, and shows today highlighted. `school.html` shows the same data for phones.

## Protection against runaway pages and the free-plan limits

On 15 Dec 2026 a stuck browser page hammered the Worker (about 30 requests a second for most of an hour) and used up Cloudflare's free daily limits (KV reads and total requests), which made School, to dos, birthdays and the household TV fail until midnight UTC. What now prevents it:

- **Edge cache on public read routes (Worker):** `/open` and `/taps` 30 s, `/poll` 10 s, `/checkin/code` 15 s, `/checkin/board` and `/dig/board` 20 s, `/events` 30 s (table `EDGE_TTL`, helper `edgeCached`). A repeat request inside that window never reads KV. Saving an edit (or a vote, check-in or dig) purges the matching cached copy (`edgePurge`), so the person who made the change sees it at once; other screens catch up within the window. **Never cache household routes** (`/home`, `/school`): they are private.
- **TV key check (Worker):** a paired TV is checked before the wrong-PIN counter and the list of paired TVs is remembered for a minute (`TVS_MEM`), which saves a storage read per TV request. Revoking or pairing clears that memory on the instance that handled it; other instances can honour a revoked key for up to a minute.
- **Bar TV rotation (`app.js`):** only one rotation runs at a time (`looping`); each screen stays up at least 5 seconds (a missing or invalid length becomes 15); a screen that fails to draw is skipped; and the list is never rebuilt (which re-fetches data) more than once a minute. Keep these rules if you edit `loop()`.
- **Household TV (`home.js`):** at most one data load per 10 seconds, and after a failure it waits 30 seconds, then 60, 90 and so on up to 3 minutes before trying again.
- **Rules for new code:** every timer needs a minimum interval; every retry needs a delay that grows; never fetch from inside a loop that is not paced by a timer; and prefer a cached public route over a new KV read on a polling path.
- **If limits are hit again:** Cloudflare, Workers and Pages, the Worker, Observability, Events, shows the traffic; open one event to see the caller's address and page. KV reads reset at 00:00 UTC (7 PM Eastern in winter). The Workers Paid plan ($5 a month) lifts these limits.

## Deploying changes (how it is done in practice)

1. **Site files:** upload to GitHub (`github.com/garagemahal100-prog/bar-tv/upload/main` then "Commit changes"). Pages publishes within about 10 minutes because of caching; bump the `?v=` number on `<script>` and `<link>` lines when a script or style changes.
2. **Worker:** paste the new code into the Cloudflare editor (select all, paste) and press Deploy. Before deploying the editor shows a baseline of 2 warnings; a higher number means a typo. After deploying, open the Worker's Logs and check for errors.
3. Test changes on a phone and on the TV browser before relying on them. Check the console for red errors.
4. Update the docs listed at the top of this file in the same push.

## Security notes

- The repo is public by design and holds no secrets: only layouts, the beer list and public sports feeds.
- Keep API keys in Cloudflare secrets. Restrict the Google key to the Calendar API.
- Turn on two-step login for the GitHub, Cloudflare and Google accounts; they are what controls the site.
- Do not add other collaborators to the repo unless needed.
- The household PIN lives only in Cloudflare (`HOME_PIN`) and in the browsers of people who typed it. Never write it in the repo, a doc, a screenshot or a chat.
- The household pages (`manage.html`, `school.html`) are publicly reachable files, but show nothing without the PIN. If the PIN is ever shared by mistake, change `HOME_PIN` in Cloudflare.
- Do not add household data (names of events, calendar contents) to any public page.
