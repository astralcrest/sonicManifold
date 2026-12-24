(function () {
'use strict';
var $ = WK.$, P = WK.P, PAL = P.PAL, D, M, LOOP, FIT, MAP, cv = $('cv');
var COOL = 3000, REFRACT = 280, SCALE = 0.2, LEN = 70;
// sk: walk positions a clap skipped, kept so the result stays on the map after the flash
var S = { L: [], idx: 0, active: false, level: 0, base: 0.02, lastClap: 0, lastAdv: -COOL, flash: -1e9, c: 0, s: 0, token: 0, dirty: true, tapI: -1, sk: {}, held: null, wait: false };
var A = { ctx: null, an: null, st: null, buf: null };
var REST = 'quiet keeps the song. a clap skips it. tap a ring to jump.';

// the play pill at the top is the one sound control: it names this button, and its stop presses this button off
WK.primary('#play');

function key() { var d = new Date(); return 'sm_applause_' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function load() { try { var v = JSON.parse(localStorage.getItem(key()) || 'null'); if (v) { S.c = v.c | 0; S.s = v.s | 0; } } catch (e) {} }
function save() { try { localStorage.setItem(key(), JSON.stringify({ c: S.c, s: S.s })); } catch (e) {} }

// the walk loops: after the last stop comes step 1 again, for an ended song and for a skip alike
function nxt() { return (S.idx + 1) % S.L.length; }
function nextName() { return S.idx + 1 < S.L.length ? D.n[S.L[S.idx + 1]] : 'back to ' + D.n[S.L[0]]; }
function counts() { $('num').innerHTML = '<span><b class="r">' + S.c + '</b> ' + (S.c === 1 ? 'clap' : 'claps') + ' heard today</span><span><b class="g">' + S.s + '</b> ' + (S.s === 1 ? 'song' : 'songs') + ' skipped by claps</span>'; }
// what the last thing did: kind 'clap' (ink), 'auto' (violet), else plain; it stays until something else happens
function say(msg, kind) {
  var p = $('say'), sp = p.firstChild && p.firstChild.nodeType === 1 ? p.firstChild : p.appendChild(document.createElement('span'));
  p.classList.remove('clap', 'auto', 'rest', 'plain'); p.classList.add(msg ? kind || 'plain' : 'rest');
  sp.textContent = msg || REST; S.held = null; S.wait = false;
}
// a real clap is heard only while listening, so a start without the mic points at step 2
function startMsg() { return A.st ? 'playing. a clap skips this song.' : 'playing. now step 2: clap to skip.'; }
function setPlay(on) { var b = $('play'); b.textContent = on ? 'stop the walk' : 'play the walk'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
function thr() { return +$('thr').value / 100; }
var LEVEL = ['lowest', 'low', 'medium', 'high', 'highest'];
function level(v) { return v <= 0.001 ? LEVEL[0] : v >= 0.999 ? LEVEL[4] : LEVEL[1 + Math.min(2, Math.floor(v * 3))]; }
function knob() {
  var t = $('thr'), v = (+t.value - +t.min) / (+t.max - +t.min), w = level(v);
  t.style.setProperty('--p', Math.round(100 * v) + '%'); $('thro').textContent = w; t.setAttribute('aria-valuetext', w); S.dirty = true;
}

function famCol(i) { return WK.FAMC[D.fam[D.f[i]]] || PAL.ice; }
function rad(i, small) { return Math.max(3, Math.min(small ? 8 : 10, 2 + Math.log(1 + D.pl[i]) * 0.85)); }
function describe(i) {
  var prev = S.idx > 0 ? S.L[S.idx - 1] : -1, m = D.fam[D.f[i]];
  if (prev >= 0 && prev === i) m += ', same artist as the last song';
  else if (prev >= 0 && D.f[prev] !== D.f[i]) m += ', a change from ' + D.fam[D.f[prev]];
  return m;
}
function playCur() {
  var my = ++S.token; S.tapI = -1;
  if (!S.active) return;
  // a press that starts the walk asks to hear it
  if (!WK.sound()) WK.setSound(true);
  WK.play([{ i: S.L[S.idx], tag: 'a' }], function (k, info) {
    if (my !== S.token) return;
    if (k < 0) {
      WK.still(); S.dirty = true;
      // the sound was stopped from outside the wall: the walk stops with it instead of moving on in silence
      if (!WK.sound()) { halt(); return; }
      setTimeout(function () { if (my === S.token && S.active) ended(); }, 400); return;
    }
    $('now').textContent = 'step ' + (S.idx + 1) + ' of ' + S.L.length + ': ' + info.title + ' by ' + D.n[info.i] + ', ' + describe(info.i) + WK.again(info) + '. next: ' + nextName() + '.';
    WK.live(function () { S.dirty = true; });
  });
}
// leaving a stop: a clap marks it skipped; any other way out clears a mark left from the last lap
function leave(count) { if (count) S.sk[S.idx] = 1; else delete S.sk[S.idx]; S.idx = nxt(); S.dirty = true; }
function ended() { leave(false); playCur(); say('auto-play moved on by itself. not a skip.', 'auto'); }
function step(count) {
  var was = S.L[S.idx];
  leave(count); S.lastAdv = performance.now();
  if (count) { S.s++; save(); }
  counts(); playCur();
  return was;
}
function clap(now) {
  S.level = Math.min(1, thr() + 0.3);
  S.c++; S.lastClap = now; S.flash = now; S.dirty = true;
  if (S.active && now - S.lastAdv > COOL) { var was = step(true); say('a clap skipped ' + D.n[was] + '.', 'clap'); S.held = D.n[was]; return; }
  save(); counts();
  // applause after a skip keeps that skip on screen; "wait 3 s." drops off once a clap can skip again
  var n = S.held;
  if (S.active) { say(n ? 'a clap skipped ' + n + '. wait 3 s.' : 'clap heard, but too soon. skips wait 3 s.', 'clap'); S.held = n; S.wait = !!n; }
}
function halt() {
  if (A.st) micOff();
  S.active = false; S.token++; WK.stop(); WK.still(); S.tapI = -1; setPlay(false); say(); S.dirty = true;
}

function tick(now) {
  if (A.an) {
    A.an.getFloatTimeDomainData(A.buf);
    var s = 0, i; for (i = 0; i < A.buf.length; i++) s += A.buf[i] * A.buf[i];
    var rms = Math.sqrt(s / A.buf.length), m = Math.min(1, rms / SCALE);
    S.level = Math.max(m, S.level * 0.9);
    // the room's usual level creeps slowly; only quiet frames feed it, so a clap never raises its own bar
    if (m < thr()) S.base += (m - S.base) * 0.02;
    if (m > thr() && m > S.base * 3 && now - S.lastClap > REFRACT) clap(now);
    S.dirty = true;
  } else S.level *= 0.9;
  if (S.wait && now - S.lastAdv > COOL) { var n = S.held; say('a clap skipped ' + n + '.', 'clap'); S.held = n; }
  if (now - S.flash < 700) S.dirty = true;
  if (S.dirty) { draw(now); S.dirty = false; }
  requestAnimationFrame(tick);
}

function pt(i) { return [MAP.X(i), MAP.Y(i)]; }
// a crisp white x on a dark edge: this song was skipped by a clap
function xmark(g, x, y, r) {
  g.save(); g.globalAlpha = 1; g.setLineDash([]); g.lineCap = 'round'; g.beginPath();
  g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r);
  g.strokeStyle = PAL.night; g.lineWidth = 5; g.stroke(); g.strokeStyle = PAL.ink; g.lineWidth = 2; g.stroke(); g.restore();
}
function draw(now) {
  MAP.begin();
  var g = MAP.g, W = MAP.W, H = MAP.H, small = W < 500, k, a, b, from = Math.max(0, S.idx - 30), pts = [], to = Math.min(S.L.length - 1, S.idx + 8), ahead = [];
  for (k = from; k <= S.idx; k++) pts.push(pt(S.L[k]));
  for (k = S.idx; k <= to; k++) ahead.push(pt(S.L[k]));
  if (ahead.length > 1) P.ribbon(g, ahead, PAL.violet, PAL.violet, 1.4, 0.5, [3, 5]);
  if (pts.length > 1) P.ribbon(g, pts, PAL.violet, PAL.violet, small ? 1.8 : 2.4, 0.9);
  for (k = S.idx + 1; k <= to; k++) { b = pt(S.L[k]); g.save(); g.globalAlpha = 0.3; P.peb(g, S.L[k], b[0], b[1], rad(S.L[k], small), famCol(S.L[k])); g.restore(); g.save(); g.globalAlpha = 0.5; P.glyph(g, 'ring', b[0], b[1], small ? 3.5 : 4.5, PAL.violet); g.restore(); }
  for (k = from; k < S.idx; k++) {
    var ft = 0.35 + 0.65 * (k - from) / Math.max(1, S.idx - from);
    g.save(); g.globalAlpha = 0.75 * ft; P.peb(g, S.L[k], pts[k - from][0], pts[k - from][1], rad(S.L[k], small), famCol(S.L[k])); g.restore();
    g.save(); g.globalAlpha = ft; P.glyph(g, 'ring', pts[k - from][0], pts[k - from][1], small ? 4 : 5, PAL.violet); g.restore();
  }
  for (k = from; k < S.idx; k++) if (S.sk[k]) xmark(g, pts[k - from][0], pts[k - from][1], small ? 4.5 : 5.5);
  a = pt(S.L[S.idx]); P.peb(g, S.L[S.idx], a[0], a[1], rad(S.L[S.idx], small) + 2, famCol(S.L[S.idx])); P.glyph(g, 'ring', a[0], a[1], small ? 8 : 10, PAL.violet); P.rings(g, a[0], a[1], PAL.ink, 16);
  if (WK.playing()) { if (S.tapI >= 0) { b = pt(S.tapI); P.peb(g, S.tapI, b[0], b[1], 8, famCol(S.tapI)); WK.pulse(g, b[0], b[1], PAL.ink, 14); } else WK.pulse(g, a[0], a[1], PAL.violet, 16); }
  var age = now - S.flash;
  if (age < 700) { g.save(); g.strokeStyle = PAL.ink; g.globalAlpha = 1 - age / 700; g.lineWidth = 3; g.beginPath(); g.arc(a[0], a[1], 20 + age / 700 * Math.min(W, H) * 0.35, 0, 6.2832); g.stroke(); g.restore(); }
  MAP.tag(S.L[S.idx], 'step ' + (S.idx + 1) + ': ' + D.n[S.L[S.idx]], PAL.ink, PAL.night);
  // the level meter, in the strip fit() keeps free under the map: round capsules, dim under the clap line, ink over it; no key color, no family color
  var x0 = 28, x1 = W - 28, y = H - (small ? 18 : 24), th = thr(), mx = x0 + (x1 - x0) * th, my = small ? 9 : 12, ly = y - (small ? 20 : 26);
  g.save(); g.lineCap = 'round'; g.lineWidth = small ? 8 : 10;
  g.strokeStyle = '#241b3a'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
  if (S.level > 0.01) { g.strokeStyle = S.level > th ? PAL.ink : '#4d4466'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + (x1 - x0) * Math.min(1, S.level), y); g.stroke(); }
  g.lineCap = 'butt'; g.lineWidth = 2; g.strokeStyle = PAL.ink; g.beginPath(); g.moveTo(mx, y - my); g.lineTo(mx, y + my); g.stroke();
  // "clap line" sits over its mark, nudged right only when the mark is low enough to collide with "room level"
  g.font = '500 ' + (small ? 12 : 13) + 'px "IBM Plex Mono", monospace'; g.fillStyle = PAL.ink; g.globalAlpha = 1;
  var lw = g.measureText('room level').width, cw = g.measureText('clap line').width / 2;
  g.textAlign = 'left'; g.fillText('room level', x0, ly);
  g.textAlign = 'center'; g.fillText('clap line', Math.max(x0 + lw + 12 + cw, Math.min(x1 - cw, mx)), ly);
  g.fillStyle = PAL.ink; g.beginPath(); g.moveTo(mx - 5, y - my - 7); g.lineTo(mx + 5, y - my - 7); g.lineTo(mx, y - my - 1); g.closePath(); g.fill(); g.restore();
}
// the map shrinks to leave a strip free under it for the verdict line and the meter, so no artist sits under either
function fit() {
  var small = MAP.W < 500, pad = small ? 14 : 28, low = (small ? 60 : 74) + (small ? 44 : 57) + 10, lx = 0, box = document.querySelector('#map .wk-leg');
  if (!small && box) { var mr = $('map').getBoundingClientRect(), br = box.getBoundingClientRect(); if (br.width) lx = Math.max(0, br.right - mr.left + 8 - pad); }
  MAP.scl = Math.min(MAP.W - 2 * pad - lx, MAP.H - pad - low) / 1000;
  MAP.ox = lx + (MAP.W - lx - 1000 * MAP.scl) / 2; MAP.oy = pad + (MAP.H - pad - low - 1000 * MAP.scl) / 2;
  $('say').classList.toggle('sm', small);
}

function micOff() {
  if (A.st) A.st.getTracks().forEach(function (t) { t.stop(); });
  if (A.ctx) try { A.ctx.close(); } catch (e) {}
  A.st = null; A.an = null; A.ctx = null;
  $('listen').setAttribute('aria-pressed', 'false'); $('listen').textContent = 'listen for claps';
}
function begin() { var was = S.active; S.active = true; setPlay(true); if (!was) playCur(); }
function listen() {
  if (!S.L.length) return;
  if (A.st) { micOff(); say(S.active ? 'stopped listening. the walk plays on.' : null); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say('no mic here. press clap for me.'); return; }
  say('asking for the mic...'); $('listen').textContent = 'asking for the mic...';
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } }).then(function (st) {
    var AC = window.AudioContext || window.webkitAudioContext;
    A.ctx = new AC(); A.st = st; A.an = A.ctx.createAnalyser(); A.an.fftSize = 1024; A.buf = new Float32Array(A.an.fftSize);
    A.ctx.createMediaStreamSource(st).connect(A.an);
    S.base = 0.02; $('listen').setAttribute('aria-pressed', 'true'); $('listen').textContent = 'stop listening';
    begin(); say('listening. clap once, sharply.');
  }, function (er) { $('listen').textContent = 'listen for claps'; begin(); say(er && er.name === 'NotFoundError' ? 'no mic here. press clap for me.' : 'mic not allowed. press clap for me.'); });
}
$('listen').addEventListener('click', listen);
$('clap').addEventListener('click', function () {
  if (!S.L.length) return;
  var now = performance.now();
  // from idle the press only starts the walk, with sound, so song 1 is heard before any clap can skip it
  if (!S.active) { WK.setSound(true); S.active = true; S.lastAdv = now - COOL + 1500; setPlay(true); playCur(); say('playing. press clap for me again.'); return; }
  clap(now);
});
$('play').addEventListener('click', function () {
  if (!S.L.length) return;
  if (S.active) { halt(); return; }
  S.active = true; setPlay(true); playCur(); say(startMsg());
});
$('go').addEventListener('click', function () {
  if (!S.L.length) return;
  if (!S.active) { S.active = true; setPlay(true); }
  step(false); say('you pressed next. not counted as a skip.');
});
document.addEventListener('keydown', function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey || (e.target && e.target.tagName === 'INPUT')) return;
  if (e.key === 'c') $('clap').click(); else if (e.key === 'n') $('go').click();
});
$('zero').addEventListener('click', function () { S.c = 0; S.s = 0; save(); counts(); });
$('thr').addEventListener('input', knob);
knob();
window.addEventListener('pagehide', function () { if (A.st) halt(); });
function tap(i, e) {
  if (!S.L.length) return;
  // a ring is a small target under a finger: the nearest drawn ring within 22 px wins over any off-walk artist closer to the tap
  var r = cv.getBoundingClientRect(), x = e ? e.clientX - r.left : MAP.X(i), y = e ? e.clientY - r.top : MAP.Y(i), at = -1, bd = 22 * 22, k, d;
  for (k = Math.max(0, S.idx - 30); k <= Math.min(S.L.length - 1, S.idx + 8); k++) { d = Math.pow(MAP.X(S.L[k]) - x, 2) + Math.pow(MAP.Y(S.L[k]) - y, 2); if (d <= bd) { bd = d; at = k; } }
  if (at < 0) at = S.L.indexOf(i);
  if (at === S.idx && S.active && S.tapI < 0 && WK.playing()) return;
  if (at >= 0) {
    var moved = at !== S.idx;
    // a jump ahead passes stops without playing them: clear any old-lap skip marks it steps over
    for (k = S.idx; k < at; k++) delete S.sk[k];
    S.idx = at; S.active = true; S.dirty = true; setPlay(true); playCur();
    say(moved ? 'jumped to step ' + (at + 1) + '. not counted as a skip.' : startMsg()); return;
  }
  if (!WK.sound()) WK.setSound(true);
  var my = ++S.token; S.tapI = i; say(S.active ? 'off the walk: one song, then back.' : 'off the walk: one song.');
  WK.play([{ i: i, tag: 'tap' }], function (k, info) {
    if (my !== S.token) return;
    if (k < 0) { S.tapI = -1; WK.still(); S.dirty = true; if (S.active && !WK.sound()) { halt(); return; } if (S.active) setTimeout(function () { if (my === S.token && S.active) { playCur(); say('back on the walk at step ' + (S.idx + 1) + '.'); } }, 400); return; }
    $('now').textContent = 'hearing ' + info.title + ' by ' + D.n[i] + ', not on the walk' + (S.active ? '. the walk resumes after.' : '.');
    WK.live(function () { S.dirty = true; });
  });
}
var rt;
addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { MAP.resize(); fit(); S.dirty = true; }, 80); });


function tipFix() {
  var tip = document.querySelector('#map .wk-tip'), tm;
  if (!tip) return;
  var fix = function () {
    if (tip.hidden) return;
    var W = $('map').clientWidth, tw = tip.offsetWidth, l = parseFloat(tip.style.left) || 0;
    tip.style.left = Math.max(8, Math.min(W - tw - 8, l)) + 'px';
    clearTimeout(tm); tm = setTimeout(function () { tip.hidden = true; }, 1800);
  };
  cv.addEventListener('pointermove', fix); cv.addEventListener('pointerdown', fix);
}
WK.boot().then(function (b) {
  D = b.D; M = b.M; LOOP = b.LOOP; FIT = b.FIT;
  return WK.pv().then(function () {
    var path = LOOP.walk(M, M.order[5], FIT.queue.K, 20261106, 160).path;
    S.L = path.filter(function (i, n, a) { return WK.title(i) && (n === 0 || a[n - 1] !== i); }).slice(0, LEN);
    if (S.L.length < 3) throw new Error('no previews');
    MAP = new WK.Map($('map'), cv, D, M, { dim: 0.5, tap: tap }); MAP.resize(); fit();
    load(); counts(); WK.legend({ fams: { fam: D.fam, f: D.f, ids: S.L } });
    var lg = document.querySelector('#map .wk-leg'); if (lg) { lg.addEventListener('toggle', function () { fit(); S.dirty = true; }); if (window.ResizeObserver) new ResizeObserver(function () { fit(); S.dirty = true; }).observe(lg); fit(); }
    $('meta').textContent = 'data: ' + S.L.length + ' stops on one pretend auto-play walk across my map of ' + D.n.length.toLocaleString('en-US') + ' artists.';
    tipFix(); requestAnimationFrame(tick);
  });
}).catch(function () { say('the data did not load. reload the page.'); });
})();
