/* Extra screens: Our Teams, On TV, Scoreboard, Playoffs, More Leagues, Countdowns, Trivia, Forecast.
   Uses helpers shared by app.js (window.BAR_CORE). Every screen fails quietly, so one bad feed never stops the loop. */
(function () {
  'use strict';
  var S = window.BAR_SETTINGS || {};
  var TZ = S.timezone || 'America/New_York';
  function K() { return window.BAR_CORE; }
  function esc(s) { return K().esc(s); }
  function secs(k, d) { return (S.seconds && S.seconds[k]) || d; }
  function foot(n) { return '<div class="x-foot">' + K().ticker() + K().dots(n, 4) + '</div>'; }
  function shell(cls, title, sub, body, n) {
    return '<div class="screen x ' + cls + '"><div class="x-top"><h1>' + title + '</h1><div class="x-sub">' + sub +
      '</div></div><div class="x-body">' + body + '</div>' + foot(n) + '</div>';
  }
  function api(path) { return K().espnUrl('/apis/site/v2/sports/' + path); }
  function safe(p, d) { return Promise.resolve(p).catch(function () { return d; }); }

  /* ---- time helpers (all in the bar's time zone) ---- */
  function parts(ms) {
    var o = {};
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hourCycle: 'h23', weekday: 'short' })
      .formatToParts(new Date(ms)).forEach(function (x) { o[x.type] = x.value; });
    return o;
  }
  function ymd(ms) { var p = parts(ms); return p.year + p.month + p.day; }
  function dayNum(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 86400000); }
  function todayNum() { var p = parts(Date.now()); return dayNum(+p.year, +p.month, +p.day); }
  function clock(ms) {
    return new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(ms)).replace(' ', '\u00a0');
  }
  function dayWord(ms) {
    var p = parts(ms), n = dayNum(+p.year, +p.month, +p.day) - todayNum();
    if (n === 0) return 'TODAY'; if (n === 1) return 'TOMORROW';
    return p.weekday.toUpperCase() + ' ' + (+p.month) + '/' + (+p.day);
  }

  /* ---- teams we follow ---- */
  var TEAMS = [
    { id: '7', p: 'hockey/nhl', lg: 'nhl', name: 'HURRICANES', c: '#e0132b', re: /hurricanes|carolina|canes/i },
    { id: '20', p: 'hockey/nhl', lg: 'nhl', name: 'LIGHTNING', c: '#2f6fe0', re: /lightning|tampa bay/i },
    { id: '27', p: 'football/nfl', lg: 'nfl', name: 'BUCCANEERS', c: '#e0182d', re: /buccaneers|bucs|tampa bay/i },
    { id: '30', p: 'baseball/mlb', lg: 'mlb', name: 'RAYS', c: '#8fbce6', re: /rays|tampa bay/i },
    { id: '52', p: 'football/college-football', lg: 'cfb', name: 'FSU FOOTBALL', c: '#c04462', fsu: 'FB', re: /florida state|fsu|seminoles|noles/i },
    { id: '52', p: 'basketball/mens-college-basketball', lg: 'cbb', name: 'FSU BASKETBALL', c: '#c04462', fsu: 'MBB', re: /florida state|fsu|seminoles|noles/i },
    { id: '52', p: 'baseball/college-baseball', lg: 'cba', name: 'FSU BASEBALL', c: '#c04462', fsu: 'BSB', re: /florida state|fsu|seminoles|noles/i }
  ];
  var OURS = { 'nhl:7': 1, 'nhl:20': 1, 'nfl:27': 1, 'mlb:30': 1, 'cfb:52': 1, 'cbb:52': 1, 'cba:52': 1 };

  function teamNews(t) {
    return K().cached('tnews:' + t.p + t.id, 10, function () {
      return K().getJSON(api(t.p + '/news?team=' + t.id + '&limit=25')).then(function (j) {
        var seen = {}, out = [];
        (j.articles || []).forEach(function (a) {
          var tags = (a.categories || []).filter(function (c) { return c.type === 'team'; }).map(function (c) { return String(c.teamId); });
          var mine = tags.indexOf(t.id) >= 0 || (t.fsu && t.re.test(a.headline || ''));
          if (!mine || !a.headline || seen[a.headline]) return;
          if (!t.fsu && tags.length > 4 && !t.re.test(a.headline)) return; /* offseason: skip league-wide stories */
          if (t.fsu && !t.re.test(a.headline) && tags.length > 3) return;
          seen[a.headline] = 1;
          out.push({ h: a.headline, w: tags.length || 99 });
        });
        out.sort(function (a, b) { return a.w - b.w; });
        return out.slice(0, 5).map(function (x) { return x.h; });
      });
    }).then(function (d) { return d || []; });
  }
  function nextGame(t) {
    return K().cached('sched:' + t.p + t.id, 60, function () {
      return K().getJSON(api(t.p + '/teams/' + t.id + '/schedule')).then(function (j) {
        var now = Date.now(), best = null;
        (j.events || []).forEach(function (e) {
          var ms = Date.parse(e.date);
          if (ms > now - 3 * 3600000 && (!best || ms < best.t)) best = { t: ms, n: e.shortName || e.name || '' };
        });
        return best;
      });
    });
  }

  function ourTeams() {
    var jobs = TEAMS.map(function (t) {
      return Promise.all([safe(teamNews(t), []), safe(nextGame(t), null)]).then(function (r) { return { t: t, news: r[0], next: r[1] }; });
    });
    return Promise.all(jobs).then(function (rows) {
      function card(r, n, clamp) {
        var nx = r.next ? 'NEXT: ' + esc(r.next.n) + ' \u00b7 ' + dayWord(r.next.t) + ' ' + clock(r.next.t) : '';
        var hs = r.news.slice(0, n).map(function (h) { return '<div class="tm-h" style="-webkit-line-clamp:' + clamp + '">' + esc(h) + '</div>'; }).join('') ||
          '<div class="tm-h tm-none">No new headlines right now</div>';
        return '<div class="tm-c" style="--cc:' + r.t.c + '"><div class="tm-n">' + r.t.name + '</div><div class="tm-nx">' + nx + '</div>' + hs + '</div>';
      }
      var pro = rows.slice(0, 4), fsu = rows.slice(4).filter(function (r) { return r.news.length; });
      var out = [{
        section: 3, seconds: secs('ourteams', 22),
        html: shell('tm', 'OUR TEAMS', 'CANES \u00b7 BOLTS \u00b7 BUCS \u00b7 RAYS', '<div class="tm-grid" style="grid-template-columns:repeat(4,1fr)">' +
          pro.map(function (r) { return card(r, 3, 4); }).join('') + '</div>', 3)
      }];
      if (fsu.some(function (r) { return r.news.length; })) {
        out.push({
          section: 3, seconds: secs('ourteams', 22),
          html: shell('tm fs', 'GO NOLES', 'FLORIDA STATE SEMINOLES', '<div class="tm-grid" style="grid-template-columns:repeat(' + fsu.length + ',1fr)">' +
            fsu.map(function (r) { return card(r, 4, 3); }).join('') + '</div>', 3)
        });
      }
      return out;
    });
  }

  /* ---- games today: On TV + Scoreboard ---- */
  var BOARDS = [
    { k: 'nfl', p: 'football/nfl', l: 'NFL' },
    { k: 'cfb', p: 'football/college-football', q: '&groups=80&limit=200', l: 'CFB', col: 1 },
    { k: 'nba', p: 'basketball/nba', l: 'NBA' },
    { k: 'cbb', p: 'basketball/mens-college-basketball', q: '&groups=50&limit=300', l: 'CBB', col: 1 },
    { k: 'nhl', p: 'hockey/nhl', l: 'NHL' },
    { k: 'mlb', p: 'baseball/mlb', l: 'MLB' },
    { k: 'cba', p: 'baseball/college-baseball', l: 'CBA', col: 1 },
    { k: 'epl', p: 'soccer/eng.1', l: 'EPL' },
    { k: 'mls', p: 'soccer/usa.1', l: 'MLS' },
    { k: 'ucl', p: 'soccer/uefa.champions', l: 'UCL' }
  ];
  var NAT = /^(ESPN|ESPN2|ESPNU|ESPNEWS|ABC|CBS|CBSSN|NBC|FOX|FS1|FS2|TNT|TBS|truTV|Peacock|Prime Video|Netflix|Apple TV\+?|NFL Network|NBA TV|NHL Network|MLB Network|ACC Network|SECN|SEC Network|Big Ten Network|BTN|USA|Universo|Telemundo|CW)$/i;

  function num(s) { var m = /[+-]?\d+(\.\d+)?/.exec(String(s == null ? '' : s)); return m ? parseFloat(m[0]) : NaN; }
  // Works out how the line moved since it opened. Positive = favorite got stronger / total went up.
  function oddsMove(o, od) {
    var det = String(o.details || ''), ab = det.split(' ')[0], ml = /\s[+-]\d{3,}$/.test(det);
    var sd = ml ? o.moneyline : o.pointSpread, key = ml ? 'odds' : 'line';
    if (ab && det !== 'EVEN' && sd && sd.home && sd.away && sd.home.close && sd.away.close) {
      var ch = num(sd.home.close[key]), ca = num(sd.away.close[key]);
      if (isFinite(ch) && isFinite(ca)) {
        var fv = ch < ca ? sd.home : sd.away;
        if (fv.open && fv.open[key] != null) {
          var oo = num(fv.open[key]), oc = num(fv.close[key]);
          od.op = ab + ' ' + fv.open[key];
          if (isFinite(oo) && isFinite(oc) && (ml ? oo < 0 && oc < 0 : oc < 0)) od.mv = ml ? Math.round((Math.abs(oc) - Math.abs(oo)) * 10) / 10 : Math.round((oo - oc) * 10) / 10;
        }
      }
    }
    var to = o.total && o.total.over && o.total.over.open ? num(o.total.over.open.line) : NaN, tc = Number(o.overUnder);
    if (isFinite(to) && isFinite(tc)) od.tm = Math.round((tc - to) * 10) / 10;
  }
  function arrow(v) { if (typeof v !== 'number' || !v) return ''; return ' <b class="' + (v > 0 ? 'up' : 'dn') + '">' + (v > 0 ? '▲' : '▼') + Math.abs(v) + '</b>'; }
  function parseEvent(b, ev) {
    var c = (ev.competitions || [])[0]; if (!c) return null;
    var st = (ev.status && ev.status.type) || {}, h = null, a = null;
    (c.competitors || []).forEach(function (x) { if (x.homeAway === 'home') h = x; else a = x; });
    if (!h || !a) return null;
    function side(x) {
      var t = x.team || {}, rk = x.curatedRank && x.curatedRank.current;
      return { n: t.shortDisplayName || t.name || '', s: x.score != null ? String(x.score) : '', rk: (rk && rk <= 25) ? rk : 0, ours: OURS[b.k + ':' + t.id] === 1, w: !!x.winner };
    }
    var nets = [];
    (c.broadcasts || []).forEach(function (x) { (x.names || []).forEach(function (n) { if (nets.indexOf(n) < 0 && !/^ESPN\+|ESPN Unlimited/i.test(n)) nets.push(n); }); });
    var o = c.odds && c.odds[0];
    var g = { l: b.l, t: Date.parse(ev.date), st: st.state || 'pre', d: st.shortDetail || st.detail || '', a: side(a), h: side(h), nets: nets, odd: null };
    g.nat = nets.some(function (n) { return NAT.test(n); });
    if (o && (o.details || o.overUnder)) g.odd = { d: o.details || '', ou: o.overUnder || '' };
    if (g.odd) { try { oddsMove(o, g.odd); } catch (e) {} }
    g.ours = g.a.ours || g.h.ours;
    if (b.col && !(g.ours || g.a.rk || g.h.rk || g.nat)) return null;
    return g;
  }
  function loadBoards() {
    var day = ymd(Date.now());
    return K().cached('boards:' + day, 1, function () {
      return Promise.all(BOARDS.map(function (b) {
        return safe(K().getJSON(api(b.p + '/scoreboard?dates=' + day + (b.q || ''))).then(function (j) {
          return (j.events || []).map(function (ev) { return parseEvent(b, ev); }).filter(Boolean);
        }), []);
      })).then(function (l) { return [].concat.apply([], l); });
    }).then(function (d) { return d || []; });
  }

  function team(x) { return (x.rk ? '<b class="rk">' + x.rk + '</b>' : '') + esc(x.n); }
  function oddsText(g) {
    if (!g.odd) return '';
    var t = g.odd.d && g.odd.d !== 'EVEN' ? g.odd.d : (g.odd.d || '');
    return esc(t) + (g.odd.ou ? (t ? ' \u00b7 ' : '') + 'O/U ' + esc(g.odd.ou) : '');
  }
  var DISCLAIM = 'Odds shown for information only. 21+. Problem gambling? Call 1-800-GAMBLER.';

  function tvPages(games) {
    var now = Date.now(), showOdds = S.showOdds !== false;
    var list = games.filter(function (g) { return g.st === 'in' || (g.st === 'pre' && ymd(g.t) === ymd(now)); });
    list.forEach(function (g) { g.rank = (g.ours ? 0 : 4) + (g.nat ? 0 : 2) + (g.st === 'in' ? 0 : 1); });
    list.sort(function (a, b) { return a.rank - b.rank || a.t - b.t; });
    list = list.slice(0, 27).sort(function (a, b) { return a.t - b.t; });
    var pages = [];
    for (var i = 0; i < list.length; i += 9) pages.push(list.slice(i, i + 9));
    return pages.map(function (pg, pi) {
      var rows = pg.map(function (g) {
        var when = g.st === 'in' ? '<span class="live">LIVE</span>' : clock(g.t);
        var mid = team(g.a) + ' <i>' + '@' + '</i> ' + team(g.h);
        if (g.st === 'in') mid += '<em>' + esc(g.a.s) + '-' + esc(g.h.s) + ' \u00b7 ' + esc(g.d) + '</em>';
        return '<div class="tv-r' + (g.ours ? ' me' : '') + (showOdds ? ' od' : '') + '"><div class="tv-t">' + when + '</div><div class="tv-l">' + g.l + '</div><div class="tv-m">' +
          (g.ours ? '<span class="star">\u2605</span>' : '') + mid + '</div><div class="tv-n">' + esc(g.nets.slice(0, 2).join(' / ') || 'Local') + '</div>' +
          (showOdds ? '<div class="tv-o">' + (g.st === 'pre' ? oddsText(g) : '') + '</div>' : '') + '</div>';
      }).join('');
      var sub = pages.length > 1 ? 'PAGE ' + (pi + 1) + ' OF ' + pages.length : parts(now).weekday.toUpperCase();
      return {
        section: 2, seconds: secs('ontv', 20),
        html: shell('tv', 'ON TV TODAY', sub, rows + (showOdds ? '<div class="tv-dis">' + DISCLAIM + '</div>' : ''), 2),
        fresh: function () { return loadBoards().then(function (g) { var p2 = tvPages(g); return p2[pi] ? p2[pi].html : null; }); }
      };
    });
  }

  function scorePages(games) {
    var list = games.filter(function (g) { return g.st === 'in' || g.st === 'post'; });
    list.forEach(function (g) { g.rank = (g.st === 'in' ? 0 : 4) + (g.ours ? 0 : 2) + (g.nat ? 0 : 1); });
    list.sort(function (a, b) { return a.rank - b.rank || b.t - a.t; });
    if (list.length < 3) return [];
    list = list.slice(0, 24);
    var pages = [];
    for (var i = 0; i < list.length; i += 12) pages.push(list.slice(i, i + 12));
    return pages.map(function (pg, pi) {
      var cards = pg.map(function (g) {
        function row(x) { return '<div class="sc-t' + (x.w ? ' w' : '') + '"><span>' + team(x) + '</span><b>' + esc(x.s) + '</b></div>'; }
        return '<div class="sc-c' + (g.st === 'in' ? ' live' : '') + (g.ours ? ' me' : '') + '"><div class="sc-s"><span>' + g.l + (g.ours ? ' \u2605' : '') + '</span><span>' +
          (g.st === 'in' ? '<i class="live">\u25cf</i> ' : '') + esc(g.d) + '</span></div>' + row(g.a) + row(g.h) + '</div>';
      }).join('');
      var live = list.filter(function (g) { return g.st === 'in'; }).length;
      return {
        section: 1, seconds: secs('scoreboard', 20),
        html: shell('sc', 'SCOREBOARD', live ? live + ' LIVE NOW' : 'FINALS', '<div class="sc-grid">' + cards + '</div>', 1),
        fresh: function () { return loadBoards().then(function (g) { var p2 = scorePages(g); return p2[pi] ? p2[pi].html : null; }); }
      };
    });
  }
  function ontv() { return loadBoards().then(tvPages); }
  function scoreboard() { return loadBoards().then(scorePages); }

  /* ---- betting odds page (information only) ---- */
  function oddsPages(games) {
    if (S.showOdds === false) return [];
    var now = Date.now();
    var list = games.filter(function (g) { return g.st === 'pre' && g.t > now - 600000 && ymd(g.t) === ymd(now) && g.odd && (g.odd.d || g.odd.ou); });
    list.forEach(function (g) { g.rank = (g.ours ? 0 : 2) + (g.nat ? 0 : 1); });
    list.sort(function (a, b) { return a.rank - b.rank || a.t - b.t; });
    list = list.slice(0, 24).sort(function (a, b) { return a.t - b.t; });
    var pages = [];
    for (var i = 0; i < list.length; i += 8) pages.push(list.slice(i, i + 8));
    return pages.map(function (pg, pi) {
      var rows = pg.map(function (g) {
        return '<div class="od-r' + (g.ours ? ' me' : '') + '"><div class="od-t">' + clock(g.t) + '</div><div class="od-l">' + g.l + '</div><div class="od-m">' +
          (g.ours ? '<span class="star">★</span>' : '') + team(g.a) + ' <i>@</i> ' + team(g.h) + '</div><div class="od-f">' + esc(g.odd.d || '') + arrow(g.odd.mv) +
          '</div><div class="od-o">' + esc(g.odd.op || '') + '</div><div class="od-u">' + (g.odd.ou ? 'O/U ' + esc(g.odd.ou) : '') + arrow(g.odd.tm) + '</div></div>';
      }).join('');
      var head = '<div class="od-r od-h"><div>START</div><div>LG</div><div>MATCHUP</div><div>FAVORITE</div><div>OPENED</div><div>TOTAL</div></div>';
      var sub = pages.length > 1 ? 'PAGE ' + (pi + 1) + ' OF ' + pages.length : 'TODAY’S LINES';
      return {
        section: 2, seconds: secs('odds', 20),
        html: shell('od', 'BETTING ODDS', sub, head + rows + '<div class="tv-dis">' + DISCLAIM + '</div>', 2),
        fresh: function () { return loadBoards().then(function (g) { var p2 = oddsPages(g); return p2[pi] ? p2[pi].html : null; }); }
      };
    });
  }
  function odds() { return loadBoards().then(oddsPages); }

  /* ---- playoff picture ---- */
  var CUTS = { nfl: [7, 10, 'IN', 'IN THE HUNT'], nba: [6, 10, 'IN', 'PLAY-IN'], nhl: [8, 11, 'IN', 'IN THE HUNT'] };
  function sval(e, n) { var s = e.stats || []; for (var i = 0; i < s.length; i++) if (s[i].name === n) return Number(s[i].value) || 0; return 0; }
  function loadSeeds(key) {
    return K().cached('seeds:' + key, 15, function () {
      return K().getJSON(K().espnUrl('/apis/v2/sports/' + K().LEAGUES[key].path + '/standings?level=3')).then(function (j) {
        return (j.children || []).map(function (c) {
          var es = [];
          (function walk(n) { if (n.standings && n.standings.entries) es = es.concat(n.standings.entries); (n.children || []).forEach(walk); })(c);
          var rows = es.map(function (e) {
            var t = e.team || {}, w = sval(e, 'wins'), l = sval(e, 'losses'), o = sval(e, 'otLosses') || sval(e, 'overtimeLosses'), ti = sval(e, 'ties');
            var r = key === 'nhl' ? w + '-' + l + '-' + o : key === 'nfl' ? w + '-' + l + (ti ? '-' + ti : '') : w + '-' + l;
            return { n: t.shortDisplayName || t.name || '', r: r, seed: sval(e, 'playoffSeed'), k: key === 'nhl' ? sval(e, 'points') : sval(e, 'winPercent') };
          });
          if (!rows.some(function (x) { return x.seed > 0; })) {
            rows.sort(function (a, b) { return b.k - a.k; });
            rows.forEach(function (x, i) { x.seed = i + 1; });
          }
          rows = rows.filter(function (x) { return x.seed > 0; }).sort(function (a, b) { return a.seed - b.seed; });
          return { name: c.name || c.abbreviation || '', rows: rows };
        });
      });
    }).then(function (d) { return d || []; });
  }
  function seedScreen(key, data) {
    var cut = CUTS[key], cols = data.filter(function (c) { return c.rows.length; }).map(function (c) {
      var rows = c.rows.filter(function (x) { return x.seed <= cut[1]; }).map(function (x) {
        var inn = x.seed <= cut[0];
        return (x.seed === cut[0] + 1 ? '<div class="pp-cut">' + cut[3] + '</div>' : '') +
          '<div class="pp-r' + (inn ? ' in' : '') + '"><b>' + x.seed + '</b><span>' + esc(x.n) + '</span><em>' + esc(x.r) + '</em></div>';
      }).join('');
      return '<div class="pp-col"><h2>' + esc(c.name.replace(/ Conference$/, '').toUpperCase()) + '</h2>' + rows + '</div>';
    }).join('');
    if (!cols) return [];
    return [{
      section: 1, seconds: secs('playoffs', 18),
      html: '<div class="screen st pp" data-theme="' + key + '"><div class="band"></div><div class="st-top"><h1>' + K().LEAGUES[key].label + ' PLAYOFF PICTURE</h1><div class="st-right">SEEDS 1-' + cut[0] + ' ARE IN</div></div>' +
        '<div class="pp-body">' + cols + '</div><div class="st-foot">' + K().ticker() + K().dots(1, 4) + '</div></div>'
    }];
  }
  function cfpScreen() {
    if (!K().inSeason('cfb')) return Promise.resolve([]);
    return K().cached('cfp', 30, function () {
      return K().getJSON(K().espnUrl('/apis/site/v2/sports/football/college-football/rankings')).then(function (j) {
        var p = null;
        (j.rankings || []).forEach(function (x) { if (/playoff/i.test(x.name || '')) p = x; });
        return p ? (p.ranks || []).slice(0, 16).map(function (x) { return { n: (x.team && (x.team.nickname ? x.team.location : x.team.name)) || '', r: x.recordSummary || '', i: x.current }; }) : [];
      });
    }).then(function (l) {
      if (!l || !l.length) return [];
      function col(a) {
        return '<div class="pp-col">' + a.map(function (x) {
          var tag = x.i <= 4 ? 'BYE' : x.i <= 12 ? 'IN' : 'NEXT';
          return '<div class="pp-r' + (x.i <= 12 ? ' in' : '') + '"><b>' + x.i + '</b><span>' + esc(x.n) + '</span><em>' + esc(x.r) + ' \u00b7 ' + tag + '</em></div>';
        }).join('') + '</div>';
      }
      return [{
        section: 1, seconds: secs('playoffs', 18),
        html: '<div class="screen st pp" data-theme="cfb"><div class="band"></div><div class="st-top"><h1>CFP RANKINGS</h1><div class="st-right">TOP 12 MAKE THE FIELD</div></div><div class="pp-body">' +
          col(l.slice(0, 8)) + col(l.slice(8, 16)) + '</div><div class="st-foot">' + K().ticker() + K().dots(1, 4) + '</div></div>'
      }];
    });
  }
  function playoffs() {
    var keys = ['nfl', 'nba', 'nhl'].filter(function (k) { return K().inSeason(k); });
    return Promise.all(keys.map(function (k) { return safe(loadSeeds(k).then(function (d) { return seedScreen(k, d); }), []); }).concat([safe(cfpScreen(), [])]))
      .then(function (l) { return [].concat.apply([], l); });
  }

  /* ---- more leagues ---- */
  var MORE = [
    ['PREMIER LEAGUE', 'soccer/eng.1'], ['MLS', 'soccer/usa.1'], ['CHAMPIONS LEAGUE', 'soccer/uefa.champions'], ['LA LIGA', 'soccer/esp.1'],
    ['BUNDESLIGA', 'soccer/ger.1'], ['SERIE A', 'soccer/ita.1'], ['WNBA', 'basketball/wnba'], ['UFC', 'mma/ufc'], ['FORMULA 1', 'racing/f1'],
    ['NASCAR', 'racing/nascar-premier'], ['PGA TOUR', 'golf/pga'], ['TENNIS', 'tennis/atp']
  ];
  function moreLeagues() {
    return Promise.all(MORE.map(function (m) {
      return safe(K().cached('more:' + m[1], 15, function () {
        return K().getJSON(api(m[1] + '/news?limit=5')).then(function (j) { return (j.articles || []).map(function (a) { return a.headline; }).filter(Boolean).slice(0, 3); });
      }).then(function (h) { return { n: m[0], h: h || [] }; }), { n: m[0], h: [] });
    })).then(function (all) {
      var have = all.filter(function (x) { return x.h.length; }), out = [];
      for (var i = 0; i < have.length && out.length < 2; i += 6) {
        var cards = have.slice(i, i + 6).map(function (x) {
          return '<div class="mr-c"><div class="mr-n">' + x.n + '</div>' + x.h.slice(0, 2).map(function (h) { return '<div class="mr-h">' + esc(h) + '</div>'; }).join('') + '</div>';
        }).join('');
        out.push({ section: 3, seconds: secs('more', 22), html: shell('mr', 'AROUND THE SPORTS WORLD', 'MORE LEAGUES', '<div class="mr-grid">' + cards + '</div>', 3) });
      }
      return out;
    });
  }

  /* ---- countdowns ---- */
  function nth(y, m, wd, n) { var d = new Date(Date.UTC(y, m - 1, 1)), c = 0; while (true) { if (d.getUTCDay() === wd && ++c === n) return d.getUTCDate(); d.setUTCDate(d.getUTCDate() + 1); } }
  function lastMon(y, m) { var d = new Date(Date.UTC(y, m, 0)); while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() - 1); return d.getUTCDate(); }
  // Dates that are announced each year. Past ones drop off on their own. Add next year's when they are announced.
  var FIXED = [
    ['SUPER BOWL LXI', 2027, 2, 14], ['DAYTONA 500', 2027, 2, 21], ['SELECTION SUNDAY', 2027, 3, 14], ['MLB OPENING DAY', 2027, 3, 25],
    ['FINAL FOUR', 2027, 4, 3], ['THE MASTERS', 2027, 4, 8], ['NFL DRAFT', 2027, 4, 29], ['KENTUCKY DERBY', 2027, 5, 1], ['INDY 500', 2027, 5, 30],
    ['MLB ALL-STAR GAME', 2027, 7, 13]
  ];
  function bigDates() {
    var p = parts(Date.now()), y = +p.year, out = [];
    [y, y + 1].forEach(function (yy) {
      out.push(['CHRISTMAS', yy, 12, 25], ['NEW YEAR\u2019S EVE', yy, 12, 31], ['ST. PATRICK\u2019S DAY', yy, 3, 17], ['MEMORIAL DAY', yy, 5, lastMon(yy, 5)],
        ['FOURTH OF JULY', yy, 7, 4], ['LABOR DAY', yy, 9, nth(yy, 9, 1, 1)], ['HALLOWEEN', yy, 10, 31], ['THANKSGIVING', yy, 11, nth(yy, 11, 4, 4)]);
    });
    FIXED.forEach(function (f) { out.push(f); });
    (S.countdowns || []).forEach(function (c) {
      var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(c.date || ''); if (m) out.push([String(c.name || '').toUpperCase(), +m[1], +m[2], +m[3]]);
    });
    var t = todayNum();
    return out.map(function (e) { return { n: e[0], days: dayNum(e[1], e[2], e[3]) - t, y: e[1], m: e[2], d: e[3] }; })
      .filter(function (e) { return e.days >= 0; }).sort(function (a, b) { return a.days - b.days; }).slice(0, 6);
  }
  var MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  function left(ms) {
    var s = Math.max(0, Math.floor((ms - Date.now()) / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    return d > 0 ? d + 'D ' + h + 'H' : h > 0 ? h + 'H ' + m + 'M' : m + ' MIN';
  }
  function countdowns() {
    return Promise.all(TEAMS.map(function (t) { return safe(nextGame(t), null).then(function (g) { return { t: t, g: g }; }); })).then(function (rows) {
      var games = rows.filter(function (r) { return r.g; }).sort(function (a, b) { return a.g.t - b.g.t; }).slice(0, 6).map(function (r) {
        return '<div class="cd-g"><div><b>' + r.t.name + '</b><span>' + esc(r.g.n) + ' \u00b7 ' + dayWord(r.g.t) + ' ' + clock(r.g.t) + '</span></div><em class="cdn" data-t="' + r.g.t + '">' + left(r.g.t) + '</em></div>';
      }).join('');
      var big = bigDates().map(function (e) {
        return '<div class="cd-e"><div><b>' + esc(e.n) + '</b><span>' + MON[e.m - 1] + ' ' + e.d + ', ' + e.y + '</span></div><em>' + (e.days === 0 ? 'TODAY' : e.days + (e.days === 1 ? ' DAY' : ' DAYS')) + '</em></div>';
      }).join('');
      if (!games && !big) return [];
      return [{
        section: 2, seconds: secs('countdowns', 22),
        html: shell('cd', 'COUNTDOWNS', 'WHAT\u2019S COMING UP', '<div class="cd-grid"><div class="cd-col"><h2>OUR TEAMS \u00b7 NEXT GAME</h2>' + (games || '<div class="cd-none">No games scheduled</div>') +
          '</div><div class="cd-col"><h2>BIG DATES</h2>' + big + '</div></div>', 2)
      }];
    });
  }
  setInterval(function () {
    var n = document.querySelectorAll('.cdn');
    for (var i = 0; i < n.length; i++) n[i].textContent = left(Number(n[i].getAttribute('data-t')));
  }, 30000);

  /* ---- who wins tonight? (needs S.pollUrl, see worker/worker.js) ---- */
  function poll() {
    var base = (S.pollUrl || '').replace(/\/$/, '');
    if (!base) return Promise.resolve([]);
    return fetch(base + '/poll', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      var total = secs('poll', 20), r = j.record || { all: { w: 0, l: 0 }, week: { w: 0, l: 0 } };
      var rec = '<div class="po-rec"><div><b>BAR\'S RECORD</b><span>ALL TIME</span><em>' + r.all.w + '-' + r.all.l + '</em></div><div><b>&nbsp;</b><span>THIS WEEK</span><em>' + r.week.w + '-' + r.week.l + '</em></div></div>';
      var g = j.game, main;
      if (!g) {
        main = '<div class="po-none">NO GAME TO PICK RIGHT NOW</div>';
      } else {
        var v = j.votes || { a: 0, h: 0 }, t = (v.a || 0) + (v.h || 0), pa = t ? Math.round(100 * v.a / t) : 50, ph = t ? 100 - pa : 50;
        var final = g.st === 'post', st = j.open ? 'VOTING OPEN UNTIL KICKOFF' : final ? 'FINAL' : 'VOTING CLOSED - GAME ON';
        function side(tm, pct, k) {
          var w = final && Number(tm.s) > Number(k === 'a' ? g.h.s : g.a.s);
          return '<div class="po-t' + (w ? ' win' : '') + '"><div class="po-n">' + (tm.rk ? '<small>#' + esc(tm.rk) + '</small> ' : '') + esc(tm.n) + '</div>' +
            (j.open || !final ? '' : '<div class="po-s">' + esc(tm.s) + '</div>') +
            '<div class="po-b"><i style="width:' + (t ? pct : 0) + '%"></i></div><div class="po-p">' + (t ? pct + '%' : '--') + '</div></div>';
        }
        main = '<div class="po-l">' + esc(g.l || '') + ' &middot; ' + st + '</div><div class="po-g">' + side(g.a, pa, 'a') + '<div class="po-at">@</div>' + side(g.h, ph, 'h') + '</div>' +
          '<div class="po-c">' + t + (t === 1 ? ' VOTE' : ' VOTES') + '</div>';
      }
      var qr = '<div class="po-q"><img src="qr.svg" alt=""><div>SCAN TO VOTE</div><small>garagemahalbeers.com/vote.html</small></div>';
      return [{
        section: 2, seconds: total,
        fresh: function () { return poll().then(function (r2) { return r2[0] ? r2[0].html : null; }); },
        html: shell('po', 'WHO WINS TONIGHT?', 'PICK ON YOUR PHONE', '<div class="po-w"><div class="po-main">' + main + rec + '</div>' + qr + '</div>', 2)
      }];
    });
  }

  /* ---- check-in QR (rotates every 30 minutes) and attendee leaderboard (needs S.pollUrl and worker /checkin) ---- */
  function checkin() {
    var base = (S.pollUrl || '').replace(/\/$/, '');
    if (!base || !window.qrcode) return Promise.resolve([]);
    return Promise.all([
      fetch(base + '/checkin/code', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }),
      fetch(base + '/checkin/board', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
    ]).then(function (res) {
      var c = res[0], b = res[1], total = secs('checkin', 22);
      var q = window.qrcode(0, 'M'); q.addData('https://garagemahalbeers.com/checkin.html?c=' + c.code); q.make();
      var svg = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
      var rows = (b.top || []).slice(0, 8).map(function (p, i) {
        return '<div class="ck-r' + (i < 3 ? ' top' : '') + '"><span class="ck-k">' + (i + 1) + '</span><span class="ck-n">' + esc(p.n) + '</span><em>' + p.c + '</em></div>';
      }).join('') || '<div class="ck-none">Be the first on the board!</div>';
      var side = '<div class="ck-q"><div class="ck-svg">' + svg + '</div><div>SCAN TO CHECK IN</div><small>New code every 30 minutes</small></div>';
      var main = '<div class="ck-h">MOST VISITS' + (b.year ? ' IN ' + b.year : '') + '</div>' + rows + '<div class="ck-t">' + (b.tonight || 0) + (b.tonight === 1 ? ' PERSON' : ' PEOPLE') + ' CHECKED IN TONIGHT</div>';
      return [{
        section: 2, seconds: total,
        fresh: function () { return checkin().then(function (r2) { return r2[0] ? r2[0].html : null; }); },
        html: shell('ck', 'CHECK IN', 'SCAN WITH YOUR PHONE', '<div class="ck-w"><div class="ck-main">' + main + '</div>' + side + '</div>', 2)
      }];
    });
  }

  /* ---- trivia of the day ---- */
  function trivia() {
    var bank = window.BAR_TRIVIA || [];
    if (!bank.length) return Promise.resolve([]);
    var slot = Math.floor(Date.now() / 1800000), idx = slot % bank.length, q = bank[idx];
    var pos = (idx * 3 + (idx >> 2)) % 4, opts = q.slice(1, 5).slice(1);
    opts.splice(pos, 0, q[1]);
    var total = secs('trivia', 26), reveal = Math.round(total * 0.6);
    var items = opts.map(function (o, i) {
      var right = i === pos;
      return '<div class="tr-o' + (right ? ' ok' : '') + '" style="' + (right ? 'animation-delay:' + reveal + 's' : '') + '"><b>' + 'ABCD'.charAt(i) + '</b><span>' + esc(o) + '</span></div>';
    }).join('');
    return Promise.resolve([{
      section: 2, seconds: total,
      fresh: function () { return trivia().then(function (r) { return r[0] ? r[0].html : null; }); },
      html: shell('tr', 'TRIVIA TIME', 'NEW QUESTION EVERY 30 MIN', '<div class="tr-q">' + esc(q[0]) + '</div><div class="tr-opts">' + items + '</div><div class="tr-bar"><i style="animation-duration:' + reveal + 's"></i></div>' +
        '<div class="tr-hint">ANSWER REVEALED SOON</div>', 2)
    }]);
  }

  /* ---- 5-day forecast (Cary, NC 27513) ---- */
  var WX = { lat: 35.7915, lon: -78.7811, place: 'CARY, NC 27513' };
  function icon(k) {
    var cl = '<path d="M18 46h27a10 10 0 0 0 1-20 14 14 0 0 0-27 4 8 8 0 0 0-1 16z"/>', sun = '<circle cx="32" cy="32" r="9"/><path d="M32 8v7M32 49v7M8 32h7M49 32h7M15 15l5 5M44 44l5 5M49 15l-5 5M20 44l-5 5"/>';
    var g = {
      sun: sun, cloud: '<g transform="translate(0 -4)">' + cl + '</g>',
      part: '<circle cx="24" cy="24" r="7"/><path d="M24 8v4M8 24h4M12 12l3 3M36 12l-3 3"/><g transform="translate(4 4)">' + cl + '</g>',
      fog: '<path d="M10 22h44M16 32h36M10 42h44M18 52h30"/>',
      rain: '<g transform="translate(0 -8)">' + cl + '</g><path d="M22 46l-3 8M33 46l-3 8M44 46l-3 8"/>',
      snow: '<g transform="translate(0 -8)">' + cl + '</g><path d="M22 48v.1M33 52v.1M44 48v.1M27 56v.1M39 56v.1" stroke-width="5"/>',
      storm: '<g transform="translate(0 -8)">' + cl + '</g><path d="M34 40l-8 10h8l-6 10"/>'
    };
    return '<svg viewBox="0 0 64 64" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + g[k] + '</svg>';
  }
  function wxKind(c) {
    if (c === 0) return ['sun', 'Sunny']; if (c <= 2) return ['part', 'Partly cloudy']; if (c === 3) return ['cloud', 'Cloudy'];
    if (c === 45 || c === 48) return ['fog', 'Fog']; if (c >= 51 && c <= 57) return ['rain', 'Drizzle'];
    if (c >= 61 && c <= 67) return ['rain', 'Rain']; if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['snow', 'Snow'];
    if (c >= 80 && c <= 82) return ['rain', 'Showers']; if (c >= 95) return ['storm', 'Storms']; return ['cloud', 'Cloudy'];
  }
  function forecast() {
    return K().cached('wx', 30, function () {
      return K().getJSON('https://api.open-meteo.com/v1/forecast?latitude=' + WX.lat + '&longitude=' + WX.lon +
        '&current=temperature_2m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=fahrenheit&timezone=' +
        encodeURIComponent(TZ) + '&forecast_days=5');
    }).then(function (j) {
      if (!j || !j.daily) return [];
      var D = j.daily, now = j.current ? Math.round(j.current.temperature_2m) + '\u00b0 NOW' : '';
      var cards = D.time.map(function (t, i) {
        var k = wxKind(D.weather_code[i]), p = t.split('-'), wd = i === 0 ? 'TODAY' :
          new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long' }).format(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]))).toUpperCase();
        return '<div class="wx-d"><div class="wx-w">' + wd + '</div><div class="wx-i">' + icon(k[0]) + '</div><div class="wx-h">' + Math.round(D.temperature_2m_max[i]) + '\u00b0</div><div class="wx-l">' +
          Math.round(D.temperature_2m_min[i]) + '\u00b0</div><div class="wx-k">' + k[1] + '</div><div class="wx-p">' + (D.precipitation_probability_max[i] || 0) + '% chance of rain</div></div>';
      }).join('');
      return [{ section: 2, seconds: secs('forecast', 20), html: shell('wx', '5-DAY FORECAST', WX.place + (now ? ' \u00b7 ' + now : ''), '<div class="wx-grid">' + cards + '</div>', 2) }];
    });
  }

  /* ---- extra ticker items: scores, team news, more leagues, next games ---- */
  function moreHeads(m) {
    return safe(K().cached('more:' + m[1], 15, function () {
      return K().getJSON(api(m[1] + '/news?limit=5')).then(function (j) { return (j.articles || []).map(function (a) { return a.headline; }).filter(Boolean).slice(0, 3); });
    }), []).then(function (h) { return (h || []).slice(0, 2).map(function (x) { return m[0] + ': ' + x; }); });
  }
  function tickerExtra() {
    var jobs = [];
    jobs.push(safe(loadBoards().then(function (gs) {
      var out = [];
      gs.filter(function (g) { return g.st === 'post' || g.st === 'in'; }).forEach(function (g) {
        out.push(g.l + (g.st === 'in' ? ' LIVE: ' : ' FINAL: ') + g.a.n + ' ' + g.a.s + ', ' + g.h.n + ' ' + g.h.s + (g.st === 'in' && g.d ? ' (' + g.d + ')' : ''));
      });
      return out.slice(0, 24);
    }), []));
    TEAMS.forEach(function (t) {
      jobs.push(safe(teamNews(t), []).then(function (l) { return (l || []).slice(0, 2).map(function (h) { return t.name + ': ' + h; }); }));
    });
    MORE.forEach(function (m) { jobs.push(moreHeads(m)); });
    TEAMS.slice(0, 4).forEach(function (t) {
      jobs.push(safe(nextGame(t), null).then(function (g) {
        return g && g.t - Date.now() < 2 * 86400000 ? ['NEXT UP · ' + t.name + ': ' + g.n + ' ' + dayWord(g.t) + ' ' + clock(g.t)] : [];
      }));
    });
    return Promise.all(jobs).then(function (l) {
      var all = [].concat.apply([], l), seen = {}, out = [];
      all.forEach(function (x) { if (x && !seen[x]) { seen[x] = 1; out.push(x); } });
      for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }
      return out.slice(0, 48);
    });
  }

  /* ---- Derby de Mayo party: shows from 30 days before the Kentucky Derby until the day of it ---- */
  // The Derby's real, announced dates [month, day]. Add each year's date once Churchill Downs confirms it.
  // A year that is not listed here simply shows no party screen.
  var DERBY = { 2027: [5, 1], 2028: [5, 6] };
  var DM_FLAGS = (function () {
    var cols = ['#c4122f', '#e6c15a', '#1f9d9a', '#e86a92'], o = '<path d="M0 12Q960 30 1920 12" fill="none" stroke="#e6c15a" stroke-width="4"/>', i, h = ' fill="#fff" fill-opacity=".38"/>';
    for (i = 0; i < 12; i++) {
      o += '<g transform="translate(' + (15 + i * 158) + ',0)"><path d="M0 20H140V104l-17.5 16-17.5-16-17.5 16-17.5-16-17.5 16-17.5-16-17.5 16-17.5-16Z" fill="' + cols[i % 4] + '"/>' +
        '<circle cx="70" cy="48" r="13"' + h + '<path d="M70 68l11 11-11 11-11-11Z"' + h + '<circle cx="28" cy="40" r="5"' + h + '<circle cx="112" cy="40" r="5"' + h +
        '<circle cx="28" cy="86" r="5"' + h + '<circle cx="112" cy="86" r="5"' + h + '</g>';
    }
    return o;
  })();
  var DM_ROSE = '<g><circle r="62" fill="#9e0f26"/><circle r="50" cx="-3" fill="#c4122f"/><circle r="38" cx="2" cy="-2" fill="#a50f27"/><circle r="27" cx="-2" cy="2" fill="#d62644"/><circle r="15" fill="#8f0c20"/>' +
    '<path d="M-40 -8a42 42 0 0 1 40-34M12 38a30 30 0 0 1-34-10M-14-14a18 18 0 0 1 28 4" fill="none" stroke="#f27b8e" stroke-width="4" stroke-linecap="round"/></g>';
  var DM_LEAF = '<ellipse rx="70" ry="24" fill="#2f7a4f"/><path d="M-60 0H60" stroke="#1d5638" stroke-width="3"/>';
  var DM_ROSES = '<svg class="dm-roses" width="400" height="300" viewBox="-200 -150 400 300"><g transform="translate(-60 40) rotate(-35)">' + DM_LEAF + '</g><g transform="translate(70 60) rotate(30)">' + DM_LEAF +
    '</g><g transform="translate(10 -10) rotate(-80)">' + DM_LEAF + '</g><g transform="translate(-70 10) scale(.95)">' + DM_ROSE + '</g><g transform="translate(60 30) scale(.8)">' + DM_ROSE +
    '</g><g transform="translate(-5 -55) scale(.7)">' + DM_ROSE + '</g></svg>';
  function ordinal(n) { var s = ['TH', 'ST', 'ND', 'RD'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function derby() {
    var D = S.derby || {}, y = +parts(Date.now()).year, dd = DERBY[y];
    if (!dd) return [];
    var days = dayNum(y, dd[0], dd[1]) - todayNum();
    if (days < 0 || days > (D.daysBefore || 30)) return [];
    var WD = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    var wd = WD[new Date(Date.UTC(y, dd[0] - 1, dd[1])).getUTCDay()], tm = D.time || '3:30 PM', pl = D.place || 'CARY, NC';
    var big = days > 0 ? String(days) : 'TODAY', sz = days > 0 ? (big.length > 2 ? 190 : 250) : 130;
    var unit = days > 1 ? 'DAYS TO GO' : days === 1 ? 'DAY TO GO' : 'SEE YOU THERE';
    return [{
      section: 2, seconds: secs('derby', 22),
      html: '<div class="screen x dm"><svg class="dm-flags" width="1920" height="130" viewBox="0 0 1920 130">' + DM_FLAGS + '</svg><div class="dm-main"><div class="dm-l">' +
        '<div class="dm-k"><svg width="56" height="60" viewBox="0 0 80 84"><path d="M14 8V44a26 26 0 0 0 52 0V8" fill="none" stroke="#e6c15a" stroke-width="11" stroke-linecap="round"/><circle cx="14" cy="26" r="3" fill="#0f2b1e"/><circle cx="66" cy="26" r="3" fill="#0f2b1e"/></svg>THE ' + ordinal(y - ((D.first || 2023) - 1)) + ' ANNUAL</div>' +
        '<h1 class="dm-t1">DERBY</h1><div class="dm-t2">De Mayo</div><div class="dm-s">JOIN US FOR A KENTUCKY DERBY &amp; CINCO DE MAYO CELEBRATION</div>' +
        '<div class="dm-d"><div><span>' + wd + '</span><b>' + MON[dd[0] - 1] + ' ' + dd[1] + '</b></div><i></i><div><span>STARTS AT</span><b>' + esc(tm.toUpperCase()) + '</b></div></div>' +
        '<div class="dm-p"><svg width="34" height="44" viewBox="0 0 34 44"><path d="M17 3C9 3 3 9 3 17c0 11 14 24 14 24s14-13 14-24C31 9 25 3 17 3Z" fill="none" stroke="#e6c15a" stroke-width="4"/><circle cx="17" cy="17" r="5" fill="#e6c15a"/></svg>' + esc(pl) + '</div></div>' +
        '<div class="dm-r"><div class="dm-med"><span>COUNTDOWN</span><b style="font-size:' + sz + 'px">' + big + '</b><em>' + unit + '</em></div>' + DM_ROSES + '</div></div><div class="dm-stripe"></div>' + foot(2) + '</div>'
    }];
  }

  var BUILD = { derby: derby, ourteams: ourTeams, ontv: ontv, odds: odds, poll: poll, checkin: checkin, scoreboard: scoreboard, playoffs: playoffs, more: moreLeagues, countdowns: countdowns, trivia: trivia, forecast: forecast };
  window.BAR_EXTRA = {
    has: function (id) { return !!BUILD[id]; },
    build: function (id) { return safe(BUILD[id](), []); },
    tickerExtra: function () { return Promise.resolve().then(function () { return tickerExtra(); }).catch(function () { return []; }); },
    _t: { parseEvent: parseEvent, tvPages: tvPages, scorePages: scorePages, bigDates: bigDates, trivia: trivia, seedScreen: seedScreen }
  };
})();
