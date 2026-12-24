(function () {
'use strict';
var $ = WK.$, C = WK.C, D, M, MAP, PAIRS = [], order = [], oi = 0, TW = null;
var S = { phase: 'dark', pair: null, flip: false, named: false, p1: -1, p2: -1, ns: 0, nc: 0, hs: 0, hc: 0, playing: -1, heard: [false, false], seq: false };
var RES = [];
var AU = new Audio(); AU.volume = 0.3; AU.preload = 'none';
if (WK.audio) WK.audio(AU);
var HINT = '8 seconds of A, then 8 of B. pick unlocks after 5 seconds of each.';
var PT = 0;
var SEQ = 8; // play both gives each clip this many seconds; a card plays its whole clip

function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function opt(k, first) { return (S.phase === 'dark' || first ? S.pair.o : S.pair.pr)[S.flip ? 1 - k : k]; }
function reveal() { return S.phase === 'result' || (S.named && S.phase === 'near'); }
function say(t) { $('now').textContent = t; }
function tagged(o) { return o.f && o.f !== 'untagged'; }
// named cards stay dark: the name, plus a family dot keyed under the map, so rose on this wall only ever means hip-hop · r&b
function named(k) {
  var id = k ? 'b' : 'a', o = opt(k);
  $('nm' + id).textContent = o.n; $('nm' + id).classList.remove('hide');
  $('sq' + id).setAttribute('aria-label', 'clip ' + (k ? 'B' : 'A') + ', ' + o.n + (tagged(o) ? ', ' + o.f : '') + ', tap to hear');
  stLine(k, S.playing === k);
}
function stLine(k, on) {
  var o = opt(k), id = k ? 'b' : 'a', w = on ? 'playing. tap to stop' : S.heard[k] ? 'heard. tap to hear again' : 'tap to hear';
  $('st' + id).innerHTML = (reveal() && tagged(o) ? '<span class="gf"><i style="background:' + (WK.FAMC[o.f] || C.mute) + '"></i>' + WK.esc(o.f) + '</span>' : '') + w;
}
function keys() { $('mread').classList.toggle('lit', S.phase !== 'dark'); }
function bodyMode(seen) { document.body.classList.toggle('seen', seen); document.body.classList.toggle('dark', !seen); }

function nowLine(k) {
  var o = opt(k), L = k ? 'B' : 'A';
  if (!reveal()) return 'playing ' + L + ' (names hidden). ' + (S.heard[0] && S.heard[1] ? 'you have heard both: pick one.' : S.heard[1 - k] ? 'pick after five seconds.' : 'then hear ' + (k ? 'A' : 'B') + '.');
  var t = WK.title(o.i);
  return 'playing ' + L + ': ' + (t ? '“' + t + '” by ' : '') + o.n + (tagged(o) ? ', ' + o.f : '') + '.';
}
function gate() {
  var ok = S.heard[0] && S.heard[1] && S.phase !== 'result';
  $('pka').disabled = $('pkb').disabled = !ok;
  var n = S.phase === 'result' ? 2 : S.phase === 'near' ? 1 : 0;
  ['a', 'b'].forEach(function (id) {
    var b = $('pk' + id), L = id.toUpperCase();
    b.textContent = !ok && S.phase !== 'result' ? 'pick ' + L + ' (hear both first)' : 'pick ' + L;
    if (b.disabled && S.phase !== 'result') b.title = 'hear five seconds of each clip first'; else b.removeAttribute('title');
  });
  Array.prototype.forEach.call($('steps').children, function (li, i) { li.classList.toggle('now', i === n); if (i === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
}
function was() { ['a', 'b'].forEach(function (id, k) { $('was' + id).classList.toggle('hide', S.phase === 'dark' || S.p1 !== k); }); }
function stop() {
  try { AU.pause(); } catch (e) {}
  if (S.playing >= 0) setPlay(S.playing, false);
  S.playing = -1; $('bara').style.width = '0'; $('barb').style.width = '0'; WK.still(); if (MAP && S.phase !== 'dark') redraw();
  playLabel(); if (WK.refresh) WK.refresh();
}
function playLabel() { $('play').textContent = S.playing >= 0 && S.seq ? '\u25a0 stop the sound' : S.phase === 'near' ? 'play both new clips' : S.heard[0] && S.heard[1] ? 'play both again' : 'play both, A then B'; }
function setPlay(k, on) {
  var id = k ? 'b' : 'a', L = k ? 'B' : 'A';
  $('sq' + id).setAttribute('aria-pressed', on ? 'true' : 'false');
  $('sq' + id).setAttribute('aria-label', 'clip ' + L + (on ? ', playing, tap to stop' : ', tap to hear'));
  if (S.pair) stLine(k, on); else $('st' + id).textContent = on ? 'playing. tap to stop' : 'tap to hear';
}
function toggle(k, seq) {
  var was = S.playing; S.seq = !!seq; stop();
  if (was === k && !seq) { say(idle()); return; }
  // a quick second press aborts the first play(): only the latest attempt may stop the card
  AU.src = opt(k).u; var pr = AU.play(), t = ++PT; if (pr && pr.catch) pr.catch(function () { if (t === PT) { S.seq = false; stop(); } });
  S.playing = k; setPlay(k, true); say(nowLine(k)); playLabel();
  if (S.phase !== 'dark') WK.live(redraw);
}
function idle() { return S.phase === 'result' ? 'tap a card to hear it again, with its name.' : S.heard[0] && S.heard[1] ? 'you have heard both. pick the one you like more.' : S.heard[0] || S.heard[1] ? (S.heard[0] ? 'A' : 'B') + ' heard, ' + (S.heard[0] ? 'B' : 'A') + ' not yet. hear ' + (S.heard[0] ? 'B' : 'A') + ', then pick.' : HINT; }
function done() {
  var k = S.playing; if (WK.sound()) S.heard[k] = true;
  if (S.seq && k === 0) { toggle(1, true); } else { S.seq = false; stop(); say(!WK.sound() ? 'sound was off, so that did not count. play it again.' : idle()); }
  gate();
}
AU.addEventListener('ended', function () { if (S.playing >= 0) done(); });
// the stop pill at the top pauses every clip: the card and the play button follow it
AU.addEventListener('pause', function () { if (S.playing >= 0 && AU.paused && !AU.ended) { S.seq = false; stop(); say(idle()); gate(); } });
AU.addEventListener('timeupdate', function () {
  if (S.playing < 0 || !AU.duration) return;
  $(S.playing ? 'barb' : 'bara').style.width = Math.min(100, AU.currentTime / AU.duration * 100) + '%';
  if (AU.currentTime >= 5 && !S.heard[S.playing] && WK.sound()) { S.heard[S.playing] = true; gate(); if (S.heard[0] && S.heard[1]) say('you have heard both. pick the one you like more.'); }
  if (S.seq && AU.currentTime >= SEQ) done();
});

function capLines(g, text, maxW) {
  var out = [], cur = '';
  text.split(' ').forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (cur && g.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t; });
  if (cur) out.push(cur); return out;
}
function caption(g) {
  var x = 24, y = 36, maxW = Math.min(MAP.W - 48, 520);
  g.save(); g.textBaseline = 'alphabetic'; g.fillStyle = C.ink; g.font = '600 ' + (MAP.W < 500 ? 18 : 22) + 'px "Instrument Sans", sans-serif';
  var h = [], lh = MAP.W < 500 ? 22 : 27;
  var sub = (g.font = '500 14px "IBM Plex Mono", monospace', capLines(g, 'a shape is an artist. it lights up after your first pick.', maxW));
  g.font = '600 ' + (MAP.W < 500 ? 18 : 22) + 'px "Instrument Sans", sans-serif';
  g.fillStyle = 'rgba(8,4,18,.97)'; g.fillRect(x - 12, y - lh + 2, maxW + 24, h.length * lh + sub.length * 20 + 14); g.fillStyle = C.ink;
  h.forEach(function (l, i) { g.fillText(l, x, y + i * lh); });
  g.fillStyle = C.mute; g.font = '500 14px "IBM Plex Mono", monospace';
  sub.forEach(function (l, i) { g.fillText(l, x, y + h.length * lh + i * 20); });
  g.restore();
}
function drawMap(lit) {
  MAP.begin();
  var g = MAP.g, P = WK.P;
  if (!lit) {
    caption(g);
    return;
  }
  var i0 = S.phase === 'dark' ? null : opt(S.p1, true);
  [0, 1].forEach(function (k) {
    var a = opt(k, true), b = opt(k);
    P.ribbon(g, [[MAP.X(a.i), MAP.Y(a.i)], [MAP.X(b.i), MAP.Y(b.i)]], P.PAL.ice, P.PAL.ice, 1.5, 0.8, [4, 4]);
    P.peb(g, a.i, MAP.X(a.i), MAP.Y(a.i), 5 + 5 * TW[a.i], WK.FAMC[a.f] || C.mute);
  });
  if (i0) P.glyph(g, 'star', MAP.X(i0.i), MAP.Y(i0.i), 7, P.PAL.mint);
  var boxes = [];
  lit.forEach(function (x, k) {
    var i = x.i, col = WK.FAMC[D.fam[D.f[i]]] || C.mute, on = S.playing === k;
    P.peb(g, i, MAP.X(i), MAP.Y(i), 6 + 6 * TW[i], col);
    P.rings(g, MAP.X(i), MAP.Y(i), C.ink, x.rs || 18);
    if (on) WK.pulse(g, MAP.X(i), MAP.Y(i), C.ink, 20);
  });
  lit.forEach(function (x) { tag(g, x.i, x.tag, boxes); });
  if (S.phase === 'result') { var pk = opt(S.p2); P.glyph(g, 'star', MAP.X(pk.i), MAP.Y(pk.i), 9, P.PAL.mint); }
}
// MAP.tag's placement, plus a nudge so two tags never sit on each other
function tag(g, i, text, boxes) {
  g.save(); g.font = '600 13px "IBM Plex Mono", monospace'; g.textBaseline = 'middle';
  var lr = WK.legendRect ? WK.legendRect() : null;
  var w = g.measureText(text).width + 12, x = MAP.X(i) + 12, y = MAP.Y(i) - 14, n = 0;
  if (x + w > MAP.W - 2) x = MAP.X(i) - 12 - w; if (y < 11) y = MAP.Y(i) + 16; if (x < 2) x = 2;
  var hit = function () { return (lr && x < lr.right + 4 && lr.left < x + w + 4 && y + 11 > lr.top - 4 && y - 11 < lr.bottom + 4) || boxes.some(function (b) { return x < b[0] + b[2] + 4 && b[0] < x + w + 4 && Math.abs(y - b[1]) < 26; }); };
  var x0 = x, y0 = y, ok = !hit();
  for (var d = 1; !ok && d <= 10; d++) {
    [26 * d, -26 * d].forEach(function (dy) { if (ok) return; var yy = y0 + dy; if (yy < 11 || yy > MAP.H - 11) return; y = yy; x = x0; if (!hit()) ok = true; });
  }
  if (!ok && lr) { x = Math.round(lr.right + 8); y = y0; if (x + w > MAP.W - 2) x = Math.max(2, MAP.W - 2 - w); for (d = 0; d <= 10 && hit(); d++) y = Math.max(11, Math.min(MAP.H - 11, y0 + 26 * (d % 2 ? -(d + 1) >> 1 : d >> 1))); }
  x = Math.round(x); y = Math.round(y); boxes.push([x, y, w]);
  g.fillStyle = C.night; g.fillRect(x, y - 11, w, 22); g.strokeStyle = C.ink; g.lineWidth = 1; g.strokeRect(x + 0.5, y - 10.5, w - 1, 21);
  g.fillStyle = C.ink; g.fillText(text, x + 6, y + 0.5); g.restore();
}
function litNow() {
  var wide = MAP.W >= 560;
  return [0, 1].map(function (k) { var o = opt(k), L = k ? 'B' : 'A'; return { i: o.i, tag: L + (reveal() ? ': ' + o.n : '') + (wide ? ' (near the first ' + L + ')' : '') }; });
}
function resLit() {
  var l = litNow();
  l[S.p2].rs = 24; l[S.p2].tag = 'your pick: ' + opt(S.p2).n;
  return l;
}

function num(id, a, b) { $(id).innerHTML = b ? a + ' of ' + b : '<span class="c">no rounds yet</span>'; }
function cnt(a, b) { return a + (a === 1 ? ' switch' : ' switches') + ' in ' + b + (b === 1 ? ' round' : ' rounds'); }
function tally() {
  var n = S.ns + S.nc, h = S.hs + S.hc;
  num('big', S.nc, n); num('big2', S.hc, h);
  $('cmp').textContent = n >= 5 && h >= 5 ? 'tonight: with names ' + Math.round(100 * S.nc / n) + ' of 100 switched, without names ' + Math.round(100 * S.hc / h) + ' of 100. if names matter, the two differ.' : n || h ? 'after 5 rounds of each, this line compares the two per 100.' : 'if names move your pick, the two counts pull apart over many rounds.';
}

function showPair() {
  stop();
  S.pair = PAIRS[order[oi % order.length]]; S.flip = Math.random() < 0.5; S.named = oi % 2 === 0; S.phase = 'dark'; S.p1 = S.p2 = -1; S.heard = [false, false];
  bodyMode(false);
  ['a', 'b'].forEach(function (id, k) { $('nm' + id).classList.add('hide'); $('nm' + id).textContent = ''; setPlay(k, false); });
  $('ph').textContent = 'pair ' + (oi + 1) + ', round 1 of 2: no names.';
  say(HINT);
  $('resbox').classList.add('hide');
  $('pka').classList.remove('on'); $('pkb').classList.remove('on');
  $('play').textContent = 'play both, A then B';
  gate(); keys(); was();
  drawMap(null);
}

function showNear() {
  stop();
  S.phase = 'near'; S.heard = [false, false]; bodyMode(S.named); if (MAP) MAP.resize();
  [0, 1].forEach(function (k) { if (S.named) named(k); else { $('sq' + (k ? 'b' : 'a')).setAttribute('aria-label', 'clip ' + (k ? 'B' : 'A') + ', tap to hear'); stLine(k, false); } });
  $('ph').textContent = 'pair ' + (oi + 1) + ', round 2 of 2: ' + (S.named ? 'names shown.' : 'no names.');
  say('you picked ' + (S.p1 ? 'B' : 'A') + '. hear both, then pick again; switching is fine.');
  $('play').textContent = 'play both new clips';
  $('pka').classList.remove('on'); $('pkb').classList.remove('on');
  gate(); keys(); was();
  drawMap(litNow());
}

function pick(k) {
  if (S.phase === 'dark') { if (!(S.heard[0] && S.heard[1])) return; S.p1 = k; showNear(); return; }
  if (S.phase !== 'near' || !(S.heard[0] && S.heard[1])) return;
  S.p2 = k; S.phase = 'result'; stop();
  var same = S.p1 === S.p2;
  if (S.named) { RES.push(S.pair.o[0].i + '.' + S.pair.o[1].i + '.' + (S.flip ? 1 - k : k) + '.' + (same ? 0 : 1)); if (RES.length > 6) RES.shift(); $('home').setAttribute('href', '../print/taste.html#r=' + RES.join(',')); }
  if (S.named) { if (same) S.ns++; else S.nc++; } else { if (same) S.hs++; else S.hc++; }
  $('pka').classList.toggle('on', k === 0); $('pkb').classList.toggle('on', k === 1);
  var r = $('res'); r.className = 'res ' + (same ? 'same' : 'chg');
  r.textContent = (same ? 'you stayed: ' : 'you switched: ') + (S.p1 ? 'B' : 'A') + ', then ' + (k ? 'B' : 'A') + '.';
  $('com').textContent = S.named ? (same ? 'names shown, and you stayed: the sound held.' : 'names shown, and you switched: a name, or the new clip, pulled you.') : (same ? 'no names, and you stayed.' : 'no names, and you switched: the sound alone moved you.');
  $('ph').textContent = 'pair ' + (oi + 1) + ': result';
  say('tap a card to hear it again, with its name.');
  $('resbox').classList.remove('hide');
  if (!S.named) { bodyMode(true); if (MAP) MAP.resize(); named(0); named(1); }
  gate(); keys();
  drawMap(resLit());
  tally();
  var rb = $('resbox'); if (rb.scrollIntoView) rb.scrollIntoView({ block: 'start' });
}

function tapAt(i) {
  if (S.phase === 'dark' || !S.pair) return;
  [0, 1].forEach(function (k) { if (opt(k).i === i) { WK.setSound(true); toggle(k); } });
}

function reset() { S.ns = S.nc = S.hs = S.hc = 0; tally(); oi = 0; shuffle(order); showPair(); }

$('sqa').addEventListener('click', function () { WK.setSound(true); toggle(0); });
$('sqb').addEventListener('click', function () { WK.setSound(true); toggle(1); });
// play both is a toggle: pressed again while it plays, it stops
$('play').addEventListener('click', function () { if (S.playing >= 0 && S.seq) { S.seq = false; stop(); say(idle()); gate(); return; } WK.setSound(true); toggle(0, true); });
$('pka').addEventListener('click', function () { pick(0); });
$('pkb').addEventListener('click', function () { pick(1); });
// a new pair starts back at the steps and the cards, wherever the result left the scroll
function toSteps() { var s = $('steps'); if (s.scrollIntoView) s.scrollIntoView({ block: 'nearest' }); }
$('next').addEventListener('click', function () { oi++; showPair(); toSteps(); });
$('reset').addEventListener('click', function () { reset(); toSteps(); });
document.addEventListener('keydown', function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test((e.target.tagName || ''))) return;
  if (e.key === 'a' || e.key === 'A') { WK.setSound(true); toggle(0); } else if (e.key === 'b' || e.key === 'B') { WK.setSound(true); toggle(1); }
});

// on a phone the map sits below the cards and the result, never sticky over them
var WRAP = document.querySelector('.wrap'), MQ = matchMedia('(max-width: 900px)');
function place() { var m = $('map'), mk = $('counts'); if (MQ.matches) { if (m.nextElementSibling !== mk) mk.parentNode.insertBefore(m, mk); } else if (m.parentNode !== WRAP) WRAP.insertBefore(m, $('side')); }
place();
var rt;
addEventListener('resize', function () { place(); clearTimeout(rt); rt = setTimeout(function () { MAP.resize(); redraw(); }, 80); });
function redraw() {
  if (S.phase === 'dark') return drawMap(null);
  if (MAP && $('map').clientWidth && $('map').clientWidth !== MAP.W) MAP.resize();
  drawMap(S.phase === 'result' ? resLit() : litNow());
}

Promise.all([WK.boot([WK.j('../taste/pairs.json')]), WK.pv()]).then(function (a) {
  D = a[0].D; M = a[0].M; PAIRS = a[0].extra[0].pairs.filter(function (p) { return p.pr && p.pr.length === 2; });
  TW = WK.P.weights(D.xy.length, D.pl);
  MAP = new WK.Map($('map'), $('cv'), D, M, { tap: tapAt }); MAP.resize();
  order = shuffle(PAIRS.map(function (_, i) { return i; }));
  var lg = WK.legend({ fams: true });
  if (lg) Array.prototype.forEach.call(lg.querySelectorAll('.wk-fams span'), function (s) { if (s.lastChild && s.lastChild.nodeValue === 'untagged') s.lastChild.nodeValue = 'no genre tag'; });
  if (WK.primary) WK.primary('#play');
  tally(); showPair();
  // the map's labels are canvas text: draw them again once the web font is in
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);
}).catch(function () { say('the pairs did not load. reload the page.'); });
})();
