/* Merk-Zug – Arbeitsgedächtnis: Tiere im Zug merken, Reihenfolge (vorwärts/rückwärts),
 * wer ist ausgestiegen, wer saß im roten Wagen. Die Länge passt sich an: richtig → ein Wagen mehr. */
'use strict';

(() => {
  // nur Tiere, die es als Kenney-Bild gibt (siehe ani() in kit.js)
  const ANIMALS = [
    ['🐶', 'Hund'], ['🐰', 'Hase'], ['🐻', 'Bär'], ['🐼', 'Panda'], ['🐮', 'Kuh'], ['🐷', 'Schwein'], ['🐸', 'Frosch'],
    ['🐵', 'Affe'], ['🐔', 'Huhn'], ['🐧', 'Pinguin'], ['🐘', 'Elefant'], ['🦒', 'Giraffe'], ['🦆', 'Ente'], ['🦓', 'Zebra'],
    ['🐴', 'Pferd'], ['🦉', 'Eule'], ['🐊', 'Krokodil'], ['🦜', 'Papagei'],
  ];
  const COLORS = [['#ff5d73', 'roten'], ['#5b8def', 'blauen'], ['#ffd23f', 'gelben'], ['#2ec4b6', 'grünen'], ['#a66cff', 'lila'], ['#ff9f43', 'orangen']];

  // type: fwd | missing | color | back | mix
  const LV = [];
  for (let k = 0; k < 6; k++) LV.push({ w: 0, type: 'fwd', start: 2 + Math.floor(k / 2), cap: 3 + Math.ceil(k / 2), show: 1200 - k * 40, names: true });
  for (let k = 0; k < 6; k++) LV.push({ w: 1, type: 'missing', start: 3 + Math.floor(k / 2), cap: 4 + Math.ceil(k / 2), show: 1100 - k * 50, names: k < 2 });
  for (let k = 0; k < 6; k++) LV.push({ w: 2, type: 'color', start: 3 + Math.floor(k / 2), cap: 4 + Math.ceil(k / 2), show: 1100 - k * 50, names: k < 2 });
  for (let k = 0; k < 6; k++) LV.push({ w: 3, type: 'back', start: 2 + Math.floor(k / 2), cap: 3 + Math.ceil(k / 2), show: 1150 - k * 40, names: k < 3 });
  for (let k = 0; k < 6; k++) LV.push({ w: 4, type: 'mix', start: 3 + Math.floor(k / 3), cap: 5 + Math.floor(k / 2), show: 900 - k * 40, names: false });
  const ROUNDS = 6;

  function play(stage, li, api) {
    const L = LV[li];
    const first = api.indexInWorld === 0;
    stage.innerHTML = `<div class="merk">
      <div class="g-progress"></div>
      <div class="merk-scene"><div class="merk-rail"><div class="merk-train"></div></div><div class="merk-tunnel"><i></i></div></div>
      <div class="merk-q"></div>
      <div class="merk-pool g-choices"></div>
      <div class="eule-start merk-start"><button class="btn big primary">▶ Los geht's</button></div>
    </div>`;
    const trainEl = stage.querySelector('.merk-train'), tunnel = stage.querySelector('.merk-tunnel'), rail = stage.querySelector('.merk-rail');
    const scene = stage.querySelector('.merk-scene');
    /** Zug und Tunnel so groß wie möglich, aber immer ganz im Bild. */
    function fit() {
      const w = scene.clientWidth, h = scene.clientHeight, wag = trainEl.querySelectorAll('.wagon').length; if (!w || !h) return;
      const tz = Math.max(0.6, Math.min(2.2, h * 0.8 / 150, w * 0.42 / 260));
      scene.style.setProperty('--tz', tz); scene.style.setProperty('--cut', 151 * tz + 'px');
      scene.style.setProperty('--z', Math.min(1.9, (w - 24) / (112 + wag * 92), h * 0.6 / 100, tz * 1.05));
    }
    const ro = new ResizeObserver(fit); ro.observe(scene);
    const setTunnel = (on) => { tunnel.classList.toggle('on', on); rail.classList.toggle('cut', on); };
    const qEl = stage.querySelector('.merk-q'), poolEl = stage.querySelector('.merk-pool'), prog = stage.querySelector('.g-progress');
    const startEl = stage.querySelector('.merk-start');
    let n = L.start, round = 0, correct = 0, dead = false, timers = [], stops = [], phase = 'idle', lastSay = '';
    const marks = [];
    const at = (fn, ms) => timers.push(setTimeout(() => { if (!dead) fn(); }, ms));
    /** Weiter, sobald alles ausgesprochen ist: Die Namen der Tiere dürfen nicht abgeschnitten werden. */
    const calm = (fn, ms) => { stops.push(Speech.whenQuiet(() => { if (!dead) fn(); }, ms)); };
    const say = (t) => { lastSay = t; api.say(t); };
    const drawProg = () => { prog.innerHTML = Array.from({ length: ROUNDS }, (_, k) => `<i class="${marks[k] || ''} ${k === round ? 'now' : ''}"></i>`).join(''); };

    const INTRO = {
      fwd: 'Ein Zug kommt angefahren. Schau dir genau an, welche Tiere drin sitzen. Dann fährt der Zug in den Tunnel. Danach tippst du die Tiere in der richtigen Reihenfolge an – das vorderste zuerst.',
      missing: 'Merk dir alle Tiere im Zug. Im Tunnel steigt ein Tier aus. Wenn der Zug wieder rauskommt, tippst du auf das Tier, das fehlt.',
      color: 'Jeder Wagen hat eine andere Farbe. Merk dir, welches Tier in welchem Wagen sitzt. Danach frage ich dich nach einer Farbe.',
      back: 'Jetzt wird es knifflig: Merk dir die Tiere. Danach tippst du sie rückwärts an – das letzte Tier zuerst, das vorderste zum Schluss.',
      mix: 'Profi-Zug! Ich sage dir erst danach, was du machen sollst. Merk dir alles ganz genau: welche Tiere, welche Farbe, welche Reihenfolge.',
    };
    const typeOf = () => (L.type === 'mix' ? pick(['fwd', 'missing', 'color', 'back']) : L.type);

    function wagons(list, { hide = false, empty = false } = {}) {
      return `<span class="loco" aria-label="Lok"><i class="lo-chim"></i><i class="lo-cab"></i><i class="lo-body"></i><i class="lo-w w1"></i><i class="lo-w w2"></i><i class="lo-smoke"></i></span>` + list.map((a, k) => `<span class="wagon" style="--wc:${COLORS[k % COLORS.length][0]}" data-k="${k}">
        <b>${empty ? '' : hide ? '❓' : ani(a[0])}</b></span>`).join('');
    }
    function startRound() {
      if (round >= ROUNDS) return finish();
      drawProg(); phase = 'show'; poolEl.innerHTML = ''; qEl.textContent = '';
      const type = typeOf();
      const train = shuffle(ANIMALS).slice(0, n);
      trainEl.innerHTML = wagons(train, { empty: true }); fit();
      trainEl.classList.remove('drive', 'gone'); void trainEl.offsetWidth; trainEl.classList.add('drive');
      setTunnel(false);
      if (round === 0 || first) say(round === 0 ? 'Schau genau!' : '');
      const step = L.show;
      const board = (k) => {
        if (k === train.length) return calm(() => hideTrain(type, train), 900);
        trainEl.querySelector(`[data-k="${k}"] b`).innerHTML = ani(train[k][0]);
        sfx('step'); if (L.names) api.say(train[k][1]);
        calm(() => board(k + 1), step);
      };
      calm(() => board(0), 700);
    }
    function hideTrain(type, train) {
      setTunnel(true); at(() => { trainEl.classList.add('gone'); sfx('click'); }, 450);
      at(() => ask(type, train), 2000);
    }
    function ask(type, train) {
      phase = 'ask';
      setTunnel(false); trainEl.classList.remove('gone');
      if (type === 'fwd' || type === 'back') {
        trainEl.innerHTML = wagons(train, { empty: true }); fit();
        const extra = shuffle(ANIMALS.filter((a) => !train.includes(a))).slice(0, Math.min(3, 1 + Math.floor(n / 2)));
        const opts = shuffle([...train, ...extra]);
        const want = type === 'back' ? [...train].reverse() : train;
        let pos = 0;
        say(type === 'back' ? 'Und jetzt rückwärts! Welches Tier saß ganz hinten?' : 'Welche Tiere saßen im Zug? Fang vorne an, bei der Lok.');
        qEl.innerHTML = type === 'back' ? '⬅️ 🔁' : '🚂 ➡️';
        poolEl.innerHTML = opts.map((a, k) => `<button class="g-choice" data-o="${k}" aria-label="${a[1]}">${ani(a[0])}</button>`).join('');
        poolEl.onclick = (e) => {
          const b = e.target.closest('[data-o]'); if (!b || b.disabled || phase !== 'ask') return;
          const a = opts[b.dataset.o];
          if (a === want[pos]) {
            const slot = type === 'back' ? train.length - 1 - pos : pos;
            trainEl.querySelector(`[data-k="${slot}"] b`).innerHTML = ani(a[0]);
            b.disabled = true; b.classList.add('used'); sfx('click'); pos++;
            if (pos === want.length) result(true, type);
          } else {
            b.classList.add('wrong'); phase = 'reveal';
            trainEl.innerHTML = wagons(train); fit(); result(false, type);
          }
        };
      } else if (type === 'missing') {
        const gone = pick(train); const rest = train.filter((a) => a !== gone);
        trainEl.innerHTML = wagons(rest); fit();
        const opts = shuffle([gone, ...shuffle(ANIMALS.filter((a) => !train.includes(a))).slice(0, 2), ...shuffle(rest).slice(0, 1)]);
        say('Ein Tier ist ausgestiegen. Wer fehlt?');
        qEl.innerHTML = '🚪 ❓';
        choose(opts, gone, () => { trainEl.innerHTML = wagons(train); fit(); }, type);
      } else {
        const k = rnd(train.length); const target = train[k];
        trainEl.innerHTML = wagons(train, { hide: true }); fit();
        trainEl.querySelector(`[data-k="${k}"]`).classList.add('ask');
        const opts = shuffle([target, ...shuffle(train.filter((a) => a !== target)).slice(0, 2), ...shuffle(ANIMALS.filter((a) => !train.includes(a))).slice(0, 1)]);
        say(`Welches Tier saß im ${COLORS[k % COLORS.length][1]} Wagen?`);
        qEl.innerHTML = `<span class="wagon mini" style="--wc:${COLORS[k % COLORS.length][0]}"><b>❓</b></span>`;
        choose(opts, target, () => { trainEl.innerHTML = wagons(train); fit(); }, type);
      }
    }
    function choose(opts, right, reveal, type) {
      poolEl.innerHTML = opts.map((a, k) => `<button class="g-choice" data-o="${k}" aria-label="${a[1]}">${ani(a[0])}</button>`).join('');
      poolEl.onclick = (e) => {
        const b = e.target.closest('[data-o]'); if (!b || phase !== 'ask') return;
        phase = 'reveal'; reveal();
        if (opts[b.dataset.o] === right) { b.classList.add('right'); result(true, type); }
        else { b.classList.add('wrong'); poolEl.querySelector(`[data-o="${opts.indexOf(right)}"]`).classList.add('right'); result(false, type); }
      };
      if (document.documentElement.classList.contains('tv')) setTimeout(() => poolEl.querySelector('button').focus(), 50);
    }
    function result(ok, type) {
      phase = 'reveal'; api.track('rounds', 1);
      if (ok) {
        correct++; api.track('correct', 1); marks[round] = 'ok'; sfx('good');
        if (type === 'fwd') api.track('maxSpan', n);
        if (type === 'back') api.track('maxBack', n);
        say(pick(['Richtig!', 'Super gemerkt!', 'Genau!']) + (n < L.cap ? ' Jetzt kommt ein Wagen mehr.' : ''));
        n = Math.min(L.cap, n + 1);
      } else {
        marks[round] = 'miss'; sfx('bad');
        say('Schau, so war es richtig. ' + (n > 2 ? 'Wir machen den Zug ein bisschen kürzer.' : 'Nochmal!'));
        n = Math.max(2, n - 1);
      }
      round++; drawProg();
      calm(startRound, ok ? 1800 : 3200);
    }
    function finish() {
      poolEl.innerHTML = ''; qEl.textContent = '';
      if (correct < 3) {
        say('Merken ist anstrengend! Probier es gleich nochmal.');
        startEl.hidden = false; const b = startEl.querySelector('button'); b.textContent = '🔁 Nochmal'; b.onclick = () => api.restart();
        return;
      }
      api.win(correct === ROUNDS ? 3 : correct >= 4 ? 2 : 1);
    }

    startEl.querySelector('button').addEventListener('click', () => { startEl.hidden = true; Speech.stop(); sfx('click'); startRound(); });
    const intro = INTRO[L.type] + ' Tippe auf Los, wenn du bereit bist.';
    say(intro);
    Speech.preload(['Schau genau!', ...(L.names ? ANIMALS.map((a) => a[1]) : [])]);
    api.setHint(L.type === 'back' ? '🔁 rückwärts: das letzte Tier zuerst' : '👀 gut merken');
    drawProg();
    setTimeout(() => startEl.querySelector('button').focus(), 50);
    return {
      destroy() { dead = true; ro.disconnect(); timers.forEach(clearTimeout); stops.forEach((f) => f()); },
      repeat() { api.say(phase === 'idle' ? intro : lastSay || INTRO[L.type]); },
    };
  }

  GameKit.register({
    id: 'merkzug', title: 'Merk-Zug', emoji: '🚂', color: '#ff7a59', learning: true,
    short: 'Tiere im Zug merken – vorwärts, rückwärts, nach Farben',
    about: 'Ein Zug voller Tiere fährt in den Tunnel. Merk dir genau, wer drin sitzt!',
    worlds: [
      { name: 'Kleiner Zug', emoji: '🚃', levels: 6, desc: 'Tiere in der richtigen Reihenfolge antippen.' },
      { name: 'Wer ist ausgestiegen?', emoji: '🚪', levels: 6, desc: 'Ein Tier fehlt – welches?' },
      { name: 'Farbwagen', emoji: '🎨', levels: 6, desc: 'Wer saß im roten, im blauen, im gelben Wagen?' },
      { name: 'Rückwärts', emoji: '🔁', levels: 6, desc: 'Das letzte Tier zuerst – richtig schwer!' },
      { name: 'Profi-Zug', emoji: '🏆', levels: 6, desc: 'Alles gemischt, schneller, ohne Ansagen.' },
    ],
    play,
    insights(a, b, trend) {
      const out = [];
      if (a.m.maxSpan) out.push(`Merk-Spanne vorwärts: ${a.m.maxSpan} Tiere ${trend(a.m.maxSpan, b.m.maxSpan || null)}`);
      if (a.m.maxBack) out.push(`Rückwärts: ${a.m.maxBack} Tiere ${trend(a.m.maxBack, b.m.maxBack || null)}`);
      if (a.m.rounds) {
        const r = (x) => (x.m.rounds ? Math.round(100 * (x.m.correct || 0) / x.m.rounds) : null);
        out.push(`Richtig gemerkt: ${r(a)} % der Runden ${trend(r(a), r(b), { fmt: (v) => v + ' %' })}`);
      }
      return out;
    },
    _levels: LV,
  });
})();
