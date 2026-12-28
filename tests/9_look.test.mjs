// Alle Spiele: nichts ragt aus dem Bild. Dazu: eigene Wörter zum Nachspuren (Elternbereich → Kind)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, newUser } from './helpers.mjs';
const SHOTS = process.env.KK_SHOTS;
const FREE = { gameMinutesWeekday: 60, gameMinutesWeekend: 60 };
const JOBS = [['zahlen', 0], ['zahlen', 14], ['zahlen', 24], ['zahlen', 33], ['buchstaben', 0], ['buchstaben', 5], ['buchstaben', 40], ['eule', 0], ['eule', 1], ['merkzug', 0], ['merkzug', 26], ['logik', 0], ['logik', 20], ['logik', 31], ['klotz', 0], ['bruno', 0], ['malen', 0], ['spuren', 21], ['spuren', 46]];

for (const vp of [{ width: 1100, height: 800, name: 'tablet' }, { width: 390, height: 844, name: 'handy' }, { width: 800, height: 1280, name: 'hoch' }]) {
  test(`Alle Spiele (${vp.name}): Knöpfe und Spielfeld sind vollständig sichtbar`, async () => {
    const { browser, page, errors } = await openApp({ viewport: vp, settings: { ...FREE, traceWords: ['BRUNO'] } });
    try {
      await page.evaluate(() => { Speech.say = () => {}; device.role = 'kid'; });
      for (const [g, l] of JOBS) {
        await page.evaluate(([g, l]) => { GameKit.openGame(g); GameKit.startLevel(l); }, [g, l]); await page.waitForTimeout(450);
        const start = page.locator('.eule-start:not([hidden]) button');
        if (await start.count()) { await start.click(); await page.waitForTimeout(1800); }
        const out = await page.evaluate(() => [...document.querySelectorAll('#game-stage button, #game-stage canvas, #game-stage .quiz-box, #game-stage .sp-paper, #game-stage .merk-scene')]
          .filter((x) => { const r = x.getBoundingClientRect(); return r.width && !x.closest('[hidden]') && (r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1 || r.top < 0); }).map((x) => `${x.getAttribute('class') || x.textContent} ${JSON.stringify(x.getBoundingClientRect())}`));
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/look-${vp.name}-${g}${l}.png` });
        assert.deepEqual(out.slice(0, 3), [], `${g} Level ${l + 1}`);
      }
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

test('Logik-Detektiv: In jedem Level bleibt „Fertig“ im Bild', async () => {
  await Promise.all([[390, 844], [360, 740], [1280, 720]].map(async ([width, height]) => {
    const { browser, page } = await openApp({ viewport: { width, height }, settings: FREE });
    try {
      const bad = await page.evaluate(async () => {
        Speech.say = () => {}; device.role = 'kid'; GameKit.openGame('logik'); const out = [];
        const n = GameKit.current.worlds.reduce((a, w) => a + w.levels, 0);
        for (let l = 0; l < n; l++) { GameKit.openGame('logik'); GameKit.startLevel(l); await new Promise((r) => setTimeout(r, 90)); if (document.querySelector('.lg-actions .primary').getBoundingClientRect().bottom > innerHeight) out.push(l + 1); }
        return out;
      });
      assert.deepEqual(bad, [], `${width}×${height}`);
    } finally { await browser.close(); }
  }));
});

test('Nachspuren: Eltern geben Wörter vor, höchstens 6 Buchstaben', async () => {
  const u = await newUser('wort', 'Papa');
  const { browser, page, errors } = await openApp({ viewport: { width: 390, height: 844 }, parentTab: 'games', settings: FREE });
  try {
    await page.evaluate(async (e) => { await Sync.login(e, 'passwort123'); device.role = 'parent'; saveDevice(); show('parent'); }, u.email);
    await page.waitForSelector('#tw-new');
    const add = async (w) => { await page.fill('#tw-new', w); await page.click('[data-act="tw-add"]'); };
    const list = () => page.evaluate(() => settings.traceWords || []);
    await add('müsli'); await add('Oma'); await add('oma'); await add('A B'); await add('Haus1');
    assert.deepEqual(await list(), ['MÜSLI', 'OMA'], 'doppelt, Leerzeichen und Ziffern werden abgelehnt');
    assert.equal(await page.evaluate(() => Spuren.cleanWord('ELEFANT')), '', '7 Buchstaben sind zu lang');
    assert.equal(await page.evaluate(() => Spuren.cleanWord('Dackel')), 'DACKEL');
    await page.click('[data-act="tw-del"][data-w="OMA"]'); assert.deepEqual(await list(), ['MÜSLI']);
    if (SHOTS) { await page.waitForTimeout(3500); await page.evaluate(() => document.querySelector('#trace-panel').scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/tw-panel.png` }); }
  } finally { await browser.close(); }
  assert.deepEqual(errors, []);
});

for (const vp of [{ width: 390, height: 844, name: 'handy' }, { width: 1100, height: 800, name: 'tablet' }]) {
  test(`Nachspuren (${vp.name}): Wort mit Umlaut Buchstabe für Buchstabe schreiben`, async () => {
    const { browser, page, errors } = await openApp({ viewport: vp, settings: { ...FREE, traceWords: ['MÜSLI', 'SCHÖẞ', 'OMA'] } });
    try {
      await page.evaluate(() => { Speech.say = () => {}; Fx.confetti = () => {}; device.role = 'kid'; GameKit.openGame('spuren'); });
      await page.click('.sp-word[aria-label="Müsli"]');
      const n = await page.evaluate(() => GameKit.inst._strokes.length);
      for (let k = 0; k < n; k++) {
        await page.waitForTimeout(550);   // Ausschnitt fährt zum nächsten Buchstaben
        const pts = await page.evaluate((k) => { const m = document.querySelector('.sp-paper').getScreenCTM(), s = GameKit.inst._strokes[k]; return s.pts.filter((_, j) => j % 3 === 0 || j === s.n).map(([x, y]) => { const q = new DOMPoint(x, y).matrixTransform(m); return [q.x, q.y]; }); }, k);
        assert.ok(pts.every(([x, y]) => x > 0 && x < vp.width && y > 0 && y < vp.height), `Strich ${k + 1} ist im Bild`);
        await page.mouse.move(...pts[0]); await page.mouse.down(); for (const p of pts) await page.mouse.move(...p); await page.mouse.up();
        if (SHOTS && k === 5) await page.screenshot({ path: `${SHOTS}/wort-${vp.name}.png` });
      }
      await page.waitForFunction(() => !document.querySelector('.sp-end').hidden, null, { timeout: 2000 });
      if (SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/wort-fertig-${vp.name}.png` }); }
      await page.click('[data-sp="next"]'); assert.match(await page.textContent('#game-title'), /Schöß|Schöss|Oma/);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
