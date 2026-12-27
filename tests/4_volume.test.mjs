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

test('Fernsteuerung: Pause und Weiter vom Eltern-Handy', async () => {
  const u = await newUser('ctl', 'Papa');
  const K = await openApp();
  const P = await openApp({ viewport: { width: 390, height: 844 }, parentTab: 'today' });
  try {
    await K.page.evaluate(async (e) => {
      await Sync.login(e, 'passwort123'); device.role = 'kid'; saveDevice();
      window.YT = window.YT || {}; YT.PlayerState = YT.PlayerState || { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3 };
      window.ytSt = 1;
      player = { getPlayerState: () => ytSt, pauseVideo() { ytSt = 2; playerState = 2; }, playVideo() { ytSt = 1; playerState = 1; },
        setVolume() {}, mute() {}, unMute() {}, stopVideo() {}, getCurrentTime: () => 10, seekTo() {} };
      playerState = 1; playingNow = { id: 'dQw4w9WgXcQ', since: Date.now() }; screen = 'player';
      await Live.report(true);
    }, u.email);
    const kidId = await K.page.evaluate(() => device.id);
    await P.page.evaluate(async (e) => { await Sync.login(e, 'passwort123'); device.role = 'parent'; saveDevice(); await Live.pullDevices(); show('parent'); }, u.email);
    await P.page.waitForTimeout(800);
    const dev = P.page.locator(`[data-dev="${kidId}"]`);
    await dev.locator('[data-act="remote-pause"]').click();
    for (let i = 0; i < 20 && await K.page.evaluate(() => ytSt) !== 2; i++) await K.page.waitForTimeout(300);
    assert.equal(await K.page.evaluate(() => ytSt), 2, 'Kind pausiert');
    await dev.locator('[data-act="remote-play"]').waitFor({ timeout: 5000 });
    if (process.env.KK_SHOTS) await dev.screenshot({ path: process.env.KK_SHOTS + '/remote-ctl.png' });
    await dev.locator('[data-act="remote-play"]').click();
    for (let i = 0; i < 20 && await K.page.evaluate(() => ytSt) !== 1; i++) await K.page.waitForTimeout(300);
    assert.equal(await K.page.evaluate(() => ytSt), 1, 'Kind spielt weiter');
    await dev.locator('[data-act="remote-pause"]').waitFor({ timeout: 5000 });
    assert.deepEqual(K.errors, []); assert.deepEqual(P.errors, []);
  } finally { await K.browser.close(); await P.browser.close(); }
});

test('Ton aus und wieder an: vorige Lautstärke statt 100 %', async () => {
  const { browser, page, errors } = await openApp({ settings: { volume: { max: 100, dev: {} } } });
  try {
    const r = await page.evaluate(async () => {
      device.role = 'kid'; const calls = []; let sys = 35; Native.available = true;
      Native.call = async (cmd, a) => { if (cmd === 'setVolume' && a.level >= 0) sys = a.level; calls.push(a && a.level); return { level: sys, fixed: false }; };
      Volume._applied = ''; Volume.native = null; await Volume.tick();   // Kind hat selbst 35 % gestellt
      // Eltern: Stumm (so wie der Knopf es speichert) …
      const id = device.id; settings.volume.dev[id] = { m: true, t: 1 }; await Volume.tick();
      const mutedLevel = sys;
      // … und Ton wieder an (Gerät hat noch keinen Eltern-Wert)
      settings.volume.dev[id] = { m: false, t: 2 }; await Volume.tick();
      return { mutedLevel, after: sys };
    });
    assert.deepEqual(r, { mutedLevel: 0, after: 35 });
    // Elternseite: Stumm-Knopf speichert die aktuelle Geräte-Lautstärke mit
    const v = await page.evaluate(() => {
      device.role = 'parent'; Live.renderPanel = () => {}; settings.volume.dev = {};
      Live.devices.k1 = { device: 'k1', status: { vol: { native: true, sys: 42, lvl: 100 } }, updated: new Date().toISOString() };
      const b = document.createElement('button'); b.dataset.act = 'vol-mute';
      const w = document.createElement('div'); w.dataset.dev = 'k1'; w.appendChild(b); $('#parent-body').appendChild(w);
      b.click(); return new Promise((ok) => setTimeout(() => ok(settings.volume.dev.k1), 100));
    });
    assert.equal(v.m, true); assert.equal(v.v, 42);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Beim Start: Geräte-Lautstärke auslesen statt alten Eltern-Wert zu setzen', async () => {
  const { browser, page, errors } = await openApp({ settings: { volume: { max: 90, dev: {} } } });
  try {
    const r = await page.evaluate(async () => {
      device.role = 'kid'; settings.volume.dev[device.id] = { v: 80, t: 1 };
      const calls = []; Native.available = true;
      Native.call = async (cmd, a) => { calls.push(a && a.level); return { level: 30, fixed: false }; };
      Volume._applied = ''; Volume.native = null; await Volume.tick();
      const st = Volume.status();
      settings.volume.dev[device.id] = { v: 60, t: 2 }; await Volume.tick();   // Eltern ändern danach
      return { calls, sys: st.sys };
    });
    assert.deepEqual(r, { calls: [-1, 60], sys: 30 });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Altes Gerät aus der Liste entfernen; Malbuch zeigt Bildnamen statt Level', async () => {
  const u = await newUser('del', 'Papa');
  const P = await openApp({ viewport: { width: 390, height: 844 }, parentTab: 'today' });
  try {
    await P.page.evaluate(async (e) => {
      await Sync.login(e, 'passwort123'); device.role = 'parent'; saveDevice();
      const old = new Date(Date.now() - 3 * 864e5).toISOString();
      for (const [dev, st] of [['altes-tab', { screen: 'home' }], ['neues-tab', { screen: 'game', game: { id: 'malen', title: 'Malbuch', emoji: '🎨', level: 3, free: true, pic: 'Eule' } }]]) {
        await Sync.pb.collection('devices').create({ owner: Sync.ownerId, device: dev, name: 'Fire-Tablet', role: 'kid', platform: 'android', status: st });
      }
      await Live.pullDevices();
      Live.devices['altes-tab'].updated = old;   // seit Tagen nicht mehr aktiv
      show('parent');
    }, u.email);
    await P.page.waitForTimeout(600);
    assert.match(await P.page.textContent('[data-dev="neues-tab"]'), /malt „Eule“/);
    assert.equal(await P.page.locator('[data-dev="neues-tab"] [data-act="dev-del"]').count(), 0, 'aktives Gerät nicht löschbar');
    await P.page.click('[data-dev="altes-tab"] [data-act="dev-del"]');
    await P.page.waitForSelector('[data-dev="altes-tab"]', { state: 'detached', timeout: 5000 });
    const left = await P.page.evaluate(async () => (await Sync.pb.collection('devices').getFullList()).map((r) => r.device).filter((d) => d !== device.id));
    assert.deepEqual(left, ['neues-tab']);
    assert.deepEqual(P.errors, []);
  } finally { await P.browser.close(); }
});
