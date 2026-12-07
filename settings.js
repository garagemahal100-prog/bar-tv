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
  // "Who wins tonight?" voting backend (a Cloudflare Worker). Leave blank to hide that screen.
  pollUrl: "https://long-union-d53f.garagemahal100.workers.dev",

  // The order screens appear in. Delete a word to hide that screen.
  // Choices: welcome, taps, ourteams, scoreboard, ontv, odds, poll, checkin, nfl, nba, nhl, mlb, playoffs, cfb, cbb, bracket, more, countdowns, trivia, forecast, events, news
  // ourteams = headlines for Canes, Lightning, Bucs, Rays and the Seminoles. scoreboard = live scores. ontv = today's games, channels and times.
  // playoffs = playoff picture. more = other leagues (soccer, UFC, F1, golf...). countdowns = days until big games and events.
  // trivia = a new question every 30 minutes. forecast = 5-day forecast for Cary.
  // (bracket is the March Madness bracket. It only appears in March and April, once the tournament field is set.)
  order: ["welcome", "derby", "taps", "ourteams", "scoreboard", "ontv", "odds", "poll", "checkin", "nfl", "nba", "nhl", "mlb", "playoffs", "cfb", "cbb", "bracket", "more", "taps", "countdowns", "trivia", "forecast", "events", "news"],

  // How many seconds each kind of screen stays up
  seconds: { welcome: 10, taps: 25, standings: 15, events: 20, news: 20, ourteams: 17, scoreboard: 20, ontv: 20, odds: 20, poll: 20, checkin: 22, playoffs: 18, more: 17, countdowns: 16, trivia: 22, forecast: 20, derby: 22 },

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

  // Derby de Mayo party screen. It shows itself for the 30 days before the Kentucky Derby (dates are listed in extras.js, add each new year there).
  // first = year of the first party (sets "5th annual"), time and place appear on the slide. Keep the street address off this public site.
  derby: { first: 2023, time: "3:30 PM", place: "CARY, NC" },

  // Change to true to show every league all year round
  showAlways: false,

  // Show point spreads and over/under on the On TV screen (information only). Set to false to hide.
  showOdds: true,

  // Your own countdowns. Add lines like: { name: "Garage Mahal Anniversary", date: "2027-06-01" },
  countdowns: [
  ],

  // How many upcoming-event screens to show (4 events per screen)
  eventScreens: 2,

  // Free local events from SeatGeek (concerts, comedy, theater near Cary). Get a free Client ID at seatgeek.com/account/develop and paste it between the quotes.
  seatgeekId: "NjQwMTk4NjZ8MTc5NjU4ODY1MC40NTk2ODQ",

  // Time zone and the hour (0-23) when the page refreshes itself each night
  timezone: "America/New_York",
  reloadHour: 4
};
