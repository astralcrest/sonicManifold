/* how to read each stop: what one mark is, what its color, place or line means, numbered steps, one takeaway. every
   number is already printed on its stop. wide screen: in the stop's own text column. phone or upright tablet: a
   "how to read" button opens it as a sheet that stays until closed. atlas only; ?atlas=0 keeps its own wall text */
const html = document.documentElement;
const SW = {
  mint: 'var(--mint)', amber: 'var(--amber)', violet: 'var(--violet)', rose: 'var(--rose)', ink: 'var(--ink)', ice: 'var(--ice)',
};
const svg = (b) => '<svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">' + b + '</svg>';
const sq = (c) => svg('<rect x="3" y="3" width="12" height="12" rx="2" fill="' + c + '"/>');
const ICON = {
  dot: svg('<circle cx="9" cy="9" r="4" fill="var(--ink)"/>'),
  ink: sq(SW.ink), mint: sq(SW.mint), amber: sq(SW.amber), violet: sq(SW.violet), rose: sq(SW.rose),
  key: svg('<rect x="1" y="3" width="5" height="12" rx="1" fill="var(--mint)"/><rect x="6.5" y="3" width="5" height="12" rx="1" fill="var(--amber)"/><rect x="12" y="3" width="5" height="12" rx="1" fill="var(--violet)"/>'),
  ring: svg('<circle cx="9" cy="9" r="6" fill="none" stroke="var(--ink)" stroke-width="1.6"/>'),
  dash: svg('<line x1="9" y1="1" x2="9" y2="17" stroke="var(--ink)" stroke-width="1.6" stroke-dasharray="2 2.5"/>'),
  tick: svg('<path d="M3 2V15H17" fill="none" stroke="var(--ink)" stroke-width="1.6"/>'),
  bar: svg('<rect x="3" y="2" width="5" height="7" fill="var(--violet)"/><rect x="3" y="9" width="5" height="3" fill="var(--amber)"/><rect x="3" y="12" width="5" height="4" fill="var(--mint)"/><rect x="10" y="6" width="5" height="4" fill="var(--violet)"/><rect x="10" y="10" width="5" height="2" fill="var(--amber)"/><rect x="10" y="12" width="5" height="4" fill="var(--mint)"/>'),
  'bar:mint': svg('<rect x="6" y="1" width="6" height="16" rx="1" fill="var(--mint)"/>'),
  'bar:violet': svg('<rect x="6" y="1" width="6" height="16" rx="1" fill="var(--violet)"/>'),
  'line:mint': svg('<rect x="1" y="7.5" width="16" height="3" rx="1.5" fill="var(--mint)"/>'),
  'line:violet': svg('<rect x="1" y="7.5" width="16" height="3" rx="1.5" fill="var(--violet)"/>'),
  line: svg('<path d="M2 14L9 5L16 11" fill="none" stroke="var(--ink)" stroke-width="1.6"/>'),
  pair: svg('<circle cx="3.5" cy="9" r="2.5" fill="var(--ink)"/><path d="M7.5 9H12M10 6.5L12.5 9L10 11.5" fill="none" stroke="var(--ink)" stroke-width="1.4"/><circle cx="15" cy="9" r="2.5" fill="var(--ink)"/>'),
  lit: svg('<rect x="1" y="4" width="7" height="10" rx="1" fill="var(--ink)"/><rect x="10.5" y="4.5" width="6.5" height="9" rx="1" fill="none" stroke="var(--mute)" stroke-width="1.2"/>'),
  num: svg('<text x="9" y="14" text-anchor="middle" font-size="13" font-weight="700" font-family="ui-monospace,monospace" fill="var(--ink)">1</text>'),
  fam: svg('<rect x="1" y="1" width="7" height="7" rx="1" fill="#8698df"/><rect x="10" y="1" width="7" height="7" rx="1" fill="#df868f"/><rect x="1" y="10" width="7" height="7" rx="1" fill="#d89c6e"/><rect x="10" y="10" width="7" height="7" rx="1" fill="#b8d86e"/>'),
  card: svg('<rect x="1.5" y="5" width="15" height="8" rx="1.5" fill="none" stroke="var(--ink)" stroke-width="1.3"/><line x1="0" y1="9" x2="18" y2="9" stroke="var(--rose)" stroke-width="1.4"/>'),
};

/* see: [icon, what it is]. do: the steps, in order. take: one plain line. need: what to bring, where it matters */
export const GUIDE = {
  threshold: {
    see: [['dot', 'one dot = one play. 97,427 of them.'], ['key', 'mint: i tapped play. amber: shuffle. violet: the queue played it on.']],
    do: ['press next (or →) to walk the 18 stops.', 'press ♪ music at the bottom to hear my songs.'],
    need: 'nothing to bring: it is all my log.',
  },
  wall: {
    see: [['ink', 'one tile = one play, all one color until you press.'], ['key', 'then: mint i tapped, amber shuffle, violet the queue.']],
    do: ['slide your guess: of every 100 plays, how many did i start by hand?', 'press and hold the wall. the plays sort by who started them.', 'your guess stays next to the real split.'],
  },
  calendar: {
    see: [['bar', 'one column = one month, stacked by who started each play.'], ['key', 'mint i tapped, amber shuffle, violet the queue.'], ['dash', 'dotted line: october 2023, when the app changed how it records a start.']],
    do: ['drag the month slider under the chart.', 'read that month’s split at the top.'],
    take: 'the logger changed, not me: 11.8% tapped before the line, 22.7% after.',
  },
  game: {
    see: [['pair', 'two artists from my log: the first played, then the second.'], ['mint', 'i tapped: i started the second one myself.'], ['violet', 'it queued: it came on next by itself.']],
    do: ['tap a name to hear it.', 'call it: i tapped, or it queued. or drag the card.', 'read the answer. it stays until you press next.'],
    take: 'a coin gets half right.',
  },
  bail: {
    see: [['dot', 'one mark = one skip-forward press, set at how far into the song it came.'], ['tick', 'left edge: 0 s, the song had just begun.'], ['dash', 'the 30 s line: spotify only counts a play after it.']],
    do: ['hold the button (or space). a song of mine plays from its first second.', 'let go when you’d skip. your time lands on the heap.'],
    take: '7,559 of my 12,441 skip-forward presses came inside five seconds.',
  },
  clock: {
    see: [['ring', 'the dial = one day: midnight at the top, noon at the bottom.'], ['bar', 'a bigger wedge = a busier hour.'], ['mint', 'outer band: plays i started.']],
    do: ['drag the hand to any hour.', 'read that hour’s plays and tapped share in the middle.'],
    take: 'the shape of the day stays where it is.',
  },
  map: {
    see: [['dot', 'a mark = one of my artists, placed by a program that learned from my plays.'], ['ring', 'rings: four artists held still. my plays never change.'], ['num', 'bridge index: the number this map gives.']],
    do: ['drag the dial: how much of the map’s training was plays i didn’t tap.', 'watch the map move and the number change.', 'see the curve: every setting at once.'],
    take: 'the more of its diet was songs i didn’t pick, the higher my number read. my headline uses no map.',
  },
  listeners: {
    see: [['mint', 'left: 100 jumps when i picked the next song.'], ['violet', 'right: 100 jumps when autoplay ran on.'], ['lit', 'a lit square crossed into another genre. a dark one stayed.'], ['dash', 'dashes: where both would stop if they were equal.']],
    do: ['press a square to hear that jump.', 'play the hundred to hear them all.'],
    take: 'about 70 of mine cross genre, about 66 of autoplay’s. a direction, not a size.',
  },
  universe: {
    see: [['fam', 'one star = an artist i played 50 times or more. color = genre.'], ['dot', 'where a star sits means nothing.'], ['line', 'lines: artists i played back to back.']],
    do: ['drag to turn it.', 'tap a star to hear it.'],
    take: 'the 388 stars hold 68% of my plays.',
  },
  chain: {
    see: [['dot', 'a star = an artist.'], ['line:mint', 'mint line: i made that jump by hand, 3 times or more.'], ['line:violet', 'violet line: it came on next by itself, 17 times or more.']],
    do: ['tap any star, or press surprise.', 'tap a lit neighbor to hop.', 'riff plays your chain back. send shares it.'],
    take: 'on 264 of 482 links, i made the jump by hand at least 3 times.',
  },
  arrivals: {
    see: [['dot', 'one mark = one artist, falling at its first full play.'], ['key', 'it lands in the pool of who played it first: mint my hand, amber shuffle, violet the queue.']],
    do: ['watch them fall, or drag the slider through the rain.', 'type an artist to find it.', 'press guess: who played it first?'],
    take: 'about two in three, the queue played them first.',
  },
  loop: {
    see: [['ring', 'one ring = one streak length: twice in a row, up to 50 or more.'], ['dot', 'a ring’s ink = how many streaks got there.']],
    do: ['hold the button (or space). a bar loops.', 'each loop lights the next ring. let go to stop.'],
    take: '12,390 repeats. 8,084 sit in streaks of 14 or more.',
  },
  wheel: {
    see: [['bar:mint', 'mint bars, top: runs i started by hand.'], ['bar:violet', 'violet bars, bottom: runs i didn’t.'], ['tick', 'left to right: how many songs in a run. bar height: share of that color’s runs.']],
    do: ['press a bar to read it.', 'bundled or strict: does a skip press count as mine?', 'play the shapes to hear both.'],
    take: 'in 5,489 sessions the wheel changed hands 20,688 times (bundled reading).',
  },
  graveyard: {
    see: [['card', 'each name = a claim i once made.'], ['dot', 'the pile: fake versions of my data, the effect scrambled.'], ['rose', 'lands inside the pile: dead, in rose. clears it: it stands, for now.']],
    do: ['pick a claim from the menu at the top.', 'watch the fakes fall, then mine drop in last.'],
    take: 'a claim stands, for now, only if my real number clears the pile.',
  },
  make: {
    see: [['dot', 'one mark = one of my 23 tracks, placed by musical key.'], ['ring', 'lit: the keys that mix cleanly with the one playing.']],
    do: ['pick a track. it plays on deck a.', 'pick a second, then press blend.'],
    take: 'the 81% falls away. what is left is the 19% i tapped.',
  },
  yours: {
    need: 'you need your own spotify export (“extended streaming history”). spotify takes a few days to send it.',
    see: [['bar', 'your three shares stand next to mine.']],
    do: ['drop your export files here.', 'or try it with demo data.'],
    take: 'nothing is uploaded and nothing is kept.',
  },
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function body(g) {
  let h = '';
  if (g.need) h += '<p class="xg-need">' + esc(g.need) + '</p>';
  if (g.see && g.see.length) h += '<p class="xg-h">what you see</p><ul class="xg-read">' + g.see.map((s) => '<li>' + (ICON[s[0]] || ICON.dot) + '<span>' + esc(s[1]) + '</span></li>').join('') + '</ul>';
  if (g.do && g.do.length) h += '<p class="xg-h">what to do</p><ol class="xg-do">' + g.do.map((s, i) => '<li><span class="xg-st" aria-hidden="true">' + (i + 1) + '</span><span>' + esc(s) + '</span></li>').join('') + '</ol>';
  if (g.take) h += '<p class="xg-take"><b>takeaway</b>' + esc(g.take) + '</p>';
  return h;
}

const CSS = [
  '.xg{display:none}',
  'html.atlas.atlas-deck section[data-room] .wall .xg{display:block;margin:4px 0 0;max-width:400px;font:400 13px/1.5 var(--mono);color:var(--ink);text-align:left}',
  /* the wide column fades its last 22 px; every wall pads for that but make, which zeroes its own padding */
  'html.atlas.atlas-deck section[data-room="make"] .wall .xg{padding-bottom:22px}',
  '.xg-h{margin:0 0 8px;font:600 12px/1.2 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--mute)}',
  '.xg-read{list-style:none;margin:0 0 18px;padding:0}',
  '.xg-read li{display:grid;grid-template-columns:18px 1fr;gap:10px;align-items:start;margin:0 0 7px}',
  '.xg-read svg{margin-top:1px;display:block}',
  '.xg-do{list-style:none;margin:0 0 18px;padding:0}',
  '.xg-do li{display:grid;grid-template-columns:22px 1fr;gap:10px;align-items:start;margin:0 0 8px}',
  '.xg-st{display:block;width:22px;height:22px;border-radius:50%;background:var(--ink);color:#0a0118;font:700 12px/22px var(--mono);text-align:center}',
  '.xg-take{margin:0;padding:10px 0 0;border-top:1px solid var(--line);font:500 14px/1.45 var(--mono);color:var(--ink)}',
  '.xg-take b{display:block;margin:0 0 4px;font:600 12px/1.2 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--mute)}',
  '.xg-need{margin:0 0 16px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;font:500 13px/1.45 var(--mono);color:var(--ink)}',
  /* a column taller than its room says so, and the cue scrolls it */
  '.xg-more{display:none}',
  'html.atlas.atlas-deck section[data-room].is-active .wall.xg-over .xg-more{display:block;position:sticky;bottom:-22px;margin:10px -6px 0 0;padding:8px 0;background:#0a0118;border:0;border-top:1px solid var(--line);width:100%;font:600 12px/1 var(--mono);letter-spacing:.1em;color:var(--ink);text-align:left;cursor:pointer}',
  '.xg-more:focus-visible,#xg-btn:focus-visible,#xg-sheet button:focus-visible{outline:2px solid var(--ice);outline-offset:2px}',
  /* the phone and upright-tablet door: top right, in the header band the stage never draws in */
  '#xg-btn{display:none}',
  'html.atlas:not(.atlas-deck) #xg-btn{display:inline-flex;align-items:center;position:fixed;top:4px;right:12px;z-index:8;height:32px;padding:0 12px;border:1px solid var(--ink);border-radius:999px;background:#0a0118;color:var(--ink);font:600 12px/1 var(--mono);letter-spacing:.08em;cursor:pointer}',
  'html.atlas:not(.atlas-deck) #xg-btn::after{content:"";position:absolute;left:-4px;right:-4px;top:-6px;bottom:-6px}',
  'html.atlas-boot #xg-btn{visibility:hidden}',
  '#xg-sheet{box-sizing:border-box;width:min(440px,calc(100vw - 24px));max-height:calc(100vh - 80px);max-height:calc(100svh - 80px);margin:auto;padding:18px 18px 16px;border:1px solid var(--line);border-radius:12px;background:#0a0118;color:var(--ink);font:400 13px/1.5 var(--mono);overflow-y:auto}',
  '#xg-sheet::backdrop{background:rgba(10,1,24,.72)}',
  '#xg-sheet .xg-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 14px}',
  '#xg-sheet .xg-t{margin:0;font:italic 500 22px/1.15 var(--serif);color:var(--ink)}',
  '#xg-sheet .xg-x{flex:none;min-width:44px;min-height:44px;padding:0 12px;border:1px solid var(--line);border-radius:999px;background:none;color:var(--ink);font:600 12px/1 var(--mono);letter-spacing:.08em;cursor:pointer}',
  '@media (forced-colors:active){.xg-st{forced-color-adjust:none;background:CanvasText;color:Canvas}#xg-btn,#xg-sheet{border-color:CanvasText}}',
].join('');

function boot() {
  if (!html.classList.contains('atlas')) return;
  const st = document.createElement('style'); st.id = 'xg-css'; st.textContent = CSS; document.head.appendChild(st);
  const secs = [...document.querySelectorAll('section[data-room]')];
  /* the column on a wide screen */
  secs.forEach((sec) => {
    const g = GUIDE[sec.dataset.room], wall = sec.querySelector('.wall'); if (!g || !wall || wall.querySelector('.xg')) return;
    const d = document.createElement('div'); d.className = 'xg'; d.innerHTML = body(g);
    const more = document.createElement('button'); more.type = 'button'; more.className = 'xg-more'; more.textContent = '↓ more below'; more.tabIndex = -1; more.setAttribute('aria-hidden', 'true');
    more.addEventListener('click', () => wall.scrollBy({ top: wall.clientHeight * 0.8, behavior: 'smooth' }));
    d.appendChild(more); wall.appendChild(d);
    wall.addEventListener('scroll', () => over(wall), { passive: true });
  });
  /* the door and the sheet on a phone */
  const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'xg-btn'; btn.textContent = 'how to read'; btn.setAttribute('aria-haspopup', 'dialog');
  const dlg = document.createElement('dialog'); dlg.id = 'xg-sheet'; dlg.setAttribute('aria-labelledby', 'xg-t');
  document.body.append(btn, dlg);
  const active = () => document.querySelector('section[data-room].is-active');
  function fill() {
    const sec = active(), g = sec && GUIDE[sec.dataset.room]; if (!g) return false;
    dlg.innerHTML = '<div class="xg-top"><p class="xg-t" id="xg-t">' + esc(sec.dataset.title || '') + '</p><button type="button" class="xg-x">close</button></div>' + body(g);
    dlg.querySelector('.xg-x').addEventListener('click', () => dlg.close());
    return true;
  }
  btn.addEventListener('click', () => {
    if (!fill()) return;
    try { const ex = window.__exhibit, t = ex && ex.ctx && ex.ctx.tour; if (t && t.active && t.active.playing) t.pause(); } catch (e) {}
    try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); /* a tap on the dimmed ground closes it */
  const sync = () => {
    const sec = active();
    btn.hidden = !(sec && GUIDE[sec.dataset.room]);
    if (dlg.open) fill();
    if (sec) over(sec.querySelector('.wall'));
  };
  const mo = new MutationObserver(sync);
  secs.forEach((s) => mo.observe(s, { attributes: true, attributeFilter: ['class'] }));
  addEventListener('resize', sync, { passive: true });
  sync(); setTimeout(sync, 1500);
}
function over(wall) {
  if (!wall) return;
  const o = wall.scrollHeight > wall.clientHeight + 4 && wall.scrollTop + wall.clientHeight < wall.scrollHeight - 8;
  if (wall.classList.contains('xg-over') !== o) wall.classList.toggle('xg-over', o);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
