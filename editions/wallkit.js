/* shared by the walls: the gallery painter (WK.P) for every map, and for seeds, undo, blind and slow: loads the loop wall's machine and data by relative path, draws the map, plays previews. no storage. */
(function (root) {
  'use strict';
  var FAMC = { 'ambient/lofi': '#3d8bff', 'classical': '#7fd37f', 'electronic': '#ff4fa3', 'experimental': '#b8ec4a', 'folk/country': '#d9a066', 'funk/disco': '#ffb3c6', 'hip-hop · r&b': '#c8102e', 'jazz': '#d9b8ff', 'other': '#939393', 'pop': '#ff8fd6', 'rock/metal': '#cfcfcf', 'soundtrack': '#38c2d6', 'world/desi': '#ea5a2a', 'untagged': '#6f6790' };
  var C = { ink: '#efe9ff', mute: '#9a90b8', mint: '#21f6bc', amber: '#f5a623', violet: '#8b6fd6', rose: '#ff5c7a', ice: '#bcd3ff', night: '#06010f' };
  var $ = function (id) { return document.getElementById(id); };
  function j(u) { return fetch(u).then(function (r) { return r.json(); }); }

  // loop.js exports the machine when a module object is present, and returns before its own page code runs
  function loadLoop() {
    return fetch('../loop/loop.js').then(function (r) { return r.text(); }).then(function (src) {
      var m = { exports: {} };
      new Function('module', src).call({}, m);
      return m.exports;
    });
  }
  function boot(extra) {
    return Promise.all([loadLoop(), j('../loop/data/loop.json'), j('../loop/data/fit.json')].concat(extra || [])).then(function (a) {
      var LOOP = a[0], D = a[1], FIT = a[2];
      return { LOOP: LOOP, D: D, FIT: FIT, M: LOOP.model(D), extra: a.slice(3) };
    });
  }


  /* the shared look: crisp organic pebbles (one cached Path2D per artist), flat family color, 1 px night rim, flowing
     quadratic ribbons, key glyphs for the three hands. no blur, no shadow, no gradient. */
  var PAL = { mint: '#21f6bc', amber: '#f5a623', violet: '#8b6fd6', rose: '#ff5c7a', ice: '#bcd3ff', ink: '#efe9ff', night: '#06010f', gold: '#ffd36b' };
  function rgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return 'rgb(' + Math.round(x[0] + (y[0] - x[0]) * t) + ',' + Math.round(x[1] + (y[1] - x[1]) * t) + ',' + Math.round(x[2] + (y[2] - x[2]) * t) + ')'; }
  var HASP = typeof Path2D !== 'undefined', PEB = {};
  function pebble(i) {
    if (PEB[i]) return PEB[i];
    var s = ((i + 1) * 2654435761) >>> 0 || 1, r = function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    var n = 7 + ((r() * 3) | 0), rot = r() * 6.2832, pts = [], k, a, rad, p = new Path2D();
    for (k = 0; k < n; k++) { a = rot + k * 6.2832 / n; rad = 0.78 + 0.22 * r(); pts.push([Math.cos(a) * rad, Math.sin(a) * rad]); }
    p.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (k = 0; k < n; k++) { var q = pts[(k + 1) % n]; p.quadraticCurveTo(pts[k][0], pts[k][1], (pts[k][0] + q[0]) / 2, (pts[k][1] + q[1]) / 2); }
    p.closePath(); return (PEB[i] = p);
  }
  // one pebble at (x, y), radius r px, flat color, night rim when big enough to carry one
  function peb(g, i, x, y, r, col, rim) {
    if (!HASP || r < 1.4) { g.fillStyle = col; g.beginPath(); g.arc(x, y, Math.max(0.8, r), 0, 6.2832); g.fill(); return; }
    g.save(); g.translate(x, y); g.scale(r, r); g.fillStyle = col; var p = pebble(i); g.fill(p);
    if (rim !== false && r > 2.2) { g.lineWidth = 1 / r; g.strokeStyle = PAL.night; g.stroke(p); }
    g.restore();
  }
  // key glyphs: star (my press), ring (auto-play), diamond (shuffle), dot, big star in a ring (my own songs)
  function star4(g, x, y, r) {
    g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.closePath();
  }
  function glyph(g, kind, x, y, r, col) {
    g.save(); g.setLineDash([]); g.globalAlpha = 1; g.fillStyle = col; g.strokeStyle = col; g.lineJoin = 'round';
    if (kind === 'star') { star4(g, x, y, r * 1.25); g.fill(); g.lineWidth = 1; g.strokeStyle = PAL.night; g.stroke(); }
    else if (kind === 'ring') { g.beginPath(); g.arc(x, y, r * 0.85, 0, 6.2832); g.lineWidth = 2; g.stroke(); }
    else if (kind === 'diamond') { g.beginPath(); g.moveTo(x, y - r * 1.1); g.lineTo(x + r * 0.9, y); g.lineTo(x, y + r * 1.1); g.lineTo(x - r * 0.9, y); g.closePath(); g.fill(); g.lineWidth = 1; g.strokeStyle = PAL.night; g.stroke(); }
    else if (kind === 'own') { g.beginPath(); g.arc(x, y, r * 1.5, 0, 6.2832); g.lineWidth = 1.5; g.stroke(); star4(g, x, y, r * 1.15); g.fill(); }
    else { g.beginPath(); g.arc(x, y, r * 0.7, 0, 6.2832); g.fill(); }
    g.restore();
  }
  // each artist to its three nearest on the flat map, as a deduplicated flat edge list; cached per coordinate array
  var EDGES = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function knn3(xy) {
    if (EDGES && EDGES.has(xy)) return EDGES.get(xy);
    var N = xy.length, CS = 40, GW = 26, cells = {}, i, k, out = [], seen = {};
    for (i = 0; i < N; i++) { var key = ((xy[i][0] / CS) | 0) + ',' + ((xy[i][1] / CS) | 0); (cells[key] || (cells[key] = [])).push(i); }
    for (i = 0; i < N; i++) {
      var cx = (xy[i][0] / CS) | 0, cy = (xy[i][1] / CS) | 0, best = [[1e18, -1], [1e18, -1], [1e18, -1]];
      for (var r = 1; r < GW; r++) {
        for (var gx = cx - r; gx <= cx + r; gx++) for (var gy = cy - r; gy <= cy + r; gy++) {
          if (r > 1 && gx > cx - r && gx < cx + r && gy > cy - r && gy < cy + r) continue;
          var c = cells[gx + ',' + gy]; if (!c) continue;
          for (k = 0; k < c.length; k++) {
            var j = c[k]; if (j === i) continue;
            var dx = xy[i][0] - xy[j][0], dy = xy[i][1] - xy[j][1], d = dx * dx + dy * dy;
            if (d < best[2][0]) { best[2] = [d, j]; best.sort(function (a, b) { return a[0] - b[0]; }); }
          }
        }
        if (best[2][1] >= 0 && best[2][0] <= (r * CS) * (r * CS)) break;
      }
      for (k = 0; k < 3; k++) { var b = best[k][1]; if (b < 0) continue; var lo = Math.min(i, b), hi = Math.max(i, b), sk = lo * N + hi; if (!seen[sk]) { seen[sk] = 1; out.push(lo, hi); } }
    }
    var E = new Int32Array(out); if (EDGES) EDGES.set(xy, E); return E;
  }
  // 0..1 weight per artist: log plays when known, else play rank (every map here is ordered most played first)
  function weights(N, pl) {
    var t = new Float32Array(N), i;
    if (pl) { var mx = Math.log(1 + Math.max.apply(null, pl)); for (i = 0; i < N; i++) t[i] = Math.log(1 + pl[i]) / mx; }
    else for (i = 0; i < N; i++) t[i] = 1 - Math.sqrt(i / N);
    return t;
  }
  // thin ice lattice: each artist to its three nearest (sounds alike)
  function lattice(g, xy, X, Y, o) {
    o = o || {}; var E = knn3(xy);
    g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = o.alpha == null ? 0.14 : o.alpha;
    g.strokeStyle = o.col || PAL.ice; g.lineWidth = o.w || 0.6; g.beginPath();
    for (var k = 0; k < E.length; k += 2) { g.moveTo(X(E[k]), Y(E[k])); g.lineTo(X(E[k + 1]), Y(E[k + 1])); }
    g.stroke(); g.restore();
  }
  // o: col(i) -> hex, t (weights), lo/hi radius-ish size in px (the old square side), core alpha, lattice alpha (0 = none), skip(i)
  function field(g, xy, X, Y, o) {
    o = o || {}; var N = xy.length, t = o.t || weights(N, o.pl), lo = o.lo || 1.5, hi = o.hi || 5, i, r;
    var col = o.col || function () { return PAL.mute || '#9a90b8'; };
    if (o.lattice !== 0) lattice(g, xy, X, Y, { alpha: o.lattice, col: o.latCol, w: o.latW });
    g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = o.core == null ? 0.9 : Math.min(1, o.core + 0.1);
    for (i = N - 1; i >= 0; i--) { if (o.skip && o.skip(i)) continue; r = (lo + (hi - lo) * t[i]) * 0.62; peb(g, i, X(i), Y(i), r, col(i)); }
    g.restore();
  }
  // a path as a flowing ribbon (quadratic through the midpoints), color runs from a to b, optional width by weight (0..1 per point)
  function ribbon(g, pts, a, b, w, alpha, dash, wts) {
    var n = pts.length; if (n < 2) return;
    if (n === 2) { var dx = pts[1][0] - pts[0][0], dy = pts[1][1] - pts[0][1]; pts = [pts[0], [(pts[0][0] + pts[1][0]) / 2 - dy * 0.14, (pts[0][1] + pts[1][1]) / 2 + dx * 0.14], pts[1]]; n = 3; wts = null; }
    g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = alpha == null ? 0.95 : alpha;
    g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash(dash || []);
    w = w || 2.5;
    for (var k = 1; k < n; k++) {
      var p0 = pts[k - 1], p1 = pts[k], p2 = pts[Math.min(n - 1, k + 1)];
      var sx = k === 1 ? p0[0] : (p0[0] + p1[0]) / 2, sy = k === 1 ? p0[1] : (p0[1] + p1[1]) / 2;
      var ex = k === n - 1 ? p1[0] : (p1[0] + p2[0]) / 2, ey = k === n - 1 ? p1[1] : (p1[1] + p2[1]) / 2;
      g.strokeStyle = mix(a, b || a, n > 2 ? (k - 1) / (n - 2) : 0);
      g.lineWidth = wts ? w * (0.7 + 0.9 * (wts[k] || 0)) : w;
      g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(p1[0], p1[1], ex, ey); g.stroke();
    }
    g.restore();
  }
  // stops along a path: the hand's glyph ('star' | 'ring' | 'diamond' | 'dot'), color running from a to b
  function stops(g, pts, a, b, s, kind) {
    var n = pts.length; s = s || 5;
    for (var k = 0; k < n; k++) glyph(g, kind || 'dot', pts[k][0], pts[k][1], s * 0.62, mix(a, b || a, n > 1 ? k / (n - 1) : 0));
  }
  // the current stop: three concentric crisp rings
  function rings(g, x, y, col, s) {
    s = s || 12;
    g.save(); g.globalCompositeOperation = 'source-over'; g.setLineDash([]); g.strokeStyle = col || PAL.ink;
    [[s, 1.5, 1], [s + 10, 1, 0.55], [s + 20, 1, 0.25]].forEach(function (r) { g.globalAlpha = r[2]; g.lineWidth = r[1]; g.beginPath(); g.arc(x, y, r[0] / 2 + 2, 0, 6.2832); g.stroke(); });
    g.restore();
  }
  var P = { PAL: PAL, rgb: rgb, mix: mix, knn3: knn3, weights: weights, lattice: lattice, field: field, ribbon: ribbon, stops: stops, rings: rings, peb: peb, glyph: glyph };

  function Map(box, cv, D, M, opt) {
    var g = cv.getContext('2d'), self = this, base = null, bb = null, placed = [], tagT = 0, T = weights(D.xy.length, D.pl);
    opt = opt || {};
    this.g = g; this.W = 0; this.H = 0; this.opt = opt;
    this.resize = function () {
      var dpr = Math.min(3, root.devicePixelRatio || 1);
      self.W = Math.max(200, box.clientWidth); self.H = Math.max(200, box.clientHeight); self.dpr = dpr;
      cv.width = Math.round(self.W * dpr); cv.height = Math.round(self.H * dpr); cv.style.width = self.W + 'px'; cv.style.height = self.H + 'px';
      var pad = self.W < 500 ? 14 : 28;
      if (opt.fit) {
        // opt.fit: true zooms to the dots' own bounding box, so a cloud that fills half the map fills the map
        if (!bb) { bb = [1e9, 1e9, -1e9, -1e9]; D.xy.forEach(function (p) { if (p[0] < bb[0]) bb[0] = p[0]; if (p[1] < bb[1]) bb[1] = p[1]; if (p[0] > bb[2]) bb[2] = p[0]; if (p[1] > bb[3]) bb[3] = p[1]; }); }
        var bw = Math.max(1, bb[2] - bb[0]), bh = Math.max(1, bb[3] - bb[1]);
        self.scl = Math.min((self.W - 2 * pad) / bw, (self.H - 2 * pad) / bh);
        self.ox = (self.W - bw * self.scl) / 2 - bb[0] * self.scl; self.oy = (self.H - bh * self.scl) / 2 - bb[1] * self.scl;
      } else {
        self.scl = Math.min(self.W - 2 * pad, self.H - 2 * pad) / 1000;
        self.ox = (self.W - 1000 * self.scl) / 2; self.oy = (self.H - 1000 * self.scl) / 2;
      }
      base = null;
    };
    this.X = function (i) { return self.ox + D.xy[i][0] * self.scl; };
    this.Y = function (i) { return self.oy + D.xy[i][1] * self.scl; };
    // the name under the pointer: a small chip beside the nearest artist, on every wall that draws a map
    if (opt.hover !== false && box && box.appendChild) {
      var tip = document.createElement('div'); tip.className = 'wk-tip'; tip.hidden = true; tip.setAttribute('aria-hidden', 'true');
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      box.appendChild(tip);
      var onMove = function (e) {
        var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = -1, bd = 14 * 14, i, dx, dy, d;
        for (i = 0; i < D.xy.length; i++) { dx = self.X(i) - x; dy = self.Y(i) - y; d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
        if (best < 0) { tip.hidden = true; return; }
        var fam = D.fam && D.f ? D.fam[D.f[best]] : '';
        tip.innerHTML = '<b>' + esc(D.n ? D.n[best] : '') + '</b>' + (fam ? ' <i style="background:' + (FAMC[fam] || C.mute) + '"></i>' + esc(fam) : '') + (D.pl ? ' · ' + D.pl[best] + ' plays' : '');
        tip.hidden = false; var tw = tip.offsetWidth, lx = x + 12; if (lx + tw > self.W - 2) lx = x - 12 - tw;
        tip.style.left = Math.max(8, Math.min(self.W - tw - 8, lx)) + 'px'; tip.style.top = Math.max(0, y - 34) + 'px';
      };
      cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onMove);
      // opt.tap(i, e): a tap on an artist. opt.tapTag: true or fn(i) -> text puts a short tag by the tapped artist, so a dot with no action still answers
      if (opt.tap || opt.tapTag) cv.addEventListener('click', function (e) { var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = -1, bd = 14 * 14, i, dx, dy, d; for (i = 0; i < D.xy.length; i++) { dx = self.X(i) - x; dy = self.Y(i) - y; d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } } if (best >= 0) { if (opt.tap) opt.tap(best, e); if (opt.tapTag) { var tx = typeof opt.tapTag === 'function' ? opt.tapTag(best) : ((D.n ? D.n[best] : '') + (D.fam && D.f ? ' · ' + D.fam[D.f[best]] : '')); if (tx) hint(box, tx, { x: self.X(best), y: self.Y(best) }); } } });
      cv.addEventListener('pointerleave', function () { tip.hidden = true; });
    }
    this.pts = function (p, n) { var o = []; for (var k = 0; k < (n == null ? p.length : n); k++) o.push([self.X(p[k]), self.Y(p[k])]); return o; };
    this.lattice = function (ctx, alpha) { lattice(ctx || g, D.xy, self.X, self.Y, { alpha: alpha }); };
    this.begin = function () {
      placed.length = 0;
      if (!base) {
        base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height;
        var b = base.getContext('2d'); b.setTransform(self.dpr, 0, 0, self.dpr, 0, 0);
        b.fillStyle = C.night; b.fillRect(0, 0, self.W, self.H);
        var small = self.W < 500, k = opt.dim == null ? 1 : opt.dim;
        if (opt.lattice !== false) lattice(b, D.xy, self.X, self.Y, { alpha: 0.16 * (k < 1 ? 0.6 : 1) });
        field(b, D.xy, self.X, self.Y, { t: T, lattice: 0, lo: small ? 1.6 : 2.4, hi: small ? 5 : 8, core: 0.8 * k,
          col: function (i) { return FAMC[D.fam[D.f[i]]] || C.mute; } });
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.drawImage(base, 0, 0);
      g.setTransform(self.dpr, 0, 0, self.dpr, 0, 0);
    };
    this.ribbon = function (p, n, a, b, w, dash) { ribbon(g, self.pts(p, n), a, b, w || (self.W < 500 ? 1.75 : 2.25), 0.88, dash, p.map ? p.map(function (i) { return T[i]; }) : null); };
    this.stops = function (p, n, a, b, s, kind) { stops(g, self.pts(p, n), a, b, s || (self.W < 500 ? 4 : 5), kind); };
    this.stop = function (i, col, s) { rings(g, self.X(i), self.Y(i), col, s); };
    this.line = function (p, n, col, dash, w) { ribbon(g, self.pts(p, n), col, col, w || 1.5, 0.95, dash); };
    this.squares = function (p, n, col, s, kind) { stops(g, self.pts(p, n), col, col, s || 5, kind); };
    this.ring = function (i, col, s) { glyph(g, 'ring', self.X(i), self.Y(i), (s || 12) * 0.62, col); };
    // a number box on a dark chip so the digits never sit on the dots, nudged to stay inside the canvas
    // opt.tagSize (px, default 12) sets the type; a tag that would sit on another tag drawn since begin() moves to the nearest free corner of its dot
    this.tag = function (i, text, fg, bg) {
      var nowT = performance.now(); if (nowT - tagT > 30) placed.length = 0; tagT = nowT;
      var fs = opt.tagSize || 12, hh = Math.round(fs * 1.85);
      g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.font = '600 ' + fs + 'px "IBM Plex Mono", monospace'; g.textBaseline = 'middle';
      var w = g.measureText(text).width + 12, cx = self.X(i), cy = self.Y(i), x, y, k, tries = [[12, -14], [12, 16], [-12 - w, -14], [-12 - w, 16], [12, -14 - hh], [-12 - w, 16 + hh], [12, 16 + hh]], hit = function (a, b) { for (var q = 0; q < placed.length; q++) { var p = placed[q]; if (a < p[0] + p[2] + 3 && a + w > p[0] - 3 && b - hh / 2 < p[1] + p[3] / 2 + 3 && b + hh / 2 > p[1] - p[3] / 2 - 3) return true; } return false; };
      for (k = 0; k < tries.length; k++) {
        x = cx + tries[k][0]; y = cy + tries[k][1];
        if (x + w > self.W - 2) x = cx - 12 - w; if (y < hh / 2) y = cy + 16; if (y > self.H - hh / 2) y = cy - 14; if (x < 2) x = 2;
        if (!hit(x, y)) break;
      }
      x = Math.round(x); y = Math.round(y); placed.push([x, y, w, hh]);
      g.fillStyle = bg || C.night; g.fillRect(x, y - hh / 2, w, hh); g.strokeStyle = fg || C.ink; g.lineWidth = 1; g.strokeRect(x + 0.5, y - hh / 2 + 0.5, w - 1, hh - 1);
      g.fillStyle = fg || C.ink; g.fillText(text, x + 6, y + 0.5); g.restore();
    };
  }

  var PV = null, pvP = null, AU = null, plist = [], pk = -1, onstate = null, seenN = {};
  function pv() {
    if (PV) return Promise.resolve(PV);
    if (!pvP) pvP = j('../loop/data/pv.json').then(function (x) { PV = x.a; return PV; });
    return pvP;
  }
  function title(i) { return PV && PV[i] ? PV[i][0] : null; }
  function playing() { return pk >= 0; }
  // the front, when a wall plays inside it, hears when a walk ends and when a clip starts
  function tell(ev) { try { if (window.parent && window.parent !== window) { var n = parseInt(document.body.getAttribute('data-wall'), 10) || 0; window.parent.postMessage({ sm: 'wall', wall: n ? WALLS[n - 1][0] : '', ev: ev }, location.origin); } } catch (e) {} }
  function stop() { var ended = pk >= 0 && pk >= plist.length - 1, was = !!(AU && !AU.paused); if (AU) AU.pause(); pk = -1; if (onstate) onstate(-1, null); if (ended) tell('end'); else if (was) tell('stop'); }
  function next(k) {
    while (k < plist.length && !(PV && PV[plist[k].i])) k++;
    if (k >= plist.length) { stop(); return; }
    if (!AU) { AU = new Audio(); AU.volume = 0.25; AU.addEventListener('ended', function () { if (pk >= 0) next(pk + 1); }); AU.addEventListener('error', function () { if (pk >= 0) next(pk + 1); }); }
    var t = PV[plist[k].i], i = plist[k].i; pk = k; AU.src = t[1]; beat0 = performance.now();
    // the same artist again on this page: start the clip later each time (0, 8, 16 seconds), so a repeat never sounds like a stuck record
    var again = seenN[i] || 0; seenN[i] = again + 1;
    var at = plist[k].at != null ? plist[k].at : (again % 3) * 8;
    if (at > 0) AU.addEventListener('loadedmetadata', function f() { AU.removeEventListener('loadedmetadata', f); if (pk !== k) return; var d = AU.duration; try { AU.currentTime = isFinite(d) && d > 0 ? Math.min(at, Math.max(0, d - 8)) : at; } catch (e) {} });
    var pr = AU.play(); if (pr && pr.catch) pr.catch(function () {});
    if (k === 0) tell('play');
    if (onstate) onstate(k, { title: t[0], tag: plist[k].tag, i: i, at: at, again: again });
  }
  // list = [{i: artist index, tag: 'a' | 'b', at: seconds (optional)}]; one preview at a time, only after a tap; onst(k, info) is told every change, k = -1 when stopped
  // again(info): the words for a repeat, '' the first time
  function again(info) { return info && info.again ? (info.at ? ', heard before, so this plays a later part' : ', heard before, from the top') : ''; }
  function play(list, onst) { onstate = onst; plist = list; return pv().then(function () { next(0); }, function () { if (onst) onst(-1, null); }); }

  var liveT = null, liveN = 0;
  var beat0 = 0;

  /* ---------- the beat of the clip that is playing: the preview is fetched once more (Apple allows it), decoded, and its onsets give a period and a phase; the pulse then follows the element's own clock ---------- */
  var BT = {}, BTp = {}, SYNC = null;
  // onset strength per frame from the log energy of the full band and of the lows, then the period by autocorrelation with a soft pull toward 120, then the phase that lands on the most onsets
  function track(ab) {
    var sr = ab.sampleRate, n = ab.length, hop = 512, win = 1024, nf = Math.floor((n - win) / hop);
    if (nf < 120) return null;
    var x = ab.getChannelData(0), y = ab.numberOfChannels > 1 ? ab.getChannelData(1) : null;
    var env = new Float32Array(nf), lo = new Float32Array(nf), lp = 0, a = Math.exp(-6.2832 * 180 / sr), f, k, v, e, el;
    for (f = 0; f < nf; f++) {
      e = 0; el = 0;
      for (k = f * hop; k < f * hop + win; k++) { v = y ? 0.5 * (x[k] + y[k]) : x[k]; lp = a * lp + (1 - a) * v; e += v * v; el += lp * lp; }
      env[f] = Math.log(1e-7 + e / win); lo[f] = Math.log(1e-7 + el / win);
    }
    var on = new Float32Array(nf), tot = 0;
    for (f = 1; f < nf; f++) { on[f] = Math.max(0, env[f] - env[f - 1]) + 1.5 * Math.max(0, lo[f] - lo[f - 1]); tot += on[f]; }
    if (tot < 1e-3) return null;
    var fps = sr / hop, lmin = Math.round(fps * 60 / 200), lmax = Math.round(fps * 60 / 60), lag, r, best = -1, bl = 0, ac = new Float32Array(lmax + 2);
    for (lag = lmin; lag <= lmax; lag++) {
      r = 0; for (f = 0; f + lag < nf; f++) r += on[f] * on[f + lag]; r /= (nf - lag);
      ac[lag] = r;
      var bpm = 60 * fps / lag, pr = Math.exp(-0.5 * Math.pow(Math.log(bpm / 120) / Math.LN2 / 0.9, 2));
      if (r * pr > best) { best = r * pr; bl = lag; }
    }
    if (!bl) return null;
    var l0 = bl, l1 = bl; if (bl > lmin && bl < lmax) { var d = (ac[bl + 1] - ac[bl - 1]) / (2 * (2 * ac[bl] - ac[bl - 1] - ac[bl + 1]) || 1); if (d > -0.5 && d < 0.5) l1 = bl + d; }
    var per = l1, ph = 0, bs = -1, p, q, sum;
    for (p = 0; p < l0; p++) { sum = 0; for (q = p; q < nf; q += per) sum += on[Math.round(q)] || 0; if (sum > bs) { bs = sum; ph = p; } }
    return { per: per / fps, ph: ph / fps + win / (2 * sr), bpm: Math.round(60 * fps / per), on: on, fps: fps, off: win / (2 * sr) };
  }
  function analyze(url) {
    if (!url || BT[url] || BTp[url]) return;
    var OC = root.OfflineAudioContext || root.webkitOfflineAudioContext, AC = root.AudioContext || root.webkitAudioContext;
    if (!root.fetch || !(OC || AC)) return;
    try { if (navigator.connection && navigator.connection.saveData) return; } catch (e) {}
    BTp[url] = fetch(url, { mode: 'cors' }).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
      var ctx = OC ? new OC(1, 44100, 44100) : new AC();
      return new Promise(function (res, rej) { var pr = ctx.decodeAudioData(buf, res, rej); if (pr && pr.then) pr.then(res, rej); }).then(function (ab) { if (!OC && ctx.close) ctx.close(); return ab; });
    }).then(function (ab) { BT[url] = track(ab) || false; }).catch(function () { BT[url] = false; });
  }
  // the pulse: on the clip's own beat when it is known, else a 120 beats-a-minute grid from the moment the clip started
  // a steady media clock: the element's currentTime is coarse on some phones, so run our own and resync when it moves
  var CK = { el: null, t: 0, p: 0 };
  function clock(el) {
    var now = performance.now(), ct = el.currentTime;
    if (CK.el !== el || Math.abs(ct - (CK.t + (now - CK.p) / 1000)) > 0.12 || el.paused) { CK.el = el; CK.t = ct; CK.p = now; return ct; }
    if (ct !== CK.lastCt) { CK.lastCt = ct; var est = CK.t + (now - CK.p) / 1000; CK.t = est + (ct - est) * 0.25; CK.p = now; }
    return CK.t + (now - CK.p) / 1000;
  }
  // re-pick the phase from the onsets within four seconds of where the clip is, so a tempo that drifts does not pull the pulse off
  function relock(b, t) {
    if (b.lockAt !== undefined && Math.abs(t - b.lockAt) < 2) return;
    b.lockAt = t; var fps = b.fps, on = b.on, per = b.per * fps, c = t * fps, lo = Math.max(0, Math.round(c - 4 * fps)), hi = Math.min(on.length - 1, Math.round(c + 4 * fps));
    if (hi - lo < per * 3) return;
    var steps = Math.max(8, Math.round(per)), bs = -1, bp = 0, k, q, sum;
    for (k = 0; k < steps; k++) { var p0 = lo + per * k / steps; sum = 0; for (q = p0; q <= hi; q += per) sum += on[Math.round(q)] || 0; if (sum > bs) { bs = sum; bp = p0; } }
    b.ph = bp / fps + b.off;
  }
  var LAG = 0.09; // seconds the sound trails the clock on a typical phone speaker or wired set; bluetooth is more
  function beat() {
    var el = SYNC, b = el && BT[el.currentSrc || el.src], u;
    if (b && !el.paused) { var tc = clock(el); if (b.on) relock(b, tc); var t = tc - LAG - b.ph; u = ((t % b.per) + b.per) % b.per / b.per; }
    else u = ((performance.now() - beat0) % 500) / 500;
    return Math.pow(1 - u, 2.2);
  }
  // beats a minute of the clip that is playing, or 0 while it is not known yet
  function bpm() { var el = SYNC, b = el && BT[el.currentSrc || el.src]; return b ? b.bpm : 0; }
  function live(fn) {
    still(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { fn(); return; }
    var id = ++liveN, last = 0;
    var step = function (t) { if (id !== liveN) return; liveT = requestAnimationFrame(step); if (t - last < 30) return; last = t; fn(); };
    liveT = requestAnimationFrame(step);
  }
  function still() { liveN++; if (liveT) cancelAnimationFrame(liveT); liveT = null; }
  // the pulse around the stop that is playing now: rings that breathe
  function pulse(g, x, y, col, r) { r = r || 16; var b = beat(); g.save(); g.strokeStyle = col; g.lineWidth = 2; g.globalAlpha = 0.95 - 0.5 * b; g.beginPath(); g.arc(x, y, r + 7 * b, 0, 6.2832); g.stroke(); g.globalAlpha = 0.45 - 0.3 * b; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r + 7 * b + 9, 0, 6.2832); g.stroke(); g.restore(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function famKey(el, D, ids) { if (!el || !D) return; var seen = {}, h = ''; (ids || D.fam.map(function (_, k) { return k; })).forEach(function (i) { var f = ids ? D.fam[D.f[i]] : D.fam[i]; if (!f || seen[f]) return; seen[f] = 1; h += '<span><i style="background:' + (FAMC[f] || C.mute) + '"></i>' + esc(f) + '</span>'; }); el.innerHTML = h; }

  /* ---------- sound: one control. #wk-go lives in the sticky nav on every wall and every width, so stop and start are always on screen. every preview and voice respects it ---------- */
  var SND = false, ELS = [], chip = null, stopped = false, blocked = [], navEl = null;
  var FRAMED = false; try { FRAMED = !!(root.parent && root.parent !== root); } catch (e) { FRAMED = true; }
  // on its own page a wall is ready to sound at the first press; inside the front it follows the front
  if (FRAMED) { try { SND = localStorage.getItem('sm_sound') === '1'; } catch (e) {} } else SND = true;
  function fire(n, d) { try { document.dispatchEvent(new CustomEvent(n, { detail: d })); } catch (e) {} }
  function chipLabel() { if (!chip) return; chip.innerHTML = SND ? 'sound on' : 'sound off<span class="wk-tl">, tap to hear</span>'; chip.setAttribute('aria-pressed', SND ? 'true' : 'false'); chip.classList.toggle('on', SND); }
  function setSound(on) {
    var was = SND; SND = !!on; try { localStorage.setItem('sm_sound', SND ? '1' : '0'); } catch (e) {}
    if (SND) stopped = false;
    ELS.forEach(function (a) { a.muted = !SND; }); if (SND) glow(); chipLabel(); if (goBtn) goState();
    if (!SND && root.speechSynthesis) try { root.speechSynthesis.cancel(); } catch (e) {}
    if (was !== SND) fire(SND ? 'wk:sound' : 'wk:sound-off', { on: SND });
  }
  function nudge() { if (!chip) return; chip.classList.add('nudge'); clearTimeout(nudge.t); nudge.t = setTimeout(function () { chip.classList.remove('nudge'); }, 2200); }
  // the page's own Audio / video element joins the kit: muted with the sound, counted by the stop pill. play() joins it too, so this is only needed for an element that plays before the first press
  function track_(a) {
    if (!a || ELS.indexOf(a) >= 0) return a; ELS.push(a); a.muted = !SND;
    ['playing', 'pause', 'ended', 'emptied'].forEach(function (ev) { a.addEventListener(ev, function () { if (ev === 'playing') { var k = blocked.indexOf(a); if (k >= 0) blocked.splice(k, 1); SYNC = a; glow(); } setTimeout(goState, 60); }); });
    return a;
  }
  var opPlay = null;
  function block(el) { if (blocked.indexOf(el) < 0) blocked.push(el); goState(true); fire('wk:blocked', { el: el }); }
  if (root.HTMLMediaElement && !HTMLMediaElement.prototype.__wk) {
    var op = opPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      var el = this; track_(el);
      el.muted = !SND; if (!SND) nudge();
      SYNC = el; beat0 = performance.now(); analyze(el.currentSrc || el.src); tell('play');
      var r = op.apply(el, arguments);
      // a browser that refuses sound until a tap: the pill says so, and the next press on it retries
      if (r && r.then) r.then(null, function (e) { if (e && e.name === 'NotAllowedError') block(el); });
      return r;
    };
    HTMLMediaElement.prototype.__wk = 1;
  }
  if (root.speechSynthesis && !root.speechSynthesis.__wk) {
    var osp = root.speechSynthesis.speak.bind(root.speechSynthesis);
    root.speechSynthesis.speak = function (u) { if (!SND) { nudge(); return; } return osp(u); };
    root.speechSynthesis.__wk = 1;
  }
  /* the whole picture breathes with the clip: a small lift in brightness on each beat. flat color, no blur */
  var GLW = { on: false, cv: null, last: -1, t: 0 };
  function glowCv() { var cs = document.querySelectorAll('canvas'), best = null, ba = 0, i, r; for (i = 0; i < cs.length; i++) { r = cs[i].getBoundingClientRect(); if (r.width * r.height > ba) { ba = r.width * r.height; best = cs[i]; } } return best || document.getElementById('map'); }
  function glowStep(t) {
    var el = SYNC, on = SND && el && !el.paused && !el.ended && blocked.indexOf(el) < 0;
    if (!on) { GLW.on = false; if (GLW.cv) GLW.cv.style.filter = ''; GLW.last = -1; return; }
    requestAnimationFrame(glowStep); if (t - GLW.t < 33) return; GLW.t = t;
    var v = Math.round((BT[el.currentSrc || el.src] ? 14 : 5) * beat());
    if (v === GLW.last) return; GLW.last = v; if (!GLW.cv || !GLW.cv.isConnected) GLW.cv = glowCv(); if (GLW.cv) GLW.cv.style.filter = v ? 'brightness(' + (1 + v / 100) + ')' : '';
  }
  function glow() { if (GLW.on || matchMedia('(prefers-reduced-motion: reduce)').matches) return; GLW.on = true; GLW.cv = glowCv(); requestAnimationFrame(glowStep); }
  function sounding() { return pk >= 0 || ELS.some(function (a) { return !a.paused && !a.ended; }); }

  /* ---------- the top: a strip (what this shows, the key), then the sticky nav that carries the one sound button ---------- */
  var WALLS = [['loop', 'walk the loop'], ['two', 'the two of you'], ['taste', 'the taste test'], ['haunted', 'the haunted night'], ['seeds', 'the two seeds'], ['undo', 'undo a year'], ['blind', 'blind or named'], ['booth', 'the confession booth'], ['slow', 'the slow room'], ['tug', 'tug of two hands'], ['telephone', 'telephone'], ['stutter', 'the stutter'], ['meet', 'meet in the middle'], ['hold', 'hold to keep'], ['shake', 'shake the shuffle'], ['pour', 'the pour'], ['applause', 'clap to skip'], ['way', 'draw the long way'], ['stand', 'where you land'], ['scrub', 'scrub by ear'], ['longhold', 'the long hold'], ['crossings', 'family crossings'], ['radio', 'draw a radio'], ['hand', 'whose finger'], ['chorus', 'the chorus']];
  var KEYS = {
    press: ['my press', 'a play i pressed myself', '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 1Q10 10 19 10Q10 10 10 19Q10 10 1 10Q10 10 10 1Z" fill="#21f6bc"/></svg>', '#21f6bc'],
    auto: ['auto-play', 'its own next pick, nobody pressed', '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="#8b6fd6" stroke-width="2.4"/></svg>', '#8b6fd6'],
    shuffle: ['shuffle', 'a random next pick', '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 1.5L17 10L10 18.5L3 10Z" fill="#f5a623"/></svg>', '#f5a623'],
    alike: ['sounds alike', 'nearest neighbors on the sound map', '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M2 14L10 8L18 12" fill="none" stroke="#efe9ff" stroke-width="1.2"/><circle cx="10" cy="8" r="2.4" fill="#efe9ff"/></svg>', '#efe9ff'],
    own: ['my songs', 'songs i made', '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><circle cx="10" cy="10" r="8.4" fill="none" stroke="#ffd36b" stroke-width="1.3"/><path d="M10 3.5Q10 10 16.5 10Q10 10 10 16.5Q10 10 3.5 10Q10 10 10 3.5Z" fill="#ffd36b"/></svg>', '#ffd36b']
  };
  var CSS = '#wk-strip,#wk-nav,#wk-how{font-family:"Instrument Sans",system-ui,sans-serif;background:#06010f;color:#efe9ff;box-sizing:border-box}html{scroll-padding-top:calc(var(--nh,45px) + 12px)}' +
    '#wk-strip{display:flex;flex-wrap:wrap;align-items:center;gap:12px 28px;padding:16px 48px;border-bottom:1px solid #2a2140}#wk-strip.wk-off{display:none}' +
    '#wk-strip .wk-txt{flex:1 1 300px;max-width:560px}#wk-strip .wk-do,#wk-how .wk-do{margin:6px 0 0;font:500 14px/1.4 "IBM Plex Mono",ui-monospace,monospace;color:#efe9ff}#wk-strip .wk-do b,#wk-how .wk-do b{font-weight:600;color:#06010f;background:#efe9ff;padding:1px 6px;border-radius:4px 7px 4px 6px;margin-right:4px}#wk-strip .wk-line,#wk-how .wk-line{margin:0;font:500 17px/1.4 "Instrument Sans",system-ui,sans-serif;color:#efe9ff}' +
    '#wk-strip .wk-keys,#wk-how .wk-keys{display:flex;flex-wrap:wrap;gap:6px 14px;margin:0;padding:0;list-style:none}' +
    '#wk-strip .wk-keys li,#wk-how .wk-keys li{display:inline-flex;align-items:center;gap:7px;font:500 13px/1.2 "Instrument Sans",system-ui,sans-serif;color:var(--c)}' +
    '#wk-strip .wk-keys li svg,#wk-how .wk-keys li svg{flex:none}' +
    '#wk-snd{font:500 14px/1.1 "IBM Plex Mono",ui-monospace,monospace;min-height:44px;min-width:44px;padding:0 18px;border-radius:22px;border:1.5px solid #efe9ff;background:transparent;color:#efe9ff;cursor:pointer}' +
    '#wk-snd.on{background:#efe9ff;border-color:#efe9ff;color:#06010f}#wk-nav #wk-snd,#wk-snd{display:none!important}' +
    '#wk-go{flex:0 1 auto;min-width:0;max-width:100%;font:600 14px/1.1 "IBM Plex Mono",ui-monospace,monospace;min-height:44px;padding:0 20px;border-radius:22px;border:0;background:#efe9ff;color:#06010f;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-left:6px}#wk-go[hidden]{display:none}#wk-go:hover{background:#fff}#wk-go.on{background:transparent;color:#efe9ff;box-shadow:inset 0 0 0 1.5px #efe9ff}#wk-go.on:hover{background:#1a1230}' +
    '#wk-snd.nudge{background:#efe9ff;border-color:#efe9ff;color:#06010f}' +
    '#wk-strip .wk-pos{margin:0 0 0 auto;font:500 13px/1.2 "IBM Plex Mono",ui-monospace,monospace;color:#9a90b8;white-space:nowrap;flex:none;min-width:max-content}' +
    '#wk-strip .wk-pos a{color:#efe9ff}' +
    '#wk-nav{position:sticky;top:0;z-index:60;display:flex;align-items:center;gap:6px;min-height:52px;padding:0 48px;border-bottom:1px solid #2a2140;overflow-x:auto;overflow-y:hidden;scrollbar-width:none}#wk-nav::-webkit-scrollbar{display:none}' +
    '#wk-nav #wk-snd{flex:none;min-height:44px;padding:0 14px;font-size:12.5px;margin-right:4px}#wk-nav a,#wk-nav .wk-what{flex:none;display:inline-flex;align-items:center;min-height:44px;padding:0 14px;color:#efe9ff;text-decoration:none;font:500 13px/1 "IBM Plex Mono",ui-monospace,monospace;white-space:nowrap;border-radius:22px;background:transparent;border:0;cursor:pointer}' +
    '#wk-nav .wk-mini{flex:1 1 0;min-width:0;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal;padding:0 14px;font:500 13px/1.25 "Instrument Sans",system-ui,sans-serif;color:#c9c0e4}' +
    '#wk-nav .wk-what[aria-expanded=true]{background:#1a1230}#wk-nav .wk-what .q{display:none}' +
    '#wk-how{position:fixed;left:0;right:0;top:var(--nh,52px);z-index:59;padding:14px 48px 16px;border-bottom:1px solid #2a2140;display:flex;flex-wrap:wrap;gap:10px 28px;align-items:flex-start}#wk-how[hidden]{display:none}#wk-how .wk-txt{flex:1 1 300px;max-width:560px}' +
    '.wk-tip{position:absolute;z-index:3;pointer-events:none;font:500 12px/1.4 "IBM Plex Mono",monospace;color:#f2eefa;background:#06010f;border:1px solid #2a2140;padding:4px 8px;border-radius:6px 9px 6px 8px;width:max-content;max-width:min(260px,calc(100% - 8px));white-space:normal;overflow-wrap:anywhere}.wk-tip i{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 4px 0 2px;vertical-align:-1px}#wk-nav a:hover,#wk-nav .wk-what:hover{background:#1a1230}#wk-nav a[aria-disabled]{opacity:.35;pointer-events:none}' +
    '.wk-hint{position:absolute;z-index:4;pointer-events:none;font:500 12px/1.4 "IBM Plex Mono",monospace;color:#06010f;background:#efe9ff;padding:4px 9px;border-radius:6px 9px 6px 8px;width:max-content;max-width:min(240px,calc(100% - 8px));overflow-wrap:anywhere}' +
    '#wk-nav a:focus-visible,#wk-nav button:focus-visible,#wk-strip a:focus-visible,#wk-strip button:focus-visible{outline:2px solid #efe9ff;outline-offset:-2px}' +
    // framed: the front already shows the question and the rail, so only the one sound pill stays
    'html.wk-framed #wk-strip,html.wk-framed #wk-how,html.wk-framed .eyebrow,html.wk-framed #wk-nav>a,html.wk-framed #wk-nav .wk-what,html.wk-framed #wk-nav .wk-mini,html.wk-framed #wk-snd{display:none!important}html.wk-framed #wk-nav{justify-content:flex-end;padding:0 12px}html.wk-framed #wk-nav.wk-nogo{display:none}html.wk-noeb .eyebrow{display:none}' +
    '#wk-strip .wk-pos a,.eyebrow a{position:relative}.eyebrow{min-width:0}.eyebrow a{flex:none;white-space:nowrap}#wk-strip .wk-pos a::after,.eyebrow a::after{content:"";position:absolute;left:-4px;right:-4px;top:-14px;bottom:-14px}' +
    '@media(max-width:1099px){#wk-nav .wk-mini{display:none}#wk-nav a.sp{margin-left:auto}}@media(min-width:1100px){#wk-nav a.sp{margin-left:0}}' +
    '@media(max-width:900px){#wk-nav a .nm{display:none}#wk-nav .wk-what .t{display:none}#wk-nav .wk-what .q{display:inline}#map{height:var(--map-h,min(100vw,46vh))}body[data-map=short]{--map-h:min(88vw,38vh)}}' +
    '@media(max-width:700px){#wk-strip{padding:10px 16px;gap:8px 16px}#wk-strip .wk-pos,.eyebrow{display:none}#wk-strip .wk-line{font-size:15px}#wk-strip .wk-do{font-size:12.5px;margin-top:4px}#wk-snd{white-space:nowrap;padding:0 12px;font-size:12.5px}#wk-nav{padding:0 12px}#wk-nav a,#wk-nav .wk-what{padding:0 10px}#wk-how{padding:12px 16px}.wk-noeb .eyebrow{display:none}}' +
    '@media(max-width:480px){#wk-snd .wk-tl{display:none}#wk-nav a,#wk-nav .wk-what{padding:0 8px;font-size:12.5px}#wk-go{padding:0 14px;font-size:13px;margin-left:2px}#wk-nav.wk-c a[rel]{display:none}#wk-nav.wk-c #wk-go{margin-left:auto}}@media(max-width:360px){#wk-nav{gap:2px;padding:0 8px}#wk-nav a{padding:0 7px}}' +
    // the key on the picture: open on a roomy desk map, a one-line chip everywhere else. --wk-leg-left / --wk-leg-bottom move it; --wk-leg-h on the map says how tall it is
    '.wk-leg{position:absolute;left:var(--wk-leg-left,12px);bottom:var(--wk-leg-bottom,12px);z-index:2;max-width:min(330px,calc(100% - 24px));background:rgba(6,1,15,.92);border:1px solid #2a2140;border-radius:8px 11px 8px 10px;padding:0 12px;box-sizing:border-box}.wk-leg summary{min-height:40px;display:flex;align-items:center;gap:8px;cursor:pointer;list-style:none;font:500 12px/1 "IBM Plex Mono",ui-monospace,monospace;letter-spacing:.14em;color:#9a90b8}.wk-leg summary::-webkit-details-marker{display:none}.wk-leg summary::after{content:"\\2212";margin-left:auto;color:#efe9ff}.wk-leg:not([open]) summary::after{content:"+"}' +
    '.wk-leg ul.read{margin:0 0 8px;font-size:13px}.wk-leg ul.read li{margin:0 0 5px}.wk-leg ul.read small{display:block;color:#9a90b8;font-size:12px;line-height:1.35;margin-top:1px}.wk-leg.tight ul.read small{display:none}.wk-leg .wk-fams{display:flex;flex-wrap:wrap;gap:3px 10px;margin:0 0 8px;font:500 12px/1.2 "IBM Plex Mono",ui-monospace,monospace;color:#efe9ff}.wk-leg .wk-fams span{display:inline-flex;align-items:center;gap:5px}.wk-leg .wk-fams i{display:block;width:9px;height:9px;border-radius:50%;flex:none}.wk-leg .wk-item{display:flex;align-items:center;gap:8px;margin:0 0 5px;font:500 13px/1.3 "Instrument Sans",system-ui,sans-serif}.wk-leg .wk-item svg{flex:none}.wk-leg .wk-note{margin:0 0 8px;font:12px/1.4 "IBM Plex Mono",ui-monospace,monospace;color:#9a90b8}' +
    '[data-key-pos=top] .wk-leg,[data-key-pos=top-right] .wk-leg{top:var(--wk-leg-top,12px);bottom:auto}[data-key-pos=right] .wk-leg,[data-key-pos=top-right] .wk-leg{left:auto;right:var(--wk-leg-right,12px)}html.wk-framed .wk-leg{max-width:min(300px,calc(100% - 24px))}@media(max-width:900px){.wk-leg summary{min-height:44px}.wk-leg{max-width:calc(100% - 24px)}}' +
    // opt-outs for the shared layout (wall.css makes #side an inner scroller): body.flow = page scrolls, map stays pinned; body.tight = denser column; body[data-map=short] / --map-h = shorter pinned map on a phone
    '@media(min-width:901px){body.flow .wrap,body[data-flow] .wrap{height:auto;min-height:calc(100vh - var(--sh,0px));min-height:calc(100dvh - var(--sh,0px))}body.flow #side,body[data-flow] #side{overflow:visible;height:auto}body.flow #map,body[data-flow] #map{position:sticky;top:var(--nh,52px);align-self:start;z-index:1;height:max(420px,calc(100vh - var(--nh,52px) - var(--hh,0px)));height:max(420px,calc(100dvh - var(--nh,52px) - var(--hh,0px)))}body.flow #more,body[data-flow] #more{display:none!important}}' +
    'body.tight #head,body[data-tight] #head{padding:14px 32px 12px}body.tight #side,body[data-tight] #side{padding:20px 32px 24px}body.tight .big,body[data-tight] .big,.big.sm{font-size:clamp(48px,min(7vw,18cqi),72px)}body.tight section,body[data-tight] section{padding:16px 0}' +
    'details.fine{border-top:1px solid #2a2140;margin:8px 0 0}details.fine summary{min-height:44px;display:flex;align-items:center;gap:10px;cursor:pointer;font:500 12px "IBM Plex Mono",monospace;letter-spacing:.14em;color:#9a90b8;list-style:none}' +
    'details.fine summary::-webkit-details-marker{display:none}details.fine summary::before{content:"+";display:inline-flex;width:22px;height:22px;align-items:center;justify-content:center;border:1px solid #2a2140;color:#efe9ff}details.fine[open] summary::before{content:"\\2212"}' +
    'details.fine p{font:13px/1.6 "IBM Plex Mono",monospace;color:#9a90b8;margin:0 0 10px;max-width:560px}';
  function esca(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  // the one button a wall plays from: the wall names it (WK.primary = el or selector) or the first play-shaped button on the page
  var goBtn = null, PRIM = null, GO = { label: null, none: false, dup: true };
  // walls whose first action is not named play/hear: the selectors to try in order, the first enabled visible one wins
  var PRIMS = { loop: ['#hear'], two: ['#hear'], shake: ['#dl'], telephone: ['#cands button'], way: ['#wm', '#draw'], scrub: ['#hear'], radio: [] };
  function slug() { var n = parseInt(document.body.getAttribute('data-wall'), 10) || 0; return n ? WALLS[n - 1][0] : ''; }
  // not named live: a second function live in this scope would replace the redraw loop that WK.live exports
  function shown(b) { return b && !b.disabled && !b.hidden && b.offsetParent; }
  function primary() {
    if (typeof PRIM === 'string') return document.querySelector(PRIM);
    if (PRIM) return PRIM;
    var ov = PRIMS[slug()];
    if (ov) { for (var o = 0; o < ov.length; o++) { var e = document.querySelector(ov[o]); if (shown(e)) return e; } return null; }
    var bs = document.querySelectorAll('main button, body > button, .wall button, section button, button'), i, b, t;
    for (i = 0; i < bs.length; i++) { b = bs[i]; if (b.closest('#wk-strip, #wk-nav, #wk-how') || b.disabled || b.hidden || !b.offsetParent) continue; t = (b.textContent || '').trim().toLowerCase(); if (/^(play|hear|listen|walk|place|pick|deal|start|hold at|read all)/.test(t) && !/^(play\/pause|stop|start over|start again)/.test(t)) return b; }
    return null;
  }
  // data-go on the body: none (the pill shows only while something sounds), sound (a plain "turn the sound on" that appears only when sound is off); data-go-label sets the idle words
  function goMode() { var m = GO.none ? 'none' : (document.body.getAttribute('data-go') || '').toLowerCase(); return m === 'none' || m === 'sound' ? m : ''; }
  function start() { var b = primary(); if (!b || b.getAttribute('aria-pressed') === 'true') return; try { b.click(); } catch (e) {} }
  // inside the front, with sound on, a wall starts itself once its play button exists (the press that opened it counts as the gesture)
  var autoN = 0;
  function pin(ms) { var until = Date.now() + ms, g = function () { if (Date.now() > until) { root.removeEventListener('scroll', g); return; } if (root.pageYOffset) try { root.scrollTo(0, 0); } catch (x) {} }; root.addEventListener('scroll', g, { passive: true }); g(); }
  function autostart() { if (sounding() || blocked.length || stopped || autoN++ > 20) return; var b = primary(); if (b) { if (b.getAttribute('aria-pressed') === 'true') return; try { b.click(); } catch (e) {} } setTimeout(autostart, 400); }
  // on = something is sounding, or the wall's own toggle says a run is under way (the gap between two clips). the off state waits a beat so the pill never flickers to play between clips
  var offT = 0, wasOn = false;
  // the wall's own play button is on screen: the pill steps aside (it comes back once that button scrolls away, as stop, or whenever the sound is off)
  function seen(b) { var r = b.getBoundingClientRect(), pad = goBtn && goBtn.style.visibility === 'hidden' ? 0 : 64; return r.width > 0 && r.bottom > 60 && r.top < root.innerHeight - 8 - pad && r.right > 0 && r.left < root.innerWidth; }
  function goText(pb) { var l = GO.label != null ? GO.label : document.body.getAttribute('data-go-label'); if (typeof l === 'function') l = l(pb); return l ? String(l) : goLabel(pb); }
  function goState(force) {
    if (!goBtn) return;
    var pb = primary(), run = !!(pb && pb.getAttribute('aria-pressed') === 'true'), aud = ELS.some(function (a) { return !a.paused && !a.ended && blocked.indexOf(a) < 0; }), on = SND && (pk >= 0 || run || aud), md = goMode();
    if (blocked.length && SND && !aud) on = false;
    if (!on && wasOn && SND && force !== true) { clearTimeout(offT); offT = setTimeout(function () { goState(true); }, 700); return; }
    wasOn = on; var tx, hid = false, dup = '';
    if (on) tx = '■ stop the sound';
    else if (blocked.length && SND) tx = '▶ tap to hear';
    else if (!SND) { tx = '▶ turn the sound on'; if (GO.dup && pb && /(hear|play|listen|sound)/i.test(pb.textContent || '') && seen(pb)) dup = 'hidden'; }
    else if (md === 'none' || md === 'sound') { tx = ''; hid = true; }
    else if (pb) { tx = '▶ ' + (run ? 'sound on' : goText(pb)); if (GO.dup && seen(pb)) dup = 'hidden'; }
    else { tx = ''; hid = true; }
    goBtn.__on = on; if (goBtn.hidden !== hid) goBtn.hidden = hid; if (goBtn.style.visibility !== dup) goBtn.style.visibility = dup; if (goBtn.textContent !== tx) goBtn.textContent = tx; if (goBtn.classList.contains('on') !== on) goBtn.classList.toggle('on', on);
    goBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); if (navEl) { var ng = hid || (dup === 'hidden' && document.documentElement.classList.contains('wk-framed')); if (navEl.classList.contains('wk-nogo') !== ng) { navEl.classList.toggle('wk-nogo', ng); try { root.dispatchEvent(new Event('resize')); } catch (xr) {} } }
  }
  // stop: a wall whose own button is a toggle is pressed off, every clip pauses, and nothing sounds again until the next press
  function hush() { var pb = primary(); if (pb && pb.getAttribute('aria-pressed') === 'true') { try { pb.click(); } catch (e) {} } try { stop(); } catch (x0) {} ELS.forEach(function (a) { try { a.pause(); } catch (x) {} }); if (root.speechSynthesis) try { root.speechSynthesis.cancel(); } catch (x) {} setSound(false); stopped = true; wasOn = false; try { document.dispatchEvent(new CustomEvent('wk:hush')); } catch (x1) {} setTimeout(function () { goState(true); }, 80); }
  // the wall can name it (data-go on its button); else the button's words, child by child so a number badge keeps its space, cut at a word
  function goLabel(pb) {
    var d = pb.getAttribute('data-go'); if (d) return d;
    var t = '';
    Array.prototype.forEach.call(pb.childNodes, function (x) { var s = x.textContent || ''; if (/[\p{L}\p{N}]$/u.test(t) && /^[\p{L}\p{N}]/u.test(s)) t += ' '; t += s; });
    t = t.trim().replace(/\s+/g, ' ').toLowerCase().replace(/^▶\s*/, '');
    if (t.length <= 32) return t;
    var c = t.slice(0, 31), sp = c.lastIndexOf(' ');
    return (sp > 8 ? c.slice(0, sp) : c).replace(/[\s,;:·]+$/, '') + '…';
  }

  /* ---------- keys: the strip row (WK.keys), and the box on the picture (WK.legend) ---------- */
  function keyItem(k) {
    if (typeof k === 'string') { var p = k.split(':'), d = KEYS[p[0]]; return d ? { label: p[1] || d[0], title: d[1], svg: d[2], color: d[3] } : null; }
    return k && k.label ? { label: k.label, title: k.title || '', svg: k.svg || '', color: k.color || '#efe9ff' } : null;
  }
  function keyLis(list) { return (list || []).map(keyItem).filter(Boolean).map(function (d) { return '<li style="--c:' + esca(d.color) + '" title="' + esca(d.title) + '">' + d.svg + esc(d.label) + '</li>'; }).join(''); }
  // WK.keys(['press', 'auto:my own', {label: 'bright line', svg: '<svg>..</svg>', color: '#efe9ff'}]): replaces the strip's key row. a wall with its own short words keeps it on one row
  function setKeys(list) {
    var ul = document.querySelector('#wk-strip .wk-keys'), s = document.getElementById('wk-strip'); if (!s) return;
    if (!ul) { ul = document.createElement('ul'); ul.className = 'wk-keys'; ul.setAttribute('aria-label', 'key'); var pos = s.querySelector('.wk-pos'); s.insertBefore(ul, pos); }
    ul.innerHTML = keyLis(list); ul.hidden = !ul.children.length;
    var hk = document.querySelector('#wk-how .wk-keys'); if (hk) hk.innerHTML = ul.innerHTML;
  }
  function famList(spec) {
    var out = [], seen = {};
    if (spec === true || spec == null) { Object.keys(FAMC).forEach(function (f) { if (f !== 'untagged') out.push(f); }); return out; }
    if (Array.isArray(spec)) { spec.forEach(function (f) { if (FAMC[f] && !seen[f]) { seen[f] = 1; out.push(f); } }); return out; }
    if (spec && spec.fam) { var ids = spec.ids; (ids || spec.fam.map(function (_, i) { return i; })).forEach(function (i) { var f = ids ? spec.fam[spec.f[i]] : spec.fam[i]; if (f && !seen[f]) { seen[f] = 1; out.push(f); } }); }
    return out;
  }
  function famHTML(names) { return names.map(function (f) { return '<span><i style="background:' + (FAMC[f] || C.mute) + '"></i>' + esc(f) + '</span>'; }).join(''); }
  var LEGS = [], legMap = null;
  // WK.legend({fams: true | D | ['jazz', ..], items: ['press', {label, svg, color}], note: 'text', open: true|false, into: el|selector}: the key box on the picture (default into #map). called again, it updates. fams: true lists every family; D (a map's data) with ids lists only the families those artists belong to
  function legend(o) {
    o = o || {};
    var into = typeof o.into === 'string' ? document.querySelector(o.into) : (o.into || document.getElementById('map')); if (!into) return null;
    var box = into.__wkleg;
    if (!box) {
      box = document.createElement('details'); box.className = 'wk-leg'; box.innerHTML = '<summary>' + esc(o.title || 'key') + '</summary>';
      if (getComputedStyle(into).position === 'static') into.style.position = 'relative';
      var side = document.getElementById('side'), key = into === document.getElementById('map') && side && side.querySelector(':scope > ul.read');
      if (key) { box.__home = document.createComment('key'); key.parentNode.insertBefore(box.__home, key); box.appendChild(key); }
      into.appendChild(box); into.__wkleg = box; LEGS.push(box);
      ['pointerdown', 'pointerup', 'touchstart', 'click', 'wheel'].forEach(function (ev) { box.addEventListener(ev, function (e) { e.stopPropagation(); }); });
      var open = o.open;
      if (open == null) { var dk = (document.body.getAttribute('data-key') || '').toLowerCase(); open = dk === 'open' ? true : dk === 'closed' ? false : (root.innerWidth > 900 && into.clientHeight >= 450); }
      box.open = !!open;
      if (box.open && o.open == null && box.offsetHeight > into.clientHeight * 0.4) box.open = false; // too tall for this picture: a one-line chip until tapped
      var meas = function () { var h = box.offsetHeight; into.style.setProperty('--wk-leg-h', (h + 24) + 'px'); box.classList.remove('tight'); if (box.open && box.offsetHeight > into.clientHeight * 0.6) box.classList.add('tight'); fire('wk:legend', { box: box, rect: legendRect() }); };
      box.addEventListener('toggle', meas); if (root.ResizeObserver) new ResizeObserver(function () { into.style.setProperty('--wk-leg-h', (box.offsetHeight + 24) + 'px'); }).observe(box); setTimeout(meas, 0);
    }
    if (o.fams != null && o.fams !== false) {
      var f = box.querySelector('.wk-fams'); if (!f) { f = document.createElement('div'); f.className = 'wk-fams'; box.appendChild(f); }
      f.innerHTML = famHTML(famList(o.fams));
    }
    if (o.items) { var it = box.querySelector('.wk-items'); if (!it) { it = document.createElement('div'); it.className = 'wk-items'; box.insertBefore(it, box.querySelector('ul.read') || box.querySelector('.wk-fams')); } it.innerHTML = o.items.map(keyItem).filter(Boolean).map(function (d) { return '<div class="wk-item" style="color:' + esca(d.color) + '">' + d.svg + esc(d.label) + '</div>'; }).join(''); }
    if (o.note != null) { var nt = box.querySelector('.wk-note'); if (!nt) { nt = document.createElement('p'); nt.className = 'wk-note'; box.appendChild(nt); } nt.textContent = o.note; }
    if (o.open != null && box.__set) box.open = !!o.open; box.__set = 1;
    return box;
  }
  // where the key box is, in the map's own pixels, so a wall can draw clear of it: {left, top, right, bottom, width, height} or null
  function legendRect(into) {
    var m = into || document.getElementById('map'), b = m && m.__wkleg; if (!b) return null;
    var mr = m.getBoundingClientRect(), r = b.getBoundingClientRect();
    return { left: r.left - mr.left, top: r.top - mr.top, right: r.right - mr.left, bottom: r.bottom - mr.top, width: r.width, height: r.height };
  }
  // a short tag at (x, y) in box, gone after a moment: the answer to "i tapped a dot and nothing happened". WK.hint(mapEl, 'no sound here', {x: 120, y: 80})
  function hint(box, text, o) {
    o = o || {}; if (!box) return null;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    var old = box.__wkhint; if (old && old.parentNode) old.parentNode.removeChild(old); clearTimeout(box.__wkht);
    var t = document.createElement('div'); t.className = 'wk-hint'; t.setAttribute('role', 'status'); t.textContent = text; box.appendChild(t); box.__wkhint = t;
    var w = t.offsetWidth, h = t.offsetHeight, x = o.x == null ? 12 : o.x + 12, y = o.y == null ? 12 : o.y - 30;
    if (x + w > box.clientWidth - 4) x = Math.max(4, (o.x == null ? 12 : o.x) - 12 - w); if (y < 4) y = (o.y == null ? 12 : o.y) + 14; if (y + h > box.clientHeight - 4) y = Math.max(4, box.clientHeight - 4 - h);
    t.style.left = Math.round(x) + 'px'; t.style.top = Math.round(y) + 'px';
    box.__wkht = setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, o.ms || 2000);
    return t;
  }

  function strip() {
    try { if (window.parent && window.parent !== window) { document.documentElement.classList.add('wk-framed'); Array.prototype.forEach.call(document.querySelectorAll('a[href]'), function (a) { var h = a.getAttribute('href') || ''; if (h.charAt(0) !== '#' && !/^javascript:/.test(h)) a.target = '_top'; }); } } catch (e) {}
    var b = document.body; if (!b || document.getElementById('wk-strip')) return;
    var n = parseInt(b.getAttribute('data-wall'), 10); if (!n) return;
    var line = b.getAttribute('data-line') || '', dol = b.getAttribute('data-do') || '', keys = (b.getAttribute('data-keys') || '').split(',').filter(Boolean);
    // data-strip: full (default: the story, the you: line and the key row), compact (one sticky bar: nav, the sound button, the story as one line on a wide screen and behind a "what is this" tap), none (the bar only)
    var mode = (b.getAttribute('data-strip') || 'full').toLowerCase(), compact = mode === 'compact' || mode === 'none';
    if (b.getAttribute('data-eyebrow') === '0') document.documentElement.classList.add('wk-noeb');
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var wantFams = keys.indexOf('families') >= 0, kl = keys.filter(function (k) { return k !== 'families'; });
    var txt = '<div class="wk-txt"><p class="wk-line">' + esca(line) + '</p>' + (dol ? '<p class="wk-do"><b>you:</b> ' + esca(dol) + '</p>' : '') + '</div>', kul = '<ul class="wk-keys" aria-label="key"' + (kl.length ? '' : ' hidden') + '>' + keyLis(kl) + '</ul>';
    var s = document.createElement('div'); s.id = 'wk-strip'; if (compact) s.className = 'wk-off';
    s.innerHTML = txt + kul + '<p class="wk-pos">wall ' + n + ' of ' + WALLS.length + ' &middot; <a href="../../">&lsaquo; sonic manifold</a></p>';
    var L = WALLS.length, pv_ = WALLS[(n + L - 2) % L], nx_ = WALLS[n % L];
    var nav = document.createElement('nav'); nav.id = 'wk-nav'; nav.setAttribute('aria-label', 'the walls'); if (compact) nav.className = 'wk-c'; navEl = nav;
    nav.innerHTML = '<button type="button" id="wk-snd" aria-pressed="false"></button><a href="../walls/">all walls</a>' +
      (compact && mode === 'compact' ? '<button type="button" class="wk-what" id="wk-what" aria-expanded="false" aria-controls="wk-how" aria-label="what is this"><span class="t">what is this</span><span class="q">?</span></button><span class="wk-mini" title="' + esca(line) + '">' + esc(line) + '</span>' : '') +
      '<a class="sp" href="../' + pv_[0] + '/" rel="prev" aria-label="previous wall: ' + esca(pv_[1]) + '" title="' + esca(pv_[1]) + '">&lsaquo; ' + ((n + L - 2) % L + 1) + '<span class="nm">&nbsp;' + pv_[1] + '</span></a><a href="../' + nx_[0] + '/" rel="next" aria-label="next wall: ' + esca(nx_[1]) + '" title="' + esca(nx_[1]) + '">' + (n % L + 1) + '<span class="nm">&nbsp;' + nx_[1] + '</span> &rsaquo;</a>' +
      '<button type="button" id="wk-go" hidden aria-live="polite">&#9654; play</button>';
    b.insertBefore(nav, b.firstChild); b.insertBefore(s, b.firstChild);
    if (compact && mode === 'compact') {
      var how = document.createElement('div'); how.id = 'wk-how'; how.hidden = true; how.innerHTML = txt + kul; nav.parentNode.insertBefore(how, nav.nextSibling);
      var wb = document.getElementById('wk-what'), shut = function () { how.hidden = true; wb.setAttribute('aria-expanded', 'false'); };
      wb.addEventListener('click', function () { how.hidden = !how.hidden; wb.setAttribute('aria-expanded', how.hidden ? 'false' : 'true'); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !how.hidden) { shut(); wb.focus(); } });
      document.addEventListener('click', function (e) { if (!how.hidden && !e.target.closest('#wk-how, #wk-what')) shut(); });
    }
    if (document.documentElement.classList.contains('wk-framed')) Array.prototype.forEach.call(document.querySelectorAll('#wk-strip a, #wk-nav a'), function (a) { a.target = '_top'; });
    chip = document.getElementById('wk-snd'); chipLabel();
    chip.addEventListener('click', function () { setSound(!SND); });
    document.addEventListener('click', function (e) { var el = e.target && e.target.closest ? e.target.closest('button, a[role=button]') : null; if (!el || el.closest('#wk-strip, #wk-nav, #wk-how')) return; var tx = (el.textContent || '').trim().toLowerCase().replace(/^▶\s*/, ''); if (!SND && (FRAMED || e.isTrusted) && (!FRAMED || /^(play|hear|listen|sing|sound on)/.test(tx)) && !/^(play\/pause|stop)/.test(tx)) setSound(true); }, true);
    if (!FRAMED) document.addEventListener('click', function (e) { if (!SND && e.isTrusted && e.target && e.target.closest && e.target.closest('canvas, [role=button], [data-k]') && !e.target.closest('#wk-strip, #wk-nav, #wk-how')) setSound(true); }, true);
    goBtn = document.getElementById('wk-go'); goState(); var scT = 0; document.addEventListener('scroll', function () { if (!scT) scT = setTimeout(function () { scT = 0; goState(); }, 150); }, { capture: true, passive: true }); root.addEventListener('resize', function () { goState(); }); [600, 1500, 3000, 6000].forEach(function (t) { setTimeout(goState, t); });
    goBtn.addEventListener('click', function () {
      if (goBtn.__on) { hush(); return; }
      if (blocked.length) { var bl = blocked.slice(); blocked = []; setSound(true); bl.forEach(function (el) { try { var r = opPlay.call(el); if (r && r.then) r.then(null, function () { block(el); }); } catch (x) {} }); setTimeout(goState, 60); return; }
      setSound(true); if (goMode() !== 'sound') start(); setTimeout(goState, 60);
    });
    if (root.MutationObserver) { var moT = 0; new MutationObserver(function (ms) { for (var m = 0; m < ms.length; m++) { var tg = ms[m].target, el = tg.nodeType === 1 ? tg : tg.parentNode; if (!el || !el.closest || !el.closest('button') || el.closest('#wk-strip, #wk-nav, #wk-how')) continue; if (!moT) moT = setTimeout(function () { moT = 0; goState(); }, 120); return; } }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-pressed', 'disabled', 'hidden'] }); }
    root.addEventListener('message', function (e) { if (e.origin !== location.origin || !e.data || e.data.sm !== 'front') return; if (e.data.ev === 'start') { setSound(true); autostart(); pin(2500); } else if (e.data.ev === 'hush') { setSound(false); stopped = true; try { stop(); } catch (x0) {} ELS.forEach(function (a) { try { a.pause(); } catch (x) {} }); if (root.speechSynthesis) try { root.speechSynthesis.cancel(); } catch (x) {} } });
    if (root.parent && root.parent !== root) { pin(2500); if (SND) autostart(); }
    // the picture's key sits on the picture at every width (folds away); the side column then starts at the number and the controls
    if (document.getElementById('map')) {
      var hasKey = !!document.querySelector('#side > ul.read');
      if (hasKey || wantFams) legend({ fams: wantFams ? true : null });
    }
    var fit = function () { var r = document.documentElement.style, hd = document.getElementById('head'); r.setProperty('--sh', (s.offsetHeight + nav.offsetHeight) + 'px'); r.setProperty('--nh', nav.offsetHeight + 'px'); r.setProperty('--hh', (hd ? hd.offsetHeight : 0) + 'px'); };
    fit(); root.addEventListener('resize', fit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    // the strip changes height after the first fit (web fonts wrap it, the play button appears), so measure again whenever it does
    if (root.ResizeObserver) { var ro = new ResizeObserver(fit); ro.observe(s); ro.observe(nav); var hd0 = document.getElementById('head'); if (hd0) ro.observe(hd0); }
  }
  strip();

  // WK.primary(btn | selector, {label: 'sound on' | fn(btn), dup: false}): the button the pill starts; label is the pill's idle words; dup false keeps the pill showing even while that button is on screen. WK.primary(null, {none: true}) = data-go="none"
  function setPrimary(v, o) { PRIM = v; if (o) { if (o.label !== undefined) GO.label = o.label; if (o.dup !== undefined) GO.dup = !!o.dup; if (o.none !== undefined) GO.none = !!o.none; } goState(true); }

  root.WK = { sound: function () { return SND; }, setSound: setSound, primary: setPrimary, start: start, P: P, j: j, FAMC: FAMC, famKey: famKey, C: C, $: $, boot: boot, Map: Map, pv: pv, title: title, play: play, again: again, stop: stop, playing: playing, esc: esc, beat: beat, bpm: bpm, live: live, still: still, pulse: pulse,
    legend: legend, legendRect: legendRect, keys: setKeys, hint: hint, audio: track_, sounding: sounding, refresh: function () { goState(true); }, walls: WALLS.map(function (w) { return { slug: w[0], name: w[1] }; }) };
})(window);
