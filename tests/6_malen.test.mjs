// Malbuch: frei auswählen, Farbeimer, Pinsel, Rückgängig, Speichern, eigene Bilder der Eltern
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, newUser } from './helpers.mjs';

const px = (page, x, y) => page.evaluate(([x, y]) => [...document.querySelector('.mal-color').getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3), [x, y]);
const tap = async (page, x, y) => {   // x, y in Bild-Pixeln (0–800)
  const r = await page.locator('.mal-lines').boundingBox();
  await page.mouse.click(r.x + x / 800 * r.width, r.y + y / 800 * r.height);
};

for (const vp of [{ width: 1100, height: 800, name: 'tablet' }, { width: 390, height: 844, name: 'handy' }]) {
  test(`Malbuch (${vp.name}): Bild wählen, füllen, malen, zurück, gespeichert`, async () => {
    const { browser, page, errors } = await openApp({ viewport: vp });
    try {
      await page.evaluate(() => { device.role = 'kid'; show('games'); });
      await page.click('[data-game="malen"]');
      const cards = page.locator('.mal-card');
      assert.ok(await cards.count() >= 18, 'alle Motive zur Auswahl');
      assert.equal(await page.locator('.lvl').count(), 0, 'keine Level');
      await cards.first().click();
      await page.waitForSelector('.g-malen.ready');
      // Bauch von Bruno (Mitte der inneren Ellipse) rot füllen, Himmel bleibt weiß
      await tap(page, 456, 496);
      assert.deepEqual(await px(page, 456, 496), [229, 57, 53]);
      assert.deepEqual(await px(page, 440, 520), [229, 57, 53], 'ganze Fläche');
      assert.deepEqual(await px(page, 400, 60), [255, 255, 255], 'Rest bleibt weiß');
      // Blau wählen und Himmel füllen
      await page.click('[data-color="#1e88e5"]'); await tap(page, 600, 60);
      assert.deepEqual(await px(page, 600, 60), [30, 136, 229]);
      assert.deepEqual(await px(page, 456, 496), [229, 57, 53], 'Bauch bleibt rot');
      // Rückgängig
      await page.click('[data-act="undo"]');
      assert.deepEqual(await px(page, 600, 60), [255, 255, 255]);
      // Pinsel
      await page.click('[data-tool="brush"]'); await page.click('[data-color="#7cb342"]');
      const r = await page.locator('.mal-lines').boundingBox();
      await page.mouse.move(r.x + r.width * 0.1, r.y + r.height * 0.95); await page.mouse.down();
      await page.mouse.move(r.x + r.width * 0.3, r.y + r.height * 0.95, { steps: 8 }); await page.mouse.up();
      assert.deepEqual(await px(page, 160, 760), [124, 179, 66]);
      // ohne seitliches Scrollen, Malfläche ganz sichtbar
      const box = await page.locator('.mal-paper').boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= vp.height + 1, 'Malfläche passt auf den Bildschirm');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (process.env.KK_SHOTS) await page.screenshot({ path: `${process.env.KK_SHOTS}/malen-${vp.name}.png` });
      // Fertig → zurück zur Auswahl, Vorschau zeigt das gemalte Bild
      await page.click('[data-act="done"]');
      await page.waitForSelector('.mal-card', { timeout: 6000 });
      await page.waitForFunction(() => !document.querySelector('.mal-card .mal-col').hidden, null, { timeout: 4000 });
      if (process.env.KK_SHOTS) await page.screenshot({ path: `${process.env.KK_SHOTS}/malen-pick-${vp.name}.png` });
      // erneut öffnen: Farben sind noch da
      await cards.first().click(); await page.waitForSelector('.g-malen.ready'); await page.waitForTimeout(200);
      assert.deepEqual(await px(page, 456, 496), [229, 57, 53], 'gespeichert');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

test('Malbuch: Eltern laden ein eigenes Ausmalbild hoch, Kind malt es aus', async () => {
  const u = await newUser('mal', 'Papa');
  const { browser, page, errors } = await openApp({ viewport: { width: 390, height: 844 }, parentTab: 'games' });
  try {
    await page.evaluate(async (e) => { await Sync.login(e, 'passwort123'); device.role = 'parent'; saveDevice(); show('parent'); }, u.email);
    await page.waitForSelector('[data-malup]', { state: 'attached' });
    // „Foto“ einer Vorlage: grauer Hintergrund mit Schatten, dunkler Kreis
    const b64 = await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 600; c.height = 450; const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 600, 0); gr.addColorStop(0, '#d8d4cc'); gr.addColorStop(1, '#a9a49b'); g.fillStyle = gr; g.fillRect(0, 0, 600, 450);
      g.strokeStyle = '#333'; g.lineWidth = 8; g.beginPath(); g.arc(300, 225, 150, 0, Math.PI * 2); g.stroke();
      return c.toDataURL('image/jpeg').split(',')[1];
    });
    await page.setInputFiles('[data-malup]', { name: 'Kreis.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') });
    await page.waitForSelector('.mal-own-item', { timeout: 10000 });
    assert.match(await page.textContent('#mal-panel'), /Kreis/);
    // Kind: eigenes Bild steht vorne in der Auswahl
    await page.evaluate(() => { device.role = 'kid'; saveDevice(); show('games'); });
    await page.click('[data-game="malen"]');
    const first = page.locator('.mal-card').first();
    assert.match(await first.textContent(), /Kreis/);
    await first.click(); await page.waitForSelector('.g-malen.ready');
    await tap(page, 400, 400);   // Mitte des Kreises
    assert.deepEqual(await px(page, 400, 400), [229, 57, 53]);
    assert.deepEqual(await px(page, 40, 400), [255, 255, 255], 'außerhalb des Kreises bleibt weiß (Schatten wurde nicht zur Linie)');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
