(function () {
'use strict';
var $ = WK.$, P = WK.P, PAL = P.PAL, D, M, MAP, cv = $('cv'), ADJ = [];
var S = { line: [], drag: false, id: null, fx: 0, fy: 0, short: null, mach: false, goal: null, seed: 20261106, walk: null, wk: -1, rs: null, moved: false, prev: null };

function buildAdj() {
  var N = D.n.length, i, k, j;
  for (i = 0; i < N; i++) ADJ.push([]);
  for (i = 0; i < N; i++) for (k = 0; k < D.nn[i].length; k++) {
    j = D.nn[i][k]; if (j < 0 || j === i) continue;
    if (ADJ[i].indexOf(j) < 0) ADJ[i].push(j);
    if (ADJ[j].indexOf(i) < 0) ADJ[j].push(i);
  }
}
function bfs(a, b) {
  var prev = new Int32Array(ADJ.length).fill(-2), q = [a], h = 0, i, k, j;
  prev[a] = -1;
  while (h < q.length) {
    i = q[h++]; if (i === b) break;
    for (k = 0; k < ADJ[i].length; k++) { j = ADJ[i][k]; if (prev[j] === -2) { prev[j] = i; q.push(j); } }
  }
  if (prev[b] === -2) return null;
  var p = []; for (i = b; i !== -1; i = prev[i]) p.push(i);
  return p.reverse();
}
function levels(a, maxd) {
  var d = new Int16Array(ADJ.length).fill(-1), q = [a], h = 0, i, k, j; d[a] = 0;
  while (h < q.length) { i = q[h++]; if (d[i] >= maxd) continue; for (k = 0; k < ADJ[i].length; k++) { j = ADJ[i][k]; if (d[j] < 0) { d[j] = d[i] + 1; q.push(j); } } }
  return d;
}
function nearest(x, y, rad) {
  var best = -1, bd = rad * rad, i, dx, dy, d;
  for (i = 0; i < D.n.length; i++) { dx = MAP.X(i) - x; dy = MAP.Y(i) - y; d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
  return best;
}
function local(e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }

var STRIP = 30;
function inStrip(e) { return e.pointerType === 'touch' && e.clientX > cv.getBoundingClientRect().right - STRIP; }
cv.addEventListener('pointerdown', function (e) {
  if (S.drag) return;
  if (inStrip(e)) { S.scr = true; S.sy = e.clientY; try { cv.setPointerCapture(e.pointerId); } catch (x) {} return; }
  var l = local(e), i = nearest(l[0], l[1], e.pointerType === 'touch' ? 34 : 22);
  S.prev = S.line.length >= 2 ? { line: S.line, short: S.short, mach: S.mach } : null;
  if (i < 0) { WK.hint($('map'), 'start on a dot: press close to one.', { x: l[0], y: l[1] }); $('say').textContent = 'start on a dot: press close to one.'; return; }
  S.drag = true; S.id = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  // the score stays up through a tap; it clears only once the finger crosses a second artist
  S.line = [i]; S.short = null; S.mach = false; S.walk = null; S.wk = -1; S.moved = false; S.fx = l[0]; S.fy = l[1]; WK.stop(); WK.still(); hearLabel(); draw(); e.preventDefault();
});
cv.addEventListener('pointermove', function (e) {
  if (S.scr) { scrollBy(0, S.sy - e.clientY); S.sy = e.clientY; return; }
  if (!S.drag || e.pointerId !== S.id) return;
  var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null, k, l, x0, y0, d, st, t, i, ch = false;
  if (!evs || !evs.length) evs = [e];
  for (k = 0; k < evs.length; k++) {
    l = local(evs[k]); x0 = S.fx; y0 = S.fy; d = Math.hypot(l[0] - x0, l[1] - y0); st = Math.max(1, Math.ceil(d / 6));
    // walk the segment so a fast swipe still crosses every artist it passed
    for (t = 1; t <= st; t++) {
      i = nearest(x0 + (l[0] - x0) * t / st, y0 + (l[1] - y0) * t / st, 16);
      if (i >= 0 && i !== S.line[S.line.length - 1]) { S.line.push(i); S.moved = true; ch = true; }
    }
    S.fx = l[0]; S.fy = l[1];
  }
  if (ch) out();
  draw();
});
function up(e) {
  if (S.scr) { S.scr = false; return; }
  if (!S.drag || e.pointerId !== S.id) return;
  S.drag = false;
  if (S.moved && e.type === 'pointerup') { var le = local(e), ie = nearest(le[0], le[1], e.pointerType === 'touch' ? 34 : 22); if (ie >= 0 && ie !== S.line[S.line.length - 1]) S.line.push(ie); }
  if (S.line.length >= 2) { S.short = bfs(S.line[0], S.line[S.line.length - 1]); hearLabel(); out(); draw(); show(); return; }
  else if (S.line.length === 1 && !S.moved) {
    var one = S.line[0], pv = S.prev, at;
    if (pv) { S.line = pv.line; S.short = pv.short; S.mach = pv.mach; }
    else S.line = [];
    at = pv ? pv.line.indexOf(one) : -1;
    if (at >= 0) { hearLabel(); out(); draw(); walk('mine', at); return; }
    at = pv && pv.short ? pv.short.indexOf(one) : -1;
    if (at >= 0) { hearLabel(); out(); draw(); walk('short', at); return; }
    S.walk = null; S.wk = -1; WK.setSound(true);
    WK.play([{ i: one, tag: 'tap' }], function (k, info) { if (info) $('now').textContent = 'hearing ' + info.title + ' by ' + D.n[one] + ', ' + D.fam[D.f[one]] + '. drag from it to draw a line.'; });
  }
  hearLabel(); out(); draw();
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

function fams() {
  var on = S.line.length > 1 ? S.line.concat(S.short || []) : D.fam.map(function (_, f) { return D.f.indexOf(f); });
  WK.legend({ fams: S.line.length > 1 ? { fam: D.fam, f: D.f, ids: on } : { fam: D.fam, f: D.f }, note: 'dot color = genre family' });
}
var TK0 = 'the short way is the fewest hops. draw a line to see if it is also the shortest on the map.';
function out() {
  var n = S.line.length - 1, vd = $('vd'), tk = $('tk');
  fams(); tk.textContent = TK0;
  if (S.drag || n < 1) {
    $('num').innerHTML = '<span class="c">' + (S.drag ? 'drawing your line' : 'draw a line first') + '</span>'; vd.hidden = true;
    $('say').textContent = S.drag ? 'crossing artists: ' + Math.max(0, n) + ' so far.' : S.goal ? 'drag from ' + D.n[S.goal[0]] + ' to ' + D.n[S.goal[1]] + ', the two rings.' : 'drag from one dot to another.';
    return;
  }
  var who = S.mach ? '<span class="m">the line drawn for you</span>' : '<span class="m">your line</span>';
  if (!S.short) { $('num').innerHTML = '<span class="n m">' + n + '<small>artists crossed</small></span>'; vd.innerHTML = 'these two have no path through the links.'; vd.hidden = false; $('say').textContent = 'your line crossed ' + n + ' artists.'; return; }
  // both lines in one unit: length on the map (data units, the map is 100 wide), so the screen size never changes the score
  var a = mlen(S.line), s = mlen(S.short), p = Math.round(100 * (a - s) / s), same = S.line.join() === S.short.join();
  $('num').innerHTML = '<span class="n m">' + Math.round(a) + '<small>' + (S.mach ? 'line drawn for you' : 'your line') + '</small></span><span class="n i">' + Math.round(s) + '<small>the short way</small></span>';
  vd.innerHTML = p === 0 ? (same && !S.mach ? 'you found <span class="i">the short way</span>.' : who + ' is the same length as <span class="i">the short way</span>.') :
    who + ' is ' + Math.abs(p) + ' percent ' + (p > 0 ? 'longer than <span class="i">the short way</span>, measured on the map.' : 'shorter than <span class="i">the short way</span>, measured on the map. <span class="i">the fewest hops</span> do not run straight.');
  tk.textContent = p === 0 ? 'same length here. the fewest hops are not always the shortest, and not always longer either.' : p < 0 ? 'your line beat the short way. the fewest hops bend on the map, so they are not always the shortest.' : 'the short way is shorter here. it is the fewest hops, not always the shortest line.';
  vd.hidden = false;
  $('say').textContent = 'now hear both lines below, or tap any stop on a line.';
}
function mlen(p) { var L = 0, k; for (k = 1; k < p.length; k++) L += Math.hypot(D.xy[p[k]][0] - D.xy[p[k - 1]][0], D.xy[p[k]][1] - D.xy[p[k - 1]][1]); return L / 10; }

function pt(i) { return [MAP.X(i), MAP.Y(i)]; }
function famCol(i) { return WK.FAMC[D.fam[D.f[i]]] || PAL.ice; }
function fam(g, i, p, small) {
  var r = Math.max(3.5, Math.min(small ? 9 : 11, 2.5 + Math.log(1 + D.pl[i]) * 0.9));
  g.save(); g.globalAlpha = 0.7; P.peb(g, i, p[0], p[1], r + 2, famCol(i)); g.restore();
}
function draw() {
  MAP.begin();
  var g = MAP.g, small = MAP.W < 500, k, pts, wat = S.walk && S.wk >= 0 ? (S.walk === 'mine' ? S.line : S.short)[S.wk] : -1;
  // one chip per star: the goal chips give way to the line's end chips, and an end chip gives way to the walk's chip
  if (S.goal) {
    P.glyph(g, 'ring', pt(S.goal[0])[0], pt(S.goal[0])[1], 11, PAL.ink); if (!S.short) MAP.tag(S.goal[0], 'from ' + D.n[S.goal[0]], PAL.ink, PAL.night);
    P.glyph(g, 'ring', pt(S.goal[1])[0], pt(S.goal[1])[1], 11, PAL.ink); if (!S.short) MAP.tag(S.goal[1], 'to ' + D.n[S.goal[1]], PAL.ink, PAL.night);
  }
  if (S.line.length > 1) {
    pts = S.line.map(pt);
    P.ribbon(g, pts, PAL.mint, PAL.mint, small ? 2.4 : 3.2, S.walk && S.wk >= 0 ? 0.4 : 0.9);
    for (k = 0; k < pts.length; k++) { fam(g, S.line[k], pts[k], small); P.glyph(g, 'star', pts[k][0], pts[k][1], small ? 4 : 5, PAL.mint); }
  } else if (S.line.length === 1) P.glyph(g, 'star', pt(S.line[0])[0], pt(S.line[0])[1], 8, PAL.mint);
  if (S.drag && S.line.length) { var l = pt(S.line[S.line.length - 1]); P.ribbon(g, [l, [S.fx, S.fy]], PAL.mint, PAL.mint, 1, 0.5, [3, 5]); }
  if (S.short) {
    pts = S.short.map(pt);
    P.ribbon(g, pts, PAL.ice, PAL.ice, small ? 1.6 : 2.2, S.walk && S.wk >= 0 ? 0.4 : 0.95);
    for (k = 0; k < pts.length; k++) { fam(g, S.short[k], pts[k], small); P.glyph(g, 'dot', pts[k][0], pts[k][1], small ? 5 : 6.5, PAL.ice); }
    var a = S.line[0], b = S.line[S.line.length - 1];
    if (a !== wat) MAP.tag(a, D.n[a], PAL.mint, PAL.night); if (b !== wat) MAP.tag(b, D.n[b], PAL.mint, PAL.night);
  }
  if (S.walk && S.wk >= 0) {
    var path = S.walk === 'mine' ? S.line : S.short, col = S.walk === 'mine' ? PAL.mint : PAL.ice, w = pt(path[S.wk]);
    pts = path.slice(0, S.wk + 1).map(pt);
    if (pts.length > 1) P.ribbon(g, pts, col, PAL.ink, small ? 3.2 : 4.2, 1);
    P.rings(g, w[0], w[1], col, 16); WK.pulse(g, w[0], w[1], col, 16);
    pts = path.slice(S.wk + 1).map(pt); pts.unshift(w); if (pts.length > 1) P.ribbon(g, pts, col, col, 1.2, 0.35, [3, 5]);
    MAP.tag(path[S.wk], (S.wk ? 'stop ' + S.wk + ' of ' + (path.length - 1) : 'start') + ': ' + D.n[path[S.wk]], col, PAL.night);
  }
}

var NOW0 = $('now').textContent;
$('clear').addEventListener('click', function () { S.line = []; S.short = null; S.walk = null; S.wk = -1; S.drag = false; S.prev = null; WK.stop(); WK.still(); $('now').textContent = NOW0; hearLabel(); out(); draw(); });
$('pair').addEventListener('click', function () {
  var r = LOOPRNG(S.seed), a, d, c, tries = 0, i, list;
  S.seed = (S.seed * 1103515245 + 12345) >>> 0;
  var top = M.order.slice(0, 300);
  while (tries++ < 60) {
    a = top[(r() * top.length) | 0]; d = levels(a, 12); list = [];
    for (i = 0; i < top.length; i++) if (d[top[i]] >= 7 && d[top[i]] <= 10) list.push(top[i]);
    if (list.length) { c = list[(r() * list.length) | 0]; S.goal = [a, c]; break; }
  }
  S.line = []; S.short = null; S.walk = null; S.wk = -1; S.prev = null; WK.stop(); WK.still(); $('now').textContent = NOW0; hearLabel(); out(); draw();
  if (S.goal) cv.setAttribute('aria-label', 'my sound map. two artists are ringed: ' + D.n[S.goal[0]] + ' and ' + D.n[S.goal[1]] + '. drag a finger from one to the other and the line lands on the artists you cross, drawn as a mint ribbon. the fewest-hops path draws beside it in ice blue. keys: d draws it for you, n goes to the next stop.');
});
var LOOPRNG;
function hearLabel() {
  var on = WK.playing(), can = S.line.length >= 2;
  $('wm').disabled = !can; $('ws').disabled = !(can && S.short); $('go').disabled = !can;
  $('wm').setAttribute('aria-pressed', on && S.walk === 'mine' ? 'true' : 'false'); $('ws').setAttribute('aria-pressed', on && S.walk === 'short' ? 'true' : 'false');
  // "stops", not "hops": a hop is one of the six nearest links, and a drawn line's steps are not links
  $('wm').textContent = on && S.walk === 'mine' ? 'stop the walk' : 'walk your line' + (can ? ' (' + (S.line.length - 1) + ' stops)' : '');
  $('ws').textContent = on && S.walk === 'short' ? 'stop the walk' : 'walk the short way' + (can && S.short ? ' (' + (S.short.length - 1) + ' stops)' : '');
  $('draw').disabled = !S.goal;
  $('cwm').textContent = can ? 'hear each stop on your line.' : 'draw a line first.';
  $('cws').textContent = can && S.short ? 'hear the fewest-hops line.' : 'draw a line first.';
  $('cgo').textContent = can ? 'the next stop on the line you walked. key n.' : 'draw a line first.';
  // the strip's play button names what it will do now: the short walk once a line exists
  WK.primary(can ? (S.short ? $('ws') : $('wm')) : S.goal ? $('draw') : null, { label: can ? (S.short ? 'hear the short way' : 'hear your line') : 'draw it for me' });
}
function walk(which, from) {
  if (from == null && WK.playing() && S.walk === which) { WK.stop(); return; }
  var path = which === 'mine' ? S.line : S.short; if (!path || path.length < 2) { $('now').textContent = 'draw a line between the two rings first.'; return; }
  from = Math.max(0, Math.min(path.length - 1, from || 0)); S.walk = which; S.wk = from; WK.setSound(true); out();
  WK.play(path.slice(from).map(function (i) { return { i: i, tag: which }; }), function (k, info) {
    if (info) {
      var at = from + k, pi = path[at], pr = at > 0 ? path[at - 1] : -1, m, E = WK.esc;
      S.wk = at;
      m = '<b class="' + (which === 'mine' ? 'm">' + (S.mach ? 'the line drawn for you' : 'your line') : 'i">the short way') + ', ' + (at ? 'stop ' + at + ' of ' + (path.length - 1) : 'the start') + '</b>: ' + E(D.n[pi]) + ', ' + E(D.fam[D.f[pi]]);
      if (pr >= 0 && D.f[pr] !== D.f[pi]) m += ', a change from ' + E(D.fam[D.f[pr]]);
      m += '. hearing ' + E(info.title + WK.again(info)) + (at + 1 < path.length ? '. next: ' + E(D.n[path[at + 1]]) + '.' : '. the end.');
      $('now').innerHTML = m; WK.live(draw);
    } else {
      // stop reports twice (the walk button, then the strip's stop): only the first one writes, so the message stays
      WK.still();
      if (S.wk >= 0 && S.walk) {
        S.rs = { p: path, k: S.wk };
        $('now').textContent = S.wk >= path.length - 1 ? 'the walk ended. walk it again, or walk the other line.' : 'the walk stopped. next stop goes on from here.';
      }
      S.wk = -1; draw();
    }
    hearLabel();
  });
  hearLabel(); draw();
}
function nextStop() {
  if (S.line.length < 2) return;
  // after a stop, next stop goes on from where that walk stopped (a new line is a new array, so an old place never carries over)
  var which = S.walk || 'mine', path = which === 'mine' ? S.line : S.short, at = S.wk >= 0 ? S.wk + 1 : S.rs && S.rs.p === path ? S.rs.k + 1 : 0;
  if (at >= path.length) { $('now').textContent = 'that was the last stop. press a walk to hear it again.'; return; }
  walk(which, at);
}
function drawForMe() {
  if (!S.goal) return;
  var a = pt(S.goal[0]), b = pt(S.goal[1]), n = 80, k, i, line = [S.goal[0]], x, y;
  // the catch radius is in map units, so the machine crosses the same stars on every screen
  for (k = 1; k <= n; k++) { x = a[0] + (b[0] - a[0]) * k / n; y = a[1] + (b[1] - a[1]) * k / n; i = nearest(x, y, 30 * MAP.scl); if (i >= 0 && i !== line[line.length - 1]) line.push(i); }
  if (line[line.length - 1] !== S.goal[1]) line.push(S.goal[1]);
  WK.stop(); WK.still(); S.line = line; S.short = bfs(line[0], line[line.length - 1]); S.mach = true; S.walk = null; S.wk = -1; S.prev = null; hearLabel(); out(); draw(); show();
}
// a fresh score must be in sight: nudge the page (the map stays pinned)
function show() {
  var k = $('num').parentNode, kr = k.getBoundingClientRect(), mo = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', mr, nh;
  nh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nh')) || 52;
  if (innerWidth > 900) { if (kr.bottom > innerHeight - 8) scrollBy({ top: kr.bottom - innerHeight + 16, behavior: mo }); return; }
  mr = $('map').getBoundingClientRect();
  if (kr.top >= mr.bottom - 1 && kr.bottom <= innerHeight) return;
  scrollBy({ top: kr.top - (nh + mr.height + 12), behavior: mo });
}
// the strip's ▶ promises sound: when its press drew the line, walk the short way straight after
var goB = document.getElementById('wk-go');
if (goB) goB.addEventListener('click', function () { if (S.line.length >= 2 && S.short && !S.walk) walk('short'); });
$('wm').addEventListener('click', function () { walk('mine'); });
$('ws').addEventListener('click', function () { walk('short'); });
$('go').addEventListener('click', nextStop);
$('draw').addEventListener('click', drawForMe);
document.addEventListener('keydown', function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'n') nextStop(); else if (e.key === 'd') drawForMe();
});
var rt;
addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { MAP.resize(); draw(); }, 80); });

WK.boot().then(function (b) {
  D = b.D; M = b.M; LOOPRNG = b.LOOP.rng; buildAdj();
  MAP = new WK.Map($('map'), cv, D, M, { dim: 0.55 }); MAP.resize();
  $('pair').click(); hearLabel();
  WK.legend({ fams: { fam: D.fam, f: D.f }, note: 'dot color = genre family' });
  $('meta').textContent = 'data: ' + D.n.length + ' artists, each linked to the six that sound nearest.';
}).catch(function () { $('say').textContent = 'the data did not load. reload the page.'; });
})();
