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
