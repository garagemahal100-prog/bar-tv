/*
  THE ONLY FILE YOU NEED TO EDIT.
  Change the words between the quote marks, then save.
  Keep every quote mark ", comma , and bracket as they are.
*/
window.BAR_SETTINGS = {

  // Shown on the tap list and a few other screens
  barName: "Garage Mahal",

  // The three beers on tap. Edit the name and the style line under it.
  taps: [
    { name: "R&D Brewing Seven Saturdays IPA", style: "IPA · 6.2% ABV · 60 IBU" },
    { name: "Devil's Backbone Vienna Lager", style: "Vienna Lager · 5.2% ABV · 18 IBU" },
    { name: "Sweetwater 420 Extra Pale Ale", style: "Extra Pale Ale · 5.7% ABV · 39 IBU" }
  ],

  // Welcome screen. Leave the tagline as "" to show a different line each day of the week.
  welcomeTagline: "",

  // Web address of your data helper (added during setup, leave as is)
  workerUrl: "",

  // The order screens appear in. Delete a word to hide that screen.
  // Choices: welcome, taps, nfl, nba, nhl, mlb, cfb, cbb, bracket, events, news
  // (bracket is the March Madness bracket. It only appears in March and April, once the tournament field is set.)
  order: ["welcome", "taps", "nfl", "nba", "nhl", "mlb", "cfb", "cbb", "bracket", "events", "news"],

  // How many seconds each kind of screen stays up
  seconds: { welcome: 12, taps: 30, standings: 15, events: 20, news: 20 },

  // Months each league shows (1 = January ... 12 = December).
  // Outside these months the league's screens are skipped.
  seasons: {
    nfl: [9, 10, 11, 12, 1, 2],
    nba: [10, 11, 12, 1, 2, 3, 4, 5, 6],
    nhl: [10, 11, 12, 1, 2, 3, 4, 5, 6],
    mlb: [3, 4, 5, 6, 7, 8, 9, 10],
    cfb: [8, 9, 10, 11, 12, 1],
    cbb: [11, 12, 1, 2, 3, 4],
    bracket: [3, 4]
  },

  // Change to true to show every league all year round
  showAlways: false,

  // How many upcoming-event screens to show (4 events per screen)
  eventScreens: 2,

  // Time zone and the hour (0-23) when the page refreshes itself each night
  timezone: "America/New_York",
  reloadHour: 4
};
