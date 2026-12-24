(function () {
'use strict';
var $ = WK.$, P = WK.P, PAL = P.PAL, D, M, MAP, cv = $('cv');
var S = { pts: [], drawing: false, t0: 0, curve: [], stops: [], at: -1, from: 0, base: 0, speed: 0, fast: false, user: false, info: null, touch: false, scr: false, cy0: 0, ly: 0 };
var R = 48, FASTV = 0.6, pillOn = false;

function fam(i) { return D.fam[D.f[i]] || ''; }
function fcol(i) { return WK.FAMC[fam(i)] || PAL.ink; }
function len(p) { var L = 0, k; for (k = 1; k < p.length; k++) L += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); return L; }

function resample(p, n) {
  var L = len(p), out = [], k, d, acc, seg, t, j = 1;
  acc = 0;
  for (k = 0; k < n; k++) {
    t = L * k / (n - 1);
    while (j < p.length - 1 && acc + Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]) < t) { acc += Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]); j++; }
    seg = Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]) || 1; d = Math.max(0, Math.min(1, (t - acc) / seg));
    out.push({ x: p[j - 1][0] + (p[j][0] - p[j - 1][0]) * d, y: p[j - 1][1] + (p[j][1] - p[j - 1][1]) * d, j: j });
  }
  return out;
}

function pick(pt, used, fast) {
  var best = -1, bs = fast ? -1 : 1e18, i, d, s, N = D.n.length;
  for (i = 0; i < N; i++) {
    if (used[i] || !WK.title(i)) continue;
    d = Math.hypot(MAP.X(i) - pt.x, MAP.Y(i) - pt.y); if (d > R) continue;
    if (fast) { s = D.pl[i] - d * 0.001; if (s > bs) { bs = s; best = i; } }
    else if (d < bs) { bs = d; best = i; }
  }
  return best;
}

function build() {
  var L = len(S.pts), n = Math.max(3, Math.min(9, Math.round(L / 90))), rs = resample(S.pts, n), used = {}, k, i;
  var dur = Math.max(1, performance.now() - S.t0);
  S.speed = L / dur; S.fast = S.speed > FASTV; S.curve = S.pts; S.stops = [];
  for (k = 0; k < rs.length; k++) {
    i = pick(rs[k], used, S.fast); if (i < 0) continue;
    used[i] = 1; S.stops.push({ i: i, j: rs[k].j });
  }
}

function draw() {
  MAP.begin();
  var g = MAP.g, k, cur = S.at, c = S.curve;
  // the big start cue on the map stays until the first sound plays
  var cue = $('cue'); if (cue) { var ch = !!(S.played || S.drawing || S.stops.length); if (cue.hidden !== ch) cue.hidden = ch; }
  if (S.drawing && !S.scr && S.pts.length > 1) P.ribbon(g, S.pts.filter(function (_, q) { return q % 3 === 0 || q === S.pts.length - 1; }), PAL.ice, PAL.ice, 2.5, 0.8);
  if (S.stops.length) {
    var sub = function (a, b) { return c.slice(a, b).filter(function (_, q, A) { return q % 3 === 0 || q === A.length - 1; }); };
    P.ribbon(g, sub(0, c.length), PAL.ice, PAL.ice, 2, 0.35);
    var upto = cur >= 0 ? S.stops[cur].j + 1 : 0;
    // the visitor's stops are neutral: an ink ring around the artist's family pebble, an ink number, ink progress (mint and the star mean my press on every wall)
    if (upto > 1) P.ribbon(g, sub(0, upto), PAL.ink, PAL.ink, 3.5, 0.95);
    for (k = 0; k < S.stops.length; k++) {
      var s = S.stops[k], x = MAP.X(s.i), y = MAP.Y(s.i), on = k === cur;
      g.save(); g.globalAlpha = k <= cur || cur < 0 ? 1 : 0.55;
      P.peb(g, s.i, x, y, on ? 6.5 : 5, fcol(s.i));
      g.strokeStyle = PAL.ink; g.lineWidth = on ? 2.5 : 1.5; g.beginPath(); g.arc(x, y, on ? 12 : 9, 0, 6.2832); g.stroke(); g.restore();
      if (on) WK.pulse(g, x, y, PAL.ink, 16);
    }
    for (k = 0; k < S.stops.length; k++) MAP.tag(S.stops[k].i, String(k + 1), k === cur ? PAL.night : PAL.ink, k === cur ? PAL.ink : PAL.night);
  }
}

function dot(i) { return '<i style="background:' + fcol(i) + '"></i>'; }
function sw(i) { return dot(i) + WK.esc(fam(i)); }
// the status stays until the visitor does the next thing: a small label, one large line, one plain line under it
function say(lab, head, sub) { $('say').innerHTML = (lab ? '<small>' + lab + '</small>' : '') + (head ? '<b>' + head + '</b>' : '') + (sub ? '<span>' + sub + '</span>' : ''); }
function sayFor(k) {
  var s = S.stops, i = s[k].i, nx = s[k + 1] ? D.n[s[k + 1].i] : null, ch = '';
  if (k > 0 && D.f[i] !== D.f[s[k - 1].i]) ch = ' family change: ' + sw(s[k - 1].i) + ' to ' + sw(i) + '.';
  say('now playing &middot; stop ' + (k + 1) + ' of ' + s.length, dot(i) + WK.esc(D.n[i]), (nx ? 'next: ' + WK.esc(nx) + '.' : 'the last stop.') + ch);
}
function modeLine() { return S.fast ? 'fast curve: the stops lean to the biggest dots.' : 'slow curve: each stop is the nearest artist.'; }
function setNow() {
  var t = '';
  if (S.at >= 0 && S.info) t = 'playing “' + S.info.title + '”. ' + modeLine() + (WK.sound() ? '' : ' sound is off: press the sound button at the top, or play the radio below.');
  else if (S.stops.length) t = modeLine();
  $('now').textContent = t;
}
function blank() { $('num').innerHTML = '<span class="c">no radio yet</span>'; }
function list() {
  $('list').innerHTML = S.stops.map(function (s, k) { return '<li><button type="button" data-k="' + k + '"><b>' + (k + 1) + '</b>' + dot(s.i) + WK.esc(D.n[s.i]) + '</button></li>'; }).join('');
  $('list').hidden = !S.stops.length;
}
// one play/stop button on the page, and the top pill mirrors it while a radio exists
function ctl() {
  var has = S.stops.length > 0, on = S.at >= 0, pl = $('pl');
  pl.disabled = !has;
  pl.textContent = on ? 'stop' : S.from > 0 ? 'play from stop ' + (S.from + 1) : 'play the radio';
  pl.setAttribute('aria-pressed', on ? 'true' : 'false');
  pl.setAttribute('data-go', on ? 'play the radio' : pl.textContent);
  $('nx').disabled = !on || S.at >= S.stops.length - 1; $('clr').disabled = !has;
  Array.prototype.forEach.call($('list').querySelectorAll('button'), function (b) { var o = +b.getAttribute('data-k') === S.at; b.classList.toggle('on', o); if (o) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  $('hint').hidden = has;
  WK.primary(has ? '#pl' : null);
}
function stopped(k) { say('', 'stopped at stop ' + (k + 1) + '.', 'press ' + (k > 0 ? 'play from stop ' + (k + 1) : 'play the radio') + ', or tap any stop.'); }

function onst(k, info) {
  if (k < 0) {
    if (S.user || S.at < 0) return;
    var was = S.at; S.at = -1; WK.still(); draw();
    if (was >= S.stops.length - 1) { S.from = 0; say('', 'the radio ended.', 'press play the radio to hear it again, tap a stop, or draw a new curve.'); }
    else { S.from = was; stopped(was); }
    ctl(); setNow();
    return;
  }
  if (!S.stops[S.base + k]) return;
  S.played = true; S.at = S.base + k; S.from = S.at; S.info = info; sayFor(S.at); setNow(); ctl();
  draw(); WK.live(draw);
}
// a drawn curve, a tapped stop or next stop is a request to hear it; the kit turns sound on only for a click, and a touch drag makes none
function hear(k) { if (!WK.sound()) WK.setSound(true); go(k); }
function go(k) {
  if (!S.stops.length) return;
  k = Math.max(0, Math.min(S.stops.length - 1, k));
  S.user = true; WK.stop(); S.user = false;
  S.base = k;
  WK.play(S.stops.slice(k).map(function (s) { return { i: s.i, tag: 'a' }; }), onst);
}
function halt() {
  var was = S.at;
  S.user = true; WK.stop(); S.user = false; WK.still();
  S.at = -1; S.from = Math.max(0, was); draw(); setNow(); ctl(); stopped(S.from);
}
function drop() {
  S.user = true; WK.stop(); S.user = false; WK.still();
  S.stops = []; S.curve = []; S.at = -1; S.from = 0;
  blank(); say(); list(); ctl();
}
function clear() { S.pts = []; drop(); setNow(); draw(); }

// after a stroke, bring step 2 (the status line) into view when it is off screen
function reveal() {
  var k = $('s2'), top = innerWidth > 900 ? 0 : $('map').getBoundingClientRect().bottom;
  if (k.getBoundingClientRect().top >= top && $('say').getBoundingClientRect().bottom <= innerHeight) return;
  k.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function pos(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
// the number chip sits beside its ring (the same box wallkit's MAP.tag draws), so a tap on the chip counts too; top chip first
function badgeAt(p) {
  var g = MAP.g, k, i, w, x, y, hit = -1;
  g.save(); g.font = '600 12px "IBM Plex Mono", monospace';
  for (k = S.stops.length - 1; k >= 0 && hit < 0; k--) {
    i = S.stops[k].i; w = g.measureText(String(k + 1)).width + 12; x = MAP.X(i) + 12; y = MAP.Y(i) - 14;
    if (x + w > MAP.W - 2) x = MAP.X(i) - 12 - w; if (y < 11) y = MAP.Y(i) + 16; if (x < 2) x = 2;
    if (p[0] >= x - 4 && p[0] <= x + w + 4 && p[1] >= y - 15 && p[1] <= y + 15) hit = k;
  }
  g.restore();
  for (k = 0; k < S.stops.length && hit < 0; k++) if (Math.hypot(MAP.X(S.stops[k].i) - p[0], MAP.Y(S.stops[k].i) - p[1]) < 18) hit = k;
  return hit;
}
// on a phone the map is pinned at the top and blocks the browser's own scroll, so a nearly straight up-and-down swipe over a radio scrolls the page by hand and never replaces the radio
function scrolly(p) {
  if (!S.touch || !S.stops.length) return false;
  var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  p.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
  return y1 - y0 >= 40 && x1 - x0 <= Math.max(24, 0.25 * (y1 - y0));
}
cv.addEventListener('pointerdown', function (e) {
  var p = pos(e), b = badgeAt(p);
  if (b >= 0 && !S.drawing) { hear(b); return; }
  S.drawing = true; S.cut = false; S.scr = false; S.touch = e.pointerType === 'touch'; S.pts = [p]; S.t0 = performance.now(); S.cy0 = S.ly = e.clientY;
  try { cv.setPointerCapture(e.pointerId); } catch (x) {}
});
cv.addEventListener('pointermove', function (e) {
  if (!S.drawing) return;
  if (S.scr) { scrollBy(0, S.ly - e.clientY); S.ly = e.clientY; return; }
  var p = pos(e), l = S.pts[S.pts.length - 1];
  if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= 3) {
    S.pts.push(p);
    if (!S.cut && scrolly(S.pts)) { S.scr = true; scrollBy(0, S.cy0 - e.clientY); S.ly = e.clientY; draw(); return; }
    // the old radio keeps playing until the new stroke is long enough to count
    if (!S.cut && len(S.pts) >= 60) { S.cut = true; drop(); }
    draw();
  }
});
function up() {
  if (!S.drawing) return;
  S.drawing = false;
  if (S.scr) { S.scr = false; S.pts = []; draw(); return; }
  if (len(S.pts) < 60) { S.pts = []; draw(); if (!S.stops.length) { say('', 'too short.', 'drag a longer curve across the map.'); reveal(); } return; }
  build();
  if (S.stops.length < 2) {
    S.stops = []; list(); ctl(); draw(); blank(); setNow();
    say('', 'no radio there.', 'not enough artists with a clip near that curve. draw across more of the map.'); reveal(); return;
  }
  $('num').textContent = S.stops.length; S.from = 0;
  list(); sayFor(0); setNow(); ctl();
  hear(0);
  reveal();
}
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
$('pl').addEventListener('click', function (e) {
  if (S.at < 0) { go(S.from); return; }
  // the top pill's play while the sound was off clicks this too: the sound is on now, so the radio keeps going
  if (!e.isTrusted && !pillOn) return;
  halt();
});
$('nx').addEventListener('click', function () { hear(S.at + 1); });
$('clr').addEventListener('click', clear);
$('list').addEventListener('click', function (e) { var b = e.target.closest('button[data-k]'); if (b) hear(+b.getAttribute('data-k')); });
// the top pill says nothing when it flips, so the status line is rewritten after any press on it
// (capture: the pill rewrites its own label on click, which detaches the span that was tapped before the event bubbles)
document.addEventListener('click', function (e) { var g = e.target.closest && e.target.closest('#wk-go'); if (g) pillOn = g.classList.contains('on'); if (g || (e.target.closest && e.target.closest('#wk-snd'))) setTimeout(setNow, 0); }, true);
addEventListener('message', function (e) { if (e.data && e.data.sm === 'front') setTimeout(setNow, 0); });
addEventListener('keydown', function (e) { if (e.key === 'n' && S.stops.length && !e.metaKey && !e.ctrlKey) hear(S.at >= 0 ? S.at + 1 : S.from); });
// stops hold artist indices, so they follow the map; only the drawn curve is in pixels and is carried into the new frame
var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () {
  var bx = $('map'), ox = MAP && MAP.ox, oy = MAP && MAP.oy, sc = MAP && MAP.scl, c = S.curve, f;
  if (!MAP || (Math.max(200, bx.clientWidth) === MAP.W && Math.max(200, bx.clientHeight) === MAP.H)) return;
  MAP.resize();
  f = function (q) { return [MAP.ox + (q[0] - ox) * MAP.scl / sc, MAP.oy + (q[1] - oy) * MAP.scl / sc]; };
  S.curve = c.map(f); S.pts = S.pts === c ? S.curve : S.pts.map(f); draw();
}, 80); });

WK.boot().then(function (b) {
  D = b.D; M = b.M;
  MAP = new WK.Map($('map'), cv, D, M, { dim: 0.5 }); MAP.resize();
  WK.famKey($('fams'), D, D.fam.map(function (_, f) { return D.f.indexOf(f); }));
  // the family colors belong in the key on the picture
  var lb = $('map').__wkleg; if (lb) lb.appendChild($('fams'));
  return WK.pv().then(draw, draw);
});
})();
