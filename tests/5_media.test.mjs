// Berechtigungen im Elternbereich: Knopf auf jedem Gerät, Hilfe bei Ablehnung
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp } from './helpers.mjs';

test('Kamera & Mikrofon: Knopf auch auf dem Eltern-Handy, Status nach dem Erlauben', async () => {
  const { browser, page, errors } = await openApp({ media: true, viewport: { width: 390, height: 844 }, parentTab: 'device' });
  try {
    await page.evaluate(() => { device.role = 'parent'; saveDevice(); show('parent'); });
    await page.waitForTimeout(600);
    assert.ok(await page.$('[data-act="media-allow"]'), 'Knopf vorhanden');
    await page.click('[data-act="media-allow"]'); await page.waitForTimeout(1200);
    const st = await page.textContent('#media-state');
    assert.match(st, /Kamera: erlaubt/); assert.match(st, /Mikrofon: erlaubt/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Kamera & Mikrofon abgelehnt (Android-App): Knopf zu den App-Berechtigungen', async () => {
  const { browser, page, errors } = await openApp({ viewport: { width: 390, height: 844 }, parentTab: 'device' });
  try {
    await page.evaluate(() => {
      device.role = 'kid'; saveDevice();
      window.calls = []; Native.available = true;
      Native.call = async (cmd) => { calls.push(cmd); return cmd === 'mediaStatus' ? { camera: false, mic: false, hasCamera: true, appSettings: true } : cmd === 'status' ? null : {}; };
      navigator.mediaDevices.getUserMedia = async () => { const e = new Error('Permission denied'); e.name = 'NotAllowedError'; throw e; };
      show('parent');
    });
    await page.waitForTimeout(600);
    await page.click('[data-act="media-allow"]'); await page.waitForTimeout(800);
    assert.match(await page.textContent('#media-state'), /Kamera: abgelehnt/);
    assert.ok(await page.$('[data-native="openAppSettings"]'), 'Knopf zu den App-Berechtigungen');
    assert.ok((await page.evaluate(() => calls)).includes('mediaPermission'), 'App wurde um Nachfrage gebeten');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
