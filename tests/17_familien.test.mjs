// Weitere Familien: Update mit Altbestand, Startlink, Start-Kanäle, Name des Kindes, gemeinsame Stimme, Betreiber, Konto löschen
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openApp, sleep } from './helpers.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), SHOTS = process.env.KK_SHOTS, G = process.env.KK_G, BIN = process.env.KK_PB_BIN;
const PORT = process.env.KK_PB2_PORT, URL2 = `http://127.0.0.1:${PORT}`, NEW = '1767600000_start.js', PW = 'passwort123';
const work = mkdtempSync(join(tmpdir(), 'kk-fam-')), dir = '--dir=' + join(work, 'pb_data');
let pb, papa;
const call = async (path, { token, method = 'GET', body, ip } = {}) => { const r = await fetch(URL2 + path, { method, headers: { ...(token ? { Authorization: token } : {}), ...(body ? { 'content-type': 'application/json' } : {}), ...(ip ? { 'X-Forwarded-For': ip } : {}) }, body: body && JSON.stringify(body) }); const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; } return { s: r.status, d, h: r.headers }; };
const start = async (env = {}) => { pb = spawn(BIN, ['serve', '--http=127.0.0.1:' + PORT, dir], { cwd: work, stdio: 'ignore', env: { ...process.env, KK_MAX_USERS: '1', KK_GOOGLE_TTS_KEY: 'k', KK_GOOGLE_TTS_API: G, KK_GOOGLE_TTS_LIMIT: '100000', KK_GOOGLE_TTS_FAMILY: '300', ...env } }); for (let i = 0; i < 60; i++) { try { if ((await fetch(URL2 + '/api/health')).ok) return; } catch { /* startet */ } await sleep(200); } throw new Error('PocketBase startet nicht'); };
const stop = () => new Promise((r) => { pb.once('exit', r); pb.kill(); });
const login = async (email) => (await call('/api/collections/users/auth-with-password', { method: 'POST', body: { identity: email, password: PW } })).d;
const ch = (id, title, x = {}) => ({ key: 'channel:' + id, type: 'channel', id, title, thumb: '', enabled: true, ...x });

before(async () => {
  // Stand vor dem Update: eine Familie mit Kanälen, Playlist, Schlüssel und PIN, dazu ein zweiter Elternteil
  cpSync(join(root, 'server/pb_migrations'), join(work, 'pb_migrations'), { recursive: true }); rmSync(join(work, 'pb_migrations', NEW));
  execFileSync(BIN, ['superuser', 'upsert', 'admin@test.local', 'adminadmin123', dir], { cwd: work, stdio: 'ignore' });
  await start();
  await call('/api/collections/users/records', { method: 'POST', body: { email: 'papa@t.local', password: PW, passwordConfirm: PW } }); papa = await login('papa@t.local');
  const settings = { pinHash: 'geheim', apiKey: 'AIzaGEHEIM', childName: 'Bruno', hideShorts: true, hiddenVideos: { abc: true }, sources: [ch('UC1', 'Eins'), ch('UC2', 'Zwei'), ch('UC3', 'Aus', { enabled: false }), { key: 'playlist:PL1', type: 'playlist', id: 'PL1', title: 'Familie privat', enabled: true }] };
  assert.equal((await call('/api/collections/families/records', { method: 'POST', token: papa.token, body: { owner: papa.record.id, settings } })).s, 200);
  await stop();
  cpSync(join(root, 'server/pb_migrations', NEW), join(work, 'pb_migrations', NEW)); cpSync(join(root, 'server/pb_hooks'), join(work, 'pb_hooks'), { recursive: true });
  await start(); papa = await login('papa@t.local');
});
after(async () => { if (pb) await stop(); rmSync(work, { recursive: true, force: true }); });
const op = (body, token = papa.token) => call('/api/kk/operator', body ? { method: 'POST', token, body } : { token });
const signup = (email, code, ip) => call('/api/collections/users/records', { method: 'POST', ip, body: { email, password: PW, passwordConfirm: PW, ...(code ? { start: code } : {}) } });

test('Update: bisherige Familie wird Betreiber, nur ihre aktiven Kanäle werden Vorlage', async () => {
  const t = (await call('/api/kk/vorlage', { token: papa.token })).d;
  assert.deepEqual(t.sources.map((x) => x.id), ['UC1', 'UC2']); assert.deepEqual(t.hiddenVideos, { abc: true });
  assert.ok(!/GEHEIM|geheim|Bruno|privat/.test(JSON.stringify(t)), 'nichts Persönliches in der Vorlage');
  const c = (await call('/api/kk/config', { token: papa.token })).d; assert.deepEqual([c.op, c.opFamily, c.signup], [true, true, 'code']);
  const fam = (await call('/api/collections/families/records', { token: papa.token })).d.items[0].settings; assert.deepEqual([fam.childName, fam.sources.length, fam.pinHash], ['Bruno', 4, 'geheim'], 'eigene Einstellungen unverändert');
  assert.equal((await call('/api/kk/vorlage')).s, 401); assert.equal((await op(null, '')).s, 401);
});

test('Startlink: erst mit Anbieterangaben, begrenzte Plätze, Falsche werden gebremst', async () => {
  assert.equal((await signup('x1@t.local')).s, 400, 'ohne Link geschlossen');
  assert.match((await op({ do: 'start', max: 1 })).d.message, /Anbieterangaben/);
  await op({ do: 'imprint', text: 'Papa Beispiel\nWeg 1\n12345 Ort\n<b>x</b>' }); assert.match((await call('/api/kk/legal')).d.imprint, /Papa Beispiel/);
  const code = (await op({ do: 'start', max: 1, days: 14 })).d.codes[0].code; assert.match(code, /^[A-Z2-9]{8}$/);
  assert.equal((await signup('kaputt', code)).s, 400); assert.equal((await op()).d.codes[0].uses, 0, 'Fehlversuch verbraucht keinen Platz');
  const r = await Promise.all([1, 2, 3, 4].map((k) => signup(`gleich${k}@t.local`, code))); assert.equal(r.filter((x) => x.s === 200).length, 1, 'nur ein Platz, auch bei gleichzeitigen Anmeldungen');
  assert.equal((await op()).d.codes[0].uses, 1); await op({ do: 'stop', code });
  for (let k = 0; k < 10; k++) await signup(`f${k}@t.local`, 'FALSCH99', '198.51.100.7');
  assert.equal((await signup('f11@t.local', 'FALSCH99', '198.51.100.7')).s, 429); assert.equal((await signup('f12@t.local', 'FALSCH99', '198.51.100.8')).s, 400, 'andere Adresse bleibt frei');
  assert.equal((await signup('f13@t.local', 'FALSCH99', '203.0.113.5, 198.51.100.7')).s, 429, 'vorgetäuschte Adresse hilft nicht');
  const tries = []; for (let k = 0; k < 21; k++) tries.push((await call('/api/collections/users/auth-with-password', { method: 'POST', ip: '198.51.100.9', body: { identity: 'niemand@t.local', password: 'falsch' } })).s);
  assert.deepEqual([tries[0], tries[20]], [400, 429], 'Passwort-Raten wird gebremst');
});

test('Neue Familie: Link öffnen, Name eingeben, eigene Einstellungen, Name nur einzeln erzeugt, Konto löschen', async () => {
  const code = (await op({ do: 'start', max: 5 })).d.codes[0].code;
  const { browser, page, errors } = await openApp({ media: true, viewport: { width: 412, height: 915 }, settings: { pinHash: null }, before: (p) => p.addInitScript((u) => { localStorage.setItem('kk.server', JSON.stringify(u)); }, URL2) });
  try {
    await page.evaluate((c) => { location.hash = '#start=' + c; }, code); await page.waitForSelector('#acc-start'); assert.equal(await page.inputValue('#acc-start'), code);
    await page.fill('#acc-child', 'Mia'); await page.fill('#acc-email', 'mama@t.local'); await page.fill('#acc-pass', PW);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/familie-start.png` });
    await page.click('#acc-form [type=submit]'); assert.equal(await page.evaluate(() => Sync.loggedIn), false, 'ohne Zustimmung geht es nicht weiter');
    await page.check('#acc-ok'); await page.click('#acc-form [type=submit]'); await page.waitForSelector('[data-role="kid"]');
    assert.deepEqual(await page.evaluate(() => [settings.childName, settings.voice, settings.sources.map((s) => s.id), settings.apiKey, settings.pinHash, Sync.op, GameKit.get('bruno').title]), ['Mia', 'chirp', ['UC1', 'UC2'], '', null, false, 'Mia im Dino-Land']);
    const mama = await login('mama@t.local'), f = (await call('/api/collections/families/records', { token: mama.token })).d; assert.deepEqual([f.totalItems, f.items[0].settings.childName], [1, 'Mia'], 'sieht nur die eigene Familie'); assert.equal((await op(null, mama.token)).s, 403);

    // Stimme: Papa hat den Satz schon gehört, für Mia entsteht nur noch der Name
    const log = async () => (await (await fetch(G + '/tts-log')).json()).map((x) => x.input.text), tts = (t, token, p = '') => call(`/api/kk/tts?t=${encodeURIComponent(t)}&r=0.9&v=chirp${p}`, { token });
    const line = 'Schön, dass du da bist! Was möchtest du spielen?'; assert.equal((await tts(line, papa.token)).h.get('x-kk-voice'), 'chirp');
    const n = (await log()).length; await page.evaluate(async (l) => { Speech.failUntil = 0; await Speech.say(l, { name: true }); }, line); assert.deepEqual((await log()).slice(n), ['Mia!']);
    assert.equal(readdirSync(join(work, 'pb_data/tts')).filter((x) => /^p-.*mp3$/.test(x)).length, 1, 'Name liegt getrennt');
    assert.deepEqual(await page.evaluate(() => { settings.childName = 'Ben'; const r = [Speech.personal('Hallo Ben!'), Speech.personal('Wir geben nicht auf.')]; settings.childName = 'Mia'; return r; }), [true, false]);
    // Eine Familie kann das Kontingent nicht allein verbrauchen (hier 300 Zeichen), der Betreiber ist ausgenommen
    assert.equal((await tts('a'.repeat(250), mama.token)).h.get('x-kk-voice'), 'chirp'); const m = (await log()).length; await tts('b'.repeat(250), mama.token); assert.equal((await log()).length, m);
    assert.equal((await tts('b'.repeat(250), papa.token)).h.get('x-kk-voice'), 'chirp'); assert.equal((await tts('b'.repeat(250), mama.token)).h.get('x-kk-voice'), 'chirp', 'Vorhandenes gibt es weiter');

    await page.evaluate(() => { settings.pinHash = 'x'; setParentTab('device'); show('parent'); }); await page.waitForSelector('[data-op="delete"]'); assert.equal(await page.locator('#op-panel').count(), 0); assert.equal(await page.evaluate(() => apkFile()), 'kinderkino-freunde-1.5.apk');
    await page.fill('#child-name', 'Emma'); await page.locator('#child-name').blur(); assert.equal(await page.evaluate(() => settings.childName), 'Emma');
    await Promise.all([page.waitForEvent('load'), page.click('[data-op="delete"]')]); assert.ok(!(await login('mama@t.local')).token, 'Konto weg');
    const su = (await call('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: 'admin@test.local', password: 'adminadmin123' } })).d.token;
    assert.equal((await call('/api/collections/families/records', { token: su })).d.items.some((x) => x.owner === mama.record.id), false, 'Familiendaten weg'); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Betreiber-Bereich: Angaben, Kanäle speichern, Link teilen; Rechtsseite zeigt Angaben als Text', async () => {
  const { browser, page, errors } = await openApp({ viewport: { width: 412, height: 915 }, parentTab: 'device', before: (p) => p.addInitScript((u) => { localStorage.setItem('kk.server', JSON.stringify(u)); }, URL2) });
  try {
    await page.evaluate(async (pw) => { await Sync.login('papa@t.local', pw); show('parent'); }, PW); await page.waitForSelector('[data-op="template"]');
    await page.evaluate(() => { settings.sources[1].enabled = false; saveSettings(); }); await sleep(1500); await page.click('[data-op="template"]'); await page.waitForFunction(() => Start.data.template.n === 1);
    await page.click('[data-op="start"]'); await page.waitForFunction(() => Start.data.codes.length === 2); assert.match(decodeURIComponent(await page.locator('#op-panel a[href*="wa.me"]').first().getAttribute('href')), /#start=[A-Z2-9]{8}[\s\S]*kinderkino-freunde-1\.5\.apk/); assert.equal(await page.evaluate(() => apkFile()), 'kinderkino-1.5.apk');
    if (SHOTS) { await page.locator('#op-panel').screenshot({ path: `${SHOTS}/familie-betreiber.png` }); await page.locator('#child-name').scrollIntoViewIfNeeded(); }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'nichts ragt hinaus');
    await page.route('**/api/kk/legal', async (r) => r.fulfill({ json: (await call('/api/kk/legal')).d })); await page.goto(page.url().replace(/\?.*/, 'recht.html')); await page.waitForFunction(() => /Papa Beispiel/.test(document.body.textContent));
    assert.equal(await page.locator('[data-imprint] b').count(), 0); if (SHOTS) await page.screenshot({ path: `${SHOTS}/familie-recht.png` }); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
