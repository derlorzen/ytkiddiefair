/* Ruhe-Ecke – kurze Atemübung mit einem Ballon (beim Pause-Knopf und in der Spiele-Übersicht).
 * Zählt nicht zur Spielzeit. Ganz ohne Lesen: alles wird angesagt. */
'use strict';

const Calm = {
  el: null, timers: [], onDone: null,
  open(onDone) {
    this.close(true);
    this.onDone = onDone || null;
    const el = this.el = document.createElement('div');
    el.className = 'calm';
    el.innerHTML = `<div class="calm-stars"></div><div class="calm-cloud c1"></div><div class="calm-cloud c2"></div><button class="icon-btn calm-x" aria-label="Schließen">✕</button>
      <div class="calm-sky"><div class="calm-balloon"><span>🎈</span></div><p class="calm-word"></p></div>
      <button class="btn big primary calm-done" hidden>✓ Fertig</button>`;
    document.body.appendChild(el);
    Music.play('ruhe');
    const ball = el.querySelector('.calm-balloon'), word = el.querySelector('.calm-word');
    el.querySelector('.calm-x').onclick = () => this.close();
    el.querySelector('.calm-done').onclick = () => this.close();
    const at = (fn, ms) => this.timers.push(setTimeout(fn, ms));
    say('Jetzt machen wir eine kleine Pause. Schau auf den Ballon. Wenn er groß wird, atmest du tief ein. Wenn er klein wird, atmest du langsam aus.', { rate: 0.85 });
    let t = 9000;
    const IN = 4000, OUT = 5000;
    for (let k = 0; k < 4; k++) {
      at(() => { ball.className = 'calm-balloon grow'; word.textContent = '⬆️'; say('Einatmen', { rate: 0.7 }); }, t);
      at(() => { ball.className = 'calm-balloon shrink'; word.textContent = '⬇️'; say('Und ausatmen', { rate: 0.7 }); }, t + IN);
      t += IN + OUT;
    }
    at(() => {
      word.textContent = '🌟'; ball.className = 'calm-balloon';
      say('Super. Jetzt bist du ganz ruhig und hast neue Kraft.', { rate: 0.85 });
      el.querySelector('.calm-done').hidden = false; el.querySelector('.calm-done').focus();
    }, t);
  },
  close(silent) {
    this.timers.forEach(clearTimeout); this.timers = [];
    if (this.el) { this.el.remove(); this.el = null; Speech.stop(); Music.stop(); }
    const fn = this.onDone; this.onDone = null;
    if (!silent && fn) fn();
  },
};
window.Calm = Calm;
