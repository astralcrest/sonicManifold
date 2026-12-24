(function () {
'use strict';
var $ = WK.$, P = WK.P, PAL = P.PAL, D, MAP, cv = $('cv');
var S = { heard: {}, fams: {}, cnt: 0, last: -1, cur: -1, down: false, all: false, silent: {}, trail: [], walk: null, tm: 0, np: null, nt: '' };

function fam(i) { return D.fam[D.f[i]]; }
function famc(i) { return WK.FAMC[fam(i)] || '#9a90b8'; }
// an artist in the status line: the name, then its family in the family's own color; a crossing from the stop before is named in that color too
function who(i, prev) {
  var f = fam(i), c = famc(i);
  return '<b>' + WK.esc(D.n[i]) + '</b> <i class="fd" style="background:' + c + '"></i><span style="color:' + c + '">' + WK.esc(f) + '</span>' + (prev != null && prev !== f ? ' &middot; <b style="color:' + c + '">a new family</b>' : '');
}
function nearest(px, py) {
  var best = -1, bd = 1e18, i, dx, dy, d;
  for (i = 0; i < D.xy.length; i++) { dx = MAP.X(i) - px; dy = MAP.Y(i) - py; d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
  return bd < 60 * 60 ? best : -1;
}
function draw() {
  MAP.begin();
  var g = MAP.g, small = MAP.W < 500, i, r = small ? 4.5 : 6.5;
  var k, j, lit = function (q) { return S.all || S.heard[q]; };
  g.save(); g.lineWidth = 0.7; g.strokeStyle = PAL.ice; g.globalAlpha = S.all ? 0.16 : 0.3; g.beginPath();
  for (i = 0; i < D.xy.length; i++) {
    if (!lit(i)) continue;
    for (k = 0; k < D.nn[i].length; k++) { j = D.nn[i][k]; if (j > i && lit(j)) { g.moveTo(MAP.X(i), MAP.Y(i)); g.lineTo(MAP.X(j), MAP.Y(j)); } }
  }
  g.stroke(); g.restore();
  for (i = 0; i < D.xy.length; i++) {
    if (!lit(i)) continue;
    var rr = (small ? 1.8 : 2.4) + Math.sqrt(D.pl[i] || 1) * (small ? 0.16 : 0.22);
    P.peb(g, i, MAP.X(i), MAP.Y(i), Math.min(r * 1.6, rr), WK.FAMC[fam(i)] || '#9a90b8');
  }
  var tr = S.walk ? S.walk.list : S.trail.slice(-14);
  if (tr.length > 1) {
    var cut = S.walk && S.walk.k >= 0 ? S.walk.k : tr.length - 1;
    MAP.line(tr, tr.length, PAL.ice, [3, 5], 1.2);
    MAP.ribbon(tr.slice(0, cut + 1), null, PAL.ice, PAL.ink, small ? 2 : 2.6);
  }
  if (S.cur >= 0) {
    P.glyph(g, 'dot', MAP.X(S.cur), MAP.Y(S.cur), 8, PAL.ink);
    if (WK.playing()) WK.pulse(g, MAP.X(S.cur), MAP.Y(S.cur), PAL.ink, 12);
    else { g.save(); g.strokeStyle = PAL.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(MAP.X(S.cur), MAP.Y(S.cur), 13, 0, 6.2832); g.stroke(); g.restore(); }
    tag(S.cur);
  }
}
// the one name label on the map: the artist you are on, with its family color
function tag(i) {
  var g = MAP.g, text = S.silent[i] ? D.n[i] + ' (no clip)' : D.n[i], cx = MAP.X(i), cy = MAP.Y(i), w, x, y;
  g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.font = '600 12px "IBM Plex Mono", monospace'; g.textBaseline = 'middle';
  w = g.measureText(text).width + 26; x = cx + 12; y = cy - 14;
  if (x + w > MAP.W - 2) x = cx - 12 - w; if (y < 11) y = cy + 16; if (x < 2) x = 2;
  x = Math.round(x); y = Math.round(y);
  g.fillStyle = PAL.night; g.fillRect(x, y - 11, w, 22); g.strokeStyle = PAL.ink; g.lineWidth = 1; g.strokeRect(x + 0.5, y - 10.5, w - 1, 21);
  g.fillStyle = WK.FAMC[fam(i)] || '#9a90b8'; g.beginPath(); g.arc(x + 11, y, 4, 0, 6.2832); g.fill();
  g.fillStyle = PAL.ink; g.fillText(text, x + 20, y + 0.5); g.restore();
}
function out() {
  var nf = Object.keys(S.fams).length, c = S.cnt, N = D.n.length.toLocaleString('en-US'), t = S.trail, prev = S.cur >= 0 && t.length > 1 && t[t.length - 1] === S.cur ? fam(t[t.length - 2]) : null;
  $('num').innerHTML = '<span class="' + (c ? 'a' : 'z') + '">' + c.toLocaleString('en-US') + '</span>';
  if (!S.walk) $('say').innerHTML = S.cur >= 0 ? 'now at ' + who(S.cur, prev) : S.all ? 'all ' + N + ' lit. drag to hear any of them.' : 'drag across the map to start.';
  $('keylab').textContent = 'artists heard, of ' + N + ' · ' + nf + ' of ' + D.fam.length + ' genre families';
  Array.prototype.forEach.call($('fams').children, function (s) { s.classList.toggle('off', c > 0 && !S.all && !S.fams[s.getAttribute('data-f')]); });
}
function topArtist() { var m = 0, j; for (j = 1; j < D.xy.length; j++) if ((D.pl[j] || 0) > (D.pl[m] || 0)) m = j; return m; }
function hasClip(i) { return !!(WK.title(i)); }
// the clip line says 'hearing' only while sound is on, so a muted visitor is never told they hear it
function heard(core) { S.np = core; showNow(); }
function showNow() { $('now').textContent = !WK.sound() ? 'sound is off. press the button at the top to turn it on.' : S.np ? 'hearing ' + S.np + '.' : S.nt; }
function nowText(t) { S.np = null; S.nt = t; showNow(); }
function playOne(i) {
  S.walk = null;
  WK.pv().then(function () {
    if (S.cur !== i) return;
    if (!hasClip(i)) { S.silent[i] = 1; WK.stop(); WK.still(); nowText('no clip for this one, so it lights silent.'); draw(); return; }
    S.last = i;
    WK.play([{ i: i, tag: 'a' }], function (k, info) {
      if (info && S.cur === i) { heard(info.title); WK.live(draw); }
      else if (!info) { WK.still(); if (S.cur === i && S.np) nowText('that clip is over. drag on to hear more.'); draw(); }
    });
  });
}
function hit(i, now) {
  if (i < 0 || i === S.cur) return;
  // a drag or hop mid-replay ends the replay, so its stop count goes too; so does the 'drag first' hint
  if (S.walk || S.trail.length < 2) $('rsay').textContent = '';
  clearTimeout(S.tm); S.walk = null; S.cur = i;
  if (!S.heard[i]) { S.heard[i] = 1; S.cnt++; S.fams[D.f[i]] = 1; }
  if (S.trail[S.trail.length - 1] !== i) { S.trail.push(i); if (S.trail.length > 300) S.trail.shift(); }
  if (now) playOne(i); else S.tm = setTimeout(function () { if (S.cur === i) playOne(i); }, 140);
  draw(); out(); btns();
}
function walkFrom(k0) {
  var list = S.trail.slice(-12);
  if (list.length < 2) { $('rsay').textContent = 'drag across a few artists first.'; return; }
  clearTimeout(S.tm);
  S.walk = { list: list, k0: k0, k: k0 - 1 };
  var seq = list.slice(k0).map(function (i) { return { i: i, tag: 'a' }; });
  WK.play(seq, function (k, info) {
    if (!S.walk) return;
    if (info) {
      var kk = S.walk.k0 + k, prev = kk > 0 ? fam(list[kk - 1]) : null;
      S.walk.k = kk; S.cur = info.i;
      // the top line names who is playing; the line under the replay button says where in the replay you are
      $('say').innerHTML = 'now at ' + who(info.i, prev);
      $('rsay').innerHTML = 'stop ' + (kk + 1) + ' of ' + list.length + ': ' + who(info.i, prev) + (kk + 1 < list.length ? '. next: ' + WK.esc(D.n[list[kk + 1]]) : '. the last one') + '.';
      heard(info.title + WK.again(info));
      WK.live(draw);
    } else {
      var played = S.walk.k >= 0;
      WK.still(); S.walk = null; draw(); out();
      $('rsay').innerHTML = played ? 'the replay is over. ' + sum(list) : 'none of these stops has a clip.';
      nowText(played ? 'the replay is over.' : '');
    }
    btns();
  }).then(btns);
}
// the replayed path in brief: its stops, and its families as dots in their own colors; it stays until the next replay or a clear
function sum(list) {
  var seen = {}, dots = '';
  list.forEach(function (i) { if (!seen[D.f[i]]) { seen[D.f[i]] = 1; dots += '<i class="fd" style="background:' + famc(i) + '" title="' + WK.esc(fam(i)) + '"></i>'; } });
  var nf = Object.keys(seen).length;
  return '<b>' + list.length + '</b> stops, <b>' + nf + '</b> genre ' + (nf === 1 ? 'family' : 'families') + ' ' + dots;
}
function hop() {
  var from = S.cur >= 0 ? S.cur : S.last, best = -1, bd = 1e18, k, j, dx, dy, d;
  if (from < 0) { if (D) { S.cur = -1; hit(topArtist(), true); } return; }
  for (k = 0; k < D.nn[from].length; k++) {
    j = D.nn[from][k]; if (j < 0 || S.heard[j]) continue;
    dx = D.xy[j][0] - D.xy[from][0]; dy = D.xy[j][1] - D.xy[from][1]; d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = j; }
  }
  if (best < 0) { for (j = 0; j < D.xy.length; j++) { if (S.heard[j]) continue; dx = D.xy[j][0] - D.xy[from][0]; dy = D.xy[j][1] - D.xy[from][1]; d = dx * dx + dy * dy; if (d < bd) { bd = d; best = j; } } }
  if (best >= 0) { S.cur = -1; hit(best, true); }
}
function skip() { var k = S.walk.k + 1; if (k >= S.walk.list.length) { WK.stop(); return; } walkFrom(k); }
// space and enter: the next stop while a replay plays, else a hop
function next() { if (S.walk && WK.playing()) skip(); else hop(); }
function btns() {
  var w = !!S.walk && WK.playing();
  $('hear').disabled = !w && S.trail.length < 2;
  $('hear').textContent = w ? 'stop the replay' : 'replay my path'; $('hear').setAttribute('aria-pressed', w ? 'true' : 'false');
  $('skip').hidden = !w;
  $('next').textContent = S.cur < 0 && S.last < 0 ? 'hear my most played artist' : 'nearest unheard artist';
  $('nextnote').textContent = S.cur < 0 && S.last < 0 ? 'then drag across the map. each artist you pass stays lit.' : 'the big button now hops to the nearest artist you have not heard.';
  $('all').setAttribute('aria-pressed', S.all ? 'true' : 'false');
  // the strip's play button: hop before there is a path to replay
  WK.primary(S.trail.length > 1 ? '#hear' : '#next');
}
function at(e) { var r = cv.getBoundingClientRect(); return nearest(e.clientX - r.left, e.clientY - r.top); }
// a press on empty space keeps the artist you are on; a press on the same artist plays it again
var STRIP = 30;
function inStrip(e) { return e.pointerType === 'touch' && e.clientX > cv.getBoundingClientRect().right - STRIP; }
cv.addEventListener('pointerdown', function (e) { if (inStrip(e)) { S.scr = true; S.sy = e.clientY; try { cv.setPointerCapture(e.pointerId); } catch (x) {} return; } S.down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} var i = at(e); if (i >= 0) { S.cur = -1; hit(i, true); } e.preventDefault(); });
cv.addEventListener('pointermove', function (e) { if (S.scr) { scrollBy(0, S.sy - e.clientY); S.sy = e.clientY; return; } if (S.down) hit(at(e), false); });
function up() { S.down = false; S.scr = false; }
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('keydown', function (e) {
  var v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], from, k, j, best = -1, bs = 0, dx, dy, c, d;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); next(); return; }
  if (!v) return; e.preventDefault();
  from = S.cur >= 0 ? S.cur : S.last;
  if (from < 0) { S.cur = -1; hit(topArtist(), true); return; }
  for (k = 0; k < D.nn[from].length; k++) {
    j = D.nn[from][k]; if (j < 0) continue;
    dx = D.xy[j][0] - D.xy[from][0]; dy = D.xy[j][1] - D.xy[from][1]; c = (dx * v[0] + dy * v[1]) / (Math.sqrt(dx * dx + dy * dy) || 1);
    if (c > bs) { bs = c; best = j; }
  }
  if (best < 0 || bs <= 0.3) {
    // no sound neighbor that way: the nearest artist on the map that way
    best = -1; bs = 1e18;
    for (j = 0; j < D.xy.length; j++) {
      dx = D.xy[j][0] - D.xy[from][0]; dy = D.xy[j][1] - D.xy[from][1]; d = Math.sqrt(dx * dx + dy * dy);
      if (!d || (dx * v[0] + dy * v[1]) / d < 0.64) continue;
      if (d < bs) { bs = d; best = j; }
    }
  }
  if (best >= 0) hit(best, true); else $('say').textContent = 'no artist further that way.';
});

$('clear').addEventListener('click', function () { clearTimeout(S.tm); WK.stop(); WK.still(); S.heard = {}; S.fams = {}; S.cnt = 0; S.cur = -1; S.last = -1; S.all = false; S.silent = {}; S.trail = []; S.walk = null; nowText(''); $('rsay').textContent = ''; draw(); out(); btns(); });
$('all').addEventListener('click', function () { S.all = !S.all; draw(); out(); btns(); });
$('hear').addEventListener('click', function () { if (S.walk && WK.playing()) { WK.stop(); return; } walkFrom(0); });
$('skip').addEventListener('click', function () { if (S.walk && WK.playing()) skip(); });
$('next').addEventListener('click', hop);
// the play button at the top can flip sound mid-clip: reword the clip line once the press lands
document.addEventListener('click', function () { setTimeout(showNow, 0); }, true);
addEventListener('message', function (e) { if (e.data && e.data.sm === 'front') setTimeout(showNow, 0); });

var rt;
addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { MAP.resize(); draw(); }, 80); });

WK.boot().then(function (b) {
  D = b.D; MAP = new WK.Map($('map'), cv, D, b.M, { dim: 0.18, lattice: false, hover: false }); MAP.resize();
  WK.famKey($('fams'), D, D.fam.map(function (_, f) { return D.f.indexOf(f); }));
  // the family colors belong in the key on the picture
  var lb = $('map').__wkleg; if (lb) lb.appendChild($('fams'));
  Array.prototype.forEach.call($('fams').children, function (s) { s.setAttribute('data-f', D.fam.indexOf(s.textContent)); });
  WK.pv(); draw(); out(); btns(); showNow();
  $('meta').textContent = 'data: ' + D.n.length.toLocaleString('en-US') + ' artists on my sound map.';
}).catch(function () { $('say').textContent = 'the data did not load. reload the page.'; });
})();
