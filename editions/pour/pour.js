(function () {
'use strict';
var $ = WK.$, P = WK.P, PAL = P.PAL, D, M, LOOP, MAP, cv = $('cv');
var STEPS = 100, HELD = 64, TOP = 60, TABOO = 12, COLW = 48, PR = 19, SH = 17;
// who: 0 my press, 1 auto-play, 2 shuffle
// tx: the same key color, lifted for text on the dark panel
var HAND = [{ col: PAL.mint, tx: PAL.mint, gly: 'star', lab: 'my press' }, { col: PAL.violet, tx: '#a48cf0', gly: 'ring', lab: 'auto-play' }, { col: PAL.amber, tx: PAL.amber, gly: 'diamond', lab: 'shuffle' }];
var S = { p: HELD, seed: 20261106, path: [], who: [], rank: [], hear: null, dirty: true, tilt: false, sm: HELD, cur: 1, walked: false, list: null, c0: 1, info: null };

function shuffled(seed) {
  var r = LOOP.rng(seed), a = [], i, j, t;
  for (i = 0; i < STEPS; i++) a.push(i);
  for (i = STEPS - 1; i > 0; i--) { j = (r() * (i + 1)) | 0; t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
// step k is auto-play's when its rank is under p, so raising p only ever turns more steps over; the rest split 19:17 press:shuffle, as in my log
function build() {
  var path = [M.order[3]], who = [], seen = [path[0]], k, c, nn, pick, r, u, i, tot, acc, sh, np = Math.round((STEPS - S.p) * PR / (PR + SH));
  function taboo(i) { return seen.indexOf(i) >= 0; }
  for (k = 0; k < STEPS; k++) {
    c = path[path.length - 1]; pick = -1;
    if (S.rank[k] < S.p) {
      nn = D.nn[c].filter(function (j) { return j >= 0; }).sort(function (a, b) { return LOOP.dist(M, c, a) - LOOP.dist(M, c, b); });
      for (i = 0; i < nn.length; i++) if (!taboo(nn[i])) { pick = nn[i]; break; }
      if (pick < 0) pick = nn[0];
      who.push(1);
    } else {
      // my press: weighted by plays; shuffle: any of the same 60, evenly
      sh = S.rank[k] >= S.p + np;
      r = LOOP.rng(S.seed + k * 7919)(); tot = 0;
      for (i = 0; i < TOP; i++) if (!taboo(M.order[i])) tot += sh ? 1 : D.pl[M.order[i]];
      u = r * tot; acc = 0;
      for (i = 0; i < TOP; i++) { var a = M.order[i]; if (taboo(a)) continue; acc += sh ? 1 : D.pl[a]; if (acc >= u) { pick = a; break; } }
      if (pick < 0) pick = M.order[0];
      who.push(sh ? 2 : 0);
    }
    path.push(pick); seen.push(pick); if (seen.length > TABOO) seen.shift();
  }
  S.path = path; S.who = who;
}

function fit() {
  var W = MAP.W, H = MAP.H, pad = W < 500 ? 14 : 28, avail = W - COLW - pad;
  MAP.scl = Math.min(avail - pad, H - 2 * pad) / 1000;
  MAP.ox = COLW + pad + (avail - pad - 1000 * MAP.scl) / 2; MAP.oy = (H - 1000 * MAP.scl) / 2;
  // an open key sits bottom-left: slide the picture right of it when the map is wide enough
  var lr = W >= 700 && WK.legendRect && WK.legendRect();
  if (lr && lr.height > 60 && lr.right + 12 > MAP.ox && lr.right + 12 + 1000 * MAP.scl <= W - pad) MAP.ox = lr.right + 12;
}
function pt(i) { return [MAP.X(i), MAP.Y(i)]; }

function famCol(i) { return WK.FAMC[D.fam[D.f[i]]] || PAL.ice; }
function rad(i, small) { return Math.max(3, Math.min(small ? 8 : 10, 2 + Math.log(1 + D.pl[i]) * 0.85)); }
function draw() {
  MAP.begin();
  var g = MAP.g, W = MAP.W, H = MAP.H, small = W < 500, n = S.path.length, k, a, b, cell, y0 = 34, y1 = H - 22, fade, auto, h;
  for (k = 1; k < n; k++) {
    a = pt(S.path[k - 1]); b = pt(S.path[k]); h = HAND[S.who[k - 1]]; auto = S.who[k - 1] === 1; fade = S.walked && k > S.cur ? 0.35 : 1;
    P.ribbon(g, [a, b], h.col, h.col, small ? 1.6 : 2.2, (auto ? 0.9 : 0.55) * fade, auto ? null : [3, 5]);
  }
  for (k = 1; k < n; k++) {
    b = pt(S.path[k]); h = HAND[S.who[k - 1]]; fade = S.walked && k > S.cur ? 0.3 : 1;
    g.save(); g.globalAlpha = 0.7 * fade; P.peb(g, S.path[k], b[0], b[1], rad(S.path[k], small), famCol(S.path[k])); g.restore();
    g.save(); g.globalAlpha = fade; P.glyph(g, h.gly, b[0], b[1], small ? 4.5 : 6, h.col); g.restore();
  }
  // one more tag beside start: a dot off the line that plays, else the step that plays or stopped, else the night's end
  var off = S.hear && S.hear.off, ti = off ? S.hear.i : S.path[S.walked ? S.cur : n - 1];
  a = pt(S.path[0]); b = pt(ti); P.rings(g, a[0], a[1], PAL.ink, 14);
  // the start tag gives way when the other tag would sit on it
  if (Math.abs(b[1] - a[1]) > 26 || Math.abs(b[0] - a[0]) > 220) MAP.tag(S.path[0], 'start', PAL.ink, PAL.night);
  if (off) MAP.tag(ti, D.n[ti], PAL.ink, PAL.night);
  else if (S.walked) { P.rings(g, b[0], b[1], HAND[S.who[S.cur - 1]].col, 12); MAP.tag(ti, 'step ' + S.cur + ': ' + D.n[ti], PAL.ink, PAL.night); }
  else MAP.tag(ti, 'end: ' + D.n[ti], PAL.ink, PAL.night);
  if (S.hear) { b = pt(S.hear.i); WK.pulse(g, b[0], b[1], S.hear.col, rad(S.hear.i, small) + 6); }
  cell = (y1 - y0) / STEPS;
  g.save(); g.lineCap = 'round';
  for (k = 0; k < STEPS; k++) {
    // every bar the same width: the hand shows by color only, so the ink matches the count
    var y = y0 + (k + 0.5) * cell, hw = 10, ff = S.walked && k + 1 > S.cur ? 0.35 : 1;
    g.globalAlpha = ff;
    g.strokeStyle = HAND[S.who[k]].col; g.lineWidth = Math.max(1.5, cell * 0.62);
    g.beginPath(); g.moveTo(COLW / 2 - 2 - hw, y); g.lineTo(COLW / 2 - 2 + hw, y); g.stroke();
    g.fillStyle = famCol(S.path[k + 1]); g.beginPath(); g.arc(COLW - 6, y, D.f[S.path[k + 1]] !== D.f[S.path[k]] ? Math.max(2, cell * 0.5) : Math.max(1.1, cell * 0.28), 0, 6.2832); g.fill();
  }
  if (S.walked) { var yc = y0 + (S.cur - 0.5) * cell; g.globalAlpha = 1; g.strokeStyle = PAL.ink; g.lineWidth = 1.5; g.strokeRect(1.5, yc - cell * 0.8, COLW - 3, cell * 1.6); }
  g.globalAlpha = 0.7; g.font = '500 12px "IBM Plex Mono", monospace'; g.fillStyle = PAL.ink; g.textAlign = 'left';
  g.fillText('step 1', 2, 22); g.fillText('100', 8, H - 6);
  g.restore();
}

function stats() {
  var fam = {}, k, n = [0, 0, 0];
  for (k = 0; k < S.path.length; k++) fam[D.f[S.path[k]]] = 1;
  for (k = 0; k < S.who.length; k++) n[S.who[k]]++;
  return { fams: Object.keys(fam).length, press: n[0], auto: n[1], shuf: n[2] };
}
// the slider's readout in steps, never a bare number
function amt(p) { return (p === 0 ? 'none' : p === 100 ? 'all 100' : p + ' of 100') + (p === HELD ? ', my log' : ''); }
function out() {
  var s = stats(), pl = $('pl');
  WK.famKey($('fams'), D, S.path); WK.legend({ fams: { fam: D.fam, f: D.f, ids: S.path } });
  $('num').innerHTML = '<span class="a">' + S.p + '</span> <span class="c">of 100</span>';
  $('kl').innerHTML = '<span class="a">' + s.auto + ' auto-play</span> &middot; <span class="m">' + s.press + ' my press</span> &middot; <span class="s">' + s.shuf + ' shuffle</span>';
  $('say').innerHTML = 'this night touches <b>' + s.fams + ' of ' + D.fam.length + '</b> sound families.';
  $('plo').textContent = amt(S.p); pl.setAttribute('aria-valuetext', amt(S.p)); pl.style.setProperty('--p', S.p + '%');
}
var E = WK.esc, NOW0 = 'tap a bar, or a dot on the line, to hear that step.', OFF = ' sound is off: press hear the night.';
// the line that names a step: large, in the color of whoever picked it
function stepTag(st) { var h = HAND[S.who[st - 1]]; return '<b style="color:' + h.tx + '">step ' + st + ' of ' + STEPS + ' &middot; ' + h.lab + '</b>'; }
// the now-line for whatever plays, as html; said again after any click, since a click can turn the sound on
function say(f) { S.say = f; $('now').innerHTML = f ? f() : NOW0; }
// keep: a share change while the night plays rebuilds the path and keeps playing from the current step
var rs = null;
function update(keep) {
  clearTimeout(rs);
  if (keep && WK.playing()) { build(); draw(); out(); rs = setTimeout(resync, 250); return; }
  WK.stop(); WK.still(); S.hear = null; S.walked = false; build(); draw(); out(); say(null); hearLabel();
}
// once the share settles: the same artist still on this step keeps its clip and only the steps after it change; a new artist plays from this step
function resync() {
  if (!WK.playing() || !S.hear || !S.list) return;
  if (S.path[S.cur] !== S.hear.i) { playFrom(S.cur, false); return; }
  for (var k = S.cur + 1; k <= STEPS; k++) S.list[k - S.c0] = item(k);
  S.hear.col = HAND[S.who[S.cur - 1]].col; var st = S.cur, info = S.info; say(function () { return nowMsg(st, info); }); draw();
}
function setP(p) { S.p = Math.max(0, Math.min(100, Math.round(p))); $('pl').value = S.p; update(true); }

$('pl').addEventListener('input', function () { setP(+this.value); });
$('mylog').addEventListener('click', function () { setP(HELD); });
$('again').addEventListener('click', function () { S.seed = (S.seed * 1103515245 + 12345) >>> 0; S.rank = shuffled(S.seed); S.cur = 1; update(); });

function hearLabel() {
  var on = WK.playing();
  $('hear').setAttribute('aria-pressed', on ? 'true' : 'false');
  $('hear').textContent = on ? 'stop the sound' : (S.walked && S.cur > 1 ? 'hear from step ' + S.cur : 'hear the night');
}
function item(k) { return { i: S.path[k], tag: S.who[k - 1] === 1 ? 'a' : 'b' }; }
function nowMsg(st, info) {
  var prev = st > 1 ? S.path[st - 1] : S.path[0], msg = stepTag(st) + E(D.n[info.i]) + ', ' + E(D.fam[D.f[info.i]]);
  if (D.f[info.i] !== D.f[prev]) msg += ', a change from ' + E(D.fam[D.f[prev]]);
  if (st < STEPS) msg += '. next: ' + E(D.n[S.path[st + 1]]);
  if (!WK.sound()) msg += '.' + OFF;
  else if (WK.title(info.i)) msg += '. hearing ' + E(info.title) + E(WK.again(info)) + '.';
  else msg += '.';
  return msg;
}
// a stop keeps the step on screen until the next press
function stopMsg(st) { return stepTag(st) + E(D.n[S.path[st]]) + (st >= STEPS ? '. the night is over: pour again for a new one.' : '. stopped here: press ' + (st > 1 ? 'hear from step ' + st : 'hear the night') + ' to go on.'); }
function playFrom(c, single) {
  var list = [], k, last = Math.min(STEPS, c + 99);
  c = Math.max(1, Math.min(STEPS, c)); S.cur = c; S.walked = true;
  for (k = c; k <= (single ? c : last); k++) list.push(item(k));
  // wallkit reads the list as it goes, so resync() can swap the steps after the one that plays
  S.list = list; S.c0 = c;
  WK.play(list, function (k, info) {
    if (info) {
      var st = c + k;
      S.cur = st; S.info = info; S.hear = { i: info.i, col: HAND[S.who[st - 1]].col };
      say(function () { return nowMsg(st, info); });
      // WK.live is shadowed in wallkit (a second live() at line 371), so draw this step now
      WK.live(draw); draw();
    } else { S.hear = null; WK.still(); draw(); var at = S.cur; say(function () { return stopMsg(at); }); }
    hearLabel();
  });
  hearLabel(); draw();
}
$('hear').addEventListener('click', function () {
  if (WK.playing()) { WK.stop(); if (WK.refresh) WK.refresh(); hearLabel(); return; }
  WK.setSound(true); playFrom(S.walked ? S.cur : 1, false);
});
// a press that says play turns sound on, as the play-named buttons do on every wall
function nextStep() { WK.setSound(true); playFrom(S.walked ? Math.min(STEPS, S.cur + 1) : 1, false); }
$('next').addEventListener('click', nextStep);
document.addEventListener('click', function () { setTimeout(function () { if (WK.playing() && S.say) say(S.say); }, 0); });
document.addEventListener('keydown', function (e) {
  var t = e.target && e.target.tagName;
  if (e.metaKey || e.ctrlKey || e.altKey || t === 'INPUT') return;
  if (e.key === 'n') nextStep();
});
// the dot under a tap: a dot on the line within 14 px wins, else the nearest dot within 14 px
function dotAt(x, y) {
  var best = -1, bd = 196, k, i, dx, dy, d;
  for (k = 0; k < S.path.length; k++) { i = S.path[k]; dx = MAP.X(i) - x; dy = MAP.Y(i) - y; d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
  if (best >= 0) return best;
  for (i = 0; i < D.xy.length; i++) { dx = MAP.X(i) - x; dy = MAP.Y(i) - y; d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
  return best;
}
function tapDot(i) {
  var st = S.path.indexOf(i, 1);
  if (st > 0) { playFrom(st, false); return; }
  S.list = null;
  var tapMsg = function (info) { return (info && WK.sound() ? 'hearing ' + E(info.title) + ' by ' : '') + E(D.n[i]) + ', ' + E(D.fam[D.f[i]]) + (i === S.path[0] ? '. the night starts here.' : '. not on this night: tap a dot on the line to walk from there.') + (info && !WK.sound() ? OFF : ''); };
  WK.play([{ i: i, tag: 'tap' }], function (k, info) {
    if (info) { S.hear = { i: i, col: famCol(i), off: true }; say(function () { return tapMsg(info); }); WK.live(draw); draw(); }
    else { S.hear = null; WK.still(); draw(); say(function () { return tapMsg(null); }); }
    hearLabel();
  });
}
// click, not pointerdown (the map's own tap): a phone scroll that starts on the picture never plays anything
cv.addEventListener('click', function (e) {
  if (!MAP) return;
  var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, y0 = 34, y1 = MAP.H - 22, i;
  if (x <= COLW) { if (y >= y0 && y <= y1) playFrom(Math.floor((y - y0) / ((y1 - y0) / STEPS)) + 1, false); return; }
  i = dotAt(x, y); if (i >= 0) tapDot(i);
});

// tilt: right = more auto-play. iOS only grants the sensor inside a tap.
var tiltBtn = $('tilt'), gotEvent = false, TON = 'tilt on: right = more auto-play', TOFF = tiltBtn.textContent;
function onori(e) {
  var a = (screen.orientation && screen.orientation.angle) || window.orientation || 0, g = e.gamma, b = e.beta, v;
  if (g == null || b == null) return;
  if (!gotEvent && S.tilt) tiltBtn.textContent = TON;
  gotEvent = true;
  v = a === 90 ? -b : (a === 270 || a === -90) ? b : a === 180 ? -g : g;
  var target = Math.max(0, Math.min(100, (v + 30) / 60 * 100));
  S.sm += (target - S.sm) * 0.25;
  // dead-band: a still hand's tremor never changes the share; the two ends stay reachable
  var v2 = Math.round(S.sm);
  if (v2 !== S.p && (Math.abs(S.sm - S.p) >= 3 || v2 === 0 || v2 === 100)) { S.p = v2; $('pl').value = S.p; S.pending = true; }
}
function startTilt() {
  window.addEventListener('deviceorientation', onori);
  S.tilt = true; tiltBtn.classList.add('on'); tiltBtn.setAttribute('aria-pressed', 'true'); tiltBtn.textContent = gotEvent ? TON : 'checking tilt';
  setTimeout(function () { if (!gotEvent) { tiltBtn.textContent = 'no tilt sensor here'; tiltBtn.disabled = true; window.removeEventListener('deviceorientation', onori); S.tilt = false; } }, 1800);
}
// a laptop has the event but no sensor: show the button only on a touch screen or once a reading with a real gamma arrives
if ('DeviceOrientationEvent' in window) {
  if (matchMedia('(pointer: coarse)').matches) tiltBtn.hidden = false;
  else window.addEventListener('deviceorientation', function probe(e) { if (e.gamma == null) return; tiltBtn.hidden = false; window.removeEventListener('deviceorientation', probe); });
  tiltBtn.addEventListener('click', function () {
    if (S.tilt) { window.removeEventListener('deviceorientation', onori); S.tilt = false; tiltBtn.classList.remove('on'); tiltBtn.setAttribute('aria-pressed', 'false'); tiltBtn.textContent = TOFF; return; }
    var R = window.DeviceOrientationEvent.requestPermission;
    if (typeof R === 'function') {
      R.call(window.DeviceOrientationEvent).then(function (r) { if (r === 'granted') { gotEvent = false; startTilt(); } else { tiltBtn.textContent = 'tilt not allowed, use the slider'; } }, function () { tiltBtn.textContent = 'tilt not allowed, use the slider'; });
    } else { gotEvent = false; startTilt(); }
  });
}
function frame() { if (S.pending) { S.pending = false; update(true); } requestAnimationFrame(frame); }

var rt;
addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { MAP.resize(); fit(); draw(); }, 80); });

WK.boot().then(function (b) {
  D = b.D; M = b.M; LOOP = b.LOOP;
  MAP = new WK.Map($('map'), cv, D, M, { dim: 0.5, tagSize: window.innerWidth < 500 ? 13 : 12 }); MAP.resize(); fit();
  S.rank = shuffled(S.seed); update();
  document.addEventListener('wk:legend', function () { fit(); draw(); });
  if (WK.primary) WK.primary('#hear', { label: 'hear the night' });
  $('meta').textContent = 'data: ' + D.n.length + ' artists on my sound map, ' + STEPS + ' steps per pour.';
  requestAnimationFrame(frame);
}).catch(function () { $('say').textContent = 'the data did not load. reload the page.'; });
})();
