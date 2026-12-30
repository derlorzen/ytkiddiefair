// Startet App (statisch), PocketBase (mit unseren Hooks/Migrationen) und einen Google-Nachbau,
// dann laufen alle *.test.mjs nacheinander. Aufruf: cd tests && npm test
//   PB_BIN=/pfad/zu/pocketbase   (sonst wird PocketBase in tests/.cache heruntergeladen)
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, cpSync, readFileSync, existsSync, mkdirSync, statSync, createReadStream, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mockGoogle, wav } from './mock-google.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const OFF = Number(process.env.KK_PORT_OFFSET || 0);   // damit zwei Läufe nebeneinander gehen
const APP_PORT = 8765 + OFF, PB_PORT = 8091 + OFF, G_PORT = 8099 + OFF;

// ---------- PocketBase besorgen ----------
function pocketbase() {
  if (process.env.PB_BIN) return process.env.PB_BIN;
  const ver = /PB_VERSION=([\d.]+)/.exec(readFileSync(join(root, 'Dockerfile'), 'utf8'))[1];
  const dir = join(here, '.cache', 'pb-' + ver), bin = join(dir, 'pocketbase');
  if (!existsSync(bin)) {
    mkdirSync(dir, { recursive: true });
    const url = `https://github.com/pocketbase/pocketbase/releases/download/v${ver}/pocketbase_${ver}_linux_amd64.zip`;
    console.log('Lade PocketBase', ver);
    execFileSync('curl', ['-sSfL', url, '-o', join(dir, 'pb.zip')]);
    execFileSync('unzip', ['-oq', join(dir, 'pb.zip'), '-d', dir]);
  }
  return bin;
}

// ---------- statischer Server für die App ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
const app = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = resolve(root, '.' + p);
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' });
  createReadStream(f).pipe(res);
}).listen(APP_PORT);

const g = mockGoogle().listen(G_PORT);

// ---------- PocketBase mit frischen Daten ----------
const work = mkdtempSync(join(tmpdir(), 'kk-test-'));
cpSync(join(root, 'server/pb_hooks'), join(work, 'pb_hooks'), { recursive: true });
cpSync(join(root, 'server/pb_migrations'), join(work, 'pb_migrations'), { recursive: true });
// Nachbau der Stimme „Ramona“: schreibt statt Sprache einen kurzen Ton
writeFileSync(join(work, 'ton.wav'), wav()); writeFileSync(join(work, 'piper'), `#!/bin/sh\nwhile [ "$1" != --output_file ]; do shift; done\ncp "${work}/ton.wav" "$2"\n`, { mode: 0o755 });
const bin = pocketbase();
const data = join(work, 'pb_data');
execFileSync(bin, ['superuser', 'upsert', 'admin@test.local', 'adminadmin123', '--dir=' + data], { cwd: work, stdio: 'ignore' });
const pb = spawn(bin, ['serve', '--http=127.0.0.1:' + PB_PORT, '--dir=' + data], {
  cwd: work,
  env: { ...process.env, KK_MAX_USERS: '0', KK_GOOGLE_CLIENT_ID: 'cid', KK_GOOGLE_CLIENT_SECRET: 'sec',
    KK_GD_TOKEN_URL: `http://127.0.0.1:${G_PORT}/token`, KK_GD_AUTH_URL: `http://127.0.0.1:${G_PORT}/auth`, KK_GD_API: `http://127.0.0.1:${G_PORT}`,
    KK_PIPER: join(work, 'piper'), KK_PIPER_MODEL: join(work, 'ton.wav'), KK_GOOGLE_TTS_KEY: 'tts-key', KK_GOOGLE_TTS_LIMIT: '600', KK_GOOGLE_TTS_FAMILY: '550', KK_RATE_LIMITS: '0', KK_GOOGLE_TTS_API: `http://127.0.0.1:${G_PORT}`,
    KK_PUBLIC_URL: `http://127.0.0.1:${PB_PORT}` },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let pbLog = ''; pb.stdout.on('data', (d) => { pbLog += d; }); pb.stderr.on('data', (d) => { pbLog += d; });
for (let i = 0; i < 60; i++) {
  try { if ((await fetch(`http://127.0.0.1:${PB_PORT}/api/health`)).ok) break; } catch { /* startet noch */ }
  await new Promise((r) => setTimeout(r, 250));
}

// ---------- Tests ----------
const files = readdirSync(here).filter((f) => f.endsWith('.test.mjs') && new RegExp(process.env.KK_FILES || '.').test(f)).sort()   // KK_FILES="^[1-5]" startet nur einen Teil
 .map((f) => join(here, f));
const t = spawn(process.execPath, ['--test', '--test-concurrency=1', ...process.argv.slice(2), ...files], {
  stdio: 'inherit',
  env: { ...process.env, KK_APP: `http://localhost:${APP_PORT}`, KK_PB: `http://127.0.0.1:${PB_PORT}`, KK_G: `http://127.0.0.1:${G_PORT}`, KK_PB_BIN: bin, KK_PB2_PORT: String(PB_PORT + 100) },
});
const code = await new Promise((r) => t.on('exit', r));
pb.kill(); app.close(); g.close();
if (code) console.log('\n--- PocketBase-Log ---\n' + pbLog.slice(-4000));
process.exit(code);
