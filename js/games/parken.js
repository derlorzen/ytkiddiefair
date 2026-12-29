/* Kinderkino – Rote-Auto-Rätsel („Rausfahren“): Autos verschieben, bis das rote Auto zur Ausfahrt kommt.
 * Alle Parkplätze sind mit einem Lösungsprogramm erzeugt; m ist die kleinste mögliche Zahl von Zügen. */
'use strict';

(() => {
  // [Größe, kleinste Zugzahl, 'Autos: x y Länge senkrecht'] – das erste Auto ist das rote
  const LEVELS = [
    [5, 1, '1220 0320 2321 0021'],
    [5, 2, '1220 4121 3320 0031 1420 3420'],
    [5, 2, '1220 3120 0031 3221'],
    [5, 3, '0220 4321 4121 3221 0020 1120'],
    [5, 3, '0220 2020 4021 4221 3221'],
    [5, 4, '0220 1020 4121 0320 2320 2420 2121'],
    [5, 4, '0220 3420 4121 3221 2321 1030'],
    [5, 5, '0220 3221 3420 3021 1120 4221 2221'],
    [6, 5, '0220 4520 3321 4221 2021 0021 1321 2520 5031'],
    [6, 6, '0220 4231 5421 1021 3231 2020 0421 0320 3130 1530 0021'],
    [6, 6, '0220 1020 3520 4231 2320 5131 1421 3020 3121 0130 0421'],
    [6, 7, '1220 0221 5121 2021 3031 4420 1530 2420 0421 4520'],
    [6, 7, '0220 5021 4021 0421 2021 4420 0020 3520 3221 1430 5221'],
    [6, 8, '1220 0320 2321 0021 4131 2021 5021 4420 0520 3331 1021'],
    [6, 8, '1220 0231 3430 5221 4131 5021 1321 1520 3520 2020 2320'],
    [6, 9, '1220 2421 3321 0320 4420 1030 4031 5121'],
    [6, 9, '0220 2121 2530 2030 3420 5221 5021 0430 0020 1320 3120'],
    [6, 10, '1220 2420 5321 4520 2021 1421 4321 3131 0131 3020 0020'],
    [6, 10, '1220 2421 0421 0030 3420 2320 4031 4320 1120'],
    [6, 11, '1220 2120 2421 5031 3520 1320 3321 4320 1021 4021 4420'],
    [6, 12, '0220 4221 3121 3420 5031 0321 2221 4021 1421 2021'],
    [6, 13, '1220 1021 5231 0320 2320 2030 2520 4221 1430 4421 3121'],
    [6, 14, '0220 4031 3520 0421 4420 5031 3231 2121 1320 2421'],
    [6, 15, '0220 4321 2021 0430 3121 1520 3020 2221 1021']
  ];
  const parse = (i) => { const [N, best, s] = LEVELS[i]; return { N, best, cars: s.split(' ').map((c) => { const [x, y, l, v] = [...c].map(Number); return { x, y, l, v: !!v }; }) }; };

  /** Freier Bereich [kleinste, größte Position] für Auto k. */
  function range(cars, N, k) {
    const c = cars[k], p = c.v ? c.y : c.x, occ = new Set();
    cars.forEach((o, j) => { if (j !== k) for (let i = 0; i < o.l; i++) occ.add((o.y + (o.v ? i : 0)) * N + o.x + (o.v ? 0 : i)); });
    const free = (q) => q >= 0 && q < N && !occ.has(c.v ? q * N + c.x : c.y * N + q);
    let lo = p, hi = p; while (free(lo - 1)) lo--; while (free(hi + c.l)) hi++;
    return [lo, hi];
  }
  /** Kürzeste Lösung: [[Auto, neue Position], …] (Breitensuche). */
  function solve(cars, N) {
    const pos = cars.map((c) => (c.v ? c.y : c.x)), seen = new Map([[pos.join(''), null]]); let q = [pos];
    const put = (p) => cars.map((c, k) => (c.v ? { ...c, y: p[k] } : { ...c, x: p[k] }));
    while (q.length) {
      const next = [];
      for (const p of q) {
        if (p[0] === N - 2) { const way = []; let k = p.join(''); while (seen.get(k)) { const [prev, m] = seen.get(k); way.unshift(m); k = prev; } return way; }
        const cs = put(p);
        for (let k = 0; k < cs.length; k++) { const [lo, hi] = range(cs, N, k); for (let t = lo; t <= hi; t++) if (t !== p[k]) { const n = p.slice(); n[k] = t; const s = n.join(''); if (!seen.has(s)) { seen.set(s, [p.join(''), [k, t]]); next.push(n); } } }
      }
      q = next;
    }
    return null;
  }

  const COL = ['#ef4444', '#3b82f6', '#22b573', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#a16207', '#64748b', '#84cc16', '#0ea5e9', '#f97316'];
  /** Auto von oben, Fahrtrichtung rechts bzw. unten. */
  function carSvg(l, color, v) {
    const w = l * 100, body = `<rect x="7" y="13" width="${w - 14}" height="74" rx="24" fill="${color}" stroke="#2d2a3e" stroke-width="4"/>
      <path d="M${w - 40} 24 Q${w - 26} 50 ${w - 40} 76 L${w - 62} 70 V30 Z" fill="#bfe6ff" stroke="#2d2a3e" stroke-width="3"/><path d="M26 28 L42 32 V68 L26 72 Q20 50 26 28 Z" fill="#bfe6ff" stroke="#2d2a3e" stroke-width="3"/>
      <rect x="50" y="26" width="${w - 120}" height="48" rx="10" fill="#fff" opacity=".28"/>${l > 2 ? `<path d="M${w / 2 - 20} 26 V74 M${w / 2 + 20} 26 V74" stroke="#2d2a3e" stroke-width="3" opacity=".35"/>` : ''}
      <rect x="${w - 17}" y="22" width="9" height="15" rx="4" fill="#fff3a6"/><rect x="${w - 17}" y="63" width="9" height="15" rx="4" fill="#fff3a6"/>`;
    return `<svg viewBox="0 0 ${v ? 100 : w} ${v ? w : 100}" aria-hidden="true">${v ? `<g transform="translate(100 0) rotate(90)">${body}</g>` : body}</svg>`;
  }

  function play(stage, i, api) {
    const { N, best, cars } = parse(i); let moves = 0, hints = 0, drag = null, sel = -1, done = false, timers = [];
    const row = cars[0].y, tv = document.documentElement.classList.contains('tv');
    stage.innerHTML = `<div class="pk"><div class="pk-lot" style="--n:${N}"><div class="pk-grid"></div><div class="pk-exit" style="--y:${row}">🏁</div>
        ${cars.map((c, k) => `<button class="pk-car ${k ? '' : 'red'}" data-k="${k}" style="--l:${c.l};--w:${c.v ? 1 : c.l};--h:${c.v ? c.l : 1}" aria-label="${k ? 'Auto' : 'Rotes Auto'}">${carSvg(c.l, COL[k % COL.length], c.v)}</button>`).join('')}</div>
      <div class="pk-tools"><button class="btn big" data-pk="hint" aria-label="Hilfe">💡</button><button class="btn big" data-pk="again" aria-label="Von vorn">🔁</button></div></div>`;
    const lot = stage.querySelector('.pk-lot'), els = [...stage.querySelectorAll('.pk-car')];
    const place = (k, p = null) => { const c = cars[k]; els[k].style.setProperty('--x', c.v || p == null ? c.x : p); els[k].style.setProperty('--y', c.v && p != null ? p : c.y); };
    cars.forEach((_, k) => place(k));
    const cell = () => lot.querySelector('.pk-grid').clientWidth / N;
    function setPos(k, p) {
      const c = cars[k], old = c.v ? c.y : c.x; if (c.v) c.y = p; else c.x = p; place(k);
      if (p === old) return; moves++; sfx('step');
      if (k === 0 && c.x === N - 2) {
        done = true; els[0].classList.add('go'); api.track('parked', 1); api.track('moves', moves); api.track('least', best);
        api.say('Freie Fahrt!'); timers.push(setTimeout(() => api.win(hints || moves > best * 2 + 1 ? (moves > best * 4 + 3 ? 1 : 2) : 3), 1300));
      }
    }
    lot.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.pk-car'); if (!b || done || drag) return; e.preventDefault();
      const k = Number(b.dataset.k), c = cars[k]; b.classList.remove('hint');
      drag = { k, id: e.pointerId, s: c.v ? e.clientY : e.clientX, p0: c.v ? c.y : c.x, p: c.v ? c.y : c.x, r: range(cars, N, k) }; b.classList.add('drag');
      try { lot.setPointerCapture(e.pointerId); } catch { /* egal */ }
    });
    lot.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return; const c = cars[drag.k];
      const raw = drag.p0 + ((c.v ? e.clientY : e.clientX) - drag.s) / cell(); drag.p = Math.max(drag.r[0], Math.min(drag.r[1], raw)); place(drag.k, drag.p);
    });
    const up = (e) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; els[d.k].classList.remove('drag'); setPos(d.k, Math.round(d.p)); };
    lot.addEventListener('pointerup', up); lot.addEventListener('pointercancel', up);
    // Fernbedienung: OK wählt ein Auto, Pfeile schieben es, OK lässt es wieder los
    lot.addEventListener('keydown', (e) => {
      const b = e.target.closest('.pk-car'); if (!b || done) return; const k = Number(b.dataset.k);
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); sel = sel === k ? -1 : k; els.forEach((x, j) => x.classList.toggle('sel', j === sel)); sfx('click'); return; }
      const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (sel !== k || !d) return;
      e.preventDefault(); e.stopPropagation(); const c = cars[k]; if (c.v !== /Up|Down/.test(e.key)) return;
      const p = (c.v ? c.y : c.x) + d, [lo, hi] = range(cars, N, k); if (p >= lo && p <= hi) setPos(k, p); else sfx('bump');
    });
    stage.querySelector('.pk-tools').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pk]'); if (!b || done) return; sfx('click');
      if (b.dataset.pk === 'again') return api.restart();
      const way = solve(cars, N); if (!way || !way.length) return; hints++; api.track('hints', 1);
      const [k, p] = way[0], c = cars[k], d = p - (c.v ? c.y : c.x), x = els[k]; x.dataset.dir = c.v ? (d > 0 ? '⬇️' : '⬆️') : d > 0 ? '➡️' : '⬅️';
      x.classList.remove('hint'); void x.offsetWidth; x.classList.add('hint'); timers.push(setTimeout(() => x.classList.remove('hint'), 4000)); api.say('Schieb das Auto, das leuchtet.');
    });
    const intro = i < 3 ? 'Das rote Auto möchte nach Hause, zur Fahne. Schieb die anderen Autos aus dem Weg. Jedes Auto fährt nur vor und zurück.' : 'Hilf dem roten Auto raus.';
    api.say(intro); if (tv) setTimeout(() => els[0].focus(), 50);
    return { destroy() { timers.forEach(clearTimeout); }, repeat() { api.say(intro); }, _solve: () => solve(cars, N), _cars: cars, _cell: cell };
  }

  GameKit.register({
    id: 'parken', title: 'Rausfahren', emoji: '🚗', color: '#d9534f', learning: true,
    short: 'Autos verschieben, bis das rote rauskommt', about: 'Schieb die Autos zur Seite, damit das rote Auto rausfahren kann.',
    cover: svgCover(`<rect x="40" y="12" width="240" height="156" rx="18" fill="#7b8494"/><path d="M40 92 H280" stroke="#fff" stroke-width="3" stroke-dasharray="10 9" opacity=".6"/><svg x="56" y="54" width="124" height="62" viewBox="0 0 200 100">${carSvg(2, COL[0]).replace(/<\/?svg[^>]*>/g, '')}</svg><svg x="192" y="22" width="58" height="116" viewBox="0 0 100 200">${carSvg(2, COL[1], true).replace(/<\/?svg[^>]*>/g, '')}</svg>`),
    worlds: [
      { name: 'Kleiner Parkplatz', emoji: '🅿️', levels: 8, desc: 'Ein paar Autos stehen im Weg.' },
      { name: 'Großer Parkplatz', emoji: '🚙', levels: 8, desc: 'Überlege erst, dann schiebe.' },
      { name: 'Verkehrschaos', emoji: '🚦', levels: 8, desc: 'Nur für geduldige Tüftler.' },
    ],
    play,
    insights(a) { return a.m.parked ? [`🚗 ${a.m.parked} Mal rausgefahren, ${a.m.moves} Züge (kürzester Weg: ${a.m.least})${a.m.hints ? `, ${a.m.hints} Mal Hilfe` : ''}`] : []; },
    _levels: LEVELS, _parse: parse, _solve: solve,
  });
})();
