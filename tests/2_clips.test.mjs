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

test('Mehrere Aufnahmen am Stück und eigene Texte, zufällig ohne Wiederholung', async () => {
  const u = await newUser('mehr', 'Mama');
  const P = await openApp({ media: true, parentTab: 'games', viewport: { width: 390, height: 844 } });
  const page = P.page;
  try {
    await page.evaluate(async ([e]) => { await Sync.login(e, 'passwort123'); device.role = 'parent'; saveDevice(); show('parent'); }, [u.email]);
    await page.waitForSelector('[data-act="rec"][data-cat="praise"]');
    await page.click('[data-act="rec"][data-cat="praise"]');
    for (let k = 1; k <= 2; k++) {
      await page.waitForFunction(() => document.querySelector('.rec-live').srcObject && !document.querySelector('.rec-btn').hidden && Recorder.stream && Recorder.stream.active);
      await page.click('[data-rec="start"]'); await page.waitForTimeout(1300); await page.click('[data-rec="stop"]');
      await page.click('[data-rec="save"]'); await page.waitForFunction((k) => (document.querySelector('.rec-saved')?.textContent || '').includes(`${k} gespeichert`), k, { timeout: 8000 });
    }
    if (process.env.KK_SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.KK_SHOTS}/rec-mehr.png` }); }
    for (const q of ['.rec-btn', '.rec-saved button']) { const r = await page.locator(q).boundingBox(); assert.ok(r.y >= 0 && r.y + r.height <= 844, `${q} ist ohne Scrollen zu sehen`); }
    await page.click('.rec-saved [data-rec="close"]');
    const texts = await page.evaluate(() => Clips.of('praise').map((c) => c.text));
    assert.equal(new Set(texts).size, 2, 'der Vorschlag rückt weiter');

    await page.click('[data-act="clip-texts"][data-cat="praise"]');
    await page.fill('.ct-text', 'Juhu, Bruno!\n\n  Juhu, Bruno! \nDu bist   klasse');
    await page.click('#text-modal [data-idea="High five!"]');
    if (process.env.KK_SHOTS) await page.screenshot({ path: `${process.env.KK_SHOTS}/rec-texte.png` });
    { const r = await page.locator('[data-ct="save"]').boundingBox(); assert.ok(r.y + r.height <= 844, 'Speichern ist ohne Scrollen zu sehen'); }
    await page.click('[data-ct="save"]');
    assert.deepEqual(await page.evaluate(() => settings.clipTexts.praise), ['Juhu, Bruno!', 'Du bist klasse', 'High five!']);
    if (process.env.KK_SHOTS) { await page.waitForTimeout(3000); await page.evaluate(() => document.querySelector('#clips-panel').scrollIntoView()); await page.waitForTimeout(300); await page.screenshot({ path: `${process.env.KK_SHOTS}/rec-panel.png` }); }
    page.removeAllListeners('dialog'); page.on('dialog', (d) => d.accept());
    await page.locator('[data-clip="t:High five!"] [data-act="clip-del"]').click();
    assert.equal(await page.evaluate(() => settings.clipTexts.praise.length), 2);
    await page.waitForTimeout(2500);   // Abgleich mit dem Konto
    assert.deepEqual(P.errors, []);
  } finally { await P.browser.close(); }

  const K = await openApp({ media: true });
  try {
    await K.page.evaluate(async ([e]) => { await Sync.login(e, 'passwort123'); await Clips.refresh(true); }, [u.email]);
    await K.page.waitForFunction(() => Clips.pool('praise').length === 4, null, { timeout: 8000 });
    // drei Runden: in jeder kommt alles genau einmal, nie zweimal dasselbe hintereinander
    const ids = await K.page.evaluate(() => { const real = Clips.show, out = []; Clips.show = (c, done) => { out.push(c.id); done(); }; for (let k = 0; k < 12; k++) Clips.play('praise', { gap: 0 }); Clips.show = real; return out; });
    assert.equal(new Set(ids.slice(0, 4)).size, 4, 'in der ersten Runde kommt alles einmal');
    assert.equal(new Set(ids).size, 4); assert.ok(ids.every((x, k) => x !== ids[k - 1]), 'nie zweimal hintereinander');
    // Text wird gesprochen, danach geht es weiter
    const r = await K.page.evaluate(() => new Promise((ok) => { const said = []; Speech.say = (t) => { said.push(t); }; const t0 = Date.now(); Clips.show(Clips.texts('praise')[0], () => ok([said, Date.now() - t0])); }));
    assert.deepEqual(r[0], ['Juhu, Bruno!']); assert.ok(r[1] > 800, 'wartet, bis der Text gesprochen ist');
    // Video nicht ladbar → etwas anderes statt Stille
    const alt = await K.page.evaluate(() => new Promise((ok) => { Clips.blobUrl = () => Promise.reject(new Error('offline')); const said = []; Speech.sayThen = (t, cb) => { said.push(t); cb(); }; let n = 0; const go = () => (n++ < 6 ? Clips.play('praise', { gap: 0, then: go }) : ok(said.length)); go(); }));
    assert.equal(alt, 6);
    assert.deepEqual(K.errors, []);
  } finally { await K.browser.close(); }
});
