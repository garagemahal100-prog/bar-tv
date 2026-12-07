/* Garage Mahal MOBILE: team pages (m-team.html?t=canes|bolts|bucs|rays|noles).
   The "why they're the best" lines are fan trash talk. Facts were checked against news sources in Dec 2026.
   To change a line, edit the text between the quote marks. Live record / next game / headlines load automatically. */
(function () {
  'use strict';
  var M = window.M, esc = M.esc;

  var TEAMS = {
    canes: {
      name: 'CANES', full: 'Carolina Hurricanes', league: 'NHL', f: '#cc0000', t: '#ffffff', a: '#ff5a5a',
      title: 'WHY THE <span>CANES</span> ARE THE BEST TEAM TO ROOT FOR', re: /hurricanes|carolina|canes/i,
      src: [{ p: 'hockey/nhl', id: '7', label: 'NHL' }],
      boasts: [
        ['2', 'STANLEY CUPS', '2006 and 2026. The latest came with a Game 6 shutout in Las Vegas, and Rod Brind’Amour got his name on the Cup as a captain and again as a coach. Everybody else is just practicing.'],
        ['1967', 'LEAFS’ LAST CUP', 'Toronto hasn’t won since 1967, the longest drought in NHL history. Carolina has won twice since then. Take a number, Toronto.'],
        ['0', 'CUPS: SABRES, CANUCKS, SHARKS', 'Ever. Carolina has two. It’s not close.'],
        ['53-22-7', 'METRO CHAMPS', 'Carolina finished on top of the Metropolitan Division last season. The Rangers, Capitals, Flyers, Penguins, Devils, Islanders and Blue Jackets all watched from behind.'],
        ['1994', 'RANGERS’ LAST CUP', 'New York hasn’t won since 1994. The Canes have won two since.'],
        ['1st', 'PRO TITLE IN N.C.', 'The 2006 Cup was the first major pro sports championship in the history of North Carolina.']
      ]
    },
    bolts: {
      name: 'BOLTS', full: 'Tampa Bay Lightning', league: 'NHL', f: '#00205b', t: '#ffffff', a: '#4f8cff',
      title: 'WHY THE <span>BOLTS</span> ARE THE BEST TEAM TO ROOT FOR', re: /lightning|tampa bay/i,
      src: [{ p: 'hockey/nhl', id: '20', label: 'NHL' }],
      boasts: [
        ['3', 'STANLEY CUPS', '2004, 2020 and 2021. Three trophies in the case, and the case is in Tampa.'],
        ['2 IN A ROW', 'BACK-TO-BACK', 'Champions in 2020 and 2021, and they won the second one nine months after the first, through a bubble, a pandemic and a shortened season.'],
        ['4', 'CUP FINALS IN 8 YEARS', '2015, 2020, 2021 and 2022. Most teams never get to one.'],
        ['4-1', 'VS. THE CANADIENS', 'Montreal has 24 Cups. Tampa sent them home in five games in the 2021 Final to win the repeat.'],
        ['1967', 'LEAFS’ LAST CUP', 'Toronto shares a division with Tampa and has been waiting since 1967. The Bolts have three Cups since 2004.'],
        ['1', 'PRESIDENTS’ TROPHY', 'Best record in the entire NHL in 2018-19. And they have the Cups to go with it.']
      ]
    },
    bucs: {
      name: 'BUCS', full: 'Tampa Bay Buccaneers', league: 'NFL', f: '#5b6770', t: '#ffffff', a: '#ff4a4a',
      title: 'WHY THE <span>BUCS</span> ARE THE BEST TEAM TO ROOT FOR', re: /buccaneers|bucs|tampa bay/i,
      src: [{ p: 'football/nfl', id: '27', label: 'NFL' }],
      boasts: [
        ['2', 'SUPER BOWLS', 'Super Bowl XXXVII (48-21 over the Raiders) and Super Bowl LV (31-9 over the Chiefs).'],
        ['1st', 'AT HOME, IN HISTORY', 'The first team ever to play a Super Bowl in its own stadium, and the first to win one there.'],
        ['7', 'BRADY RINGS', 'Tom Brady’s seventh Super Bowl ring came in Tampa. The Patriots and Steelers have won six each as entire franchises.'],
        ['0', 'BROWNS · LIONS · TEXANS · JAGUARS', 'Super Bowl appearances, so far. Tampa has two championships.'],
        ['2-1-0-0', 'BUCS · SAINTS · FALCONS · PANTHERS', 'Super Bowl wins in the NFC South: Bucs 2, Saints 1, Falcons 0, Panthers 0. The division trophy case is in Tampa.'],
        ['28-3', 'FALCONS\u2019 BIG LEAD', 'Atlanta led Super Bowl LI 28-3, lost in overtime, and still has zero Super Bowl wins. Tampa has two, and neither one needed overtime.'],
        ['30-20', 'SAINTS, JAN. 2021', 'Brady and the Bucs beat Drew Brees and the Saints in the playoffs on the way to Super Bowl LV. It was Brees\u2019 last game. New Orleans has one Super Bowl, and their fans once wore paper bags over their heads.'],
        ['0-2', 'PANTHERS IN SUPER BOWLS', 'Carolina lost Super Bowl XXXVIII to the Patriots and Super Bowl 50 to the Broncos, and has never won one. Tampa has two rings. Sit down, Charlotte.']
      ]
    },
    rays: {
      name: 'RAYS', full: 'Tampa Bay Rays', league: 'MLB', f: '#092c5c', t: '#8fbce6', a: '#8fbce6',
      title: 'WHY THE <span>RAYS</span> ARE THE BEST TEAM TO ROOT FOR', re: /rays|tampa bay/i,
      src: [{ p: 'baseball/mlb', id: '30', label: 'MLB' }],
      boasts: [
        ['98-64', 'AL EAST CHAMPS 2026', 'First place in the division for 128 days. The Yankees, Red Sox, Blue Jays and Orioles all got a long look at the back of the bus.'],
        ['$90.5M', 'OPENING-DAY PAYROLL', '26th in baseball. They won the pennant anyway.'],
        ['3-0', 'YANKEES SWEPT', 'The 2026 Division Series. New York has 27 championships and went home in three games.'],
        ['3', 'AL PENNANTS', '2008, 2020 and 2026. The first one came by beating the defending champion Red Sox in seven games.'],
        ['6', 'GAMES TO BEAT CLEVELAND', 'Won the 2026 ALCS in six games, taking the last three in a row to close it out.']
      ]
    },
    noles: {
      name: 'NOLES', full: 'Florida State Seminoles', league: 'ACC', f: '#782f40', t: '#f3e9d2', a: '#ceb888',
      title: 'WHY <span>FSU</span> IS THE BEST TEAM TO ROOT FOR', re: /florida state|fsu|seminoles|noles/i, fsu: true,
      src: [{ p: 'football/college-football', id: '52', label: 'FOOTBALL' }, { p: 'basketball/mens-college-basketball', id: '52', label: 'BASKETBALL' }],
      boasts: [
        ['3', 'NATIONAL TITLES', '1993, 1999 and 2013. North Carolina, Duke and NC State have zero football national championships combined.'],
        ['3', 'HEISMANS', 'Charlie Ward, Chris Weinke and Jameis Winston. UNC, Duke and NC State: zero.'],
        ['51-14', 'CLEMSON, 2013', 'The title year. Clemson 51-14, NC State 49-17, Miami 41-14, Florida 37-7, then Auburn 34-31 for all of it.'],
        ['57-0', 'CLEMSON, 1993', 'The first title year. Clemson 57-0, Georgia Tech 51-0, Duke 45-7, North Carolina 33-7.'],
        ['2001 / 2013', 'MIAMI’S LAST TITLE VS. OURS', 'Miami hasn’t won a national title since 2001. FSU won its last in 2013 and hung 41 on the Hurricanes that year.'],
        ['9', 'STRAIGHT ACC TITLES', 'FSU won its first 29 ACC games and nine straight conference championships from 1992 to 2000.'],
        ['1942', 'DUKE\u2019S ONLY ROSE BOWL', 'Duke\u2019s one Rose Bowl trip was 1942, and the game was moved to Durham because of World War II. It lost. Zero national titles and zero Heismans, and the Blue Devils are still waiting.'],
        ['2nd', 'UNC\u2019S BEST HEISMAN RESULT', 'Charlie Justice finished runner-up in 1948 and again in 1949, and North Carolina has never had a winner. FSU has three. Carolina blue is just a sky that gave up.'],
        ['0', 'WOLFPACK TITLES', 'NC State has never won a football national championship. FSU hung 49 on the Wolfpack in the 2013 title run. A pack of wolves that can\u2019t catch a Seminole.'],
        ['37-7', 'GATORS: STINKING REPTILES', 'The Florida Gators are stinking reptiles, and their colors are horrible. FSU beat them 37-7 in the 2013 title season.'],
        ['WORSE', 'CLEMSON’S COLORS', 'Orange and purple. Even worse than the Gators’, which takes real effort. Garnet and gold look great by comparison.']
      ]
    }
  };

  var key = (new URLSearchParams(location.search).get('t') || '').toLowerCase();
  var T = TEAMS[key];
  if (!T) { location.replace('m.html'); return; }
  document.title = T.full + ' | Garage Mahal';
  var root = document.getElementById('tm');
  root.style.setProperty('--fb', T.f);
  root.style.setProperty('--c1', T.a);
  root.style.setProperty('--c2', T.t);
  root.style.setProperty('--c3', T.a);

  function kSize(s) {
    var n = String(s).length;
    return n <= 3 ? 'clamp(34px,11vw,48px)' : n <= 5 ? '24px' : n <= 7 ? '23px' : '17px';
  }
  function boastHtml() {
    return T.boasts.map(function (b) {
      return '<div class="boast"><div class="k"><b style="font-size:' + kSize(b[0]) + '">' + esc(b[0]) + '</b><small>' + esc(b[1]) + '</small></div><p>' + esc(b[2]) + '</p></div>';
    }).join('');
  }
  var order = ['canes', 'bolts', 'bucs', 'rays', 'noles'];
  function navHtml() {
    return '<nav class="pens tmnav" aria-label="Other teams">' + order.map(function (k) {
      return '<a class="pen ' + k + (k === key ? ' cur' : '') + '" href="m-team.html?t=' + k + '">' + TEAMS[k].name + '</a>';
    }).join('') + '</nav>';
  }

  document.getElementById('tm-body').innerHTML =
    '<div class="flag">' + esc(T.name) + '</div>' +
    '<h1>' + T.title + '</h1><div class="sub">' + esc(T.full.toUpperCase()) + '</div>' +
    '<div class="chips" id="chips"></div>' +
    '<div class="sec-t" style="margin-top:18px">THE CASE</div>' + boastHtml() +
    '<div class="sec-t" style="margin-top:18px">LATEST NEWS</div><div id="news"><span class="spin"></span></div>' +
    '<div class="fine">All in good fun. No rivals were harmed in the making of this page.</div>' +
    '<div class="sec-t" style="margin-top:18px">MORE PENNANTS</div>' + navHtml() +
    '<div class="foot"><a href="m.html" style="text-decoration:none">&larr; BACK TO GARAGE MAHAL</a></div>';

  /* live record, standing and next game */
  function live(src) {
    return M.cached('m-sched:' + src.p + src.id, 30, function () {
      return M.getJSON(M.api(src.p + '/teams/' + src.id + '/schedule')).then(function (j) {
        var now = Date.now(), best = null;
        (j.events || []).forEach(function (e) {
          var ms = Date.parse(e.date);
          if (ms > now - 3 * 3600000 && (!best || ms < best.t)) best = { t: ms, n: e.shortName || e.name || '' };
        });
        var tm = j.team || {};
        return { rs: tm.recordSummary || '', ss: tm.standingSummary || '', next: best };
      });
    });
  }
  Promise.all(T.src.map(function (s) { return M.safe(live(s), null); })).then(function (rows) {
    var chips = '';
    rows.forEach(function (r, i) {
      if (!r) return;
      var lab = T.src.length > 1 ? T.src[i].label + ' · ' : '';
      if (r.rs) chips += '<div class="chip"><b>' + esc(r.rs) + '</b><small>' + esc(lab + (r.ss || 'RECORD').toUpperCase()) + '</small></div>';
      if (r.next) chips += '<div class="chip"><b>' + esc(r.next.n) + '</b><small>NEXT · ' + esc(M.dayWord(r.next.t) + ' ' + M.clock(r.next.t)) + '</small></div>';
    });
    document.getElementById('chips').innerHTML = chips;
  });

  /* team headlines (linked to the story) */
  function newsFor(src) {
    return M.cached('m-tnews:' + src.p + src.id, 10, function () {
      return M.getJSON(M.api(src.p + '/news?team=' + src.id + '&limit=50')).then(function (j) {
        var seen = {}, out = [];
        (j.articles || []).forEach(function (a) {
          var tags = (a.categories || []).filter(function (c) { return c.type === 'team'; }).map(function (c) { return String(c.teamId); });
          var mine = tags.indexOf(src.id) >= 0 || (T.fsu && T.re.test(a.headline || ''));
          if (!mine || !a.headline || seen[a.headline]) return;
          if (!T.fsu && tags.length > 4 && !T.re.test(a.headline)) return;
          if (T.fsu && !T.re.test(a.headline) && tags.length > 3) return;
          seen[a.headline] = 1;
          out.push({ h: a.headline, u: a.links && a.links.web && a.links.web.href || '', w: tags.length || 99 });
        });
        out.sort(function (a, b) { return a.w - b.w; });
        return out.slice(0, 5);
      });
    }).then(function (d) { return d || []; });
  }
  Promise.all(T.src.map(function (s) { return M.safe(newsFor(s), []); })).then(function (lists) {
    var picks = [], seen = {}, i = 0, more = true;
    while (picks.length < 6 && more) {
      more = false;
      lists.forEach(function (l) {
        if (l[i] && picks.length < 6 && !seen[l[i].h]) { seen[l[i].h] = 1; picks.push(l[i]); }
        if (l[i + 1]) more = true;
      });
      i++;
    }
    document.getElementById('news').innerHTML = picks.length ? picks.map(function (a) {
      return (a.u ? '<a class="news" href="' + esc(a.u) + '" target="_blank" rel="noopener">' : '<div class="news">') + '<small>' + esc(T.name) + '</small>' + esc(a.h) + (a.u ? '</a>' : '</div>');
    }).join('') : '<div class="empty">No headlines right now.</div>';
  });
})();
