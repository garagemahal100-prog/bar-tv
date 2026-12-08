/* Garage Mahal MOBILE: Games tab. Eight quick games. Best scores are saved on the phone only (Booty Hunt also posts to the bar leaderboard). */
(function () {
  'use strict';
  var M = window.M, esc = M.esc;
  if (!M) return;
  var root = null, cleanups = [];

  function best(k) { try { return Number(localStorage.getItem('barm:best:' + k)) || 0; } catch (e) { return 0; } }
  function setBest(k, v) {
    if (v > best(k)) { try { localStorage.setItem('barm:best:' + k, String(v)); } catch (e) { /* ignore */ } return true; }
    return false;
  }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function later(fn, ms) { var id = setTimeout(fn, ms); cleanups.push(function () { clearTimeout(id); }); return id; }
  function every(fn, ms) { var id = setInterval(fn, ms); cleanups.push(function () { clearInterval(id); }); return id; }
  function stop() { cleanups.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } }); cleanups = []; }
  M.gamesStop = stop;
  function $(s) { return root.querySelector(s); }
  function view(html) { stop(); root.innerHTML = html; }
  function focusGame() { var hd = document.querySelector('.hd'); var y = hd ? hd.offsetHeight : 0; if (window.scrollY < y) window.scrollTo(0, y); }

  var TEAMS = {
    canes: { n: 'CANES' }, bolts: { n: 'BOLTS' }, bucs: { n: 'BUCS' }, rays: { n: 'RAYS' }, noles: { n: 'NOLES' }
  };
  var TKEYS = ['canes', 'bolts', 'bucs', 'rays', 'noles'];
  function backBar(title) {
    return '<div class="gm-top"><button class="gm-back" data-go="menu">&larr; GAMES</button><div class="muted" style="font:700 14px \'Barlow Condensed\',sans-serif;letter-spacing:.14em">' + esc(title) + '</div></div>';
  }
  function wireBack() {
    var b = root.querySelector('[data-go=menu]');
    if (b) b.addEventListener('click', menu);
  }

  /* ================= MENU ================= */
  var LIST = [
    ['pt', 'PENNANT TAP', 'Pennants rain down. Tap your team’s, dodge the rest. 30 seconds.', '#cc0000', function () { return 'BEST ' + Math.max.apply(null, TKEYS.map(function (k) { return best('pt:' + k); })); }, pennantTap],
    ['tp', 'TAP POUR', 'Hold to pour, let go at the line. Don’t spill. Five pints.', '#f4c15a', function () { return 'BEST ' + best('tp') + ' / 500'; }, tapPour],
    ['rl', 'TRASH TALK ROULETTE', 'Spin for a random team and a random jab. Pass the phone around.', '#ff4fa3', function () { return 'NO SCORE, JUST DAMAGE'; }, roulette],
    ['bg', 'BAR BINGO', 'A card of things that happen on game night. Tap them as they happen.', '#52e5ff', function () { return 'FIRST ROW WINS BRAGGING RIGHTS'; }, bingo],
    ['ss', 'SPEAR TOSS', 'Garnet and gold spears at orange gators and orange-and-green ibises. Lead your target.', '#782f40', function () { return 'BEST ' + best('ss'); }, spearToss],
    ['bh', 'BOOTY HUNT', 'Dig for Bucs gold. Dodge the skulls. Post your score on the bar board.', '#d50a0a', function () { return 'BEST ' + best('bh') + ' / 1500'; }, bootyHunt],
    ['tv', 'SPORTS TRIVIA', 'Ten questions, fifteen seconds each. Faster answers score more.', '#8fe3a3', function () { return 'BEST ' + best('tv') + ' / 1500'; }, trivia],
    ['sz', 'STORM SURGE', 'Wind pushes the puck. Bolts freeze the goalie. Score on the power play.', '#4fa3ff', function () { return 'BEST ' + best('sz'); }, stormSurge]
  ];
  function menu() {
    var h = '<div class="gm-h">GAMES</div><div class="gm-sub">QUICK PLAYS WHILE YOU WAIT ON THE NEXT ROUND</div>';
    LIST.forEach(function (g, i) {
      h += '<button class="gm-card" style="--gc:' + g[3] + '" data-i="' + i + '"><b>' + g[1] + '</b><span>' + g[2] + '</span><i>' + esc(g[4]()) + '</i></button>';
    });
    h += '<div class="credit" style="margin-top:12px">BEST SCORES ARE SAVED ON THIS PHONE</div>';
    view(h);
    root.querySelectorAll('.gm-card').forEach(function (b) {
      b.addEventListener('click', function () { LIST[+b.getAttribute('data-i')][5](); focusGame(); });
    });
  }

  /* ================= PENNANT TAP ================= */
  function pennantTap() {
    var h = backBar('PENNANT TAP') + '<div class="gm-box"><div class="gm-msg">PICK YOUR TEAM</div><div class="gm-sub" style="text-align:center;margin:2px 0 0">TAP YOUR PENNANTS. TAP ANOTHER TEAM’S AND YOU LOSE 2.</div><nav class="pens">';
    TKEYS.forEach(function (k) { h += '<button class="pen ' + k + '" data-t="' + k + '">' + TEAMS[k].n + '</button>'; });
    h += '</nav></div>';
    view(h); wireBack(); focusGame();
    root.querySelectorAll('[data-t]').forEach(function (b) { b.addEventListener('click', function () { ptPlay(b.getAttribute('data-t')); }); });
  }
  function ptPlay(team) {
    var T = 30, score = 0, left = T, items = [], over = false;
    view(backBar('PENNANT TAP') +
      '<div class="gm-hud"><div><b id="pt-s">0</b><small>SCORE</small></div><div><b id="pt-t">' + T + '</b><small>SECONDS</small></div><div><b>' + TEAMS[team].n + '</b><small>YOUR TEAM</small></div></div>' +
      '<div class="pt-area" id="pt-a"></div>');
    wireBack(); focusGame();
    var area = $('#pt-a'), t0 = performance.now(), last = t0, spawnAt = 0, raf = 0;
    cleanups.push(function () { over = true; cancelAnimationFrame(raf); });
    function pop(x, y, txt, col) {
      var d = document.createElement('div'); d.className = 'pt-pop'; d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.color = col; d.textContent = txt;
      area.appendChild(d); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 700);
    }
    function spawn(elapsed) {
      var w = area.clientWidth || 340, own = Math.random() < 0.42, k = own ? team : TKEYS[rnd(5)];
      var el = document.createElement('div'); el.className = 'pt-p ' + k; el.textContent = TEAMS[k].n;
      var x = rnd(Math.max(1, w - 60)); el.style.left = x + 'px'; el.style.top = '-70px';
      var it = { el: el, k: k, y: -70, v: 120 + elapsed * 6 + rnd(50) };
      el.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (over || it.dead) return; it.dead = true;
        if (it.k === team) { score += 1; pop(x, it.y, '+1', '#8fe3a3'); }
        else { score = Math.max(0, score - 2); pop(x, it.y, '-2', '#ff4d5a'); area.classList.remove('pt-bad'); void area.offsetWidth; area.classList.add('pt-bad'); }
        $('#pt-s').textContent = score;
        if (el.parentNode) el.parentNode.removeChild(el);
      });
      area.appendChild(el); items.push(it);
    }
    function frame(now) {
      if (over) return;
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var elapsed = (now - t0) / 1000; left = Math.max(0, T - elapsed);
      $('#pt-t').textContent = Math.ceil(left);
      if (elapsed >= spawnAt && items.length < 22) { spawn(elapsed); spawnAt = elapsed + Math.max(0.32, 0.72 - elapsed * 0.012); }
      var hgt = area.clientHeight || 430;
      items = items.filter(function (it) {
        if (it.dead) return false;
        it.y += it.v * dt; it.el.style.top = it.y + 'px';
        if (it.y > hgt) { if (it.el.parentNode) it.el.parentNode.removeChild(it.el); return false; }
        return true;
      });
      if (left <= 0) return end();
      raf = requestAnimationFrame(frame);
    }
    function end() {
      over = true;
      var isNew = setBest('pt:' + team, score);
      area.innerHTML = '<div style="padding-top:70px"><div class="gm-msg">TIME</div><div class="gm-big">' + score + '</div><div class="gm-msg ' + (isNew ? 'gm-new' : '') + '">' + (isNew ? 'NEW BEST FOR ' + TEAMS[team].n : 'BEST FOR ' + TEAMS[team].n + ': ' + best('pt:' + team)) + '</div></div>' +
        '<div style="padding:0 14px"><button class="gm-btn" id="pt-again">Play again</button><button class="gm-btn alt" id="pt-team">Change team</button></div>';
      $('#pt-again').addEventListener('click', function () { ptPlay(team); });
      $('#pt-team').addEventListener('click', pennantTap);
    }
    raf = requestAnimationFrame(frame);
  }

  /* ================= TAP POUR ================= */
  function tapPour() {
    var round = 0, total = 0, ROUNDS = 5;
    view(backBar('TAP POUR') +
      '<div class="gm-hud"><div><b id="tp-r">1/5</b><small>PINT</small></div><div><b id="tp-s">0</b><small>SCORE</small></div></div>' +
      '<div class="tp-wrap"><div class="tp-glass" id="tp-g"><div class="tp-line" id="tp-l"></div><div class="tp-beer" id="tp-b"></div><div class="tp-foam" id="tp-f"></div></div></div>' +
      '<div class="gm-msg" id="tp-m">HOLD THE BUTTON TO POUR</div>' +
      '<button class="gm-btn tp-hold" id="tp-h">HOLD TO POUR</button>' +
      '<button class="gm-btn alt" id="tp-n" style="display:none">Next pint</button>');
    wireBack();
    var level = 0, target = 70, pouring = false, raf = 0, last = 0, done = false, locked = false;
    cleanups.push(function () { cancelAnimationFrame(raf); });
    var beer = $('#tp-b'), foam = $('#tp-f'), line = $('#tp-l'), msg = $('#tp-m'), hold = $('#tp-h'), nextB = $('#tp-n');
    function draw() {
      beer.style.height = Math.min(level, 100) + '%';
      foam.style.display = level > 3 ? 'block' : 'none';
      foam.style.bottom = 'calc(' + Math.min(level, 100) + '% - 6px)';
    }
    function startRound() {
      level = 0; done = false; locked = false; pouring = false;
      target = 55 + rnd(36); line.style.bottom = target + '%';
      $('#tp-r').textContent = (round + 1) + '/' + ROUNDS;
      msg.textContent = 'HOLD THE BUTTON TO POUR'; msg.style.color = ''; hold.style.display = 'block'; nextB.style.display = 'none'; draw();
    }
    function finish(spilled) {
      done = true; pouring = false; hold.classList.remove('on');
      var diff = Math.abs(level - target), pts = spilled ? 0 : Math.max(0, Math.round(100 - diff * 4.5));
      total += pts; $('#tp-s').textContent = total;
      msg.textContent = spilled ? 'SPILLED! 0 POINTS' : (diff <= 2 ? 'PERFECT POUR! ' : diff <= 6 ? 'NICE ONE. ' : 'CLOSE-ISH. ') + pts + ' POINTS';
      msg.style.color = spilled ? '#ff4d5a' : '#8fe3a3';
      hold.style.display = 'none'; round++;
      if (round >= ROUNDS) {
        var isNew = setBest('tp', total);
        later(function () {
          msg.innerHTML = 'FINAL: ' + total + ' / 500<br><span class="' + (isNew ? 'gm-new' : '') + '">' + (isNew ? 'NEW BEST!' : 'BEST: ' + best('tp')) + '</span>';
          nextB.textContent = 'Play again'; nextB.style.display = 'block'; nextB.onclick = tapPour;
        }, 900);
      } else { nextB.textContent = 'Next pint'; nextB.style.display = 'block'; nextB.onclick = startRound; }
    }
    function frame(now) {
      if (pouring && !done) {
        var dt = Math.min(0.05, (now - last) / 1000), speed = 38 + round * 9;
        level += speed * dt; draw();
        if (level >= 100) { level = 100; draw(); finish(true); }
      }
      last = now; raf = requestAnimationFrame(frame);
    }
    function down(e) { e.preventDefault(); if (done || locked) return; pouring = true; last = performance.now(); hold.classList.add('on'); msg.textContent = 'POURING...'; msg.style.color = ''; }
    function up(e) { if (e) e.preventDefault(); if (!pouring || done) return; locked = true; finish(false); }
    hold.addEventListener('pointerdown', down);
    hold.addEventListener('pointerup', up); hold.addEventListener('pointercancel', up); hold.addEventListener('pointerleave', up);
    hold.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    startRound(); raf = requestAnimationFrame(frame);
  }
  /* ================= TRASH TALK ROULETTE ================= */
  var JABS = {
    canes: [
      'Toronto hasn’t won a Cup since 1967. Carolina has two. Take a number.',
      'The Rangers haven’t lifted the Cup since 1994. The Canes have two since.',
      'Canes: two Stanley Cups. Sabres, Canucks and Sharks: zero.',
      'The 2006 Cup was the first major pro championship in North Carolina history.'
    ],
    bolts: [
      'Three Cups since 2004. Toronto has none since 1967.',
      'Back-to-back champs in 2020 and 2021. Your team can barely do back-to-back nights.',
      'Tampa beat Montreal in five games in the 2021 Final. Montreal has 24 Cups and still went home.',
      'Four trips to the Cup Final in eight years. Most teams never get one.'
    ],
    bucs: [
      'Two Super Bowls. The Browns, Lions, Texans and Jaguars have never even played in one, so far.',
      'First team ever to win a Super Bowl in its own stadium.',
      'Atlanta led 28-3 and lost. Tampa has two rings.',
      'Carolina is 0-2 in Super Bowls. Sit down, Charlotte.',
      'The Saints have one ring and a history of fans wearing paper bags.'
    ],
    rays: [
      'Won 98 games and the AL East on the 26th-biggest payroll in baseball.',
      'Swept the Yankees, who have 27 championships, in the 2026 Division Series.',
      'Three AL pennants: 2008, 2020 and 2026.'
    ],
    noles: [
      'Three national titles. UNC, Duke and NC State have zero football titles combined.',
      'Three Heismans. UNC, Duke and NC State: zero.',
      'Clemson got hit 57-0 in 1993 and 51-14 in 2013. And their colors are even worse than the Gators’.',
      'The Florida Gators are stinking reptiles, and their colors are horrible.',
      'Duke’s one Rose Bowl was in 1942, and they had to play it in Durham.',
      'UNC’s Charlie Justice was Heisman runner-up twice. North Carolina has never had a winner.',
      'NC State has never won a football national title. A pack of wolves that can’t catch a Seminole.',
      'Miami hasn’t won a title since 2001. FSU hung 41 on them in 2013.'
    ]
  };
  var lastJab = '', rlFilter = 'ours';
  var RL_F = [['ours', 'Our Teams'], ['cfb', 'College Football'], ['nfl', 'NFL'], ['mlb', 'MLB'], ['all', 'All']];
  function rlPool(f) {
    var pool = [], R = window.ROAST || [];
    function own(k, full) { pool.push({ k: k, cls: k, ab: TEAMS[k].n, full: full, jabs: JABS[k] }); }
    if (f === 'ours' || f === 'all') TKEYS.forEach(function (k) { own(k, TEAMS[k].n); });
    if (f === 'cfb') own('noles', 'Florida State');
    if (f === 'nfl') own('bucs', 'Tampa Bay Buccaneers');
    if (f === 'mlb') own('rays', 'Tampa Bay Rays');
    R.forEach(function (r) { if (f === 'all' || r[3] === f) pool.push({ k: r[0], cls: '', ab: r[1], full: r[2], bg: r[4], fg: r[5], jabs: r[6] }); });
    return pool;
  }
  function roulette() {
    var fb = ''; RL_F.forEach(function (f) { fb += '<button class="rl-f' + (f[0] === rlFilter ? ' on' : '') + '" data-f="' + f[0] + '">' + f[1] + '</button>'; });
    view(backBar('TRASH TALK ROULETTE') + '<div class="rl-fs">' + fb + '</div>' +
      '<div class="gm-box"><div class="rl-pen q" id="rl-p">?</div><div class="rl-nm" id="rl-n">&nbsp;</div><div class="rl-txt" id="rl-t">Pick a league, hit the button. Somebody’s getting it.</div></div>' +
      '<button class="gm-btn" id="rl-go">Spin</button><button class="gm-btn alt" id="rl-sh" style="display:none">Share this jab</button>');
    wireBack();
    var spinning = false, share = $('#rl-sh');
    [].forEach.call(document.querySelectorAll('.rl-f'), function (b) {
      b.addEventListener('click', function () {
        if (spinning) return; rlFilter = b.getAttribute('data-f');
        [].forEach.call(document.querySelectorAll('.rl-f'), function (x) { x.classList.toggle('on', x === b); });
      });
    });
    function setCard(t, txt, sp) {
      var p = $('#rl-p'); p.className = 'rl-pen ' + (t.cls || 'x'); p.textContent = t.ab;
      p.style.background = t.bg || ''; p.style.color = t.fg || '';
      p.style.fontSize = t.ab.length > 3 ? (t.ab.length > 4 ? '20px' : '24px') : '';
      $('#rl-n').textContent = t.full;
      var x = $('#rl-t'); x.textContent = txt; x.className = 'rl-txt' + (sp ? ' spin' : '');
    }
    $('#rl-go').addEventListener('click', function () {
      if (spinning) return; spinning = true; share.style.display = 'none';
      var pool = rlPool(rlFilter), n = 0, total = 14;
      (function tick() {
        var t = pool[rnd(pool.length)], arr = t.jabs, j = arr[rnd(arr.length)];
        if (n >= total) {
          for (var tries = 0; tries < 8 && j === lastJab; tries++) { t = pool[rnd(pool.length)]; arr = t.jabs; j = arr[rnd(arr.length)]; }
          lastJab = j; setCard(t, j, false); spinning = false;
          if (navigator.share) { share.style.display = 'block'; share.onclick = function () { navigator.share({ text: t.full + ': ' + j + ' garagemahalbeers.com/m.html' }).catch(function () { /* cancelled */ }); }; }
          return;
        }
        setCard(t, j, true); n++;
        later(tick, 60 + n * 14);
      })();
    });
  }

  /* ================= BAR BINGO ================= */
  var BINGO = [
    'Someone yells at the TV', 'Overtime', 'Bad ref call', 'Replay review', 'Beer gets spilled', 'Group chat blows up', 'Commercial break runs long',
    'Hot take from the end of the bar', 'Dead silence at a big moment', 'High five with a stranger', 'Someone says “I knew it”',
    'Announcer says “unbelievable”', 'Fight song sung off-key', 'Another round ordered', 'Phone dies', 'Rally towel',
    'Someone leaves early', 'Fan stands up for no reason', 'Someone says “this team always chokes”', 'Slow-mo replay', 'Jersey from 2009', 'Pizza arrives',
    'Someone explains the rules', 'Big upset', 'Timeout right before the play', 'Chant starts', 'Mascot on screen',
    'Cheers for the other team’s loss', 'Heckling the visiting team', 'Clutch moment', 'Wings arrive', 'Bartender gets slammed',
    'Someone loses a bet', 'Toast with a stranger', 'Selfie at the bar', 'Someone says “one more”', 'Crowd groans together',
    'Comeback in the final minutes', 'Lead changes hands', 'Rival jersey spotted', 'Trash talk between friends', 'Song request',
    'Someone orders nachos', 'Last-second finish'
  ];
  function bingo() {
    var st = null;
    try { st = JSON.parse(localStorage.getItem('barm:bingo2') || 'null'); } catch (e) { st = null; }
    if (!st || !st.c || st.c.length !== 25) st = newCard();
    function newCard() {
      var c = shuffle(BINGO).slice(0, 24); c.splice(12, 0, 'FREE SPACE');
      var s = { c: c, m: [12] }; save(s); return s;
    }
    function save(s) { try { localStorage.setItem('barm:bingo2', JSON.stringify(s)); } catch (e) { /* ignore */ } }
    function lines() {
      var L = [], i; for (i = 0; i < 5; i++) { L.push([0, 1, 2, 3, 4].map(function (x) { return i * 5 + x; })); L.push([0, 1, 2, 3, 4].map(function (x) { return x * 5 + i; })); }
      L.push([0, 6, 12, 18, 24]); L.push([4, 8, 12, 16, 20]); return L;
    }
    function render() {
      var win = {}, won = false;
      lines().forEach(function (l) { if (l.every(function (i) { return st.m.indexOf(i) >= 0; })) { won = true; l.forEach(function (i) { win[i] = 1; }); } });
      var h = backBar('BAR BINGO') + (won ? '<div class="bg-win">BINGO!</div>' : '') + '<div class="bg-hd"><span>B</span><span>I</span><span>N</span><span>G</span><span>O</span></div><div class="bg-grid">';
      st.c.forEach(function (t, i) {
        var on = st.m.indexOf(i) >= 0;
        h += '<button class="bg-c' + (i === 12 ? ' free' : '') + (on && i !== 12 ? ' on' : '') + (win[i] ? ' win' : '') + '" data-i="' + i + '">' + esc(t) + '</button>';
      });
      h += '</div><div class="gm-sub" style="text-align:center;margin-top:10px">TAP A SQUARE WHEN IT HAPPENS</div><button class="gm-btn alt" id="bg-new">New card</button>';
      view(h); wireBack();
      root.querySelectorAll('.bg-c').forEach(function (b) {
        b.addEventListener('click', function () {
          var i = +b.getAttribute('data-i'); if (i === 12) return;
          var p = st.m.indexOf(i); if (p >= 0) st.m.splice(p, 1); else st.m.push(i);
          save(st); render();
        });
      });
      $('#bg-new').addEventListener('click', function () { st = newCard(); render(); });
    }
    render();
  }

  /* ================= SPORTS TRIVIA ================= */
  function trivia() {
    var bank = (window.BAR_TRIVIA || []).slice(0, 163);
    if (bank.length < 10) { view(backBar('SPORTS TRIVIA') + '<div class="empty">Trivia isn’t loaded right now.<br>Try again in a minute.</div>'); wireBack(); return; }
    var qs = shuffle(bank).slice(0, 10), i = 0, score = 0, right = 0, LIM = 15;
    function ask() {
      if (i >= qs.length) return end();
      var q = qs[i], opts = shuffle(q.slice(1)), t0 = Date.now(), answered = false;
      view(backBar('SPORTS TRIVIA') +
        '<div class="gm-hud"><div><b>' + (i + 1) + '/10</b><small>QUESTION</small></div><div><b>' + score + '</b><small>SCORE</small></div><div><b id="tv-t">' + LIM + '</b><small>SECONDS</small></div></div>' +
        '<div class="tv-bar"><i id="tv-b"></i></div><div class="tv-q">' + esc(q[0]) + '</div>' +
        opts.map(function (o, k) { return '<button class="tv-a" data-k="' + k + '">' + esc(o) + '</button>'; }).join(''));
      wireBack();
      var btns = root.querySelectorAll('.tv-a');
      function reveal(pick) {
        if (answered) return; answered = true;
        var left = Math.max(0, LIM - (Date.now() - t0) / 1000), ok = pick >= 0 && opts[pick] === q[1];
        if (ok) { right++; score += 100 + Math.round(left / LIM * 50); }
        btns.forEach(function (b, k) { if (opts[k] === q[1]) b.classList.add('ok'); else if (k === pick) b.classList.add('no'); b.disabled = true; });
        later(function () { i++; ask(); }, ok ? 1000 : 1700);
      }
      btns.forEach(function (b) { b.addEventListener('click', function () { reveal(+b.getAttribute('data-k')); }); });
      every(function () {
        if (answered) return;
        var left = Math.max(0, LIM - (Date.now() - t0) / 1000);
        var tt = $('#tv-t'), bb = $('#tv-b'); if (tt) tt.textContent = Math.ceil(left); if (bb) bb.style.width = (left / LIM * 100) + '%';
        if (left <= 0) reveal(-1);
      }, 250);
    }
    function end() {
      var isNew = setBest('tv', score);
      var grade = right >= 9 ? 'HALL OF FAMER' : right >= 7 ? 'ALL-STAR' : right >= 5 ? 'STARTER' : right >= 3 ? 'BENCH WARMER' : 'STILL IN THE PARKING LOT';
      view(backBar('SPORTS TRIVIA') + '<div class="gm-box"><div class="gm-msg">' + grade + '</div><div class="gm-big">' + score + '</div><div class="gm-msg">' + right + ' OF 10 RIGHT</div><div class="gm-msg ' + (isNew ? 'gm-new' : '') + '">' + (isNew ? 'NEW BEST!' : 'BEST: ' + best('tv')) + '</div></div>' +
        '<button class="gm-btn" id="tv-again">Play again</button>');
      wireBack(); $('#tv-again').addEventListener('click', trivia);
    }
    ask();
  }


  /* ================= BOOTY HUNT ================= */
  var BH_MAX = 1500;
  function bhBase() { var S = window.BAR_SETTINGS || {}; return String(S.pollUrl || '').replace(/\/$/, ''); }
  function bhDevice() {
    try { var d = localStorage.getItem('barm:dev'); if (!/^[A-Za-z0-9_-]{8,64}$/.test(d || '')) { d = 'm' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); localStorage.setItem('barm:dev', d); } return d; } catch (e) { return 'm' + Math.random().toString(36).slice(2, 14); }
  }
  function bhName(v) { try { if (v === undefined) return localStorage.getItem('barm:name') || ''; localStorage.setItem('barm:name', v); } catch (e) { /* ignore */ } return v || ''; }
  function bhBoard(cb) {
    var base = bhBase(); if (!base) return cb(null);
    var done = false; function fin(v) { if (!done) { done = true; cb(v); } }
    var t = setTimeout(function () { fin(null); }, 6000);
    fetch(base + '/dig/board', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { clearTimeout(t); fin(j && j.top ? j.top : null); }).catch(function () { clearTimeout(t); fin(null); });
  }
  function bhBoardHtml(top, me) {
    if (!top) return '<div class="bh-lb"><div class="bh-lbh">BAR LEADERBOARD</div><div class="bh-none">Leaderboard is warming up. Your score still counts on your phone.</div></div>';
    if (!top.length) return '<div class="bh-lb"><div class="bh-lbh">BAR LEADERBOARD</div><div class="bh-none">No scores yet. Be the first on the board.</div></div>';
    var h = '<div class="bh-lb"><div class="bh-lbh">BAR LEADERBOARD</div>';
    top.forEach(function (r, i) { h += '<div class="bh-r' + (me && r.n.toLowerCase() === me.toLowerCase() ? ' me' : '') + '"><b>' + (i + 1) + '</b><span>' + esc(r.n) + '</span><i>' + r.s + '</i></div>'; });
    return h + '</div>';
  }
  function bootyHunt() {
    view(backBar('BOOTY HUNT') +
      '<div class="gm-box"><div class="bh-flag">BOOTY HUNT</div>' +
      '<div class="bh-rules">25 squares. Gold coins and chests are worth more the longer you go without a skull. Three skulls and the hunt is over.</div>' +
      '<button class="gm-btn" id="bh-go">Start digging</button></div><div id="bh-lb"></div>');
    wireBack();
    $('#bh-go').addEventListener('click', bhPlay);
    bhBoard(function (top) { var el = $('#bh-lb'); if (el) el.innerHTML = bhBoardHtml(top, bhName()); });
  }
  function bhPlay() {
    var cells = [], i;
    for (i = 0; i < 14; i++) cells.push('c');
    for (i = 0; i < 3; i++) cells.push('t');
    for (i = 0; i < 8; i++) cells.push('s');
    cells = shuffle(cells);
    var lives = 3, score = 0, streak = 0, left = 17, over = false;
    var h = backBar('BOOTY HUNT') + '<div class="gm-hud"><div><b id="bh-l">&#9829;&#9829;&#9829;</b><small>LIVES</small></div><div><b id="bh-x">x1</b><small>STREAK</small></div><div><b id="bh-s">0</b><small>GOLD</small></div></div><div class="bh-grid">';
    for (i = 0; i < 25; i++) h += '<button class="bh-c" data-i="' + i + '" aria-label="Dig square ' + (i + 1) + '"></button>';
    h += '</div><div class="gm-msg" id="bh-m">TAP A SQUARE TO DIG</div>';
    view(h);
    var btns = root.querySelectorAll('.bh-c');
    function hud() {
      var hearts = ''; for (var k = 0; k < 3; k++) hearts += k < lives ? '&#9829;' : '<u>&#9829;</u>';
      $('#bh-l').innerHTML = hearts; $('#bh-x').textContent = 'x' + Math.min(streak + 1, 5); $('#bh-s').textContent = score;
    }
    function msg(t, cls) { var m = $('#bh-m'); if (m) { m.textContent = t; m.className = 'gm-msg ' + (cls || ''); } }
    [].forEach.call(btns, function (b) {
      b.addEventListener('click', function () {
        if (over || b.disabled) return;
        var k = +b.getAttribute('data-i'), v = cells[k]; b.disabled = true;
        if (v === 's') {
          lives--; streak = 0; b.className = 'bh-c skull'; b.innerHTML = '&#9760;'; msg('SKULL! ' + (lives ? lives + ' LEFT' : 'THAT’S IT'), 'gm-bad');
          try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) { /* ignore */ }
          if (lives <= 0) { over = true; reveal(); later(end, 1400); }
        } else {
          var mult = Math.min(streak + 1, 5), gain = (v === 't' ? 50 : 10) * mult; streak++; left--; score += gain;
          b.className = 'bh-c ' + (v === 't' ? 'chest' : 'coin'); b.innerHTML = v === 't' ? '&#128176;' : '&#129689;';
          msg((v === 't' ? 'TREASURE +' : 'GOLD +') + gain, 'gm-new');
          if (left <= 0) { over = true; reveal(); later(end, 1200); }
        }
        hud();
      });
    });
    function reveal() {
      [].forEach.call(btns, function (b, k) {
        if (b.disabled) return; b.disabled = true; b.className = 'bh-c dim ' + (cells[k] === 's' ? 'skull' : cells[k] === 't' ? 'chest' : 'coin');
        b.innerHTML = cells[k] === 's' ? '&#9760;' : cells[k] === 't' ? '&#128176;' : '&#129689;';
      });
    }
    function end() {
      var isNew = setBest('bh', score);
      var grade = score >= 800 ? 'PIRATE KING' : score >= 500 ? 'FIRST MATE' : score >= 250 ? 'DECKHAND' : score >= 100 ? 'LANDLUBBER' : 'WALKED THE PLANK';
      view(backBar('BOOTY HUNT') + '<div class="gm-box"><div class="gm-msg">' + grade + '</div><div class="gm-big">' + score + '</div>' +
        '<div class="gm-msg ' + (isNew ? 'gm-new' : '') + '">' + (isNew ? 'NEW PERSONAL BEST!' : 'BEST: ' + best('bh')) + '</div></div>' +
        '<div class="bh-post" id="bh-post"></div><div id="bh-lb"></div>' +
        '<div style="padding:0 14px"><button class="gm-btn" id="bh-again">Dig again</button></div>');
      wireBack(); $('#bh-again').addEventListener('click', bhPlay);
      if (score > 0) postForm(); else refresh('');
    }
    function refresh(me) { bhBoard(function (top) { var el = $('#bh-lb'); if (el) el.innerHTML = bhBoardHtml(top, me); }); }
    function postForm() {
      var box = $('#bh-post'), saved = bhName();
      if (!bhBase()) { refresh(''); return; }
      if (saved) { send(saved); return; }
      box.innerHTML = '<input id="bh-n" maxlength="20" autocomplete="nickname" placeholder="Your name or nickname"><button class="gm-btn alt" id="bh-p">Post my score</button><div class="bh-err" id="bh-e"></div>';
      refresh('');
      $('#bh-p').addEventListener('click', function () { var v = ($('#bh-n').value || '').trim(); if (v.length < 2) { $('#bh-e').textContent = 'Type a name, at least 2 letters.'; return; } send(v); });
    }
    function send(name) {
      var box = $('#bh-post'); box.innerHTML = '<div class="bh-note">POSTING TO THE BAR BOARD...</div>';
      var done = false, t = setTimeout(function () { fail('Could not reach the board. Try again.'); }, 8000);
      function fail(txt) { if (done) return; done = true; clearTimeout(t); retry(txt, name); }
      fetch(bhBase() + '/dig', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ name: name, device: bhDevice(), score: score }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (o) {
          if (done) return; done = true; clearTimeout(t);
          if (!o.ok) { retry(o.j && o.j.error || 'Could not post.', name); return; }
          bhName(o.j.name);
          box.innerHTML = '<div class="bh-note ok">' + (o.j.isBest ? 'POSTED' : 'YOUR BEST ON THE BOARD IS ' + o.j.best) + ' &middot; #' + o.j.rank + ' AS ' + esc(o.j.name).toUpperCase() + '</div>';
          refresh(o.j.name);
        }).catch(function () { fail('Could not reach the board. Try again.'); });
    }
    function retry(txt, name) {
      var box = $('#bh-post'); if (!box) return;
      box.innerHTML = '<input id="bh-n" maxlength="20" placeholder="Your name or nickname" value="' + esc(name) + '"><button class="gm-btn alt" id="bh-p">Post my score</button><div class="bh-err" id="bh-e">' + esc(txt) + '</div>';
      refresh('');
      $('#bh-p').addEventListener('click', function () { var v = ($('#bh-n').value || '').trim(); if (v.length < 2) { $('#bh-e').textContent = 'Type a name, at least 2 letters.'; return; } bhName(''); send(v); });
    }
    hud();
  }


  /* ================= SPEAR TOSS (FSU) ================= */
  var SS_GATOR = '<svg viewBox="0 0 96 44" aria-hidden="true"><path d="M2 26c10-2 16-6 24-9 8-3 20-2 30 0 10 2 18 6 26 6 5 0 9 1 12 3-4 4-10 4-16 3-9-1-12 2-24 2-10 0-14-3-24-3-7 0-12 1-17 3 1-2 0-4-11-5z" fill="#fa4616"/><path d="M26 28c8 3 16 3 26 3 10 0 14-3 24-2-4 5-12 7-22 7-12 0-22-2-28-8z" fill="#0021a5"/><path d="M30 17l3-5 3 5M42 15l3-6 3 6M54 16l3-5 3 5" fill="#0021a5"/><path d="M38 38l-4 6h8zM68 38l-3 6h8z" fill="#0021a5"/><circle cx="78" cy="19" r="3" fill="#fff"/><circle cx="79" cy="19" r="1.4" fill="#111"/><path d="M84 25l3 3 3-3 3 3 3-3" fill="none" stroke="#fff" stroke-width="1.6"/></svg>';
  var SS_IBIS = '<svg viewBox="0 0 74 54" aria-hidden="true"><ellipse cx="34" cy="30" rx="22" ry="13" fill="#f47321"/><path d="M16 28c8-12 24-14 36-4-8 4-20 8-36 4z" fill="#005030"/><path d="M12 30L2 38l12 0z" fill="#005030"/><path d="M50 24c4-8 6-13 12-14" fill="none" stroke="#f47321" stroke-width="6" stroke-linecap="round"/><circle cx="63" cy="10" r="5.5" fill="#f47321"/><circle cx="64.5" cy="9" r="1.6" fill="#fff"/><circle cx="65" cy="9" r=".8" fill="#111"/><path d="M67 11c4 1 5 5 3 10" fill="none" stroke="#005030" stroke-width="3" stroke-linecap="round"/><path d="M30 42l-2 10M40 42l2 10" stroke="#005030" stroke-width="2.5" stroke-linecap="round"/></svg>';
  function spearToss() {
    var T = 30, score = 0, combo = 0, hits = 0, throws = 0, over = false, targets = [], spears = [];
    view(backBar('SPEAR TOSS') +
      '<div class="gm-hud"><div><b id="ss-s">0</b><small>SCORE</small></div><div><b id="ss-c">x1</b><small>COMBO</small></div><div><b id="ss-t">' + T + '</b><small>SECONDS</small></div></div>' +
      '<div class="pt-area ss-area" id="ss-a"><div class="ss-hint" id="ss-h">TAP WHERE THE SPEAR SHOULD LAND. LEAD YOUR TARGET.</div><div class="ss-water"></div></div>');
    wireBack(); focusGame();
    var area = $('#ss-a'), t0 = performance.now(), last = t0, spawnAt = 0.2, raf = 0, FLY = 0.24;
    cleanups.push(function () { over = true; cancelAnimationFrame(raf); });
    function pop(x, y, txt, col) {
      var d = document.createElement('div'); d.className = 'pt-pop'; d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.color = col; d.textContent = txt;
      area.appendChild(d); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 700);
    }
    function spawn(elapsed) {
      var w = area.clientWidth || 340, ibis = Math.random() < 0.38, lane = rnd(4), dir = Math.random() < 0.5 ? 1 : -1;
      var tw = ibis ? 60 : 84, th = ibis ? 44 : 40, sp = (ibis ? 120 : 70) + rnd(50) + elapsed * 2;
      var el = document.createElement('div'); el.className = 'ss-t ' + (ibis ? 'ibis' : 'gator'); el.style.width = tw + 'px'; el.style.height = th + 'px';
      el.innerHTML = ibis ? SS_IBIS : SS_GATOR;
      if (dir < 0) el.firstChild.style.transform = 'scaleX(-1)';
      var y = 24 + lane * 66 + rnd(14), x = dir > 0 ? -tw : w;
      el.style.top = y + 'px'; el.style.left = x + 'px';
      area.appendChild(el);
      targets.push({ el: el, x: x, y: y, w: tw, h: th, v: dir * sp, pts: ibis ? 20 : 10, ibis: ibis });
    }
    area.addEventListener('pointerdown', function (e) {
      if (over) return; e.preventDefault();
      var h = $('#ss-h'); if (h && h.parentNode) h.parentNode.removeChild(h);
      var r = area.getBoundingClientRect(), tx = e.clientX - r.left, ty = e.clientY - r.top, sx = r.width / 2, sy = r.height + 10;
      var sp = document.createElement('div'); sp.className = 'ss-sp'; area.appendChild(sp);
      var ang = Math.atan2(tx - sx, sy - ty) * 180 / Math.PI;
      sp.style.transform = 'translate(' + sx + 'px,' + sy + 'px) rotate(' + ang + 'deg)';
      spears.push({ el: sp, sx: sx, sy: sy, tx: tx, ty: ty, ang: ang, t: 0 });
      throws++;
    });
    function land(s) {
      var hit = null, k;
      for (k = 0; k < targets.length; k++) {
        var t = targets[k];
        if (s.tx >= t.x - 10 && s.tx <= t.x + t.w + 10 && s.ty >= t.y - 10 && s.ty <= t.y + t.h + 10) { hit = t; break; }
      }
      if (hit) {
        combo++; hits++;
        var mult = Math.min(1 + Math.floor(combo / 3), 4), gain = hit.pts * mult; score += gain;
        pop(s.tx - 10, s.ty - 24, '+' + gain, hit.ibis ? '#6fe39a' : '#ffb81c');
        hit.dead = true; if (hit.el.parentNode) hit.el.parentNode.removeChild(hit.el);
        $('#ss-s').textContent = score;
      } else {
        combo = 0;
        pop(s.tx - 8, s.ty - 24, 'MISS', '#9aa8c6');
      }
      $('#ss-c').textContent = 'x' + Math.min(1 + Math.floor(combo / 3), 4);
      s.el.className = 'ss-sp stuck';
      s.el.style.transform = 'translate(' + s.tx + 'px,' + s.ty + 'px) rotate(' + s.ang + 'deg)';
      setTimeout(function () { if (s.el.parentNode) s.el.parentNode.removeChild(s.el); }, 500);
    }
    function frame(now) {
      if (over) return;
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var elapsed = (now - t0) / 1000, left = Math.max(0, T - elapsed), w = area.clientWidth || 340;
      $('#ss-t').textContent = Math.ceil(left);
      if (elapsed >= spawnAt && targets.length < 10) { spawn(elapsed); spawnAt = elapsed + Math.max(0.45, 0.9 - elapsed * 0.012); }
      targets = targets.filter(function (t) {
        if (t.dead) return false;
        t.x += t.v * dt; t.el.style.left = t.x + 'px';
        if ((t.v > 0 && t.x > w + 4) || (t.v < 0 && t.x < -t.w - 4)) { if (t.el.parentNode) t.el.parentNode.removeChild(t.el); return false; }
        return true;
      });
      spears = spears.filter(function (s) {
        s.t += dt / FLY;
        if (s.t >= 1) { land(s); return false; }
        var x = s.sx + (s.tx - s.sx) * s.t, y = s.sy + (s.ty - s.sy) * s.t;
        s.el.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + s.ang + 'deg)';
        return true;
      });
      if (left <= 0) return end();
      raf = requestAnimationFrame(frame);
    }
    function end() {
      over = true;
      var isNew = setBest('ss', score), acc = throws ? Math.round(hits / throws * 100) : 0;
      var grade = score >= 400 ? 'WAR CHANT LEGEND' : score >= 250 ? 'DEADEYE' : score >= 120 ? 'STEADY ARM' : score >= 40 ? 'WARMING UP' : 'BACK TO THE PRACTICE FIELD';
      view(backBar('SPEAR TOSS') + '<div class="gm-box"><div class="gm-msg">' + grade + '</div><div class="gm-big">' + score + '</div>' +
        '<div class="gm-msg">' + hits + ' HITS &middot; ' + acc + '% ACCURACY</div>' +
        '<div class="gm-msg ' + (isNew ? 'gm-new' : '') + '">' + (isNew ? 'NEW BEST!' : 'BEST: ' + best('ss')) + '</div></div>' +
        '<button class="gm-btn" id="ss-again">Throw again</button>');
      wireBack(); $('#ss-again').addEventListener('click', spearToss);
    }
    raf = requestAnimationFrame(frame);
  }

  /* ================= STORM SURGE ================= */
  var SZ_GK = '<svg viewBox="0 0 56 56"><circle cx="28" cy="12" r="9" fill="#e8eefb"/><rect x="21" y="9" width="14" height="7" rx="2" fill="#1c2540"/><rect x="14" y="21" width="28" height="22" rx="7" fill="#cfd8ea"/><rect x="16" y="42" width="9" height="14" rx="3" fill="#8aa0cc"/><rect x="31" y="42" width="9" height="14" rx="3" fill="#8aa0cc"/><rect x="5" y="26" width="9" height="16" rx="3" fill="#8aa0cc"/><rect x="42" y="26" width="9" height="16" rx="3" fill="#8aa0cc"/></svg>';
  function stormSurge() {
    var T = 30, score = 0, combo = 0, goals = 0, shots = 0, over = false, pucks = [];
    view(backBar('STORM SURGE') +
      '<div class="gm-hud"><div><b id="sz-s">0</b><small>SCORE</small></div><div><b id="sz-c">x1</b><small>COMBO</small></div><div><b id="sz-t">' + T + '</b><small>SECONDS</small></div></div>' +
      '<div class="pt-area sz-area" id="sz-a"><div class="sz-swirl"></div><div class="sz-wind" id="sz-w"></div>' +
      '<div class="sz-bolt" id="sz-b"></div><div class="sz-goal" id="sz-g"><div class="sz-gk" id="sz-k">' + SZ_GK + '</div></div>' +
      '<div class="sz-ice"></div><div class="sz-flash" id="sz-f"></div>' +
      '<div class="ss-hint sz-hint" id="sz-h">TAP WHERE YOU WANT TO SHOOT. THE WIND PUSHES THE PUCK. SHOOT WHEN A BOLT FREEZES THE GOALIE.</div></div>');
    wireBack(); focusGame();
    var area = $('#sz-a'), goal = $('#sz-g'), gk = $('#sz-k'), bolt = $('#sz-b'), flash = $('#sz-f'), wEl = $('#sz-w');
    var w = area.clientWidth || 340, h = area.clientHeight || 430;
    var gl = Math.round(w * 0.15), gwid = Math.round(w * 0.7), gw = Math.max(64, Math.round(w * 0.24)), goalBottom = 90;
    goal.style.left = gl + 'px'; goal.style.width = gwid + 'px';
    var gx = gwid / 2, gdir = 1, stunUntil = 0, warnAt = 4.5, strikeAt = 0, wind = 0, windAt = 5, last = performance.now(), t0 = last, coolUntil = 0, raf = 0, FLY = 0.3;
    cleanups.push(function () { over = true; cancelAnimationFrame(raf); });
    function pop(x, y, txt, col) {
      var d = document.createElement('div'); d.className = 'pt-pop'; d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.color = col; d.textContent = txt;
      area.appendChild(d); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 700);
    }
    function windText() {
      var a = Math.abs(wind), s = 'WIND ';
      if (!a) return 'WIND CALM';
      for (var i = 0; i < a; i++) s += String.fromCharCode(wind < 0 ? 8592 : 8594);
      return s;
    }
    function setStatus(txt, col) { wEl.textContent = txt; wEl.style.color = col || ''; }
    setStatus(windText());
    area.addEventListener('pointerdown', function (e) {
      if (over) return; e.preventDefault();
      var now = performance.now();
      if (now < coolUntil) return;
      coolUntil = now + 650;
      var hnt = $('#sz-h'); if (hnt && hnt.parentNode) hnt.parentNode.removeChild(hnt);
      var r = area.getBoundingClientRect(), tx = e.clientX - r.left;
      var el = document.createElement('div'); el.className = 'sz-p'; area.appendChild(el);
      pucks.push({ el: el, sx: w / 2, sy: h - 30, lx: tx + wind * 24, ly: goalBottom, t: 0 });
      shots++;
    });
    function land(p) {
      var elapsed = (performance.now() - t0) / 1000, stunned = elapsed < stunUntil;
      var gabs = gl + gx, wide = p.lx < gl + 4 || p.lx > gl + gwid - 4;
      if (wide) { combo = 0; pop(p.lx - 22, goalBottom + 6, 'WIDE', '#9aa8c6'); }
      else if (Math.abs(p.lx - gabs) <= gw / 2 + 5) { combo = 0; pop(p.lx - 24, goalBottom + 6, 'SAVED', '#ff8a8a'); }
      else {
        combo++; goals++;
        var mult = Math.min(1 + Math.floor(combo / 3), 3), gain = 10 * mult * (stunned ? 2 : 1); score += gain;
        pop(p.lx - 22, goalBottom + 6, '+' + gain, stunned ? '#8fd0ff' : '#ffd24a');
        $('#sz-s').textContent = score;
      }
      $('#sz-c').textContent = 'x' + Math.min(1 + Math.floor(combo / 3), 3);
      if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
    }
    function frame(now) {
      if (over) return;
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var elapsed = (now - t0) / 1000, left = Math.max(0, T - elapsed), stunned = elapsed < stunUntil;
      $('#sz-t').textContent = Math.ceil(left);
      if (!stunned) {
        var sp = 130 + elapsed * 5, lo = gw / 2, hi = gwid - gw / 2;
        gx += gdir * sp * dt;
        if (gx > hi) { gx = hi; gdir = -1; } else if (gx < lo) { gx = lo; gdir = 1; }
      }
      gk.style.left = gx + 'px';
      gk.className = 'sz-gk' + (stunned ? ' stun' : '');
      if (elapsed >= windAt) { wind = rnd(5) - 2; windAt = elapsed + 5 + rnd(3); if (!strikeAt && !stunned) setStatus(windText()); }
      if (warnAt && elapsed >= warnAt && !strikeAt) {
        strikeAt = elapsed + 0.8; setStatus('BOLT INCOMING', '#8fd0ff'); bolt.className = 'sz-bolt warn';
      }
      if (strikeAt) {
        bolt.style.left = (gl + gx) + 'px';
        if (elapsed >= strikeAt) {
          stunUntil = elapsed + 1.6; strikeAt = 0; warnAt = elapsed + 5 + rnd(3);
          bolt.className = 'sz-bolt hit'; flash.className = 'sz-flash on';
          setTimeout(function () { bolt.className = 'sz-bolt'; flash.className = 'sz-flash'; }, 220);
          setStatus('POWER PLAY x2', '#ffd24a');
        }
      } else if (!stunned && wEl.style.color) { setStatus(windText()); }
      pucks = pucks.filter(function (p) {
        p.t += dt / FLY;
        if (p.t >= 1) { land(p); return false; }
        var x = p.sx + (p.lx - p.sx) * p.t, y = p.sy + (p.ly - p.sy) * p.t;
        p.el.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + (1 - 0.35 * p.t) + ')';
        return true;
      });
      if (left <= 0 && !pucks.length) return end();
      if (left <= 0 && elapsed > T + 0.6) return end();
      raf = requestAnimationFrame(frame);
    }
    function end() {
      over = true;
      var isNew = setBest('sz', score), acc = shots ? Math.round(goals / shots * 100) : 0;
      var grade = score >= 600 ? 'CATEGORY 5 SNIPER' : score >= 400 ? 'STORM SURGER' : score >= 200 ? 'RAIN DELAY' : score >= 70 ? 'PARTLY CLOUDY' : 'SHAKE OFF THE RUST';
      view(backBar('STORM SURGE') + '<div class="gm-box"><div class="gm-msg">' + grade + '</div><div class="gm-big">' + score + '</div>' +
        '<div class="gm-msg">' + goals + ' GOALS &middot; ' + acc + '% OF SHOTS</div>' +
        '<div class="gm-msg ' + (isNew ? 'gm-new' : '') + '">' + (isNew ? 'NEW BEST!' : 'BEST: ' + best('sz')) + '</div></div>' +
        '<button class="gm-btn" id="sz-again">Shoot again</button>');
      wireBack(); $('#sz-again').addEventListener('click', stormSurge);
    }
    raf = requestAnimationFrame(frame);
  }

  /* ================= hook into the page ================= */
  M.gamesTab = function (el) {
    root = el;
    if (el.getAttribute('data-ready')) return;
    el.setAttribute('data-ready', '1');
    menu();
  };
})();
