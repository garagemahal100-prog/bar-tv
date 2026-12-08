/* Garage Mahal MOBILE page: shared helpers + landing page logic. Reads settings.js (same file the TV uses). */
(function () {
  'use strict';
  var S = window.BAR_SETTINGS || {};
  var TZ = S.timezone || 'America/New_York';
  var M = window.M = { S: S, TZ: TZ };

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  M.esc = esc;

  function withTimeout(p, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error('timeout')); }, ms);
      p.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }
  // Loads data, keeps a saved copy for a few minutes, falls back to the saved copy if the network fails.
  M.cached = function (key, ttlMin, loader) {
    var k = 'barm:' + key, now = Date.now(), c = null;
    try { c = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { c = null; }
    if (c && now - c.t < ttlMin * 60000) return Promise.resolve(c.d);
    return withTimeout(loader(), 12000).then(function (d) {
      try { localStorage.setItem(k, JSON.stringify({ t: now, d: d })); } catch (e) { /* storage full */ }
      return d;
    }).catch(function () { return c ? c.d : null; });
  };
  M.getJSON = function (url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  };
  M.safe = function (p, d) { return Promise.resolve(p).catch(function () { return d; }); };
  M.espn = function (path) {
    var base = S.workerUrl ? S.workerUrl.replace(/\/$/, '') + '/espn' : 'https://site.api.espn.com';
    return base + path;
  };
  M.api = function (path) { return M.espn('/apis/site/v2/sports/' + path); };

  function parts(ms) {
    var o = {};
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(ms)).forEach(function (p) { o[p.type] = p.value; });
    return o;
  }
  M.parts = parts;
  M.ymd = function (ms) { var p = parts(ms); return p.year + p.month + p.day; };
  M.iso = function (ms) { var p = parts(ms); return p.year + '-' + p.month + '-' + p.day; };
  M.clock = function (ms) {
    return new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(ms)).replace(' ', ' ');
  };
  function dayNum(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 86400000); }
  M.dayWord = function (ms) {
    var p = parts(ms), q = parts(Date.now());
    var n = dayNum(+p.year, +p.month, +p.day) - dayNum(+q.year, +q.month, +q.day);
    if (n === 0) return 'TODAY';
    if (n === 1) return 'TOMORROW';
    return new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(ms)).toUpperCase().replace(',', '');
  };
  M.month = function () {
    try { return Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'numeric' }).format(new Date())); } catch (e) { return new Date().getMonth() + 1; }
  };
  M.inSeason = function (key) {
    if (S.showAlways) return true;
    var months = (S.seasons || {})[key];
    if (!months) return true;
    return months.indexOf(M.month()) !== -1;
  };

  /* ---------------- events (same sources as the TV) ---------------- */
  var DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  var MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  function prettyTime(hhmm) {
    if (!hhmm) return 'All day';
    var p = hhmm.split(':'), h = +p[0], m = p[1], ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + m + ' ' + ap;
  }
  function workerEvents() {
    var evBase = S.workerUrl || S.pollUrl;
    if (!evBase) return Promise.resolve([]);
    return M.cached('m-wevents', 2, function () {
      return M.getJSON(evBase.replace(/\/$/, '') + '/events').then(function (j) { return j.events || []; });
    }).then(function (d) { return d || []; });
  }
  function sgEvents() {
    if (!S.seatgeekId) return Promise.resolve([]);
    return M.cached('m-sgevents', 30, function () {
      var now = new Date(), end = new Date(now.getTime() + 28 * 86400000);
      function ymd(d) { return d.toISOString().slice(0, 10); }
      var url = 'https://api.seatgeek.com/2/events?client_id=' + encodeURIComponent(S.seatgeekId) +
        '&lat=' + (S.eventLat || 35.79) + '&lon=' + (S.eventLon || -78.78) + '&range=' + (S.eventMiles || 30) + 'mi' +
        '&datetime_utc.gte=' + ymd(now) + '&datetime_utc.lte=' + ymd(end) + '&sort=score.desc&per_page=100';
      return M.getJSON(url).then(function (j) {
        var seen = {}, out = [];
        (j.events || []).forEach(function (e) {
          var tx = (e.taxonomies || []).map(function (t) { return t.name; }).join(' ') + ' ' + (e.type || '');
          var title = String(e.short_title || e.title || '');
          if (!title || !e.datetime_local || seen[title] || /sports|nhl|nfl|nba|mlb|ncaa|minor|soccer|parking/i.test(tx)) return;
          seen[title] = 1;
          out.push({ date: e.datetime_local.slice(0, 10), time: e.time_tbd ? '' : e.datetime_local.slice(11, 16), title: title, place: e.venue && e.venue.name ? e.venue.name : '', source: 'sg', url: e.url || '' });
        });
        return out.slice(0, 20);
      });
    }).then(function (d) { return d || []; });
  }
  M.events = function () {
    return Promise.all([M.safe(workerEvents(), []), M.safe(sgEvents(), [])]).then(function (r) {
      var today = M.iso(Date.now());
      var all = (r[0] || []).concat(r[1] || []).filter(function (e) { return e.date >= today; });
      all.sort(function (a, b) { return (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1; });
      return all;
    });
  };
  function eventCard(ev) {
    var d = new Date(ev.date + 'T12:00:00');
    var meta = (ev.source === 'bar' ? '<em>AT THE BAR</em>' : '') + esc(prettyTime(ev.time)) + (ev.place ? ' · ' + esc(ev.place) : '');
    var inner = '<div class="d"><b>' + DAYS[d.getDay()] + '</b><i>' + MONTHS[d.getMonth()] + ' ' + d.getDate() + '</i></div>' +
      '<div class="x"><div class="t">' + esc(ev.title) + '</div><div class="m">' + meta + '</div></div>' + (ev.url ? '<span class="go">›</span>' : '');
    var cls = 'ev' + (ev.source === 'bar' ? ' bar' : '');
    return ev.url ? '<a class="' + cls + '" href="' + esc(ev.url) + '" target="_blank" rel="noopener">' + inner + '</a>' : '<div class="' + cls + '">' + inner + '</div>';
  }
  var SG_CREDIT = '<div class="credit">LOCAL EVENTS FROM <a href="https://seatgeek.com" target="_blank" rel="noopener">SEATGEEK</a></div>';

  /* ---------------- sports data (same ESPN feeds as the TV) ---------------- */
  var OURS = { 'nhl:7': 1, 'nhl:20': 1, 'nfl:27': 1, 'mlb:30': 1, 'cfb:52': 1, 'cbb:52': 1, 'cba:52': 1 };
  var BOARDS = [
    { k: 'nfl', p: 'football/nfl', l: 'NFL' },
    { k: 'cfb', p: 'football/college-football', q: '&groups=80&limit=200', l: 'COLLEGE FOOTBALL', col: 1 },
    { k: 'nba', p: 'basketball/nba', l: 'NBA' },
    { k: 'cbb', p: 'basketball/mens-college-basketball', q: '&groups=50&limit=300', l: 'COLLEGE BASKETBALL', col: 1 },
    { k: 'nhl', p: 'hockey/nhl', l: 'NHL' },
    { k: 'mlb', p: 'baseball/mlb', l: 'MLB' },
    { k: 'cba', p: 'baseball/college-baseball', l: 'COLLEGE BASEBALL', col: 1 },
    { k: 'epl', p: 'soccer/eng.1', l: 'PREMIER LEAGUE' },
    { k: 'mls', p: 'soccer/usa.1', l: 'MLS' },
    { k: 'ucl', p: 'soccer/uefa.champions', l: 'CHAMPIONS LEAGUE' }
  ];
  var NAT = /^(ESPN|ESPN2|ESPNU|ESPNEWS|ABC|CBS|CBSSN|NBC|FOX|FS1|FS2|TNT|TBS|truTV|Peacock|Prime Video|Netflix|Apple TV\+?|NFL Network|NBA TV|NHL Network|MLB Network|ACC Network|SECN|SEC Network|Big Ten Network|BTN|USA|Universo|Telemundo|CW)$/i;
  function parseGame(b, ev) {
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
    var g = { k: b.k, l: b.l, t: Date.parse(ev.date), st: st.state || 'pre', d: st.shortDetail || st.detail || '', a: side(a), h: side(h), nets: nets, odd: '' };
    g.nat = nets.some(function (n) { return NAT.test(n); });
    if (o && (o.details || o.overUnder)) g.odd = (o.details ? o.details : '') + (o.overUnder ? (o.details ? ' · ' : '') + 'O/U ' + o.overUnder : '');
    g.ours = g.a.ours || g.h.ours;
    if (b.col && !(g.ours || g.a.rk || g.h.rk || g.nat)) return null;
    return g;
  }
  function loadGames() {
    var day = M.ymd(Date.now());
    return M.cached('m-boards:' + day, 1, function () {
      return Promise.all(BOARDS.map(function (b) {
        return M.safe(M.getJSON(M.api(b.p + '/scoreboard?dates=' + day + (b.q || ''))).then(function (j) {
          return (j.events || []).map(function (ev) { return parseGame(b, ev); }).filter(Boolean);
        }), []);
      })).then(function (l) { return [].concat.apply([], l); });
    }).then(function (d) { return d || []; });
  }
  function gameCard(g) {
    function row(x) {
      return '<div class="r' + (x.w ? ' w' : '') + '"><span>' + (x.rk ? '<b class="rk">' + x.rk + '</b>' : '') + esc(x.n) + '</span><span class="sc">' + esc(x.s) + '</span></div>';
    }
    var nets = g.nets.length ? ' · ' + esc(g.nets.slice(0, 3).join(', ')) : '';
    var line;
    if (g.st === 'in') line = '<span class="live">LIVE</span> ' + esc(g.d) + nets;
    else if (g.st === 'post') line = esc(g.d || 'Final');
    else line = esc(M.clock(g.t)) + nets;
    var od = (S.showOdds !== false && g.odd && g.st === 'pre') ? '<div class="st od">' + esc(g.odd) + '</div>' : '';
    return '<div class="g' + (g.ours ? ' ours' : '') + '">' + row(g.a) + row(g.h) + '<div class="st">' + line + '</div>' + od + '</div>';
  }
  function renderGames(games) {
    if (!games.length) return '<div class="empty">No games on the board today.<br>Check back tomorrow.</div>';
    var html = '';
    BOARDS.forEach(function (b) {
      var list = games.filter(function (g) { return g.k === b.k; });
      if (!list.length) return;
      list.sort(function (x, y) {
        if (x.ours !== y.ours) return x.ours ? -1 : 1;
        var lx = x.st === 'in' ? 0 : 1, ly = y.st === 'in' ? 0 : 1;
        if (lx !== ly) return lx - ly;
        return x.t - y.t;
      });
      html += '<div class="lg-h">' + b.l + '</div>' + list.map(gameCard).join('');
    });
    return html;
  }

  /* standings */
  var LEAGUES = { nfl: ['NFL', 'football/nfl', '27'], nba: ['NBA', 'basketball/nba', ''], nhl: ['NHL', 'hockey/nhl', '7,20'], mlb: ['MLB', 'baseball/mlb', '30'], cfb: ['COLLEGE FB', 'football/college-football', '52'], cbb: ['COLLEGE BB', 'basketball/mens-college-basketball', '52'] };
  var CUTS = { nfl: [7, 10, 'IN THE HUNT'], nba: [6, 10, 'PLAY-IN'], nhl: [8, 11, 'IN THE HUNT'] };
  function stat(e, n) { var s = e.stats || []; for (var i = 0; i < s.length; i++) if (s[i].name === n) return s[i]; return null; }
  function sv(e, n) { var s = stat(e, n); return s ? (Number(s.value) || 0) : 0; }
  function sd(e, n) { var s = stat(e, n); return s ? String(s.displayValue || '') : ''; }
  function recordOf(e, key) {
    var w = sv(e, 'wins'), l = sv(e, 'losses');
    if (key === 'cfb' || key === 'cbb') return sd(e, 'overall') || (w + '-' + l);
    if (key === 'nhl') return w + '-' + l + '-' + (sv(e, 'otLosses') || sv(e, 'overtimeLosses'));
    if (key === 'nfl') { var t = sv(e, 'ties'); return w + '-' + l + (t ? '-' + t : ''); }
    return w + '-' + l;
  }
  function loadStandings(key) {
    return M.cached('m-stand:' + key, 15, function () {
      return M.getJSON(M.espn('/apis/v2/sports/' + LEAGUES[key][1] + '/standings?level=3')).then(function (j) {
        var groups = [];
        (function walk(n, path) {
          if (n.standings && n.standings.entries && n.standings.entries.length) {
            var rows = n.standings.entries.map(function (e) {
              var t = e.team || {};
              return { id: String(t.id || ''), n: t.shortDisplayName || t.name || '', r: recordOf(e, key), pts: key === 'nhl' ? sv(e, 'points') : 0,
                seed: sv(e, 'playoffSeed'), k: key === 'nhl' ? sv(e, 'points') : sv(e, 'winPercent'), cf: key === 'cfb' || key === 'cbb' ? sd(e, 'vs. Conf.') : '' };
            });
            groups.push({ conf: path[0] || n.name || '', div: path.length > 1 ? path[path.length - 1] : '', rows: rows });
          }
          (n.children || []).forEach(function (c) { walk(c, path.concat([c.name || ''])); });
        })(j, []);
        return groups;
      });
    }).then(function (d) { return d || []; });
  }
  function shortName(s) {
    return String(s || '').replace(/ Division/i, '').replace(/American League/i, 'AL').replace(/National League/i, 'NL')
      .replace(/ern Conference/i, '').replace(/ Football Conference/i, '').replace(/ Conference/i, '').toUpperCase();
  }
  function isMine(key, id) {
    var ids = (LEAGUES[key][2] || '').split(',');
    return ids.indexOf(String(id)) >= 0;
  }
  function renderStandings(key, groups, pick) {
    var college = key === 'cfb' || key === 'cbb';
    var html = '';
    if (college) {
      var names = groups.map(function (g) { return g.conf; });
      var cur = pick && names.indexOf(pick) >= 0 ? pick : (names.indexOf('Atlantic Coast Conference') >= 0 ? 'Atlantic Coast Conference' : names[0]);
      html += '<select class="sel" id="conf-pick" aria-label="Conference">' + names.map(function (n) { return '<option value="' + esc(n) + '"' + (n === cur ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>';
      groups.filter(function (g) { return g.conf === cur; }).forEach(function (g) {
        html += '<div class="dv"><h3>' + esc(shortName(g.conf)) + '</h3>' + g.rows.map(function (r, i) {
          return '<div class="row' + (isMine(key, r.id) ? ' ours' : '') + '"><span class="i">' + (i + 1) + '</span><span class="nm">' + esc(r.n) + '</span><span class="v">' + esc(r.cf ? r.r + ' · ' + r.cf : r.r) + '</span></div>';
        }).join('') + '</div>';
      });
      return html || '<div class="empty">Standings aren’t available right now.</div>';
    }
    var lastConf = null;
    groups.forEach(function (g) {
      if (g.conf !== lastConf) { html += '<div class="lg-h">' + esc(shortName(g.conf)) + '</div>'; lastConf = g.conf; }
      var rows = g.rows.slice().sort(function (a, b) { return key === 'nhl' ? (b.pts - a.pts) : (b.k - a.k); });
      html += '<div class="dv"><h3>' + esc(shortName(g.div || g.conf)) + '</h3>' + rows.map(function (r, i) {
        return '<div class="row' + (isMine(key, r.id) ? ' ours' : '') + '"><span class="i">' + (i + 1) + '</span><span class="nm">' + esc(r.n) + '</span><span class="v">' + esc(r.r) + (key === 'nhl' ? ' · ' + r.pts + ' PTS' : '') + '</span></div>';
      }).join('') + '</div>';
    });
    return html || '<div class="empty">Standings aren’t available right now.</div>';
  }
  function renderSeeds(key, groups) {
    var cut = CUTS[key], byConf = {}, order = [];
    groups.forEach(function (g) { if (!byConf[g.conf]) { byConf[g.conf] = []; order.push(g.conf); } byConf[g.conf] = byConf[g.conf].concat(g.rows); });
    var html = '';
    order.forEach(function (cn) {
      var rows = byConf[cn];
      if (!rows.some(function (x) { return x.seed > 0; })) {
        rows.sort(function (a, b) { return b.k - a.k; });
        rows.forEach(function (x, i) { x.seed = i + 1; });
      }
      rows = rows.filter(function (x) { return x.seed > 0 && x.seed <= cut[1]; }).sort(function (a, b) { return a.seed - b.seed; });
      html += '<div class="dv"><h3>' + esc(shortName(cn)) + '</h3>' + rows.map(function (x) {
        var inn = x.seed <= cut[0];
        return (x.seed === cut[0] + 1 ? '<div class="cut">' + cut[2] + '</div>' : '') +
          '<div class="row' + (inn ? ' in' : '') + (isMine(key, x.id) ? ' ours' : '') + '"><span class="i">' + x.seed + '</span><span class="nm">' + esc(x.n) + '</span><span class="v">' + esc(x.r) + '</span></div>';
      }).join('') + '</div>';
    });
    return html || '<div class="empty">Playoff picture isn’t available right now.</div>';
  }

  /* more leagues */
  var MORE = [
    ['PREMIER LEAGUE', 'soccer/eng.1'], ['MLS', 'soccer/usa.1'], ['CHAMPIONS LEAGUE', 'soccer/uefa.champions'], ['LA LIGA', 'soccer/esp.1'],
    ['BUNDESLIGA', 'soccer/ger.1'], ['SERIE A', 'soccer/ita.1'], ['WNBA', 'basketball/wnba'], ['UFC', 'mma/ufc'], ['FORMULA 1', 'racing/f1'],
    ['NASCAR', 'racing/nascar-premier'], ['PGA TOUR', 'golf/pga'], ['TENNIS', 'tennis/atp']
  ];
  function loadMore() {
    return Promise.all(MORE.map(function (m) {
      return M.safe(M.cached('m-more:' + m[1], 15, function () {
        return M.getJSON(M.api(m[1] + '/news?limit=5')).then(function (j) {
          return (j.articles || []).filter(function (a) { return a.headline; }).slice(0, 3).map(function (a) {
            return { h: a.headline, u: a.links && a.links.web && a.links.web.href || '' };
          });
        });
      }).then(function (h) { return { n: m[0], h: h || [] }; }), { n: m[0], h: [] });
    }));
  }
  function renderMore(all) {
    var html = '';
    all.forEach(function (x) {
      x.h.forEach(function (a) {
        html += (a.u ? '<a class="news" href="' + esc(a.u) + '" target="_blank" rel="noopener">' : '<div class="news">') + '<small>' + esc(x.n) + '</small>' + esc(a.h) + (a.u ? '</a>' : '</div>');
      });
    });
    return html || '<div class="empty">No headlines right now.</div>';
  }

  /* ---------------- landing page ---------------- */
  function $(id) { return document.getElementById(id); }
  function spin() { return '<span class="spin" aria-label="Loading"></span>'; }
  var loaded = {}, sportsView = 'today', stdKey = '', confPick = '';

  function liveTaps() {
    if (!S.pollUrl) return Promise.resolve(null);
    return M.cached('m-taps', 1, function () {
      return M.getJSON(S.pollUrl.replace(/\/$/, '') + '/taps').then(function (j) { return j.taps || null; });
    }).then(function (d) { return d && d.length ? d : null; }, function () { return null; });
  }
  function tapLine(t) {
    if (!('abv' in t)) return t.style || '';
    return [t.style, (t.abv !== null && t.abv !== '' && t.abv !== undefined) ? t.abv + '% ABV' : '', (t.ibu !== null && t.ibu !== '' && t.ibu !== undefined) ? t.ibu + ' IBU' : ''].filter(Boolean).join(' · ');
  }
  function tapsHtml(list) {
    var taps = (list || S.taps || []).filter(function (t) { return t && t.name; }).slice(0, 6);
    if (!taps.length) return '<div class="chalk"><h2>On Tap</h2><div class="empty" style="color:#c9c6b4">Ask your bartender what’s pouring.</div></div>';
    return '<div class="chalk"><h2>On Tap</h2>' + taps.map(function (t, i) {
      var kicked = t.status === 'kicked', line = tapLine(t);
      var tag = t.status ? '<span style="margin-left:8px;font-weight:700;letter-spacing:.08em;color:' + (kicked ? '#ff7b7b' : '#8fe3a3') + '">' + (kicked ? 'KICKED' : 'FLOWING') + '</span>' : '';
      return '<div class="tap"' + (kicked ? ' style="opacity:.55"' : '') + '><div class="n">' + (i + 1) + '</div><div><div class="b">' + esc(t.name) + '</div>' + ((line || tag) ? '<div class="s">' + esc(line) + tag + '</div>' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  function loadTonight() {
    var el = $('p-tonight');
    el.innerHTML = tapsHtml() + '<div id="tn-ev"></div>';
    var box = $('tn-ev');
    box.innerHTML = spin();
    liveTaps().then(function (lt) { if (lt) { var cs = el.querySelector('.chalk'); if (cs) cs.outerHTML = tapsHtml(lt); } });
    M.events().then(function (list) {
      var today = M.iso(Date.now());
      var tn = list.filter(function (e) { return e.date === today; });
      var html = '<div class="sec-t">TONIGHT</div>';
      if (tn.length) html += '<div class="evs">' + tn.map(eventCard).join('') + '</div>' + (tn.some(function (e) { return e.source === 'sg'; }) ? SG_CREDIT : '');
      else html += '<div class="empty">Nothing special on the calendar tonight.<br>Pull up a stool.</div>';
      box.innerHTML = html;
    });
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
  function loadEvents() {
    var el = $('p-events');
    el.innerHTML = '<div class="evs"><h2>Events Nearby</h2><div id="ev-list">' + spin() + '</div></div><div id="ev-credit"></div>';
    M.events().then(function (list) {
      list = pickEvents(list, 16);
      $('ev-list').innerHTML = list.length ? list.map(eventCard).join('') : '<div class="empty" style="color:#7d89a8">No events to show right now.<br>Check back soon.</div>';
      if (list.some(function (e) { return e.source === 'sg'; })) $('ev-credit').innerHTML = SG_CREDIT;
    });
  }
  function stdKeys() {
    var ks = ['nfl', 'nba', 'nhl', 'mlb', 'cfb', 'cbb'].filter(function (k) { return M.inSeason(k); });
    return ks.length ? ks : ['nfl', 'nba', 'nhl', 'mlb'];
  }
  function seedKeys() { return ['nfl', 'nba', 'nhl'].filter(function (k) { return M.inSeason(k); }); }
  function loadSports() {
    var el = $('p-sports');
    var views = [['today', 'Today'], ['standings', 'Standings']];
    if (seedKeys().length) views.push(['playoffs', 'Playoffs']);
    views.push(['more', 'More']);
    if (!views.some(function (v) { return v[0] === sportsView; })) sportsView = 'today';
    var pills = '<div class="pills" role="group" aria-label="Sports view">' + views.map(function (v) {
      return '<button class="pill" data-v="' + v[0] + '" aria-pressed="' + (v[0] === sportsView) + '">' + v[1] + '</button>';
    }).join('') + '</div>';
    var sub = '';
    if (sportsView === 'standings') {
      var ks = stdKeys(); if (ks.indexOf(stdKey) < 0) stdKey = ks[0];
      sub = '<div class="pills" role="group" aria-label="League">' + ks.map(function (k) { return '<button class="pill" data-s="' + k + '" aria-pressed="' + (k === stdKey) + '">' + LEAGUES[k][0] + '</button>'; }).join('') + '</div>';
    } else if (sportsView === 'playoffs') {
      var pk = seedKeys(); if (pk.indexOf(stdKey) < 0) stdKey = pk[0];
      sub = '<div class="pills" role="group" aria-label="League">' + pk.map(function (k) { return '<button class="pill" data-s="' + k + '" aria-pressed="' + (k === stdKey) + '">' + LEAGUES[k][0] + '</button>'; }).join('') + '</div>';
    }
    el.innerHTML = pills + sub + '<div id="sp-body">' + spin() + '</div>';
    var body = $('sp-body');
    if (sportsView === 'today') loadGames().then(function (g) { body.innerHTML = renderGames(g); });
    else if (sportsView === 'standings') loadStandings(stdKey).then(function (g) {
      function draw() {
        body.innerHTML = renderStandings(stdKey, g, confPick);
        var sel = $('conf-pick');
        if (sel) sel.addEventListener('change', function () { confPick = sel.value; draw(); });
      }
      draw();
    });
    else if (sportsView === 'playoffs') loadStandings(stdKey).then(function (g) { body.innerHTML = renderSeeds(stdKey, g); });
    else loadMore().then(function (a) { body.innerHTML = renderMore(a); });
  }
  function loadGamesTab() { if (M.gamesTab) M.gamesTab($('p-games')); }
  var TABS = ['tonight', 'events', 'sports', 'games'];
  var LOADERS = { tonight: loadTonight, events: loadEvents, sports: loadSports, games: loadGamesTab };
  var current = 'tonight', stamp = {};
  function show(tab, force) {
    if (!LOADERS[tab]) tab = 'tonight';
    current = tab;
    if (tab !== 'games' && M.gamesStop) M.gamesStop();
    TABS.forEach(function (t) {
      $('p-' + t).hidden = t !== tab;
      $('t-' + t).setAttribute('aria-selected', t === tab ? 'true' : 'false');
    });
    if (force || !stamp[tab] || Date.now() - stamp[tab] > 180000) { stamp[tab] = Date.now(); LOADERS[tab](); }
    try { history.replaceState(null, '', '#' + tab); } catch (e) { /* ignore */ }
  }

  function init() {
    var bn = $('barname'); if (bn) bn.textContent = String(S.barName || 'Garage Mahal').toUpperCase();
    TABS.forEach(function (t) { $('t-' + t).addEventListener('click', function () { show(t); window.scrollTo(0, 0); }); });
    $('p-sports').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
      if (b.getAttribute('data-v')) { sportsView = b.getAttribute('data-v'); loadSports(); }
      else if (b.getAttribute('data-s')) { stdKey = b.getAttribute('data-s'); loadSports(); }
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) show(current); });
    show((location.hash || '').replace('#', '') || 'tonight', true);
  }
  if (document.getElementById('p-tonight')) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  }
})();
