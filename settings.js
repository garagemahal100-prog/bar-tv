/*
  THE ONLY FILE YOU NEED TO EDIT.
  Change the words between the quote marks, then save.
  Keep every quote mark ", comma , and bracket as they are.
*/
window.BAR_SETTINGS = {

  // Shown on the tap list and a few other screens
  barName: "[BAR NAME]",

  // The three beers on tap. Edit the name and the style line under it.
  taps: [
    { name: "Beer name one",   style: "Style · 5.0% ABV" },
    { name: "Beer name two",   style: "Style · 5.0% ABV" },
    { name: "Beer name three", style: "Style · 5.0% ABV" }
  ],

  // Web address of your data helper (added during setup, leave as is)
  workerUrl: "",

  // The order screens appear in. Delete a word to hide that screen.
  // Choices: taps, nfl, nba, nhl, mlb, cfb, events, news
  order: ["taps", "nfl", "nba", "nhl", "mlb", "cfb", "events", "news"],

  // How many seconds each kind of screen stays up
  seconds: { taps: 30, standings: 15, events: 20, news: 20 },

  // Months each league shows (1 = January ... 12 = December).
  // Outside these months the league's screens are skipped.
  seasons: {
    nfl: [9, 10, 11, 12, 1, 2],
    nba: [10, 11, 12, 1, 2, 3, 4, 5, 6],
    nhl: [10, 11, 12, 1, 2, 3, 4, 5, 6],
    mlb: [3, 4, 5, 6, 7, 8, 9, 10],
    cfb: [8, 9, 10, 11, 12, 1]
  },

  // Change to true to show every league all year round
  showAlways: false,

  // How many upcoming-event screens to show (4 events per screen)
  eventScreens: 2,

  // Time zone and the hour (0-23) when the page refreshes itself each night
  timezone: "America/New_York",
  reloadHour: 4
};
