/* Kinderkino – Nachspuren: Schwünge, Formen, Zahlen und Buchstaben mit dem Finger nachfahren.
 * Freie Auswahl ohne Schlösser. Jeder Strich hat Startpunkt, Richtung und Reihenfolge wie beim Schreiben.
 * Loslassen ist erlaubt: Es geht dort weiter, wo der Dino steht. */
'use strict';

(() => {
  // Koordinaten: 100 breit, 120 hoch. Jeder Eintrag in p ist ein Strich in Schreibrichtung.
  const O = 'M50 10 C5 10 5 110 50 110 C95 110 95 10 50 10';
  const FORMEN = [
    ['strasse', 'Straße', '🛣️', ['M8 60 L92 60']],
    ['regen', 'Regen', '🌧️', ['M22 12 L22 108', 'M50 12 L50 108', 'M78 12 L78 108']],
    ['berge', 'Berge', '⛰️', ['M6 95 L28 28 L50 95 L72 28 L94 95']],
    ['wellen', 'Wellen', '🌊', ['M5 60 C14 22 26 22 35 60 C44 98 56 98 65 60 C74 22 86 22 95 60']],
    ['kreis', 'Kreis', '⚽', ['M50 18 C-6 18 -6 102 50 102 C106 102 106 18 50 18']],
    ['viereck', 'Viereck', '🎁', ['M15 25 L15 95 L85 95 L85 25 L15 25']],
    ['dreieck', 'Dreieck', '🍕', ['M50 15 L10 100 L90 100 L50 15']],
    ['herz', 'Herz', '❤️', ['M50 38 C40 0 2 14 10 48 C16 74 38 88 50 106', 'M50 38 C60 0 98 14 90 48 C84 74 62 88 50 106']],
    ['schnecke', 'Schnecke', '🐌', ['M50 60 C50 48 66 50 66 64 C66 82 34 82 34 60 C34 30 82 32 82 66 C82 104 16 104 16 58 C16 30 34 14 56 12']],
    ['schleife', 'Schleifen', '🎀', ['M5 92 C30 92 44 28 27 28 C10 28 26 92 50 92 C76 92 90 28 73 28 C56 28 70 92 95 92']],
  ];
  const ZAHLEN = [
    ['0', 'Null', [O]], ['1', 'Eins', ['M28 38 L56 10 L56 110']],
    ['2', 'Zwei', ['M20 35 C22 0 80 0 78 38 C76 62 40 85 18 110 L82 110']],
    ['3', 'Drei', ['M22 24 C35 2 78 4 76 32 C75 54 55 57 42 57 C65 57 82 64 82 84 C82 116 30 118 18 92']],
    ['4', 'Vier', ['M58 10 L18 78 L84 78', 'M62 45 L62 110']],
    ['5', 'Fünf', ['M30 10 L26 54 C50 38 84 48 82 78 C80 116 32 116 18 94', 'M30 10 L76 10']],
    ['6', 'Sechs', ['M70 10 C35 25 18 55 18 80 C18 120 82 120 82 80 C82 48 28 48 20 74']],
    ['7', 'Sieben', ['M18 10 L82 10 L40 110', 'M36 60 L78 60']],
    ['8', 'Acht', ['M50 57 C15 45 15 10 50 10 C85 10 85 45 50 57 C10 70 10 110 50 110 C90 110 90 70 50 57']],
    ['9', 'Neun', ['M80 38 C76 2 20 2 20 40 C20 76 76 74 80 38 C82 80 70 108 35 110']],
  ];
  const V = 'M25 10 L25 110';   // senkrechter Strich links
  const ABC = [
    ['A', 'Affe', '🐒', ['M50 10 L15 110', 'M50 10 L85 110', 'M28 74 L72 74']],
    ['B', 'Ball', '⚽', [V, 'M25 10 C85 8 85 58 25 58 C95 58 95 110 25 110']],
    ['C', 'Clown', '🤡', ['M82 28 C65 2 18 5 18 60 C18 115 65 118 82 92']],
    ['D', 'Dino', '🦕', [V, 'M25 10 C100 10 100 110 25 110']],
    ['E', 'Ente', '🦆', [V, 'M25 10 L80 10', 'M25 58 L70 58', 'M25 110 L80 110']],
    ['F', 'Fisch', '🐟', [V, 'M25 10 L80 10', 'M25 58 L70 58']],
    ['G', 'Giraffe', '🦒', ['M82 28 C65 2 18 5 18 60 C18 118 82 118 82 65 L55 65']],
    ['H', 'Hund', '🐶', ['M20 10 L20 110', 'M80 10 L80 110', 'M20 58 L80 58']],
    ['I', 'Igel', '🦔', ['M50 10 L50 110']],
    ['J', 'Jacke', '🧥', ['M65 10 L65 85 C65 115 25 115 25 88']],
    ['K', 'Katze', '🐱', [V, 'M78 10 L25 62', 'M42 46 L80 110']],
    ['L', 'Löwe', '🦁', ['M25 10 L25 110 L78 110']],
    ['M', 'Maus', '🐭', ['M15 10 L15 110', 'M15 10 L50 70 L85 10 L85 110']],
    ['N', 'Nase', '👃', ['M20 10 L20 110', 'M20 10 L80 110 L80 10']],
    ['O', 'Oma', '👵', [O]],
    ['P', 'Pinguin', '🐧', [V, 'M25 10 C90 8 90 64 25 64']],
    ['Q', 'Qualle', '🪼', [O, 'M60 82 L88 114']],
    ['R', 'Rakete', '🚀', [V, 'M25 10 C90 8 90 64 25 64', 'M45 63 L82 110']],
    ['S', 'Sonne', '☀️', ['M78 26 C65 2 22 6 22 34 C22 62 80 54 80 84 C80 116 30 116 18 90']],
    ['T', 'Tiger', '🐯', ['M50 10 L50 110', 'M15 10 L85 10']],
    ['U', 'Uhr', '⌚', ['M20 10 L20 75 C20 122 80 122 80 75 L80 10']],
    ['V', 'Vogel', '🐦', ['M15 10 L50 110 L85 10']],
    ['W', 'Wal', '🐳', ['M8 10 L30 110 L50 40 L70 110 L92 10']],
    ['X', 'Xylofon', '🎼', ['M18 10 L82 110', 'M82 10 L18 110']],
    ['Y', 'Yoga', '🧘', ['M15 10 L50 60', 'M85 10 L50 60 L50 110']],
    ['Z', 'Zebra', '🦓', ['M18 10 L82 10 L18 110 L82 110']],
  ];
  const GROUPS = [
    { name: 'Schwünge und Formen', emoji: '〰️', color: '#26a69a', items: FORMEN.map(([id, name, emoji, p]) => ({ id: 'f-' + id, name, pic: emoji, p, end: name + '. Super nachgefahren!' })) },
    { name: 'Zahlen', emoji: '🔢', color: '#fb8c00', items: ZAHLEN.map(([z, name, p]) => ({ id: 'z-' + z, name: 'Zahl ' + z, pic: Number(z) ? '🍎'.repeat(Number(z)) : '🫙', p, intro: name, end: `Das ist die ${name}.` })) },
    { name: 'Buchstaben', emoji: '🔤', color: '#7e57c2', items: ABC.map(([b, wort, emoji, p]) => ({ id: 'b-' + b, name: 'Buchstabe ' + b, pic: emoji, p, intro: b, end: `${b} wie ${wort}.` })) },
  ];
  const ITEMS = GROUPS.flatMap((g) => g.items.map((it) => ({ ...it, color: g.color })));

  const mini = (it) => `<svg viewBox="-8 -4 116 128" aria-hidden="true">${it.p.map((d) => `<path d="${d}" fill="none" stroke="${it.color}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`;

  function renderPicker(stage) {
    stage.className = 'game-stage select sp-pick';
    let i = 0;
    stage.innerHTML = GROUPS.map((g) => `<section class="world"><h2 class="world-say" role="button" tabindex="0" data-wsay="${esc(g.name)}">${g.emoji} ${esc(g.name)} <span class="ear">🔊</span></h2>
      <div class="sp-grid">${g.items.map((x) => {
        const it = ITEMS[i]; const done = GameKit.best('spuren', it.id) > 0;
        return `<button class="sp-item ${done ? 'done' : ''}" data-lvl="${i++}" aria-label="${esc(it.name)}">${mini(it)}${done ? '<span class="sp-ok">⭐</span>' : ''}</button>`;
      }).join('')}</div></section>`).join('');
    const first = stage.querySelector('.sp-item');
    if (first && document.documentElement.classList.contains('tv')) setTimeout(() => first.focus(), 30);
  }

  const TOL = 17, STEP = 2, AHEAD = 7;   // Abstand zum Strich, Punktabstand, wie weit vorausgeschaut wird

  function play(stage, i, api) {
    const it = ITEMS[i]; if (!it) { api.exit(); return {}; }
    stage.innerHTML = `<div class="sp-wrap"><svg class="sp-paper" viewBox="-14 -12 128 144" tabindex="0" role="img" aria-label="${esc(it.name)}">
        <g class="sp-track"></g><g class="sp-done"></g><g class="sp-guide"></g>
        <g class="sp-hero"><circle r="11" fill="#fff" stroke="#2e7d32" stroke-width="2.5"/><text text-anchor="middle" dominant-baseline="central" font-size="14">🦖</text></g>
        <text class="sp-finger" font-size="20" hidden>👆</text></svg></div>
      <div class="sp-end" hidden><div class="sp-pic">${it.pic}</div><div class="sp-btns">
        <button class="btn big" data-sp="again" aria-label="Nochmal">🔁</button><button class="btn big" data-sp="list" aria-label="Zur Auswahl">🏠</button><button class="btn big primary" data-sp="next" aria-label="Weiter">➡️</button></div></div>`;
    const svg = stage.querySelector('.sp-paper'), hero = stage.querySelector('.sp-hero'), finger = stage.querySelector('.sp-finger');
    const gT = stage.querySelector('.sp-track'), gD = stage.querySelector('.sp-done'), gG = stage.querySelector('.sp-guide');
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (d, attrs) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); for (const [k, v] of Object.entries({ fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...attrs })) e.setAttribute(k, v); return e; };

    const strokes = it.p.map((d) => {
      gT.appendChild(mk(d, { stroke: '#e7e0ee', 'stroke-width': 17 }));
      const done = mk(d, { stroke: it.color, 'stroke-width': 13, visibility: 'hidden' }); gD.appendChild(done);
      const len = done.getTotalLength(); const n = Math.max(2, Math.round(len / STEP));
      const pts = Array.from({ length: n + 1 }, (_, k) => { const q = done.getPointAtLength(len * k / n); return [q.x, q.y]; });
      done.setAttribute('stroke-dasharray', `0 ${len + 20}`);
      return { d, done, len, n, pts };
    });

    let s = 0, idx = 0, dead = false, finished = false, drag = null, misses = 0, idleT = 0, raf = 0;
    const cur = () => strokes[s];
    const setHero = () => { const [x, y] = cur().pts[idx]; hero.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); };
    const paint = () => {
      const c = cur(); c.done.setAttribute('visibility', idx ? 'visible' : 'hidden');
      c.done.setAttribute('stroke-dasharray', `${(c.len * idx / c.n).toFixed(1)} ${c.len + 20}`); setHero();
    };
    /** Gestrichelte Mittellinie, Richtungspfeile und Ziel für den aktuellen Strich. */
    function guide() {
      const c = cur(); gG.innerHTML = '';
      gG.appendChild(mk(c.d, { stroke: '#9c8fb0', 'stroke-width': 1.6, 'stroke-dasharray': '1 5' }));
      const cnt = Math.max(1, Math.round(c.len / 45));
      for (let k = 1; k <= cnt; k++) {
        const j = Math.round(c.n * (k - 0.35) / cnt); const [x, y] = c.pts[j]; const [x2, y2] = c.pts[Math.min(c.n, j + 1)]; const [x1, y1] = c.pts[Math.max(0, j - 1)];
        const a = mk('M-3 -4 L3 0 L-3 4', { stroke: '#6a5b80', 'stroke-width': 2.4 });
        a.setAttribute('transform', `translate(${x} ${y}) rotate(${Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI})`); gG.appendChild(a);
      }
      const e = document.createElementNS(NS, 'circle'); const [ex, ey] = c.pts[c.n];
      e.setAttribute('cx', ex); e.setAttribute('cy', ey); e.setAttribute('r', 4); e.setAttribute('fill', '#e53935'); gG.appendChild(e);
    }
    /** Vormachen: Ein Finger fährt den Rest des Strichs einmal entlang. */
    function demo() {
      cancelAnimationFrame(raf); if (dead || finished || drag) return;
      const c = cur(), from = idx, t0 = performance.now(), dur = 700 + (c.n - from) * 16;
      finger.removeAttribute('hidden');
      const f = (t) => {
        if (dead || finished || drag) { finger.setAttribute('hidden', ''); return; }
        const k = Math.min(1, (t - t0) / dur); const [x, y] = c.pts[Math.round(from + (c.n - from) * k)];
        finger.setAttribute('x', x - 9); finger.setAttribute('y', y + 16);
        if (k < 1) raf = requestAnimationFrame(f); else { finger.setAttribute('hidden', ''); idle(); }
      };
      raf = requestAnimationFrame(f);
    }
    const idle = () => { clearTimeout(idleT); idleT = setTimeout(demo, 7000); };

    function strokeDone() {
      idx = cur().n; paint(); drag = null;
      if (s < strokes.length - 1) { api.sfx('coin'); s++; idx = 0; guide(); paint(); clearTimeout(idleT); idleT = setTimeout(demo, 900); return; }
      finished = true; clearTimeout(idleT); gG.innerHTML = ''; hero.setAttribute('visibility', 'hidden');
      GameKit.setBest('spuren', it.id, 1); api.track('traced', 1);
      const rec = GameKit.statRec('spuren'); if (rec) rec.wins++;
      api.sfx('good'); Fx.confetti(40); api.say(it.end);
      const last = SoftEnd.active('game');
      stage.querySelector('[data-sp="next"]').hidden = last || i >= ITEMS.length - 1;
      stage.querySelector('[data-sp="again"]').hidden = last;
      const end = stage.querySelector('.sp-end'); end.hidden = false;
      if (document.documentElement.classList.contains('tv')) (end.querySelector('.primary:not([hidden])') || end.querySelector('button:not([hidden])')).focus();
      api.roundOver();
    }
    /** Finger-Position auf den Strich übertragen: nächster Punkt in einem kleinen Fenster nach vorn. */
    function follow(x, y) {
      const c = cur(); let best = -1, bd = TOL;
      for (let j = idx; j <= Math.min(c.n, idx + AHEAD); j++) { const q = Math.hypot(c.pts[j][0] - x, c.pts[j][1] - y); if (q < bd) { bd = q; best = j; } }
      if (best > idx) { idx = best; paint(); }
      if (idx >= c.n - 1) { strokeDone(); return true; }
      return false;
    }
    const pos = (e) => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [q.x, q.y]; };
    svg.addEventListener('pointerdown', (e) => {
      if (finished || drag) return; e.preventDefault();
      const [x, y] = pos(e), [hx, hy] = cur().pts[idx];
      if (Math.hypot(x - hx, y - hy) > 25) {
        misses++; hero.classList.remove('hop'); void hero.getBoundingClientRect(); hero.classList.add('hop');
        if (misses % 2 === 0) { api.say('Fang beim Dino an.'); demo(); }
        return;
      }
      clearTimeout(idleT); finger.setAttribute('hidden', ''); misses = 0; drag = { id: e.pointerId, x, y };
      try { svg.setPointerCapture(e.pointerId); } catch { /* egal */ }
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const [x, y] = pos(e); const n = Math.max(1, Math.ceil(Math.hypot(x - drag.x, y - drag.y) / 3)); const { x: x0, y: y0 } = drag;
      for (let k = 1; k <= n; k++) if (follow(x0 + (x - x0) * k / n, y0 + (y - y0) * k / n)) return;
      drag.x = x; drag.y = y;
    });
    const up = (e) => { if (drag && e.pointerId === drag.id) { drag = null; idle(); } };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    // Fernbedienung / Tastatur: jedes OK fährt ein Stück weiter
    svg.addEventListener('keydown', (e) => {
      if (finished || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); e.stopPropagation();
      clearTimeout(idleT); idx = Math.min(cur().n, idx + Math.ceil(cur().n / 4)); paint(); api.sfx('click'); if (idx >= cur().n - 1) strokeDone();
    });
    stage.querySelector('.sp-btns').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sp]'); if (!b) return; api.sfx('click');
      if (b.dataset.sp === 'again') api.restart(); else if (b.dataset.sp === 'next') GameKit.startLevel(i + 1); else api.exit();
    });

    const intro = (it.intro || it.name) + '. Fahre mit dem Dino den Weg entlang.';
    guide(); paint(); api.say(intro); idleT = setTimeout(demo, 1200);
    if (document.documentElement.classList.contains('tv')) setTimeout(() => svg.focus(), 50);
    return {
      destroy() { dead = true; clearTimeout(idleT); cancelAnimationFrame(raf); },
      repeat() { api.say(finished ? it.end : intro); demo(); },
      _strokes: strokes,
    };
  }

  const cover = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="640" height="360"><rect width="320" height="180" fill="#ede7f6"/>'
    + [['M50 10 L15 110', 24, '#7e57c2'], ['M50 10 L85 110', 24, '#7e57c2'], ['M28 74 L72 74', 24, '#7e57c2'], ['M20 35 C22 0 80 0 78 38 C76 62 40 85 18 110 L82 110', 116, '#fb8c00'], ['M50 18 C-6 18 -6 102 50 102 C106 102 106 18 50 18', 206, '#26a69a']]
      .map(([d, x, c]) => `<g transform="translate(${x} 30)" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${c}" stroke-width="15"/><path d="${d}" stroke="#fff" stroke-width="2" stroke-dasharray="1 7"/></g>`).join('') + '</svg>');

  GameKit.register({
    id: 'spuren', title: 'Nachspuren', emoji: '✏️', color: '#7e57c2', endless: true, noStars: true, learning: true, cover,
    short: 'Formen, Zahlen und Buchstaben mit dem Finger nachfahren.',
    about: 'Fahre Formen, Zahlen und Buchstaben mit dem Finger nach.',
    chooseSay: 'Tippe an, was du nachfahren möchtest.',
    doing: 'spurt nach:', choosing: 'sucht etwas zum Nachspuren aus',
    worlds: ITEMS.map((x) => ({ name: x.name, emoji: '✏️', levels: 1 })),
    renderPicker, play, _items: ITEMS,
    insights(a) {
      const n = Object.keys((GameKit.progress.spuren && GameKit.progress.spuren.best) || {}).length;
      return a.m.traced ? [`✏️ ${a.m.traced} Mal nachgespurt, insgesamt ${n} von ${ITEMS.length} Vorlagen geschafft`] : [];
    },
  });
})();
