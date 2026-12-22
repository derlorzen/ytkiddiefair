// Server: Familienrechte, Datensicherung, Google Drive (mit Nachbau)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, newUser, login, PB } from './helpers.mjs';

async function familyWithData() {
  const A = await newUser('own');
  await api('/api/collections/families/records', { token: A.token, method: 'POST', body: { owner: A.id, settings: { childName: 'Testkind', sources: [] } } });
  for (let i = 0; i < 3; i++) await api('/api/collections/completions/records', { token: A.token, method: 'POST', body: { owner: A.id, day: '2026-12-2' + i, task_id: 't' + i, title: 'Zähne ✨', minutes: 5, status: 'approved' } });
  await api('/api/collections/progress/records', { token: A.token, method: 'POST', body: { owner: A.id, game: 'klotz', data: { bank: 42 } } });
  const bytes = new Uint8Array(5000).map((_, i) => (i * 37) % 256);
  const fd = new FormData();
  for (const [k, v] of Object.entries({ owner: A.id, cat: 'praise', kind: 'video', text: 'Super!', by: 'Papa' })) fd.append(k, v);
  fd.append('file', new Blob([bytes], { type: 'video/webm' }), 'praise.webm');
  const r = await fetch(PB + '/api/collections/clips/records', { method: 'POST', headers: { Authorization: A.token }, body: fd });
  assert.equal(r.status, 200);
  return { A, bytes };
}

async function join(A, name) {
  const code = (await api('/api/kk/invite', { token: A.token, method: 'POST' })).d.code;
  const M = await newUser('mem');
  assert.equal((await api('/api/kk/join', { token: M.token, method: 'POST', body: { code, name } })).s, 200);
  return login(M.email);
}

test('Familie: Mitglied sieht und ändert Familiendaten, Fremde nicht', async () => {
  const A = await newUser('fa');
  assert.notEqual((await api(`/api/collections/users/records/${A.id}`, { method: 'PATCH', token: A.token, body: { family_owner: A.id } })).s, 200, 'family_owner nicht selbst setzbar');
  const fam = (await api('/api/collections/families/records', { method: 'POST', token: A.token, body: { owner: A.id, settings: { x: 1 } } })).d;
  const comp = (await api('/api/collections/completions/records', { method: 'POST', token: A.token, body: { owner: A.id, day: '2026-12-21', task_id: 't', status: 'pending' } })).d;
  const M = await join(A, 'Mama');
  assert.equal(M.record.family_owner, A.id);
  assert.deepEqual((await api('/api/collections/families/records', { token: M.token })).d.items.map((x) => x.id), [fam.id]);
  assert.equal((await api(`/api/collections/completions/records/${comp.id}`, { method: 'PATCH', token: M.token, body: { status: 'approved', by: 'Mama' } })).s, 200);
  assert.notEqual((await api('/api/collections/usage/records', { method: 'POST', token: M.token, body: { owner: M.id, day: 'x', device: 'd' } })).s, 200, 'Mitglied legt nichts unter eigenem Namen an');
  assert.equal((await api('/api/kk/invite', { method: 'POST', token: M.token })).s, 403);
  const O = await newUser('out');
  assert.equal((await api('/api/collections/families/records', { token: O.token })).d.items.length, 0);
  assert.notEqual((await api('/api/kk/family/remove', { method: 'POST', token: O.token, body: { id: M.id } })).s, 200);
  assert.equal((await api('/api/kk/family/remove', { method: 'POST', token: A.token, body: { id: M.id } })).s, 200);
  assert.equal((await api('/api/collections/families/records', { token: M.token })).d.items.length, 0);
});

test('Sicherung: herunterladen, Datenverlust, einspielen – Video bleibt byte-gleich', async () => {
  const { A, bytes } = await familyWithData();
  assert.equal((await api('/api/kk/backup')).s, 401);
  const dl = await api('/api/kk/backup', { token: A.token });
  assert.equal(dl.s, 200);
  assert.equal(dl.d.data.completions.length, 3);
  assert.equal(dl.d.clips.length, 1);
  for (const c of ['completions', 'progress', 'clips', 'families']) {
    for (const r of (await api(`/api/collections/${c}/records?perPage=200`, { token: A.token })).d.items) await api(`/api/collections/${c}/records/${r.id}`, { token: A.token, method: 'DELETE' });
  }
  // zweimal einspielen (prüft auch, dass Videos dabei nicht verloren gehen)
  for (let i = 0; i < 2; i++) {
    const rs = await api('/api/kk/restore', { token: A.token, method: 'POST', body: JSON.stringify(dl.d), raw: true });
    assert.equal(rs.s, 200); assert.equal(rs.d.counts.completions, 3); assert.equal(rs.d.counts.clips, 1);
  }
  await new Promise((r) => setTimeout(r, 1200));
  const fam = (await api('/api/collections/families/records', { token: A.token })).d.items[0];
  assert.equal(fam.settings.childName, 'Testkind');
  assert.equal(fam.id, dl.d.data.families[0].id, 'gleiche ID, damit andere Geräte weiterlaufen');
  const clip = (await api('/api/collections/clips/records', { token: A.token })).d.items[0];
  const ft = (await api('/api/files/token', { token: A.token, method: 'POST' })).d.token;
  const fb = new Uint8Array(await (await fetch(`${PB}/api/files/clips/${clip.id}/${clip.file}?token=${ft}`)).arrayBuffer());
  assert.ok(fb.length === bytes.length && fb.every((v, i) => v === bytes[i]), 'Video byte-gleich');
  assert.equal((await api('/api/kk/restore', { token: A.token, method: 'POST', body: '{"foo":1}', raw: true })).s, 400);

  const M = await join(A, 'Mama');
  assert.equal((await api('/api/kk/backup', { token: M.token })).d.data.completions.length, 3, 'Mitglied darf herunterladen');
  assert.equal((await api('/api/kk/restore', { token: M.token, method: 'POST', body: JSON.stringify(dl.d), raw: true })).s, 403, 'aber nicht einspielen');
  const O = await newUser('out');
  const od = (await api('/api/kk/backup', { token: O.token })).d;
  assert.equal(od.data.completions.length + od.clips.length, 0, 'Fremde bekommen nichts');
});

test('Google Drive: verbinden, sichern, Liste, wiederherstellen, trennen', async () => {
  const { A } = await familyWithData();
  const st0 = (await api('/api/kk/backup/status', { token: A.token })).d;
  assert.equal(st0.gdrive, true); assert.equal(st0.connected, false);
  const start = (await api('/api/kk/gdrive/start', { token: A.token, method: 'POST' })).d;
  const cb = (await fetch(start.url, { redirect: 'manual' })).headers.get('location');
  const back = await fetch(cb, { redirect: 'manual' });
  assert.match(back.headers.get('location'), /gdrive=ok/);
  assert.match((await fetch(cb, { redirect: 'manual' })).headers.get('location'), /gdrive=expired/, 'Rückleitung nur einmal gültig');
  const st1 = (await api('/api/kk/backup/status', { token: A.token })).d;
  assert.equal(st1.connected, true); assert.equal(st1.auto, true); assert.equal(st1.last_ok, true); assert.equal(st1.email, 'eltern@example.org');
  assert.equal((await api('/api/kk/gdrive/now', { token: A.token, method: 'POST' })).s, 200);
  const list = (await api('/api/kk/gdrive/list', { token: A.token })).d.files;
  assert.ok(list.length >= 2);
  const c = (await api('/api/collections/completions/records', { token: A.token })).d.items[0];
  await api('/api/collections/completions/records/' + c.id, { token: A.token, method: 'DELETE' });
  const gr = await api('/api/kk/gdrive/restore', { token: A.token, method: 'POST', body: { id: list[0].id } });
  assert.equal(gr.s, 200); assert.equal(gr.d.counts.completions, 3);
  const M = await join(A, 'Mama');
  assert.equal((await api('/api/kk/gdrive/start', { token: M.token, method: 'POST' })).s, 403);
  assert.equal((await api('/api/collections/kk_backup/records', { token: A.token })).s, 403, 'Zugangsschlüssel nie über die API');
  assert.equal((await api('/api/kk/gdrive/disconnect', { token: A.token, method: 'POST' })).d.connected, false);
});

// Zum Schluss: sperrt Beitritte von dieser Adresse für eine Stunde
test('Einladungscode: Schutz gegen Durchprobieren', async () => {
  for (let i = 0; i < 11; i++) await api('/api/kk/join', { method: 'POST', body: { code: 'ZZZZZZ' } });
  assert.equal((await api('/api/kk/join', { method: 'POST', body: { code: 'ZZZZZZ' } })).s, 429);
});
