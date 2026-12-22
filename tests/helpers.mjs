// Gemeinsame Hilfen für die Tests
import { chromium } from 'playwright';

export const APP = process.env.KK_APP || 'http://localhost:8765';
export const PB = process.env.KK_PB || 'http://127.0.0.1:8091';

/** Server-Aufruf; liefert { s: Status, d: Antwort }. raw: Body unverändert senden. */
export async function api(path, { token, method = 'GET', body, raw } = {}) {
  const r = await fetch(PB + path, {
    method, redirect: 'manual',
    headers: { ...(token ? { Authorization: token } : {}), ...(body && !raw ? { 'content-type': 'application/json' } : {}) },
    body: raw ? body : body ? JSON.stringify(body) : undefined,
  });
  const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; }
  return { s: r.status, d, loc: r.headers.get('location') };
}

let su = null;
export async function superuser() {
  if (!su) su = (await api('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: 'admin@test.local', password: 'adminadmin123' } })).d.token;
  return su;
}

let seq = 0;
/** Neues Elternkonto; liefert { token, id, email }. */
export async function newUser(prefix = 'u', name = '') {
  const email = `${prefix}${Date.now()}${++seq}@t.local`;
  await api('/api/collections/users/records', { token: await superuser(), method: 'POST', body: { email, password: 'passwort123', passwordConfirm: 'passwort123', name } });
  return login(email);
}
export async function login(email) {
  const a = (await api('/api/collections/users/auth-with-password', { method: 'POST', body: { identity: email, password: 'passwort123' } })).d;
  return { token: a.token, id: a.record.id, email, record: a.record };
}

/** Browser + Seite mit Fehlersammlung. settings: Startwerte für kk.settings. */
export async function openApp({ viewport = { width: 1100, height: 800 }, settings = {}, parentTab, media = false, before } = {}) {
  const browser = await chromium.launch({ args: media ? ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] : [] });
  const ctx = await browser.newContext({ viewport, acceptDownloads: true, ...(media ? { permissions: ['camera', 'microphone'] } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.addInitScript(([pb, s, tab]) => {
    localStorage.setItem('kk.server', JSON.stringify(pb));
    if (!localStorage.getItem('kk.settings')) localStorage.setItem('kk.settings', JSON.stringify({ pinHash: 'x', sources: [], ...s }));
    if (tab) localStorage.setItem('kk.parentTab', tab);
    window.YT = window.YT || { Player: function () {}, PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3 } };
  }, [PB, settings, parentTab]);
  if (before) await before(page);
  await page.goto(APP + '/?' + Date.now());
  await page.waitForTimeout(700);
  return { browser, page, errors };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
