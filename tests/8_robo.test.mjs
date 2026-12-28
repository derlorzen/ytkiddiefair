// Robo-Pfad: Robo steht genau auf seinem Feld, alles ist sichtbar, Level lassen sich lösen
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './helpers.mjs';
const SHOTS = process.env.KK_SHOTS;

for (const vp of [{ width: 1100, height: 800, name: 'tablet' }, { width: 390, height: 844, name: 'handy' }, { width: 844, height: 390, name: 'quer' }, { width: 800, height: 1280, name: 'hoch' }]) {
  test(`Robo-Pfad (${vp.name}): Robo steht auf seinem Feld`, async () => {
    const { browser, page, errors } = await openApp({ viewport: vp, settings: { gameMinutesWeekday: 60, gameMinutesWeekend: 60 } });
    try {
      await page.evaluate(() => { Speech.say = () => {}; GameKit.openGame('robo'); });
      if (vp.name === 'quer') await page.addStyleTag({ content: '* { font-family: "DejaVu Sans", Verdana, sans-serif !important; }' });   // andere Schrift als auf dem Entwicklungsrechner
      for (const lv of [0, 11, 23, 35, 47, 59]) {
        await page.evaluate((l) => GameKit.startLevel(l), lv); await page.waitForTimeout(250);
        const r = await page.evaluate((l) => {
          const m = GameKit.get('robo')._makeLevel(l).map, box = (q) => { const b = (typeof q === 'string' ? document.querySelector(q) : q).getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
          return { bot: box('.bot'), tile: box(document.querySelectorAll('.rt')[m.start[1] * m.W + m.start[0]]), board: box('.robo-board'), wrap: box('.robo-board-wrap'), run: box('[data-act="run"]'), clear: box('[data-act="clear"]'), pal: box('.robo-palette'), side: box('.robo-side') };
        }, lv);
        const cell = r.tile.r - r.tile.l, tag = `Level ${lv + 1}`;
        assert.ok(cell > 28, `${tag}: Feldgröße ${cell}`);
        assert.ok(Math.abs((r.bot.l + r.bot.r) / 2 - (r.tile.l + r.tile.r) / 2) < cell * 0.03, `${tag}: Robo mittig`);
        assert.ok(r.bot.b < r.tile.b && r.bot.b > r.tile.b - cell * 0.2 && r.bot.t >= r.tile.t - 1, `${tag}: Füße im Feld`);
        for (const k of ['board', 'run', 'clear', 'pal']) assert.ok(r[k].l >= 0 && r[k].r <= vp.width && r[k].t >= 0 && r[k].b <= vp.height, `${tag}: ${k} sichtbar ${JSON.stringify(r[k])}`);
        assert.ok(r.board.b <= r.pal.t || r.board.r <= r.pal.l, `${tag}: Brett und Knöpfe überlappen nicht`);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/robo-${vp.name}-${lv + 1}.png` });
      }
      // Level 1 lösen: kürzesten Weg suchen und antippen
      await page.evaluate(() => GameKit.startLevel(0));
      const path = await page.evaluate(() => {
        const m = GameKit.get('robo')._makeLevel(0).map, D = { U: [0, -1], R: [1, 0], D: [0, 1], L: [-1, 0] }; const q = [[m.start, []]], seen = new Set([m.start.join()]);
        while (q.length) { const [[x, y], p] = q.shift(); if (x === m.flag[0] && y === m.flag[1]) return p;
          for (const k in D) { const a = x + D[k][0], b = y + D[k][1]; if (a < 0 || b < 0 || a >= m.W || b >= m.H || '#~'.includes(m.grid[b][a]) || seen.has(a + ',' + b)) continue; seen.add(a + ',' + b); q.push([[a, b], [...p, k]]); } }
      });
      for (const c of path) await page.click(`.rcmd[data-cmd="${c}"]`);
      assert.equal(await page.locator('[data-chips="main"] .rchip').count(), path.length);
      await page.click('[data-act="run"]');
      await page.waitForFunction(() => (GameKit.progress.robo?.stars || {})[0] === 3, null, { timeout: 8000 });
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
