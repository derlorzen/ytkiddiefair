// Zugang teilen (Einladungslink) und die weichen Geräusche in Bruno
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, newUser, api, APP } from './helpers.mjs';

const signIn = (page, email) => page.evaluate(async (e) => { device.role = 'parent'; saveDevice(); await Sync.login(e, 'passwort123'); show('parent'); }, email);
const familyPanel = async (page) => {
  await page.click(`[data-ptab="${await page.evaluate(() => $('#family-panel').closest('.ptab-page').dataset.page)}"]`);
  await page.waitForSelector('#family-panel .fam-row');
};

test('Zugang teilen: Teilen-Menü, Knöpfe, Link öffnet das Formular mit Code', async () => {
  const A = await newUser('teilen', 'Papa');
  const { browser, page, errors } = await openApp({
    viewport: { width: 390, height: 844 },
    before: (p) => p.addInitScript(() => { window.shared = []; navigator.share = async (d) => { shared.push(d); }; }),
  });
  try {
    await signIn(page, A.email); await familyPanel(page);
    await page.click('#family-panel [data-share]');
    await page.waitForSelector('.invite-code'); await page.waitForFunction(() => shared.length === 1);
    const code = await page.textContent('.invite-code');
    const text = await page.evaluate(() => shared[0].text);
    assert.ok(text.includes(`/#einladung=${code}`), text);
    assert.ok((await page.getAttribute('.invite-share a[href^="https://wa.me/"]', 'href')).includes(encodeURIComponent('#einladung=' + code)));
    assert.ok(await page.$('.invite-share a[href^="mailto:"]'));
    await page.click('[data-act="fam-share"]'); await page.waitForFunction(() => shared.length === 2);
    assert.equal(await page.textContent('.invite-code'), code, 'erneut teilen behält den Code');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, 'passt aufs Handy');
    if (process.env.SHOT) await (await page.$('#family-panel')).screenshot({ path: process.env.SHOT });

    // Frisches Handy: Link öffnen, Konto anlegen, dabei
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p2 = await ctx.newPage(); p2.on('pageerror', (e) => errors.push(e.message));
    const pb = await page.evaluate(() => Sync.url);
    await p2.addInitScript((u) => localStorage.setItem('kk.server', JSON.stringify(u)), pb);
    await p2.goto(`${APP}/#einladung=${code}`);
    await p2.waitForSelector('#acc-code');
    assert.equal(await p2.inputValue('#acc-code'), code);
    assert.equal(new URL(p2.url()).hash, '', 'Code steht nicht mehr in der Adresse');
    const email = `mama${Date.now()}@t.local`;
    await p2.fill('#acc-name', 'Mama'); await p2.fill('#acc-email', email); await p2.fill('#acc-pass', 'passwort123');
    await p2.click('#acc-form [type=submit]');
    await p2.waitForSelector('.role-cards');
    const fam = (await api('/api/kk/family', { token: A.token })).d;
    assert.deepEqual(fam.members.map((m) => m.name), ['Papa', 'Mama']);
    assert.equal(fam.invite, null, 'Code ist verbraucht');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Ohne Teilen-Menü: Link kopieren; Kindergerät verlangt die PIN', async () => {
  const A = await newUser('kopie', 'Papa');
  const { browser, page, errors } = await openApp({
    before: (p) => p.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); window.copied = ''; navigator.clipboard.writeText = async (t) => { copied = t; }; }),
  });
  try {
    await signIn(page, A.email); await familyPanel(page);
    await page.click('#family-panel [data-share]'); await page.waitForSelector('.invite-code');
    assert.equal(await page.$('[data-act="fam-share"]'), null);
    await page.click('[data-act="fam-copy"]');
    assert.ok((await page.evaluate(() => copied)).includes('#einladung='));

    const kid = await (await browser.newContext()).newPage();
    await kid.addInitScript(() => localStorage.setItem('kk.settings', JSON.stringify({ pinHash: 'x', sources: [] })));
    await kid.addInitScript((u) => localStorage.setItem('kk.server', JSON.stringify(u)), await page.evaluate(() => Sync.url));
    await kid.goto(`${APP}/#einladung=ABC234`);
    await kid.waitForFunction(() => !document.querySelector('#pin-modal').hidden);
    assert.equal(await kid.$('#acc-code'), null, 'Formular erst nach der PIN');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Bruno: eigene leise Geräusche, andere Spiele unverändert, Musik gleich', async () => {
  const { browser, page, errors } = await openApp({ settings: { gameMinutesWeekday: 60, gameMinutesWeekend: 60 } });
  try {
    const r = await page.evaluate(async () => {
      Speech.say = () => {};
      GameKit.openGame('bruno'); GameKit.startLevel(0);
      const set = Sfx.set; await Sfx.setLoading.bruno; Sfx.preload(); await Sfx.loading;
      const names = Object.keys(Sfx.SETS.bruno);
      // Lautheit: lautestes 80-ms-Stück
      const loud = (b) => { const d = b.getChannelData(0), n = Math.round(b.sampleRate * 0.08); let m = 0;
        for (let i = 0; i < d.length; i += n >> 2) { let q = 0; for (let k = i; k < Math.min(d.length, i + n); k++) q += d[k] * d[k]; m = Math.max(m, q); } return Math.sqrt(m / n); };
      const out = { set, track: Music.track, level: Music.level, missing: names.filter((n) => !Sfx.buf['bruno/' + n]),
        louder: names.filter((n) => loud(Sfx.buf['bruno/' + n]) * Sfx.SETS.bruno[n] >= 0.7 * loud(Sfx.buf[n]) * (Sfx.VOL[n] || 0.7)) };
      for (const n of names) Sfx.play(n);
      GameKit.openHub(); out.after = Sfx.set; return out;
    });
    assert.deepEqual(r, { set: 'bruno', track: 'bruno', level: 0.32, missing: [], louder: [], after: '' });
    // Alle Geräusche, die Bruno benutzt, gibt es auch in der weichen Fassung
    const used = [...(await (await fetch(APP + '/js/games/bruno.js')).text()).matchAll(/sfx\('(\w+)'/g)].map((m) => m[1]);
    const have = await page.evaluate(() => Object.keys(Sfx.SETS.bruno));
    assert.deepEqual([...new Set(used)].filter((n) => !have.includes(n)), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
