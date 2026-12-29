// Muster-Detektiv, Tier-Waage, Spiegelbild, Rausfahren; dazu die Bildschirmprüfung aller sieben neuen Spiele
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './helpers.mjs';
const SHOTS = process.env.KK_SHOTS, FREE = { gameMinutesWeekday: 60, gameMinutesWeekend: 60 };
const quiet = (page) => page.evaluate(() => { window.said = []; Speech.say = (t) => said.push(t); Speech.sayThen = (t, cb) => { said.push(t); setTimeout(cb, 50); }; device.role = 'kid'; });
const start = (page, g, l) => page.evaluate(([g, l]) => { GameKit.openGame(g); GameKit.startLevel(l); }, [g, l]);
const won = (page, ms = 6000) => page.waitForFunction(() => !document.querySelector('#game-win').hidden, null, { timeout: ms });
const JOBS = [['muster', 0], ['muster', 12], ['muster', 31], ['waage', 0], ['waage', 3], ['waage', 9], ['waage', 14], ['waage', 18], ['spiegel', 0], ['spiegel', 15], ['spiegel', 23], ['parken', 0], ['parken', 23], ['ampel', 0], ['ampel', 12], ['schnecke', 0], ['schnecke', 17],
  ['gefuehle', 0], ['gefuehle', 5], ['gefuehle', 6], ['gefuehle', 14], ['gefuehle', 15], ['gefuehle', 16]];

test('Neue Spiele: alles im Bild auf Tablet, Handy und hochkant', async () => {
  await Promise.all([[1100, 800, 'tablet'], [390, 844, 'handy'], [800, 1280, 'hoch']].map(async ([width, height, name]) => {
    const { browser, page, errors } = await openApp({ viewport: { width, height }, settings: FREE });
    const bad = [];
    try {
      await quiet(page);
      for (const [g, l] of JOBS) {
        await start(page, g, l); await page.waitForTimeout(500);
        const out = await page.evaluate(() => [...document.querySelectorAll('#game-stage button, #game-stage svg, #game-stage .ani, #game-stage .quiz-box, #game-stage .am-sign, #game-stage .pk-exit')]
          .filter((x) => { const r = x.getBoundingClientRect(); return r.width && (r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1 || r.top < 0); }).map((x) => x.getAttribute('class') || x.tagName));
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/neu-${name}-${g}${l}.png` });
        if (out.length) bad.push(`${g} ${l}: ${out.slice(0, 3)}`);
      }
      assert.deepEqual(bad, [], name);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  }));
});

test('Aufgaben sind eindeutig und lösbar', async () => {
  const { browser, page, errors } = await openApp({ settings: FREE });
  try {
    const bad = await page.evaluate(() => {
      const out = [], g = (id) => GameKit.get(id);
      for (const id of ['muster', 'waage']) for (let l = 0; l < g(id)._count; l++) for (let n = 0; n < 8; n++) for (const t of g(id)._tasks(l)) {
        const v = t.choices.map((c) => String(c.value)); if (new Set(v).size !== v.length || v.filter((x) => x === String(t.answer)).length !== 1 || v.length < 2) out.push(`${id} ${l + 1}: ${v} / ${t.answer}`);
        if (id === 'muster' && v.length < 3) out.push(`muster ${l + 1}: nur ${v.length} Antworten`);
      }
      for (const id of ['muster', 'waage']) if (g(id)._count !== g(id).total) out.push(id + ' Levelzahl');
      const p = g('parken'); p._levels.forEach((L, k) => { const { N, best, cars } = p._parse(k), way = p._solve(cars, N); if (!way || way.length !== best) out.push(`parken ${k + 1}: ${way && way.length} statt ${best}`); });
      if (p._levels.length !== p.total) out.push('parken Levelzahl');
      const f = g('gefuehle'); f._story.forEach(([, , s, a, b]) => { if (a.length < 2 || b.length < 2 || a.some((x) => !f._help[x]) || b.some((x) => !f._not[x])) out.push(s); });
      return out;
    });
    assert.deepEqual(bad.slice(0, 5), []); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Knobeln: Muster lösen, Spiegelbild malen, Auto rausfahren', async () => {
  const { browser, page, errors } = await openApp({ viewport: { width: 390, height: 844 }, settings: FREE });
  try {
    await quiet(page);
    await page.evaluate(() => { const g = GameKit.get('muster'); window.L0 = g._tasks(0); const old = runQuiz; window.runQuiz = (s, a) => old(s, a, L0); });
    await start(page, 'muster', 0);
    for (let k = 0; k < 5; k++) { const i = await page.evaluate((k) => L0[k].choices.findIndex((c) => c.value === L0[k].answer), k); await page.click(`.g-choice[data-k="${i}"]`); await page.waitForTimeout(1250); }
    await won(page); assert.equal(await page.evaluate(() => GameKit.stars('muster')[0]), 3);
    await page.evaluate(() => location.reload()); await page.waitForTimeout(900); await quiet(page);

    await start(page, 'spiegel', 8);
    for (let k = 0; k < 4; k++) {
      const goal = await page.evaluate(() => document.querySelector('.mi .dst')._goal);
      if (!k) { const w = goal.map((v, j) => (v < 0 ? j : -1)).filter((j) => j >= 0).slice(0, 3); for (const j of w) await page.click(`.dst [data-j="${j}"]`); assert.ok(await page.$('.mi-c.bad'), 'falsche Felder wackeln'); for (const j of w) await page.click(`.dst [data-j="${j}"]`); }
      for (const c of [0, 1]) { await page.click(`[data-col="${c}"]`); for (let j = 0; j < goal.length; j++) if (goal[j] === c) await page.click(`.dst [data-j="${j}"]`); }
      await page.waitForTimeout(1250);
    }
    await won(page); assert.equal(await page.evaluate(() => GameKit.stars('spiegel')[8]), 2, 'ein Fehlversuch');

    // Fernbedienung: OK wählt das Auto, Pfeile schieben
    await start(page, 'parken', 0); await page.focus('.pk-car.red'); for (const k of ['Enter', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(k); await won(page);
    await start(page, 'parken', 3); await page.waitForTimeout(200);
    await page.click('[data-pk="hint"]'); assert.ok(await page.$('.pk-car.hint')); await start(page, 'parken', 3); await page.waitForTimeout(200);
    for (let k = 0; k < 3; k++) {
      const m = await page.evaluate(() => { const g = GameKit.inst, [k, p] = g._solve()[0], c = g._cars[k], r = document.querySelector(`.pk-car[data-k="${k}"]`).getBoundingClientRect(), d = (p - (c.v ? c.y : c.x)) * g._cell(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, dx: c.v ? 0 : d, dy: c.v ? d : 0 }; });
      await page.mouse.move(m.x, m.y); await page.mouse.down(); await page.mouse.move(m.x + m.dx, m.y + m.dy, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(220);
    }
    await won(page); assert.equal(await page.evaluate(() => GameKit.stars('parken')[3]), 3, 'kürzester Weg: 3 Sterne');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
