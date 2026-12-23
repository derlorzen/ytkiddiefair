// Lautstärke aus der Ferne + Höchstgrenze
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, newUser } from './helpers.mjs';

test('Lautstärke: Eltern stellen ein, Kindergerät übernimmt (im Browser: Ton in Kinderkino)', async () => {
  const u = await newUser('vol', 'Papa');
  const K = await openApp();
  const P = await openApp({ viewport: { width: 390, height: 844 }, parentTab: 'today' });
  try {
    await K.page.evaluate(async (e) => {
      await Sync.login(e, 'passwort123'); device.role = 'kid'; saveDevice();
      window.ytVol = []; player = { setVolume: (v) => ytVol.push(v), mute() { ytVol.push('mute'); }, unMute() {}, stopVideo() {}, pauseVideo() {} };
      Sfx.audio(); await Live.report(true);
    }, u.email);
    const kidId = await K.page.evaluate(() => device.id);
    await P.page.evaluate(async (e) => { await Sync.login(e, 'passwort123'); device.role = 'parent'; saveDevice(); await Live.pullDevices(); show('parent'); }, u.email);
    await P.page.waitForTimeout(1200);
    const slider = P.page.locator(`[data-dev="${kidId}"] input[data-vol]`);
    assert.equal(await slider.count(), 1, 'Regler fürs Kindergerät');
    if (process.env.KK_SHOTS) { await P.page.locator('#live-panel').scrollIntoViewIfNeeded(); await P.page.locator('#live-panel').screenshot({ path: process.env.KK_SHOTS + '/vol-parent.png' }); }

    await slider.fill('40'); await slider.dispatchEvent('change');
    await P.page.locator('#vol-max').fill('70'); await P.page.locator('#vol-max').dispatchEvent('change');
    let got;
    for (let i = 0; i < 30; i++) {
      await K.page.waitForTimeout(500);
      got = await K.page.evaluate(() => ({ lvl: Volume.level(), gain: Math.round(Sfx.master.gain.value * 100) / 100, yt: ytVol.slice(-1)[0], max: Volume.max() }));
      if (got.lvl === 40 && got.max === 70 && got.gain === 0.4) break;
    }
    assert.deepEqual(got, { lvl: 40, gain: 0.4, yt: 40, max: 70 });

    // Grenze unter die Lautstärke → begrenzt; Stumm → 0
    await K.page.evaluate(() => { settings.volume.max = 30; Volume.tick(); });
    await K.page.waitForTimeout(300);
    assert.equal(await K.page.evaluate(() => Volume.level()), 30);
    await P.page.locator(`[data-dev="${kidId}"] [data-act="vol-mute"]`).click();
    for (let i = 0; i < 30; i++) { await K.page.waitForTimeout(500); if (await K.page.evaluate(() => Volume.level() === 0 && ytVol.slice(-1)[0] === 'mute')) break; }
    assert.deepEqual(await K.page.evaluate(() => [Volume.level(), ytVol.slice(-1)[0]]), [0, 'mute']);
    assert.deepEqual(K.errors, []); assert.deepEqual(P.errors, []);
  } finally { await K.browser.close(); await P.browser.close(); }
});

test('Lautstärke in der Android-App: Geräte-Lautstärke und Grenze an die App', async () => {
  const { browser, page, errors } = await openApp({ settings: { volume: { max: 60, dev: {} } } });
  try {
    const calls = await page.evaluate(async () => {
      device.role = 'kid';
      const calls = []; Native.available = true;
      Native.call = async (cmd, args) => { calls.push([cmd, args]); return { level: 55, max: args && args.max, fixed: false }; };
      Volume._applied = ''; Volume.native = null;
      await Volume.tick();
      settings.volume.dev[device.id] = { v: 50, t: Date.now() }; await Volume.tick();
      return { calls, gain: Volume.gain(), native: Volume.native };
    });
    assert.deepEqual(calls.calls, [['setVolume', { max: 60, level: -1 }], ['setVolume', { max: 60, level: 50 }]]);
    assert.equal(calls.native, true);
    assert.equal(calls.gain, 1, 'mit App regelt das Gerät, Kinderkino-Ton bleibt voll');
    // Fire TV o. Ä. ohne eigene Lautstärke → Ton in Kinderkino
    const g = await page.evaluate(async () => {
      Native.call = async () => ({ level: 100, fixed: true });
      Volume._applied = ''; await Volume.tick(); return [Volume.native, Volume.gain()];
    });
    assert.deepEqual(g, [false, 0.5]);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
