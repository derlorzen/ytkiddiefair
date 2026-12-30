// Dino-Insel: Aufbauspiel über Tage. Bauen, warten, auspacken, Eier, Funde, Dino-Frage, Deko, neue Inseln, Abgleich
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, newUser } from './helpers.mjs';
const SHOTS = process.env.KK_SHOTS, FREE = { gameMinutesWeekday: 60, gameMinutesWeekend: 60 };
const quiet = (page) => page.evaluate(() => { window.said = []; Speech.say = (t) => said.push(t); Speech.sayThen = (t, cb) => { said.push(t); setTimeout(cb, 30); }; device.role = 'kid'; });
const open = (page) => page.evaluate(() => { GameKit.openHub(); GameKit.openGame('insel'); });
const tap = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) throw new Error('fehlt: ' + s); e.dispatchEvent(new MouseEvent('click', { bubbles: true })); }, sel);
const shot = async (page, n) => { if (SHOTS) { await page.waitForTimeout(350); await page.screenshot({ path: `${SHOTS}/insel-${n}.png` }); } };
/** Spielstand mit n fertigen Inseln (die letzte mit `last` Bauwerken). */
const fill = (page, n, last = 12) => page.evaluate(([n, last]) => {
  const I = Insel, s = I._st(); let day = I.dayNo() - 400;
  for (let k = I.count(); k < n; k++) I.found(I.offers()[0] ?? 0);
  for (let k = 0; k < n; k++) for (let j = 0; j < (k === n - 1 ? last : 12); j++) { s.b[`${k}.${j}`] = { k: s.i[k].l[j], ts: k * 100 + j, c: I.COST[j], w: I.NIGHTS[j], n: I.COST[j], f: day, u: 1 }; I.EGGS.forEach((e, q) => { if (e === j + 1) s.d[`${k}.${q}`] = { s: k * 4 + q, h: (k + q) % 7, a: k ? 1 + (q % 7) : 0, d: day, ts: 1 }; }); }
  GameKit.progress.insel.bank = { x: 9000 };
}, [n, last]);

test('Dino-Insel: erster Tag bis zum ersten Dino', async () => {
  const { browser, page, errors } = await openApp({ settings: FREE });
  try {
    await quiet(page); assert.equal(await page.evaluate(() => GameKit.games[0].id), 'insel', 'steht ganz oben');
    await open(page); await page.waitForTimeout(300); assert.match(await page.evaluate(() => said.at(-1)), /Willkommen/); await shot(page, 'start');
    // Bauen: aussuchen, vier Steine legen, sofort auspacken
    await page.click('[data-il="plot:5"]', { force: true }); await shot(page, 'wahl'); const kind = await page.getAttribute('.isl-pick button', 'data-kind');
    await page.click(`[data-kind="${kind}"]`); assert.equal(await page.isVisible('.isl-modal'), true, 'erst beim zweiten Tippen'); await page.click(`[data-kind="${kind}"]`);
    for (let k = 0; k < 2; k++) await tap(page, '[data-il="site:5"]'); await shot(page, 'baustelle');
    for (let k = 0; k < 2; k++) await tap(page, '[data-il="site:5"]');
    await tap(page, '[data-il="open:5"]'); assert.ok(await page.$('[data-il="build:5"]')); assert.equal(await page.evaluate(() => Insel.bricks()), 4);
    // Fund des Tages: genau einer
    await tap(page, '[data-il="find"]'); await shot(page, 'fund'); await page.click('.isl-x'); assert.equal(await page.$('[data-il="find"]'), null);
    // Dino-Frage: erst falsch, dann richtig, einmal am Tag
    await tap(page, '[data-isl="ask"]'); await shot(page, 'frage');
    for (let k = 0; k < 6 && await page.isVisible('.isl-modal'); k++) { const b = await page.$('.isl-modal .g-choice:not([disabled])'); if (b) await b.click(); await page.waitForTimeout(200); }
    await page.waitForFunction(() => document.querySelector('.isl-modal').hidden, null, { timeout: 4000 }); assert.equal(await page.evaluate(() => Insel.bricks()), 6);
    await tap(page, '[data-isl="ask"]'); assert.equal(await page.isVisible('.isl-modal'), false);
    // Zweites Bauwerk dauert eine Nacht, nur eine Baustelle zur gleichen Zeit
    await tap(page, '[data-il="plot:1"]'); for (let k = 0; k < 2; k++) await tap(page, '.isl-pick button'); for (let k = 0; k < 6; k++) await tap(page, '[data-il="site:1"]');
    assert.ok(await page.$('[data-il="wait:1"]')); await tap(page, '[data-il="plot:2"]'); assert.equal(await page.isVisible('.isl-modal'), false); await shot(page, 'warten');
    await page.evaluate(() => { Insel.shift = 1; }); await open(page); await tap(page, '[data-il="open:1"]');
    await page.waitForSelector('[data-egg]'); await shot(page, 'ei'); await page.click('[data-egg]'); assert.ok(await page.$('[data-il="egg:0.0"]'));
    await page.evaluate(() => { Insel.shift = 2; }); await open(page); await tap(page, '[data-il="dino:0.0"]'); assert.match(await page.evaluate(() => said.at(-1)), /^Ich bin /);
    // Monate Pause: nichts ist weg
    await page.evaluate(() => { Insel.shift = 200; }); await open(page); assert.equal(await page.$$eval('[data-il^="build:"]', (l) => l.length), 2); assert.ok(await page.$('[data-il="find"]'));
    // Zurück führt direkt in die Übersicht
    await page.click('#btn-game-back'); assert.equal(await page.evaluate(() => screen), 'games'); await shot(page, 'uebersicht'); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Dino-Insel: Steine aus anderen Spielen mit Tagesgrenze, Deko, neue Insel', async () => {
  const { browser, page, errors } = await openApp({ viewport: { width: 390, height: 844 }, settings: FREE });
  try {
    await quiet(page); const b = () => page.evaluate(() => Insel.bricks()); const was = await b();
    await page.evaluate(() => { GameKit.openGame('zahlen'); GameKit.startLevel(0); GameKit.onWin(3); }); assert.equal(await b(), was + 2);
    await page.evaluate(() => { for (let k = 0; k < 20; k++) Insel.round('memory'); }); assert.equal(await b(), was + 12, 'höchstens 12 am Tag');
    await open(page); await page.waitForTimeout(200); const o = await b();
    await page.evaluate(() => completions.push({ id: 'a', status: 'approved', day: todayKey(), minutes: 5 }, { id: 'b', status: 'pending', day: todayKey(), minutes: 5 })); assert.equal(await b(), o + 3, 'Aufgabe bringt drei Steine');
    // Deko setzen, verschieben, wegräumen
    const out = await page.$$eval('.isl-b', (l) => l.filter((x) => { const r = x.getBoundingClientRect(); return r.left < 16 || r.right > innerWidth - 16 || r.bottom > innerHeight; }).length); assert.equal(out, 0, 'alle Knöpfe passen aufs Handy');
    await tap(page, '[data-isl="deco"]'); await page.click('[data-add="🌻"]'); await page.waitForTimeout(150); const at = () => page.evaluate(() => Object.values(Insel._st().o)[0]);
    const p0 = await at(), box = await page.locator('[data-deco]').boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + 90, box.y + 120, { steps: 5 }); await page.mouse.up();
    const p1 = await at(); assert.ok(p1.x > p0.x && p1.y > p0.y, 'verschoben'); await shot(page, 'deko'); await tap(page, '[data-isl="del"]'); assert.equal((await at()).z, 1); await page.click('.isl-ok');
    // Fertige Insel: Schiff fährt zu einer neuen, die alte bleibt
    await fill(page, 1); await open(page); await tap(page, '[data-isl="map"]'); await shot(page, 'karte'); assert.equal(await page.$$eval('[data-new]', (l) => l.length), 3);
    await page.click('[data-new]'); await page.click('[data-new]'); assert.equal(await page.evaluate(() => Insel.count()), 2); await tap(page, '[data-isl="map"]'); await page.click('[data-isle="0"]'); assert.equal(await page.$$eval('[data-il^="build:"]', (l) => l.length), 12);
    assert.equal(await page.evaluate(() => screen), 'game', 'Inselwechsel bleibt im Spiel'); await tap(page, '[data-isl="album"]'); await shot(page, 'regal'); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Dino-Insel: auch nach Jahren Neues, und der Spielstand bleibt klein', async () => {
  const { browser, page, errors } = await openApp({ settings: FREE });
  try {
    await quiet(page); await fill(page, 40, 6);
    const r = await page.evaluate(() => {
      const I = Insel, B = InselBilder, s = I._st(), out = [], first = Object.values(s.i).slice(0, 12).map((x) => x.t);
      if (new Set(first).size !== 12) out.push('die ersten zwölf Welten wiederholen sich');
      for (const [n, x] of Object.entries(s.i)) if (new Set(x.l).size !== 12 || x.l.some((k) => !B.KIND[k])) out.push('Bauwerke auf Insel ' + n);
      if (new Set(Object.values(s.i).map((x) => x.r + '.' + x.t)).size !== 40) out.push('doppelte Insel');
      if (new Set(Array.from({ length: 117 }, (_, k) => I.findAt(k).e)).size !== 117) out.push('Fundstücke doppelt'); if (I.findAt(117).tier !== 1 || I.findAt(400).tier !== 2) out.push('Stufen');
      if (new Set(Array.from({ length: 160 }, (_, k) => I.dinoName(`${k >> 2}.${k & 3}`))).size !== 160) out.push('Namen doppelt');
      for (let k = 0; k < 1100; k++) { s.f[(20000 + k).toString(36)] = 1; s.q[(20000 + k).toString(36)] = 1; } for (let k = 0; k < 1200; k++) s.o['deko' + k + 'abc'] = { i: k % 40, e: '🌳', x: 0.512, y: 0.334, ts: Date.now() };
      return { out, kb: Math.round(JSON.stringify(GameKit.dataOf('insel')).length / 1024) };
    });
    assert.deepEqual(r.out, []); assert.ok(r.kb < 400, `Spielstand nach gut drei Jahren: ${r.kb} KB`);
    await open(page); await page.waitForTimeout(300); const ms = await page.evaluate(() => { const t = performance.now(); GameKit.inst.redraw(); return performance.now() - t; }); assert.ok(ms < 300, `Neuzeichnen ${ms} ms`);
    if (SHOTS) for (const [n, day, h] of [[0, '2027-07-10', 14], [1, '2027-07-10', 20], [3, '2027-10-30', 17], [4, '2027-12-20', 15], [6, '2027-04-10', 11], [7, '2028-01-15', 12], [9, '2027-05-05', 12], [10, '2027-03-28', 10], [11, '2027-09-20', 12]]) {
      await page.evaluate(([n, day, h]) => { const d = new Date(`${day}T${String(h).padStart(2, '0')}:00`); Insel.shift = (d - Date.now()) / 864e5; GameKit.openHub(); GameKit.openGame('insel'); document.querySelector('[data-isl="map"]').click(); document.querySelector(`[data-isle="${n}"]`).click(); }, [n, day, h]); await shot(page, 'welt' + n);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Dino-Insel: zwei Geräte gleichen sich ohne Verlust ab', async () => {
  const u = await newUser('insel', 'Papa');
  const dev = async () => { const a = await openApp({ settings: FREE }); await quiet(a.page); await a.page.evaluate(async (e) => { await Sync.login(e, 'passwort123'); device.role = 'kid'; saveDevice(); }, u.email); await a.page.waitForTimeout(600); return a; };
  const a = await dev(), b = await dev();
  try {
    await a.page.evaluate(() => { Insel.found(0); Insel.round('zahlen'); const s = Insel._st(); s.b['0.3'] = { k: 'huette', ts: 5, c: 4, w: 0, n: 3, f: 0, u: 0 }; s.o.p = { i: 0, e: '🌳', x: 0.5, y: 0.5, ts: 10 }; });
    await a.page.evaluate(() => GameKit.push('insel')); await b.page.evaluate(() => GameKit.sync());
    assert.equal(await b.page.evaluate(() => Insel._st().b['0.3'].n), 3); assert.equal(await b.page.evaluate(() => Insel.bricks()), 7);
    await b.page.evaluate(() => { const s = Insel._st(); s.b['0.3'].n = 4; s.b['0.3'].f = 9; s.o.p = { z: 1, ts: 20 }; s.f.x1 = 1; Insel.round('zahlen'); }); await a.page.evaluate(() => { Insel._st().q.x1 = 1; });
    await b.page.evaluate(() => GameKit.push('insel')); await a.page.evaluate(() => GameKit.push('insel')); await b.page.evaluate(() => GameKit.sync()); await a.page.evaluate(() => GameKit.sync());
    const get = (x) => x.page.evaluate(() => { const s = Insel._st(); return [s.b['0.3'].n, s.b['0.3'].f, s.o.p.z, s.f.x1, s.q.x1, Insel.bricks()]; });
    assert.deepEqual(await get(a), [4, 9, 1, 1, 1, 10]); assert.deepEqual(await get(b), await get(a));
    // mehr als die früheren 100 KB passen auf den Server
    await a.page.evaluate(async () => { const s = Insel._st(); for (let k = 0; k < 3000; k++) s.o['voll' + k] = { i: 0, e: '🌳', x: 0.5, y: 0.5, ts: 10 }; await GameKit.push('insel'); }); await b.page.evaluate(() => GameKit.sync());
    assert.equal(await b.page.evaluate(() => Object.keys(Insel._st().o).length), 3001); assert.deepEqual([...a.errors, ...b.errors], []);
  } finally { await a.browser.close(); await b.browser.close(); }
});

test('Dino-Insel: auf jedem Bildschirm verdeckt nichts etwas, und alles ist groß genug', async () => {
  await Promise.all([[412, 915], [360, 740], [915, 412], [740, 360], [1280, 800]].map(async ([width, height]) => {
    const { browser, page, errors } = await openApp({ settings: FREE, viewport: { width, height } }), at = `${width}×${height}`;
    try {
      await quiet(page); await open(page); await page.waitForTimeout(300);
      const first = await page.evaluate(() => {
        const box = (e) => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1, view = box(document.querySelector('.isl-view'));
        const plots = [...document.querySelectorAll('[data-il^="plot:"]')].map(box), buttons = [...document.querySelectorAll('.isl-b, .isl-count button')].map(box), find = box(document.querySelector('[data-il="find"] circle'));
        // Mitte jedes Bauplatzes wirklich antippbar?
        const free = [...document.querySelectorAll('[data-il^="plot:"]')].every((p) => { const b = box(p); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('[data-il]') === p; });
        return { n: plots.length, min: Math.min(...plots.map((p) => p.width)), covered: plots.filter((p) => buttons.some((b) => hit(p, b))).length, find: buttons.some((b) => hit(b, find)), inside: find.left >= view.left && find.right <= view.right && find.bottom <= view.bottom + 1, free };
      });
      assert.equal(first.n, 12); assert.ok(first.min >= 64, `${at}: Bauplatz nur ${first.min}px breit`); assert.equal(first.covered, 0, at + ': Knopf verdeckt Bauplatz'); assert.equal(first.find, false, at + ': Knopf verdeckt Fundstück'); assert.ok(first.inside, at + ': Fundstück ragt hinaus'); assert.ok(first.free, at + ': Bauplatz nicht antippbar');
      const fits = (sel) => page.evaluate((sel) => { const c = document.querySelector('.isl-card').getBoundingClientRect(), l = [...document.querySelectorAll(sel)]; return l.length > 1 && c.top >= 0 && c.bottom <= innerHeight + 1 && l.every((e) => { const b = e.getBoundingClientRect(); return b.top >= c.top && b.bottom <= c.bottom && b.left >= c.left && b.right <= c.right; }); }, sel);
      await tap(page, '[data-il="plot:0"]'); await page.waitForTimeout(450); assert.ok(await fits('[data-kind]'), at + ': Auswahl abgeschnitten'); await tap(page, '[data-isl-x]');
      for (let k = 0; k < 6; k++) { await tap(page, '[data-isl="ask"]'); await page.waitForTimeout(450); assert.ok(await fits('.isl-modal .g-choice'), at + ': Antworten abgeschnitten'); await tap(page, '[data-isl-x]'); }
      // Ein Stein mehr zeichnet nur die Baustelle neu, der Rest bleibt stehen
      await tap(page, '[data-il="plot:0"]'); await tap(page, '[data-kind]'); await tap(page, '[data-kind].on');
      assert.ok(await page.evaluate(() => { const a = document.querySelector('.il-svg'), other = document.querySelector('[data-il="plot:5"]'); document.querySelector('[data-il="site:0"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); return a.isConnected && other.isConnected; }), at + ': Szene springt beim Bauen');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  }));
});
