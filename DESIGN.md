# Garage Mahal: design and mockups

Why each page looks the way it does, with wireframes. Keep this file current whenever a screen changes (see the rule in DEVELOPING.md). Last updated 2026-12-14.

## Principles

1. **Read from across a room (TV).** Fixed 1920x1080 stage scaled to the screen, very large type, one idea per screen, and every screen shows for 15 to 25 seconds.
2. **One thumb on a phone.** Big tap targets (about 44 px tall), one column, tabs at the top, nothing that needs pinch or hover.
3. **Same words, same colors everywhere.** A new page reuses the colors and names of the existing ones.
4. **Public and private never mix.** Public pages (TV, mobile, desktop) show only public sports, taps and events. Household things (calendar, to do, school) live only behind the PIN.
5. **Mirror the display when editing.** The portal's layout matches what the TV shows, so what you tap is what appears.

## Color and type choices

| Choice | Value | Reason |
|---|---|---|
| House color rule | never orange with blue, never orange with green | Those pairings are the Florida and Miami school colors, which the bar avoids |
| Team colors | Canes red, Bolts navy, Bucs pewter, Rays navy and light blue, Noles garnet | Used on the pennants and team pages so each team is instantly recognizable |
| Household dark theme | background #161a24, cards #1f2431 | Calm, high contrast, easy on a TV in a living space |
| Today highlight | gold #e9c46a with a gold outline | Today is the first thing anyone looks for |
| Chris and Anna | teal #6fb3a0 and pink #d98ab3, plus the printed name | Two clearly different colors that are not team colors; the name is always printed, so color is never the only clue |
| No school | dashed grey box, muted text | Looks "turned off" without hiding that the day exists |
| Fonts | Barlow Condensed, Big Shoulders Display, Bungee, Permanent Marker, Oswald | Condensed faces fit more words on a TV; Bungee (neon events) and Permanent Marker (chalkboard taps) give the bar personality |
| Home-screen icons | 180x180 PNG, corners filled | iOS shows transparent or black corners as a black frame |

## Surfaces

### TV display (index.html)

![TV rotation](mockup-tv-rotation.svg)

Rotating full-screen screens: welcome, taps, our teams, scoreboard, on TV, odds, poll, check-in, standings, playoffs, countdowns, trivia, forecast, events, news. A scrolling ticker runs along the bottom. Reason for a rotation: no one touches the TV, so it must show everything by itself.

### Mobile site (m.html)

![Mobile site](mockup-mobile.svg)

Plain-text sketch:

```
+-------------------------+
|     WELCOME TO THE      |
|      GARAGE MAHAL       |
| [CANES][BOLTS][BUCS]... |   five pennants open team pages
+-------------------------+
| TONIGHT EVENTS SPORTS GAMES |   tabs
+-------------------------+
|  On Tap (chalkboard)    |
|  1 IPA / 2 Lager / ...  |
|  Tonight at the bar     |
+-------------------------+
```

Reason: a guest in the bar wants three answers fast: what is on tap, what is on tonight, who is playing. Tabs keep it to one screen of content at a time.

### Desktop page (desktop.html)

![Desktop page](mockup-desktop.svg)

Plain-text sketch:

```
+--------------------------------------------------------------+
| GARAGE MAHAL   [CANES][BOLTS][BUCS][RAYS][NOLES]  (Games)(Check in) |
+------------------+---------------------------+---------------+
| AT THE BAR       | SPORTS                    | EVENTS        |
| On tap           | [Today][Standings]...     | Bar events    |
| Tonight          | Scores by league          | Nearby events |
+------------------+---------------------------+---------------+
```

Reason: a computer has room for all three tabs at once, so nothing is hidden behind a tap. It collapses to two columns on a tablet and one on a phone. It deliberately has no household content, so it is safe to open on any computer.

### Household TV display (home.html)

Pages: month, week, school, agenda, to do, reminders. On a touchscreen, tapping an event or reminder opens a large detail card (gold outline, readable from a distance, tap anywhere to close). On the to do and maintenance pages, tapping an item checks it off (maintenance asks for a second tap, gold outline, so a stray touch cannot clear it). On a desktop, the left and right arrow keys or a two-finger trackpad swipe do the same. Swipe left or right to move between pages; the automatic timer carries on afterwards. The school page is skipped when nothing is set for the week.

![TV school slide](mockup-tv-school.svg)

Design reasons for the school slide:
- Grouped by **Drop Off** then **Pick Up** (not by child) because the question at the door is "who is doing this run?", and this answers it for both children in one glance.
- Today's column is outlined in gold.
- Each cell lists William and Olivia with the parent's name and a colored dot. A child with no school shows NO SCHOOL in that spot only.

### Management portal (manage.html)

Tabs: To do, Reminders, TV, School, Birthdays, Bar (School sits before Bar by request; tab text is 13 px so six fit on a phone).

To do tab: category chips under the text box (the suggested one is outlined in gold with dashes, a tapped one is solid gold), sub-tabs under the Add button (All plus each category that has open items, with counts, scrolling sideways on a phone), and a small category menu on every row to move an item. Category colors avoid orange next to blue or green: Home gold, Errands blue, Financial purple, Kids/School coral, Appointments aqua, Yard green, Shopping silver, Other grey. On the household TV the To do page groups open items under the same colored headings; a heading always travels with its first item so it never sits alone at the bottom of a column. Finished items disappear the next day.

![Portal school tab](mockup-portal-school.svg)

Design reasons for the School tab:
- Same grouping as the TV (Drop Off block, Pick Up block) so editing matches viewing.
- Each child row has two big buttons (Chris, Anna) and a small Closed button; the closed state greys the row in both blocks because a closed day applies to the whole day.
- Two save buttons: "Save this week" for a one-off change and "Use this for every week" for the usual routine. A button reads "Saving..." then "Saved" so a tap always gives feedback.

### Birthday card (household TV)

![TV birthday card](mockup-tv-birthday.svg)

A full-screen card that only appears in the rotation on the day. The picture is chosen by the family (made with an image generator, with no text in it); the name and "Happy Birthday" are drawn by the site so the spelling is always right and the text stays sharp. The picture keeps its middle calm on purpose: large cream text with a soft shadow, a gold "HAPPY BIRTHDAY", and a faint dark glow in the center so the name reads on any background. Long names shrink in steps (240, 190, 140 and 100 px).

### School page (school.html)

```
Drop off and pickup
[<-]  Week of Dec 14 (this week)  [->]

DROP OFF
          WILLIAM      OLIVIA
Mon 14   (o) Anna     (o) Chris      today is outlined in gold
Tue 15   (o) Chris    (o) Chris
Wed 16   (o) Anna     NO SCHOOL
...
PICK UP
(same grid)

Change in the portal                  Sign out
```

Reason: a read-only page that is quick to open from a home-screen icon. It uses the same PIN as the portal; the phone remembers it after the first sign-in.

## Mockup files

- `mockup-tv-rotation.svg`: a few of the TV screens.
- `mockup-mobile.svg`: the mobile Tonight tab.
- `mockup-desktop.svg`: the desktop three-column page.
- `mockup-tv-birthday.svg`: the birthday card.
- `mockup-tv-school.svg`: the household TV school slide.
- `mockup-portal-school.svg`: the portal School tab.

Mockups use sample names and assignments, not real data.
