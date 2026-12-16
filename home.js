(function () {
  var S = window.BAR_SETTINGS || {};
  var base = (S.pollUrl || '').replace(/\/$/, '');
  var TZ = 'America/New_York';
  var stage = document.getElementById('stage');
  var data = null, offline = false, pi = -1, started = Date.now(), pair = null;
  var MON = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  var DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  var DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var PAGES = [['bday', 20], ['month', 22], ['week', 22], ['school', 18], ['agenda', 22], ['todo', 16], ['rem', 16]];
  var school = null;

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

  /* ---- weather (Open-Meteo, no key) ---- */
  var WX = null, LAT = S.homeLat || 35.994, LON = S.homeLon || -78.899;
  try { var wc = JSON.parse(localStorage.getItem('homewx') || 'null'); if (wc && wc.at && wc.d) WX = wc; } catch (e) {}
  function wxOk() { return !!WX && Date.now() - WX.at < 4 * 3600000; }
  function wxLoad() {
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + LAT + '&longitude=' + LON + '&current=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=fahrenheit&timezone=America%2FNew_York&forecast_days=8')
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.daily || !j.current) throw 0;
        var d = {}, t = j.daily.time;
        for (var i = 0; i < t.length; i++) d[t[i]] = { c: j.daily.weather_code[i], hi: Math.round(j.daily.temperature_2m_max[i]), lo: Math.round(j.daily.temperature_2m_min[i]), p: j.daily.precipitation_probability_max[i] };
        WX = { at: Date.now(), t: Math.round(j.current.temperature_2m), c: j.current.weather_code, day: j.current.is_day !== 0, d: d };
        try { localStorage.setItem('homewx', JSON.stringify(WX)); } catch (e) {}
      }).catch(function () {});
  }
  function wxName(c) {
    if (c === 0) return 'Clear';
    if (c === 1) return 'Mostly clear';
    if (c === 2) return 'Partly cloudy';
    if (c === 3) return 'Cloudy';
    if (c === 45 || c === 48) return 'Fog';
    if (c >= 51 && c <= 57) return 'Drizzle';
    if (c === 66 || c === 67) return 'Freezing rain';
    if (c >= 61 && c <= 65) return 'Rain';
    if (c >= 71 && c <= 77) return 'Snow';
    if (c >= 80 && c <= 82) return 'Showers';
    if (c === 85 || c === 86) return 'Snow showers';
    if (c >= 95) return 'Thunderstorms';
    return 'Cloudy';
  }
  function wi(c, s, night) {
    var CL = '<path d="M13 37h21a8.5 8.5 0 0 0 .5-17A11.5 11.5 0 0 0 12.5 23 7 7 0 0 0 13 37z" fill="#cfd3df"/>', o = '';
    var SUN = '<circle cx="24" cy="24" r="9" fill="#e9c46a"/><g stroke="#e9c46a" stroke-width="3.5" stroke-linecap="round"><path d="M24 5v5M24 38v5M5 24h5M38 24h5M10.5 10.5l3.5 3.5M34 34l3.5 3.5M10.5 37.5l3.5-3.5M34 14l3.5-3.5"/></g>';
    var MOON = '<path d="M30 7a17 17 0 1 0 11 29A14 14 0 0 1 30 7z" fill="#cfd3df"/>';
    var SMALL = night ? '<path d="M22 6a11 11 0 1 0 7 19A9 9 0 0 1 22 6z" fill="#cfd3df"/>' : '<circle cx="19" cy="18" r="7" fill="#e9c46a"/><g stroke="#e9c46a" stroke-width="3" stroke-linecap="round"><path d="M19 5v3M6 18h3M9.5 8.5l2 2M28.5 8.5l-2 2"/></g>';
    var DR = '<g stroke="#7fc3d8" stroke-width="3.5" stroke-linecap="round"><path d="M17 41l-2 4M25 41l-2 4M33 41l-2 4"/></g>';
    if (c === 0) o = night ? MOON : SUN;
    else if (c === 1 || c === 2) o = SMALL + '<g transform="translate(7 5) scale(.85)">' + CL + '</g>';
    else if (c === 45 || c === 48) o = '<g stroke="#8b93a7" stroke-width="4" stroke-linecap="round"><path d="M8 17h32M12 26h28M8 35h32"/></g>';
    else if (c >= 51 && c <= 67 || c >= 80 && c <= 82) o = CL + DR;
    else if (c >= 71 && c <= 77 || c === 85 || c === 86) o = CL + '<g fill="#f4efe6"><circle cx="16" cy="43" r="2.5"/><circle cx="25" cy="43" r="2.5"/><circle cx="34" cy="43" r="2.5"/></g>';
    else if (c >= 95) o = CL + '<path d="M26 31l-7 10h5l-2 7 9-12h-5z" fill="#e9c46a"/>';
    else o = CL;
    return '<svg class="wi" width="' + s + '" height="' + s + '" viewBox="0 0 48 48">' + o + '</svg>';
  }
  function wxHead() {
    if (!wxOk()) return '';
    var d = WX.d[ds(nowET().day)], bits = [];
    if (d) { bits.push('H ' + d.hi + '° · L ' + d.lo + '°'); if (d.p != null && d.p >= 10) bits.push('Rain ' + d.p + '%'); }
    return wi(WX.c, 70, !WX.day) + '<b>' + WX.t + '°</b><div><span>' + wxName(WX.c) + '</span>' + (bits.length ? '<small>' + bits.join(' · ') + '</small>' : '') + '</div>';
  }
  function wxDay(n, cls, sz) {
    if (!wxOk()) return '';
    var d = WX.d[ds(n)];
    if (!d) return '';
    return '<div class="' + cls + '">' + wi(d.c, sz) + '<b>' + d.hi + '°</b><i>/ ' + d.lo + '°</i>' + (d.p != null && d.p >= 30 ? '<em>' + d.p + '%</em>' : '') + '</div>';
  }
  wxLoad(); setInterval(wxLoad, 900000);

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
  function pending(r) { return !r.rep || r.rep === 'none' || r.rep === 'every'; }
  function remsOn(n) {
    var out = [], l = (data && data.rem) || [], t = nowET().day;
    for (var i = 0; i < l.length; i++) {
      if (remOn(l[i], n)) out.push(l[i]);
      else if (n === t && pending(l[i]) && pdn(l[i].date) < t) out.push(l[i]);
    }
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
    return '<div class="' + cls + '" data-tap="' + (TAP.push({ k: 'e', o: e, day: day }) - 1) + '">' + tm + '<span>' + esc(lbl) + '</span></div>';
  }
  function rmHtml(r, day) {
    var late = pending(r) && pdn(r.date) < day && day === nowET().day;
    return '<div class="rm' + (late ? ' late' : '') + '" data-tap="' + (TAP.push({ k: 'r', o: r, day: day }) - 1) + '">' + (late ? '<b>LATE</b>' : r.time ? '<b>' + t12(r.time) + '</b>' : '') + '<span>' + esc(r.text) + '</span></div>';
  }
  function dayItems(n, max, noDaily) {
    var items = [], ev = eventsOn(n), rm = remsOn(n), i;
    if (noDaily) rm = rm.filter(function (r) { return r.rep !== 'daily'; });
    for (i = 0; i < ev.length; i++) items.push(evHtml(ev[i], n));
    for (i = 0; i < rm.length; i++) items.push(rmHtml(rm[i], n));
    if (items.length > max) { var extra = items.length - (max - 1); items = items.slice(0, max - 1); items.push('<div class="more">+' + extra + ' more</div>'); }
    return items.join('');
  }

  /* ---- pages ---- */
  function frame(title, body, idx) {
    var dots = '';
    for (var i = 0; i < PAGES.length; i++) dots += '<i' + (i === idx ? ' class="a"' : '') + '></i>';
    return '<div class="hm"><div class="hm-top"><h1>' + title + '</h1><div class="hm-wx' + (title.length > 13 ? ' s' : '') + '">' + wxHead() + '</div><div class="hm-clock">' + clockText() + '</div></div><div class="hm-body">' + body + '</div>' +
      '<div class="hm-foot"><span>' + (offline ? 'OFFLINE - SHOWING LAST UPDATE' : wxOk() ? 'WEATHER DATA BY OPEN-METEO.COM' : '') + '</span><div class="hm-dots">' + dots + '</div></div></div>';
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
      var p = dp(n), items = dayItems(n, wxOk() ? 7 : 8);
      g += '<div class="wk-d' + (n === t ? ' today' : '') + '"><div class="wk-h"><b>' + DOW[p.w] + '</b><span>' + p.d + '</span>' + wxDay(n, 'wx-d', 40) + '</div>' + (items || '<div class="wk-e">-</div>') + '</div>';
    }
    var a = dp(s), b = dp(s + 6);
    return frame('THIS WEEK', '<div class="wk" style="height:' + (1080 - 120 - 64 - 26) + 'px">' + g + '</div>', idx);
  }
  function agenda(idx) {
    var t = nowET().day, today = dayItems(t, 9), r = '';
    for (var n = t + 1; n <= t + 5; n++) {
      var p = dp(n), it = dayItems(n, 4);
      r += '<div class="ag-day"><h3><span>' + (n === t + 1 ? 'TOMORROW' : DOW[p.w] + ' ' + MON[p.m - 1].slice(0, 3) + ' ' + p.d) + '</span>' + wxDay(n, 'wx-r', 40) + '</h3>' + (it || '<div class="ag-empty" style="font-size:30px;margin:0">Nothing planned</div>') + '</div>';
    }
    var body = '<div class="ag" style="height:' + (1080 - 120 - 64 - 26) + 'px"><div class="ag-t"><h2>TODAY</h2>' + (today || '<div class="ag-empty">Nothing planned today</div>') + '</div><div class="ag-r"><h2>COMING UP</h2>' + r + '</div></div>';
    return frame('AGENDA', body, idx);
  }
  var CATS = [['home', 'Home', '#e9c46a'], ['errands', 'Errands', '#7fb2e0'], ['money', 'Financial', '#b79ae0'], ['kids', 'Kids/School', '#e88f8f'], ['appts', 'Appointments', '#8fd6c8'], ['yard', 'Yard', '#9bd16f'], ['shop', 'Shopping', '#cfd3df'], ['other', 'Other', '#8b93a7']];
  var CATRX = [
    ['money', /\b(pay|bills?|invoice|taxes|tax|insurance|bank|budget|deposit|mortgage|loan|credit|refund|rent|hoa|payment|venmo|transfer|401k|ira|accountant|cpa|statement)\b/i],
    ['appts', /\b(appointments?|appt|doctor|dr|dentist|dental|vet|check-?up|physical|schedule|book|reservation|oil change|tires?|inspection|registration|dmv|brakes|mechanic|alignment|haircut|optometrist|therapist|car wash|car|truck|vehicle)\b/i],
    ['kids', /\b(william|olivia|school|teacher|homework|permission|field trip|pta|daycare|camp|recital|uniform|backpack|forms?|tutor|lunch money)\b/i],
    ['yard', /\b(yard|lawn|mow|mowing|grass|leaves|rake|mulch|garden|plant|plants|trees?|hedges?|weeds?|sprinklers?|irrigation|fence|pressure wash|deck|patio|shrubs?|fertilizer|trim)\b/i],
    ['errands', /\b(pick up|pickup|drop off|return|post office|mail|ship|dry clean(ing)?|pharmacy|prescription|gas|groceries|grocery|store|donate|library|errand|costco|target|walmart)\b/i],
    ['shop', /\b(buy|order|amazon|stock up|restock|shopping|purchase)\b/i],
    ['home', /\b(fix|repair|replace|install|paint|clean|gutters?|leak|leaky|faucet|toilet|sink|drain|light|bulb|filters?|hvac|furnace|ac|smoke|detector|caulk|door|window|windows|roof|attic|garage|basement|closet|shelf|shelves|drywall|outlet|plumb\w*|electric\w*|water heater|floor|flooring|tile|assemble|organi[sz]e|declutter|clog\w*|screens?|batter(y|ies)|hang|mount)\b/i]
  ];
  function catGuess(t) {
    t = String(t || '');
    for (var i = 0; i < CATRX.length; i++) if (CATRX[i][1].test(t)) return CATRX[i][0];
    return 'other';
  }
  function catInfo(id) { for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === id) return CATS[i]; return CATS[CATS.length - 1]; }
  function catOf(x) { return x.cat || catGuess(x.text); }
  function tdTier(t) { var n = (t || '').length; return n <= 34 ? 0 : n <= 66 ? 1 : 2; }
  function tdH(t) {
    var n = (t || '').length, k = tdTier(t);
    if (k === 0) return 82;
    if (k === 1) return (n > 40 ? 2 : 1) * 49 + 24;
    return Math.min(3, Math.ceil(n / 52)) * 41 + 24;
  }
  function tdItem(x, done) { return '<div class="td-i t' + tdTier(x.text) + (done ? ' done' : '') + '" data-act="td:' + esc(x.id) + '"><span>' + esc(x.text) + '</span></div>'; }
  function todo(idx) {
    var l = (data && data.todos) || [], open = [], done = [], i, H = 800;
    for (i = 0; i < l.length; i++) (l[i].done ? done : open).push(l[i]);
    if (!l.length) return frame('TO DO', '<div class="empty">NOTHING ON THE LIST</div>', idx);
    var ents = [], total = 0;
    var dec = open.map(function (x, n) { var k = catOf(x), o = 0; for (var q = 0; q < CATS.length; q++) if (CATS[q][0] === k) o = q; return { x: x, o: o, n: n, k: k }; });
    dec.sort(function (a, b) { return a.o - b.o || a.n - b.n; });
    var lastCat = null;
    for (i = 0; i < dec.length; i++) {
      var ci = catInfo(dec[i].k), it = tdItem(dec[i].x, false), ih = tdH(dec[i].x.text);
      if (dec[i].k !== lastCat) {
        /* the heading travels with its first item so it never sits alone at the foot of a column */
        ents.push({ h: 56 + ih, html: '<div class="td-s" style="color:' + ci[2] + '">' + ci[1].toUpperCase() + '</div>' + it, open: true });
        lastCat = dec[i].k;
      } else ents.push({ h: ih, html: it, open: true });
    }
    if (!open.length) ents.push({ h: 56, html: '<div class="td-s">ALL DONE</div>' });
    if (done.length) {
      ents.push({ h: 56, html: '<div class="td-s">DONE</div>' });
      for (i = 0; i < done.length && i < 6; i++) ents.push({ h: tdH(done[i].text), html: tdItem(done[i], true) });
    }
    var maxH = 0;
    for (i = 0; i < ents.length; i++) { total += ents[i].h; if (ents[i].h > maxH) maxH = ents[i].h; }
    function layout(budget) {
      var cols = [[], []], used = [0, 0], c = 0, hidden = 0, dropped = 0, j;
      for (j = 0; j < ents.length; j++) {
        while (c < 2 && used[c] + ents[j].h > budget) c++;
        if (c >= 2) { dropped++; if (ents[j].open) hidden++; continue; }
        cols[c].push(ents[j]); used[c] += ents[j].h;
      }
      return { cols: cols, used: used, hidden: hidden, dropped: dropped };
    }
    var res = layout(total <= 2 * H ? Math.min(H, Math.ceil(total / 2) + maxH) : H);
    if (res.dropped && total <= 2 * H) res = layout(H);
    var cols = res.cols, used = res.used, hidden = res.hidden, k;
    if (hidden) {
      while (cols[1].length && used[1] + 56 > H) { var p = cols[1].pop(); used[1] -= p.h; if (p.open) hidden++; }
      cols[1].push({ html: '<div class="td-s">+' + hidden + ' MORE</div>', h: 56 });
    }
    var h = '<div class="td">';
    for (k = 0; k < 2; k++) { h += '<div class="tdc">'; for (i = 0; i < cols[k].length; i++) h += cols[k][i].html; h += '</div>'; }
    h += '</div>';
    return frame('TO DO', h, idx);
  }
  function repLabel(r) {
    if (r.rep === 'every') { var n = r.n || 1, u = r.unit || 'month'; return n === 1 ? 'every ' + u : 'every ' + n + ' ' + u + 's'; }
    if (r.rep === 'daily') return 'every day';
    if (r.rep === 'weekly') {
      var d = r.days && r.days.length ? r.days : [dp(pdn(r.date)).w];
      return d.length === 7 ? 'every day' : 'every ' + d.map(function (x) { return DOW[x].toLowerCase(); }).join(', ');
    }
    if (r.rep === 'monthly') return 'monthly';
    if (r.rep === 'yearly') return 'yearly';
    return 'once';
  }
  function dlabel(n) { var p = dp(n); return DOW[p.w] + ' ' + MON[p.m - 1].slice(0, 3) + ' ' + p.d; }
  function rems(idx) {
    var t = nowET().day, l = (data && data.rem) || [], rows = [], i, k;
    for (i = 0; i < l.length; i++) {
      if (pending(l[i])) { rows.push({ r: l[i], n: pdn(l[i].date) }); continue; }
      for (k = t; k < t + 400; k++) if (remOn(l[i], k)) { rows.push({ r: l[i], n: k }); break; }
    }
    rows.sort(function (a, b) { return a.n - b.n || (a.r.time || '').localeCompare(b.r.time || ''); });
    var h = '', max = 9, used = 0, shown = 0;
    if (!rows.length) h = '<div class="empty">NO REMINDERS</div>';
    for (i = 0; i < rows.length && i < max; i++) {
      var x = rows[i], late = x.n < t, lab, sub = '', long = x.r.text.length > 38;
      var eh = (late || x.r.time || x.r.last ? 112 : 82) + (long && !(late || x.r.time) ? 30 : 0);
      if (used + eh > 800 && i > 0) break;
      used += eh; shown++;
      if (late) { var dd = t - x.n; lab = dd + (dd === 1 ? ' DAY LATE' : ' DAYS LATE'); sub = 'was due ' + dlabel(x.n); }
      else { lab = x.n === t ? 'TODAY' : x.n === t + 1 ? 'TOMORROW' : dlabel(x.n); if (x.r.time) sub = t12(x.r.time); }
      var last = x.r.last ? 'last done ' + dlabel(pdn(x.r.last)).slice(4) + (t - pdn(x.r.last) > 180 ? ' ' + dp(pdn(x.r.last)).y : '') : '';
      h += '<div class="rl-i' + (late ? ' late' : x.n === t ? ' now' : '') + '" data-act="rl:' + esc(x.r.id) + '"><div class="d">' + lab + (sub ? '<small>' + sub + '</small>' : '') + '</div><div class="w' + (long ? ' sm' : '') + '">' + esc(x.r.text) + '</div><div class="r">' + repLabel(x.r) + (last ? '<small>' + last + '</small>' : '') + '</div></div>';
    }
    if (rows.length > shown) h += '<div class="td-s" style="margin-top:12px">+' + (rows.length - shown) + ' MORE</div>';
    return frame('MAINTENANCE', h, idx);
  }
  // Drop off and pickup, grouped by drop off / pick up with each child under it. Skipped when nothing is set.
  function scLine(name, e, f) {
    if (e.c) return '<div class="sc2-l off"><span>' + name + '</span><b>NO SCHOOL</b></div>';
    var v = e[f];
    return '<div class="sc2-l"><span>' + name + '</span>' + (v ? '<b class="' + v + '"><i></i>' + (v === 'c' ? 'Chris' : 'Anna') + '</b>' : '<b class="x">&ndash;</b>') + '</div>';
  }
  function schoolPage(idx) {
    var s = school;
    if (!s || !s.kids || !s.start) return null;
    var any = false, i;
    ['w', 'o'].forEach(function (k) { (s.kids[k] || []).forEach(function (e) { if (e.c || e.d || e.p) any = true; }); });
    if (!any) return null;
    var t = ds(nowET().day), mon = pdn(s.start), h = '<div class="sc"><div></div>';
    for (i = 0; i < 5; i++) {
      var p = dp(mon + i);
      h += '<div class="sc-h' + (ds(mon + i) === t ? ' today' : '') + '"><b>' + DOW[p.w] + '</b><span>' + p.d + '</span></div>';
    }
    [['d', 'DROP OFF'], ['p', 'PICK UP']].forEach(function (r) {
      h += '<div class="sc-n">' + r[1] + '</div>';
      for (var j = 0; j < 5; j++) {
        var w = (s.kids.w || [])[j] || {}, o = (s.kids.o || [])[j] || {}, isT = ds(mon + j) === t;
        h += '<div class="sc-c' + (isT ? ' today' : '') + '">' + scLine('William', w, r[0]) + scLine('Olivia', o, r[0]) + '</div>';
      }
    });
    h += '</div><div class="sc-key"><span class="c"><i></i>CHRIS</span><span class="a"><i></i>ANNA</span></div>';
    return frame('DROP OFF AND PICKUP', h, idx);
  }
  function isLeap(y) { return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0); }
  // A full-screen birthday card, only on the day (null otherwise, so the rotation skips it). A Feb 29 birthday shows on Feb 28 in other years.
  function bdayPage(idx) {
    var l = (data && data.bdays) || [], p = dp(nowET().day), hit = [], i;
    for (i = 0; i < l.length; i++) {
      var bm = l[i].m, bd = l[i].d;
      if (bm === 2 && bd === 29 && !isLeap(p.y)) bd = 28;
      if (bm === p.m && bd === p.d) hit.push(l[i]);
    }
    if (!hit.length) return null;
    var names = hit.map(function (b) { return esc(b.name).toUpperCase(); }).join(' &amp; '), n = names.length;
    var fs = n <= 10 ? 240 : n <= 16 ? 190 : n <= 24 ? 140 : 100, ages = [];
    for (i = 0; i < hit.length; i++) if (hit[i].y && p.y - hit[i].y > 0) ages.push(hit.length === 1 ? 'Turns ' + (p.y - hit[i].y) + ' today' : esc(hit[i].name) + ' turns ' + (p.y - hit[i].y));
    return '<div class="hm bday"><div class="bd-in"><small>HAPPY BIRTHDAY</small><h1 style="font-size:' + fs + 'px">' + names + '</h1>' + (ages.length ? '<p>' + ages.join('  &middot;  ') + '</p>' : '') + '</div></div>';
  }
  var BUILD = { bday: bdayPage, month: month, week: week, school: schoolPage, agenda: agenda, todo: todo, rem: rems };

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
  var nextTimer = null, TAP = [], card = null, cardTimer = null;
  function next(dir) {
    clearTimeout(nextTimer);
    dir = dir === -1 ? -1 : 1; /* a swipe passes -1 for back; the timer passes nothing */
    var h = new Date().getHours();
    if (h === 4 && Date.now() - started > 3600000) { location.reload(); return; }
    var tv = null;
    try { tv = localStorage.getItem('hometv'); } catch (e) {}
    if (!tv || !data) { showPair(); nextTimer = setTimeout(next, 3000); return; }
    var html = null, tries = 0;
    TAP = [];
    while (!html && tries++ < PAGES.length) { pi = (pi + dir + PAGES.length) % PAGES.length; html = BUILD[PAGES[pi][0]](pi); }
    show(html || BUILD.month(0));
    nextTimer = setTimeout(next, PAGES[pi][1] * 1000);
  }

  /* check off a to-do (tap again to undo) or mark a maintenance item done (tap twice, to avoid accidents) */
  var busy = false, armed = null, armTimer = null;
  function toast(m) {
    var t = document.createElement('div');
    t.className = 'toast'; t.textContent = m;
    stage.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3500);
  }
  function rerender() {
    TAP = [];
    show(BUILD[PAGES[pi][0]](pi));
    clearTimeout(nextTimer);
    nextTimer = setTimeout(next, 20000);
  }
  function act(el) {
    var a = el.getAttribute('data-act').split(':'), kind = a[0], id = a[1];
    if (busy) return;
    if (kind === 'rl' && armed !== id) {
      clearTimeout(armTimer);
      var old = stage.querySelectorAll('.rl-i.arm');
      for (var i = 0; i < old.length; i++) old[i].classList.remove('arm');
      armed = id; el.classList.add('arm');
      armTimer = setTimeout(function () { el.classList.remove('arm'); armed = null; }, 4000);
      clearTimeout(nextTimer); nextTimer = setTimeout(next, 20000);
      return;
    }
    busy = true; armed = null; clearTimeout(armTimer);
    var body = kind === 'td' ? { kind: 'todo', op: 'toggle', id: id } : { kind: 'rem', op: 'done', id: id };
    fetch(base + '/home/edit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Home-Tv': getTv() || '' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        busy = false;
        if (!x.ok || !x.j.list) throw 0;
        if (kind === 'td') data.todos = x.j.list; else data.rem = x.j.list;
        rerender();
      })
      .catch(function () { busy = false; toast('Could not save. Try again.'); });
  }

  /* tap an event or reminder to see its details; the page timer pauses while the card is open */
  var FDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var FMON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function longDay(s) { var n = pdn(s), p = dp(n); return FDAY[p.w] + ', ' + FMON[p.m - 1] + ' ' + p.d; }
  function longTime(tm) { if (!tm) return ''; var h = +tm.slice(0, 2); return (h % 12 || 12) + ':' + tm.slice(3, 5) + (h < 12 ? ' AM' : ' PM'); }
  var REPN = { daily: 'Every day', weekly: 'Every week', monthly: 'Every month', yearly: 'Every year', every: 'Repeats until done' };
  function closeCardNow() { clearTimeout(cardTimer); if (card && card.parentNode) card.parentNode.removeChild(card); card = null; }
  function closeCard() {
    closeCardNow();
    clearTimeout(nextTimer);
    nextTimer = setTimeout(next, 8000);
  }
  function openCard(t) {
    var o = t.o, rows = [], title, kind;
    if (t.k === 'e') {
      kind = 'EVENT'; title = o.t;
      rows.push(longDay(o.d) + (o.e && o.e !== o.d ? ' to ' + longDay(o.e) : ''));
      if (o.ad) rows.push('All day');
      else if (o.tm) rows.push(longTime(o.tm) + (o.et ? ' to ' + longTime(o.et) : ''));
      if (o.p) rows.push(o.p);
    } else {
      kind = 'REMINDER'; title = o.text;
      rows.push(longDay(o.date));
      if (o.time) rows.push(longTime(o.time));
      if (o.rep && REPN[o.rep]) rows.push(REPN[o.rep]);
    }
    closeCardNow();
    card = document.createElement('div');
    card.className = 'tapcard';
    card.innerHTML = '<div class="tc-b"><small>' + kind + '</small><h2>' + esc(title) + '</h2>' + rows.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '<em>TAP ANYWHERE TO CLOSE</em></div>';
    stage.appendChild(card);
    clearTimeout(nextTimer);
    cardTimer = setTimeout(closeCard, 30000);
  }
  stage.addEventListener('click', function (e) {
    if (card) { closeCard(); return; }
    var n = e.target;
    while (n && n !== stage && !(n.getAttribute && n.getAttribute('data-act'))) n = n.parentNode;
    if (n && n !== stage) { act(n); return; }
    n = e.target;
    while (n && n !== stage && !(n.getAttribute && n.getAttribute('data-tap'))) n = n.parentNode;
    if (!n || n === stage) return;
    var t = TAP[+n.getAttribute('data-tap')];
    if (t) openCard(t);
  });

  /* swipe left = next page, swipe right = previous page; the timer restarts from the new page */
  (function () {
    var x0 = null, y0 = 0, t0 = 0;
    document.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { x0 = null; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
    }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (x0 === null || card) { x0 = null; return; }
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = null;
      if (Date.now() - t0 > 900 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      next(dx < 0 ? 1 : -1);
    }, { passive: true });
  })();

  /* desktop: two-finger sideways swipe on a trackpad, and the left and right arrow keys */
  (function () {
    var acc = 0, last = 0, locked = false;
    window.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; /* mostly vertical: leave it alone */
      e.preventDefault(); /* stops the browser treating it as Back/Forward */
      var now = Date.now(), gap = now - last;
      last = now;
      if (locked) { if (gap > 250) { locked = false; acc = 0; } else return; } /* wait for the swipe to finish */
      if (card) return;
      if (gap > 300) acc = 0;
      acc += e.deltaX;
      if (Math.abs(acc) < 80) return;
      var dir = acc > 0 ? 1 : -1;
      acc = 0; locked = true;
      next(dir);
    }, { passive: false });
    document.addEventListener('keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === 'Escape' && card) { closeCard(); return; }
      if (card) return;
      if (e.key === 'ArrowRight' || e.keyCode === 39) next(1);
      else if (e.key === 'ArrowLeft' || e.keyCode === 37) next(-1);
    });
  })();

  /* ---- data and pairing ---- */
  function getTv() { try { return localStorage.getItem('hometv'); } catch (e) { return null; } }
  var lastLoad = 0, failUntil = 0, failN = 0;
  function load() {
    var tv = getTv();
    if (!tv || !base) return;
    var nowMs = Date.now();
    if (nowMs < failUntil || nowMs - lastLoad < 10000) return; /* at most one load per 10 s, and wait longer after failures */
    lastLoad = nowMs;
    var n = nowET().day;
    fetch(base + '/home?from=' + ds(n - 40) + '&to=' + ds(n + 70), { headers: { 'X-Home-Tv': tv }, cache: 'no-store' })
      .then(function (r) {
        if (r.status === 401) { try { localStorage.removeItem('hometv'); } catch (e) {} data = null; throw 0; }
        if (!r.ok) throw 1;
        return r.json();
      })
      .then(function (j) { data = j; offline = false; failN = 0; })
      .catch(function () { offline = true; failN = Math.min(failN + 1, 6); failUntil = Date.now() + 30000 * failN; });
    fetch(base + '/school', { headers: { 'X-Home-Tv': tv }, cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j) school = j; })
      .catch(function () {});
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
  nextTimer = setTimeout(next, 1200);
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
