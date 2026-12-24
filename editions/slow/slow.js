(function () {
'use strict';
var $ = WK.$, C = WK.C, D, M, FIT, LOOP, MAP, PV, TW, SONGS = [], VIS = null;
var RUNS = 40, STEPSN = 40, PICK = 12, STAY = 30;
var S = { on: false, k: -1, t0: 0, last: 0, listen: 0, el: 0, sound: false, res: [], credited: false, stays: 0, tick: null, N: { visited: 0, withPv: 0, never: 0 } };
var AU = new Audio(); AU.volume = 0.3; AU.preload = 'none';

function dist(a, b) { var dx = D.xy[a][0] - D.xy[b][0], dy = D.xy[a][1] - D.xy[b][1]; return Math.sqrt(dx * dx + dy * dy); }
function startAt(u) { u *= M.tot; var lo = 0, hi = M.N - 1; while (lo < hi) { var m = (lo + hi) >> 1; if (M.cum[m] < u) lo = m + 1; else hi = m; } return lo; }

function choose() {
  var g = LOOP.rng(20261106), K = FIT.queue.K, vis = new Uint8Array(M.N), r, i, j, p;
  for (r = 0; r < RUNS; r++) {
    p = LOOP.walk(M, startAt(g()), K, 7000 + r, STEPSN).path;
    for (j = 0; j < p.length; j++) vis[p[j]] = 1;
  }
  var V = [], cand = [];
  for (i = 0; i < M.N; i++) { if (vis[i]) V.push(i); }
  for (i = 0; i < M.N; i++) {
    if (vis[i]) continue;
    S.N.never++;
    if (!PV[i]) continue;
    S.N.withPv++;
    var best;
    var near = V[0]; best = 1e9;
    for (j = 0; j < V.length; j++) { var dd = dist(i, V[j]); if (dd < best) { best = dd; near = V[j]; } }
    cand.push({ i: i, d: best, near: near });
  }
  S.N.visited = V.length;
  cand.sort(function (a, b) { return b.d - a.d || a.i - b.i; });
  VIS = V;
  SONGS = cand.slice(0, PICK);
  // listen order: shuffled so the farthest is not always first
  for (i = SONGS.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); var t = SONGS[i]; SONGS[i] = SONGS[j]; SONGS[j] = t; }
}

function name(i) { return D.n[i]; }
function fam(i) { return D.fam[D.f[i]]; }
function fcol(i) { return WK.FAMC[fam(i)] || C.mute; }
function say(t) { $('now').textContent = t; S.hint = false; }
// the key hint only where there is a keyboard to press
var HINT = matchMedia('(hover: hover)').matches ? 'keys: space plays or stops, n skips.' : '';
function hint() { return (WK.sound() ? '' : 'sound is off until you press play. ') + HINT; }
function sayHint() { say(hint()); S.hint = true; }
// the result of the last song, large, kept until the next result or a clear
function verdict(h) { $('say').innerHTML = h || ''; }
function stayed(k) { verdict('you stayed with <b>' + esc(name(SONGS[k].i)) + '</b>.'); }
function skipped(k) { verdict('<span class="sk">you skipped <b>' + esc(name(SONGS[k].i)) + '</b> at ' + Math.floor(S.el) + ' s.</span>'); }
function clock() {
  var s = Math.min(STAY, Math.floor(S.el));
  $('bar').style.width = Math.min(100, S.el / STAY * 100) + '%';
  $('secs').textContent = S.credited ? '30 s: a stay' : s + ' s of ' + STAY;
  $('progbox').setAttribute('aria-valuenow', s);
}

// several of the twelve share one spot, so the drawn shapes are pushed GAP px apart, each with a thin line back to its spot
var GAP = 30;
function layout() {
  if (S.at && S.aw === MAP.W && S.ah === MAP.H) return S.at;
  var at = SONGS.map(function (s) { return [MAP.X(s.i), MAP.Y(s.i)]; }), n = at.length, it, a, c, dx, dy, d, q, m = 24;
  for (it = 0; it < 200; it++) {
    for (a = 0; a < n; a++) for (c = a + 1; c < n; c++) {
      dx = at[c][0] - at[a][0]; dy = at[c][1] - at[a][1]; d = Math.sqrt(dx * dx + dy * dy);
      if (d >= GAP) continue;
      if (d < 0.01) { dx = Math.cos(a * 2.4 + c); dy = Math.sin(a * 2.4 + c); d = 1; }
      q = (GAP - d) / 2 / d; at[a][0] -= dx * q; at[a][1] -= dy * q; at[c][0] += dx * q; at[c][1] += dy * q;
    }
    for (a = 0; a < n; a++) { at[a][0] = Math.max(m, Math.min(MAP.W - m, at[a][0])); at[a][1] = Math.max(m, Math.min(MAP.H - m, at[a][1])); }
  }
  S.aw = MAP.W; S.ah = MAP.H; return (S.at = at);
}

function draw() {
  MAP.begin();
  var g = MAP.g, P = WK.P, PAL = P.PAL, j, at = layout();
  g.save(); g.globalAlpha = 0.5;
  for (j = 0; j < VIS.length; j++) P.peb(g, VIS[j], MAP.X(VIS[j]), MAP.Y(VIS[j]), 2 + 3.2 * TW[VIS[j]], PAL.violet);
  g.restore();
  var cur = S.on ? SONGS[S.k] : null, upto = S.k < 0 ? -1 : S.k;
  var done = at.slice(0, upto + 1), rest = at.slice(Math.max(0, upto));
  if (rest.length > 1) P.ribbon(g, rest, PAL.ice, PAL.ice, 1.2, 0.22, [3, 5]);
  if (done.length > 1) P.ribbon(g, done, PAL.ice, PAL.ink, 2.4, 0.8);
  g.save(); g.strokeStyle = PAL.ink; g.globalAlpha = 0.7; g.lineWidth = 1;
  SONGS.forEach(function (s, j) {
    var x = MAP.X(s.i), y = MAP.Y(s.i);
    if (Math.abs(at[j][0] - x) + Math.abs(at[j][1] - y) < 2) return;
    g.beginPath(); g.moveTo(x, y); g.lineTo(at[j][0], at[j][1]); g.stroke(); P.glyph(g, 'dot', x, y, 3, PAL.ink);
  });
  g.restore();
  var marks = [];
  SONGS.forEach(function (s, j) {
    var on = cur && cur.i === s.i, r = (on ? 8 : 6) + 3 * TW[s.i], x = at[j][0], y = at[j][1];
    P.peb(g, s.i, x, y, r + 1.6, PAL.ink); P.peb(g, s.i, x, y, r, fcol(s.i), false);
    if (S.res[j]) marks.push([x, y - r - 7]);
    if (S.res[j] === 'ok') P.glyph(g, 'dot', x, y - r - 7, 5, PAL.ink);
    else if (S.res[j] === 'lf') P.glyph(g, 'ring', x, y - r - 7, 4.5, PAL.ink);
  });
  if (cur) {
    var cx = at[S.k][0], cy = at[S.k][1], nx = MAP.X(cur.near), ny = MAP.Y(cur.near);
    P.ribbon(g, [[MAP.X(cur.i), MAP.Y(cur.i)], [nx, ny]], PAL.ink, PAL.violet, 2, 0.95);
    P.glyph(g, 'ring', nx, ny, 6, PAL.violet);
    P.rings(g, cx, cy, PAL.ink, 20);
    // the pulse goes under the name chips, so no ring line crosses the words
    if (S.sound) WK.pulse(g, cx, cy, PAL.ink, 20);
    var st = (S.k + 1) + ' of ' + SONGS.length + ': ' + name(cur.i), sb = songBox(chipW(g, st), cx, cy, at.filter(function (q, j) { return j !== S.k; }).concat(marks, [[nx, ny]])), nt = 'closest reached', nb = nearBox(chipW(g, nt), nx, ny, sb, cx, cy, at.concat(marks));
    if (nb) chip(g, nb, nt, PAL.violet);
    chip(g, sb, st, C.ink);
  }
}
// name chips drawn like the shared map tag. the song's own chip is never covered: the "closest reached" chip takes the free side nearest its ring, or is left out (the line under the name says it).
// it never hides one of the twelve shapes or their stay marks; the song's chip avoids them when a free side exists
var CF = '600 14px "IBM Plex Mono", monospace', CH = 26;
function hides(b, pts) { var n = 0; pts.forEach(function (p) { var qx = Math.max(b.x, Math.min(p[0], b.x + b.w)) - p[0], qy = Math.max(b.y, Math.min(p[1], b.y + CH)) - p[1]; if (qx * qx + qy * qy < 144) n++; }); return n; }
function inMap(b) {
  if (!(b.x >= 2 && b.y >= 2 && b.x + b.w <= MAP.W - 2 && b.y + CH <= MAP.H - 2)) return false;
  var L = WK.legendRect && WK.legendRect();
  return !(L && b.x < L.right && b.x + b.w > L.left && b.y < L.bottom && b.y + CH > L.top);
}
function chipW(g, t) { g.save(); g.font = CF; var w = Math.ceil(g.measureText(t).width) + 12; g.restore(); return w; }
function chip(g, b, t, fg) {
  g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.font = CF; g.textBaseline = 'middle';
  g.fillStyle = C.night; g.fillRect(b.x, b.y, b.w, CH); g.strokeStyle = fg; g.lineWidth = 1; g.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, CH - 1);
  g.fillStyle = fg; g.fillText(t, b.x + 6, b.y + CH / 2 + 0.5); g.restore();
}
function songBox(w, cx, cy, pts) {
  var x = cx + 12, y = cy - 14; if (x + w > MAP.W - 2) x = cx - 12 - w; if (y < 11) y = cy + 16; if (x < 2) x = 2;
  var best = { x: Math.round(x), y: Math.round(y) - 13, w: w }, bh = hides(best, pts);
  [[cx + 12, cy - 29], [cx - 12 - w, cy - 29], [cx + 12, cy + 5], [cx - 12 - w, cy + 5], [cx - w / 2, cy - 52], [cx - w / 2, cy + 26]].forEach(function (p) {
    var b = { x: Math.round(p[0]), y: Math.round(p[1]), w: w }, h;
    if (!bh || !inMap(b)) return;
    h = hides(b, pts); if (h < bh) { bh = h; best = b; }
  });
  return best;
}
function nearBox(w, nx, ny, sb, cx, cy, pts) {
  var best = null, bs = 1e9;
  [[nx + 12, ny - 13], [nx - 12 - w, ny - 13], [nx + 12, ny - 29], [nx - 12 - w, ny - 29], [nx + 12, ny + 3], [nx - 12 - w, ny + 3], [nx - w / 2, ny - 40], [nx - w / 2, ny + 14], [nx - w / 2, ny - 56], [nx - w / 2, ny + 30]].forEach(function (p) {
    var b = { x: Math.round(p[0]), y: Math.round(p[1]), w: w }, gx, gy, qx, qy, s;
    if (!inMap(b) || hides(b, pts)) return;
    gx = Math.max(sb.x - b.x - w, b.x - sb.x - sb.w, 0); gy = Math.max(sb.y - b.y - CH, b.y - sb.y - CH, 0);
    if (gx < 4 && gy < 4) return;
    qx = Math.max(b.x, Math.min(cx, b.x + w)); qy = Math.max(b.y, Math.min(cy, b.y + CH));
    if ((qx - cx) * (qx - cx) + (qy - cy) * (qy - cy) < 196) return;
    qx = Math.max(b.x, Math.min(nx, b.x + w)) - nx; qy = Math.max(b.y, Math.min(ny, b.y + CH)) - ny;
    s = Math.sqrt(qx * qx + qy * qy); if (s < bs) { bs = s; best = b; }
  });
  return best;
}

function drawStays() {
  var el = $('stays'), h = '', n = 0, k;
  for (k = 0; k < SONGS.length; k++) { var c = S.res[k] === 'ok' ? 'ok' : S.res[k] === 'lf' ? 'lf' : ''; if (S.on && k === S.k) c += ' cur'; if (S.res[k] === 'ok') n++; h += '<button type="button" class="dot ' + c + '" data-k="' + k + '" aria-label="song ' + (k + 1) + ': ' + esc(name(SONGS[k].i)) + (S.res[k] === 'ok' ? ', stayed' : S.res[k] === 'lf' ? ', skipped' : '') + '"></button>'; }
  el.innerHTML = h;
  S.stays = n;
  takeLine(n);
  el.setAttribute('aria-label', n + ' of ' + SONGS.length + ' songs stayed with past thirty seconds tonight');
  $('n').innerHTML = (n || S.res.some(Boolean)) ? n + ' of ' + SONGS.length : '<span class="c">no stays yet</span>';
}
function esc(s) { return WK.esc(s); }
function takeLine(n) {
  var t = S.fin ? 'you stayed with ' + n + ' of ' + SONGS.length + ' songs the auto-play rule did not reach in ' + RUNS + ' walks.' : n ? 'so far you stayed with ' + n + ' of ' + SONGS.length + '.' : 'the auto-play rule did not reach these twelve in ' + RUNS + ' walks. stay with one to 30 s and it counts.';
  $('taket').textContent = t;
}

function show() {
  var s = S.k >= 0 ? SONGS[S.k] : null, t = s ? WK.title(s.i) : '';
  $('play').textContent = S.on ? 'stop the sound' : (S.k < 0 ? 'play the first one' : 'play');
  $('play').classList.toggle('go', !S.on);
  $('play').setAttribute('aria-pressed', S.on ? 'true' : 'false');
  $('who').textContent = s ? name(s.i) : (S.fin ? 'that was all ' + SONGS.length : 'twelve songs, 30 s each');
  $('who').classList.toggle('idle', !s);
  $('ttl').textContent = s ? 'song ' + (S.k + 1) + ' of ' + SONGS.length + (t ? ': “' + t + '”' : '') : (S.fin ? 'press play to hear them again.' : '');
  $('dline').innerHTML = s ? '<i style="background:' + fcol(s.i) + '"></i>family <b>' + esc(fam(s.i)) + '</b>. nearest artist the walks did reach: <b>' + esc(name(s.near)) + '</b> (the violet ring on the map).' : '';
  $('dline').title = s ? Math.round(s.d) + ' away on a map 1000 wide' : '';
  if (!s) { S.el = 0; S.credited = false; }
  clock();
  drawStays(); draw();
  // the top pill copies this button's words; a stop from outside sends it no pause event, so it is told here (it read "stop" over silence before)
  WK.primary('#play');
}

function playK(k) {
  S.fin = false; S.k = k; S.t0 = performance.now(); S.el = 0; S.credited = false; S.listen = 0;
  var s = SONGS[S.k];
  AU.src = PV[s.i][1];
  var pr = AU.play();
  if (pr && pr.catch) pr.catch(function (e) { if (e && e.name === 'AbortError') return; say('the clip did not start. tap play again.'); mapSay('the clip did not start. tap play again.'); stop(); });
  say(HINT);
  show();
}
function finish() {
  var n = S.res.filter(function (x) { return x === 'ok'; }).length;
  S.fin = true; stop(); verdict('that was all ' + SONGS.length + '. you stayed with <b>' + n + '</b>.'); say('press play to hear them again, or clear and start over.'); S.k = -1; show();
}
function advance() {
  if (S.k + 1 >= SONGS.length) { finish(); return; }
  playK(S.k + 1);
}
function start() {
  if (S.on) return;
  mapSay('');
  WK.setSound(true);
  S.on = true; S.last = performance.now();
  S.sound = WK.sound();
  playK(S.k < 0 ? 0 : S.k);
  S.tick = setInterval(step, 250); WK.live(draw);
}
function stop() {
  try { AU.pause(); } catch (e) {}
  S.on = false; clearInterval(S.tick); S.tick = null; WK.still();
  show();
}
function step() {
  var now = performance.now(), dt = (now - S.last) / 1000; S.last = now;
  if (!S.on) return;
  // the sound went off from outside (the top stop, or the front around a framed wall): stop here too, so the play button never reads stop over silence
  if (!WK.sound()) { stop(); say('the sound went off, so the clock stopped. press play to go on.'); return; }
  S.sound = true;
  if (AU.paused && !AU.ended) { var pr = AU.play(); if (pr && pr.catch) pr.catch(function () {}); }
  // the clock runs only while the clip is really playing
  if (AU.readyState >= 3 && !AU.paused && !AU.ended) S.el = Math.max(S.el, AU.currentTime);
  if (!S.credited && S.el >= STAY) { S.credited = true; S.res[S.k] = 'ok'; stayed(S.k); drawStays(); }
  clock();
  if (S.el >= STAY) advance();
}
// a clip heard to its end counts even when it ends a few ms before the 250 ms clock reaches 30 s
AU.addEventListener('ended', function () { if (!(S.on && WK.sound())) return; if (!S.credited && S.el >= STAY - 1) { S.credited = true; S.res[S.k] = 'ok'; stayed(S.k); } advance(); });

function leave() {
  mapSay('');
  WK.setSound(true);
  if (S.k >= 0 && S.res[S.k] !== 'ok') { S.res[S.k] = 'lf'; skipped(S.k); }
  if (S.on) advance(); else if (S.k >= 0 && S.k + 1 >= SONGS.length) finish(); else if (S.k + 1 < SONGS.length) { S.k = S.k + 1; start(); } else { S.k = -1; start(); }
}
function jumpK(k) {
  if (k < 0 || k >= SONGS.length) return;
  mapSay('');
  WK.setSound(true);
  if (S.on && S.k >= 0 && S.res[S.k] !== 'ok' && k !== S.k) { S.res[S.k] = 'lf'; skipped(S.k); }
  S.k = k; if (S.on) playK(k); else start();
}
function tapAt(i) {
  var k = -1; SONGS.forEach(function (s, j) { if (s.i === i) k = j; });
  if (k < 0) { mapSay(VIS.indexOf(i) >= 0 ? '<b style="color:#a48cf0">' + esc(D.n[i]) + '</b> (' + esc(fam(i)) + '): the 40 walks did reach this one. the bright shapes are the twelve they did not.' : '<b>' + esc(D.n[i]) + '</b> (' + esc(fam(i)) + ') has no clip here. tap a bright shape.'); return; }
  jumpK(k);
}
// the reply to a map tap sits on the map itself, where the eye is (the side text is off screen on a phone); it stays until the next tap, play or skip
function mapSay(h) { $('mapsay').innerHTML = h || ''; }
// a tap or hover near a drawn shape is that song: caught before the map's own nearest-artist lookup
function hit(e) {
  var r = $('cv').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, at = layout(), k = -1, bd = 22 * 22, j, d;
  for (j = 0; j < at.length; j++) { d = (at[j][0] - x) * (at[j][0] - x) + (at[j][1] - y) * (at[j][1] - y); if (d < bd) { bd = d; k = j; } }
  return { k: k, x: x, y: y };
}
['pointerdown', 'pointermove'].forEach(function (ev) {
  $('map').addEventListener(ev, function (e) {
    if (!MAP || !SONGS.length) return;
    if (ev === 'pointerdown') mapSay('');
    var h = hit(e), tip = $('map').querySelector('.wk-tip'); if (h.k < 0) return;
    e.stopPropagation();
    var i = SONGS[h.k].i;
    if (tip) { tip.innerHTML = '<b>' + esc(name(i)) + '</b> <i style="background:' + fcol(i) + '"></i>' + esc(fam(i)) + (D.pl ? ' · ' + D.pl[i] + ' plays' : ''); tip.style.left = Math.max(0, Math.min(MAP.W - 200, h.x + 12)) + 'px'; tip.style.top = Math.max(0, h.y - 34) + 'px'; tip.hidden = false; }
    if (ev === 'pointerdown') jumpK(h.k);
  }, true);
});
$('map').addEventListener('click', function (e) { if (!MAP || !SONGS.length || (e.target.closest && e.target.closest('.wk-leg'))) return; if (hit(e).k < 0) setTimeout(function () { if (!$('mapsay').textContent) mapSay('tap one of the twelve bright shapes to play it.'); }, 0); });
function reset() { S.fin = false; stop(); S.res = []; S.credited = false; S.listen = 0; S.el = 0; S.k = -1; verdict(''); mapSay(''); sayHint(); show(); }
// no timer clears the count: it stays until clear and start over (on a kiosk, kiosk.js resets the page after idle)

$('play').addEventListener('click', function () { if (S.on) stop(); else start(); });
// idle, the first-screen hint names the sound state, so a press on the top play rewrites it
document.addEventListener('click', function () { setTimeout(function () { if (!S.on && SONGS.length && S.hint) sayHint(); }, 0); }, true);
$('leave').addEventListener('click', leave);
$('reset').addEventListener('click', reset);
$('stays').addEventListener('click', function (e) { var k = e.target && e.target.getAttribute && e.target.getAttribute('data-k'); if (k != null) jumpK(+k); });
document.addEventListener('keydown', function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName || '') || e.target.isContentEditable) return;
  if (e.key === 'n' || e.key === 'N') { leave(); return; }
  // space on a button a keyboard user tabbed to stays that button's own press
  if (e.key === ' ' && !/button|summary/i.test(e.target.tagName || '')) { e.preventDefault(); if (S.on) stop(); else start(); }
});
// a click with a pointer leaves no focus behind, so space goes back to play or stop; a keyboard press (detail 0) keeps its focus
// (the path, not target.closest: the sound chip rewrites its label on click, which detaches the span that was clicked)
document.addEventListener('click', function (e) { if (!(e.detail > 0) || !e.composedPath) return; var el = e.composedPath().filter(function (x) { return x.tagName && /^(button|summary)$/i.test(x.tagName); })[0]; if (el) el.blur(); });
// the top play pill drives this button; named, so the pill never reads "start over" while a song plays
WK.primary('#play');
var rt;
addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { MAP.resize(); draw(); }, 80); });

Promise.all([WK.boot(), WK.pv()]).then(function (a) {
  D = a[0].D; M = a[0].M; FIT = a[0].FIT; LOOP = a[0].LOOP; PV = a[1];
  TW = WK.P.weights(D.xy.length, D.pl);
  MAP = new WK.Map($('map'), $('cv'), D, M, { dim: 0.32, tap: tapAt }); MAP.resize();
  choose();
  WK.legend({ fams: { fam: D.fam, f: D.f, ids: SONGS.map(function (q) { return q.i; }) } });
  var fs = [], pk = '<span><i style="background:#8b6fd6;opacity:.6"></i>faint violet = reached</span>';
  SONGS.forEach(function (q) { var f = fam(q.i); if (fs.indexOf(f) < 0) fs.push(f); });
  pk += '<span>bright, not reached:</span>';
  fs.forEach(function (f) { pk += '<span><i style="background:' + (WK.FAMC[f] || C.mute) + '"></i>' + esc(f) + '</span>'; });
  $('pkey').innerHTML = pk;
  var dm = SONGS.map(function (s) { return s.d; });
  $('what').textContent = 'what plays: 30 s preview clips from the public catalog, one at a time, only after a tap, from the ' + SONGS.length + ' artists farthest from anywhere the auto-play rule went in ' + RUNS + ' walks. never my own album here.';
  $('toy').textContent = 'a toy. data: ' + RUNS + ' walks of ' + STEPSN + ' steps of the auto-play rule on my sound map (' + D.n.length + ' artists, ' + S.N.visited + ' reached, ' + S.N.never + ' not reached); the ' + SONGS.length + ' songs are the unreached artists with a preview, farthest first (' + Math.round(Math.min.apply(null, dm)) + ' to ' + Math.round(Math.max.apply(null, dm)) + ' on a map 1000 wide). a sample, not a census: more walks reach some of them, and the real queue did play a few.';
  drawStays(); show(); sayHint();
  window.__slow = { songs: SONGS.map(function (s) { return [name(s.i), Math.round(s.d)]; }), N: S.N, xy: function () { return layout().map(function (q, j) { return [name(SONGS[j].i), q[0], q[1]]; }); } };
}).catch(function () { say('the data did not load. reload the page.'); });
})();
