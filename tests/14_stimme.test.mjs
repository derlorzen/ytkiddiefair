// Vorlesestimmen: Sulafat (Google Chirp, Nachbau), Zwischenspeicher, Monatsgrenze, Ersatz durch Ramona
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, newUser, openApp, PB } from './helpers.mjs';
const G = process.env.KK_G, SHOTS = process.env.KK_SHOTS;
const log = async () => (await fetch(G + '/tts-log')).json();
const say = async (u, t, v, r = 0.9, p = 0) => { const x = await fetch(`${PB}/api/kk/tts?t=${encodeURIComponent(t)}&r=${r}${v ? '&v=' + v : ''}${p ? '&p=1' : ''}`, { headers: u ? { Authorization: u.token } : {} }); return { s: x.status, voice: x.headers.get('x-kk-voice'), cache: x.headers.get('cache-control'), type: x.headers.get('content-type'), n: (await x.arrayBuffer()).byteLength }; };

test('Stimme: wählbar im Elternbereich, Probe mit eigenem Satz', async () => {
  const u = await newUser('stimme', 'Papa');
  const { browser, page, errors } = await openApp({ media: true, parentTab: 'games' });
  try {
    await page.evaluate(async (e) => { await Sync.login(e, 'passwort123'); settings.childName = 'Bruno'; saveSettings(); show('parent'); }, u.email); await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => settings.voice === 'chirp'), false, 'ohne Auswahl geht nichts an Google'); assert.equal((await log()).length, 0);
    await page.selectOption('[data-set="voice"]', 'chirp'); await page.fill('#voice-text', 'Super gemacht, Bruno! 🦖'); await page.click('[data-act="voice-test"]');
    await page.waitForFunction(() => Speech.bufs.size === 1); const l = await log(); assert.equal(l.length, 1);
    assert.deepEqual([l[0].key, l[0].input.text, l[0].voice.name, l[0].voice.languageCode, l[0].audioConfig.speakingRate], ['tts-key', 'Super gemacht, Bruno!', 'de-DE-Chirp3-HD-Sulafat', 'de-DE', 0.9]);
    if (SHOTS) { await page.locator('#voice-text').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/stimme.png` }); }
    assert.ok(!(await page.evaluate(() => JSON.stringify(localStorage))).includes('tts-key'), 'Schlüssel bleibt auf dem Server');
    // Nach einem Neustart kommt der Satz vom Gerät selbst, auch ohne Netz
    await page.reload(); await page.waitForTimeout(1200); const off = page.context(); await off.setOffline(true);
    assert.deepEqual(await page.evaluate(async () => { Speech.failUntil = 0; return [Speech.bufs.size, await Speech.server('Super gemacht, Bruno!', 0.92, Speech.seq), Speech.bufs.size]; }), [0, 'chirp', 1], 'Satz liegt auf dem Gerät'); await off.setOffline(false);
    // Monatsgrenze (im Test 600 Zeichen): danach spricht Ramona
    assert.equal((await say(u, 'a'.repeat(400), 'chirp')).voice, 'chirp'); const m = (await log()).length; assert.equal((await say(u, 'b'.repeat(400), 'chirp')).voice, 'ramona'); assert.equal((await log()).length, m, 'Grenze hält');
    await page.evaluate(() => show('parent')); await page.waitForSelector('#voice-text');
    // Google fällt aus: Ramona spricht, und die Probe sagt das
    await page.fill('#voice-text', 'KAPUTT'); await page.click('[data-act="voice-test"]'); await page.waitForFunction(() => /Das war Ramona/.test(document.body.textContent));
    assert.equal(await page.evaluate(() => [...Speech.bufs.keys()].some((k) => k.includes('KAPUTT'))), false, 'Ersatz wird nicht gemerkt'); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Stimme: Zwischenspeicher, Pause nach Fehlern, Ramona als Ersatz', async () => {
  const u = await newUser('stimme2'); assert.equal((await say(null, 'Hallo', 'chirp')).s, 401);
  const n = (await log()).length, a = await say(u, 'Super gemacht, Bruno!', 'chirp', 0.9, 1);
  assert.deepEqual([a.s, a.voice, a.type], [200, 'chirp', 'audio/mpeg']); assert.match(a.cache, /immutable/); assert.equal((await log()).length, n, 'aus dem Zwischenspeicher');
  const b = await say(u, 'Etwas Neues', 'chirp'); assert.deepEqual([b.s, b.voice, b.cache], [200, 'ramona', 'no-store']); assert.equal((await log()).length, n, 'nach einem Fehler eine Minute Pause');
  const c = await say(u, 'Hallo'); assert.deepEqual([c.s, c.voice, c.type], [200, 'ramona', 'audio/wav']); assert.ok(c.n > 1000);
  const k = (await api('/api/kk/config')).d; assert.deepEqual([k.tts, k.chirp], [true, true]); assert.ok(!JSON.stringify(k).includes('tts-key'));
});
