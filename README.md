# Bar TV

A rotating display for the bar TV: beers on tap, league standings, upcoming events and sports news.

## Changing the tap list
1. On GitHub, open this repository and click the file **settings.js**.
2. Click the pencil icon (Edit this file).
3. Change the beer names and styles between the quote marks. Leave every quote mark and comma in place.
4. Click **Commit changes**, then **Commit changes** again. The TV picks it up within a few minutes.

If something goes wrong, open **settings.js**, click **History**, and restore the previous version.

## Adding bar events
Sign in to the household portal (`manage.html`), open the **Bar** tab and add the event there. Events you add show on the TV and phones, and any in the next 45 days are always shown. Events on the bar's Google Calendar also appear, marked "At the bar".

## Other pages
- Phones: `/m.html` (tonight, events, sports, games). Computers: `/desktop.html`.
- Household (PIN needed): `/manage.html` portal and `/school.html` for drop off and pickup. Never write the PIN in this repository.

## For developers
How the site works, where its data comes from, and how to change or extend it: see [DEVELOPING.md](DEVELOPING.md). How it looks and why, with mockups: see [DESIGN.md](DESIGN.md).
