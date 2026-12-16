(function () {
  'use strict';

  var S = window.BAR_SETTINGS || {};
  var TZ = S.timezone || 'America/New_York';
  var STAGE = document.getElementById('stage');
  var SEC = S.seconds || {};

  var LEAGUES = {
    nfl: { label: 'NFL', path: 'football/nfl' },
    nba: { label: 'NBA', path: 'basketball/nba' },
    nhl: { label: 'NHL', path: 'hockey/nhl' },
    mlb: { label: 'MLB', path: 'baseball/mlb' },
    cfb: { label: 'CFB', path: 'football/college-football' },
    cbb: { label: 'CBB', path: 'basketball/mens-college-basketball' }
  };

  // Row sizes for each league's standings layout
  var LAYOUT = {
    nfl: { cols: 2, rh: 78, fs: 42, rw: 170 },
    nba: { cols: 3, rh: 112, fs: 40, rw: 120 },
    nhl: { cols: 2, rh: 84, fs: 40, rw: 170 },
    mlb: { cols: 3, rh: 112, fs: 38, rw: 130 }
  };

  var HEADLINES = [];
  var TICK_TEXT = '';
  var TICK_T0 = Date.now();

  /* ---------------- helpers ---------------- */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function currentMonth() {
    try {
      return Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'numeric' }).format(new Date()));
    } catch (e) { return new Date().getMonth() + 1; }
  }

  function inSeason(key) {
    if (S.showAlways) return true;
    var months = (S.seasons || {})[key];
    if (!months) return true;
    return months.indexOf(currentMonth()) !== -1;
  }

  function withTimeout(p, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, ms);
      p.then(function (v) { if (!done) { done = true; clearTimeout(t); resolve(v); } },
             function (e) { if (!done) { done = true; clearTimeout(t); reject(e); } });
    });
  }

  // Loads data, keeps a small saved copy, and falls back to it if the network fails.
  function cached(key, ttlMin, loader) {
    var k = 'bartv:' + key, now = Date.now(), c = null;
    try { c = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { c = null; }
    if (c && now - c.t < ttlMin * 60000) return Promise.resolve(c.d);
    return withTimeout(loader(), 12000).then(function (d) {
      try { localStorage.setItem(k, JSON.stringify({ t: now, d: d })); } catch (e) { /* storage full */ }
      return d;
    }).catch(function () { return c ? c.d : null; });
  }

  function espnUrl(path) {
    var base = S.workerUrl ? S.workerUrl.replace(/\/$/, '') + '/espn' : 'https://site.api.espn.com';
    return base + path;
  }

  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  /* ---------------- standings data ---------------- */

  function stat(e, name) {
    var s = e.stats || [];
    for (var i = 0; i < s.length; i++) if (s[i].name === name) return s[i];
    return null;
  }
  function sv(e, name) { var s = stat(e, name); return s ? (Number(s.value) || 0) : 0; }
  function sd(e, name) { var s = stat(e, name); return s ? String(s.displayValue || '') : ''; }

  function recordOf(e, key) {
    var w = sv(e, 'wins'), l = sv(e, 'losses');
    if (key === 'cfb' || key === 'cbb') return sd(e, 'overall') || (w + '-' + l);
    if (key === 'nhl') return w + '-' + l + '-' + (sv(e, 'otLosses') || sv(e, 'overtimeLosses'));
    if (key === 'nfl') { var t = sv(e, 'ties'); return w + '-' + l + (t ? '-' + t : ''); }
    return w + '-' + l;
  }

  function sortKey(e, key) {
    if (key === 'nhl') return [sv(e, 'points'), sv(e, 'wins')];
    if (key === 'cfb' || key === 'cbb') {
      var m = /(\d+)-(\d+)/.exec(sd(e, 'vs. Conf.'));
      var cw = m ? (+m[1]) / (((+m[1]) + (+m[2])) || 1) : 0;
      return [cw, sv(e, 'wins')];
    }
    return [sv(e, 'winPercent'), sv(e, 'wins')];
  }

  function byRank(key) {
    return function (a, b) {
      var x = sortKey(a, key), y = sortKey(b, key);
      if (y[0] !== x[0]) return y[0] - x[0];
      return y[1] - x[1];
    };
  }

  function normalizeStandings(j, key) {
    var out = [];
    (j.children || []).forEach(function (c) {
      var divs = [];
      if (c.children && c.children.length) {
        if (key === 'cfb') {
          var all = [];
          c.children.forEach(function (d) { all = all.concat((d.standings && d.standings.entries) || []); });
          divs.push({ name: c.name, entries: all });
        } else {
          c.children.forEach(function (d) {
            divs.push({ name: d.name, entries: (d.standings && d.standings.entries) || [] });
          });
        }
      } else {
        divs.push({ name: c.name, entries: (c.standings && c.standings.entries) || [] });
      }
      out.push({
        name: c.name || '',
        abbr: c.abbreviation || '',
        divs: divs.map(function (d) {
          var es = d.entries.slice().sort(byRank(key));
          return {
            name: d.name || '',
            teams: es.map(function (e) {
              var t = e.team || {};
              return {
                n: t.shortDisplayName || t.name || t.displayName || '',
                r: recordOf(e, key),
                p: sv(e, 'points'),
                tie: key === 'nfl' && sv(e, 'ties') > 0
              };
            })
          };
        })
      });
    });
    return out;
  }

  function loadStandings(key) {
    var path = '/apis/v2/sports/' + LEAGUES[key].path + '/standings?level=3';
    return cached('standings:' + key, 15, function () {
      return getJSON(espnUrl(path)).then(function (j) { return normalizeStandings(j, key); });
    });
  }

  function loadRankings(key) {
    key = key || 'cfb';
    var path = '/apis/site/v2/sports/' + LEAGUES[key].path + '/rankings';
    return cached('rankings:' + key, 30, function () {
      return getJSON(espnUrl(path)).then(function (j) {
        var polls = j.rankings || [], ap = null;
        polls.forEach(function (p) {
          if (!ap && (p.type === 'ap' || /AP/.test(p.name || ''))) ap = p;
        });
        if (!ap) ap = polls[0];
        if (!ap) return [];
        return (ap.ranks || []).slice(0, 25).map(function (x) {
          var t = x.team || {};
          return { n: t.location || t.nickname || t.name || '', r: x.recordSummary || '' };
        });
      });
    });
  }

  function loadNews() {
    var keys = Object.keys(LEAGUES).filter(function (k) {
      return inSeason(k) && (S.order || []).indexOf(k) !== -1;
    });
    return Promise.all(keys.map(function (k) {
      var path = '/apis/site/v2/sports/' + LEAGUES[k].path + '/news?limit=6';
      return cached('news:' + k, 10, function () {
        return getJSON(espnUrl(path)).then(function (j) {
          return (j.articles || []).map(function (a) { return a.headline; }).filter(Boolean).slice(0, 6);
        });
      }).then(function (list) { return { key: k, list: list || [] }; });
    }));
  }

  /* SeatGeek local events (free key in settings.js: seatgeekId). Concerts, comedy, theater; sports are skipped because the bar already shows those. */
  function sgEvents() {
    if (!S.seatgeekId) return Promise.resolve([]);
    return cached('sgevents', 30, function () {
      var now = new Date(), end = new Date(now.getTime() + 28 * 86400000);
      function ymd(d) { return d.toISOString().slice(0, 10); }
      var url = 'https://api.seatgeek.com/2/events?client_id=' + encodeURIComponent(S.seatgeekId) +
        '&lat=' + (S.eventLat || 35.79) + '&lon=' + (S.eventLon || -78.78) + '&range=' + (S.eventMiles || 30) + 'mi' +
        '&datetime_utc.gte=' + ymd(now) + '&datetime_utc.lte=' + ymd(end) + '&sort=score.desc&per_page=100';
      return getJSON(url).then(function (j) {
        var seen = {}, out = [];
        (j.events || []).forEach(function (e) {
          var tx = (e.taxonomies || []).map(function (t) { return t.name; }).join(' ') + ' ' + (e.type || '');
          var title = String(e.short_title || e.title || '');
          if (!title || !e.datetime_local || seen[title] || /sports|nhl|nfl|nba|mlb|ncaa|minor|soccer|parking/i.test(tx)) return;
          seen[title] = 1;
          out.push({ date: e.datetime_local.slice(0, 10), time: e.time_tbd ? '' : e.datetime_local.slice(11, 16), title: title, place: e.venue && e.venue.name ? e.venue.name : '', source: 'sg' });
        });
        out = out.slice(0, 16);
        return out;
      });
    }).then(function (d) { return d || []; });
  }

  function loadEvents() {
    return Promise.all([loadWorkerEvents(), sgEvents().catch(function () { return []; })]).then(function (r) {
      var all = (r[0] || []).concat(r[1] || []);
      all.sort(function (a, b) { return (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1; });
      return all;
    });
  }

  function loadWorkerEvents() {
    var evBase = S.workerUrl || S.pollUrl;
    if (!evBase) return Promise.resolve([]);
    return cached('events', 2, function () {
      return getJSON(evBase.replace(/\/$/, '') + '/events').then(function (j) { return j.events || []; });
    }).then(function (d) { return d || []; });
  }

  /* ---------------- shared pieces ---------------- */

  function dots(active, n) {
    var h = '';
    for (var i = 0; i < (n || 4); i++) h += '<i' + (i === active ? ' class="a"' : '') + '></i>';
    return '<div class="dots">' + h + '</div>';
  }

  function ticker() {
    var text = HEADLINES.length ? HEADLINES.join('     •     ') : (S.barName || '');
    var secs = Math.max(30, Math.round(text.length * 0.2));
    if (text !== TICK_TEXT) { TICK_TEXT = text; TICK_T0 = Date.now(); }
    return '<div class="tick"><span data-secs="' + secs + '" style="animation-duration:' + secs + 's">' + esc(text) + '</span></div>';
  }

  /* ---------------- screens ---------------- */

  function loadingScreen() {
    return '<div class="screen ld">' + esc(S.barName || '') + '</div>';
  }

  var DAY_LINES = {
    Sun: 'Sundays are for football',
    Mon: 'Monday night: grab a seat',
    Tue: 'Tuesday: a good night for a cold one',
    Wed: 'Midweek: pull up a stool',
    Thu: 'Thursday night games, cold beer',
    Fri: 'Friday night: game on',
    Sat: 'Saturday means college football'
  };

  function welcomeScreen() {
    var day = '';
    try { day = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(new Date()); } catch (e) { day = ''; }
    var tag = S.welcomeTagline || DAY_LINES[day] || 'Pull up a stool';
    var flags = ['CANES', 'BUCS', 'RAYS', 'NOLES'].map(function (t, i) {
      return '<div class="wl-flag c' + (i + 1) + '">' + t + '</div>';
    }).join('');
    var chips = ['LET\'S GO CANES', 'GO BUCS', 'GO RAYS', 'GO NOLES'].map(function (t, i) {
      return '<div class="c' + (i + 1) + '">' + t + '</div>';
    }).join('');
    return {
      section: 0, seconds: SEC.welcome || 12,
      html: '<div class="screen wl"><div class="wl-flags">' + flags + '</div><div class="wl-main"><div class="wl-small">WELCOME TO THE</div><h1>' +
        esc((S.barName || 'Garage Mahal').toUpperCase()) + '</h1><div class="wl-stripe"><i></i><i></i><i></i><i></i></div><div class="wl-tag">' + esc(tag) +
        '</div><div class="wl-chips">' + chips + '</div></div><div class="wl-foot">' + ticker() + dots(0) + '</div></div>'
    };
  }

  var liveTaps = null;
  function loadTaps() {
    if (!S.pollUrl) return Promise.resolve(null);
    return cached('taps', 1, function () {
      return getJSON(S.pollUrl.replace(/\/$/, '') + '/taps').then(function (j) { return j.taps || null; });
    }).then(function (d) { liveTaps = d && d.length ? d : null; return liveTaps; });
  }
  function tapLine(t) {
    if (!('abv' in t)) return t.style || '';
    return [t.style, (t.abv !== null && t.abv !== '' && t.abv !== undefined) ? t.abv + '% ABV' : '', (t.ibu !== null && t.ibu !== '' && t.ibu !== undefined) ? t.ibu + ' IBU' : ''].filter(Boolean).join(' · ');
  }
  function tapScreen() {
    var taps = (liveTaps || S.taps || []).slice(0, 4);
    var rows = taps.map(function (t, i) {
      var name = t.name ? esc(t.name) : 'Pouring soon';
      var kicked = t.name && t.status === 'kicked';
      var badge = t.name && t.status ? ' <span class="tp-st ' + (kicked ? 'k' : 'f') + '">' + (kicked ? 'KICKED' : 'FLOWING') + '</span>' : '';
      return '<div class="tp-row' + (kicked ? ' kicked' : '') + '"><div class="tp-n">' + (i + 1) + '</div><div><div class="tp-b">' + name +
        '</div><div class="tp-s">' + esc(tapLine(t)) + badge + '</div></div></div>';
    }).join('');
    return {
      section: 0, seconds: SEC.taps || 30,
      html: '<div class="screen tp"><div class="tp-h"><h1>On Tap</h1><div class="tp-bn">' + esc(S.barName || '') +
        '</div></div><div class="tp-list">' + rows + '</div><div class="tp-foot">' + ticker() + dots(0) + '</div></div>'
    };
  }

  function confShort(key, c) {
    var n = c.name || '';
    if (key === 'nfl') return c.abbr || n.replace(/ Football Conference/, '').toUpperCase();
    if (key === 'mlb') return /American/i.test(n) ? 'AL' : (/National/i.test(n) ? 'NL' : n.toUpperCase());
    return n.replace(/ern Conference/i, '').replace(/ Conference/i, '').toUpperCase();
  }

  function divLabel(key, name) {
    return String(name || '')
      .replace(/ Division/i, '')
      .replace(/American League/i, 'AL')
      .replace(/National League/i, 'NL')
      .toUpperCase();
  }

  function leagueHeader(key, conf, d) {
    var rl = 'W-L';
    if (key === 'nhl') rl = 'W-L-OT &nbsp; PTS';
    else if (key === 'nfl' && conf.divs.some(function (x) { return x.teams.some(function (t) { return t.tie; }); })) rl = 'W-L-T';
    return '<div class="hd"><div>' + esc(divLabel(key, d.name)) + '</div><span>' + rl + '</span></div>';
  }

  function standingsScreens(key, data) {
    var L = LAYOUT[key], out = [];
    (data || []).forEach(function (conf) {
      if (!conf.divs.length) return;
      var blocks = conf.divs.map(function (d) {
        var rows = d.teams.map(function (t, i) {
          return '<div class="row" style="height:' + L.rh + 'px"><div class="p' + (i === 0 ? ' l' : '') + '">' + (i + 1) +
            '</div><div class="t" style="font-size:' + L.fs + 'px">' + esc(t.n) + '</div><div class="r" style="width:' + L.rw +
            'px">' + esc(t.r) + '</div>' + (key === 'nhl' ? '<div class="q">' + t.p + '</div>' : '') + '</div>';
        }).join('');
        return '<div>' + leagueHeader(key, conf, d) + rows + '</div>';
      }).join('');
      var gapY = L.cols === 2 && conf.divs.length > 2 ? 24 : 0;
      out.push({
        section: 1, seconds: SEC.standings || 15,
        html: '<div class="screen st" data-theme="' + key + '"><div class="band"></div><div class="st-top"><h1>' +
          LEAGUES[key].label + ' ' + esc(confShort(key, conf)) + '</h1><div class="st-right">DIVISION LEADERS HIGHLIGHTED</div></div>' +
          '<div class="st-body" style="grid-template-columns:repeat(' + L.cols + ',1fr);column-gap:' + (L.cols === 2 ? 80 : 40) +
          'px;row-gap:' + gapY + 'px">' + blocks + '</div><div class="st-foot">' + ticker() + dots(1) + '</div></div>'
      });
    });
    return out;
  }

  function top25Screen(list, key) {
    key = key || 'cfb';
    if (!list || !list.length) return [];
    function row(x, i) {
      return '<div class="row" style="height:56px"><div class="p' + (i < 4 ? ' l' : '') + '">' + (i + 1) +
        '</div><div class="t" style="font-size:38px">' + esc(x.n) + '</div><div class="r" style="width:130px;font-size:46px">' +
        esc(x.r) + '</div></div>';
    }
    var left = list.slice(0, 13).map(function (x, i) { return row(x, i); }).join('');
    var right = list.slice(13, 25).map(function (x, i) { return row(x, i + 13); }).join('');
    return [{
      section: 1, seconds: SEC.standings || 15,
      html: '<div class="screen st" data-theme="' + key + '"><div class="band"></div><div class="st-top"><h1>TOP 25</h1><div class="st-right">' + (key === 'cbb' ? 'MEN\'S BASKETBALL · ' : '') + 'AP POLL · TOP 4 HIGHLIGHTED</div></div>' +
        '<div class="st-body" style="grid-template-columns:1fr 1fr;column-gap:80px"><div>' + left + '</div><div>' + right +
        '</div></div><div class="st-foot">' + ticker() + dots(1) + '</div></div>'
    }];
  }

  var CFB_NAMES = {
    'Big Ten Conference': 'BIG TEN', 'Southeastern Conference': 'SEC', 'Big 12 Conference': 'BIG 12',
    'Atlantic Coast Conference': 'ACC', 'Pac-12 Conference': 'PAC-12', 'FBS Independents': 'INDEPENDENTS',
    'American Conference': 'AMERICAN', 'Mountain West Conference': 'MOUNTAIN WEST', 'Sun Belt Conference': 'SUN BELT',
    'Mid-American Conference': 'MAC', 'Conference USA': 'CONFERENCE USA'
  };
  var CFB_ORDER = ['Big Ten Conference', 'Southeastern Conference', 'Big 12 Conference', 'Atlantic Coast Conference',
    'Pac-12 Conference', 'FBS Independents', 'American Conference', 'Mountain West Conference', 'Sun Belt Conference',
    'Mid-American Conference', 'Conference USA'];

  var CBB_ORDER = ['Atlantic Coast Conference', 'Big Ten Conference', 'Southeastern Conference', 'Big 12 Conference', 'Big East Conference',
    'Atlantic 10 Conference', 'Mountain West Conference', 'West Coast Conference', 'American Conference', 'Missouri Valley Conference',
    'Pac-12 Conference', 'Conference USA'];
  var CBB_NAMES = {
    'Atlantic Coast Conference': 'ACC', 'Big Ten Conference': 'BIG TEN', 'Southeastern Conference': 'SEC', 'Big 12 Conference': 'BIG 12',
    'Big East Conference': 'BIG EAST', 'Atlantic 10 Conference': 'ATLANTIC 10', 'Mountain West Conference': 'MOUNTAIN WEST',
    'West Coast Conference': 'WEST COAST', 'American Conference': 'AMERICAN', 'Missouri Valley Conference': 'MISSOURI VALLEY',
    'Pac-12 Conference': 'PAC-12', 'Conference USA': 'CONFERENCE USA'
  };

  function cfbConfScreens(data, key) {
    key = key || 'cfb';
    if (!data || !data.length) return [];
    var ORD = key === 'cbb' ? CBB_ORDER : CFB_ORDER;
    var NAMES = key === 'cbb' ? CBB_NAMES : CFB_NAMES;
    var list = data.slice().sort(function (a, b) {
      var x = ORD.indexOf(a.name), y = ORD.indexOf(b.name);
      return (x === -1 ? 99 : x) - (y === -1 ? 99 : y);
    });
    var pages = [list.slice(0, 6), list.slice(6, 12)].filter(function (p) { return p.length; });
    return pages.map(function (page, pi) {
      var blocks = page.map(function (conf) {
        var teams = (conf.divs[0] && conf.divs[0].teams || []).slice(0, 5);
        var rows = teams.map(function (t) {
          return '<div class="row" style="height:60px"><div class="t" style="font-size:34px;margin-left:8px">' + esc(t.n) +
            '</div><div class="r" style="width:130px">' + esc(t.r) + '</div></div>';
        }).join('');
        var nm = NAMES[conf.name] || String(conf.name).replace(/ Conference/, '').toUpperCase();
        return '<div><div class="hd"><div>' + esc(nm) + '</div><span>OVERALL</span></div>' + rows + '</div>';
      }).join('');
      return {
        section: 1, seconds: SEC.standings || 15,
        html: '<div class="screen st" data-theme="' + key + '"><div class="band"></div><div class="st-top"><h1>CONFERENCES</h1><div class="st-right">' + (key === 'cbb' ? 'COLLEGE BASKETBALL' : 'COLLEGE FOOTBALL') + ' · ' +
          (pi + 1) + ' OF ' + pages.length + '</div></div><div class="st-body" style="grid-template-columns:repeat(3,1fr);column-gap:40px;row-gap:20px;padding-top:8px">' +
          blocks + '</div><div class="st-foot">' + ticker() + dots(1) + '</div></div>'
      };
    });
  }

  var MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  var DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  function prettyTime(hhmm) {
    if (!hhmm) return 'All day';
    var p = hhmm.split(':'), h = +p[0], m = p[1];
    var ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + m + ' ' + ap;
  }

  function pickEvents(list, limit) {
    list = list || [];
    var t0;
    try { t0 = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); } catch (e) { t0 = new Date().toISOString().slice(0, 10); }
    var p = t0.split('-'), end = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + 45)).toISOString().slice(0, 10);
    var pri = list.filter(function (e) { return e.source === 'bar' && e.date >= t0 && e.date <= end; }).slice(0, limit);
    var rest = list.filter(function (e) { return pri.indexOf(e) < 0; }).slice(0, limit - pri.length);
    return pri.concat(rest).sort(function (a, b) { return (a.date + (a.time || '00:00')).localeCompare(b.date + (b.time || '00:00')); });
  }
  function eventScreens(events) {
    var per = 4, pages = Math.max(1, S.eventScreens || 2), out = [];
    var list = pickEvents(events, per * pages);
    if (!list.length) return [];
    for (var i = 0; i < list.length; i += per) {
      var cards = list.slice(i, i + per).map(function (ev) {
        var d = new Date(ev.date + 'T12:00:00');
        var title = String(ev.title || '');
        var size = title.length > 52 ? 48 : (title.length > 34 ? 60 : 76);
        var meta = (ev.source === 'bar' ? '<em>AT THE BAR</em>' : '') + esc(prettyTime(ev.time)) + (ev.place ? ' · ' + esc(ev.place) : '');
        return '<div class="ev-card' + (ev.source === 'bar' ? ' bar' : '') + '"><div class="ev-d"><b>' + DAYS[d.getDay()] +
          '</b><i>' + MONTHS[d.getMonth()] + ' ' + d.getDate() + '</i></div><div class="ev-x"><div class="ev-t" style="font-size:' + size +
          'px">' + esc(title) + '</div><div class="ev-m">' + meta + '</div></div></div>';
      }).join('');
      out.push({
        section: 2, seconds: SEC.events || 20,
        html: '<div class="screen ev"><div class="ev-top"><h1>EVENTS NEARBY</h1><div class="ev-bn">' + esc(S.barName || '') +
          '</div></div><div class="ev-list">' + cards + '</div><div class="ev-foot">' + ticker() + dots(2) + '</div></div>'
      });
    }
    return out;
  }

  function newsScreens(newsByLeague) {
    var picks = [], round = 0, any = true;
    (newsByLeague || []).forEach(function (x) { if (x && x.list && x.list.length) any = true; });
    // one headline per league per round, until five are picked
    while (picks.length < 5 && round < 6) {
      (newsByLeague || []).forEach(function (x) {
        if (picks.length < 5 && x.list[round]) picks.push({ g: LEAGUES[x.key].label, h: x.list[round] });
      });
      round++;
    }
    if (!picks.length) return [];
    var rows = picks.map(function (p) {
      return '<div class="nw-row"><div class="nw-g">' + p.g + '</div><div class="nw-k">' + esc(p.h) + '</div></div>';
    }).join('');
    var t = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date());
    return [{
      section: 3, seconds: SEC.news || 20,
      html: '<div class="screen nw"><h1>SPORTS NEWS</h1><div class="nw-list">' + rows + '</div><div class="nw-foot"><div>UPDATED ' + t.toUpperCase() +
        '</div>' + dots(3) + '</div></div>'
    }];
  }

  /* ---------------- build + run ---------------- */

  /* ---------- March Madness bracket ---------- */
  var REGION_ORDER = ['East', 'West', 'South', 'Midwest'];
  var SEED_ORDER = [1, 8, 5, 4, 6, 3, 7, 2];
  var ROUND_LABELS = ['ROUND OF 64', 'ROUND OF 32', 'SWEET 16', 'ELITE 8'];
  var ROUND_CODE = { '1st Round': 1, '2nd Round': 2, 'Sweet 16': 3, 'Elite 8': 4, 'Final Four': 5, 'National Championship': 6 };

  function bracketDays() {
    var p = {};
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric' })
        .formatToParts(new Date()).forEach(function (x) { p[x.type] = +x.value; });
    } catch (e) { return []; }
    if (!((p.month === 3 && p.day >= 15) || (p.month === 4 && p.day <= 10))) return [];
    var days = [], d;
    for (d = 15; d <= 31; d++) days.push(p.year + '03' + d);
    for (d = 1; d <= 10; d++) days.push(p.year + '04' + (d < 10 ? '0' + d : d));
    return days;
  }

  function loadBracket(daysOverride) {
    var days = daysOverride || bracketDays();
    if (!days.length) return Promise.resolve([]);
    return cached(daysOverride ? 'bracket:test' : 'bracket', daysOverride ? 0 : 3, function () {
      return Promise.all(days.map(function (d) {
        var path = '/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=' + d + '&groups=100&limit=100';
        return getJSON(espnUrl(path)).then(function (j) { return j.events || []; }, function () { return []; });
      })).then(function (lists) {
        var out = [];
        [].concat.apply([], lists).forEach(function (ev) {
          var c = (ev.competitions || [])[0];
          if (!c) return;
          var head = ((c.notes || [])[0] || {}).headline || '';
          var m = /Championship - (?:(\w+) Region - )?(.+)$/.exec(head);
          var rc = m ? ROUND_CODE[m[2]] : 0;
          if (!rc) return;
          var teams = (c.competitors || []).map(function (t) {
            var sd2 = t.curatedRank && t.curatedRank.current;
            return {
              n: (t.team && (t.team.shortDisplayName || t.team.displayName)) || 'TBD',
              seed: sd2 >= 1 && sd2 <= 16 ? sd2 : 0,
              score: t.score == null ? '' : String(t.score),
              win: !!t.winner
            };
          });
          if (teams.length === 2 && teams[0].seed && teams[1].seed && teams[0].seed > teams[1].seed) teams.reverse();
          var st = (ev.status && ev.status.type) || {};
          out.push({ r: rc, reg: m[1] || '', teams: teams, state: st.state || 'pre', meta: st.shortDetail || '', date: ev.date || '' });
        });
        return out;
      });
    }).then(function (d) { return d || []; });
  }

  function teamRow(t, g) {
    var tbd = !t || !t.n || t.n === 'TBD';
    var cls = 'bk-t' + (tbd ? ' tbd' : '') + (!tbd && g && g.state === 'post' ? (t.win ? ' w' : ' x') : '');
    return '<div class="' + cls + '"><b>' + (!tbd && t.seed ? t.seed : '') + '</b><span>' + esc(tbd ? 'TBD' : t.n) + '</span><i>' +
      (g && g.state !== 'pre' && !tbd ? esc(t.score) : '') + '</i></div>';
  }

  function nodeHtml(parts, g, big) {
    var a = parts[0] || null, b = parts[1] || null;
    var meta = g ? String(g.meta || '').replace(/ E[SD]T$/, '') : '';
    return '<div class="bk-g' + (g && g.state === 'in' ? ' live' : '') + (big ? ' big' : '') + '">' + teamRow(a, g) + teamRow(b, g) +
      '<div class="bk-m">' + esc(g && g.state === 'in' ? 'LIVE · ' + meta : meta) + '</div></div>';
  }

  function winnerOf(node) {
    if (!node || !node.g || node.g.state !== 'post') return null;
    var w = null;
    node.g.teams.forEach(function (t) { if (t.win) w = { n: t.n, seed: t.seed, score: '', win: false }; });
    return w;
  }

  function seedRank(g) {
    var s = 99;
    g.teams.forEach(function (t) { if (t.seed && t.seed < s) s = t.seed; });
    var i = SEED_ORDER.indexOf(s);
    return i === -1 ? 99 : i;
  }

  function regionScreen(name, games) {
    var rounds = [[], [], [], []];
    games.forEach(function (g) { if (g.r >= 1 && g.r <= 4) rounds[g.r - 1].push(g); });
    var r1 = rounds[0].slice().sort(function (a, b) { return seedRank(a) - seedRank(b); });
    if (!r1.length) return null;
    var slot = {};
    r1.forEach(function (g, i) { g.teams.forEach(function (t) { slot[t.n] = i; }); });
    var nodes = [r1.map(function (g) { return { g: g }; })];
    var r, k;
    for (r = 1; r < 4; r++) {
      var col = [];
      for (k = 0; k < r1.length >> r; k++) col.push({ g: null });
      nodes.push(col);
    }
    for (r = 1; r < 4; r++) {
      rounds[r].forEach(function (g) {
        var idx;
        g.teams.forEach(function (t) { if (idx === undefined && slot[t.n] !== undefined) idx = slot[t.n]; });
        if (idx !== undefined && nodes[r][idx >> r]) nodes[r][idx >> r].g = g;
      });
    }
    var cols = nodes.map(function (col, ri) {
      var slots = col.map(function (node, ki) {
        var parts = node.g ? node.g.teams : (ri === 0 ? [] : [winnerOf(nodes[ri - 1][2 * ki]), winnerOf(nodes[ri - 1][2 * ki + 1])]);
        var cls = 'bk-slot' + (ri < 3 ? (ki % 2 === 0 ? ' up' : ' dn') : '');
        return '<div class="' + cls + '">' + nodeHtml(parts, node.g) + '</div>';
      }).join('');
      return '<div class="bk-col">' + slots + '</div>';
    }).join('');
    var heads = ROUND_LABELS.map(function (l) { return '<div>' + l + '</div>'; }).join('');
    return {
      section: 1, seconds: SEC.bracket || SEC.standings || 15,
      html: '<div class="screen bk"><div class="bk-top"><h1>' + esc(String(name).toUpperCase()) + ' REGION</h1><div class="bk-sub">MARCH MADNESS</div></div>' +
        '<div class="bk-hd">' + heads + '</div><div class="bk-body">' + cols + '</div><div class="bk-foot">' + ticker() + dots(1) + '</div></div>'
    };
  }

  function finalFourScreen(finals) {
    var semis = finals.filter(function (g) { return g.r === 5; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var champ = null;
    finals.forEach(function (g) { if (g.r === 6) champ = g; });
    if (!semis.length && !champ) return null;
    while (semis.length < 2) semis.push(null);
    var s = semis.map(function (g) {
      return '<div class="ff-box"><div class="ff-l">SEMIFINAL</div>' + nodeHtml(g ? g.teams : [], g, true) + '</div>';
    }).join('');
    var cparts = champ ? champ.teams : [winnerOf({ g: semis[0] }), winnerOf({ g: semis[1] })];
    var c = '<div class="ff-box"><div class="ff-l">NATIONAL CHAMPIONSHIP</div>' + nodeHtml(cparts, champ, true) + '</div>';
    return {
      section: 1, seconds: SEC.bracket || SEC.standings || 15,
      html: '<div class="screen bk"><div class="bk-top"><h1>FINAL FOUR</h1><div class="bk-sub">MARCH MADNESS</div></div><div class="ff-body"><div class="ff-col">' + s +
        '</div><div class="ff-col">' + c + '</div></div><div class="bk-foot">' + ticker() + dots(1) + '</div></div>'
    };
  }

  function bracketScreens(games) {
    if (!games || !games.length) return [];
    var regions = {}, finals = [];
    games.forEach(function (g) {
      if (g.r >= 5) finals.push(g); else (regions[g.reg] = regions[g.reg] || []).push(g);
    });
    var names = Object.keys(regions).sort(function (a, b) {
      var x = REGION_ORDER.indexOf(a), y = REGION_ORDER.indexOf(b);
      return (x === -1 ? 99 : x) - (y === -1 ? 99 : y);
    });
    var out = [];
    names.forEach(function (nm) { var sc = regionScreen(nm, regions[nm]); if (sc) out.push(sc); });
    var ff = finalFourScreen(finals);
    if (ff) out.push(ff);
    return out;
  }

  function buildScreens() {
    var order = S.order || ['taps'];
    return Promise.all([loadNews(), window.BAR_EXTRA && window.BAR_EXTRA.tickerExtra ? window.BAR_EXTRA.tickerExtra() : []]).then(function (nx) {
      var news = nx[0], extra = nx[1] || [];
      HEADLINES = [];
      var mix = [], r = 0;
      while (HEADLINES.length < 30 && r < 6) {
        news.forEach(function (x) {
          if (x.list[r] && HEADLINES.length < 30) HEADLINES.push(LEAGUES[x.key].label + ': ' + x.list[r]);
        });
        r++;
      }
      HEADLINES = HEADLINES.concat(extra);
      for (var si = HEADLINES.length - 1; si > 0; si--) { var sj = Math.floor(Math.random() * (si + 1)), st = HEADLINES[si]; HEADLINES[si] = HEADLINES[sj]; HEADLINES[sj] = st; }
      return Promise.all(order.map(function (id) {
        if (window.BAR_EXTRA && window.BAR_EXTRA.has(id)) return window.BAR_EXTRA.build(id);
        if (id === 'taps') return loadTaps().then(function () { return [tapScreen()]; }, function () { return [tapScreen()]; });
        if (id === 'welcome') return Promise.resolve([welcomeScreen()]);
        if (id === 'events') return loadEvents().then(eventScreens);
        if (id === 'news') return Promise.resolve(newsScreens(news));
        if (id === 'bracket') {
          if (!inSeason('bracket')) return Promise.resolve([]);
          return loadBracket().then(bracketScreens);
        }
        if (LEAGUES[id]) {
          if (!inSeason(id)) return Promise.resolve([]);
          if (id === 'cfb' || id === 'cbb') {
            return Promise.all([loadRankings(id), loadStandings(id)]).then(function (r2) {
              return top25Screen(r2[0], id).concat(cfbConfScreens(r2[1], id));
            });
          }
          return loadStandings(id).then(function (d) { return standingsScreens(id, d); });
        }
        return Promise.resolve([]);
      }).map(function (p) { return Promise.resolve(p).catch(function () { return []; }); })).then(function (lists) {
        return [].concat.apply([], lists);
      });
    }).catch(function () { return [tapScreen()]; });
  }

  function show(html) {
    var d = document.createElement('div');
    d.className = 'layer';
    d.innerHTML = html;
    var tk = d.querySelector('.tick span');
    if (tk) {
      var secs = Number(tk.getAttribute('data-secs')) || 60;
      tk.style.animationDelay = (-(((Date.now() - TICK_T0) / 1000) % secs)).toFixed(2) + 's';
    }
    STAGE.appendChild(d);
    requestAnimationFrame(function () { requestAnimationFrame(function () { d.className = 'layer on'; }); });
    var old = STAGE.querySelectorAll('.layer');
    for (var i = 0; i < old.length; i++) {
      if (old[i] !== d) {
        (function (o) {
          o.className = 'layer';
          setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, 900);
        })(old[i]);
      }
    }
  }

  // The rotation. Safety rules so a page can never spin and hammer the Worker:
  // only one rotation runs at a time; every screen stays up at least 5 seconds (a missing or odd length becomes 15);
  // a screen that fails to draw is skipped; and the whole list is never rebuilt (which re-fetches data) more than once a minute.
  var looping = false;
  function loop() {
    if (looping) return;
    looping = true;
    var t0 = Date.now();
    var again = function () {
      looping = false;
      setTimeout(loop, Math.max(5000, 60000 - (Date.now() - t0)));
    };
    buildScreens().then(function (list) {
      if (!list || !list.length) list = [tapScreen()];
      var i = 0;
      (function next() {
        if (i >= list.length) { again(); return; }
        var s = list[i++];
        var secs = Math.max(5, Number(s.seconds) || 15);
        var go = function (h) {
          try { show(h || s.html); } catch (e) { /* skip a screen that cannot be drawn */ }
          setTimeout(next, secs * 1000);
        };
        if (s.fresh) { Promise.resolve().then(s.fresh).then(go, function () { go(); }); } else { go(); }
      })();
    }).catch(function () { again(); });
  }

  function fit() {
    var de = document.documentElement;
    var w = de.clientWidth || window.innerWidth, h = de.clientHeight || window.innerHeight;
    var s = Math.min(w / 1920, h / 1080);
    STAGE.style.transform = 'scale(' + s + ')';
    STAGE.style.left = ((w - 1920 * s) / 2) + 'px';
    STAGE.style.top = ((h - 1080 * s) / 2) + 'px';
  }

  function nightlyReload() {
    var started = Date.now();
    setInterval(function () {
      try {
        var p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
        var h = 0, m = 0;
        p.forEach(function (x) { if (x.type === 'hour') h = +x.value; if (x.type === 'minute') m = +x.value; });
        if (h === (S.reloadHour == null ? 4 : S.reloadHour) && m === 0 && Date.now() - started > 3600000) location.reload();
      } catch (e) { /* ignore */ }
    }, 30000);
  }

  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
  window.addEventListener('load', fit);
  setInterval(fit, 2000);
  fit();
  window.BAR_CORE = { esc: esc, cached: cached, getJSON: getJSON, espnUrl: espnUrl, ticker: ticker, dots: dots, inSeason: inSeason, LEAGUES: LEAGUES };
  show(loadingScreen());
  nightlyReload();
  loop();

  // exposed for testing in a browser
  window.BAR_TV = { normalizeStandings: normalizeStandings, buildScreens: buildScreens, bracketScreens: bracketScreens, loadBracket: loadBracket };
})();

/* keep the screen awake: wake lock where supported, plus a tiny silent looping video as a fallback */
(function () {
  try {
    var lock = null;
    function wl() {
      try {
        if (navigator.wakeLock && navigator.wakeLock.request && document.visibilityState === 'visible') {
          navigator.wakeLock.request('screen').then(function (l) { lock = l; l.addEventListener('release', function () { lock = null; }); }, function () {});
        }
      } catch (e) {}
    }
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true');
    v.src = 'data:video/mp4;base64,AAAAJGZ0eXBpc29tAAACAGlzb21pc282aXNvMmF2YzFtcDQxAAAC5m1vb3YAAABsbXZoZAAAAAAAAAAAAAAAAAAAA+gAAAAAAAEAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAHodHJhawAAAFx0a2hkAAAAAwAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAABAAAAAQAAAAAABhG1kaWEAAAAgbWRoZAAAAAAAAAAAAAAAAAAAKAAAAAAAVcQAAAAAAC1oZGxyAAAAAAAAAAB2aWRlAAAAAAAAAAAAAAAAVmlkZW9IYW5kbGVyAAAAAS9taW5mAAAAFHZtaGQAAAABAAAAAAAAAAAAAAAkZGluZgAAABxkcmVmAAAAAAAAAAEAAAAMdXJsIAAAAAEAAADvc3RibAAAAKNzdHNkAAAAAAAAAAEAAACTYXZjMQAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAABAAEAASAAAAEgAAAAAAAAAARVMYXZjNjAuMzEuMTAyIGxpYngyNjQAAAAAAAAAAAAAABj//wAAAC1hdmNDAULACv/hABZnQsAK2hCbARAAAAMAEAAAAwCg8SJqAQAEaM48gAAAABBwYXNwAAAAAQAAAAEAAAAQc3R0cwAAAAAAAAAAAAAAEHN0c2MAAAAAAAAAAAAAABRzdHN6AAAAAAAAAAAAAAAAAAAAEHN0Y28AAAAAAAAAAAAAAChtdmV4AAAAIHRyZXgAAAAAAAAAAQAAAAEAAAAAAAAAAAAAAAAAAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYwLjE2LjEwMAAAAJhtb29mAAAAEG1maGQAAAAAAAAAAQAAAIB0cmFmAAAAJHRmaGQAAAA5AAAAAQAAAAAAAAMKAAAIAAAAApwBAQAAAAAAFHRmZHQBAAAAAAAAAAAAAAAAAABAdHJ1bgAAAgUAAAAKAAAAoAIAAAAAAAKcAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAC/m1kYXQAAAJ6BgX//3bcRem95tlIt5Ys2CDZI+7veDI2NCAtIGNvcmUgMTY0IHIzMTA4IDMxZTE5ZjkgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxlZnQgMjAwMy0yMDIzIC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MCByZWY9MSBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgxOjB4MSBtZT1oZXggc3VibWU9MiBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0wIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MCA4eDhkY3Q9MCBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0wIHRocmVhZHM9MiBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNlZF90aHJlYWRzPTAgbnI9MCBkZWNpbWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgc3RpdGNoYWJsZT0xIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0wIHdlaWdodHA9MCBrZXlpbnQ9MjUwIGtleWludF9taW49NSBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9va2FoZWFkPTEwIHJjPWNyZiBtYnRyZWU9MSBjcmY9MjMuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAABpliIQFP///D0UAASq/JycnXXXXXXXXXXXXgAAAAAZBmiAU8IwAAAAGQZpAFPCMAAAABkGaYBTwjAAAAAZBmoAU8IwAAAAGQZqgFPCMAAAABkGawBTwjAAAAAZBmuAU8IwAAAAGQZsAE/CMAAAABkGbIBLwjAAAAENtZnJhAAAAK3RmcmEBAAAAAAAAAQAAAAAAAAABAAAAAAAAAAAAAAAAAAADCgEBAQAAABBtZnJvAAAAAAAAAEM=';
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
    function play() { try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    function start() { try { document.body.appendChild(v); } catch (e) {} play(); wl(); }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { wl(); play(); } });
    ['keydown', 'click', 'touchstart'].forEach(function (n) { document.addEventListener(n, function () { play(); if (!lock) wl(); }, { passive: true }); });
    setInterval(function () { if (v.paused) play(); if (!lock) wl(); }, 30000);
  } catch (e) {}
})();
