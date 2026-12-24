(function () {
'use strict';
var $ = WK.$, C = WK.C, E = WK.esc, D, M, FIT, LOOP, F, MP, MAP, K, ROOMS = 11;
var S = { cut: 0, start: 0, seed: 1, A: null, B: null, diff: -1, pk: -1 };
var YEARS = [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];

function weighted(u0) {
  var u = u0 * M.tot, lo = 0, hi = M.N - 1;
  while (lo < hi) { var mid = (lo + hi) >> 1; if (M.cum[mid] < u) lo = mid + 1; else hi = mid; }
  return lo;
}
function rooms(p) { var o = {}, n = 0; p.forEach(function (i) { var c = MP.c[i]; if (c >= 0 && c < ROOMS && !o[c]) { o[c] = 1; n++; } }); return { set: o, n: n }; }
function skipFor(cut, start) {
  var s = new Uint8Array(M.N), n = 0;
  for (var i = 0; i < M.N; i++) if (F.y0[i] === cut && i !== start) { s[i] = 1; n++; }
  s.n = n; return s;
}
function pair(start, seed, skip) {
  M.skip = null; var a = LOOP.walk(M, start, K, seed).path;
  M.skip = skip; var b = LOOP.walk(M, start, K, seed).path; M.skip = null;
  return [a, b];
}
function lost(a, b) { var ra = rooms(a), rb = rooms(b), n = 0, g = 0, c; for (c in ra.set) if (!rb.set[c]) n++; for (c in rb.set) if (!ra.set[c]) g++; return { n: n, g: g, ra: ra.n, rb: rb.n }; }
function med(x) { x.sort(function (a, b) { return a - b; }); return x[9] === x[10] ? '' + x[9] : x[9] + ' to ' + x[10]; }

function compute() {
  var skip = skipFor(S.cut, S.start), p = pair(S.start, S.seed, skip);
  S.A = p[0]; S.B = p[1]; S.skip = skip;
  S.diff = -1; for (var k = 0; k < S.A.length; k++) if (S.A[k] !== S.B[k]) { S.diff = k; break; }
  S.l = lost(S.A, S.B);
  // 20 more weighted starts, same cut, for the median; the baseline is the same start rerun with a new seed and nothing removed
  var g = LOOP.rng(777 + S.cut), ls = [], ns = [];
  for (var t = 0; t < 20; t++) {
    var st = weighted(g()), sk = skipFor(S.cut, st), q = pair(st, 1000 + t, sk);
    ls.push(lost(q[0], q[1]).n); ns.push(lost(q[0], LOOP.walk(M, st, K, 5000 + t).path).n);
  }
  S.med = med(ls); S.nul = med(ns);
}

var L = [], MAXPL = 1;
function fam(i) { return D.fam[D.f[i]] || 'untagged'; }
function who(i) { return D.n[i] + ', ' + fam(i); }
function out() { return 'without ' + YEARS[S.cut]; }
// a stop's walk in its key color: violet = all years, rose = that year out, ink = both walks on the same artist
function lab(step, w) { return w ? '<span class="wb">' + out() + '</span>' : S.A[step] === S.B[step] ? 'both walks' : '<span class="wa">all years</span>'; }

function render() {
  var yr = YEARS[S.cut], l = S.l;
  S.k = S.diff > 0 ? S.diff : 0;
  $('big').textContent = l.n + ' of ' + l.ra;
  $('bigl').textContent = 'neighborhoods the walk stops entering without ' + yr + ', of the ' + l.ra + ' the violet walk enters';
  $('say').textContent = S.diff < 0
    ? 'without ' + yr + ' the walk takes the same path: the rule never reached for those artists from this start. try another start or year.'
    : 'the walks part at step ' + S.diff + '. the dashed walk ' + (l.n ? 'loses ' + l.n + (l.n === 1 ? ' neighborhood' : ' neighborhoods') : 'still enters all ' + l.ra + ' neighborhoods, so it loses none') + (l.g ? ' and finds ' + l.g + ' new.' : ' and finds no new one.');
  $('cnt').textContent = S.skip.n + ' of ' + M.N.toLocaleString('en-US') + ' artists out: the ones i first heard in ' + yr + '. on the map they are the hollow rings.';
  $('live').textContent = ' here: ' + S.med + ' with ' + yr + ' out, ' + S.nul + ' from luck alone.';
  $('medy').textContent = S.med; $('medyl').textContent = out(); $('medn').textContent = S.nul;
  [].forEach.call($('years').children, function (b) { b.setAttribute('aria-checked', +b.getAttribute('data-c') === S.cut ? 'true' : 'false'); });
  stopHear(); where();
  draw();
}

function where() {
  if (WK.playing()) return;
  var k = S.k, n = S.A.length - 1;
  $('step').disabled = k >= n; $('prev').disabled = k <= 0;
  $('now').innerHTML = 'step ' + k + ' of ' + n + (S.A[k] === S.B[k]
    ? ', both walks: ' + E(who(S.A[k])) + '.' + (k < S.diff ? ' they part at step ' + S.diff + '.' : '')
    : '.<br><span class="wa">all years</span>: ' + E(who(S.A[k])) + '<br><span class="wb">' + out() + '</span>: ' + E(who(S.B[k])));
}

function wt(i) { return Math.log(1 + (D.pl ? D.pl[i] : 1)) / MAXPL; }
// one flat color per walk, so the two never blend; the current stop is marked by size (MAP.stop), not by a fade
// from: the year-out walk is drawn only from the last stop the two share, so the shared start stays violet
function walkDraw(g, p, col, kind, dash, k, from) {
  from = from || 0; var q = from ? p.slice(from) : p, kk = k - from;
  WK.P.ribbon(g, MAP.pts(q), col, col, 1.2, 0.22, dash);
  if (kk >= 0) MAP.ribbon(q, kk + 1, col, col, null, dash);
  for (var j = from ? 1 : 0; j <= kk; j++) WK.P.glyph(g, kind, MAP.X(q[j]), MAP.Y(q[j]), 3 + 3.5 * wt(q[j]), col);
}
// MAP.tag's chip, except a second chip that would print over the first moves to the row beside it
function chip(i, text, col, avoid) {
  var g = MAP.g; g.save(); g.globalAlpha = 1; g.font = '600 12px "IBM Plex Mono", monospace'; g.textBaseline = 'middle';
  var w = g.measureText(text).width + 12, x = MAP.X(i) + 12, y = MAP.Y(i) - 14;
  if (x + w > MAP.W - 2) x = MAP.X(i) - 12 - w; if (y < 11) y = MAP.Y(i) + 16; if (x < 2) x = 2;
  if (MAP.W < 500) x = Math.max(2, Math.min(x + (x > MAP.X(i) ? 20 : -20), MAP.W - w - 2));
  if (avoid && x < avoid.x + avoid.w && avoid.x < x + w && Math.abs(y - avoid.y) < 24) y = avoid.y + (avoid.y + 36 < MAP.H ? 24 : -24);
  x = Math.round(x); y = Math.round(y);
  g.fillStyle = C.night; g.fillRect(x, y - 11, w, 22); g.strokeStyle = col; g.lineWidth = 1; g.strokeRect(x + 0.5, y - 10.5, w - 1, 21);
  g.fillStyle = col; g.fillText(text, x + 6, y + 0.5); g.restore();
  return { x: x, y: y, w: w };
}
function draw() {
  if (!MAP || !S.A) return;
  MAP.begin(); var g = MAP.g, i, P = WK.P.PAL, k = S.k, sm = MAP.W < 500, lo = sm ? 1.6 : 2.4, hi = sm ? 5 : 8, r;
  // an artist taken out is emptied: its dot goes dark with a thin ink rim, a mark no family color uses
  g.save(); g.lineWidth = 1; g.strokeStyle = P.ink;
  for (i = 0; i < M.N; i++) if (S.skip[i]) {
    r = (lo + (hi - lo) * wt(i)) * 0.62 + 0.9;
    g.beginPath(); g.arc(MAP.X(i), MAP.Y(i), r, 0, 6.2832); g.globalAlpha = 1; g.fillStyle = P.night; g.fill(); g.globalAlpha = 0.5; g.stroke();
  }
  g.restore();
  walkDraw(g, S.A, P.violet, 'ring', null, k);
  if (S.diff > 0) walkDraw(g, S.B, P.rose, 'dot', [7, 5], k, S.diff - 1);
  WK.P.glyph(g, 'star', MAP.X(S.A[0]), MAP.Y(S.A[0]), 8, C.ink);
  var pa = S.pk === 0, pb = S.pk === 1;
  // the beat ring goes under the chips so their words stay clear
  if (S.pk >= 0) { var q = S.pk ? S.B[k] : S.A[k]; WK.pulse(g, MAP.X(q), MAP.Y(q), S.pk ? P.rose : P.violet, 16); }
  if (S.A[k] === S.B[k]) { MAP.stop(S.A[k], P.ink, 14); chip(S.A[k], (S.pk >= 0 ? 'playing: ' : '') + 'step ' + k + ', both walks', P.ink); }
  else {
    MAP.stop(S.A[k], P.violet, 14); MAP.stop(S.B[k], P.rose, 14);
    chip(S.B[k], (pb ? 'playing: ' : '') + out() + ', step ' + k, P.rose, chip(S.A[k], (pa ? 'playing: ' : '') + 'all years, step ' + k, P.violet));
  }
}

function stopHear() { WK.stop(); S.pk = -1; WK.still(); hearLabel(); }
// the top play pill reads this button's words, so tell it each time they change
function hearLabel() {
  var p = WK.playing();
  $('hear').textContent = p ? 'stop the sound' : (S.diff < 0 ? 'play the walk' : 'play both walks');
  $('hear').setAttribute('aria-pressed', p ? 'true' : 'false');
  if (WK.primary) WK.primary($('hear'));
}
function playFrom(k) {
  var n = S.A.length, list = [], j;
  L = [];
  for (j = k; j < n; j++) {
    list.push({ i: S.A[j] }); L.push({ step: j, w: 0 });
    if (S.B[j] !== S.A[j]) { list.push({ i: S.B[j] }); L.push({ step: j, w: 1 }); }
  }
  $('now').textContent = 'loading previews.';
  WK.play(list, function (q, info) {
    if (info) {
      var m = L[q], nx = L[q + 1];
      S.k = m.step; S.pk = m.w;
      $('now').innerHTML = 'playing step ' + m.step + ' of ' + (n - 1) + '. ' + lab(m.step, m.w) + ': “' + E(info.title) + '” by ' + E(who(info.i)) + E(WK.again(info)) + '.' +
        (nx ? ' next: ' + (nx.step !== m.step ? 'step ' + nx.step + ', ' : '') + lab(nx.step, nx.w) + '.' : ' last stop.');
      WK.live(draw);
    } else { S.pk = -1; WK.still(); where(); }
    hearLabel(); draw();
  }).then(function () { if (!WK.playing()) { $('now').textContent = 'no preview for these stops.'; hearLabel(); } });
}
$('hear').addEventListener('click', function () { if (WK.playing()) { stopHear(); where(); draw(); return; } playFrom(S.k); });
function go(d) {
  var was = WK.playing(), k = Math.max(0, Math.min(S.A.length - 1, S.k + d));
  if (was) stopHear(); S.k = k; where(); hearLabel(); draw(); if (was) playFrom(k);
}
$('step').addEventListener('click', function () { go(1); });
$('prev').addEventListener('click', function () { go(-1); });
document.addEventListener('keydown', function (e) {
  if (/INPUT|TEXTAREA/.test((e.target.tagName || ''))) return;
  if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
});
$('again').addEventListener('click', function () {
  var g = LOOP.rng((Math.random() * 1e9) | 0); S.start = weighted(g()); S.seed = (Math.random() * 1e9) | 0; compute(); render();
});
$('years').addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b) return;
  S.cut = +b.getAttribute('data-c'); compute(); render();
});
WK.boot([WK.j('../../front/data/field.json'), WK.j('../../front/data/maps.json')]).then(function (b) {
  D = b.D; M = b.M; FIT = b.FIT; LOOP = b.LOOP; F = b.extra[0]; MP = b.extra[1]; K = FIT.queue.K;
  YEARS.forEach(function (y, c) {
    var el = document.createElement('button'); el.type = 'button'; el.setAttribute('role', 'radio'); el.setAttribute('data-c', c); el.textContent = y; $('years').appendChild(el);
  });
  $('how').textContent = 'method: the auto-play rule matched to my log on the first wall, rerun from the same start and seed with every artist first heard in that slice taken out of its choices. the log is cut into eight slices, labeled 2019 to 2026; a slice is near a calendar year, not exact. the shipped data has no per-year presses, so this drops artists by when i first heard them, not presses one by one. a toy about the rule, never a finding about me. neighborhoods: the eleven groups of who follows whom, artists that often follow each other in my log.';
  MAXPL = Math.log(1 + Math.max.apply(null, D.pl));
  MAP = new WK.Map($('map'), $('cv'), D, M, { dim: 0.5, tapTag: function (i) {
    if (S.A.indexOf(i) >= 0 || S.B.indexOf(i) >= 0) return 'step ' + Math.min.apply(null, [S.A.indexOf(i), S.B.indexOf(i)].filter(function (v) { return v >= 0; }));
    return S.skip[i] ? D.n[i] + ', taken out with ' + YEARS[S.cut] : D.n[i] + ', not on a walk. tap a violet or rose dot.';
  }, tap: function (i) {
    var k = S.A.indexOf(i), k2 = S.B.indexOf(i), t = k >= 0 && k2 >= 0 ? Math.min(k, k2) : k >= 0 ? k : k2;
    if (t < 0) return;
    var was = WK.playing(); if (was) stopHear(); S.k = t; where(); hearLabel(); draw(); if (was) playFrom(t);
  } }); MAP.resize();
  (function () { var cv = $('cv'), t = cv.parentNode.querySelector('.wk-tip'); if (!t) return; var fit = function () { if (t.hidden) return; var l = parseFloat(t.style.left) || 0, w = t.offsetWidth; t.style.left = Math.max(8, Math.min(MAP.W - w - 8, l)) + 'px'; }; cv.addEventListener('pointermove', fit); cv.addEventListener('pointerdown', fit); })();
  window.addEventListener('resize', function () { MAP.resize(); draw(); });
  S.start = weighted(LOOP.rng(1)()); S.seed = 1; compute(); render();
});
})();
