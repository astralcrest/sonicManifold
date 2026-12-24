(function () {
'use strict';
var $ = WK.$, P = WK.P, PAL = P.PAL, D, M, MAP, PV = null, ADJ = null, PR = null;
var cv = $('cv'), TH = 16, COOL = 900;
var S = { cur: 0, deals: [], last: 0, listening: false, hear: null, got: false, view: -1, tok: 0, seq: [], sk: -1 };

function adj() {
  if (ADJ) return ADJ;
  ADJ = []; var i, k; for (i = 0; i < M.N; i++) ADJ.push([]);
  for (i = 0; i < M.N; i++) for (k = 0; k < D.nn[i].length; k++) { ADJ[i].push(D.nn[i][k]); ADJ[D.nn[i][k]].push(i); }
  return ADJ;
}
function bfs(a, b) {
  if (a === b) return 0;
  var A = adj(), dist = new Int16Array(M.N).fill(-1), q = [a], h = 0; dist[a] = 0;
  while (h < q.length) { var u = q[h++]; for (var k = 0; k < A[u].length; k++) { var v = A[u][k]; if (dist[v] < 0) { dist[v] = dist[u] + 1; if (v === b) return dist[v]; q.push(v); } } }
  return -1;
}
// my real presses: the artists i pressed right before or after each one (two presses in a row in my log), both with a clip
function prs() {
  if (PR) return PR;
  PR = []; for (var i = 0; i < M.N; i++) PR.push([]);
  D.r.forEach(function (e) { if (PV[e[0]] && PV[e[1]]) { PR[e[0]].push(e[1]); PR[e[1]].push(e[0]); } });
  return PR;
}
function startAt() { var p = M.order.slice(0, 300).filter(function (i) { return prs()[i].length; }); return p[Math.floor(Math.random() * p.length)]; }

function fam(i) { return D.fam[D.f[i]]; }
function fcol(i) { return WK.FAMC[fam(i)] || PAL.ice; }
function rad(i, lo, hi) { return lo + (hi - lo) * Math.log(1 + D.pl[i]) / Math.log(1 + D.pl[M.order[0]]); }
function snd() { return WK.sound() ? '' : ' sound is off. tap shake to turn it on.'; }
var NOW = { t: '', s: false, c: '' };
// the line names the clip that plays, in the key color of who picked it
function setNow(t, s, c) { NOW = { t: t, s: !!s, c: c || '' }; $('now').textContent = t + (s ? snd() : ''); $('now').style.color = NOW.c; }
function dot(s) { return /[.!?]$/.test(s) ? s : s + '.'; }
function hearSeq(seq, from) {
  var my = ++S.tok, list = [], k;
  S.seq = seq; $('nc').disabled = false;
  for (k = from; k < seq.length; k++) if (PV[seq[k].i] && !(k > 0 && seq[k].i === seq[k - 1].i)) list.push({ i: seq[k].i, tag: String(k) });
  if (!list.length) { S.hear = null; setNow('no more clips here. shake again.'); S.sk = seq.length; draw(); return; }
  WK.play(list, function (k, info) {
    if (my !== S.tok) return;
    if (info) {
      var q = seq[parseInt(info.tag, 10)], prev = parseInt(info.tag, 10) > 0 ? seq[parseInt(info.tag, 10) - 1] : null;
      S.sk = parseInt(info.tag, 10); S.hear = { i: info.i, col: q.col };
      setNow(q.label + ': ' + info.title + ' by ' + D.n[info.i] + ' (' + fam(info.i) + ')' + (prev && D.n[prev.i] === D.n[info.i] ? '. same artist as the last clip.' : '.') + (S.sk < seq.length - 1 ? ' next clip: ' + seq[S.sk + 1].label + '.' : ' last clip.'), true, q.col);
      draw();
    } else { S.hear = null; WK.still(); draw(); }
  });
  draw();
}
function hearOf(i, col) {
  if (!PV[i]) { setNow('no clip for ' + dot(D.n[i])); return; }
  S.hear = { i: i, col: col };
  var my = ++S.tok; S.sk = -1; S.seq = []; $('nc').disabled = true;
  WK.play([{ i: i, tag: 'tap' }], function (k, info) {
    if (my !== S.tok) return;
    if (info) { setNow('hearing ' + info.title + ' by ' + dot(D.n[i]), true); draw(); }
    else { S.hear = null; WK.still(); draw(); }
  });
  draw();
}
function shakeNow() {
  var now = Date.now(); if (!M || now - S.last < COOL) return false; S.last = now;
  var c = S.cur, t, tries = 0, R = prs(), press = R[c][Math.floor(Math.random() * R[c].length)];
  do { t = Math.floor(Math.random() * M.N); tries++; } while ((t === c || !R[t].length) && tries < 400);
  var J = bfs(c, t), j = bfs(c, press);
  S.deals.push({ c: c, t: t, p: press, J: J, j: j });
  if (S.deals.length > 40) S.deals.shift();
  S.cur = t;
  S.view = S.deals.length - 1;
  render();
  hearSeq([{ i: t, col: PAL.amber, label: 'shuffle landed' }, { i: press, col: PAL.mint, label: 'my press' }], 0);
  return true;
}
// keeps the two numbers and the names line in sight after a shake: the side column on a wide screen, the page under the sticky map on a phone; never scrollIntoView, which would also move the front around a framed wall
function show() {
  var a = $('res').getBoundingClientRect(), z = $('say').getBoundingClientRect(), mp = $('map'), nav = document.getElementById('wk-nav'), dy = 0, top, bot = innerHeight - 12;
  if (innerWidth > 900) top = (nav ? nav.offsetHeight : 52) + 12;
  else top = (parseFloat(getComputedStyle(mp).top) || 0) + mp.offsetHeight + 12;
  if (z.bottom > bot) dy = Math.min(z.bottom - bot, a.top - top); else if (a.top < top) dy = a.top - top;
  if (Math.abs(dy) < 2) return;
  scrollTo({ top: scrollY + dy, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function render() {
  var d = S.deals[S.view < 0 ? S.deals.length - 1 : S.view], n = S.deals.length, e = WK.esc;
  $('nc').disabled = !n || !S.seq.length; $('sr').disabled = !n; $('ea').disabled = n < 2; $('ea').textContent = n > 1 ? 'earlier shake (' + (S.view < 0 ? n : S.view + 1) + ' of ' + n + ')' : 'earlier shake';
  WK.famKey($('fams'), D, d ? [d.c, d.t, d.p] : [S.cur]); WK.legend({ fams: { fam: D.fam, f: D.f, ids: d ? [d.c, d.t, d.p] : [S.cur] } });
  // a family name never breaks at its hyphen ("hip-hop")
  var pf = function (i) { return ' <i>(' + e(fam(i)) + ')</i>'; };
  if (!d) { $('num').textContent = '?'; $('pnum').textContent = '?'; $('say').innerHTML = 'you start at the ring: <b>' + e(D.n[S.cur]) + '</b>' + pf(S.cur) + '.'; $('tally').textContent = ''; draw(); return; }
  var sj = 0, sp = 0; S.deals.forEach(function (x) { sj += Math.max(0, x.J); sp += Math.max(0, x.j); });
  $('num').textContent = d.J < 0 ? '?' : d.J;
  $('pnum').textContent = d.j < 0 ? '?' : d.j;
  $('say').innerHTML = (n > 1 ? 'shake ' + (S.deals.indexOf(d) + 1) + ' of ' + n + '. ' : '') + 'from ' + e(D.n[d.c]) + pf(d.c) + ': shuffle landed on <b class="am">' + e(D.n[d.t]) + '</b>' + pf(d.t) + ', my press on <b class="mi">' + e(D.n[d.p]) + '</b>' + pf(d.p) + '.';
  $('tally').innerHTML = n === 1 ? 'shake again to start an average. keep shaking, the average is the answer.' : 'after ' + n + ' shakes, on average: shuffle <b class="am">' + (sj / n).toFixed(1) + ' steps</b>, my press <b class="mi">' + (sp / n).toFixed(1) + ' steps</b>.' + (n < 5 ? ' keep shaking, the average is the answer.' : '');
  draw();
}
function draw() {
  MAP.begin();
  var g = MAP.g, X = MAP.X, Y = MAP.Y, n = S.view < 0 ? S.deals.length : S.view + 1, k, d, tl = null, hb = null, thick = MAP.W < 500 ? 2.6 : 3.4;
  for (k = Math.max(0, n - 6); k < n - 1; k++) {
    d = S.deals[k];
    P.ribbon(g, [[X(d.c), Y(d.c)], [X(d.t), Y(d.t)]], PAL.amber, PAL.amber, 1.4, 0.28);
    P.ribbon(g, [[X(d.c), Y(d.c)], [X(d.p), Y(d.p)]], PAL.mint, PAL.mint, 1.6, 0.28);
  }
  if (n) {
    d = S.deals[n - 1];
    P.ribbon(g, [[X(d.c), Y(d.c)], [X(d.p), Y(d.p)]], PAL.mint, PAL.mint, thick, 0.95);
    P.ribbon(g, [[X(d.c), Y(d.c)], [X(d.t), Y(d.t)]], PAL.amber, PAL.amber, thick - 0.6, 0.95);
    var near = Math.hypot(X(d.t) - X(d.p), Y(d.t) - Y(d.p)) < 22, o = near ? 9 : 0;
    P.peb(g, d.t, X(d.t), Y(d.t), rad(d.t, 6, 12), fcol(d.t)); P.peb(g, d.p, X(d.p), Y(d.p), rad(d.p, 6, 12), fcol(d.p));
    P.glyph(g, 'diamond', X(d.t) - o, Y(d.t) - o, 13, PAL.amber); P.glyph(g, 'star', X(d.p) + o, Y(d.p) + o, 12, PAL.mint);
    P.peb(g, d.c, X(d.c), Y(d.c), rad(d.c, 6, 12), fcol(d.c)); P.rings(g, X(d.c), Y(d.c), PAL.ink, 18);
    tl = [[d.c, 'from ' + D.n[d.c], PAL.ink], [d.t, 'shuffle ' + D.n[d.t], PAL.amber]].concat(d.p !== d.t ? [[d.p, 'press ' + D.n[d.p], PAL.mint]] : []);
    hb = ['tap any dot to hear it', false];
  } else {
    P.peb(g, S.cur, X(S.cur), Y(S.cur), rad(S.cur, 6, 12), fcol(S.cur)); P.rings(g, X(S.cur), Y(S.cur), PAL.ink, 18);
    tl = [[S.cur, 'start ' + D.n[S.cur], PAL.ink]];
    hb = [matchMedia('(pointer: coarse)').matches ? 'tap shake, or shake your phone.' : 'tap shake, or press d.', true];
  }
  if (S.hear && WK.playing()) WK.pulse(g, X(S.hear.i), Y(S.hear.i), S.hear.col, 16);
  var hr = hb && hintBox(hb[0], hb[1], true);
  if (tl) tags(tl, hr);
  if (hb) hintBox(hb[0], hb[1]);
}
// the hint sits on its own dark box so dots under it never cut through the words; after a shake it moves right, clear of the key at the left
function hintBox(hint, mid, dry) {
  var g = MAP.g, hw, x, y = MAP.H - 32, L = WK.legendRect && WK.legendRect();
  g.save(); g.font = '500 13px "IBM Plex Mono", monospace'; hw = g.measureText(hint).width;
  x = mid ? MAP.W / 2 - hw / 2 - 8 : MAP.W - hw - 24;
  if (L && L.width && x < L.right + 8 && x + hw + 16 > L.left && y + 24 > L.top) x = Math.max(L.right + 8, x);
  x = Math.min(x, MAP.W - hw - 20);
  if (dry) { g.restore(); return [x, y, hw + 16, 24]; }
  g.fillStyle = PAL.night; g.fillRect(x, y, hw + 16, 24); g.fillStyle = PAL.ink; g.textAlign = 'left'; g.fillText(hint, x + 8, y + 16); g.restore();
}
// the name tags in MAP.tag's look, each on the spot by its dot that covers the earlier tags and the other two marks least, so none is hidden
function tags(list, hr) {
  var g = MAP.g, put = [];
  g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.font = '600 12px "IBM Plex Mono", monospace'; g.textBaseline = 'middle';
  list.forEach(function (t, a) {
    var x0 = MAP.X(t[0]), y0 = MAP.Y(t[0]), w = Math.ceil(g.measureText(t[1]).width) + 12, best = null, bo = Infinity;
    var obs = put.concat(list.filter(function (u, b) { return b !== a; }).map(function (u) { return [MAP.X(u[0]) - 13, MAP.Y(u[0]) - 13, 26, 26]; }));
    if (hr) obs.push([hr[0] - 4, hr[1] - 4, hr[2] + 8, hr[3] + 8, 1000]);
    [[12, -25], [12, 5], [-12 - w, -25], [-12 - w, 5], [-w / 2, -40], [-w / 2, 18], [12, 29], [-12 - w, 29], [12, -49], [-12 - w, -49]].forEach(function (o) {
      var x = Math.round(Math.max(6, Math.min(MAP.W - 6 - w, x0 + o[0]))), y = Math.round(Math.max(2, Math.min(MAP.H - 24, y0 + o[1]))), ov = 0;
      obs.forEach(function (r) { ov += (r[4] || 1) * Math.max(0, Math.min(x + w, r[0] + r[2]) - Math.max(x, r[0])) * Math.max(0, Math.min(y + 22, r[1] + r[3]) - Math.max(y, r[1])); });
      if (ov < bo) { bo = ov; best = [x, y, w, 22]; }
    });
    put.push(best);
    g.fillStyle = PAL.night; g.fillRect(best[0], best[1], w, 22); g.strokeStyle = t[2]; g.lineWidth = 1; g.strokeRect(best[0] + 0.5, best[1] + 0.5, w - 1, 21);
    g.fillStyle = t[2]; g.fillText(t[1], best[0] + 6, best[1] + 11.5);
  });
  g.restore();
}

var lx = 0, ly = 0, lz = 0, have = false, peaks = [], flashT, shook = false;
// one permission button (allow shake, iOS only); the motion level is a quiet meter with a word, not a second button
function setLab(t) { if ($('mlab').textContent !== t) $('mlab').textContent = t; }
function onMotion(e) {
  var a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  var x = a.x, y = a.y || 0, z = a.z || 0;
  if (!S.got) { S.got = true; $('meter').hidden = false; }
  if (have) {
    var dx = x - lx, dy = y - ly, dz = z - lz, m = Math.sqrt(dx * dx + dy * dy + dz * dz), now = Date.now();
    $('mfill').style.width = Math.min(100, m / 30 * 100) + '%';
    if (!shook) setLab(m > 12 ? 'hard enough' : m > 3 ? 'soft' : 'still');
    if (m > 12) {
      if (!peaks.length || now - peaks[peaks.length - 1] > 80) peaks.push(now);
      peaks = peaks.filter(function (t) { return now - t < 600; });
      if (peaks.length >= 2 && now - S.last >= COOL) { peaks = []; flash(); if (shakeNow()) show(); }
    }
  }
  lx = x; ly = y; lz = z; have = true;
}
function flash() { shook = true; setLab('shook'); clearTimeout(flashT); flashT = setTimeout(function () { shook = false; setLab('still'); }, 700); }
function listen() {
  if (S.listening) return; S.listening = true; addEventListener('devicemotion', onMotion);
  $('alw').hidden = true;
}
function nomotion(t) { $('alw').hidden = true; $('nophone').textContent = t; }
var DM = window.DeviceMotionEvent;
if (DM && typeof DM.requestPermission === 'function') {
  $('alw').hidden = false;
  $('alw').addEventListener('click', function () {
    if (S.listening) return;
    DM.requestPermission().then(function (r) {
      if (r === 'granted') { listen(); $('nophone').textContent = 'shake is on. shake the phone.'; }
      else nomotion('motion was not allowed. tap shake instead.');
    }).catch(function () { nomotion('motion is not available here. tap shake instead.'); });
  });
} else if (DM) listen();
// a tap on shake is a play press: sound comes on, as it does for the strip's play pill
// the top pill presses this too; inside the front that press is the wall starting itself, so only a real press moves the page there
$('dl').addEventListener('click', function (e) { WK.setSound(true); S.last = 0; if (shakeNow() && (e.isTrusted || !document.documentElement.classList.contains('wk-framed'))) show(); });
$('nc').addEventListener('click', function () { if (S.seq.length) hearSeq(S.seq, Math.min(S.seq.length - 1, S.sk + 1)); });
$('ea').addEventListener('click', function () {
  if (S.deals.length < 2) return;
  S.view = (S.view < 0 ? S.deals.length - 1 : S.view) - 1; if (S.view < 0) S.view = S.deals.length - 1;
  var d = S.deals[S.view]; render(); show();
  hearSeq([{ i: d.t, col: PAL.amber, label: 'shuffle landed' }, { i: d.p, col: PAL.mint, label: 'my press' }], 0);
});
$('sr').addEventListener('click', function () { S.tok++; S.seq = []; S.sk = -1; S.view = -1; WK.stop(); WK.still(); S.hear = null; S.deals = []; S.cur = startAt(); setNow('tap any shape to hear it. faint lines = earlier shakes.'); render(); });
// a tap (not a swipe) on a shape plays it, so a finger can still scroll the page across the map
cv.addEventListener('click', function (e) {
  if (!MAP) return;
  var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = -1, bd = 14 * 14, i, dx, dy, q;
  for (i = 0; i < M.N; i++) { dx = MAP.X(i) - x; dy = MAP.Y(i) - y; q = dx * dx + dy * dy; if (q < bd) { bd = q; best = i; } }
  if (best >= 0) hearOf(best, WK.FAMC[fam(best)] || PAL.ice); else setNow('no dot there. tap a dot, or press shake.');
});
addEventListener('keydown', function (e) { if ((e.key === 'd' || e.key === 'D') && !e.metaKey && !e.ctrlKey && !e.altKey) { WK.setSound(true); S.last = 0; if (shakeNow()) show(); } });
var rt;
addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { MAP.resize(); draw(); }, 80); });

Promise.all([WK.boot(), WK.pv()]).then(function (a) {
  D = a[0].D; M = a[0].M; PV = a[1];
  MAP = new WK.Map($('map'), cv, D, M, { dim: 0.6 }); MAP.resize(); S.cur = startAt(); render();
  // the top play pill can stop the sound: the clip line then says how to turn it back on
  ['wk-go', 'wk-snd'].forEach(function (id) { var sc = document.getElementById(id); if (sc) sc.addEventListener('click', function () { setTimeout(function () { render(); if (NOW.t) setNow(NOW.t, NOW.s, NOW.c); }, 0); }); });
}).catch(function () { $('say').textContent = 'the data did not load. reload the page.'; });
})();
