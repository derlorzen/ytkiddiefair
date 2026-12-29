/* Kinderkino – Memory: Thema und Anzahl der Paare frei wählen, Karten aufdecken, Paare finden.
 * Jede Karte sagt beim Aufdecken, was sie zeigt (Wortschatz), jedes Paar bekommt einen kurzen Satz.
 * Kein Zeitdruck, kein Verlieren. */
'use strict';

(() => {
  const B = window.MemoryBilder;
  const SIZES = [3, 4, 6, 8, 10];   // Paare

  /* Zahl und passende Punktmenge, angeordnet wie auf einem Würfel */
  const ROWS = [[1], [2], [1, 2], [2, 2], [2, 1, 2], [3, 3], [2, 3, 2], [3, 2, 3], [3, 3, 3], [3, 4, 3]];
  const NUM = ['Eins', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn'];
  const COL = ['#e53935', '#fb8c00', '#26a69a', '#1e88e5', '#8e5bd0'];
  const zahlen = NUM.map((w, k) => {
    const n = k + 1, rows = ROWS[k];
    const dots = rows.flatMap((m, y) => Array.from({ length: m }, (_, x) => `<circle cx="${60 + (x - (m - 1) / 2) * 29}" cy="${60 + (y - (rows.length - 1) / 2) * 32}" r="12" fill="#ef5350" stroke="#3a3350" stroke-width="2.5"/>`)).join('');
    return { name: String(n), word: w, wordB: `${w} ${n === 1 ? 'Punkt' : 'Punkte'}`, line: `${w}! Die Zahl ${w} und ${n === 1 ? 'ein Punkt' : w.toLowerCase() + ' Punkte'}.`,
      a: `<svg viewBox="0 0 120 120" aria-hidden="true"><text x="60" y="64" text-anchor="middle" dominant-baseline="central" font-size="${n > 9 ? 76 : 92}" font-weight="900" fill="${COL[k % 5]}">${n}</text></svg>`,
      b: `<svg viewBox="0 0 120 120" aria-hidden="true">${dots}</svg>` };
  });

  /* Zwei verschiedene Bilder, die zusammengehören */
  const paare = [
    ['🔑', 'der Schlüssel', '🔒', 'das Schloss', 'Der Schlüssel öffnet das Schloss.'], ['☂️', 'der Regenschirm', '🌧️', 'der Regen', 'Der Regenschirm schützt vor dem Regen.'],
    ['🐝', 'die Biene', '🍯', 'der Honig', 'Die Biene macht den Honig.'], ['🐰', 'der Hase', '🥕', 'die Karotte', 'Der Hase knabbert die Karotte.'],
    ['🐔', 'das Huhn', '🥚', 'das Ei', 'Das Huhn legt das Ei.'], ['🐵', 'der Affe', '🍌', 'die Banane', 'Der Affe mag die Banane.'],
    ['🐮', 'die Kuh', '🥛', 'die Milch', 'Die Kuh gibt Milch.'], ['🔥', 'das Feuer', '🚒', 'das Feuerwehrauto', 'Die Feuerwehr löscht das Feuer.'],
    ['👀', 'die Augen', '👓', 'die Brille', 'Mit der Brille sehen die Augen besser.'], ['🕷️', 'die Spinne', '🕸️', 'das Spinnennetz', 'Die Spinne baut das Netz.'],
  ].map(([a, wa, b, wb, line]) => ({ name: wa, word: wa, wordB: wb, line, a: `<span class="mm-emo">${ani(a)}</span>`, b: `<span class="mm-emo">${ani(b)}</span>` }));

  const THEMES = [
    { id: 'dinos', name: 'Dinos', emoji: '🦕', color: '#2fae78', items: B.DINOS },
    { id: 'geraete', name: 'Haushaltsgeräte', emoji: '🏠', color: '#3f7fe8', items: B.GERAETE },
    { id: 'gefuehle', name: 'Gefühle', emoji: '😊', color: '#e65590', items: B.GEFUEHLE, how: 'Finde zwei Gesichter mit dem gleichen Gefühl.' },
    { id: 'zahlen', name: 'Zahlen und Punkte', emoji: '🔢', color: '#f58634', items: zahlen, how: 'Finde zu jeder Zahl die Karte mit genauso vielen Punkten.' },
    { id: 'paare', name: 'Was gehört zusammen?', emoji: '🤝', color: '#8f5bea', items: paare, how: 'Finde zwei Karten, die zusammengehören. Zum Beispiel Schlüssel und Schloss.' },
  ];

  function renderPicker(stage) {
    stage.className = 'game-stage select';
    stage.innerHTML = `<div class="mm-themes">${THEMES.map((t, k) => `<button class="mm-theme" data-lvl="${k}" style="--tc:${t.color}" aria-label="${esc(t.name)}">
      <span class="mm-fan">${(t.items[0].b ? [t.items[2].a, t.items[2].b] : [t.items[1].a, t.items[0].a, t.items[2].a]).map((x) => `<i>${x}</i>`).join('')}</span><b>${esc(t.name)}</b></button>`).join('')}</div>`;
    if (document.documentElement.classList.contains('tv')) setTimeout(() => stage.querySelector('.mm-theme').focus(), 30);
  }

  function play(stage, i, api) {
    const T = THEMES[i] || THEMES[0], tv = document.documentElement.classList.contains('tv');
    let dead = false, ro = null, repeatText = 'Wie viele Karten möchtest du?'; const timers = new Set();
    const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) f(); }, ms); timers.add(t); return t; };

    function choose() {
      const last = store.get('kk.mmSize', 3);
      stage.innerHTML = `<div class="pz-sizes mm-sizes">${SIZES.map((n) => `<button class="pz-size ${n === last ? 'last' : ''}" data-n="${n}" aria-label="${n * 2} Karten"><span class="mm-mini" style="--c:${n < 6 ? n : n < 10 ? n / 2 : 5}">${'<i></i>'.repeat(n * 2)}</span><b>${n * 2}</b></button>`).join('')}</div>`;
      stage.querySelectorAll('.pz-size').forEach((b) => { b.onclick = () => { const n = Number(b.dataset.n); store.set('kk.mmSize', n); api.sfx('click'); deal(n); }; });
      if (tv) setTimeout(() => (stage.querySelector('.last') || stage.querySelector('.pz-size')).focus(), 50);
      api.say(repeatText);
    }

    function deal(n) {
      const cards = shuffle(shuffle(T.items).slice(0, n).flatMap((it, k) => [{ k, it, html: it.a, word: it.word }, { k, it, html: it.b || it.a, word: it.wordB || it.word }]));
      stage.innerHTML = `<div class="mm-board">${cards.map((_, k) => `<button class="mm-card" data-k="${k}" aria-label="Karte ${k + 1}"><span class="mm-in"><span class="mm-back"></span><span class="mm-front"></span></span></button>`).join('')}</div>
        <div class="sp-end mm-end" hidden><div class="sp-btns"><button class="btn big" data-mm="list" aria-label="Anderes Thema">🏠</button><button class="btn big primary" data-mm="again" aria-label="Nochmal">🔁</button></div></div>`;
      const board = stage.querySelector('.mm-board'), els = [...board.children];
      let open = [], left = n, moves = 0, closing = 0;

      /** Spaltenzahl so wählen, dass die Karten möglichst groß werden und alle zu sehen sind. */
      function layout() {
        const w = board.clientWidth, h = board.clientHeight, gap = Math.min(w, h) < 520 ? 10 : 16; if (!w || !h) return;
        let best = { s: 0 };
        for (let c = 2; c <= cards.length; c++) { if (cards.length % c) continue; const r = cards.length / c, s = Math.min((w - gap * (c - 1)) / c, (h - gap * r) / r, 230); if (s > best.s) best = { s, c }; }
        board.style.gap = gap + 'px'; board.style.setProperty('--s', Math.floor(best.s) + 'px'); board.style.gridTemplateColumns = `repeat(${best.c}, ${Math.floor(best.s)}px)`;
      }
      const flip = (k, on) => {
        const el = els[k], front = el.querySelector('.mm-front');
        if (on) { front.innerHTML = cards[k].html; el.setAttribute('aria-label', cards[k].word); }
        else { el.setAttribute('aria-label', `Karte ${k + 1}`); later(() => { if (!el.classList.contains('open')) front.innerHTML = ''; }, 350); }
        el.classList.toggle('open', on);
      };
      const closeOpen = () => { clearTimeout(closing); closing = 0; open.forEach((k) => flip(k, false)); open = []; };

      board.addEventListener('click', (e) => {
        const el = e.target.closest('.mm-card'); if (!el) return;
        const k = Number(el.dataset.k), c = cards[k];
        if (el.classList.contains('found')) return api.say(c.word);
        if (open.length === 2) { if (open.includes(k)) return; closeOpen(); }   // nicht warten müssen: Der nächste Tipp dreht die beiden alten um
        if (open.includes(k)) return api.say(c.word);
        flip(k, true); open.push(k); api.sfx('rotate');
        if (open.length === 1) return api.say(c.word);
        moves++;
        if (cards[open[0]].k !== c.k) { api.say(c.word); closing = later(closeOpen, 1900); return; }
        const pair = open; open = []; left--;
        pair.forEach((x) => els[x].classList.add('found'));
        later(() => { api.sfx('coin'); pair.forEach((x) => { const r = els[x].getBoundingClientRect(); Fx.burst(r.left + r.width / 2, r.top + r.height / 2, 8); }); }, 250);
        api.say(c.it.line);
        if (tv && left) { const f = els.find((x) => !x.classList.contains('found')); if (f) f.focus(); }
        if (!left) later(done, 3400);
      });

      function done() {
        api.track('games', 1); api.track('pairs', n); api.track('moves', moves); const rec = GameKit.statRec('memory'); if (rec) rec.wins++;
        api.sfx('win'); Fx.confetti(50);
        repeatText = `Geschafft! Du hast alle ${n} Paare gefunden.`;
        Clips.play('praise', { gap: 0, then: () => { if (!dead) api.say(repeatText); } });
        const over = SoftEnd.active('game'); stage.querySelector('[data-mm="again"]').hidden = over;
        const end = stage.querySelector('.mm-end'); end.hidden = false; if (tv) end.querySelector('button:not([hidden])').focus();
        api.roundOver();
      }
      stage.querySelector('.mm-end').addEventListener('click', (e) => { const b = e.target.closest('[data-mm]'); if (!b) return; api.sfx('click'); if (b.dataset.mm === 'again') deal(n); else api.exit(); });

      if (ro) ro.disconnect(); ro = new ResizeObserver(layout); ro.observe(board); layout();
      repeatText = T.how || 'Decke immer zwei Karten auf. Finde zwei gleiche.'; api.say(repeatText);
      if (tv) els[0].focus();
    }

    stage.style.setProperty('--tc', T.color);
    choose();
    return { destroy() { dead = true; stage.style.removeProperty('--tc'); if (ro) ro.disconnect(); timers.forEach(clearTimeout); }, repeat() { api.say(repeatText); } };
  }

  const cover = (() => {
    const card = (x, rot, fill, inner) => `<g transform="translate(${x} 30) rotate(${rot} 48 60)"><rect width="96" height="120" rx="14" fill="${fill}" stroke="#fff" stroke-width="5"/>${inner}</g>`;
    const pic = (s) => s.replace('<svg viewBox="0 0 120 120" aria-hidden="true">', '<svg x="8" y="20" width="80" height="80" viewBox="0 0 120 120">');
    const q = '<text x="48" y="80" text-anchor="middle" font-family="sans-serif" font-size="60" font-weight="900" fill="#fff">?</text>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="640" height="360">${card(22, -8, '#fffdf6', pic(B.DINOS[0].a))}${card(202, 8, '#fffdf6', pic(B.DINOS[0].a))}${card(112, 0, '#8f5bea', q)}</svg>`);
  })();

  GameKit.register({
    id: 'memory', title: 'Memory', emoji: '🃏', color: '#8f5bea', learning: true, endless: true, noStars: true, cover,
    short: 'Karten aufdecken und Paare finden.',
    about: 'Decke Karten auf und finde die Paare.',
    chooseSay: 'Such dir Bilder aus.',
    doing: 'spielt Memory', choosing: 'sucht ein Memory aus',
    worlds: THEMES.map((t) => ({ name: t.name, emoji: t.emoji, levels: 1 })),
    renderPicker, play,
    insights(a) { const m = a.m; return m.games ? [`🃏 ${m.games} Mal Memory geschafft, ${m.pairs} Paare mit je ${(m.moves / m.pairs).toFixed(1).replace('.', ',')} Versuchen`] : []; },
    _themes: THEMES,
  });
})();
