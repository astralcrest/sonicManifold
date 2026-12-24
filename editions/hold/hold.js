(function () {
'use strict';
var $ = WK.$, P = WK.P, PAL = P.PAL, D, M, MAP, PV = null;
var cv = $('cv'), HOLD_MS = 2000, COUNT = 12;
// st: 0 upcoming, 1 kept, 2 skipped. phase: idle (not heard yet, or the clip failed), playing, over (the clip ended or was stopped: the song waits for a decision)
// last: the song decided most recently; its verdict stays on screen until the next decision
var S = { list: [], st: [], k: 0, t0: 0, held: false, kept: false, raf: 0, done: false, phase: 'idle', tok: 0, heard: false, ended: false, last: -1, err: false };

function deal() {
  var pool = M.order.slice(0, 200).filter(function (i) { return PV && PV[i]; }), out = [], n;
  while (out.length < COUNT && pool.length) { n = Math.floor(Math.random() * pool.length); out.push(pool.splice(n, 1)[0]); }
  S.list = out; S.st = out.map(function () { return 0; }); S.k = 0; S.held = false; S.kept = false; S.done = false; S.phase = 'idle'; S.heard = false; S.last = -1; S.err = false; S.tok++; $('home').hidden = true;
  WK.stop(); WK.still(); $('hold').classList.remove('go'); setBar(0); render();
}
function setBar(f) { $('bar').firstElementChild.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; }
function fam(i) { return D.fam[D.f[i]]; }
function fcol(i) { return WK.FAMC[fam(i)] || PAL.ice; }
function snd() { return WK.sound() ? '' : 'the sound is off: press ▶ at the top.'; }
function keptN() { return S.st.filter(function (x) { return x === 1; }).length; }
function keptNames() { var o = []; S.list.forEach(function (a, n) { if (S.st[n] === 1) o.push(D.n[a]); }); return o; }
function setBtn(t) { $('hold').textContent = t; }

// the same marks as the map and its legend: faint ring = coming up, rings = playing now, solid ring = kept, small dot = skipped
function mark(s, c) {
  var o = '<svg viewBox="0 0 20 20" aria-hidden="true">';
  if (s === 1) o += '<circle cx="10" cy="10" r="4.5" fill="' + c + '"/><circle cx="10" cy="10" r="8" fill="none" stroke="#efe9ff" stroke-width="2"/>';
  else if (s === 2) o += '<circle cx="10" cy="10" r="4.5" fill="#5c5478"/>';
  else if (s === 3) o += '<g fill="none" stroke="#efe9ff"><circle cx="10" cy="10" r="4" stroke-width="1.6"/><circle cx="10" cy="10" r="6.6" stroke-width="1.1" opacity=".55"/><circle cx="10" cy="10" r="9" stroke-width="1" opacity=".3"/></g>';
  else o += '<circle cx="10" cy="10" r="7.5" fill="none" stroke="#efe9ff" stroke-opacity=".35" stroke-width="2"/>';
  return o + '</svg>';
}
function tally() {
  $('tally').innerHTML = S.list.map(function (a, n) {
    var s = S.st[n] || (!S.done && n === S.k ? 3 : 0), w = ['coming up', 'kept', 'skipped', 'now'][s];
    return '<li title="' + (n + 1) + ': ' + WK.esc(D.n[a]) + ', ' + w + '" aria-label="song ' + (n + 1) + ', ' + w + '">' + mark(s, fcol(a)) + '</li>';
  }).join('');
}
function lastLine() {
  var el = $('last'), j = S.last;
  if (S.done || j < 0) { el.hidden = true; return; }
  var a = S.list[j], t = PV[a] && PV[a][0], k = S.st[j] === 1;
  el.hidden = false; el.className = k ? 'kept' : 'skip';
  el.innerHTML = mark(k ? 1 : 2, fcol(a)) + '<span><span class="v">' + (k ? 'kept' : 'skipped') + '</span><span class="t">song ' + (j + 1) + ': ' + WK.esc(t ? t + ', ' + D.n[a] : D.n[a]) + '</span></span>';
}

function advance() {
  S.k++; S.held = false; S.kept = false; S.ended = false; S.heard = false; setBar(0);
  if (S.k >= S.list.length) { S.done = true; S.phase = 'idle'; WK.still(); render(); return; }
  render(); startClip();
}
function startClip() {
  var i = S.list[S.k], my = ++S.tok;
  S.phase = 'playing'; S.heard = false; S.err = false; render();
  WK.play([{ i: i, tag: 'a' }], function (k) {
    if (my !== S.tok) return;
    if (k < 0) {
      WK.still();
      if (!S.heard) { S.phase = 'idle'; S.err = true; render(); return; }
      if (S.held) { S.ended = true; return; }
      // no timer decides for the visitor: the song waits until they keep it or skip it
      S.phase = 'over'; render(); return;
    }
    S.heard = true;
    WK.live(draw);
  });
}
// the side column (wide) or the page (phone) moves so the song name, the hold button, the last verdict and the skip button are in view
// (at the end: the result); if it all does not fit, the song name wins. never inside the front, which pins the wall to its top
function reveal() {
  if (document.documentElement.classList.contains('wk-framed')) return;
  var top = $('song').getBoundingClientRect().top, bot = $('row').getBoundingClientRect().bottom;
  var wide = innerWidth > 900, sd = $('side'), vt, vb, d = 0;
  // on a phone the map sticks under the nav: measure where its bottom will sit once stuck, not where it is now (at the page top it is lower)
  if (wide) { var r = sd.getBoundingClientRect(); vt = r.top; vb = r.bottom; } else { var m = $('map'); vt = (parseFloat(getComputedStyle(m).top) || 0) + m.offsetHeight; vb = innerHeight; }
  if (bot + 20 > vb) d = bot + 20 - vb;
  if (top - d < vt + 8) d = top - vt - 8;
  if (Math.abs(d) < 4) return;
  (wide ? sd : window).scrollBy({ top: d, behavior: 'auto' });
}
function tick() {
  if (!S.held) return;
  var f = (performance.now() - S.t0) / HOLD_MS;
  if (f >= 1 && !S.kept) { S.kept = true; S.st[S.k] = 1; S.last = S.k; f = 1; render(); }
  setBar(f);
  S.raf = requestAnimationFrame(tick);
}
function press() {
  if (!D || S.held || S.done) return;
  WK.setSound(true);
  if (S.phase === 'idle') { startClip(); reveal(); return; }
  S.held = true; S.kept = false; S.t0 = performance.now();
  $('hold').classList.add('go'); $('hold').setAttribute('aria-pressed', 'true'); render();
  S.raf = requestAnimationFrame(tick);
}
function release() {
  if (!S.held) return;
  cancelAnimationFrame(S.raf); S.tok++; WK.stop(); WK.still();
  $('hold').classList.remove('go'); $('hold').setAttribute('aria-pressed', 'false');
  if (!S.kept) { S.st[S.k] = 2; S.last = S.k; }
  advance(); reveal();
}
function skip() { if (S.done || S.held) return; S.tok++; WK.stop(); WK.still(); S.st[S.k] = 2; S.last = S.k; advance(); reveal(); }

function render() {
  var K = keptN(), i = S.list[S.k], n = S.k + 1, nm = S.done ? '' : D.n[i], hb = $('hold'), say = '';
  WK.famKey($('fams'), D, S.list); WK.legend({ fams: { fam: D.fam, f: D.f, ids: S.list } });
  // a digit from the start: a placeholder line that grew into a big digit at the first keep moved the button under a held finger
  $('num').textContent = K;
  $('numlab').textContent = S.done ? 'songs you kept, of 12' : 'songs you kept so far, of 12';
  tally(); lastLine();
  var tt = S.done ? null : (PV[i] && PV[i][0]);
  $('song').innerHTML = S.done ? 'you kept ' + K + ' of 12' : WK.esc(tt || nm);
  $('by').innerHTML = S.done ? '' : (tt ? WK.esc(nm) + ' ' : '') + '<span class="pl">' + (tt ? '&middot; ' : '') + D.pl[i] + ' plays in my log</span>';
  hb.disabled = S.done; $('sk').disabled = S.done || S.held; 
  $('stage').classList.toggle('fin', S.done); $('end').hidden = !S.done;
  // the top play pill is the one sound control: it presses this button, so it is told what a press does now
  hb.setAttribute('data-go', S.phase === 'idle' ? 'play song ' + n + ' of 12' : S.phase === 'over' ? 'play song ' + n + ' again' : 'turn the sound on');
  WK.primary(S.done ? '#again' : '#hold');
  if (S.done) {
    var kl = S.list.filter(function (a, m) { return S.st[m] === 1; }), hm = $('home'), names = keptNames();
    hm.hidden = false; hm.setAttribute('href', '../print/stub.html#a=' + (kl.length ? kl[kl.length - 1] : S.list[S.list.length - 1]) + '&k=' + K);
    $('kl').innerHTML = names.length ? '<b>' + WK.esc(names.join(', ')) + '</b>' : '';
    $('say').textContent = ''; draw(); return;
  }
  // the steps, the bar's two ends and the button already say how to keep or skip: this line only speaks when something needs saying
  if (S.phase === 'idle') { say = S.err ? 'that clip did not load. press play to try again.' : ''; setBtn('tap to play song ' + n + ' of 12'); }
  else if (S.held) setBtn(S.kept ? 'kept. let go for next' : 'keep holding to keep it');
  else if (S.phase === 'over') { say = 'the clip stopped. hold to keep it, or skip it. ▶ at the top plays it again.'; setBtn('hold to keep song ' + n); }
  else { say = snd(); setBtn('hold to keep song ' + n); }
  $('say').textContent = say;
  draw();
}

function seg(g, pts, col, w, a, dash) {
  g.save(); g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.setLineDash(dash || []);
  g.beginPath(); pts.forEach(function (p, k) { if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke(); g.restore();
}
// a name chip placed where it covers the fewest of the twelve dots and the other chip (the kit's tag only avoids other chips)
var taken = [];
function label(i, text, fg) {
  var g = MAP.g, fs = 12, hh = 22, cx = MAP.X(i), cy = MAP.Y(i), W = MAP.W, H = MAP.H, w, best = null, bs = 1e9;
  g.save(); g.font = '600 ' + fs + 'px "IBM Plex Mono", monospace'; w = g.measureText(text).width + 12;
  var t = [[16, -16], [16, 16], [-16 - w, -16], [-16 - w, 16], [16, -16 - hh], [16, 16 + hh], [-16 - w, -16 - hh], [-16 - w, 16 + hh], [-w / 2, -30], [-w / 2, 30], [16, 0], [-16 - w, 0]];
  t.forEach(function (o, n) {
    var x = Math.max(2, Math.min(W - w - 2, cx + o[0])), y = Math.max(hh / 2 + 2, Math.min(H - hh / 2 - 2, cy + o[1])), sc = n * 0.5;
    S.list.forEach(function (a) {
      if (a === i) return;
      var px = MAP.X(a), py = MAP.Y(a);
      if (px > x - 10 && px < x + w + 10 && py > y - hh / 2 - 10 && py < y + hh / 2 + 10) sc += 10;
    });
    taken.forEach(function (q) { if (x < q[0] + q[2] + 3 && x + w > q[0] - 3 && y - hh / 2 < q[1] + hh / 2 + 3 && y + hh / 2 > q[1] - hh / 2 - 3) sc += 40; });
    if (cx > x - 14 && cx < x + w + 14 && cy > y - hh / 2 - 14 && cy < y + hh / 2 + 14) sc += 30;
    if (sc < bs) { bs = sc; best = [Math.round(x), Math.round(y)]; }
  });
  taken.push([best[0], best[1], w]);
  g.textBaseline = 'middle'; g.fillStyle = 'rgba(5,3,15,.92)'; g.fillRect(best[0], best[1] - hh / 2, w, hh);
  g.strokeStyle = fg; g.lineWidth = 1; g.strokeRect(best[0] + .5, best[1] - hh / 2 + .5, w - 1, hh - 1);
  g.fillStyle = fg; g.fillText(text, best[0] + 6, best[1] + .5); g.restore();
}
function draw() {
  MAP.begin();
  var g = MAP.g, k, i, x, y, pts = MAP.pts(S.list), cur = Math.min(S.k, S.list.length - 1);
  // straight segments, so the line meets every ringed song in order (a smoothed ribbon cut corners and drew loops that touched none of them)
  if (pts.length > 1) {
    seg(g, pts, PAL.ice, 1.2, 0.3, [3, 5]);
    if (cur > 0) seg(g, pts.slice(0, cur + 1), PAL.ink, 2.4, 0.9);
  }
  S.list.forEach(function (a, n) {
    x = MAP.X(a); y = MAP.Y(a);
    // what you kept is yours, so ink: the family pebble inside a solid ink ring (mint and the star mean my press on every wall)
    if (S.st[n] === 1) { P.peb(g, a, x, y, 9, fcol(a)); g.save(); g.strokeStyle = PAL.ink; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 13, 0, 6.2832); g.stroke(); g.restore(); }
    // the same dim dot as the legend and the row of twelve, big enough to find where the line turns
    else if (S.st[n] === 2) P.glyph(g, 'dot', x, y, 6, '#5c5478');
    else if (n !== S.k) { P.peb(g, a, x, y, 3.5 + 3 * Math.log(1 + D.pl[a]) / Math.log(1 + D.pl[M.order[0]]), fcol(a)); g.save(); g.globalAlpha = 0.35; P.glyph(g, 'ring', x, y, 9, PAL.ink); g.restore(); }
  });
  if (!S.done && S.list.length) {
    i = S.list[S.k]; x = MAP.X(i); y = MAP.Y(i);
    P.peb(g, i, x, y, 10, fcol(i)); P.rings(g, x, y, PAL.ink, 22);
    if (S.phase === 'playing') WK.pulse(g, x, y, PAL.ink, 18);
  }
  // the name chips go on last, so no pebble, ring or pulse lands on their words; the current one on top
  k = S.k + 1;
  taken.length = 0;
  if (!S.done && S.list.length) label(S.list[S.k], (S.k + 1) + '/12 ' + D.n[S.list[S.k]], PAL.ink);
  if (!S.done && k < S.list.length && S.st[k] !== 1 && S.st[k] !== 2) label(S.list[k], 'next ' + D.n[S.list[k]], '#9a90b8');
}

// a tap takes the nearest upcoming song of the deal, not the nearest of all artists (too dense to hit on a phone).
// a click, not a pointerdown, so a finger that swipes across the map scrolls the page instead of jumping songs
function tap(e) {
  if (!MAP || S.done || S.held) return;
  var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, n, best = -1, bd = 28 * 28, dx, dy, d;
  for (n = S.k + 1; n < S.list.length; n++) { dx = MAP.X(S.list[n]) - x; dy = MAP.Y(S.list[n]) - y; d = dx * dx + dy * dy; if (d < bd) { bd = d; best = n; } }
  if (best < 0) return;
  var t = S.list[S.k]; S.list[S.k] = S.list[best]; S.list[best] = t; S.tok++; WK.stop(); WK.setSound(true); startClip(); reveal();
}
cv.addEventListener('click', tap);
var rt;
addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { MAP.resize(); draw(); }, 80); });
var hb = $('hold');
hb.addEventListener('pointerdown', function (e) { e.preventDefault(); try { hb.setPointerCapture(e.pointerId); } catch (x) {} press(); });
hb.addEventListener('pointerup', release); hb.addEventListener('pointercancel', release);
hb.addEventListener('contextmenu', function (e) { e.preventDefault(); });
// the top play pill and the front's autostart arrive as a plain click: play the song, or play it again once its clip is over; the pointer path is already 'playing' by then
hb.addEventListener('click', function () { if (D && S.phase !== 'playing' && !S.done && !S.held) { WK.setSound(true); startClip(); reveal(); } });
// space is the hold on every target, so a focused button never fires on it
function typing(t) { return t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName || '') || t.isContentEditable); }
addEventListener('keydown', function (e) {
  if (e.code !== 'Space' || typing(e.target)) return;
  e.preventDefault(); var a = document.activeElement; if (a && a !== hb && a !== document.body && a.blur) a.blur();
  if (!e.repeat) press();
}, true);
addEventListener('keyup', function (e) { if (e.code === 'Space' && !typing(e.target)) { e.preventDefault(); release(); } }, true);
hb.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press(); } });
hb.addEventListener('keyup', function (e) { if (e.key === 'Enter') release(); });
$('again').addEventListener('click', deal);
$('sk').addEventListener('click', skip);
// the pill can turn the sound on or off: the words under the button follow it
var gp = document.getElementById('wk-go'); if (gp) gp.addEventListener('click', function () { setTimeout(function () { if (D) render(); }, 120); });

Promise.all([WK.boot(), WK.pv()]).then(function (a) {
  D = a[0].D; M = a[0].M; PV = a[1];
  MAP = new WK.Map($('map'), cv, D, M, { dim: 0.5, tapTag: true }); MAP.resize(); deal();
}).catch(function () { $('say').textContent = 'the data did not load. reload the page.'; });
})();
