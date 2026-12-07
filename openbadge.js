/* Garage Mahal TV: small OPEN / CLOSED badge in the top right corner of the main page.
   The status comes from the Worker (/open). You change it on the PIN-protected management page, "Bar" tab.
   Until you save something there for the first time, no badge is shown. If the Worker can't be reached, the badge hides. */
(function () {
  'use strict';
  var S = window.BAR_SETTINGS || {}, base = String(S.pollUrl || '').replace(/\/$/, '');
  if (!base) return;
  var css = document.createElement('style');
  css.textContent = '#open-badge{position:fixed;top:1.2vw;right:1.4vw;z-index:60;display:none;align-items:center;gap:.5vw;padding:.4vw 1vw;border-radius:999px;font:700 1.35vw/1 "Barlow Condensed",sans-serif;letter-spacing:.14em;text-transform:uppercase;pointer-events:none;border:.16vw solid}' +
    '#open-badge i{width:.8vw;height:.8vw;border-radius:50%;display:block}' +
    '#open-badge.o{display:flex;background:rgba(10,60,34,.92);border-color:#4fd17f;color:#c8f7da}#open-badge.o i{background:#4fd17f;box-shadow:0 0 .8vw #4fd17f}' +
    '#open-badge.c{display:flex;background:rgba(70,18,22,.92);border-color:#ff6b6b;color:#ffd6d6}#open-badge.c i{background:#ff6b6b}';
  document.head.appendChild(css);
  var el = document.createElement('div'); el.id = 'open-badge'; el.setAttribute('aria-live', 'polite');
  document.body.appendChild(el);
  function draw(open) {
    if (open === true) { el.className = 'o'; el.innerHTML = '<i></i>Open tonight'; }
    else if (open === false) { el.className = 'c'; el.innerHTML = '<i></i>Closed today'; }
    else { el.className = ''; el.innerHTML = ''; }
  }
  function tick() {
    fetch(base + '/open', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { draw(j && typeof j.open === 'boolean' ? j.open : null); })
      .catch(function () { draw(null); });
  }
  tick();
  setInterval(tick, 60000);
})();
