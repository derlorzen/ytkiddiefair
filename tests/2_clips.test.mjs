// Aufnahme-Ecke: aufnehmen (simulierte Kamera), hochladen, auf dem Kindergerät abspielen
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, newUser, api, PB } from './helpers.mjs';

test('Eltern-Clip aufnehmen und im Spiel abspielen', async () => {
  const u = await newUser('clip', 'Papa');
  const P = await openApp({ media: true, parentTab: 'games' });
  try {
    await P.page.evaluate(async ([e]) => { await Sync.login(e, 'passwort123'); device.role = 'parent'; saveDevice(); show('parent'); }, [u.email]);
    await P.page.waitForTimeout(1200);
    await P.page.click('[data-act="rec"][data-cat="praise"]'); await P.page.waitForTimeout(1200);
    await P.page.click('[data-rec="start"]'); await P.page.waitForTimeout(2000);
    await P.page.click('[data-rec="stop"]'); await P.page.waitForTimeout(700);
    await P.page.click('[data-rec="save"]'); await P.page.waitForTimeout(2500);
    const list = await P.page.evaluate(() => Clips.list.map((c) => [c.cat, c.kind, c.by]));
    assert.deepEqual(list, [['praise', 'video', 'Papa']]);
    assert.deepEqual(P.errors, []);
  } finally { await P.browser.close(); }

  const K = await openApp({ media: true });
  try {
    await K.page.evaluate(async ([e]) => { await Sync.login(e, 'passwort123'); Speech.say = () => {}; await Clips.refresh(true); }, [u.email]);
    await K.page.waitForTimeout(1500);
    await K.page.evaluate(() => { GameKit.openGame('zahlen'); GameKit.startLevel(0); GameKit.onWin(3); });
    await K.page.waitForTimeout(800);
    const st = await K.page.evaluate(() => { const v = document.querySelector('#clip-bubble video'); return { bubble: !!v, playing: !!v && !v.paused }; });
    assert.deepEqual(st, { bubble: true, playing: true });
    assert.deepEqual(K.errors, []);
  } finally { await K.browser.close(); }

  // Datei ist geschützt: ohne Token kein Zugriff
  const c = (await api('/api/collections/clips/records', { token: u.token })).d.items[0];
  assert.equal((await fetch(`${PB}/api/files/clips/${c.id}/${c.file}`)).status, 404);
});
