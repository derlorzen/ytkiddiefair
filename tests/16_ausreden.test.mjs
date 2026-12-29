// Stimme ausreden lassen: im Merk-Zug wird jedes Tier ganz genannt, auch wenn der Ton spät kommt; Quiz wartet auf das Lob
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, newUser } from './helpers.mjs';

test('Merk-Zug: jedes Tier wird vollständig genannt, auch bei langsamer Stimme', async () => {
  const u = await newUser('zug'); const { browser, page, errors } = await openApp({ media: true, settings: { gameMinutesWeekday: 60, gameMinutesWeekend: 60 } });
  try {
    await page.evaluate(async (e) => { await Sync.login(e, 'passwort123'); device.role = 'kid'; }, u.email); await page.waitForTimeout(600);
    // Jeder Ton braucht 1,5 Sekunden zum Laden und dauert 1,4 Sekunden
    await page.evaluate(() => {
      window.log = []; Speech.preload = async () => {}; const ctx = Sfx.audio(), buf = ctx.createBuffer(1, Math.round(ctx.sampleRate * 1.4), ctx.sampleRate);
      Speech.load = async (t) => { await new Promise((r) => setTimeout(r, 1500)); return { buf, used: 'ramona' }; };
      const make = ctx.createBufferSource.bind(ctx); ctx.createBufferSource = () => { const s = make(), start = s.start.bind(s); s.start = (...a) => { if (s.buffer === buf) { const x = { from: performance.now(), to: 0 }; log.push(x); s.addEventListener('ended', () => { x.to = performance.now(); }); } return start(...a); }; return s; };
      GameKit.openGame('merkzug'); GameKit.startLevel(2); document.querySelector('.merk-start button').click(); log.length = 0;
    });
    // „Schau genau!“ und drei Tiere: vier Töne, keiner überlappt oder abgeschnitten
    await page.waitForFunction(() => log.filter((x) => x.to).length >= 4, null, { timeout: 25000 });
    const l = await page.evaluate(() => log.slice(0, 4)); for (const x of l) assert.ok(x.to - x.from > 1250, `abgeschnitten nach ${Math.round(x.to - x.from)} ms`);
    assert.equal(await page.evaluate(() => document.querySelectorAll('.merk-train .wagon').length), 3); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Stimme: vorab geladen, ohne doppelte Anfragen, und Abbruch hält nichts auf', async () => {
  const u = await newUser('vorab'); const { browser, page, errors } = await openApp({ media: true });
  try {
    await page.evaluate(async (e) => { await Sync.login(e, 'passwort123'); }, u.email); await page.waitForTimeout(500); let n = 0; page.on('request', (r) => { if (r.url().includes('/api/kk/tts') && r.method() === 'GET') n++; });
    await page.evaluate(() => Promise.all([Speech.preload(['Hund', 'Hase', 'Hund']), Speech.preload(['Hase'])])); assert.equal(n, 2); await page.evaluate(() => Speech.say('Hund')); await page.waitForTimeout(200); assert.equal(n, 2);
    const ms = await page.evaluate(() => new Promise((r) => { Speech.endAt = Infinity; Speech.stop(); const t = Date.now(); Speech.whenQuiet(() => r(Date.now() - t), 50); })); assert.ok(ms < 400, `${ms} ms`);
    const cap = await page.evaluate(() => new Promise((r) => { Speech.endAt = Infinity; const t = Date.now(); Speech.whenQuiet(() => r(Date.now() - t), 100, 300); })); assert.ok(cap >= 390 && cap < 900, `${cap} ms`); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
