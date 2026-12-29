// Minimaler Google-OAuth/Drive-Nachbau für lokale Tests
import http from "node:http";
const files = {}, tts = []; let n = 0;
/** Kurzer, leiser Ton als WAV-Datei. */
export function wav(sec = 0.4, rate = 16000) {
  const len = Math.round(sec * rate), b = Buffer.alloc(44 + len * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + len * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(len * 2, 40);
  for (let i = 0; i < len; i++) b.writeInt16LE(Math.round(Math.sin(i / 6) * 3000), 44 + i * 2);
  return b;
}
export const mockGoogle = () => http.createServer((req, res) => {
  let body = []; req.on('data', (c) => body.push(c)); req.on('end', () => {
    body = Buffer.concat(body).toString();
    const u = new URL(req.url, 'http://x'); const j = (c, o) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (u.pathname === '/auth') { res.writeHead(302, { location: u.searchParams.get('redirect_uri') + '?code=abc&state=' + u.searchParams.get('state') }); return res.end(); }
    if (u.pathname === '/token') {
      const p = new URLSearchParams(body);
      if (p.get('grant_type') === 'authorization_code') return j(200, { access_token: 'at', refresh_token: 'rt1', id_token: 'h.' + Buffer.from(JSON.stringify({ email: 'eltern@example.org' })).toString('base64url') + '.s' });
      return p.get('refresh_token') === 'rt1' ? j(200, { access_token: 'at' }) : j(400, { error: 'invalid_grant' });
    }
    if (u.pathname === '/tts-log') return j(200, tts);
    if (u.pathname === '/v1/text:synthesize') {   // Sprachausgabe: ein kurzer Ton; „KAPUTT“ im Text schlägt fehl
      const q = JSON.parse(body); tts.push({ key: req.headers['x-goog-api-key'], ...q });
      return q.input.text.includes('KAPUTT') ? j(403, { error: { message: 'API key not valid' } }) : j(200, { audioContent: wav().toString('base64') });
    }
    if (req.headers.authorization !== 'Bearer at') return j(401, {});
    if (u.pathname === '/drive/v3/files' && req.method === 'POST') { const id = 'folder' + (++n); files[id] = { folder: true }; return j(200, { id }); }
    if (u.pathname === '/upload/drive/v3/files') {
      const bnd = req.headers['content-type'].split('boundary=')[1]; const parts = body.split('--' + bnd);
      const meta = JSON.parse(parts[1].split('\r\n\r\n')[1]); const content = parts[2].split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, '');
      const id = 'file' + (++n); files[id] = { name: meta.name, parent: meta.parents[0], content, created: new Date(Date.now() + n * 1000).toISOString() };
      return j(200, { id, name: meta.name, size: String(content.length) });
    }
    const m = u.pathname.match(/^\/drive\/v3\/files\/(\w+)$/);
    if (m && req.method === 'GET' && u.searchParams.get('alt') === 'media') { const f = files[m[1]]; if (!f) return j(404, {}); res.writeHead(200); return res.end(f.content); }
    if (m && req.method === 'GET') return files[m[1]] ? j(200, { id: m[1], trashed: false }) : j(404, {});
    if (m && req.method === 'DELETE') { delete files[m[1]]; res.writeHead(204); return res.end(); }
    if (u.pathname === '/drive/v3/files') {
      const list = Object.entries(files).filter(([, f]) => !f.folder).map(([id, f]) => ({ id, name: f.name, size: String(f.content.length), createdTime: f.created })).sort((a, b) => b.createdTime.localeCompare(a.createdTime));
      return j(200, { files: list });
    }
    j(404, {});
  });
});
