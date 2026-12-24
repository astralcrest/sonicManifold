(function () {
'use strict';
var $ = WK.$, P = WK.P, PAL = P.PAL, D, M, MAP, LOOP, PV = null, ADJ = null;
var cv = $('cv');
var S = { hear: -1, a: null, b: null, drag: null, mid: -1, lastPlay: 0, steps: null, route: [], wk: -1, tok: 0 };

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
function path(a, b) {
  if (a === b) return [a];
  var A = adj(), par = new Int32Array(M.N).fill(-2), q = [a], h = 0, u, k, v, out = [];
  par[a] = -1;
  while (h < q.length) { u = q[h++]; for (k = 0; k < A[u].length; k++) { v = A[u][k]; if (par[v] === -2) { par[v] = u; if (v === b) { h = q.length; break; } q.push(v); } } }
  if (par[b] === -2) return [];
  for (v = b; v !== -1; v = par[v]) out.push(v);
  return out.reverse();
}
function fam(i) { return D.fam[D.f[i]]; }
function fcol(i) { return WK.FAMC[fam(i)] || PAL.ice; }
// the big answer (yes / no) and its question; before two spots, neither: the strip's you: line and the map caption say what to do
function setNum(t) { $('num').textContent = t == null ? '' : String(t); $('numlab').hidden = t == null; }
function soundHint() { return WK.sound() ? '' : ' sound is off. tap the button at the top to turn it on.'; }
// #say is its words (escaped html) plus the sound hint, so a press that turns sound on rewrites it
function setSay(t) { S.say = t; $('say').innerHTML = t ? t + WK.esc(soundHint()) : ''; }
function steps(n) { return n + (n === 1 ? ' step' : ' steps'); }
function famTag(i) { return '<span style="color:' + fcol(i) + '">' + WK.esc(fam(i)) + '</span>'; }
function nearest(x, y, needClip) {
  var best = -1, bd = 1e18, i, d;
  for (i = 0; i < M.N; i++) {
    if (needClip && PV && !PV[i]) continue;
    d = (D.xy[i][0] - x) * (D.xy[i][0] - x) + (D.xy[i][1] - y) * (D.xy[i][1] - y);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
function toMap(e) { var b = cv.getBoundingClientRect(); return [(e.clientX - b.left - MAP.ox) / MAP.scl, (e.clientY - b.top - MAP.oy) / MAP.scl]; }
function clamp(v) { return Math.max(0, Math.min(1000, v)); }
function hit(p) {
  var d = [S.a ? Math.hypot(S.a[0] - p[0], S.a[1] - p[1]) : 1e9, S.b ? Math.hypot(S.b[0] - p[0], S.b[1] - p[1]) : 1e9];
  var k = d[0] <= d[1] ? 'a' : 'b';
  return { k: k, d: d[k === 'a' ? 0 : 1] * MAP.scl };
}
function setPt(k, p) { S[k] = [clamp(p[0]), clamp(p[1])]; update(); }

// a mouse drags a spot. a finger only taps: a swipe scrolls the page and never moves a spot.
// with two spots down, a tap near one picks it up (ringed), the next tap puts it down there
var GRAB = 44;
function tapAt(p) {
  if (!S.a) { S.sel = null; setPt('a', p); return; }
  if (!S.b) { S.sel = null; setPt('b', p); return; }
  if (S.sel) { var k = S.sel; S.sel = null; setPt(k, p); return; }
  var h = hit(p);
  if (h.d <= GRAB) { S.sel = h.k; draw(); return; }
  S.miss = Date.now(); draw(); setTimeout(draw, 2100);
}
cv.addEventListener('pointerdown', function (e) {
  var p = toMap(e), h;
  if (e.pointerType !== 'mouse') { S.tp = { id: e.pointerId, x: e.clientX, y: e.clientY, p: p }; return; }
  e.preventDefault();
  if (!S.a || !S.b || S.sel) { tapAt(p); S.drag = { id: e.pointerId, k: !S.b ? 'a' : S.sel || hit(p).k }; S.sel = null; draw(); }
  else { h = hit(p); S.drag = { id: e.pointerId, k: h.k }; setPt(h.k, p); }
  try { cv.setPointerCapture(e.pointerId); } catch (x) {}
});
cv.addEventListener('pointermove', function (e) {
  if (S.tp && S.tp.id === e.pointerId) { if (Math.hypot(e.clientX - S.tp.x, e.clientY - S.tp.y) > 10) S.tp = null; return; }
  if (!S.drag || S.drag.id !== e.pointerId || !e.buttons) return;
  setPt(S.drag.k, toMap(e));
});
function up(e) {
  if (e.type === 'pointerup' && S.tp && S.tp.id === e.pointerId) tapAt(S.tp.p);
  if (S.tp && S.tp.id === e.pointerId) S.tp = null;
  if (S.drag && S.drag.id === e.pointerId) S.drag = null;
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

function update() {
  if (S.a && S.b) {
    var mx = (S.a[0] + S.b[0]) / 2, my = (S.a[1] + S.b[1]) / 2, m = nearest(mx, my, true);
    var na = nearest(S.a[0], S.a[1], false), nb = nearest(S.b[0], S.b[1], false);
    var sa = bfs(m, na), sb = bfs(m, nb), sd = bfs(na, nb);
    S.mx = mx; S.my = my; S.steps = [sa, sb, na, nb];
    var r1 = path(na, m), r2 = path(m, nb);
    S.route = r1.length && r2.length ? r1.concat(r2.slice(1)) : [];
    S.mi = S.route.indexOf(m);
    if (m !== S.mid) {
      if (S.wk >= 0) { S.tok++; WK.stop(); S.hear = -1; }
      S.mid = m; S.wk = -1;
      var now = Date.now();
      if (now - S.lastPlay > 2500) { S.lastPlay = now; playList([{ i: m, tag: 'mid' }], false); }
      // the throttle above can skip the last pick of a drag: once the pick holds still, play it if it is not the one heard
      clearTimeout(S.mt); S.mt = setTimeout(settle, 300);
    }
    var out = sa < 0 || sb < 0;
    S.vw = out || na === nb || sd < 0 ? '' : sa + sb === sd ? 'yes' : 'no';
    setNum(S.vw || null);
    setSay(out ? 'out of reach in the graph.' : '<b>' + WK.esc(D.n[m]) + '</b> is nearest halfway on the map.');
    $('vd').innerHTML = out ? '' : verdict(m, na, nb, sa, sb, sd);
  } else {
    setNum(null); S.route = []; S.vw = '';
    setSay(''); $('vd').innerHTML = '';
  }
  // the top play button follows the next thing to do: pick two spots, then walk the route
  var pk = S.a && S.b ? '#walk' : '#rnd';
  if (pk !== S.pk) { S.pk = pk; WK.primary(pk); }
  var two = !!(S.a && S.b); $('rnd').classList.toggle('prim', !two); $('walk').classList.toggle('prim', two); $('s2').hidden = !two; $('rs').style.display = S.a ? '' : 'none';
  $('lines').hidden = !(S.a && S.b);
  var rk = S.route.join(',');
  if (rk !== S.rk) { S.rk = rk; WK.famKey($('fams'), D, S.route); WK.legend({ fams: { fam: D.fam, f: D.f, ids: S.route } }); }
  draw();
}

// the takeaway for this one pair: is the halfway artist on a shortest route between the artists at your two spots
function verdict(m, na, nb, sa, sb, sd) {
  if (na === nb) return 'both spots stand for one artist. drag one away.';
  if (sd < 0) return '';
  return 'shortest way from spot 1 to spot 2: ' + steps(sd) + '. through ' + WK.esc(D.n[m]) + ': <span class="nw">' + sa + ' + ' + sb + ' = ' + steps(sa + sb) + '</span>.';
}
function settle() { if (S.a && S.b && S.mid >= 0 && S.wk < 0 && S.hear !== S.mid) { S.lastPlay = Date.now(); playList([{ i: S.mid, tag: 'mid' }], false); } }
function playList(list, walking) {
  var my = ++S.tok, last = -1;
  WK.play(list, function (k, info) {
    if (my !== S.tok) return;
    if (info) {
      last = k;
      var ri = walking ? parseInt(info.tag.slice(1), 10) : -1, line;
      S.wk = ri; S.hear = info.i;
      line = (walking ? 'stop ' + (ri + 1) + ' of ' + S.route.length + ': ' : 'halfway: ') + WK.esc(info.title) + ' by ' + WK.esc(D.n[info.i]) + ' (' + famTag(info.i) + ').';
      if (walking && ri > 0) {
        var pr = S.route[ri - 1];
        line += fam(pr) !== fam(info.i) ? ' family change from ' + famTag(pr) + '.' : ' same family as the last stop.';
      }
      $('now').innerHTML = line + (walking && ri < S.route.length - 1 ? ' next stop: ' + WK.esc(D.n[S.route[ri + 1]]) + '.' : '');
      WK.live(draw);
    } else {
      S.hear = -1; WK.still(); draw();
      // stopped from the top mid-route is not the end: say where it stopped, next stop goes on from there
      if (walking) $('now').textContent = last >= list.length - 1 ? 'end of the route. tap walk the route to hear it again.' : 'stopped at stop ' + (S.wk + 1) + ' of ' + S.route.length + '. next stop goes on from there.';
    }
  });
}
function walkFrom(from) {
  var list = [], r;
  clearTimeout(S.mt);
  if (!S.route.length) { $('now').textContent = 'place two spots first, or tap pick two spots for me.'; return; }
  for (r = from; r < S.route.length; r++) if (PV[S.route[r]]) list.push({ i: S.route[r], tag: 'r' + r });
  if (!list.length) { $('now').textContent = 'no more clips on this route. tap walk the route to start over.'; S.wk = -1; draw(); return; }
  S.lastPlay = Date.now(); playList(list, true);
}
function tagAt(g, x, y, text, col) {
  g.save(); g.font = '600 12px "IBM Plex Mono", monospace'; g.textBaseline = 'middle';
  var w = g.measureText(text).width + 10, h = 20, tx = Math.round(x + 14), ty = Math.round(y - 16);
  if (tx + w > MAP.W - 2) tx = Math.round(x - 14 - w); if (ty < 12) ty = Math.round(y + 18);
  g.fillStyle = PAL.night; g.fillRect(tx, ty - h / 2, w, h); g.strokeStyle = col; g.lineWidth = 1; g.strokeRect(tx + 0.5, ty - h / 2 + 0.5, w - 1, h - 1);
  g.fillStyle = col; g.fillText(text, tx + 5, ty + 0.5); g.restore();
}
function sp(k) { return [MAP.ox + S[k][0] * MAP.scl, MAP.oy + S[k][1] * MAP.scl]; }
function drawRoute(g) {
  var R = S.route, n = R.length, k, pts, cur = S.wk, i, x, y, r, mx = Math.log(1 + D.pl[M.order[0]]);
  if (n < 2) return;
  pts = MAP.pts(R);
  P.ribbon(g, pts, PAL.ice, PAL.ice, 1.6, cur >= 0 ? 0.28 : 0.55);
  if (cur > 0) P.ribbon(g, pts.slice(0, cur + 1), PAL.ink, PAL.ink, 3, 0.95);
  for (k = 0; k < n; k++) {
    i = R[k]; x = pts[k][0]; y = pts[k][1]; r = 4 + 5 * Math.log(1 + D.pl[i]) / mx;
    P.peb(g, i, x, y, r, fcol(i));
    if (!PV[i]) { g.save(); g.globalAlpha = 0.5; g.fillStyle = PAL.night; g.fillRect(x - 1, y - 1, 2, 2); g.restore(); }
  }
  if (cur >= 0 && cur < n) {
    P.rings(g, pts[cur][0], pts[cur][1], PAL.ink, 16);
    if (WK.playing()) WK.pulse(g, pts[cur][0], pts[cur][1], PAL.ink, 15);
  } else if (S.hear >= 0 && WK.playing() && S.hear === S.mid) WK.pulse(g, MAP.X(S.mid), MAP.Y(S.mid), PAL.ink, 16);
}
// your spot: a crosshair with its number, a mark nothing else on the map uses
function spot(g, x, y, n, on) {
  g.save();
  // picked up: a thick ring and an inverted number, until the next tap puts it down
  if (on) { g.lineWidth = 3; g.strokeStyle = PAL.ink; g.beginPath(); g.arc(x, y, 24, 0, 6.2832); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1; g.strokeStyle = g.fillStyle = PAL.ink; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x, y - 6); g.moveTo(x, y + 6); g.lineTo(x, y + 16); g.moveTo(x - 16, y); g.lineTo(x - 6, y); g.moveTo(x + 6, y); g.lineTo(x + 16, y); g.stroke();
  g.beginPath(); g.arc(x, y, 2.5, 0, 6.2832); g.fill();
  g.font = '600 13px "IBM Plex Mono", monospace'; g.textBaseline = 'middle'; g.textAlign = 'center';
  // the number sits up and to the left: the name chip under the pointer opens up and to the right
  var tx = x - 23 < 0 ? x + 7 : x - 23, ty = y - 25 < 0 ? y + 7 : y - 25;
  if (on) { tx = x - 23 < 0 ? x + 18 : x - 34; ty = y - 36 < 0 ? y + 18 : y - 36; }
  g.fillStyle = on ? PAL.ink : PAL.night; g.fillRect(tx, ty, 16, 18); g.fillStyle = on ? PAL.night : PAL.ink; g.fillText(n, tx + 8, ty + 9.5);
  g.restore();
}
// the line at the foot of the map (what to do, then the pair's answer) on its own dark box, so no shape sits under the words
function cap(g, t, col) {
  g.save(); g.font = '600 14px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  var w = Math.round(g.measureText(t).width + 24), x = Math.round(MAP.W / 2 - w / 2), y = Math.round(MAP.H - 22), L = WK.legendRect();
  if (L && x < L.right + 12 && x + w > L.left - 12 && y + 15 > L.top - 6) {
    var rx = Math.round(L.right + 12);
    if (rx + w <= MAP.W - 8) x = rx; else { x = Math.max(8, Math.min(x, MAP.W - w - 8)); y = Math.round(L.top - 24); }
  }
  g.textAlign = 'left';
  g.fillStyle = PAL.night; g.fillRect(x, y - 15, w, 30);
  g.strokeStyle = col; g.lineWidth = 1; g.strokeRect(x + 0.5, y - 14.5, w - 1, 29);
  g.fillStyle = col; g.fillText(t, x + 12, y + 0.5); g.restore();
}
function draw() {
  MAP.begin();
  var g = MAP.g, pa, pb, m, mp;
  if (S.a) pa = sp('a');
  if (S.b) pb = sp('b');
  if (S.a && S.b) {
    P.ribbon(g, [pa, pb], PAL.ice, PAL.ice, 1, 0.35, [2, 5]);
    drawRoute(g);
    mp = [MAP.ox + S.mx * MAP.scl, MAP.oy + S.my * MAP.scl];
    m = S.mid;
    if (m >= 0) {
      P.ribbon(g, [mp, [MAP.X(m), MAP.Y(m)]], PAL.ink, PAL.ink, 1, 0.6, [3, 4]);
      P.peb(g, m, MAP.X(m), MAP.Y(m), 7 + 6 * Math.log(1 + D.pl[m]) / Math.log(1 + D.pl[M.order[0]]), fcol(m));
      P.glyph(g, 'ring', MAP.X(m), MAP.Y(m), 16, PAL.ink);
    }
    P.glyph(g, 'dot', mp[0], mp[1], 5, PAL.ice);
  }
  if (pa) spot(g, pa[0], pa[1], '1', S.sel === 'a');
  if (pb) spot(g, pb[0], pb[1], '2', S.sel === 'b');
  // the pair's answer stays on the picture too, so it is in view at any scroll
  if (S.sel) cap(g, 'tap where spot ' + (S.sel === 'a' ? '1' : '2') + ' should go.', PAL.ink);
  else if (S.a && S.b && S.miss && Date.now() - S.miss < 2000) cap(g, 'tap near spot 1 or 2 to move it.', PAL.ink);
  else if (S.a && S.b && S.vw) cap(g, 'halfway in sound too? ' + S.vw + '.', PAL.ice);
  else if (!S.a || !S.b) cap(g, S.a ? 'now tap for spot 2.' : 'tap the map for spot 1.', PAL.ink);
  // names last, so no mark ever sits on a name
  if (S.a && S.b && m >= 0) tagAt(g, MAP.X(m), MAP.Y(m), D.n[m], PAL.ink);
  if (S.a && S.b && S.wk >= 0 && S.wk < S.route.length) MAP.tag(S.route[S.wk], (S.wk + 1) + '/' + S.route.length + ' ' + D.n[S.route[S.wk]], PAL.ink);
}

$('rs').addEventListener('click', function () { S.sel = null; S.tok++; S.route = []; S.wk = -1; WK.stop(); S.a = S.b = null; S.mid = -1; S.steps = null; S.hear = -1; $('now').textContent = ''; update(); });
$('walk').addEventListener('click', function () { walkFrom(0); });
$('nxt').addEventListener('click', function () { walkFrom(S.wk < 0 ? 0 : S.wk + 1); });
$('again').addEventListener('click', function () { if (!(S.a && S.b)) { $('now').textContent = 'place two spots first.'; return; } S.mid = -1; S.lastPlay = 0; update(); });
$('rnd').addEventListener('click', function () {
  var pool = M.order.slice(0, 300).filter(function (i) { return PV[i]; }), a = pool[Math.floor(Math.random() * pool.length)], b, t = 0;
  do { b = pool[Math.floor(Math.random() * pool.length)]; t++; } while ((b === a || Math.hypot(D.xy[a][0] - D.xy[b][0], D.xy[a][1] - D.xy[b][1]) < 250) && t < 60);
  S.sel = null; S.tok++; S.a = D.xy[a].slice(); S.b = D.xy[b].slice(); S.mid = -1; S.lastPlay = 0; S.wk = -1; update();
});
addEventListener('keydown', function (e) { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) return; if (e.key === 'n') walkFrom(S.wk < 0 ? 0 : S.wk + 1); else if (e.key === 'r') $('rnd').click(); });
var rt;
addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { MAP.resize(); draw(); }, 80); });
Promise.all([WK.boot(), WK.pv()]).then(function (a) {
  D = a[0].D; M = a[0].M; LOOP = a[0].LOOP; PV = a[1];
  MAP = new WK.Map($('map'), cv, D, M, { dim: 0.6, tapTag: false, hover: matchMedia("(hover:hover)").matches }); MAP.resize();
  WK.legend({ note: 'color = genre family. bigger = more plays.', items: ['alike', { label: '1 and 2 = your two spots', svg: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M10 1V6M10 14V19M1 10H6M14 10H19" stroke="#efe9ff" stroke-width="2" stroke-linecap="round"/></svg>' }, { label: 'ringed = halfway artist, plays first', svg: '<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="7" fill="none" stroke="#efe9ff" stroke-width="2"/></svg>' }, { label: 'ice line = the route, neighbor to neighbor', svg: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M2 16L8 9L13 12L18 4" fill="none" stroke="#bcd3ff" stroke-width="1.8"/></svg>' }] });
  var lg = $('map').querySelector('.wk-leg'); if (lg) lg.addEventListener('toggle', function () { draw(); });
  update();
}).catch(function () { S.say = ''; $('say').textContent = 'the data did not load. reload the page.'; });
// the top play button, a tap on the map, or any button here can turn sound on: rewrite the hint after the press lands
document.addEventListener('click', function () { setTimeout(function () { if (S.say) setSay(S.say); }, 0); }, true);
addEventListener('message', function (e) { if (e.data && e.data.sm === 'front') setTimeout(function () { if (S.say) setSay(S.say); }, 0); });
})();
