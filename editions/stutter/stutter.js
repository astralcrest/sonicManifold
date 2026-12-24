(function () {
'use strict';
var $ = WK.$, P = WK.P, PAL = P.PAL;
var CLIP = 1500, N = 100;
var KIND = { press: { col: PAL.mint, txt: PAL.mint, gly: 'star', lab: 'my press', say: 'i pressed play on this one.' }, queue: { col: PAL.violet, txt: '#a48cf0', gly: 'ring', lab: 'auto-play', say: 'auto-play picked this one.' }, shuffle: { col: PAL.amber, txt: PAL.amber, gly: 'diamond', lab: 'shuffle', say: 'shuffle picked this one.' } };
var NOW0 = '1.5 s of each play, in order, until the end or until you pause.', IDLE = '<b class="idle">nothing playing yet</b>';
var cv = $('cv'), g = cv.getContext('2d'), box = $('map');
var D0 = null, plays = [], names = null, FAM = null, FI = null, PV = null, fchg = 0, AU = new Audio(), PRE = new Audio(), idx = 0, held = false, shown = false, timer = null, W = 0, Ht = 0, dpr = 1;
AU.preload = 'auto'; AU.volume = 0.3; PRE.preload = 'auto'; PRE.volume = 0;

function resize() {
  dpr = Math.min(3, window.devicePixelRatio || 1); W = Math.max(200, box.clientWidth); Ht = Math.max(200, box.clientHeight);
  cv.width = Math.round(W * dpr); cv.height = Math.round(Ht * dpr); cv.style.width = W + 'px'; cv.style.height = Ht + 'px';
  draw();
}
function draw() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.fillStyle = PAL.night; g.fillRect(0, 0, W, Ht);
  if (!plays.length) return;
  var fin = idx >= N && !held, G0 = geoms(), cx = G0.cx, cy = G0.cy, R = G0.R, r0 = Math.max(5, R * 0.052), k, a, x, y, p, kd, on;
  for (k = 0; k < plays.length; k++) {
    p = plays[k]; kd = KIND[p.src]; a = -Math.PI / 2 + k * 6.2832 / plays.length; x = cx + Math.cos(a) * R; y = cy + Math.sin(a) * R;
    on = !fin && shown && k === idx;
    // the whole ring sits in its colors from the first second; the playhead walks it
    if (on) { P.peb(g, p.i, x, y, r0 * 1.7 * sz(p), kd.col); P.glyph(g, kd.gly, x, y, r0 * 2.2, PAL.night); g.save(); g.strokeStyle = kd.col; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r0 * 2.5, 0, 6.2832); g.stroke(); g.restore(); }
    else P.peb(g, p.i, x, y, r0 * sz(p), kd.col);
    var fx = cx + Math.cos(a) * R * 0.84, fy = cy + Math.sin(a) * R * 0.84, fc = WK.FAMC[FAM[FI[p.i]]] || '#3a3158';
    g.fillStyle = fc; g.beginPath(); g.arc(fx, fy, on ? r0 * 0.7 : r0 * 0.42, 0, 6.2832); g.fill();
    if (k > 0 && p.e !== plays[k - 1].e) { var sa = a - 3.1416 / plays.length; g.save(); g.strokeStyle = PAL.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.cos(sa) * (R + r0 * 1.6), cy + Math.sin(sa) * (R + r0 * 1.6)); g.lineTo(cx + Math.cos(sa) * (R + r0 * 3), cy + Math.sin(sa) * (R + r0 * 3)); g.stroke(); g.restore(); }
    if (k > 0 && p.e === plays[k - 1].e && FI[p.i] !== FI[plays[k - 1].i]) { var pa = -Math.PI / 2 + (k - 1) * 6.2832 / plays.length; g.save(); g.strokeStyle = fc; g.lineWidth = 1.2; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(cx + Math.cos(pa) * R * 0.84, cy + Math.sin(pa) * R * 0.84); g.lineTo(fx, fy); g.stroke(); g.restore(); }
  }
  var cur = plays[Math.min(plays.length - 1, idx)];
  g.textAlign = 'center';
  if (!fin && shown) {
    var kd2 = KIND[cur.src], sm = W < 500, y0 = sm ? cy - 2 : cy + R * 0.2;
    P.glyph(g, kd2.gly, cx, cy - (sm ? 26 : 18), sm ? 12 : Math.min(34, R * 0.2), kd2.col);
    // who began it is the answer this wall gives, so it is the largest word in the center
    g.fillStyle = kd2.txt; g.font = '600 ' + (sm ? 20 : 26) + 'px "Instrument Sans", sans-serif'; g.fillText(kd2.lab, cx, y0);
    g.fillStyle = PAL.ink; g.font = '500 ' + (sm ? 15 : 18) + 'px "Instrument Sans", sans-serif'; g.fillText(trim(names[cur.i] || '', 22), cx, y0 + (sm ? 18 : 28));
    g.font = '500 ' + (sm ? 13 : 14) + 'px "IBM Plex Mono", monospace'; g.fillStyle = 'rgba(239,233,255,.75)'; g.fillText((idx + 1) + ' of ' + N, cx, y0 + (sm ? 34 : 50));
    if (!sm) { g.fillStyle = tint(WK.FAMC[FAM[FI[cur.i]]] || PAL.ink); g.fillText(FAM[FI[cur.i]] || '', cx, y0 + 68); }
    WK.pulse(g, cx + Math.cos(-Math.PI / 2 + idx * 6.2832 / plays.length) * R, cy + Math.sin(-Math.PI / 2 + idx * 6.2832 / plays.length) * R, kd2.col, r0 * 2.5);
  } else {
    g.fillStyle = PAL.ink; g.font = '500 ' + (W < 500 ? 15 : 18) + 'px "Instrument Sans", sans-serif'; g.fillText(fin ? 'that was all 100' : 'press play all 100', cx, fin ? cy - 18 : cy);
    if (fin) {
      // the end result stays on the ring, in the colors it counts, until the next press
      var c = tally(), segs = [[c.press + ' my press', KIND.press.txt], [c.queue + ' auto-play', KIND.queue.txt]].concat(c.shuffle ? [[c.shuffle + ' shuffle', KIND.shuffle.txt]] : []), gap = 16, tw = 0;
      var fs = W < 500 ? 18 : 24, meas = function () { tw = 0; g.font = '600 ' + fs + 'px "Instrument Sans", sans-serif'; segs.forEach(function (sg) { sg[2] = g.measureText(sg[0]).width; tw += sg[2]; }); tw += gap * (segs.length - 1); };
      g.textAlign = 'left'; meas();
      // the counts stay inside the inner ring on a short canvas
      if (tw > 1.3 * R) { fs = Math.max(12, Math.floor(fs * 1.3 * R / tw)); meas(); }
      var sx = cx - tw / 2; segs.forEach(function (sg) { g.fillStyle = sg[1]; g.fillText(sg[0], sx, cy + 14); sx += sg[2] + gap; }); g.textAlign = 'center';
    }
    g.fillStyle = 'rgba(239,233,255,.75)'; g.font = '500 ' + (W < 500 ? 13 : 14) + 'px "IBM Plex Mono", monospace'; g.fillText(fin ? 'press play to hear it again' : (W < 500 ? 'or tap a shape' : 'or tap any shape to start there'), cx, fin ? cy + 42 : cy + 24);
  }
}
var PM = 1;
function sz(p) { return 0.75 + 0.6 * Math.sqrt((D0.pl[p.i] || 0) / PM); }
var GC = null;
function geoms() {
  var cx = W / 2, cy = Ht / 2, R = Math.min(W, Ht) / 2 - (W < 500 ? 30 : 46), L = null;
  try { L = WK.legendRect(); } catch (e) {}
  if (L && L.width > 0 && L.top < Ht && W > 600) {
    var key = [W, Ht, L.left | 0, L.top | 0, L.right | 0, L.bottom | 0].join();
    if (GC && GC.key === key) return GC.g;
    var fit = function (x, y, r) { var nx = Math.max(L.left, Math.min(x, L.right)), ny = Math.max(L.top, Math.min(y, L.bottom)); return Math.hypot(nx - x, ny - y) >= r * 1.16 + 8; }, best = null, r, x, y, m;
    for (r = R; r >= Ht * 0.3 && !best; r -= 4) {
      m = r * 1.16 + 4;
      for (x = W - m; x >= m; x -= 8) { for (y = Ht - m; y >= m; y -= 8) { if (fit(x, y, r)) { var sc = Math.hypot(x - W / 2, y - Ht / 2); if (!best || sc < best.sc) best = { cx: x, cy: y, R: r, sc: sc }; } } }
    }
    var out = best ? { cx: best.cx, cy: best.cy, R: best.R } : { cx: Math.max(cx, W - R * 1.16 - 24), cy: cy, R: Ht * 0.3 };
    GC = { key: key, g: out }; return out;
  }
  return { cx: cx, cy: cy, R: R };
}
function nearest(x, y, lim) {
  var G = geoms(), best = -1, bd = lim * lim, k, a, dx, dy, d;
  for (k = 0; k < plays.length; k++) { a = -Math.PI / 2 + k * 6.2832 / plays.length; dx = G.cx + Math.cos(a) * G.R - x; dy = G.cy + Math.sin(a) * G.R - y; d = dx * dx + dy * dy; if (d < bd) { bd = d; best = k; } }
  return best;
}
function tint(c) { var m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return PAL.ink; var v = parseInt(m[1], 16), o = [v >> 16, (v >> 8) & 255, v & 255].map(function (x) { return Math.round(x + (255 - x) * 0.4); }); return 'rgb(' + o.join(',') + ')'; }
function trim(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }

function clipOf(i) { return PV && PV[i] ? PV[i][1] : null; }
function preload(k) { var p = plays[k]; if (p && clipOf(p.i) && PRE.src !== clipOf(p.i)) { try { PRE.src = clipOf(p.i); } catch (e) {} } }

function playAt() {
  clearTimeout(timer);
  if (!held) return;
  if (idx >= N) { held = false; end(); return; }
  var p = plays[idx], u = clipOf(p.i);
  var rep = 0, q = idx; while (q > 0 && plays[q - 1].i === p.i && plays[q - 1].e === p.e) { rep++; q--; }
  if (u) { if (PRE.src && PRE.src === u) { var t = AU; AU.pause(); AU = PRE; PRE = t; AU.volume = 0.3; PRE.volume = 0; WK.audio && WK.audio(AU); } else AU.src = u; var off = (rep * 4) % 24, seek = function () { AU.removeEventListener('loadedmetadata', seek); try { if (off) AU.currentTime = off; } catch (e) {} }; AU.addEventListener('loadedmetadata', seek); var pr = AU.play(); if (pr && pr.catch) pr.catch(function () {}); }
  else AU.pause();
  var kd = KIND[p.src], fm = FAM[FI[p.i]] || '', ns = idx > 0 && p.e !== plays[idx - 1].e, nf = !ns && idx > 0 && FI[p.i] !== FI[plays[idx - 1].i];
  shown = true;
  $('say').style.setProperty('--c', kd.txt);
  $('say').innerHTML = '<b>' + kd.say + '</b><span class="sg">' + (p.t ? '\u201c' + WK.esc(p.t) + '\u201d by ' : '') + WK.esc(names[p.i] || '') + '</span><small>play ' + (idx + 1) + ' of ' + N + ' \u00b7 <span style="color:' + (WK.FAMC[fm] || PAL.ink) + '">' + WK.esc(fm) + '</span>' + (ns ? ' \u00b7 a new sitting starts here' : nf ? ' \u00b7 a new family' : '') + (rep ? ' \u00b7 same artist again, so a later second of its clip' : '') + (u ? '' : ' \u00b7 no clip for this one') + '</small>';
  preload(idx + 1); draw(); counts();
  timer = setTimeout(function () { idx++; playAt(); }, CLIP); WK.live(draw);
}
function btn() { var b = $('hold'); b.classList.toggle('go', held); b.setAttribute('aria-pressed', held ? 'true' : 'false'); b.textContent = held ? 'pause' : (idx >= N ? 'play it again' : shown ? 'keep playing' : 'play all 100'); $('again').disabled = !shown && !held; WK.primary(b); }
function end() {
  AU.pause(); WK.still(); btn();
  var c = tally();
  $('say').style.removeProperty('--c');
  // the ring center and the big counters already state the split
  $('say').innerHTML = '<small>play it again starts at play 1. or tap a shape to start there.</small>';
  $('now').textContent = NOW0; $('tk').hidden = false; draw();
}
function press() {
  if (held || !plays.length) return;
  if (idx >= N) idx = 0;
  WK.setSound(true); held = true; btn(); $('now').textContent = NOW0; $('tk').hidden = true; playAt();
}
function release() {
  if (!held) return;
  held = false; clearTimeout(timer); AU.pause(); WK.still(); btn();
  $('now').textContent = 'paused at play ' + (idx + 1) + ' of ' + N + '. keep playing goes on from here.'; draw();
}
function toggle() { if (held) release(); else press(); }
function jump(k) {
  k = Math.max(0, Math.min(N - 1, k)); clearTimeout(timer); idx = k; WK.setSound(true);
  if (held) playAt(); else { held = true; btn(); $('now').textContent = NOW0; $('tk').hidden = true; playAt(); }
}
// next from a fresh ring or after the end starts at play 1; next on the last play ends the run and shows the counts
function step() {
  if (!shown || idx >= N) { jump(0); return; }
  if (idx < N - 1) { jump(idx + 1); return; }
  clearTimeout(timer); idx = N; held = false; end();
}
function tally() { var c = { press: 0, queue: 0, shuffle: 0 }; plays.forEach(function (p) { c[p.src]++; }); return c; }
function counts() {
  var c = tally();
  $('c-press').textContent = c.press; $('c-auto').textContent = c.queue; $('c-shuf').textContent = c.shuffle; $('c-shuf').parentNode.hidden = !c.shuffle;
  $('numlab').textContent = 'of these ' + plays.length + ' plays';
}

var hb = $('hold');
hb.addEventListener('click', toggle);
// the top play pill drives this button, so its stop also pauses the walk instead of leaving it running silent
WK.primary(hb);
$('next').addEventListener('click', step);
cv.addEventListener('click', function (e) {
  var r = cv.getBoundingClientRect(), k = nearest(e.clientX - r.left, e.clientY - r.top, 26);
  if (k >= 0) jump(k); else toggle();
});
var tip = document.createElement('div'); tip.className = 'wk-tip'; tip.hidden = true; tip.setAttribute('aria-hidden', 'true'); box.appendChild(tip);
cv.addEventListener('pointermove', function (e) {
  var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, k = nearest(x, y, 16);
  if (k < 0 || !plays.length) { tip.hidden = true; return; }
  var p = plays[k];
  tip.innerHTML = '<b>' + WK.esc(names[p.i] || '') + '</b> <i style="background:' + (WK.FAMC[FAM[FI[p.i]]] || '#6f6790') + '"></i>' + WK.esc(FAM[FI[p.i]] || '') + ' · ' + KIND[p.src].lab + ' · play ' + (k + 1);
  tip.hidden = false; var tw = tip.offsetWidth, lx = x + 12 + tw > W ? x - 12 - tw : x + 12;
  tip.style.left = Math.max(0, Math.min(W - tw, lx)) + 'px'; tip.style.top = Math.max(8, y - 34) + 'px';
});
['pointerleave', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { tip.hidden = true; }); }); addEventListener('blur', function () { tip.hidden = true; });
addEventListener('keydown', function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
  if (e.code === 'Space') { if (e.target && /BUTTON|SUMMARY/.test(e.target.tagName)) return; e.preventDefault(); if (!e.repeat) toggle(); }
  else if (e.key === 'ArrowRight' || e.key === 'n') { e.preventDefault(); step(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); if (idx > 0) jump(idx - 1); }
});
$('again').addEventListener('click', function () { release(); idx = 0; shown = false; btn(); $('now').textContent = NOW0; $('say').style.removeProperty('--c'); $('say').innerHTML = IDLE; $('tk').hidden = true; draw(); });
var rt;
addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(resize, 80); });

Promise.all([WK.j('../haunted/data/haunted.json'), WK.j('../loop/data/loop.json'), WK.pv()]).then(function (a) {
  var ev = a[0].ev, k, used = 0;
  D0 = a[1]; PM = Math.max.apply(null, D0.pl) || 1; names = a[1].n; FAM = a[1].fam; FI = a[1].f; PV = a[2];
  for (k = 0; k < ev.length && plays.length < N; k++) {
    used++;
    ev[k].p.forEach(function (p) { if (plays.length < N && KIND[p[2]]) plays.push({ i: p[0], src: p[2], t: p[1], e: k }); });
  }
  var rp = 0, st = 0, last = ev[used - 1].p.length, kept = plays.filter(function (p) { return p.e === used - 1; }).length;
  plays.forEach(function (p, k) { if (k && plays[k - 1].e === p.e) { st++; if (plays[k - 1].i === p.i) rp++; if (FI[plays[k - 1].i] !== FI[p.i]) fchg++; } });
  $('fp1').textContent = 'this ring is ' + plays.length + ' plays from ' + used + ' sittings in my log (a sitting = plays with no gap over 20 minutes), picked for long auto-play runs: at least half of each sitting is auto-play. each sitting is in the order it happened; the ' + used + ' are not in date order' + (kept < last ? ', and the last stops at play ' + N + ', ' + kept + ' of its ' + last + ' plays in' : '') + '. of the ' + st + ' steps inside a sitting, ' + rp + ' stay on the same artist (an album, or auto-play repeating it) and ' + fchg + ' cross into another family.';
  WK.legend({ items: ['press:outer mint = my press', 'auto:outer violet = auto-play'].concat(tally().shuffle ? ['shuffle:outer amber = shuffle'] : []), fams: { fam: D0.fam, f: D0.f, ids: plays.map(function (p) { return p.i; }) }, note: 'inner dot = family. tick = new sitting.' });
  document.addEventListener('wk:legend', function () { draw(); });
  counts(); resize();
}).catch(function (e) { $('say').innerHTML = '<b class="idle">the data did not load. reload the page.</b>'; });
})();
