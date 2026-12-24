(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  // one meaning per color: a pink, b blue (white is the strip's "sounds alike"), violet only auto-play (the strip's ring), gray everyone else; ad/bd = the sides dimmed
  var COL = { a: '#ff6fae', b: '#4aa8ff', o: '#8b6fd6', base: '#5e5b70', ad: '#833860', bd: '#285487', mine: '#8d8a9c', line: '#2a2140', night: '#06010f', ink: '#efe9ff' };
  var OWNER_TOP = 200, STEPS = 20, STARTS = 10, NEAR = 10;
  var F = null, M = null, SAMPLES = null, IDX = new Map(), ADJ = null, STRENGTH = null;
  var HABIT = 1, SEED = 0, WALKS = 8;
  var S = { a: null, b: null }, HOT = -1, PV = null, C4S = null, C4C = null, LIST4 = [], C5S = null, W5 = [], MS = {};

  function norm(s) {
    return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---- sides ----
  function sideFromWeights(kind, label, counts, unmatched) {
    // counts: Map(field index -> weight); unmatched: number of distinct names not on the map
    var keys = Array.from(counts.keys()).sort(function (x, y) { return counts.get(y) - counts.get(x); });
    var mx = keys.length ? counts.get(keys[0]) : 1;
    return { kind: kind, label: label, w: counts, order: keys, max: mx, off: unmatched, set: new Set(keys) };
  }
  function fromList(text, label) {
    var lines = String(text).split(/\r?\n/);
    if (lines.length === 1 && lines[0].indexOf(',') > -1) lines = lines[0].split(',');
    var seen = new Set(), counts = new Map(), off = 0, rank = 0;
    lines.forEach(function (raw) {
      var t = raw.replace(/^\s*(?:#?\d+[.)\]:-]?|[-*•])\s+/, '').trim();
      var k = norm(t); if (!k || seen.has(k)) return; seen.add(k); rank++;
      var i = IDX.get(k);
      if (i === undefined) { off++; return; }
      if (!counts.has(i)) counts.set(i, 1 / Math.sqrt(rank));
    });
    return sideFromWeights('list', label, counts, off);
  }
  function fromPlays(rows) {
    // rows: slim {a, ms}; plays over 30 s only
    var by = new Map(), off = new Set(), n = 0, seq = [];
    rows.forEach(function (r) {
      if (!r.a || r.ms < 30000) return; n++;
      var i = IDX.get(norm(r.a));
      if (i === undefined) { off.add(norm(r.a)); return; }
      by.set(i, (by.get(i) || 0) + 1); seq.push([r.ts, i]);
    });
    var s = sideFromWeights('file', 'a Spotify export', by, off.size);
    seq.sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; });
    var pr = [], q;
    for (q = 1; q < seq.length; q++) if (seq[q][1] !== seq[q - 1][1]) pr.push([seq[q - 1][1], seq[q][1]]);
    var stp = Math.max(1, Math.floor(pr.length / 1600)); s.pairs = [];
    for (q = 0; q < pr.length && s.pairs.length < 1600; q += stp) s.pairs.push(pr[q]);
    s.plays = n; return s;
  }
  function fromOwner() {
    var tot = F.h.map(function (h) { return h[0] + h[1] + h[2]; });
    var o = tot.map(function (_, i) { return i; }).sort(function (x, y) { return tot[y] - tot[x]; }).slice(0, OWNER_TOP);
    var c = new Map(); o.forEach(function (i) { c.set(i, tot[i]); });
    return sideFromWeights('owner', 'my 200 most played', c, 0);
  }

  // ---- export reading (nothing leaves the tab) ----
  function readFiles(files, side) {
    var js = Array.prototype.filter.call(files, function (f) { return /\.json$/i.test(f.name); });
    var st = $('st-' + side);
    if (!js.length) { st.className = 'st err'; st.textContent = 'no .json files found. use the Streaming_History_Audio_*.json files.'; return; }
    st.className = 'st'; st.textContent = 'reading ' + js.length + ' file' + (js.length > 1 ? 's' : '') + ' in this tab';
    var rows = [], done = 0, errs = 0;
    js.forEach(function (f) {
      var r = new FileReader();
      r.onload = function () {
        try {
          var arr = JSON.parse(r.result);
          if (Array.isArray(arr)) {
            for (var k = 0; k < arr.length; k++) {
              var p = arr[k]; if (!p) continue;
              // keep four fields, drop the rest at load
              rows.push({
                a: p.master_metadata_album_artist_name || p.artistName || '',
                t: p.master_metadata_track_name || p.trackName || '',
                ms: +(p.ms_played != null ? p.ms_played : p.msPlayed) || 0,
                ts: p.ts || p.endTime || ''
              });
            }
          } else errs++;
        } catch (e) { errs++; }
        if (++done === js.length) took(rows, errs, side);
      };
      r.onerror = function () { errs++; if (++done === js.length) took(rows, errs, side); };
      r.readAsText(f);
    });
  }
  function took(rows, errs, side) {
    var st = $('st-' + side);
    if (!rows.length) { st.className = 'st err'; st.textContent = 'no plays found in ' + (errs ? 'those files' : 'that file') + '.'; return; }
    var s = fromPlays(rows);
    if (!s.plays) { st.className = 'st err'; st.textContent = 'no plays over 30 seconds with an artist name.'; return; }
    $('txt-' + side).value = '';
    set(side, s);
  }

  function set(side, s) {
    S[side] = s; HOT = -1; if ($('t1')) $('t1').textContent = 'tap a dot to name it and hear it.';
    sqStop();
    var card = document.querySelector('.side[data-s="' + side + '"]');
    card.classList.toggle('owner', s.kind === 'owner');
    var lab = $('lab-' + side);
    lab.textContent = s.label;
    var st = $('st-' + side); st.className = 'st';
    var placed = s.order.length;
    st.innerHTML = (s.kind === 'file' ? '<b>' + fmt(s.plays) + '</b> plays over 30 seconds. ' : '') +
      'placed: <b>' + fmt(placed) + '</b> artist' + (placed === 1 ? '' : 's') + '. off this map: <b>' + fmt(s.off) + '</b> artist' + (s.off === 1 ? '' : 's') + '.';
    draw();
  }
  function col(side) { return COL[side]; }
  function nm(side) { return S[side] && S[side].kind === 'owner' ? 'astralcrest' : side; }

  // ---- geometry ----
  function center(s) {
    var sw = 0, x = 0, y = 0;
    s.order.forEach(function (i) { var w = s.w.get(i); sw += w; x += w * F.xy[i][0]; y += w * F.xy[i][1]; });
    x /= sw; y /= sw;
    var v = 0;
    s.order.forEach(function (i) { var w = s.w.get(i), dx = F.xy[i][0] - x, dy = F.xy[i][1] - y; v += w * (dx * dx + dy * dy); });
    return { x: x, y: y, r: Math.sqrt(v / sw) };
  }
  function d3(i, j) { var p = F.p[i], q = F.p[j], a = p[0] - q[0], b = p[1] - q[1], c = p[2] - q[2]; return Math.sqrt(a * a + b * b + c * c); }
  function bridge(A, B, k) {
    var aOnly = A.order.filter(function (i) { return !B.set.has(i); }).slice(0, 60);
    var bOnly = B.order.filter(function (i) { return !A.set.has(i); });
    if (!aOnly.length || !bOnly.length) return [];
    var out = aOnly.map(function (i) {
      var best = -1, bd = Infinity;
      for (var t = 0; t < bOnly.length; t++) { var d = d3(i, bOnly[t]); if (d < bd) { bd = d; best = bOnly[t]; } }
      return [i, best, bd];
    });
    return out.sort(function (x, y) { return x[2] - y[2]; }).slice(0, k);
  }

  // ---- auto-play: undirected weighted walk on the drawn pairs ----
  function buildGraph() {
    ADJ = F.n.map(function () { return []; }); STRENGTH = new Float64Array(F.n.length);
    M.lq.forEach(function (e) {
      var w = Math.pow(Math.max(1, e[2]), HABIT);
      ADJ[e[0]].push([e[1], w]); ADJ[e[1]].push([e[0], w]);
      STRENGTH[e[0]] += w; STRENGTH[e[1]] += w;
    });
  }
  // shared artists are left out of starts and targets: panel two already counts them, and a walk that starts on one would score its own start
  function walkReach(from, to) {
    var starts = from.order.filter(function (i) { return ADJ[i].length && !to.set.has(i); }).slice(0, STARTS);
    var tgt = to.order.filter(function (i) { return !from.set.has(i); }), c = chance(tgt);
    if (!starts.length || !c) return { k: null, n: 0, c: 0 };
    var tot = 0, N = F.n.length;
    starts.forEach(function (s) {
      var p = new Float64Array(N); p[s] = 1;
      for (var t = 0; t < STEPS; t++) {
        var q = new Float64Array(N);
        for (var i = 0; i < N; i++) {
          if (!p[i]) continue;
          var nb = ADJ[i], st = STRENGTH[i];
          for (var j = 0; j < nb.length; j++) q[nb[j][0]] += p[i] * nb[j][1] / st;
        }
        p = q;
        tgt.forEach(function (i) { tot += p[i]; });
      }
    });
    return { k: tot / starts.length, n: starts.length, c: c };
  }
  function chance(tgt) {
    var all = 0, inn = 0;
    for (var i = 0; i < STRENGTH.length; i++) all += STRENGTH[i];
    tgt.forEach(function (i) { inn += STRENGTH[i]; });
    return STEPS * inn / all;
  }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function oneWalk(from, seed) {
    var s = from.order.filter(function (i) { return ADJ[i].length; })[0];
    if (s === undefined) return [];
    var r = rng(seed), path = [s], cur = s;
    for (var t = 0; t < STEPS; t++) {
      var nb = ADJ[cur], x = r() * STRENGTH[cur], j = 0;
      while (j < nb.length - 1 && (x -= nb[j][1]) > 0) j++;
      cur = nb[j][0]; path.push(cur);
    }
    return path;
  }

  // ---- canvases ----
  function ctxOf(id) {
    var c = $(id), r = c.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1);
    var W = Math.max(1, Math.round(r.width * d)), H = Math.max(1, Math.round(r.height * d));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    var g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = COL.night; g.fillRect(0, 0, W, H);
    var pad = 14 * d, sc = (Math.min(W, H) - 2 * pad) / 1000;
    g.imageSmoothingEnabled = false;
    return { g: g, d: d, X: function (v) { return pad + v * sc; }, Y: function (v) { return pad + v * sc; }, sc: sc };
  }
  // the map under every panel, cached per canvas size
  var PK = window.WK && window.WK.P, BASES = {};
  function base(c, color) {
    var g = c.g, key = g.canvas.width + 'x' + g.canvas.height + ':' + (color || '');
    if (PK) {
      var b = BASES[key];
      if (!b) {
        b = BASES[key] = document.createElement('canvas'); b.width = g.canvas.width; b.height = g.canvas.height;
        var bg = b.getContext('2d'), d = c.d, small = g.canvas.width / d < 420;
        PK.field(bg, F.xy, function (i) { return c.X(F.xy[i][0]); }, function (i) { return c.Y(F.xy[i][1]); },
          { lo: (small ? 1 : 1.5) * d, hi: (small ? 3 : 4.5) * d, core: 0.6, halo: 0.07, latW: 0.5 * d, col: function () { return color || COL.base; } });
      }
      g.drawImage(b, 0, 0); return;
    }
    var s = Math.max(1, Math.round(1.5 * c.d));
    g.fillStyle = color || COL.base;
    for (var i = 0; i < F.xy.length; i++) g.fillRect(Math.round(c.X(F.xy[i][0]) - s / 2), Math.round(c.Y(F.xy[i][1]) - s / 2), s, s);
  }
  function sq(c, i, size, color) {
    var s = Math.max(2, size * c.d), x = c.X(F.xy[i][0]), y = c.Y(F.xy[i][1]);
    if (PK) { PK.peb(c.g, i, x, y, s * 0.62, color); return; }
    c.g.fillStyle = color;
    c.g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  }
  function splitSq(c, i, size, ca, cb) {
    var r = Math.max(3, size * c.d) * 0.62, x = c.X(F.xy[i][0]), y = c.Y(F.xy[i][1]), g = c.g;
    [[ca, x - r * 2, x], [cb, x, x + r * 2]].forEach(function (h) { g.save(); g.beginPath(); g.rect(h[1], y - r * 2, h[2] - h[1], r * 4); g.clip(); PK.peb(g, i, x, y, r, h[0]); g.restore(); });
  }
  function sizeOf(s, i, lo, hi) { return lo + (hi - lo) * Math.sqrt(s.w.get(i) / s.max); }
  function line(c, i, j, color, wd) {
    var g = c.g; g.strokeStyle = color; g.lineWidth = wd * c.d;
    g.beginPath(); g.moveTo(c.X(F.xy[i][0]), c.Y(F.xy[i][1])); g.lineTo(c.X(F.xy[j][0]), c.Y(F.xy[j][1])); g.stroke();
  }
  function dots(c, s, color, lo, hi) {
    for (var k = s.order.length - 1; k >= 0; k--) { var i = s.order[k]; sq(c, i, sizeOf(s, i, lo, hi), color); }
  }
  // the strip key's auto-play ring
  function ring(c, i, r, color) {
    var g = c.g; g.save(); g.setLineDash([]); g.globalAlpha = 1; g.strokeStyle = color; g.lineWidth = 1.8 * c.d;
    g.beginPath(); g.arc(c.X(F.xy[i][0]), c.Y(F.xy[i][1]), r * c.d, 0, 6.2832); g.stroke(); g.restore();
  }
  function ord(n) { var t = n % 100, u = n % 10; return n + (t > 10 && t < 14 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th'); }
  // where j falls among every artist by 3D distance from i (1 = i's nearest)
  function rankFrom(i, j) { var d = d3(i, j), n = 1; for (var t = 0; t < F.p.length; t++) if (t !== i && d3(i, t) < d) n++; return n; }

  // the picked dot: a ring and its name drawn on the map itself
  function mark(c) {
    if (HOT < 0 || !F) return;
    var g = c.g, d = c.d, x = c.X(F.xy[HOT][0]), y = c.Y(F.xy[HOT][1]), nmx = F.n[HOT];
    g.save(); g.strokeStyle = COL.ink; g.lineWidth = 2 * d; g.beginPath(); g.arc(x, y, 12 * d, 0, 6.2832); g.stroke();
    g.font = '600 ' + Math.round(14 * d) + 'px "Instrument Sans", sans-serif'; g.textBaseline = 'middle';
    var w = g.measureText(nmx).width, pw = w + 14 * d, ph = 24 * d, W = g.canvas.width;
    var bx = x + 18 * d + pw > W ? x - 18 * d - pw : x + 18 * d, by = Math.max(ph / 2 + 2 * d, y);
    g.fillStyle = '#0b0620'; g.fillRect(bx, by - ph / 2, pw, ph); g.strokeStyle = COL.ink; g.lineWidth = 1 * d; g.strokeRect(bx, by - ph / 2, pw, ph);
    g.fillStyle = '#efe9ff'; g.fillText(nmx, bx + 7 * d, by); g.restore();
  }
  function li(html) { return '<li>' + html + '</li>'; }
  function swatch(color) { return '<span class="sw" style="background:' + color + '"></span>'; }

  function draw() {
    var A = S.a, B = S.b; if (!A || !B || !F) return;
    sqStop();
    var hm = $('home'); if (hm && A.order.length && B.order.length) { hm.hidden = false; hm.setAttribute('href', '../print/mirror.html#a=' + A.order.slice(0, 8).join(',') + '&b=' + B.order.slice(0, 8).join(',')); }
    var ca = col('a'), cb = col('b'), na = nm('a'), nb = nm('b');
    var both = A.order.filter(function (i) { return B.set.has(i); });
    var CA = A.order.length ? center(A) : null, CB = B.order.length ? center(B) : null;

    // one
    var c1 = ctxOf('c1'); base(c1);
    dots(c1, A, ca, 3, 11); dots(c1, B, cb, 3, 11);
    both.forEach(function (i) { splitSq(c1, i, Math.max(sizeOf(A, i, 3, 11), sizeOf(B, i, 3, 11)), ca, cb); });
    mark(c1);
    $('f1').innerHTML = '<span style="color:' + ca + '">' + na + '</span>: <b>' + fmt(A.order.length) + '</b> artists placed, off this map: <b>' + fmt(A.off) + '</b>. ' +
      '<span style="color:' + cb + '">' + nb + '</span>: <b>' + fmt(B.order.length) + '</b> placed, off this map: <b>' + fmt(B.off) + '</b>.';

    // two
    var c2 = ctxOf('c2'); base(c2);
    dots(c2, A, COL.ad, 3, 5); dots(c2, B, COL.bd, 3, 5);
    both.forEach(function (i) { splitSq(c2, i, 12, ca, cb); });
    mark(c2);
    var shared = both.slice().sort(function (x, y) { return (B.w.get(y) / B.max + A.w.get(y) / A.max) - (B.w.get(x) / B.max + A.w.get(x) / A.max); });
    $('nshared').textContent = fmt(both.length);
    $('f2').innerHTML = both.length ? 'you share <b>' + fmt(both.length) + '</b> artist' + (both.length > 1 ? 's' : '') + ' of the ' + fmt(new Set(A.order.concat(B.order)).size) + ' placed between you.' : 'you share no artist on this map.';
    $('l2').innerHTML = shared.slice(0, 14).map(function (i) { return li('<span class="split"><i style="background:' + ca + '"></i><i style="background:' + cb + '"></i></span>' + esc(F.n[i])); }).join('') +
      (shared.length > 14 ? li('<span class="m">and ' + fmt(shared.length - 14) + ' more</span>') : '');

    // three
    var c3 = ctxOf('c3'); base(c3);
    dots(c3, A, ca, 2, 5); dots(c3, B, cb, 2, 5);
    [[CA, ca], [CB, cb]].forEach(function (z) {
      if (!z[0]) return; var g = c3.g, x = c3.X(z[0].x), y = c3.Y(z[0].y), d = c3.d;
      g.strokeStyle = z[1]; g.lineWidth = 2 * d; g.beginPath(); g.arc(x, y, z[0].r * c3.sc, 0, Math.PI * 2); g.stroke();
      PK.glyph(g, 'star', x, y, 8 * d, z[1]);
    });
    mark(c3);
    if (CA && CB) {
      var dist = Math.hypot(CA.x - CB.x, CA.y - CB.y), wide = CA.r >= CB.r ? 'a' : 'b';
      var ratio = Math.max(CA.r, CB.r) / Math.max(1, Math.min(CA.r, CB.r));
      $('f3').innerHTML = 'your centers sit <b>' + fmt(dist) + '</b> apart on a map 1,000 across. ' +
        '<span style="color:' + col(wide) + '">' + nm(wide) + '</span> has the wider map: spread <b>' + fmt(Math.max(CA.r, CB.r)) + '</b> against <b>' + fmt(Math.min(CA.r, CB.r)) + '</b>' +
        (ratio < 1.1 ? ', close to even.' : ', ' + ratio.toFixed(1) + ' times as wide.');
    } else $('f3').textContent = 'one side has no artist on this map yet.';

    // four
    var c4 = ctxOf('c4'); base(c4);
    var ab = bridge(A, B, 5);
    var seenP = new Set(ab.map(function (p) { return p[0] + ':' + p[1]; }));
    var ba = bridge(B, A, 10).filter(function (p) { return !seenP.has(p[1] + ':' + p[0]); }).slice(0, 5);
    dots(c4, A, COL.ad, 2, 4); dots(c4, B, COL.bd, 2, 4);
    ab.forEach(function (p) { line(c4, p[0], p[1], ca, 1.5); });
    ba.forEach(function (p) { line(c4, p[0], p[1], cb, 1.5); });
    ab.forEach(function (p) { sq(c4, p[0], 8, ca); sq(c4, p[1], 8, cb); });
    ba.forEach(function (p) { sq(c4, p[0], 8, cb); sq(c4, p[1], 8, ca); });
    C4C = c4; C4S = document.createElement('canvas'); C4S.width = c4.g.canvas.width; C4S.height = c4.g.canvas.height; C4S.getContext('2d').drawImage(c4.g.canvas, 0, 0);
    LIST4 = [];
    ab.forEach(function (p) { LIST4.push([p[0], p[1], 'a', 'b', rankFrom(p[0], p[1])]); });
    ba.forEach(function (p) { LIST4.push([p[0], p[1], 'b', 'a', rankFrom(p[0], p[1])]); });
    var nClose = LIST4.filter(function (p) { return p[4] <= NEAR; }).length, n4 = LIST4.length;
    $('f4').innerHTML = ab.length ? 'the closest crossings between what only <span style="color:' + ca + '">' + na + '</span> has and what only <span style="color:' + cb + '">' + nb + '</span> has. ' +
      (!nClose ? 'none of these ' + n4 + ' is close: they are only the nearest on offer.' : nClose === n4 ? 'all ' + n4 + ' are close.' : '<b>' + nClose + '</b> of these ' + n4 + ' ' + (nClose === 1 ? 'is' : 'are') + ' close; the rest are far apart.') :
      'there is nothing to bridge: one side has nothing the other lacks.';
    $('l4').innerHTML = LIST4.map(function (p, n) { return '<li data-p="' + n + '" tabindex="0" role="button"><span class="pr">' + swatch(col(p[2])) + esc(F.n[p[0]]) + ' <span class="m">to</span> ' + swatch(col(p[3])) + esc(F.n[p[1]]) + '</span><span class="m nr">' + (p[4] <= NEAR ? 'close' : 'far') + ', ' + ord(p[4]) + ' nearest</span></li>'; }).join('');

    // five
    var c5 = ctxOf('c5'); base(c5);
    var g5 = c5.g; g5.strokeStyle = '#211a3d'; g5.lineWidth = Math.max(1, 0.6 * c5.d); g5.beginPath();
    M.lq.forEach(function (e) { g5.moveTo(c5.X(F.xy[e[0]][0]), c5.Y(F.xy[e[0]][1])); g5.lineTo(c5.X(F.xy[e[1]][0]), c5.Y(F.xy[e[1]][1])); });
    g5.stroke();
    dots(c5, A, COL.ad, 2, 4); dots(c5, B, COL.bd, 2, 4);
    // each walk leaves its side's color and turns auto-play violet; its stops are the key's violet ring
    var touched = new Set(); W5 = [];
    [[A, 20261105, ca], [B, 20261106, cb]].forEach(function (z) {
      for (var w = 1; w < WALKS; w++) {
        var q = oneWalk(z[0], z[1] + SEED + 1000 * w);
        q.forEach(function (i) { touched.add(i); });
        PK.ribbon(c5.g, q.map(function (i) { return [c5.X(F.xy[i][0]), c5.Y(F.xy[i][1])]; }), z[2], COL.o, 1 * c5.d, 0.6);
      }
    });
    [[oneWalk(A, 20261105 + SEED), ca, 'a'], [oneWalk(B, 20261106 + SEED), cb, 'b']].forEach(function (z) {
      var p = z[0]; W5.push({ path: p, col: z[1], side: z[2] }); p.forEach(function (i) { touched.add(i); });
      if (PK) PK.ribbon(c5.g, p.map(function (i) { return [c5.X(F.xy[i][0]), c5.Y(F.xy[i][1])]; }), z[1], COL.o, 2.5 * c5.d, 0.95);
      else for (var k = 1; k < p.length; k++) line(c5, p[k - 1], p[k], COL.o, 2.5);
      p.forEach(function (i, k) { if (k) ring(c5, i, 4, COL.o); });
      if (p.length) sq(c5, p[0], 11, z[1]);
    });
    C5S = snap(c5.g.canvas);
    var rAB = walkReach(A, B), rBA = walkReach(B, A);
    var r1 = function (v) { return v == null ? 'never' : v < 0.05 ? 'under 0.1 times' : v.toFixed(1) + ' times'; };
    var xAB = rAB.n ? rAB.k / rAB.c : 0, xBA = rBA.n ? rBA.k / rBA.c : 0;
    var vs = function (x) { return x < 0.95 ? ', less often than chance would (' + x.toFixed(1) + ' times chance)' : x < 1.05 ? ', about what chance gives' : ', ' + x.toFixed(1) + ' times chance'; };
    $('f5').innerHTML = (rAB.n && rBA.n) ?
      'from artists only <span style="color:' + ca + '">' + na + '</span> has, auto-play reaches ones only <span style="color:' + cb + '">' + nb + '</span> has <b>' + r1(rAB.k) + '</b> in 20' + vs(xAB) + '. the other way, <b>' + r1(rBA.k) + '</b>' + vs(xBA) + '.' :
      'one side has no artist of its own on auto-play\u2019s drawn pairs, so there is no reach to measure.';
    var sp = function (x) { return '<span style="color:' + col(x) + '">' + nm(x) + '</span>'; };
    $('lead').innerHTML = sp('a') + ' and ' + sp('b') + (both.length ? ' share <b>' + fmt(both.length) + '</b> artist' + (both.length > 1 ? 's' : '') + ' on this map.' : ' share no artist on this map.');
    $('showing').innerHTML = '<b>showing:</b> a = ' + esc(A.label) + ', b = ' + esc(B.label) + '.';
    var c1f = function (v) { return v < 0.05 ? 'under 0.1' : v.toFixed(1); };
    $('cap5').textContent = (rAB.n && rBA.n) ? 'chance, by where auto-play spends its time: ' + c1f(rAB.c) + ' and ' + c1f(rBA.c) + ' in 20.' : '';
    $('spread').innerHTML = (W5[0].path.length && W5[1].path.length) ? 'at this setting the ' + (2 * WALKS) + ' walks touch <b>' + fmt(touched.size) + '</b> different artists.' : '';
    mirror();
  }


  // ---- six: the mirror (a toy) ----
  var MR = { st: 0, L: null, D: null, FIT: null, M: null, OWN: null, fits: {}, tok: 0 };
  var TRY = [0, 0.5, 1];
  function mrLoad() {
    if (MR.st) return; MR.st = 1;
    var sc = document.createElement('script'); sc.src = 'machine.js';
    sc.onload = function () {
      Promise.all([fetch('../loop/data/loop.json').then(function (r) { return r.json(); }), fetch('../loop/data/fit.json').then(function (r) { return r.json(); })]).then(function (d) {
        MR.L = window.LOOP; MR.D = d[0]; MR.FIT = d[1]; MR.M = MR.L.model(d[0]); MR.OWN = fromOwner(); MR.st = 2; mirror();
      }).catch(function () { MR.st = -1; mirror(); });
    };
    sc.onerror = function () { MR.st = -1; mirror(); };
    document.head.appendChild(sc);
  }
  function mrPairs(s) {
    if (s.pairs && s.pairs.length >= 8) return s.pairs;
    var o = s.order.slice(0, 60), p = [];
    for (var k = 1; k < o.length; k++) p.push([o[k - 1], o[k]]);
    return p;
  }
  function mrSig(s) { return s.kind + ':' + s.order.length + ':' + s.order.slice(0, 12).join(',') + ':' + (s.pairs ? s.pairs.length : 0); }
  function mrFit(s, done) {
    var sig = mrSig(s); if (MR.fits[sig]) return done(MR.fits[sig]);
    var L = MR.L, m = MR.M, pairs = mrPairs(s), tok = ++MR.tok;
    if (pairs.length < 2) { MR.fits[sig] = { K: null }; return done(MR.fits[sig]); }
    var tgt = L.pairStats(m, pairs), starts = L.fitStarts(pairs, 6, L.FIT_SEED), grid = [], f, p, n, r;
    [0, 1].forEach(function (f) { TRY.forEach(function (p) { TRY.forEach(function (n) { TRY.forEach(function (r) { grid.push([0.55, f, p, n, r, 0]); }); }); }); });
    var best = null, bg = 1e9, at = 0, note = $('m6note');
    (function chunk() {
      if (tok !== MR.tok) return;
      var end = Math.min(grid.length, at + 6);
      for (; at < end; at++) { var g = L.gap(L.ruleStats(m, grid[at], starts, L.FIT_SEED), tgt); if (g < bg) { bg = g; best = grid[at]; } }
      if (at < grid.length) { if (note) note.textContent = 'matching ' + mside() + '\'s habits: ' + Math.round(100 * at / grid.length) + '%'; setTimeout(chunk, 0); return; }
      MR.fits[sig] = { K: best, gap: bg, n: pairs.length }; if (note) note.textContent = ''; done(MR.fits[sig]);
    })();
  }
  var MA = {};
  function mrCanvas(id, set, path, color, setColor, force) {
    var c = ctxOf(id), tok = MA[id] = (MA[id] || 0) + 1; base(c);
    set.order.forEach(function (i) { sq(c, i, 4, setColor); });
    var still = force || path.length < 2 || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    var step = function (k) {
      if (k > 0) { var pp = function (q) { return [c.X(F.xy[q][0]), c.Y(F.xy[q][1])]; }, a = pp(path[k - 1]), b = pp(path[k]), s0 = k > 1 ? pp(path[k - 2]) : a, g = c.g; g.save(); g.strokeStyle = color; g.lineWidth = 1.6 * c.d; g.lineCap = 'round'; g.beginPath(); g.moveTo((s0[0] + a[0]) / 2, (s0[1] + a[1]) / 2); g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.stroke(); g.restore(); }
      sq(c, path[k], k === 0 ? 11 : set.set.has(path[k]) ? 8 : 5, k === 0 ? '#efe9ff' : color);
      if (k === 0) PK.glyph(c.g, 'star', c.X(F.xy[path[0]][0]), c.Y(F.xy[path[0]][1]), 9 * c.d, '#efe9ff');
    };
    c.path = path; c.set = set; MC[id] = { path: path, set: set, color: color, setColor: setColor };
    if (still) { path.forEach(function (_, k) { step(k); }); return; }
    var k = 0, t0 = performance.now();
    (function tick(now) {
      if (tok !== MA[id]) return;
      var to = Math.min(path.length - 1, Math.floor((now - t0) / 30));
      for (; k <= to; k++) step(k);
      if (k < path.length) requestAnimationFrame(tick);
    })(t0);
  }
  var MC = {};
  function mrTap(id) {
    return function (e) {
      var m = MC[id]; if (!m) return;
      var r = $(id).getBoundingClientRect(), pad = 14, sc = (Math.min(r.width, r.height) - 2 * pad) / 1000;
      var x = e.clientX - r.left, y = e.clientY - r.top, best = -1, bd = 24 * 24;
      m.path.concat(m.set.order).forEach(function (i) { var dx = pad + F.xy[i][0] * sc - x, dy = pad + F.xy[i][1] * sc - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } });
      var el = $('t6');
      if (best < 0) { el.textContent = 'nothing there. tap a pink or blue dot.'; return; }
      var st = m.path.indexOf(best), last = m.path.length - 1;
      el.innerHTML = '<b>' + esc(F.n[best]) + '</b>' + (st >= 0 ? ' · step ' + st + ' of ' + last + (st < last ? ', then ' + esc(F.n[m.path[st + 1]]) : ', the last stop') + ', playing it' : ' · on the list, not visited');
      if (st >= 0) seq6(st, id);
    };
  }
  function mrLine(el, who, w, set, whose) {
    var t = new Set(w.path.filter(function (i) { return set.set.has(i); }));
    var dist = new Set(w.path).size;
    el.innerHTML = who + ': ' + (w.loopAt ? 'loops at step <b>' + w.loopAt + '</b>' : 'no loop in <b>40</b> steps') + ', visits <b>' + dist + '</b> distinct artists, <b>' + t.size + '</b> on ' + whose + (whose === 'my top 200' ? '.' : ' list.');
  }
  // the mirror reads one visitor: side a, or side b when a holds my own log (never me against myself)
  function mside() { return S.a && S.a.kind === 'owner' ? 'b' : 'a'; }
  function mirror() {
    var ms = mside(), A = S[ms]; if (!F || !A || !$('c6a')) return;
    if (SQ.view && SQ.view.id === 6) sqStop();
    var f = $('f6'), note = $('m6note');
    if (MR.st === 0) { return; }
    if (MR.st < 0) { f.textContent = 'the walk rule did not load. reload to try again.'; return; }
    if (MR.st === 1) { f.textContent = 'loading the walk rule.'; return; }
    var L = MR.L, m = MR.M, mine = MR.FIT.queue.K.slice(), tok = MR.tok, cs = COL[ms];
    mine[4] = Math.min(1, 0.5 * HABIT);
    $('cvl6b').textContent = ms + '\'s habits';
    var topA = A.order[0], topMe = MR.OWN.order[0];
    if (topA === undefined) { f.textContent = ms + ' has no placed artist, so there is nothing to start from.'; return; }
    var go = function (fit) {
      if (A !== S[mside()]) return;
      var w1 = L.walk(m, topA, mine, 20261105 + SEED);
      mrCanvas('c6a', A, w1.path, COL.o, COL[ms + 'd']);
      mrLine($('l6a'), 'auto-play on ' + ms + '\'s list', w1, A, ms + '\'s');
      if (!fit) { $('l6b').textContent = 'matching ' + ms + '\'s habits from ' + ms + '\'s list.'; mrCanvas('c6b', MR.OWN, [topMe], cs, COL.mine); return; }
      if (!fit.K) { $('l6b').textContent = ms + '\'s list is too short to match ' + ms + '\'s habits.'; mrCanvas('c6b', MR.OWN, [topMe], cs, COL.mine); return; }
      var K = fit.K.slice(); K[4] = Math.min(1, K[4] * HABIT);
      var w2 = L.walk(m, topMe, K, 20261106 + SEED);
      mrCanvas('c6b', MR.OWN, w2.path, cs, COL.mine);
      mrLine($('l6b'), ms + '\'s habits on my list', w2, MR.OWN, 'my top 200');
      if (fit.gap > 0.5 || fit.n < 20) $('l6b').innerHTML += ' <b>weak fit</b> (' + fit.n + ' pairs, gap ' + fit.gap.toFixed(2) + ').';
    };
    f.textContent = 'the dial scales how hard each rule repeats pairs that already played. higher: tighter loops, fewer distinct artists. lower: wider drift.';
    $('g6').innerHTML = '<span style="color:' + COL.o + '">violet</span> = auto-play, from ' + ms + '\'s top artist. <span style="color:' + cs + '">' + (ms === 'a' ? 'pink' : 'blue') + '</span> = habits learned from ' + ms + '\'s list, walking my list. white star = the start.' +
      (ms === 'b' ? ' a holds my own log, so this mirrors b.' : '');
    var sig = mrSig(A);
    if (MR.fits[sig]) go(MR.fits[sig]);
    else { go(null); mrFit(A, function (fit) { if (A === S[mside()]) go(fit); }); }
  }

  // ---- tap to name (panel one) ----
  function rankIn(s, i) { return s && s.set.has(i) ? s.order.indexOf(i) + 1 : 0; }
  // pictures two to four: a tap names the nearest shape; on four, a tap on a crossing's end plays that pair
  function tapNamer(id, outId) {
    $(id).addEventListener('click', function (e) {
      if (!S.a || !S.b || !F) return;
      var c = $(id), r = c.getBoundingClientRect(), pad = 14, sc = (Math.min(r.width, r.height) - 2 * pad) / 1000;
      var x = e.clientX - r.left, y = e.clientY - r.top, best = -1, bd = 40 * 40, pair = -1;
      var near = function (i) { var dx = pad + F.xy[i][0] * sc - x, dy = pad + F.xy[i][1] * sc - y; return dx * dx + dy * dy; };
      if (id === 'c4') LIST4.forEach(function (p, n) { [p[0], p[1]].forEach(function (i) { var d = near(i); if (d < bd) { bd = d; best = i; pair = n; } }); });
      if (best < 0) [S.a, S.b].forEach(function (s) { s.order.forEach(function (i) { var d = near(i); if (d < bd) { bd = d; best = i; } }); });
      var el = $(outId);
      if (best < 0) { el.textContent = 'no dot near there. tap a pink or blue one.'; return; }
      if (pair >= 0) { seq4(pair); return; }
      HOT = best; draw();
      var ra = rankIn(S.a, best), rb = rankIn(S.b, best), bits = [];
      if (ra) bits.push('<span style="color:' + col('a') + '">' + nm('a') + '</span> #' + ra);
      if (rb) bits.push('<span style="color:' + col('b') + '">' + nm('b') + '</span> #' + rb);
      el.innerHTML = '<b>' + esc(F.n[best]) + '</b> · ' + esc(F.fam[F.f[best]] || '') + ' · ' + bits.join(', ') + (WK.sound() ? '' : ' · sound is off');
      withPV(function () { var cl = clipFor(best); if (!cl || HOT !== best) return;
        if (!SQ.au) { SQ.au = new Audio(); SQ.au.preload = 'auto'; SQ.au.volume = 0.25; if (WK.audio) WK.audio(SQ.au); }
        SQ.au.src = cl[1]; var pr; try { pr = SQ.au.play(); } catch (x) { pr = null; } if (pr && pr.catch) pr.catch(function () {}); }, function () {});
    });
  }

  // ---- hearing a path: one preview at a time, 8 s a stop, on to the end unless stopped ----
  var SQ = { tok: 0, au: null, list: [], k: -1, t: null, view: null }, STOPMS = 8000;
  function snap(cv) { var c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); return c; }
  function mapOf(el) {
    var d = el.width / Math.max(1, el.getBoundingClientRect().width), pad = 14 * d, sc = (Math.min(el.width, el.height) - 2 * pad) / 1000;
    return { d: d, X: function (i) { return pad + F.xy[i][0] * sc; }, Y: function (i) { return pad + F.xy[i][1] * sc; } };
  }
  function clipFor(i) { var e = PV && PV.a ? PV.a[F.n[i]] : null; return e && e[1] ? e : null; }
  function withPV(go, fail) {
    if (PV) { go(); return; }
    fetch('../../front/data/pv.json').then(function (r) { return r.json(); }).then(function (d) { PV = d; go(); }).catch(fail);
  }
  function sqStop(msg) {
    SQ.tok++; clearTimeout(SQ.t);
    if (SQ.au) { try { SQ.au.pause(); } catch (x) {} }
    WK.still();
    var v = SQ.view; SQ.view = null; SQ.k = -1; SQ.list = [];
    if (v) { v.btn.textContent = v.idle; v.btn.setAttribute('aria-pressed', 'false'); if (v.frame0) v.frame0(); v.now.textContent = msg || v.hint || ''; if (WK.refresh) WK.refresh(); if (v.mark) v.mark(-1); }
  }
  function sqRun(view, list, k) {
    if (SQ.view) sqStop();
    SQ.view = view; SQ.list = list; view.now.textContent = 'loading the previews';
    withPV(function () { if (SQ.view === view) sqStep(view, k); }, function () { if (SQ.view === view) sqStop('the previews did not load.'); });
  }
  function sqStep(view, k) {
    var list = SQ.list, miss = [];
    while (k < list.length && !clipFor(list[k].i)) { miss.push(k + 1); k++; }
    if (k >= list.length) { sqStop(list.length ? 'that was every stop.' : 'nothing to hear yet.'); return; }
    var tok = ++SQ.tok, it = list[k], e = clipFor(it.i), before = 0, q, prev = k > 0 ? list[k - 1] : null;
    for (q = 0; q < k; q++) if (list[q].i === it.i) before++;
    clearTimeout(SQ.t); SQ.k = k;
    if (!SQ.au) { SQ.au = new Audio(); SQ.au.preload = 'auto'; SQ.au.volume = 0.25; if (WK.audio) WK.audio(SQ.au); }
    var au = SQ.au, off = before ? (before * 6) % 20 : 0;
    au.src = e[1]; au.onloadedmetadata = function () { try { if (off) au.currentTime = off; } catch (x) {} };
    var pr; try { pr = au.play(); } catch (x) { pr = null; }
    if (pr && pr.catch) pr.catch(function () {});
    SQ.t = setTimeout(function () { if (tok === SQ.tok) sqStep(view, k + 1); }, STOPMS);
    var fam = F.fam[F.f[it.i]] || '', pf = prev ? F.fam[F.f[prev.i]] || '' : '';
    var tail = ', ' + esc(fam) + '.' + (prev ? (pf !== fam ? ' the family changes from ' + esc(pf) + '.' : ' same family as the stop before.') : '') +
      (prev && prev.i === it.i ? ' same artist as the stop before, so a later part of its clip.' : before ? ' an artist heard earlier in this walk, so a later part of its clip.' : '') +
      (miss.length ? ' (no clip for stop' + (miss.length > 1 ? 's ' : ' ') + miss.join(', ') + ')' : '') + (WK.sound() ? '' : ' sound is off: press the sound button at the top to turn it on.');
    view.btn.textContent = 'stop the sound'; view.btn.setAttribute('aria-pressed', 'true');
    view.now.innerHTML = view.head(k, it, list.length, e[0]) + tail;
    if (view.mark) view.mark(k, it);
    WK.live(function () { view.frame(k, it); });
  }
  function bright(g, m, path, k, color) {
    if (PK && k > 0) PK.ribbon(g, path.slice(0, k + 1).map(function (i) { return [m.X(i), m.Y(i)]; }), color, '#ffffff', 3.4 * m.d, 0.98);
    PK.glyph(g, 'star', m.X(path[0]), m.Y(path[0]), 8 * m.d, '#efe9ff');
  }
  function numTag(g, m, i, text) {
    g.save(); g.font = '600 ' + Math.round(11 * m.d) + 'px "IBM Plex Mono", monospace'; g.textBaseline = 'middle'; g.fillStyle = '#efe9ff';
    var x = m.X(i), w = g.measureText(text).width; g.fillText(text, x + 10 * m.d + w > g.canvas.width ? x - 10 * m.d - w : x + 10 * m.d, Math.max(8 * m.d, m.Y(i) - 10 * m.d)); g.restore();
  }

  var V4 = {
    id: 4, btn: $('hear'), now: $('t4'), hint: 'tap a pair in the list or a shape on the map to hear it (plays sound), or press hear the crossings.', idle: 'hear the crossings',
    head: function (k, it, n, title) { var p = LIST4[it.pair]; return 'pair ' + (it.pair + 1) + ' of ' + LIST4.length + ', stop ' + it.pos + ' of 2: <span style="color:' + col(it.side) + '">' + esc(F.n[it.i]) + '</span> (' + it.side + '), “' + esc(title) + '”'; },
    frame0: function () { if (!C4S) return; var g = C4C.g; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(C4S, 0, 0); },
    frame: function (k, it) {
      var c = C4C, g = c.g, p = LIST4[it.pair]; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(C4S, 0, 0);
      if (PK) PK.ribbon(g, [[c.X(F.xy[p[0]][0]), c.Y(F.xy[p[0]][1])], [c.X(F.xy[p[1]][0]), c.Y(F.xy[p[1]][1])]], col(p[2]), col(p[3]), 3.4 * c.d, 1);
      WK.pulse(g, c.X(F.xy[it.i][0]), c.Y(F.xy[it.i][1]), col(it.side), 12 * c.d);
    },
    mark: function (k, it) { [].forEach.call($('l4').children, function (li) { li.classList.toggle('on', !!it && +li.getAttribute('data-p') === it.pair); }); }
  };
  function list4() {
    var out = [];
    LIST4.forEach(function (p, n) { out.push({ i: p[0], side: p[2], pair: n, pos: 1 }); out.push({ i: p[1], side: p[3], pair: n, pos: 2 }); });
    return out;
  }
  function seq4(pair) { if (!LIST4.length) { V4.now.textContent = 'no crossing to hear yet.'; return; } sqRun(V4, list4(), 2 * pair); var q = LIST4[pair]; if (q && SQ.view === V4) V4.now.textContent = 'playing: ' + F.n[q[0]] + ' to ' + F.n[q[1]] + '. loading the previews.'; }
  function next4() {
    var cur = SQ.view === V4 && SQ.k >= 0 ? SQ.list[SQ.k].pair : -1;
    seq4(cur + 1 >= LIST4.length ? 0 : cur + 1);
  }

  var V5 = {
    id: 5, btn: $('hear5'), now: $('n5'), hint: 'tap a ring on the map to hear the walk from there.', idle: 'hear the thick walks',
    head: function (k, it, n, title) { return it.side + '’s walk, stop ' + it.k + ' of ' + (it.len - 1) + ': <span style="color:' + it.col + '">' + esc(F.n[it.i]) + '</span>, “' + esc(title) + '”'; },
    frame0: function () { if (!C5S) return; var el = $('c5'), g = el.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(C5S, 0, 0); },
    frame: function (k, it) {
      var el = $('c5'), g = el.getContext('2d'), m = mapOf(el), w = W5[it.w]; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(C5S, 0, 0);
      bright(g, m, w.path, it.k, w.col); numTag(g, m, it.i, String(it.k)); WK.pulse(g, m.X(it.i), m.Y(it.i), w.col, 12 * m.d);
    }
  };
  function list5() {
    var out = [];
    W5.forEach(function (w, n) { w.path.forEach(function (i, k) { out.push({ i: i, side: nm(w.side), col: w.col, w: n, k: k, len: w.path.length }); }); });
    return out;
  }
  function seq5(from) { var l = list5(); if (!l.length) { V5.now.textContent = 'no walk to hear yet.'; return; } sqRun(V5, l, from || 0); }
  function next5() { seq5(SQ.view === V5 && SQ.k >= 0 ? (SQ.k + 1 >= SQ.list.length ? 0 : SQ.k + 1) : 0); }

  var V6 = {
    id: 6, btn: $('hear6'), now: $('n6'), idle: 'hear both walks',
    head: function (k, it, n, title) { return it.label + ', stop ' + it.k + ' of ' + (it.len - 1) + ': <span style="color:' + it.color + '">' + esc(F.n[it.i]) + '</span>, “' + esc(title) + '”'; },
    frame0: function () { ['c6a', 'c6b'].forEach(function (id) { if (!MS[id]) return; var g = $(id).getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(MS[id], 0, 0); }); },
    frame: function (k, it) {
      var el = $(it.cv), g = el.getContext('2d'), m = mapOf(el); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(MS[it.cv], 0, 0);
      bright(g, m, MC[it.cv].path, it.k, it.color); numTag(g, m, it.i, String(it.k)); WK.pulse(g, m.X(it.i), m.Y(it.i), it.color, 12 * m.d);
    }
  };
  function list6() {
    var out = [];
    [['c6a', 'auto-play on ' + mside() + '\'s list'], ['c6b', mside() + '\'s habits on my list']].forEach(function (z) {
      var m = MC[z[0]]; if (!m) return;
      m.path.forEach(function (i, k) { out.push({ i: i, cv: z[0], label: z[1], color: m.color, k: k, len: m.path.length }); });
    });
    return out;
  }
  function seq6(from, id) {
    if (!MC.c6a || !MC.c6b) { V6.now.textContent = 'the walks are still being drawn. try again in a moment.'; return; }
    ['c6a', 'c6b'].forEach(function (cid) { var m = MC[cid]; if (SQ.view !== V6) { mrCanvas(cid, m.set, m.path, m.color, m.setColor, true); MS[cid] = snap($(cid)); } });
    var l = list6(), start = 0, n;
    if (from != null) { for (n = 0; n < l.length; n++) if (l[n].cv === (id || 'c6a') && l[n].k === from) { start = n; break; } }
    sqRun(V6, l, start);
  }
  // ---- wiring ----
  function bind(side) {
    var card = document.querySelector('.side[data-s="' + side + '"]');
    $('file-' + side).addEventListener('change', function (e) { if (e.target.files && e.target.files.length) readFiles(e.target.files, side); e.target.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) { card.addEventListener(ev, function (e) { e.preventDefault(); card.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { card.addEventListener(ev, function (e) { e.preventDefault(); card.classList.remove('over'); }); });
    card.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) readFiles(e.dataTransfer.files, side); });
    var tmr = null;
    $('txt-' + side).addEventListener('input', function (e) {
      clearTimeout(tmr); var v = e.target.value;
      tmr = setTimeout(function () { if (v.trim()) set(side, fromList(v, 'a pasted list')); }, 350);
    });
    $('own-' + side).addEventListener('click', function () {
      var other = side === 'a' ? 'b' : 'a';
      if (S[other] && S[other].kind === 'owner') { var st = $('st-' + side); st.className = 'st'; st.innerHTML = 'astralcrest is already on side ' + other + '. give this side your own music.'; return; }
      $('txt-' + side).value = ''; set(side, fromOwner());
    });
  }
  function samples() {
    $('txt-a').value = ''; $('txt-b').value = '';
    var a = fromList(SAMPLES.a.join('\n'), 'made-up list'), b = fromList(SAMPLES.b.join('\n'), 'made-up list');
    S.a = null; set('a', a); set('b', b);
  }

  var rz = null;
  var rw = window.innerWidth;
  window.addEventListener('resize', function () { if (window.innerWidth === rw) return; rw = window.innerWidth; clearTimeout(rz); rz = setTimeout(draw, 120); });

  $('t4').textContent = 'loading my map';
  Promise.all([
    fetch('../../front/data/field.json').then(function (r) { return r.json(); }),
    fetch('../../front/data/maps.json').then(function (r) { return r.json(); }),
    fetch('data/samples.json').then(function (r) { return r.json(); })
  ]).then(function (d) {
    if ($('t4').textContent === 'loading my map') $('t4').textContent = V4.hint;
    F = d[0]; M = d[1]; SAMPLES = d[2];
    F.n.forEach(function (name, i) { var k = norm(name); if (!IDX.has(k)) IDX.set(k, i); });
    bind('a'); bind('b');
    var mp = $('morepics'); if (mp) mp.addEventListener('toggle', function () { if (mp.open) draw(); });
    $('try').addEventListener('click', samples);
    tapNamer('c1', 't1'); tapNamer('c2', 't2'); tapNamer('c3', 't3'); tapNamer('c4', 't4');
    $('c6a').addEventListener('click', mrTap('c6a')); $('c6b').addEventListener('click', mrTap('c6b'));
    $('hear').addEventListener('click', function () {
      if (SQ.view === V4) { sqStop(); return; }
      seq4(0);
      // started from off screen (the strip's play button): bring the picture it plays to the screen; inside the front the kit pins the top, so leave it
      var r = $('hear').getBoundingClientRect();
      if ((r.bottom < 0 || r.top > window.innerHeight) && !document.documentElement.classList.contains('wk-framed'))
        $('c4').scrollIntoView({ behavior: window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    });
    $('next4').addEventListener('click', next4);
    $('l4').addEventListener('click', function (e) { var li = e.target.closest('li[data-p]'); if (li) seq4(+li.getAttribute('data-p')); });
    $('l4').addEventListener('keydown', function (e) { var li = e.target.closest('li[data-p]'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); seq4(+li.getAttribute('data-p')); } });
    $('hear5').addEventListener('click', function () { if (SQ.view === V5) sqStop(); else seq5(0); });
    $('next5').addEventListener('click', next5);
    $('c5').addEventListener('click', function (e) {
      if (!W5.length) return;
      var el = $('c5'), r = el.getBoundingClientRect(), m = mapOf(el), x = (e.clientX - r.left) * m.d, y = (e.clientY - r.top) * m.d, best = -1, bd = Math.pow(24 * m.d, 2), idx = 0;
      W5.forEach(function (w) { w.path.forEach(function (i, k) { var dx = m.X(i) - x, dy = m.Y(i) - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = idx; } idx++; }); });
      if (best >= 0) seq5(best);
    });
    $('hear6').addEventListener('click', function () { if (SQ.view === V6) sqStop(); else seq6(0, 'c6a'); });
    $('next6').addEventListener('click', function () {
      if (SQ.view === V6 && SQ.k >= 0) { var l = SQ.list, k = SQ.k + 1 >= l.length ? 0 : SQ.k + 1; sqRun(V6, l, k); } else seq6(0, 'c6a');
    });
    var Q = new URLSearchParams((location.hash || '').slice(1)), KIOSK = /[?&]kiosk=1/.test(location.search);
    var setHabit = function (v) { HABIT = v; var w = v <= 0 ? 'off' : v >= 4 ? 'max' : v < 1.5 ? 'low' : v < 3 ? 'medium' : 'high'; ['habit', 'habit6'].forEach(function (id) { $(id).value = v; $('o-' + id).textContent = w; }); };
    setHabit(HABIT);
    var keep = function () { try { history.replaceState(null, '', '#habit=' + HABIT + '&seed=' + SEED); } catch (e) {} };
    if (Q.has('habit') && isFinite(+Q.get('habit'))) setHabit(Math.max(0, Math.min(4, +Q.get('habit'))));
    if (Q.has('seed') && isFinite(+Q.get('seed'))) SEED = Math.max(0, +Q.get('seed') | 0);
    buildGraph();
    var idle = null, poke = function () { if (!KIOSK) return; clearTimeout(idle); idle = setTimeout(function () { setHabit(1); SEED = 0; buildGraph(); samples(); keep(); }, 120000); };
    ['habit', 'habit6'].forEach(function (id) { $(id).addEventListener('input', function (e) { setHabit(+e.target.value); buildGraph(); draw(); keep(); poke(); }); });
    ['again', 'again6'].forEach(function (id) { $(id).addEventListener('click', function () { SEED++; draw(); keep(); poke(); }); });
    $('try').addEventListener('click', poke); document.addEventListener('pointerdown', poke); poke();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es, ob) { if (es[0].isIntersecting) { ob.disconnect(); mrLoad(); } }, { rootMargin: '800px' }).observe($('p6'));
    else mrLoad();
    samples();
  }).catch(function () {
    $('lead').textContent = 'the map did not load. reload the page to try again.';
  });
})();
