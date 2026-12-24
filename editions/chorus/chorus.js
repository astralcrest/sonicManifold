(function () {
'use strict';
var $ = WK.$, P = WK.P, PAL = P.PAL, KEY = 'sm_chorus', MAXM = 5;
var cv = $('cv'), box = $('map'), D = null, map = null, mine = [], store = [], cur = -1, nowI = null;
// res: what the last press did ('add' | 'clear'), kept on screen until the next tap; lastT: the set just added, drawn bold
var res = null, lastT = null, ovl = 0, tapped = false;
var ROOM = PAL.ink;

function today() { var d = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
function load() {
  var o = null;
  try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  var N = D.n.length;
  if (!o || o.day !== today() || !Array.isArray(o.picks)) { o = { day: today(), picks: [] }; save(o); }
  return o.picks.filter(function (p) { return Array.isArray(p) && p[0] >= 0 && p[0] < N && p[0] % 1 === 0; });
}
function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
function hands() {
  var hs = [], last = null;
  store.forEach(function (p) { if (last === null || p[1] !== last) { hs.push([]); last = p[1]; } hs[hs.length - 1].push(p[0]); });
  return hs;
}
function allPts() { return store.map(function (p) { return p[0]; }).concat(mine); }

function X(i) { return map.X(i); }
function Y(i) { return map.Y(i); }

function chip(i, text, col) {
  // below the star, so the hover name tip (drawn above the pointer) never sits on it
  var g = map.g, x = X(i) + 12, y = Y(i) + 16;
  g.save(); g.font = '600 14px "IBM Plex Mono", monospace'; g.textBaseline = 'middle';
  var w = g.measureText(text).width + 12;
  if (x + w > map.W - 2) x = X(i) - 12 - w; if (y > map.H - 11) y = Y(i) - 14; if (x < 2) x = 2;
  x = Math.round(x); y = Math.round(y);
  g.fillStyle = PAL.night; g.fillRect(x, y - 12, w, 24); g.strokeStyle = col; g.lineWidth = 1; g.strokeRect(x + 0.5, y - 11.5, w - 1, 23);
  g.fillStyle = col; g.fillText(text, x + 6, y + 0.5); g.restore();
}
// straight joins, not the kit ribbon: its curve runs through the midpoints, so with five far-apart picks the middle stars sat off their own line
function join(g, list, col, w, a) {
  if (list.length < 2) return;
  g.save(); g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); list.forEach(function (i, k) { if (k) g.lineTo(X(i), Y(i)); else g.moveTo(X(i), Y(i)); }); g.stroke(); g.restore();
}

function draw() {
  if (!map) return;
  map.begin();
  var g = map.g;
  var small = map.W < 500, r = small ? 6 : 8, hs = hands(), L = hs.length - 1;
  // the room's picks are the question here, so the map steps back under them
  if (hs.length) { g.save(); g.globalAlpha = 0.4; g.fillStyle = PAL.night; g.fillRect(0, 0, map.W, map.H); g.restore(); }
  hs.forEach(function (h, k) { join(g, h, ROOM, k === L && lastT ? 2.5 : 1.25, k === L && lastT ? 0.95 : 0.5); });
  hs.forEach(function (h, k) { h.forEach(function (i) { P.glyph(g, 'star', X(i), Y(i), k === L && lastT ? r * 1.4 : r, ROOM); }); });
  join(g, mine, PAL.mint, 2, 0.95);
  mine.forEach(function (i) { P.glyph(g, 'star', X(i), Y(i), r * 1.15, PAL.mint); });
  if (cur >= 0) WK.pulse(g, X(cur), Y(cur), PAL.mint, r * 1.8);
  if (mine.length) { var l = mine[mine.length - 1]; chip(l, D.n[l].length > 24 ? D.n[l].slice(0, 23) + '…' : D.n[l], PAL.mint); }
}

function ui() {
  var hs = hands(), seen = {};
  store.forEach(function (p) { seen[p[0]] = 1; });
  var m = Object.keys(seen).length, n = mine.length, sy = $('say'), st = $('set');
  $('big').textContent = n;
  st.hidden = !n;
  st.innerHTML = mine.map(function (i, k) { return '<span><b>' + (k + 1) + '</b>' + WK.esc(D.n[i]) + '</span>'; }).join('');
  $('add').disabled = !n; $('redo').disabled = !n;
  var ct = 'the room tonight: ' + (hs.length ? hs.length + (hs.length === 1 ? ' set, ' : ' sets, ') + m + (m === 1 ? ' artist.' : ' artists.') : 'no sets yet. yours can be the first.');
  $('count').textContent = ct + ' kept on this screen only.';
  var t, c = '';
  if (res === 'add') { t = 'your set is in: set ' + hs.length + ' tonight. ' + (hs[hs.length - 1].length > 1 ? 'it is the bold white line now.' : 'it is the big white star now.') + (ovl ? ' ' + ovl + (ovl === 1 ? ' of your artists was' : ' of your artists were') + ' already picked tonight: where white paths overlap, the room agrees.' : ''); c = 'room'; }
  else if (res === 'clear') { t = 'your set is cleared. tap a dot to start again.'; c = 'dim'; }
  else if (!n) { t = 'tap a dot on the map to start your set.'; c = 'dim'; }
  else if (n < MAXM) t = n + ' picked. add your set, or tap up to ' + (MAXM - n) + ' more.';
  else t = 'five picked, the most. add your set. a sixth tap replaces your oldest.';
  sy.textContent = t; sy.className = 'say' + (c ? ' ' + c : '');
  var all = allPts(), a = $('home');
  a.setAttribute('href', all.length ? '../print/chorus.html#pts=' + all.join(',') : '../print/chorus.html');
}

function nowText() {
  var s = nowI.title + ' by ' + D.n[nowI.i];
  $('now').textContent = WK.sound() ? 'hearing ' + s + WK.again(nowI) + '.' : 'sound is off: ' + s + '.';
}
function onst(k, info) {
  if (info) { cur = info.i; nowI = info; nowText(); WK.live(draw); if (!tapped) { tapped = true; $('cvhint').hidden = true; } }
  else { cur = -1; nowI = null; $('now').textContent = ''; WK.still(); draw(); }
}
function tap(i) {
  if (mine.indexOf(i) < 0) { mine.push(i); if (mine.length > MAXM) mine.shift(); }
  res = null; lastT = null;
  ui(); draw();
  WK.play([{ i: i, tag: 'tap' }], onst);
}
function pick(e) {
  var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = -1, bd = (map.W < 500 ? 32 : 26) * (map.W < 500 ? 32 : 26), i, ex, ey, d;
  for (i = 0; i < D.xy.length; i++) { ex = X(i) - x; ey = Y(i) - y; d = ex * ex + ey * ey; if (d < bd) { bd = d; best = i; } }
  if (best >= 0) tap(best);
  else { $('now').textContent = 'no artist right there. tap on a dot.'; WK.hint(box, 'no dot here', { x: x, y: y, ms: 1400 }); }
}

$('add').addEventListener('click', function () {
  if (!mine.length) return;
  var seen0 = {}; store.forEach(function (p) { seen0[p[0]] = 1; }); ovl = mine.filter(function (i) { return seen0[i]; }).length;
  var t = Date.now(), o = { day: today(), picks: store.concat(mine.map(function (i) { return [i, t]; })) };
  save(o); store = o.picks; mine = []; cur = -1; WK.stop(); WK.still();
  res = 'add'; lastT = t;
  ui(); draw();
});
$('redo').addEventListener('click', function () {
  mine = []; cur = -1; WK.stop(); WK.still();
  res = 'clear';
  ui(); draw();
});
// click, not pointerdown: the kit turns sound on in its own click listener, which then runs before the clip starts
cv.addEventListener('click', pick);
function nameGo() {
  if (!D) return;
  var nm = $('nm'), v = nm.value.trim().toLowerCase(), i, hit = -1, l = D.n.map(function (n) { return n.toLowerCase(); });
  if (v) { hit = l.indexOf(v); if (hit < 0) for (i = 0; i < l.length; i++) if (l[i].indexOf(v) === 0) { hit = i; break; } if (hit < 0) hit = l.findIndex(function (n) { return n.indexOf(v) >= 0; }); }
  if (hit >= 0) { nm.value = ''; if (!WK.sound() && !document.documentElement.classList.contains('wk-framed')) WK.setSound(true); tap(hit); return; }
  $('now').textContent = v ? 'that name is not on my map. pick one from the list.' : 'type an artist, then press add.';
}
$('nm').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); nameGo(); } });
$('nmgo').addEventListener('click', nameGo);
// no play button here: a tap on the map plays, so the strip's play button must never pick up "clear my set"
WK.primary('#none');
var rt = null;
addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (map) { map.resize(); draw(); } }, 80); });

WK.boot().then(function (b) {
  D = b.D; map = new WK.Map(box, cv, D, b.M, { dim: 0.5 }); map.resize();
  $('dl').innerHTML = D.n.map(function (n) { return '<option value="' + WK.esc(n) + '">'; }).join('');
  store = load(); WK.pv(); ui(); draw();
}).catch(function () { $('say').className = 'say dim'; $('say').textContent = 'the map did not load. reload the page to try again.'; });
})();
document.addEventListener('wk:sound', function () {
  setTimeout(function () { var n = document.getElementById('now'); if (n && window.WK && WK.sound() && (!n.textContent || /sound is off/.test(n.textContent))) n.textContent = 'sound is on. tap a dot.'; }, 120);
});
document.addEventListener('click', function (e) {
  if (!(e.target && e.target.closest && e.target.closest('#wk-nav #wk-go'))) return;
  setTimeout(function () { var n = document.getElementById('now'); if (n && window.WK && WK.sound() && (!n.textContent || /sound is off/.test(n.textContent))) n.textContent = 'sound is on. tap a dot.'; }, 160);
}, true);
