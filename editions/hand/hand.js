(function () {
'use strict';
var $ = WK.$, P = WK.P, PAL = P.PAL, ROUNDS = 10, CLIP = 12000;
var cv = $('cv'), box = $('map'), D = null, map = null, evs = [], pairs = [], r = 0, phase = 'idle', guess = null;
var tally = { press: [0, 0], queue: [0, 0] }, token = 0, timer = null, cur = -1, started2 = false;
var KIND = { press: { col: PAL.mint, gly: 'star', lab: 'my press' }, queue: { col: '#a48cf0', gly: 'ring', lab: 'auto-play' } };
var GLY = { press: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1Q10 10 19 10Q10 10 10 19Q10 10 1 10Q10 10 10 1Z" fill="#21f6bc"/></svg>', queue: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" fill="none" stroke="#a48cf0" stroke-width="3"/></svg>' };

function dist(a, b) { var dx = D.xy[a][0] - D.xy[b][0], dy = D.xy[a][1] - D.xy[b][1]; return Math.sqrt(dx * dx + dy * dy); }
function band(d) { return d < 60 ? 'close in sound' : d > 150 ? 'far apart in sound' : 'a middle distance apart'; }

function build() {
  var pool = [], e, k, p, q;
  evs.forEach(function (ev, ei) {
    for (k = 1; k < ev.p.length; k++) {
      p = ev.p[k - 1]; q = ev.p[k];
      if (q[2] !== 'press' && q[2] !== 'queue') continue;
      if (!WK.title(p[0]) || !WK.title(q[0])) continue;
      pool.push({ a: p[0], at: p[1], b: q[0], bt: q[1], hand: q[2] });
    }
  });
  pairs = [];
  var seen = {};
  while (pairs.length < ROUNDS && pool.length) {
    var x = pool.splice((Math.random() * pool.length) | 0, 1)[0], key = x.a + '_' + x.b;
    if (seen[key]) continue; seen[key] = 1; pairs.push(x);
  }
}

function draw() {
  if (!map || !pairs.length) return;
  var pr = pairs[Math.min(r, pairs.length - 1)], g = map.g, ax = map.X(pr.a), ay = map.Y(pr.a), bx = map.X(pr.b), by = map.Y(pr.b), big = map.W < 500 ? 9 : 12;
  map.begin();
  map.line([pr.a, pr.b], 2, PAL.ice, [6, 6], 1.6);
  var fa = WK.FAMC[D.fam[D.f[pr.a]]] || PAL.ice, fb = WK.FAMC[D.fam[D.f[pr.b]]] || PAL.ice;
  P.peb(g, pr.a, ax, ay, big, fa); P.peb(g, pr.b, bx, by, big, fb);
  // the answer sits on song 2 in its key color: a mint star (my press) or a violet ring (auto-play), inside a thick ring of the same color
  var rev = phase === 'revealed' || phase === 'done';
  if (rev) { var kd = KIND[pr.hand]; g.save(); g.setLineDash([]); g.fillStyle = PAL.night; g.beginPath(); g.arc(bx, by, big * 1.3, 0, 6.2832); g.fill(); g.restore(); P.glyph(g, kd.gly, bx, by, big * 0.95, kd.col); g.save(); g.setLineDash([]); g.strokeStyle = kd.col; g.lineWidth = 3; g.beginPath(); g.arc(bx, by, big * 1.65, 0, 6.2832); g.stroke(); g.restore(); }
  if (cur === 0) WK.pulse(g, ax, ay, PAL.ice, big * 1.4);
  if (cur === 1) WK.pulse(g, bx, by, PAL.ice, big * 1.4);
  var c2 = rev ? KIND[pr.hand].col : PAL.ice;
  var who = rev ? ' · ' + KIND[pr.hand].lab : '';
  var tags = pr.a === pr.b && rev ? [{ x: ax, y: ay, t: '1 and 2: ' + trim(D.n[pr.a], 22) + who, c: c2 }]
    : [{ x: ax, y: ay, t: '1: ' + trim(D.n[pr.a], 22), c: PAL.ink }, { x: bx, y: by, t: rev ? '2: ' + trim(D.n[pr.b], 22) + who : '2: ?', c: c2 }];
  g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.textBaseline = 'middle';
  place(g, map.W, map.H, big, tags).forEach(function (q, k) {
    g.fillStyle = PAL.night; g.fillRect(q[0], q[1], q[2], 22); g.strokeStyle = tags[k].c; g.lineWidth = 1; g.strokeRect(q[0] + 0.5, q[1] + 0.5, q[2] - 1, 21);
    g.fillStyle = tags[k].c; g.fillText(tags[k].t, q[0] + 6, q[1] + 11.5);
  });
  g.restore();
}
function trim(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }
// name chips beside their dots: each one takes the first spot that covers no earlier chip and no other dot
function place(g, W, H, big, tags) {
  g.font = '600 12px "IBM Plex Mono", monospace';
  var out = [], ring = big * 1.5 + 2;
  tags.forEach(function (tg) {
    var w = Math.ceil(g.measureText(tg.t).width) + 12, x = tg.x, y = tg.y, best = null, bs = 1e9;
    [[x + 12, y - 25], [x - 12 - w, y - 25], [x + 12, y + 5], [x - 12 - w, y + 5], [x - w / 2, y - ring - 26], [x - w / 2, y + ring + 4], [x + 12, y - 55], [x - 12 - w, y - 55], [x + 12, y + 35], [x - 12 - w, y + 35]].some(function (c) {
      var r = [Math.round(Math.max(2, Math.min(W - 2 - w, c[0]))), Math.round(Math.max(2, Math.min(H - 24, c[1]))), w, 22], s = 0;
      out.forEach(function (o) { var ox = Math.min(r[0] + w, o[0] + o[2]) - Math.max(r[0], o[0]) + 2, oy = Math.min(r[1] + 22, o[1] + 22) - Math.max(r[1], o[1]) + 2; if (ox > 0 && oy > 0) s += 10 * ox * oy; });
      tags.forEach(function (d) { var rad = d.x === x && d.y === y ? big * 0.8 : ring, cx = Math.max(r[0], Math.min(d.x, r[0] + w)), cy = Math.max(r[1], Math.min(d.y, r[1] + 22)), e = rad * rad - (cx - d.x) * (cx - d.x) - (cy - d.y) * (cy - d.y); if (e > 0) s += e; });
      if (s < bs) { bs = s; best = r; }
      return s === 0;
    });
    out.push(best);
  });
  return out;
}

function hearBoth() {
  if (phase === 'revealed' || phase === 'done' || !pairs.length) return;
  var pr = pairs[r], my = ++token; clearTimeout(timer); started2 = false; cur = -1;
  $('gp').disabled = $('ga').disabled = true; $('hear').classList.add('go');
  // the top pill leaves the guess buttons a screen below on a phone; inside the front the kit pins the frame to the top while a wall starts
  if (!document.documentElement.classList.contains('wk-framed')) show();
  t1 = Date.now(); wake();
  var step = function (n) {
    if (my !== token) return;
    if (n === 2) { cur = -1; pace(); $('hear').classList.remove('go'); $('hear').textContent = 'hear both again'; $('now').textContent = 'both played. now guess: who started song 2?'; return; }
    var i = n === 0 ? pr.a : pr.b, t = n === 0 ? pr.at : pr.bt, name = D.n[i];
    cur = n; pace(); if (n === 1) { started2 = true; enable(); show(); } else wake();
    $('now').textContent = n === 0 ? 'playing 1 of 2: ' + name + '. in my log the song was “' + t + '”.' : 'playing 2 of 2' + (pr.a === pr.b ? ', the same preview again' : '') + '. guess now. its name shows after.';
    WK.play([{ i: i, tag: n }], stopped);
    timer = setTimeout(function () { if (my !== token) return; halt(); step(n + 1); }, CLIP);
  };
  step(0);
}
// the stop on the top pill turns sound off and stops the clip: the pair stops too, instead of running on in silence
var own = false;
function halt() { own = true; WK.stop(); own = false; }
function stopped(k) {
  if (k >= 0 || own) return;
  var my = token;
  setTimeout(function () {
    if (my !== token || cur < 0 || WK.sound()) return;
    token++; clearTimeout(timer); cur = -1; pace();
    $('hear').classList.remove('go'); $('hear').textContent = started2 ? 'hear both again' : 'hear both';
    $('now').textContent = started2 ? 'stopped. guess now, or hear both again.' : 'stopped. press hear both to start again.';
    wake();
  }, 0);
}
function show() { $('play').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
// the 30 a second redraw runs only while a clip pulses on the map, and never in a hidden tab
function pace() { if (cur >= 0 && !document.hidden) WK.live(draw); else { WK.still(); draw(); } }
function enable() { if (phase === 'ready') { $('gp').disabled = $('ga').disabled = false; wake(); } }
// the guess buttons sleep until song 2 starts: the line above them counts down, then says so when they wake
var t1 = 0, wt = 0;
function wake() {
  var w = $('wake'), g = w.nextElementSibling, html, live = false;
  clearTimeout(wt);
  if (phase !== 'ready') html = null;
  else if (started2) html = 'now guess: who started song 2?';
  else if (cur === 0 && t1) { var s = Math.max(1, Math.ceil((CLIP - (Date.now() - t1)) / 1000)); html = 'guess in <span class="t">' + s + ' s</span>'; live = true; }
  else html = 'guess once song 2 starts';
  w.hidden = html == null; if (html != null && w.innerHTML !== html) w.innerHTML = html;
  w.classList.toggle('now', !!started2); g.classList.toggle('awake', !!started2 && phase === 'ready');
  if (live) wt = setTimeout(wake, 250);
}

function answer(h) {
  if (phase !== 'ready' || !started2) return;
  var pr = pairs[r], ok = h === pr.hand;
  token++; clearTimeout(timer); halt(); cur = -1; WK.still();
  phase = 'revealed'; tally[pr.hand][1]++; if (ok) tally[pr.hand][0]++;
  $('gp').disabled = $('ga').disabled = true; $('hear').classList.remove('go'); $('hear').disabled = true;
  $(h === 'press' ? 'gp' : 'ga').classList.add('picked');
  var d = dist(pr.a, pr.b), kd = KIND[pr.hand];
  $('vk').style.setProperty('--c', kd.col);
  $('vk').innerHTML = GLY[pr.hand] + kd.lab;
  $('vy').innerHTML = '<b>' + (ok ? 'right.' : 'wrong.') + '</b> you said ' + KIND[h].lab + '.';
  $('vs').textContent = 'song 2 was “' + pr.bt + '” by ' + D.n[pr.b] + '. the two sit ' + band(d) + '.';
  $('now').textContent = ''; wake();
  score();
  var right = tally.press[0] + tally.queue[0];
  if (r + 1 >= ROUNDS) { phase = 'done'; $('again').hidden = false; $('nxt').hidden = true; $('step').textContent = 'ten pairs done'; $('vd').hidden = false; $('vd').textContent = 'ten pairs done: right ' + right + ' of 10. saying auto-play every time would get ' + tally.queue[1] + ' of 10. takeaway: most second songs were auto-play; how far apart they sound barely helps.'; }
  else { $('nxt').hidden = false; }
  $('res').hidden = false;
  $(phase === 'done' ? 'again' : 'nxt').focus({ preventScroll: true });
  $('res').scrollIntoView({ block: 'nearest' }); pill();
  draw();
}
function score() {
  var right = tally.press[0] + tally.queue[0], n = tally.press[1] + tally.queue[1];
  $('big').innerHTML = n ? 'right ' + right + ' of ' + n : '<span class="c">no guesses yet</span>';
  $('numlab').textContent = n ? 'right guesses so far, out of the pairs you answered' : 'right guesses, out of the pairs you have answered';
  $('c-press').textContent = tally.press[0] + ' of ' + tally.press[1]; $('c-auto').textContent = tally.queue[0] + ' of ' + tally.queue[1];
  // the running score shows once there is one
  $('big').parentNode.hidden = !n;
}
function setPair() {
  var pr = pairs[r], d = dist(pr.a, pr.b);
  phase = 'ready'; started2 = false; cur = -1; $('hear').disabled = false; $('hear').textContent = 'hear both';
  $('gp').disabled = $('ga').disabled = true; $('gp').classList.remove('picked'); $('ga').classList.remove('picked');
  $('res').hidden = true; $('vd').hidden = true; $('nxt').hidden = true; t1 = 0; wake();
  $('step').innerHTML = 'pair ' + (r + 1) + ' of ' + ROUNDS + '<small>real plays from my log, picked at random.</small>';
  $('now').textContent = 'song 1 is ' + D.n[pr.a] + '. song 2 is hidden. the two sit ' + band(d) + '.';
  draw(); pill();
}
// the top play pill names this wall's next play button; its label is only refreshed by sound events, so refresh it when the buttons change
function pill() { WK.primary(null); if (WK.refresh) WK.refresh(); }
function next() { if (phase !== 'revealed') return; r++; setPair(); $('hear').focus(); }
function again() { token++; clearTimeout(timer); WK.stop(); cur = -1; WK.still(); tally = { press: [0, 0], queue: [0, 0] }; r = 0; build(); score(); $('again').hidden = true; setPair(); }

$('hear').addEventListener('click', hearBoth);
$('gp').addEventListener('click', function () { answer('press'); });
$('ga').addEventListener('click', function () { answer('queue'); });
$('nxt').addEventListener('click', next);
$('again').addEventListener('click', again);
addEventListener('keydown', function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  var k = e.key.toLowerCase();
  if (k === 'h') { if (phase === 'ready' && !WK.sound()) WK.setSound(true); hearBoth(); } else if (k === '1') answer('press'); else if (k === '2') answer('queue'); else if (k === 'n') { if (!$('again').hidden) again(); else next(); }
});
document.addEventListener('visibilitychange', pace);
var rt = null;
addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (map) { map.resize(); draw(); } }, 80); });

Promise.all([WK.boot([WK.j('../haunted/data/haunted.json')]), WK.pv()]).then(function (a) {
  D = a[0].D; evs = a[0].extra[0].ev;
  map = new WK.Map(box, cv, D, a[0].M, { dim: 0.5 }); map.resize();
  // the map's name chip under the pointer would give away song 2 before the guess: hide it on that dot until the answer shows
  var tip = box.querySelector('.wk-tip');
  var hide2 = function () { if (!tip || tip.hidden || phase !== 'ready' || !pairs.length) return; var pr = pairs[r], nb = tip.querySelector('b'); if (pr.a !== pr.b && nb && nb.textContent === D.n[pr.b]) tip.hidden = true; };
  cv.addEventListener('pointermove', hide2); cv.addEventListener('pointerdown', hide2);
  build(); score(); setPair();
}, function () { $('now').textContent = 'the data did not load. reload the page to try again.'; });
})();
