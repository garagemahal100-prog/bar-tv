(function () {
  var S = window.BAR_SETTINGS || {};
  var base = (S.pollUrl || '').replace(/\/$/, '');
  var TZ = 'America/New_York';
  var stage = document.getElementById('stage');
  var data = null, offline = false, pi = -1, started = Date.now(), pair = null;
  var MON = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  var DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  var DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var PAGES = [['month', 22], ['week', 22], ['agenda', 22], ['todo', 16], ['rem', 16]];

  function fit() {
    var de = document.documentElement;
    var w = de.clientWidth || innerWidth, h = de.clientHeight || innerHeight;
    var k = Math.min(w / 1920, h / 1080);
    stage.style.transform = 'translate(' + ((w - 1920 * k) / 2) + 'px,' + ((h - 1080 * k) / 2) + 'px) scale(' + k + ')';
  }
  fit(); window.addEventListener('resize', fit); window.addEventListener('orientationchange', fit); window.addEventListener('load', fit); setInterval(fit, 2000);

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function p2(n) { return n < 10 ? '0' + n : '' + n; }
  function dn(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 864e5); }
  function dp(n) { var x = new Date(n * 864e5); return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate(), w: x.getUTCDay() }; }
  function ds(n) { var p = dp(n); return p.y + '-' + p2(p.m) + '-' + p2(p.d); }
  function pdn(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? dn(+m[1], +m[2], +m[3]) : 0; }
  function nowET() {
    var o = {};
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(function (x) { o[x.type] = x.value; });
    return { day: dn(+o.year, +o.month, +o.day), h: +o.hour, mi: +o.minute };
  }
  function t12(tm) {
    if (!tm) return '';
    var h = +tm.slice(0, 2), m = tm.slice(3, 5);
    return (h % 12 || 12) + (m === '00' ? '' : ':' + m) + (h < 12 ? 'a' : 'p');
  }
  function hue(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % 6; }
  function clockText() {
    var n = nowET(), p = dp(n.day), h = n.h % 12 || 12;
    return DOW[p.w] + ' ' + MON[p.m - 1].slice(0, 3) + ' ' + p.d + '  ' + h + ':' + p2(n.mi) + (n.h < 12 ? ' AM' : ' PM');
  }

  /* ---- reminders ---- */
  function remOn(r, n) {
    var s = pdn(r.date);
    if (!s || n < s) return false;
    var a = dp(s), b = dp(n);
    if (r.rep === 'daily') return true;
    if (r.rep === 'weekly') { var ds2 = r.days && r.days.length ? r.days : [a.w]; return ds2.indexOf(b.w) >= 0; }
    if (r.rep === 'monthly') return a.d === b.d;
    if (r.rep === 'yearly') return a.d === b.d && a.m === b.m;
    return n === s;
  }
  function remsOn(n) {
    var out = [], l = (data && data.rem) || [];
    for (var i = 0; i < l.length; i++) if (remOn(l[i], n)) out.push(l[i]);
    out.sort(function (a, b) { return (a.time || '99').localeCompare(b.time || '99'); });
    return out;
  }
  function eventsOn(n) {
    var out = [], l = (data && data.events) || [], s = ds(n);
    for (var i = 0; i < l.length; i++) if (l[i].d <= s && l[i].e >= s) out.push(l[i]);
    out.sort(function (a, b) { return (b.ad ? 1 : 0) - (a.ad ? 1 : 0) || (a.tm || '').localeCompare(b.tm || ''); });
    return out;
  }
  function evHtml(e, day) {
    var cls = 'ev c' + hue(e.t) + (e.ad ? ' ad' : '');
    var tm = e.ad ? '' : '<b>' + t12(e.tm) + '</b>';
    var lbl = e.ad && e.d !== e.e && ds(day) !== e.d ? e.t + ' (cont.)' : e.t;
    return '<div class="' + cls + '">' + tm + '<span>' + esc(lbl) + '</span></div>';
  }
  function rmHtml(r) { return '<div class="rm">' + (r.time ? '<b>' + t12(r.time) + '</b>' : '') + '<span>' + esc(r.text) + '</span></div>'; }
  function dayItems(n, max, noDaily) {
    var items = [], ev = eventsOn(n), rm = remsOn(n), i;
    if (noDaily) rm = rm.filter(function (r) { return r.rep !== 'daily'; });
    for (i = 0; i < ev.length; i++) items.push(evHtml(ev[i], n));
    for (i = 0; i < rm.length; i++) items.push(rmHtml(rm[i]));
    if (items.length > max) { var extra = items.length - (max - 1); items = items.slice(0, max - 1); items.push('<div class="more">+' + extra + ' more</div>'); }
    return items.join('');
  }

  /* ---- pages ---- */
  function frame(title, body, idx) {
    var dots = '';
    for (var i = 0; i < PAGES.length; i++) dots += '<i' + (i === idx ? ' class="a"' : '') + '></i>';
    return '<div class="hm"><div class="hm-top"><h1>' + title + '</h1><div class="hm-clock">' + clockText() + '</div></div><div class="hm-body">' + body + '</div>' +
      '<div class="hm-foot"><span>' + (offline ? 'OFFLINE - SHOWING LAST UPDATE' : '') + '</span><div class="hm-dots">' + dots + '</div></div></div>';
  }
  function month(idx) {
    var t = nowET().day, tp = dp(t), first = dn(tp.y, tp.m, 1), last = dn(tp.y, tp.m + 1, 1) - 1;
    var start = first - dp(first).w, rows = Math.ceil((last - start + 1) / 7), h = Math.floor((1080 - 120 - 64 - 26 - 40 - 6 * 7) / rows);
    var max = Math.max(2, Math.floor((h - 56) / 33)), g = '';
    for (var i = 0; i < 7; i++) g += '<div class="mo-h">' + DOW[i] + '</div>';
    for (var n = start; n < start + rows * 7; n++) {
      var p = dp(n);
      g += '<div class="mo-c' + (n === t ? ' today' : '') + (p.m !== tp.m ? ' dim' : '') + '" style="height:' + h + 'px"><div class="mo-n">' + p.d + '</div>' + dayItems(n, max, true) + '</div>';
    }
    return frame(MON[tp.m - 1] + ' ' + tp.y, '<div class="mo">' + g + '</div>', idx);
  }
  function week(idx) {
    var t = nowET().day, s = t - dp(t).w, g = '';
    for (var n = s; n < s + 7; n++) {
      var p = dp(n), items = dayItems(n, 8);
      g += '<div class="wk-d' + (n === t ? ' today' : '') + '"><div class="wk-h"><b>' + DOW[p.w] + '</b><span>' + p.d + '</span></div>' + (items || '<div class="wk-e">-</div>') + '</div>';
    }
    var a = dp(s), b = dp(s + 6);
    return frame('THIS WEEK', '<div class="wk" style="height:' + (1080 - 120 - 64 - 26) + 'px">' + g + '</div>', idx);
  }
  function agenda(idx) {
    var t = nowET().day, today = dayItems(t, 9), r = '';
    for (var n = t + 1; n <= t + 5; n++) {
      var p = dp(n), it = dayItems(n, 4);
      r += '<div class="ag-day"><h3>' + (n === t + 1 ? 'TOMORROW' : DOW[p.w] + ' ' + MON[p.m - 1].slice(0, 3) + ' ' + p.d) + '</h3>' + (it || '<div class="ag-empty" style="font-size:30px;margin:0">Nothing planned</div>') + '</div>';
    }
    var body = '<div class="ag" style="height:' + (1080 - 120 - 64 - 26) + 'px"><div class="ag-t"><h2>TODAY</h2>' + (today || '<div class="ag-empty">Nothing planned today</div>') + '</div><div class="ag-r"><h2>COMING UP</h2>' + r + '</div></div>';
    return frame('TODAY &amp; COMING UP', body, idx);
  }
  function todo(idx) {
    var l = (data && data.todos) || [], open = [], done = [], i;
    for (i = 0; i < l.length; i++) (l[i].done ? done : open).push(l[i]);
    var h = '';
    if (!l.length) h = '<div class="empty">NOTHING ON THE LIST</div>';
    else {
      h = '<div class="td">';
      for (i = 0; i < open.length && i < 16; i++) h += '<div class="td-i"><span>' + esc(open[i].text) + '</span></div>';
      if (open.length > 16) h += '<div class="td-s">+' + (open.length - 16) + ' MORE</div>';
      if (!open.length) h += '<div class="td-s">ALL DONE</div>';
      if (done.length) {
        h += '<div class="td-s">DONE</div>';
        for (i = 0; i < done.length && i < 6; i++) h += '<div class="td-i done"><span>' + esc(done[i].text) + '</span></div>';
      }
      h += '</div>';
    }
    return frame('TO DO', h, idx);
  }
  function repLabel(r) {
    if (r.rep === 'daily') return 'every day';
    if (r.rep === 'weekly') {
      var d = r.days && r.days.length ? r.days : [dp(pdn(r.date)).w];
      return d.length === 7 ? 'every day' : 'every ' + d.map(function (x) { return DOW[x].toLowerCase(); }).join(', ');
    }
    if (r.rep === 'monthly') return 'monthly';
    if (r.rep === 'yearly') return 'yearly';
    return 'once';
  }
  function rems(idx) {
    var t = nowET().day, l = (data && data.rem) || [], rows = [], i, k;
    for (i = 0; i < l.length; i++) {
      for (k = t; k < t + 400; k++) if (remOn(l[i], k)) { rows.push({ r: l[i], n: k }); break; }
    }
    rows.sort(function (a, b) { return a.n - b.n || (a.r.time || '').localeCompare(b.r.time || ''); });
    var h = '';
    if (!rows.length) h = '<div class="empty">NO REMINDERS</div>';
    for (i = 0; i < rows.length && i < 12; i++) {
      var x = rows[i], p = dp(x.n), lab = x.n === t ? 'TODAY' : x.n === t + 1 ? 'TOMORROW' : DOW[p.w] + ' ' + MON[p.m - 1].slice(0, 3) + ' ' + p.d;
      h += '<div class="rl-i' + (x.n === t ? ' now' : '') + '"><div class="d">' + lab + (x.r.time ? '<small>' + t12(x.r.time) + '</small>' : '') + '</div><div class="w">' + esc(x.r.text) + '</div><div class="r">' + repLabel(x.r) + '</div></div>';
    }
    return frame('REMINDERS', h, idx);
  }
  var BUILD = { month: month, week: week, agenda: agenda, todo: todo, rem: rems };

  /* ---- showing pages ---- */
  var layers = [document.createElement('div'), document.createElement('div')], cur = 0;
  layers.forEach(function (l) { l.className = 'layer'; stage.appendChild(l); });
  function show(html) {
    var nx = 1 - cur;
    layers[nx].innerHTML = html;
    layers[nx].className = 'layer on';
    layers[cur].className = 'layer';
    cur = nx;
  }
  function next() {
    var h = new Date().getHours();
    if (h === 4 && Date.now() - started > 3600000) { location.reload(); return; }
    var tv = null;
    try { tv = localStorage.getItem('hometv'); } catch (e) {}
    if (!tv || !data) { showPair(); setTimeout(next, 3000); return; }
    pi = (pi + 1) % PAGES.length;
    show(BUILD[PAGES[pi][0]](pi));
    setTimeout(next, PAGES[pi][1] * 1000);
  }

  /* ---- data and pairing ---- */
  function getTv() { try { return localStorage.getItem('hometv'); } catch (e) { return null; } }
  function load() {
    var tv = getTv();
    if (!tv || !base) return;
    var n = nowET().day;
    fetch(base + '/home?from=' + ds(n - 40) + '&to=' + ds(n + 70), { headers: { 'X-Home-Tv': tv }, cache: 'no-store' })
      .then(function (r) {
        if (r.status === 401) { try { localStorage.removeItem('hometv'); } catch (e) {} data = null; throw 0; }
        if (!r.ok) throw 1;
        return r.json();
      })
      .then(function (j) { data = j; offline = false; })
      .catch(function () { offline = true; });
  }
  function code6() {
    var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 6; i++) s += a.charAt(Math.floor(Math.random() * a.length));
    return s;
  }
  function showPair() {
    if (getTv()) { // connected, but the first load has not finished yet
      load();
      show('<div class="hm"><div class="pr"><h2>LOADING...</h2></div></div>');
      return;
    }
    if (!base) { show('<div class="hm"><div class="pr"><h2>NOT SET UP YET</h2></div></div>'); return; }
    if (!pair) pair = { code: code6(), at: Date.now() };
    if (Date.now() - pair.at > 540000) pair = { code: code6(), at: Date.now() };
    show('<div class="hm"><div class="pr"><h2>CONNECT THIS TV</h2><p>On your phone open garagemahalbeers.com/manage.html<br>Tap TV, then enter this code</p><div class="code">' + pair.code + '</div></div></div>');
    fetch(base + '/home/pair?code=' + pair.code, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (j.token) { try { localStorage.setItem('hometv', j.token); } catch (e) {} pair = null; load(); }
    }).catch(function () {});
  }
  setInterval(function () { load(); }, 60000);
  setInterval(function () {
    var c = document.querySelectorAll('.hm-clock');
    for (var i = 0; i < c.length; i++) c[i].textContent = clockText();
  }, 15000);
  load();
  setTimeout(next, 1200);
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
    v.src = 'data:video/mp4;base64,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';
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
    function play() { try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    function start() { try { document.body.appendChild(v); } catch (e) {} play(); wl(); }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { wl(); play(); } });
    ['keydown', 'click', 'touchstart'].forEach(function (n) { document.addEventListener(n, function () { play(); if (!lock) wl(); }, { passive: true }); });
    setInterval(function () { if (v.paused) play(); if (!lock) wl(); }, 30000);
  } catch (e) {}
})();
