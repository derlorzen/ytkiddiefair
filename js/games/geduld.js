/* Kinderkino – Spiele für Geduld: Ampel-Dino (laufen und stillhalten), Leise Schnecke (langsam sein gewinnt). */
'use strict';

/* ================================================================
 * Ampel-Dino: gedrückt halten = laufen, loslassen = stehen
 * ================================================================ */
(() => {
  const DINO = MemoryBilder.DINOS[7].a;   // Parasaurolophus
  const STOP = ['🐻', '🐷', '🐰', '🐵', '🐮'], GO = '🐸';
  // Welt 0: Ampel, 1: verkehrt herum, 2: Tiere. run = Laufzeit in s, red = [min, max] Stehzeit, green = [min, max], grace = Reaktionszeit in ms
  const cfg = (i) => { const w = Math.floor(i / 6), k = i % 6; return { w, run: 7 + k * 1.2, red: [1.6 + k * 0.35, 2.6 + k * 0.7], green: [Math.max(1.3, 2.8 - k * 0.25), Math.max(2.2, 4.4 - k * 0.35)], grace: Math.max(550, 1050 - k * 60 - w * 60) }; };

  function play(stage, i, api) {
    const C = cfg(i); let x = 0, go = false, hold = false, dead = false, done = false, slips = 0, stun = 0, last = 0, raf = 0, since = 0, until = 0, was = '';
    const R = ([a, b]) => (a + Math.random() * (b - a)) * 1000;
    stage.innerHTML = `<div class="am"><div class="am-sign ${C.w === 2 ? 'tier' : ''}">${C.w === 2 ? '<span class="am-tier"></span>' : `<i class="r"></i><i class="g"></i>`}</div>
        <div class="am-field"><div class="am-bg"></div><div class="am-home">🏡</div><div class="am-dino">${DINO}</div></div>
        <button class="am-btn" aria-label="Laufen: gedrückt halten"><span>🐾</span></button></div>`;
    const sign = stage.querySelector('.am-sign'), dino = stage.querySelector('.am-dino'), bg = stage.querySelector('.am-bg'), btn = stage.querySelector('.am-btn'), root = stage.querySelector('.am');
    const rule = ['Bei Grün darfst du laufen, bei Rot bleibst du stehen.', 'Achtung, verkehrte Welt! Bei Rot läufst du, bei Grün bleibst du stehen.', 'Lauf nur, wenn du den Frosch siehst. Bei allen anderen Tieren bleibst du stehen.'][C.w];
    const stopSay = ['Rot heißt stehen bleiben.', 'Verkehrte Welt! Bei Grün stehen bleiben.', 'Das war nicht der Frosch. Stehen bleiben.'][C.w];
    function set(on, t) {
      go = on; since = t; until = t + R(on ? C.green : C.red);
      if (C.w === 2) { let e = GO; if (!on) do e = pick(STOP); while (e === was); was = e; sign.querySelector('.am-tier').innerHTML = ani(e); sign.classList.remove('pop'); void sign.offsetWidth; sign.classList.add('pop'); }
      else { const green = C.w === 1 ? !on : on; sign.classList.toggle('green', green); sign.classList.toggle('red', !green); }
      sfx(on ? 'coin' : 'click');
    }
    const draw = (moving) => { dino.style.left = `calc(${x * 100}% - ${x} * var(--dw))`; bg.style.backgroundPositionX = `${-x * 260}px`; dino.classList.toggle('walk', moving); };
    const rel = () => { hold = false; btn.classList.remove('down'); };
    function frame(t) {
      if (dead || done) return; raf = requestAnimationFrame(frame);
      const dt = Math.min(60, t - (last || t)); last = t; if (!since) return set(true, t + 0);
      if (t > until) set(!go, t);
      const moving = hold && t > stun;
      if (moving && !go && t - since > C.grace) {   // zu spät angehalten: kleiner Schreck, ein Stück zurück
        slips++; stun = t + 900; x = Math.max(0, x - 0.09); rel(); sfx('bump'); dino.classList.remove('oops'); void dino.offsetWidth; dino.classList.add('oops'); api.track('slips', 1);
        if (slips < 3 || slips % 3 === 0) api.say(stopSay);
      } else if (moving) x = Math.min(1, x + dt / 1000 / C.run);
      draw(moving && t > stun);
      if (x >= 1) { done = true; rel(); draw(false); dino.classList.add('yay'); api.track('walks', 1); api.say('Geschafft! Du hast gut aufgepasst.'); setTimeout(() => { if (!dead) api.win(slips === 0 ? 3 : slips <= 2 ? 2 : 1); }, 1500); }
    }
    root.addEventListener('pointerdown', (e) => { e.preventDefault(); hold = true; btn.classList.add('down'); });
    ['pointerup', 'pointercancel'].forEach((n) => addEventListener(n, rel)); addEventListener('blur', rel);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) { hold = true; btn.classList.add('down'); } } });
    btn.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rel(); } });
    const intro = rule + ' Halte den Finger gedrückt zum Laufen. Lass los zum Stehen.';
    api.say(i % 6 ? rule : intro); draw(false);
    if (C.w === 2) sign.querySelector('.am-tier').innerHTML = ani(was = pick(STOP)); else sign.classList.add(C.w === 1 ? 'green' : 'red');   // vor dem Start: stehen
    // erst erklären, dann losgehen
    const t0 = setTimeout(() => { raf = requestAnimationFrame(frame); }, i % 6 ? 2200 : 4500);
    if (document.documentElement.classList.contains('tv')) setTimeout(() => btn.focus(), 50);
    return { destroy() { dead = true; clearTimeout(t0); cancelAnimationFrame(raf); ['pointerup', 'pointercancel'].forEach((n) => removeEventListener(n, rel)); removeEventListener('blur', rel); }, repeat() { api.say(intro); }, get _s() { return { x, go, hold, slips, done, on: !!since }; } };
  }

  GameKit.register({
    id: 'ampel', title: 'Ampel-Dino', emoji: '🚦', color: '#46b05a', learning: true,
    short: 'Laufen bei Grün, stillhalten bei Rot', about: 'Lauf bei Grün und bleib bei Rot stehen. Bring den Dino nach Hause.',
    cover: svgCover(`<rect x="34" y="14" width="66" height="140" rx="20" fill="#3a3350"/><circle cx="67" cy="50" r="23" fill="#ff5a4f"/><circle cx="67" cy="116" r="23" fill="#4fd36c"/><path d="M67 154 V178" stroke="#3a3350" stroke-width="12"/>${DINO.replace('<svg viewBox', '<svg x="132" y="16" width="156" height="156" viewBox')}`),
    worlds: [
      { name: 'Rot und Grün', emoji: '🚦', levels: 6, desc: 'Bei Grün laufen, bei Rot stehen.' },
      { name: 'Verkehrte Welt', emoji: '🙃', levels: 6, desc: 'Jetzt ist es andersherum!' },
      { name: 'Nur beim Frosch', emoji: '🐸', levels: 6, desc: 'Lauf nur, wenn du den Frosch siehst.' },
    ],
    play,
    insights(a, b, trend) { const r = (x) => (x.m.walks ? Math.round(10 * (x.m.slips || 0) / x.m.walks) / 10 : null); return a.m.walks ? [`🚦 ${a.m.walks} Wege geschafft, je Weg ${String(r(a)).replace('.', ',')} Mal zu spät angehalten ${trend(r(a), r(b), { higherIsBetter: false, fmt: (v) => String(v).replace('.', ',') })}`] : []; },
  });
})();

/* ================================================================
 * Leise Schnecke: langsam den Weg entlang; wer hetzt, bei dem versteckt sie sich
 * ================================================================ */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  // rows = Bahnen des Weges, sec = Dauer in ruhigem Tempo, lead = wie weit der Finger voraus sein darf (Anteil der Wegstrecke je Sekunde)
  const cfg = (i) => ({ w: Math.floor(i / 6), rows: 2 + Math.min(3, Math.floor((i % 6) / 2) + (i > 11 ? 1 : 0)), sec: 14 + i * 2, wave: [0, 0.16, 0.28][Math.floor(i / 6)] });
  const SNAIL = `<g class="sn-body"><path d="M-30 20 H26 Q44 20 44 2 Q44 -12 36 -14" fill="none" stroke="#f2b880" stroke-width="16" stroke-linecap="round"/><path d="M32 -14 L27 -34 M41 -14 L44 -34" stroke="#f2b880" stroke-width="4" stroke-linecap="round"/><circle cx="27" cy="-35" r="5" fill="#3a3350"/><circle cx="44" cy="-35" r="5" fill="#3a3350"/><path d="M34 0 q6 4 11 -1" fill="none" stroke="#3a3350" stroke-width="2.5" stroke-linecap="round"/></g>
    <g><circle cx="-6" cy="-2" r="25" fill="#c86bd6" stroke="#3a3350" stroke-width="3.5"/><path d="M-6 -2 q0 -9 9 -7 q9 4 6 14 q-6 12 -19 8 q-13 -8 -8 -23 q8 -13 22 -10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/></g>`;

  function play(stage, i, api) {
    const C = cfg(i), rand = seeded(i + 11); let dead = false, done = false, hides = 0, pos = 0, want = 0, hidden = 0, last = 0, raf = 0, drag = null, flip = 1;
    stage.innerHTML = `<div class="sn w${C.w}"><svg class="sn-map" tabindex="0" role="img" aria-label="Weg der Schnecke"></svg></div>`;
    const svg = stage.querySelector('svg'), box = stage.querySelector('.sn'), W = box.clientWidth < 600 ? 620 : 1000, H = Math.max(480, Math.min(W * 2.2, Math.round(W * (box.clientHeight || 600) / (box.clientWidth || 900))));
    // so viele Bahnen, dass sie sich nie berühren
    const rows = Math.max(2, Math.min(H > W * 1.2 ? C.rows + 1 : C.rows, Math.floor((H - 220) / 165) + 1));
    // Schlangenlinie: Bahnen hin und her, je Welt welliger
    const mx = 130, my = 110, gap = (H - 2 * my) / (rows - 1), raw = [], rad = gap / 2;
    for (let r = 0; r < rows; r++) {
      const y = my + r * gap, ph = rand() * 6.28, amp = Math.min(gap * C.wave, (gap - 112) / 2, 52), a = mx + Math.min(rad, 90), b = W - a;
      for (let k = 0; k <= 60; k++) { const t = k / 60, xx = r % 2 ? b - (b - a) * t : a + (b - a) * t; raw.push([xx, y + Math.sin(t * Math.PI * 4 + ph) * amp * Math.sin(Math.PI * t)]); }
      if (r < rows - 1) for (let k = 1; k < 24; k++) { const g = Math.PI * k / 24, dir = r % 2 ? -1 : 1, ex = r % 2 ? a : b; raw.push([ex + dir * Math.sin(g) * Math.min(rad, 90), y + rad - Math.cos(g) * rad]); }
    }
    // gleichmäßige Punkte
    let len = 0; const acc = raw.map((p, k) => (k ? (len += Math.hypot(p[0] - raw[k - 1][0], p[1] - raw[k - 1][1])) : 0));
    const at = (s) => { s = Math.max(0, Math.min(len, s)); let k = 1; while (k < acc.length - 1 && acc[k] < s) k++; const f = (s - acc[k - 1]) / (acc[k] - acc[k - 1] || 1); return [raw[k - 1][0] + (raw[k][0] - raw[k - 1][0]) * f, raw[k - 1][1] + (raw[k][1] - raw[k - 1][1]) * f]; };
    const d = 'M' + raw.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L'), speed = len / C.sec, LEAD = 105;
    const buds = Array.from({ length: 5 }, (_, k) => len * (k + 1) / 6);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `<path d="${d}" class="sn-edge"/><path d="${d}" class="sn-way"/><path d="${d}" class="sn-slime" stroke-dasharray="0 ${len + 50}"/>
      ${buds.map((s) => { const [x, y] = at(s); return `<text class="sn-bud" x="${x}" y="${y - 58}" font-size="46" text-anchor="middle">${C.w === 2 ? '☁️' : '🌱'}</text>`; }).join('')}
      <text x="${at(len)[0]}" y="${at(len)[1] + 18}" font-size="78" text-anchor="middle">🍓</text><g class="sn-snail"><circle r="78" fill="transparent"/><g class="sn-in">${SNAIL}</g></g>`;
    const snail = svg.querySelector('.sn-snail'), inner = svg.querySelector('.sn-in'), slime = svg.querySelector('.sn-slime'), bud = [...svg.querySelectorAll('.sn-bud')];
    const draw = () => { const [x, y] = at(pos), [x2] = at(pos + 14); if (Math.abs(x2 - x) > 2) flip = x2 > x ? 1 : -1; snail.setAttribute('transform', `translate(${x.toFixed(1)} ${(y - 14).toFixed(1)})`); inner.setAttribute('transform', `scale(${1.5 * flip} 1.5)`); slime.setAttribute('stroke-dasharray', `${pos.toFixed(1)} ${len + 50}`); };
    const SLOW = ['Huch! Zu schnell. Warte, bis sie wieder rausschaut.', 'Ganz langsam. Die Schnecke hat Zeit.', 'Langsam und leise.'];
    function hide(t) { hides++; hidden = t + 2200; drag = null; want = pos; snail.classList.add('hide'); sfx('bump'); api.track('hides', 1); api.say(SLOW[(hides - 1) % SLOW.length]); }
    function frame(t) {
      if (dead || done) return; raf = requestAnimationFrame(frame);
      const dt = Math.min(60, t - (last || t)); last = t;
      if (hidden) { if (t < hidden) return; hidden = 0; snail.classList.remove('hide'); }
      if (want - pos > LEAD) return hide(t);
      const old = pos; pos = Math.min(want, pos + speed * dt / 1000); snail.classList.toggle('walk', pos > old);
      buds.forEach((s, k) => { if (old < s && pos >= s) { bud[k].textContent = C.w === 2 ? '⭐' : pick(['🌸', '🌼', '🌷', '🌻']); bud[k].classList.add('open'); sfx('coin'); } });
      draw();
      if (pos >= len - 6) { done = true; api.track('trips', 1); snail.classList.remove('walk'); api.say('Lecker, eine Erdbeere! Du warst wunderbar geduldig.'); setTimeout(() => { if (!dead) api.win(hides <= 1 ? 3 : hides <= 4 ? 2 : 1); }, 2300); }
    }
    const pt = (e) => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [q.x, q.y]; };
    svg.addEventListener('pointerdown', (e) => {
      if (done || hidden || drag != null) return; e.preventDefault(); const [x, y] = pt(e), [sx, sy] = at(pos);
      if (Math.hypot(x - sx, y - sy) > 130) return api.say('Leg den Finger auf die Schnecke.');
      drag = e.pointerId; try { svg.setPointerCapture(e.pointerId); } catch { /* egal */ }
    });
    svg.addEventListener('pointermove', (e) => {
      if (drag !== e.pointerId || hidden) return; const [x, y] = pt(e); let b = want, bd = 150;   // nächster Wegpunkt nach vorn, nicht über Bahnen springen
      for (let s = pos; s <= Math.min(len, pos + 260); s += 8) { const [a, c] = at(s), q = Math.hypot(a - x, c - y); if (q < bd) { bd = q; b = s; } }
      if (len - b < 9) b = len; want = Math.max(pos, b);
    });
    const up = (e) => { if (drag === e.pointerId) { drag = null; want = Math.min(want, pos + 20); } };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    // Fernbedienung: jeder Druck ein kleines Stück, wer hämmert, erschreckt sie
    svg.addEventListener('keydown', (e) => { if (done || hidden || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); e.stopPropagation(); want = Math.min(len, want + 42); });
    const intro = 'Leg den Finger auf die Schnecke und führe sie ganz langsam zur Erdbeere. Wenn du zu schnell bist, versteckt sie sich.';
    api.say(i % 6 ? 'Ganz langsam zur Erdbeere.' : intro); draw(); raf = requestAnimationFrame(frame);
    if (document.documentElement.classList.contains('tv')) setTimeout(() => svg.focus(), 50);
    return { destroy() { dead = true; cancelAnimationFrame(raf); }, repeat() { api.say(intro); }, _at: at, get _s() { return { pos, len, speed, hides, hidden: !!hidden, done }; } };
  }

  GameKit.register({
    id: 'schnecke', title: 'Leise Schnecke', emoji: '🐌', color: '#b56bd0', learning: true, music: 'ruhe',
    short: 'Hier gewinnt, wer langsam ist', about: 'Führe die Schnecke ganz langsam zur Erdbeere. Hier gewinnt, wer langsam ist.',
    cover: svgCover(`<path d="M20 138 Q90 96 160 138 T300 134" fill="none" stroke="#f3dfae" stroke-width="34" stroke-linecap="round"/><g transform="translate(140 92) scale(1.9)">${SNAIL}</g><text x="276" y="142" font-size="44" text-anchor="middle">🍓</text>`),
    worlds: [
      { name: 'Auf der Wiese', emoji: '🌿', levels: 6, desc: 'Ein ruhiger Weg.' },
      { name: 'Über die Hügel', emoji: '⛰️', levels: 6, desc: 'Der Weg wird welliger.' },
      { name: 'Unter den Sternen', emoji: '🌙', levels: 6, desc: 'Ein langer, leiser Weg in der Nacht.' },
    ],
    play,
    insights(a, b, trend) { const r = (x) => (x.m.trips ? Math.round(10 * (x.m.hides || 0) / x.m.trips) / 10 : null); return a.m.trips ? [`🐌 ${a.m.trips} Wege in Ruhe geschafft, je Weg ${String(r(a)).replace('.', ',')} Mal zu schnell ${trend(r(a), r(b), { higherIsBetter: false, fmt: (v) => String(v).replace('.', ',') })}`] : []; },
  });
})();
