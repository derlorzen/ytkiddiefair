// Memory: Themen, Paare finden, Fehlversuche, nichts ragt aus dem Bild
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './helpers.mjs';
const SHOTS = process.env.KK_SHOTS;

for (const vp of [{ width: 1100, height: 800, name: 'tablet' }, { width: 390, height: 844, name: 'handy' }, { width: 844, height: 390, name: 'handy-quer' }]) {
  test(`Memory (${vp.name}): alle Themen und Größen, ein Spiel bis zum Schluss`, async () => {
    const { browser, page, errors } = await openApp({ viewport: vp, settings: { gameMinutesWeekday: 60, gameMinutesWeekend: 60 } });
    const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/mm-${vp.name}-${n}.png` });
    try {
      await page.evaluate(() => { window.said = []; Speech.say = (t) => { window.said.push(t); }; device.role = 'kid'; GameKit.openGame('memory'); });
      assert.equal(await page.locator('.mm-theme').count(), 5);
      await page.waitForTimeout(300); await shot('themen');
      const n = await page.evaluate(() => GameKit.current._themes.map((t) => new Set(t.items.map((x) => x.name)).size));
      assert.deepEqual(n, [10, 10, 10, 10, 10], 'jedes Thema hat 10 verschiedene Paare');
      for (let t = 0; t < 5; t++) for (const size of [3, 4, 6, 8, 10]) {
        await page.evaluate((t) => { GameKit.openGame('memory'); GameKit.startLevel(t); }, t);
        if (t === 0 && size === 3) { await page.waitForTimeout(150); await shot('groesse'); }
        await page.locator(`.pz-size[data-n="${size}"]`).click(); await page.waitForTimeout(60);
        const r = await page.evaluate(() => { const c = [...document.querySelectorAll('.mm-card')].map((x) => x.getBoundingClientRect()); return { n: c.length, min: Math.min(...c.map((x) => x.width)), out: c.filter((x) => x.left < 0 || x.top < 0 || x.right > innerWidth || x.bottom > innerHeight).length }; });
        assert.equal(r.n, size * 2); assert.equal(r.out, 0, `Thema ${t}, ${size} Paare: alles im Bild`); assert.ok(r.min >= 48, `Karten groß genug (${r.min})`);
        if (size === 10) { await page.evaluate(() => document.querySelectorAll('.mm-card').forEach((c, k) => { if (k % 2) c.click(); })); }
      }

      // Ein ganzes Spiel: jede Karte einmal ansehen, dann die Paare aufdecken
      await page.evaluate(() => { GameKit.openGame('memory'); GameKit.startLevel(4); });
      await page.click('.pz-size[data-n="4"]');
      const card = (k) => page.locator('.mm-card').nth(k);
      const words = [];
      for (let k = 0; k < 8; k++) { await card(k).click(); words.push(await card(k).getAttribute('aria-label')); if (k % 2 && await page.locator('.mm-card.open').count() > 2) break; }
      const pairs = await page.evaluate(() => GameKit.current._themes[4].items.map((x) => [x.word, x.wordB, x.line]));
      await page.waitForTimeout(2400);
      assert.equal(await page.locator('.mm-card.open:not(.found)').count(), 0, 'falsches Paar dreht sich von selbst zurück');
      // Rest über die Wörter lösen
      for (let k = words.length; k < 8; k++) { await card(k).click(); words.push(await card(k).getAttribute('aria-label')); }
      await page.waitForTimeout(2400);
      for (const [a, b, line] of pairs) {
        const i = words.indexOf(a), j = words.indexOf(b); if (i < 0 || await card(i).evaluate((x) => x.classList.contains('found'))) continue;
        await card(i).click(); await card(j).click();
        assert.ok(await card(i).evaluate((x) => x.classList.contains('found')) && await card(j).evaluate((x) => x.classList.contains('found')), `${a} + ${b}`);
        assert.equal(await page.evaluate(() => window.said.at(-1)), line, 'der Satz zum Paar wird vorgelesen');
      }
      await page.waitForTimeout(500); await shot('fertig');
      await page.waitForFunction(() => !document.querySelector('.mm-end').hidden, null, { timeout: 6000 });
      const m = await page.evaluate(() => GameKit.statRec('memory')); assert.equal(m.wins, 1);
      await page.click('[data-mm="again"]'); assert.equal(await page.locator('.mm-card.open').count(), 0);
      if (SHOTS) for (const t of [0, 1, 2, 3]) {
        await page.evaluate((t) => { GameKit.openGame('memory'); GameKit.startLevel(t); }, t); await page.click('.pz-size[data-n="10"]');
        await page.evaluate(() => document.querySelectorAll('.mm-card').forEach((c, k) => { if (k % 3) { c.querySelector('.mm-front').innerHTML = GameKit.current._themes[GameKit.level].items[k >> 1][k % 2 ? 'a' : 'b'] || GameKit.current._themes[GameKit.level].items[k >> 1].a; c.classList.add('open'); } })); await page.waitForTimeout(500); await shot('t' + t);
      }
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
