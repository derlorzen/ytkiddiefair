/* Kinderkino – Was hilft dem Dino? Gefühle erkennen, Hilfe aussuchen, Beruhigen selbst ausprobieren. */
'use strict';

(() => {
  const INK = '#3a3350';
  /* ---------- Dino-Gesichter ---------- */
  const eyes = (l, r = l) => l(84) + r(136);
  const ball = (px = 0, py = 0, s = 15, q = 7) => (x) => `<circle cx="${x}" cy="82" r="${s}" fill="#fff"/><circle cx="${x + px}" cy="${82 + py}" r="${q}" fill="${INK}" stroke="none"/><circle cx="${x + px + 2.5}" cy="${79 + py}" r="2.5" fill="#fff" stroke="none"/>`;
  const line = (d, w = 5) => `<path d="${d}" fill="none" stroke-width="${w}"/>`;
  const arc = (up) => (x) => line(`M${x - 13} ${up ? 87 : 80} Q${x} ${up ? 70 : 94} ${x + 13} ${up ? 87 : 80}`);
  const mouth = (d, f = 'none') => `<path d="${d}" fill="${f}" stroke-width="4.5"/>`;
  const tear = '<path d="M66 100 q-12 18 0 24 q12 -6 0 -24 Z" fill="#6ec6ff" stroke-width="3"/>';
  const FACE = {
    froh: ['#74cf72', eyes(ball(0, -1)) + mouth('M78 124 Q110 160 142 124 Z', '#a5324a')],
    wut: ['#f0705d', line('M62 56 L98 70 M158 56 L122 70', 7) + eyes(ball(0, 2, 13, 6)) + mouth('M82 142 Q110 120 138 142') + '<g class="gf-puff" fill="#fff" stroke="#c9c4d6" stroke-width="2.5"><circle cx="30" cy="62" r="11"/><circle cx="16" cy="46" r="7"/><circle cx="190" cy="62" r="11"/><circle cx="204" cy="46" r="7"/></g>'],
    traurig: ['#7fb4e8', line('M66 66 L96 56 M154 66 L124 56', 6) + eyes(ball(0, 5)) + mouth('M88 142 Q110 124 132 142') + tear],
    angst: ['#c3a4ea', line('M66 58 L94 50 M154 58 L126 50', 5) + eyes(ball(0, 0, 18, 5)) + mouth('M82 136 q9 -12 18 0 t18 0 t18 0')],
    muede: ['#a9b7c9', eyes(arc(false)) + mouth('M98 128 a12 15 0 1 0 24 0 a12 15 0 1 0 -24 0 Z', '#a5324a') + '<g font-family="sans-serif" font-weight="900" stroke="none" fill="#5b6b8c"><text x="170" y="42" font-size="30">z</text><text x="190" y="24" font-size="22">z</text></g>'],
    ueberrascht: ['#f7c948', line('M68 48 Q84 40 98 48 M122 48 Q136 40 152 48') + eyes(ball(0, 0, 18, 8)) + mouth('M96 134 a14 17 0 1 0 28 0 a14 17 0 1 0 -28 0 Z', '#a5324a')],
    ruhig: ['#79d2b4', eyes(arc(true)) + mouth('M90 128 Q110 142 130 128')],
  };
  const NAME = { froh: 'fröhlich', wut: 'wütend', traurig: 'traurig', angst: 'ängstlich', muede: 'müde', ueberrascht: 'überrascht', ruhig: 'ganz ruhig' };
  const inner = (f) => `<g stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="M74 34 L84 8 L98 28 L110 2 L122 28 L136 8 L146 34 Z" fill="#ffb74d"/><path d="M110 24 C164 24 180 60 178 96 C192 110 186 152 160 162 C136 174 84 174 60 162 C34 152 28 110 42 96 C40 60 56 24 110 24 Z" fill="${FACE[f][0]}"/><g fill="${INK}" stroke="none" opacity=".55"><circle cx="102" cy="108" r="3"/><circle cx="118" cy="108" r="3"/></g>${FACE[f][1]}</g>`;
  const face = (f) => `<svg viewBox="0 0 220 176" class="gf-svg" aria-hidden="true">${inner(f)}</svg>`;

  /* ---------- Was hilft? [Bild, was passiert] ---------- */
  const HELP = {
    atmen: ['🌬️', 'Er atmet tief ein und langsam aus. Das macht ihn ruhiger.'], kuscheln: ['🤗', 'Kuscheln tut gut.'], reden: ['💬', 'Er erzählt, was los ist. Danach ist es leichter.'],
    trinken: ['🥤', 'Ein Schluck Wasser und kurz durchatmen. Das hilft.'], trost: ['🧸', 'Das Kuscheltier tröstet ihn.'], bett: ['🛏️', 'Ausruhen. Genau das braucht er jetzt.'], licht: ['🔦', 'Ein kleines Licht, und schon ist es nicht mehr so dunkel.'],
    laufen: ['🏃', 'Er rennt eine Runde. Die Wut wird kleiner.'], hilfe: ['🙋', 'Er fragt, ob ihm jemand hilft. Das ist schlau und mutig.'], nochmal: ['🔁', 'Er probiert es in Ruhe noch einmal.'], teilen: ['🤝', 'Sie wechseln sich ab. Jetzt haben beide Spaß.'],
    pflaster: ['🩹', 'Ein Pflaster und ein bisschen Trost. Schon besser.'], malen: ['🖍️', 'Beim Malen vergeht die Zeit ganz schnell.'], sorry: ['💐', 'Er sagt: Es tut mir leid. Das macht es wieder gut.'], musik: ['🎵', 'Leise Musik macht das Warten leichter.'],
  };
  const NOT = {
    hauen: ['👊', 'Hauen tut weh. Dann sind zwei traurig. Was hilft besser?'], schreien: ['📢', 'Schreien macht alle noch lauter. Was hilft besser?'], werfen: ['💥', 'Dann geht etwas kaputt. Was hilft besser?'], verstecken: ['📦', 'Dann merkt niemand, dass er Hilfe braucht. Was hilft besser?'],
    toben: ['🤸', 'Davon wird er noch wacher. Was hilft besser?'], wegnehmen: ['🫳', 'Dann ist der andere traurig. Was hilft besser?'], lachen: ['😝', 'Auslachen macht es schlimmer. Was hilft besser?'],
  };
  // [Gefühl, Bild, Geschichte, zwei gute Ideen, schlechte Ideen]
  const STORY = [
    ['wut', '🧱', 'Der Turm vom Dino ist umgefallen. Er ist wütend.', ['atmen', 'nochmal', 'hilfe'], ['werfen', 'hauen', 'schreien']],
    ['traurig', '🎈', 'Dem Dino ist der Luftballon weggeflogen. Er ist traurig.', ['kuscheln', 'reden', 'trost'], ['schreien', 'hauen', 'verstecken']],
    ['angst', '🌙', 'Es ist dunkel im Zimmer. Der Dino hat Angst.', ['licht', 'kuscheln', 'trost'], ['schreien', 'toben', 'verstecken']],
    ['muede', '🌃', 'Der Dino hat den ganzen Tag gespielt. Er ist müde.', ['bett', 'trost', 'musik'], ['toben', 'schreien', 'werfen']],
    ['wut', '🚂', 'Ein Freund hat die Lokomotive vom Dino genommen. Er ist wütend.', ['teilen', 'reden', 'atmen'], ['hauen', 'wegnehmen', 'schreien']],
    ['traurig', '🩹', 'Der Dino ist hingefallen. Sein Knie tut weh.', ['pflaster', 'kuscheln', 'hilfe'], ['toben', 'verstecken', 'hauen']],
    ['wut', '🎲', 'Der Dino hat beim Spielen verloren. Er ärgert sich.', ['atmen', 'nochmal', 'laufen'], ['werfen', 'schreien', 'hauen']],
    ['angst', '⛈️', 'Draußen donnert es laut. Der Dino erschrickt.', ['kuscheln', 'reden', 'musik'], ['schreien', 'verstecken', 'werfen']],
    ['wut', '🚗', 'Im Auto dauert es sehr lange. Der Dino wird ungeduldig.', ['musik', 'malen', 'reden'], ['schreien', 'werfen', 'hauen']],
    ['traurig', '👋', 'Oma fährt nach Hause. Der Dino ist traurig.', ['kuscheln', 'malen', 'reden'], ['verstecken', 'schreien', 'hauen']],
    ['angst', '🏫', 'Heute ist der erste Tag in einer neuen Gruppe. Der Dino ist aufgeregt.', ['atmen', 'hilfe', 'trost'], ['verstecken', 'schreien', 'hauen']],
    ['wut', '👟', 'Der Schuh geht einfach nicht zu. Der Dino ist wütend.', ['hilfe', 'atmen', 'nochmal'], ['werfen', 'schreien', 'hauen']],
    ['traurig', '🖼️', 'Der Dino hat aus Versehen das Bild von einem Freund zerrissen. Beide sind traurig.', ['sorry', 'reden', 'kuscheln'], ['lachen', 'verstecken', 'schreien']],
    ['wut', '📺', 'Die Zeit am Tablet ist um. Der Dino will noch nicht aufhören.', ['atmen', 'malen', 'laufen'], ['schreien', 'werfen', 'hauen']],
    ['traurig', '🌧️', 'Es regnet. Der Ausflug fällt aus. Der Dino ist enttäuscht.', ['malen', 'kuscheln', 'reden'], ['schreien', 'werfen', 'hauen']],
    ['wut', '🍪', 'Der Freund hat den größeren Keks. Das findet der Dino gemein.', ['reden', 'teilen', 'atmen'], ['wegnehmen', 'hauen', 'schreien']],
  ];
  // Gefühle erkennen: [Gefühl, Bild, Satz]
  const SEE = [['froh', '🎂', 'Der Dino hat Geburtstag.'], ['traurig', '🍦', 'Dem Dino ist das Eis runtergefallen.'], ['wut', '🧱', 'Jemand hat den Turm vom Dino umgeworfen.'], ['angst', '🌩️', 'Es blitzt und donnert ganz laut.'], ['muede', '🌙', 'Es ist spät, und der Dino gähnt.'], ['ueberrascht', '🎁', 'Plötzlich springt etwas aus der Kiste.'],
    ['froh', '🌈', 'Der Dino spielt mit seinem besten Freund.'], ['traurig', '🧸', 'Das Kuscheltier ist verschwunden.'], ['wut', '✋', 'Der Dino wollte weiterspielen, darf aber nicht.'], ['angst', '🕳️', 'Der Dino soll in eine dunkle Höhle gehen.'], ['muede', '🥾', 'Der Dino ist den ganzen Tag gewandert.'], ['ueberrascht', '🐣', 'Aus dem Ei schlüpft auf einmal ein Küken.']];

  const scene = (f, e) => `<div class="gf-scene"><div class="gf-dino">${face(f)}</div><span class="gf-what">${e}</span></div>`;
  // Beides kann stimmen (wer nicht weiterspielen darf, ist wütend oder traurig): nie zusammen zur Auswahl stellen
  const NEAR = { wut: 'traurig', traurig: 'wut', angst: 'ueberrascht', ueberrascht: 'angst' };
  function see(k, n, onlyFace) {
    const [f, e, s] = SEE[k], others = shuffle(Object.keys(NAME).filter((x) => x !== f && x !== 'ruhig' && x !== NEAR[f])).slice(0, n - 1);
    if (onlyFace) return { html: '<div class="gf-scene"><span class="gf-what">🔎</span></div>', say: `Welcher Dino ist ${NAME[f]}?`, choices: shuffle([f, ...others]).map((x) => ({ label: face(x), value: x })), answer: f };
    return { html: `<div class="gf-scene"><span class="gf-what solo">${e}</span></div>`, say: s + ' Wie fühlt er sich?', choices: shuffle([f, ...others]).map((x) => ({ label: face(x), value: x })), answer: f };
  }
  function help(k) {
    const [f, e, s, good, bad] = STORY[k];
    return { say: s + ' Was hilft ihm?', custom(box, ctx) {
      const opts = shuffle([...shuffle(good).slice(0, 2), ...shuffle(bad).slice(0, 2)]); let done = false;
      box.innerHTML = scene(f, e) + `<div class="g-choices gf-opts">${opts.map((o) => `<button class="g-choice" data-o="${o}"><span class="gf-e">${(HELP[o] || NOT[o])[0]}</span></button>`).join('')}</div>`;
      box.querySelector('.gf-opts').onclick = (ev) => {
        const b = ev.target.closest('[data-o]'); if (!b || done || b.disabled) return; const o = b.dataset.o;
        // kein „falsch“: Der Dino sagt, was dann passiert, und man sucht weiter
        if (NOT[o]) { b.disabled = true; b.classList.add('gf-no'); sfx('click'); return ctx.say(NOT[o][1]); }
        done = true; b.classList.add('right'); box.querySelector('.gf-dino').innerHTML = face(f === 'muede' ? 'ruhig' : pick(['froh', 'ruhig'])); sfx('good');
        Speech.sayThen(HELP[o][1], () => { if (box.isConnected) ctx.ok(); });
      };
      if (document.documentElement.classList.contains('tv')) setTimeout(() => box.querySelector('.g-choice')?.focus(), 50);
      return () => { done = true; };
    } };
  }
  /* ---------- Mitmachen ---------- */
  const EX = {
    atmen: { say: 'Atme mit dem Dino. Wenn der Kreis groß wird, atmest du ein. Wenn er klein wird, pustest du langsam aus.', run(box, ok) {
      let n = 0, dead = false, t = 0; box.innerHTML = `<div class="gf-breath"><i></i><div class="gf-dino">${face('wut')}</div></div><div class="gf-dots">${'<b></b>'.repeat(3)}</div>`;
      const c = box.querySelector('.gf-breath'), dots = box.querySelectorAll('.gf-dots b');
      const step = (big) => { if (dead) return; if (!big && n === 3) return ok(); c.classList.toggle('in', !!big); if (n < 3 && t > 0) GameKit.current && say(big ? 'Ein' : 'Und aus'); t++;
        setTimeout(() => { if (dead) return; if (!big) { dots[n].className = 'on'; n++; box.querySelector('.gf-dino').innerHTML = face(['wut', 'ueberrascht', 'ruhig', 'ruhig'][n]); if (n === 3) return ok(); } step(!big); }, 4000); };
      const s0 = setTimeout(() => step(true), 6500); return () => { dead = true; clearTimeout(s0); };
    } },
    zaehlen: { say: 'Zähle langsam mit bis fünf. Tippe erst auf den Stein, wenn er leuchtet.', run(box, ok) {
      let n = 0, lit = false, dead = false, h = 0; box.innerHTML = `<div class="gf-scene"><div class="gf-dino">${face('wut')}</div></div><div class="gf-stones">${[1, 2, 3, 4, 5].map((x) => `<button data-n="${x}">${x}</button>`).join('')}</div>`;
      const st = [...box.querySelectorAll('.gf-stones button')], glow = (ms) => { h = setTimeout(() => { if (!dead) { lit = true; st[n].classList.add('lit'); } }, ms); };
      box.querySelector('.gf-stones').onclick = (e) => { const b = e.target.closest('button'); if (!b || dead) return; if (!lit || b !== st[n]) return n < 5 && !b.classList.contains('on') ? say('Warte, bis er leuchtet.') : null;
        lit = false; b.className = 'on'; n++; sfx('click'); say(['eins', 'zwei', 'drei', 'vier', 'fünf'][n - 1]); if (n === 3) box.querySelector('.gf-dino').innerHTML = face('ueberrascht'); if (n === 5) { box.querySelector('.gf-dino').innerHTML = face('ruhig'); h = setTimeout(ok, 1200); } else glow(1700); };
      glow(4500); return () => { dead = true; clearTimeout(h); };
    } },
    druecken: { say: 'Drück das Kissen ganz fest und halte es, bis der Ring voll ist. Dann lass los und werde ganz weich.', run(box, ok) {
      let n = 0, p = 0, on = false, dead = false, last = 0, raf = 0, wait = false; box.innerHTML = `<div class="gf-scene"><div class="gf-dino">${face('wut')}</div></div><button class="gf-pillow" aria-label="Kissen gedrückt halten"><i></i><span><svg viewBox="0 0 120 90"><path d="M12 12 Q60 24 108 12 Q100 45 108 78 Q60 66 12 78 Q20 45 12 12 Z" fill="#8fb8f5" stroke="#3a3350" stroke-width="4" stroke-linejoin="round"/><path d="M34 34 Q60 40 86 34 M34 56 Q60 50 86 56" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/></svg></span></button><div class="gf-dots">${'<b></b>'.repeat(3)}</div>`;
      const b = box.querySelector('.gf-pillow'), dots = box.querySelectorAll('.gf-dots b');
      const down = (e) => { if (e.type === 'keydown') { if (e.key !== 'Enter' && e.key !== ' ') return; e.stopPropagation(); } e.preventDefault(); if (!wait) { on = true; b.classList.add('down'); } };
      const up = () => { if (wait && on) { wait = false; n++; dots[n - 1].className = 'on'; box.querySelector('.gf-dino').innerHTML = face(['wut', 'ueberrascht', 'ruhig', 'ruhig'][n]); p = 0; if (n === 3) { dead = true; setTimeout(ok, 1200); } } on = false; b.classList.remove('down'); };
      const f = (t) => { if (dead) return; raf = requestAnimationFrame(f); const dt = Math.min(60, t - (last || t)); last = t; if (!wait) p = Math.max(0, Math.min(1, p + (on ? dt / 3000 : -dt / 1500))); b.style.setProperty('--p', p); if (p >= 1 && !wait) { wait = true; sfx('coin'); say('Und loslassen.'); } };
      b.onpointerdown = down; b.onkeydown = down; b.onkeyup = up; b.oncontextmenu = (e) => e.preventDefault(); addEventListener('pointerup', up); addEventListener('pointercancel', up); raf = requestAnimationFrame(f);
      return () => { dead = true; cancelAnimationFrame(raf); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    } },
  };
  const exercise = (k) => ({ say: EX[k].say, custom: (box, ctx) => { let end = false; const stop = EX[k].run(box, () => { if (!end) { end = true; ctx.ok(); } }); return () => { end = true; stop(); }; } });

  function tasks(i) {
    if (i < 6) { const only = i === 2 || i === 5, n = i < 3 ? 3 : 4; const p = shuffle(SEE.map((_, k) => k)), used = new Set(); return p.filter((k) => !used.has(SEE[k][0]) && used.add(SEE[k][0])).slice(0, 5).map((k) => see(k, n, only)); }
    if (i < 14) { const o = ((i - 6) * 2) % 16; return [help(o), help(o + 1), help((o + 6) % 16)]; }
    return [['atmen'], ['zaehlen'], ['druecken'], ['zaehlen', 'druecken', 'atmen']][i - 14].map(exercise);
  }

  GameKit.register({
    id: 'gefuehle', host: '🐰', title: 'Was hilft dem Dino?', emoji: '💚', color: '#5bbf8a', learning: true, music: 'ruhe',
    short: 'Gefühle erkennen und ruhig werden', about: 'Finde heraus, wie es dem Dino geht und was ihm guttut.',
    cover: svgCover(`<svg x="20" y="30" width="136" height="120" viewBox="0 0 220 176">${inner('wut')}</svg><path d="M160 92 h14 m-7 -8 l9 8 l-9 8" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><svg x="180" y="30" width="136" height="120" viewBox="0 0 220 176">${inner('ruhig')}</svg>`),
    worlds: [
      { name: 'Wie geht es ihm?', emoji: '🙂', levels: 6, desc: 'Schau genau: Wie fühlt sich der Dino?' },
      { name: 'Was hilft?', emoji: '💚', levels: 8, desc: 'Such aus, was dem Dino guttut. Oft helfen mehrere Dinge.' },
      { name: 'Mach mit', emoji: '🌬️', levels: 4, desc: 'Atmen, zählen, drücken und loslassen. Das hilft auch dir.' },
    ],
    play: (stage, i, api) => { stage.classList.add('quiz-stage'); return runQuiz(stage, api, tasks(i)); },
    _story: STORY, _help: HELP, _not: NOT, _tasks: tasks,
  });
})();
