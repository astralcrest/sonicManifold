(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var claims = [], order = [], pos = -1, shown = [], hist = [], timers = [], idle = 0, autoOn = false, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
var KIOSK = /[?&]kiosk=1/.test(location.search);
var go = $('go'), back = $('back'), claimEl = $('claim'), refEl = $('ref'), reft = $('reft'), row = $('row'), cnt = $('cnt'), room = $('room'), sig = $('sig'), sg = sig.getContext('2d'), verdict = $('verdict'), vt = $('vt'), stage = $('stage');
var BED = new Audio('../../audio/bed/brain-rm-rf.mp3'); BED.loop = true; BED.volume = 0.14; BED.preload = 'none';
var PAL = { hope: '#efe9ff', found: '#bcd3ff', mute: '#9a90b8', line: '#2a2140' }, cur = { c: null, killed: false }, H = 160, FONT = '500 13px "IBM Plex Mono", monospace';

function shuffle() {
  order = claims.map(function (_, i) { return i; });
  for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
  pos = -1; shown = []; hist = [];
}
function clear() { timers.forEach(clearTimeout); timers = []; WK.still(); }
function say(t, kind) { $('now').textContent = t; nowIs = kind || ''; }
function draw(c) {
  if (row.children.length !== claims.length) {
    row.innerHTML = '';
    claims.forEach(function (_, i) { var s = document.createElement('button'); s.type = 'button'; s.addEventListener('click', function () { jump(i); }); row.appendChild(s); });
  }
  Array.prototype.forEach.call(row.children, function (s, i) {
    var read = shown.indexOf(i) >= 0;
    s.className = i === c ? 'now' : read ? 'dead' : '';
    s.setAttribute('aria-label', 'claim ' + (i + 1) + (i === c ? ', showing' : read ? ', read' : ''));
    if (i === c) s.setAttribute('aria-current', 'true'); else s.removeAttribute('aria-current');
  });
  var n = shown.length;
  cnt.innerHTML = n ? n + ' of ' + claims.length + ' read' : '<span class="c">none read yet</span>';
  back.disabled = hist.length < 2;
}
// the untyped rest waits in place, hidden, so nothing below moves while the words type and the result's spot is known from the first press
function reserve(el, text) { var g = document.createElement('span'); g.className = 'ghost'; g.setAttribute('aria-hidden', 'true'); g.textContent = text; el.textContent = ''; el.appendChild(g); }
function type(el, text, speed, done) {
  if (reduce) { el.textContent = text; done && done(); return; }
  reserve(el, text);
  var n = 0, t = document.createTextNode(''), g = el.firstChild;
  el.insertBefore(t, g);
  (function step() { n++; t.data = text.slice(0, n); g.textContent = text.slice(n); if (n < text.length) timers.push(setTimeout(step, speed)); else { g.remove(); done && done(); } })();
}
// a press scrolls just enough to show the claim, its sketch, what was found and why, never so far that the buttons slip under the bar at the top
function keep() {
  if (document.documentElement.classList.contains('wk-framed')) return;
  var nav = $('wk-nav'), top = (nav ? nav.offsetHeight : 0) + 8;
  var d = Math.min(refEl.getBoundingClientRect().bottom + 16 - innerHeight, go.getBoundingClientRect().top - top);
  var up = claimEl.getBoundingClientRect().top - top;
  if (up < 0) d = up; else if (up < d) d = up;
  if (Math.abs(d) > 1) scrollBy({ top: d, behavior: reduce ? 'auto' : 'smooth' });
}
function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
var OFF = 'sound off. press “turn the sound on” at the top to hear one of my songs.';
function soundLine() { return (WK.sound() ? 'now playing: one of my songs, low, under the words.' : OFF) + (autoOn ? ' reading all sixteen on its own; stop reading stays on this one.' : ''); }
// the first screen's line: nothing plays yet, so it never says now playing
function stillLine() { return (WK.sound() ? 'pressing next claim starts a song, low. stop it at the top.' : OFF) + (matchMedia('(hover: hover)').matches ? ' arrow keys step through the claims.' : ''); }
// which line #now holds, so the play button at the top can rewrite it: 'still', 'play' or '' (a message it leaves alone)
var nowIs = '';
// pale (ink, dashed once killed): what i hoped. solid ice (PAL.found holds ice): what the check found, in the claim's own shape (claims.json "shape"), with the grave's numbers under it.
// a sketch, not to scale, except "swing", which is drawn from the grave's own rates (19 hoped, 11.8 then 22.7 found)
// the scale reads itself: the floor is printed "none", the axis "more"; each line carries its own name at its end
function picture(c, killed, u) {
  cur = { c: c, killed: killed };
  var dpr = Math.min(3, devicePixelRatio || 1), W = sig.clientWidth || 600, H = sig.clientHeight || 160, r = rng(7919 * c.n), k, f, x, y, P = WK.P, sh = c.shape || 'gone';
  sig.width = Math.round(W * dpr); sig.height = Math.round(H * dpr); sg.setTransform(dpr, 0, 0, dpr, 0, 0);
  sg.clearRect(0, 0, W, H);
  var x0 = 54, x1 = W - 30, y0 = H - 40, A = Math.round(H * 0.375), bend = 0.6 + 0.8 * r(), ph = r() * 6.28, ax = x0 - 10;
  var yv = function (v) { return y0 - A * v / 22.7; };
  var fy = function (f) { return sh === 'swing' ? (f < 0.5 ? yv(11.8) : yv(22.7)) : sh === 'flip' ? y0 + 10 * Math.pow(f, 0.8) : sh === 'less' ? y0 - 0.12 * A * Math.pow(f, bend) : y0; };
  sg.save(); sg.strokeStyle = PAL.mute; sg.fillStyle = PAL.mute; sg.globalAlpha = 0.75; sg.lineWidth = 1;
  sg.beginPath(); sg.moveTo(ax, y0); sg.lineTo(x1, y0); sg.moveTo(ax, y0); sg.lineTo(ax, y0 - A + 2); sg.stroke();
  sg.beginPath(); sg.moveTo(ax, y0 - A - 4); sg.lineTo(ax - 4, y0 - A + 3); sg.lineTo(ax + 4, y0 - A + 3); sg.closePath(); sg.fill();
  sg.globalAlpha = 1; sg.font = FONT; sg.textAlign = 'right'; sg.fillText('more', ax - 6, y0 - A + 7); sg.fillText('none', ax - 6, y0 + 4); sg.restore();
  var pts = []; for (k = 0; k <= 12; k++) { f = k / 12; x = x0 + (x1 - x0) * f; y = sh === 'swing' ? yv(19) - 2 * Math.sin(ph + f * 28) : y0 - A * Math.pow(f, bend) - 6 * Math.sin(ph + f * 28); pts.push([x, y]); }
  P.ribbon(sg, pts, PAL.hope, PAL.hope, 3, killed ? 0.4 : 1, killed ? [5, 6] : null);
  sg.save(); sg.fillStyle = PAL.hope; sg.font = FONT; sg.globalAlpha = killed ? 0.6 : 1;
  if (sh === 'swing') { sg.textAlign = 'left'; sg.fillText('what i hoped', x0, pts[0][1] - 10); } else { sg.textAlign = 'right'; sg.fillText('what i hoped', x1, pts[12][1] - 10); }
  sg.restore();
  if (!killed) return;
  var m = Math.min(1, u), r2 = rng(104729 * c.n), nn = Math.round(26 * m), jit = sh === 'gone' ? 16 : 10;
  for (k = 0; k < nn; k++) { f = (k + 0.5) / 26; x = x0 + (x1 - x0) * f; y = fy(f) + (r2() - 0.5) * jit; P.peb(sg, 40 + k + c.n, x, y, 3 + 2 * r2(), PAL.found); }
  var rp = []; for (k = 0; k <= 12; k++) { f = m * k / 12; rp.push([x0 + (x1 - x0) * f, fy(f) - (sh === 'gone' ? 1.5 * Math.sin(Math.PI * k / 12) : 0)]); }
  P.ribbon(sg, rp, PAL.found, PAL.found, 2.4, 0.9);
  if (m >= 1) {
    sg.save(); sg.fillStyle = PAL.found; sg.font = FONT; sg.textAlign = 'left'; sg.fillText('what the check found', x0, fy(0) + 28); sg.restore();
    if (!BED.paused && WK.sound()) WK.pulse(sg, x1, fy(1), PAL.found, 9);
  }
}
// only a gallery kiosk starts over on its own; anywhere else a claim and its check stay until the visitor moves on
function bump() { if (!KIOSK) return; clearTimeout(idle); idle = setTimeout(reset, 120000); }
// the result's words are set hidden at the press, so its height is known before it shows; on: it shows, and stays until the next press
function found(c, on) { vt.textContent = c.found; verdict.classList.toggle('on', !!on); if (on) stage.removeAttribute('aria-busy'); }
// read all sixteen holds each finished check long enough to read it: 70 ms a character, never under 8 s
function hold(c) { return Math.max(8000, c.referee.length * 70); }
function bed() { if (BED.paused && WK.sound()) { var p = BED.play(); if (p && p.catch) p.catch(function () {}); } }
// still: the first screen, one claim already typed with its finished sketch, no music until a press. fromBack: a step back through the reading history, so it is not pushed again
function show(i, still, fromBack) {
  clear(); if (!still) { bump(); bed(); }
  var c = claims[i];
  if (shown.indexOf(i) < 0) shown.push(i);
  if (!fromBack && hist[hist.length - 1] !== i) hist.push(i);
  var at = order.indexOf(i); if (at >= 0) pos = at;
  draw(i);
  room.dataset.lit = String(Math.min(3, 1 + Math.floor(shown.length / 6)));
  sig.setAttribute('aria-label', 'claim ' + c.n + ', a sketch: pale dashes for what i hoped, a solid line for what the check found: ' + c.found + '.');
  claimEl.classList.remove('typing');
  if (still) { claimEl.textContent = c.claim; reft.textContent = c.referee; refEl.classList.add('on'); picture(c, true, 1); found(c, true); return; }
  stage.setAttribute('aria-busy', 'true');
  claimEl.classList.add('typing'); reserve(claimEl, c.claim); reserve(reft, c.referee); refEl.classList.remove('on'); found(c, false);
  say(soundLine(), 'play');
  picture(c, false, 0);
  keep();
  type(claimEl, c.claim, reduce ? 0 : 24, function () {
    claimEl.classList.remove('typing');
    timers.push(setTimeout(function () {
      refEl.classList.add('on');
      var t0 = performance.now(), len = c.referee.length * 14;
      (function grow() {
        var u = reduce ? 1 : Math.min(1, (performance.now() - t0) / Math.max(600, len)); picture(c, true, u);
        if (u < 1) timers.push(setTimeout(grow, 40)); else { found(c, true); if (autoOn) timers.push(setTimeout(nextAuto, hold(c))); }
      })();
      type(reft, c.referee, 14);
    }, reduce ? 0 : 900));
  });
}
function nextAuto() { if (!autoOn) return; if (shown.length >= claims.length) { setAuto(false); say('that was all sixteen, each killed as i wrote it. press start over to go again.'); return; } step(); }
function step() {
  var n = order.length, p = -1, k;
  for (k = 1; k <= n; k++) { var q = (pos + k + n) % n; if (shown.indexOf(order[q]) < 0) { p = q; break; } }
  if (p < 0) p = (pos + 1 + n) % n;
  show(order[p]);
}
function goBack() { setAuto(false); if (hist.length < 2) return; hist.pop(); show(hist[hist.length - 1], false, true); }
function jump(i) { setAuto(false); show(i); }
function setAuto(on) { autoOn = on; $('auto').setAttribute('aria-pressed', on ? 'true' : 'false'); $('auto').textContent = on ? 'stop reading' : 'read all sixteen'; $('auto').classList.toggle('on', on); if (nowIs === 'play') say(soundLine(), 'play'); }
function reset() {
  clear(); setAuto(false); shuffle();
  go.textContent = 'next claim'; clearTimeout(idle); show(order[0], true);
  say(stillLine(), 'still');
  try { BED.pause(); BED.currentTime = 0; } catch (e) {}
}
// a turned-off sound stays off until the visitor presses the sound button; the kit re-arms it on any page press, so the booth's own buttons put it back
var heldOff = false;
addEventListener('click', function (e) {
  var t = e.target && e.target.closest ? e.target : null; if (!t) return;
  if (t.closest('#wk-nav')) heldOff = false; else if (t.closest('#go, #back, #row, #auto, #reset') && !WK.sound() && e.isTrusted !== false) heldOff = true;
}, true);
function keepOff() { if (heldOff && WK.sound()) WK.setSound(false); }
[go, back, row, $('auto'), $('reset')].forEach(function (b) { b.addEventListener('click', keepOff, true); });
go.addEventListener('click', function () { setAuto(false); step(); });
back.addEventListener('click', goBack);
$('auto').addEventListener('click', function () { if (autoOn) { setAuto(false); return; } setAuto(true); if (shown.length >= claims.length) { shown = []; } if (!refEl.classList.contains('on') && pos >= 0) { return; } step(); });
$('reset').addEventListener('click', reset);
document.addEventListener('keydown', function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight') { setAuto(false); step(); } else if (e.key === 'ArrowLeft') goBack();
});
// the play button at the top starts or stops the sound; the status line follows it. capture: the button rewrites its own label, which detaches the tapped span before a bubble would reach here
document.addEventListener('click', function (e) {
  if (!e.target || !e.target.closest || !e.target.closest('#wk-snd, #wk-go')) return;
  setTimeout(function () { if (nowIs === 'still' && BED.paused) say(stillLine(), 'still'); else if (nowIs) say(soundLine(), 'play'); }, 0);
}, true);
// the front says hush: stop the music and the reading, and say so; start is handled by wallkit (sound on, then the primary button)
addEventListener('message', function (e) {
  if (e.origin !== location.origin || !e.data || e.data.sm !== 'front') return;
  setTimeout(function () {
    if (e.data.ev === 'hush') { setAuto(false); try { BED.pause(); } catch (x) {} }
    if (nowIs === 'still' && BED.paused) say(stillLine(), 'still'); else if (nowIs) say(soundLine(), 'play');
  }, 0);
});
function redraw() { if (cur.c) picture(cur.c, refEl.classList.contains('on'), 1); }
addEventListener('resize', redraw);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);
WK.primary(go);
// display only: stats shorthand into plain words; claims.json stays as stored
function plainFound(t) { return String(t).replace(/\bp 0\.0000\b/g, 'p < 0.0001').replace(/^null under (.+)$/, 'no effect found under $1').replace(/^(\d+ of \d+) null$/, '$1: no effect found'); }
function plainRef(t) { return String(t).replace(/\bp 0\.0000\b/g, 'p < 0.0001').replace(/\bis null under\b/g, 'is null (no effect found) under').replace(/\b(\d+ of \d+) null\./g, '$1 null (no effect found).').replace(/^a null that/, 'a null (a chance baseline) that'); }
fetch('claims.json').then(function (r) { return r.json(); }).then(function (d) { claims = d.claims.map(function (c) { var o = {}; for (var k in c) o[k] = c[k]; o.found = plainFound(c.found); o.referee = plainRef(c.referee); return o; }); reset(); });
})();
