// Browser-Tests ohne Konto: Spiele starten, Elternbereich, sanftes Ende
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './helpers.mjs';

test('alle Spiele starten ohne Fehler', async () => {
  const { browser, page, errors } = await openApp({ settings: { gameMinutesWeekday: 60, gameMinutesWeekend: 60 } });
  try {
    const ids = await page.evaluate(() => { Speech.say = () => {}; return GameKit.games.map((g) => g.id); });
    assert.ok(ids.length >= 8, 'mindestens 8 Spiele registriert: ' + ids);
    for (const id of ids) {
      await page.evaluate((id) => { GameKit.openGame(id); GameKit.startLevel(0); }, id);
      await page.waitForTimeout(700);
      const filled = await page.evaluate(() => document.querySelector('#game-stage').children.length);
      assert.ok(filled > 0, `Spiel ${id} zeigt etwas an`);
      await page.evaluate(() => GameKit.openHub());
    }
    await page.evaluate(() => Calm.open()); await page.waitForTimeout(300);
    assert.ok(await page.$('.calm'), 'Ruhe-Ecke öffnet');
    await page.evaluate(() => Calm.close());
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Elternbereich: alle Reiter am Handy ohne seitliches Scrollen', async () => {
  const { browser, page, errors } = await openApp({ viewport: { width: 390, height: 844 } });
  try {
    await page.evaluate(() => show('parent')); await page.waitForTimeout(400);
    const tabs = await page.$$eval('[data-ptab]', (b) => b.map((x) => x.dataset.ptab));
    assert.ok(tabs.length >= 5);
    for (const t of tabs) {
      await page.click(`[data-ptab="${t}"]`); await page.waitForTimeout(150);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(over <= 1, `Reiter ${t}: ${over}px zu breit`);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('sanftes Ende: Vorwarnung, letzte Runde, Abschluss mit Ruhe-Ecke', async () => {
  const { browser, page, errors } = await openApp({ settings: { gameMinutesWeekday: 20, gameMinutesWeekend: 20, minutesWeekday: 30, minutesWeekend: 30 } });
  try {
    await page.evaluate(() => { window.said = []; Speech.say = (t) => said.push(t); GameKit.openGame('zahlen'); GameKit.startLevel(0); day.gameSec = 20 * 60 - 5 * 60 - 2; });
    await page.waitForTimeout(3200);
    assert.match(await page.evaluate(() => said.join(' | ')), /Noch fünf Minuten/);
    await page.evaluate(() => { day.gameSec = 20 * 60 - 1; });
    await page.waitForTimeout(2200);
    assert.equal(await page.evaluate(() => screen), 'game', 'Runde läuft weiter');
    assert.match(await page.evaluate(() => $('#soft-badge')?.textContent || ''), /Letzte Runde/);
    await page.evaluate(() => GameKit.onWin(3)); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => $('#win-next').hidden), true, 'kein „Weiter“ mehr');
    await page.evaluate(() => $('#win-pause').click()); await page.waitForTimeout(300);
    assert.ok(await page.$('#bye'), 'Abschluss-Bildschirm');
    await page.click('.bye-calm'); await page.waitForTimeout(300);
    assert.ok(await page.$('.calm'), 'Ruhe-Ecke vorgeschlagen und geöffnet');
    await page.evaluate(() => Calm.close());

    // Video: langes Video bekommt höchstens 5 Minuten Überzeit
    await page.evaluate(() => {
      player = { getDuration: () => 3000, getCurrentTime: () => 100, pauseVideo() {}, playVideo() {}, stopVideo() {}, setVolume() {}, getPlayerState: () => 1, loadVideoById() {} };
      playingNow = { id: 'x', src: 'all' }; show('player'); playerState = 1; day.usedSec = 30 * 60 - 1;
    });
    await page.waitForTimeout(2200);
    const left = await page.evaluate(() => screen === 'player' && SoftEnd.last && Math.round((SoftEnd.last.until - Date.now()) / 1000));
    assert.ok(left > 290 && left <= 300, 'Überzeit ≤ 5 Min: ' + left);
    await page.evaluate(() => { SoftEnd.last.until = Date.now() - 1; });
    await page.waitForTimeout(1500);
    assert.ok(await page.$('#bye'), 'nach der Überzeit sanft beendet');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Elternbereich bleibt beim automatischen Neuzeichnen an derselben Stelle', async () => {
  const { browser, page, errors } = await openApp({ viewport: { width: 390, height: 700 }, parentTab: 'time' });
  try {
    await page.evaluate(() => show('parent')); await page.waitForTimeout(500);
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    assert.ok(max > 600, 'Seite lang genug zum Testen');
    await page.mouse.wheel(0, 700); await page.waitForTimeout(400);
    const y0 = await page.evaluate(() => scrollY);
    assert.ok(y0 > 500);
    // so wie beim Abgleich: rerender() → show('parent') → renderParent()
    await page.evaluate(() => { rerender(); renderParent(); });
    await page.waitForTimeout(1800);
    assert.equal(await page.evaluate(() => scrollY), y0, 'Position bleibt');
    // Wechsel in einen anderen Bildschirm und zurück beginnt oben
    await page.evaluate(() => { show('home'); show('parent'); }); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
