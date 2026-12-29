// Bruno der Forscher: In allen Leveln sind Ziel, Knochen, Kisten und Plattformen erreichbar; Gruben sehen sauber aus
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './helpers.mjs';
import { wege } from './bruno-wege.mjs';
const SHOTS = process.env.KK_SHOTS;

test('Bruno: alles in allen 32 Leveln ist erreichbar', async () => {
  const { browser, page } = await openApp();
  try {
    const bad = []; for (let li = 0; li < 32; li++) { const r = await page.evaluate(wege, [li]); if (!r.goal || r.bones.length || r.boxes.length || r.plat.length) bad.push(r); }
    assert.deepEqual(bad, []);
    // Gegenprobe: mit der früheren Sprungkraft fallen die unerreichbaren Plattformen auf
    assert.ok((await page.evaluate(wege, [10, { JUMP: 0.43, CUT: 2.2 }])).plat.length > 0);
  } finally { await browser.close(); }
});

test('Bruno: echter Sprung reicht auf eine Plattform vier Kacheln über dem Boden', async () => {
  const { browser, page, errors } = await openApp({ viewport: { width: 390, height: 844 }, settings: { gameMinutesWeekday: 60, gameMinutesWeekend: 60 } });
  try {
    await page.evaluate(() => { Speech.say = () => {}; GameKit.openHub(); GameKit.openGame('bruno'); GameKit.startLevel(13); }); await page.waitForFunction(() => GameKit.inst._state().ready);
    const rise = await page.evaluate(async () => { const s = GameKit.inst._state().P, i = GameKit.inst._input; const y0 = s.y; let top = y0; i.jump = i.jumpEdge = true; for (let k = 0; k < 90; k++) { await new Promise(requestAnimationFrame); top = Math.min(top, s.y); } i.jump = false; return y0 - top; });
    assert.ok(rise > 4.3 && rise < 4.8, `Sprunghöhe ${rise}`);
    await page.evaluate(() => { const L = GameKit.games.find((g) => g.id === 'bruno')._gen(13); let x = 14; while (L.map[13][x] === '#') x++; const P = GameKit.inst._state().P; P.x = x - 1; P.y = L.map.findIndex((r) => r[x - 1] === '#') - 1; P.vy = 0; });
    await page.waitForTimeout(1200); if (SHOTS) await page.screenshot({ path: `${SHOTS}/br0.png` }); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Bruno: Handy im Querformat zeigt einen Ausschnitt mit großen Figuren, Tasten im Bild', async () => {
  await Promise.all([[844, 390], [740, 360], [667, 375]].map(async ([width, height]) => {
    const { browser, page, errors } = await openApp({ viewport: { width, height }, settings: { gameMinutesWeekday: 60, gameMinutesWeekend: 60 } });
    try {
      await page.evaluate(() => { Speech.say = () => {}; GameKit.openHub(); GameKit.openGame('bruno'); GameKit.startLevel(13); }); await page.waitForFunction(() => GameKit.inst._state().ready); await page.waitForTimeout(500);
      const r = await page.evaluate(() => { const s = GameKit.inst._state(), c = document.querySelector('.bruno-wrap canvas').getBoundingClientRect(); return { cols: s.viewW, rows: s.viewH, T: s.T, share: c.height / innerHeight, out: [...document.querySelectorAll('.bruno-pad button, .bruno-hud')].filter((b) => { const q = b.getBoundingClientRect(); return q.top < c.top || q.bottom > c.bottom + 1 || q.left < 0 || q.right > innerWidth; }).length }; });
      assert.ok(r.cols < 24 && r.rows < 8 && r.T >= 36, JSON.stringify(r)); assert.ok(r.share > 0.65, `Spielfeld nur ${r.share}`); assert.equal(r.out, 0, 'Tasten im Spielfeld');
      const x0 = await page.evaluate(() => GameKit.inst._state().P.x); const b = await page.locator('[data-p="right"]').boundingBox(); await page.mouse.move(b.x + 30, b.y + 30); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up(); assert.ok(await page.evaluate(() => GameKit.inst._state().P.x) > x0 + 1, 'läuft');
      if (SHOTS) { await page.evaluate(() => { const L = GameKit.games.find((g) => g.id === 'bruno')._gen(13); let x = 14; while (L.map[13][x] === '#') x++; const P = GameKit.inst._state().P; P.x = x - 1; P.y = L.map.findIndex((q) => q[x - 1] === '#') - 1; P.vy = 0; }); await page.waitForTimeout(1200); await page.screenshot({ path: `${SHOTS}/quer${width}.png` }); }
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  }));
});
