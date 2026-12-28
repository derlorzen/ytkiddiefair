// Nachspuren und Puzzle aus eigenen Malbuch-Bildern
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './helpers.mjs';

const SHOTS = process.env.KK_SHOTS;
const FREE = { gameMinutesWeekday: 60, gameMinutesWeekend: 60 };

/** Mit dem Finger alle Striche der aktuellen Vorlage abfahren. */
async function trace(page) {
  const strokes = await page.evaluate(() => {
    const m = document.querySelector('.sp-paper').getScreenCTM();
    return GameKit.inst._strokes.map((s) => s.pts.filter((_, k) => k % 3 === 0 || k === s.n).map(([x, y]) => { const q = new DOMPoint(x, y).matrixTransform(m); return [q.x, q.y]; }));
  });
  for (const pts of strokes) {
    await page.mouse.move(...pts[0]); await page.mouse.down();
    for (const p of pts) await page.mouse.move(...p);
    await page.mouse.up();
  }
}

test('Nachspuren: jede Vorlage lässt sich mit dem Finger schaffen', async () => {
  const { browser, page, errors } = await openApp({ viewport: { width: 390, height: 844 }, settings: FREE });
  try {
    const n = await page.evaluate(() => { Speech.say = () => {}; Fx.confetti = () => {}; device.role = 'kid'; GameKit.openGame('spuren'); return GameKit.get('spuren')._items.length; });
    assert.equal(n, 46);
    assert.equal(await page.locator('.sp-item').count(), 46);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/spuren-pick.png` });
    for (let i = 0; i < n; i++) {
      await page.evaluate((i) => GameKit.startLevel(i), i);
      if (SHOTS && i === 21) { await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/spuren-b.png` }); }
      await trace(page);
      await page.waitForFunction(() => !document.querySelector('.sp-end').hidden, null, { timeout: 1500 }).catch(() => assert.fail(`Vorlage ${i} nicht fertig geworden`));
      if (SHOTS && i === 21) { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/spuren-end.png` }); }
    }
    await page.click('[data-sp="list"]');
    assert.equal(await page.locator('.sp-item.done').count(), 46, 'alle mit Stern markiert');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Nachspuren: falscher Startpunkt und Abkürzung zählen nicht, Pause schon', async () => {
  const { browser, page, errors } = await openApp({ settings: FREE });
  try {
    await page.evaluate(() => { Speech.say = () => {}; GameKit.openGame('spuren'); GameKit.startLevel(GameKit.get('spuren')._items.findIndex((x) => x.id === 'b-U')); });
    const at = (x, y) => page.evaluate(([x, y]) => { const q = new DOMPoint(x, y).matrixTransform(document.querySelector('.sp-paper').getScreenCTM()); return [q.x, q.y]; }, [x, y]);
    const dash = () => page.evaluate(() => parseFloat(document.querySelector('.sp-done path').getAttribute('stroke-dasharray')));
    await page.mouse.move(...await at(80, 10)); await page.mouse.down(); await page.mouse.move(...await at(80, 60), { steps: 10 }); await page.mouse.up();
    assert.equal(await dash(), 0, 'vom falschen Ende geht es nicht');
    await page.mouse.move(...await at(20, 10)); await page.mouse.down(); await page.mouse.move(...await at(80, 10), { steps: 20 }); await page.mouse.up();
    assert.ok(await dash() < 25, 'quer rüber geht es nicht');
    await page.evaluate(() => GameKit.startLevel(GameKit.level));
    await page.mouse.move(...await at(20, 10)); await page.mouse.down(); await page.mouse.move(...await at(20, 60), { steps: 10 }); await page.mouse.up();
    const half = await dash(); assert.ok(half > 40);
    await page.mouse.move(...await at(20, 60)); await page.mouse.down(); await page.mouse.move(...await at(20, 75), { steps: 5 }); await page.mouse.up();
    assert.ok(await dash() > half, 'nach dem Loslassen geht es weiter');
    // Fernbedienung: OK-Taste fährt weiter
    await page.focus('.sp-paper'); for (let k = 0; k < 4; k++) await page.keyboard.press('Enter');
    assert.equal(await page.$eval('.sp-end', (x) => x.hidden), false);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

/** Im Malbuch das erste Motiv bemalen, das zweite nur öffnen. */
async function paint(page) {
  await page.evaluate(() => { Speech.say = () => {}; device.role = 'kid'; GameKit.openGame('malen'); });
  await page.locator('.mal-card').first().click(); await page.waitForSelector('.g-malen.ready');
  const r = await page.locator('.mal-lines').boundingBox(); const tap = (x, y) => page.mouse.click(r.x + x / 800 * r.width, r.y + y / 800 * r.height);
  await tap(456, 496); await page.click('[data-color="#7cb342"]'); await tap(340, 470); await page.click('[data-color="#fdd835"]'); await tap(140, 140);
  await page.click('#btn-game-back');
  await page.locator('.mal-card').nth(1).click(); await page.waitForSelector('.g-malen.ready'); await page.click('#btn-game-back');
  await page.waitForTimeout(400);
}

for (const vp of [{ width: 1100, height: 800, name: 'tablet', n: 48 }, { width: 390, height: 844, name: 'handy', n: 48 }, { width: 844, height: 390, name: 'quer', n: 12 }]) {
  test(`Puzzle (${vp.name}): ausgemaltes Bild mit ${vp.n} Teilen legen`, async () => {
    const { browser, page, errors } = await openApp({ viewport: vp, settings: FREE });
    try {
      await page.evaluate(() => { Speech.say = () => {}; GameKit.openGame('puzzle'); });
      await page.waitForSelector('.pz-card');   // noch nichts gemalt: trotzdem alle Bilder zur Auswahl
      assert.equal(await page.locator('.pz-card').count(), 18); assert.equal(await page.locator('.pz-card.mine').count(), 0);
      await page.waitForFunction(() => document.querySelectorAll('.pz-card canvas').length === 18, null, { timeout: 20000 });
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-pick-${vp.name}.png`, fullPage: true });
      // ein nicht ausgemaltes Bild lässt sich puzzeln
      await page.locator('.pz-card').nth(5).click(); await page.click('[data-n="6"]');
      assert.equal(await page.locator('.pz-piece').count(), 6);
      await paint(page);
      await page.evaluate(() => GameKit.openGame('puzzle'));
      await page.waitForSelector('.pz-card.mine');
      assert.equal(await page.locator('.pz-card.mine').count(), 1, 'nur das wirklich bemalte Bild ist markiert');
      assert.ok(await page.$eval('.pz-card', (x) => x.classList.contains('mine')), 'steht vorne');
      await page.click('.pz-card.mine'); await page.waitForSelector('.pz-size');
      assert.deepEqual(await page.$$eval('.pz-size', (b) => b.map((x) => Number(x.dataset.n))), [6, 9, 12, 16, 20, 24, 30, 36, 42, 48]);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-size-${vp.name}.png` });
      await page.click(`[data-n="${vp.n}"]`); await page.waitForTimeout(400);
      assert.equal(await page.locator('.pz-piece').count(), vp.n);
      // alle Teile und das Brett liegen im Bild
      const out = await page.$$eval('.pz-piece, .pz-board', (l) => l.filter((x) => { const r = x.getBoundingClientRect(); return r.left < -6 || r.top < -6 || r.right > innerWidth + 6 || r.bottom > innerHeight + 6; }).length);
      assert.equal(out, 0, 'alles sichtbar');
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-${vp.name}.png` });
      const mid = (sel) => page.$eval(sel, (x) => { const r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      const drag = async (k, cell) => { await page.mouse.move(...await mid(`.pz-piece[data-k="${k}"]`)); await page.mouse.down(); await page.mouse.move(...await mid(`[data-cell="${cell}"]`), { steps: 6 }); await page.mouse.up(); };
      await drag(0, vp.n - 1);
      assert.equal(await page.locator('.pz-piece.placed').count(), 0, 'falscher Platz: Teil geht zurück');
      await page.waitForTimeout(300);
      await page.click('.pz-help'); assert.equal(await page.locator('.pz-cell.hint').count(), 1); await page.waitForTimeout(50);
      const half = vp.n / 2;
      for (let k = 0; k < half; k++) await drag(k, k);
      assert.equal(await page.locator('.pz-piece.placed').count(), half);
      if (SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/puzzle-halb-${vp.name}.png` }); }
      // Rest durch Antippen: Teil, dann Platz
      for (let k = half; k < vp.n; k++) { await page.mouse.click(...await mid(`.pz-piece[data-k="${k}"]`)); await page.mouse.click(...await mid(`[data-cell="${k}"]`)); }
      await page.waitForSelector('.pz-end:not([hidden])');
      if (SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${SHOTS}/puzzle-fertig-${vp.name}.png` }); }
      await page.click('[data-pz="list"]'); await page.waitForSelector('.pz-card');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
