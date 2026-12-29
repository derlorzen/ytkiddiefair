// Ampel-Dino, Leise Schnecke, Was hilft dem Dino?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './helpers.mjs';
const SHOTS = process.env.KK_SHOTS, FREE = { gameMinutesWeekday: 60, gameMinutesWeekend: 60 };
const quiet = (page) => page.evaluate(() => { window.said = []; Speech.say = (t) => said.push(t); Speech.sayThen = (t, cb) => { said.push(t); setTimeout(cb, 50); }; device.role = 'kid'; });
const start = (page, g, l) => page.evaluate(([g, l]) => { GameKit.openGame(g); GameKit.startLevel(l); }, [g, l]);
const won = (page, ms = 6000) => page.waitForFunction(() => !document.querySelector('#game-win').hidden, null, { timeout: ms });

test('Geduld: Ampel-Dino belohnt Anhalten, Schnecke belohnt Langsamkeit', async () => {
  await Promise.all([async () => {
    const { browser, page, errors } = await openApp({ settings: FREE });
    try {
      await quiet(page); await start(page, 'ampel', 1); const b = await page.locator('.am-btn').boundingBox(), st = () => page.evaluate(() => ({ ...GameKit.inst._s }));
      await page.mouse.move(b.x + 30, b.y + 30); await page.waitForFunction(() => GameKit.inst._s.go);
      // erst stur weiterlaufen: Es gibt einen Rückschritt
      await page.mouse.down(); await page.waitForFunction(() => GameKit.inst._s.slips === 1, null, { timeout: 9000 }); await page.mouse.up(); const x = (await st()).x; await page.waitForTimeout(300); assert.equal((await st()).x, x, 'steht still');
      // dann brav
      let down = false; for (let t = 0; t < 700; t++) { const s = await st(); if (s.done) break; if (s.go !== down) { await (s.go ? page.mouse.down() : page.mouse.up()); down = s.go; } await page.waitForTimeout(50); }
      if (down) await page.mouse.up(); await won(page); assert.equal(await page.evaluate(() => GameKit.stars('ampel')[1]), 2); assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  }, async () => {
    const { browser, page, errors } = await openApp({ settings: FREE });
    try {
      await quiet(page); await start(page, 'schnecke', 0); await page.waitForTimeout(300);
      const at = (ahead) => page.evaluate((d) => { const g = GameKit.inst, m = document.querySelector('.sn-map').getScreenCTM(), [x, y] = g._at(g._s.pos + d), q = new DOMPoint(x, y).matrixTransform(m); return [q.x, q.y]; }, ahead);
      await page.mouse.move(...await at(0)); await page.mouse.down(); await page.mouse.move(...await at(80)); await page.mouse.move(...await at(240)); await page.waitForTimeout(120);
      assert.equal(await page.evaluate(() => GameKit.inst._s.hidden), true, 'gehetzt: versteckt'); await page.mouse.up();
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/schnecke-weg.png` });
      await page.waitForFunction(() => !GameKit.inst._s.hidden, null, { timeout: 4000 });
      await page.mouse.move(...await at(0)); await page.mouse.down();
      for (let t = 0; t < 500 && !await page.evaluate(() => GameKit.inst._s.done); t++) { await page.mouse.move(...await at(50)); await page.waitForTimeout(60); }
      await page.mouse.up(); await won(page); assert.equal(await page.evaluate(() => GameKit.stars('schnecke')[0]), 3, 'einmal hetzen ist verziehen'); assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  }].map((f) => f()));
});

test('Was hilft dem Dino? Helfen, zählen, drücken und atmen', async () => {
  await Promise.all([async () => {
    const { browser, page, errors } = await openApp({ settings: FREE });
    try {
      await quiet(page); await start(page, 'gefuehle', 6);
      for (let k = 0; k < 3; k++) {
        const [no, yes] = await page.evaluate(() => { const g = GameKit.get('gefuehle'), o = [...document.querySelectorAll('.gf-opts [data-o]')].map((b) => b.dataset.o); return [o.find((x) => g._not[x]), o.find((x) => g._help[x])]; });
        await page.click(`[data-o="${no}"]`); assert.match(await page.evaluate(() => said.at(-1)), /Was hilft besser/); await page.click(`[data-o="${yes}"]`); await page.waitForTimeout(1400);
      }
      await won(page);
      await start(page, 'gefuehle', 16); const b = await page.locator('.gf-pillow').boundingBox(); await page.mouse.move(b.x + 60, b.y + 60);
      for (let k = 0; k < 3; k++) { await page.mouse.down(); await page.waitForTimeout(3500); await page.mouse.up(); await page.waitForTimeout(100); }
      await won(page); assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  }, async () => {
    const { browser, page, errors } = await openApp({ settings: FREE });
    try {
      await quiet(page); await start(page, 'gefuehle', 15); await page.click('.gf-stones [data-n="1"]'); assert.equal(await page.$('.gf-stones .on'), null, 'erst warten');
      for (let k = 1; k <= 5; k++) { await page.waitForSelector(`.gf-stones .lit[data-n="${k}"]`); await page.click(`.gf-stones [data-n="${k}"]`, { force: true }); }
      await won(page); await start(page, 'gefuehle', 14); await won(page, 36000); assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  }].map((f) => f()));
});
