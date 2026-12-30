/* Kinderkino – Dino-Insel: Aufbauspiel über Tage, Monate und Jahre.
 *
 * Grundsätze: Nichts verfällt, nichts geht kaputt, kein Tag muss gespielt werden (keine Serien).
 * Bausteine gibt es für Runden in allen Spielen (höchstens 12 am Tag, damit Vielspielen nichts bringt),
 * für erledigte Aufgaben und für die Dino-Frage des Tages. Es gibt immer nur eine Baustelle; Größeres dauert ein paar Nächte.
 * Nach zwölf Inselwelten entstehen immer neue Mischungen – das Spiel hat kein Ende.
 *
 * Spielstand (progress „insel“): nur wachsende Angaben, damit sich mehrere Geräte ohne Verlust abgleichen lassen.
 *   isle.i  Insel → { t: Welt, l: [Bauwerke], ts, r: Runde }      isle.b  „Insel.Platz“ → { k, ts, c: Kosten, w: Nächte, n: gelegt, f: Tag fertig gelegt, u: ausgepackt }
 *   isle.d  „Insel.Nr“ → { s: Art, h: Farbe, a: Schmuck, d: Tag, ts }   isle.o  Deko → { i, e, x, y, ts } oder { z: 1, ts }
 *   isle.f / isle.q  Tage mit Fund / beantworteter Frage (Tagesnummer zur Basis 36) */
'use strict';

const Insel = (() => {
  const B = InselBilder, ID = 'insel', DAY = 864e5, SLOTS = 12, CAP = 12;
  const COST = [4, 6, 8, 8, 10, 10, 12, 12, 14, 14, 16, 20], NIGHTS = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3], EGGS = [2, 5, 8, 12];
  const HUES = [0, 45, 95, 150, 205, 255, 305], HATS = ['', '🎩', '👑', '🎀', '🧢', '👒', '🎓', '⛑️'];
  const ADJ = ['', 'Große ', 'Geheime ', 'Goldene ', 'Ferne ', 'Bunte ', 'Fröhliche ', 'Alte '];
  const DINOS = MemoryBilder.DINOS.slice(0, 8), DECO = ['🌳', '🌲', '🌴', '🌷', '🌻', '🍄', '🪨', '⛲', '🏮', '⛺', '🚩', '🪵'];

  /* ---------- Zeit ---------- */
  const now = () => new Date(Date.now() + (api_.shift || 0) * DAY);
  const dayNo = (d = now()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
  const b36 = (n) => n.toString(36);
  const easter = (y) => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), q = h + l - 7 * m + 114; return Math.floor(Date.UTC(y, Math.floor(q / 31) - 1, (q % 31) + 1) / DAY); };
  function feast() {
    const d = now(), md = (d.getMonth() + 1) * 100 + d.getDate(), e = dayNo(d) - easter(d.getFullYear());
    if (md >= 1207 && md <= 1226) return ['🎄', '🎁', 'Es ist Weihnachtszeit auf der Insel!'];
    if (md === 1205 || md === 1206) return ['👢', '🍊', 'Der Nikolaus war auf der Insel!'];
    if (md >= 1231 || md === 101) return ['🎆', '🎇', 'Die Dinos feiern Neujahr!'];
    if (e >= -7 && e <= 1) return ['🐣', '🥚', 'Es ist Ostern! Auf der Insel sind bunte Eier.'];
    if (e >= -52 && e <= -46) return ['🎭', '🎉', 'Die Dinos feiern Fasching!'];
    if (md >= 1108 && md <= 1112) return ['🏮', '🏮', 'Die Dinos machen einen Laternenumzug!'];
    if (md >= 1028 && md <= 1031) return ['🎃', '🎃', 'Überall leuchten Kürbisse!'];
    if (md === 601) return ['🎈', '🎪', 'Heute ist Kindertag! Die Dinos feiern mit dir.'];
    return null;
  }
  const season = () => ['winter', 'winter', 'fruehling', 'fruehling', 'fruehling', 'sommer', 'sommer', 'sommer', 'herbst', 'herbst', 'herbst', 'winter'][now().getMonth()];
  const night = () => { const h = now().getHours(); return h >= 19 || h < 7; };

  /* ---------- Spielstand ---------- */
  const rec = () => GameKit.progress[ID] || (GameKit.progress[ID] = { stars: {} });
  function st() { const p = rec(), s = p.isle || (p.isle = {}); for (const k of ['i', 'b', 'd', 'o', 'f', 'q']) s[k] = s[k] || {}; return s; }
  function save() { store.set('kk.games', GameKit.progress); GameKit.pushSoon(ID); }
  /** Zwei Spielstände vereinen. Gleiches bleibt gleich, egal in welcher Reihenfolge abgeglichen wird. */
  function merge(p, data) {
    const src = data && data.isle; if (!src) return false;
    const old = p.isle || {}, before = JSON.stringify(old), out = {};
    const first = (a, b) => (a.ts < b.ts || (a.ts === b.ts && JSON.stringify(a) <= JSON.stringify(b)) ? a : b);
    const both = (k, f) => { const o = (out[k] = { ...(old[k] || {}) }); for (const [id, v] of Object.entries(src[k] || {})) o[id] = o[id] ? f(o[id], v) : v; };
    both('i', first); both('d', first); both('f', () => 1); both('q', () => 1);
    both('b', (a, b) => (a.k === b.k && a.ts === b.ts ? { ...a, n: Math.max(a.n, b.n), f: a.f && b.f ? Math.min(a.f, b.f) : a.f || b.f || 0, u: a.u || b.u || 0 } : first(a, b)));
    both('o', (a, b) => (b.ts > a.ts || (b.ts === a.ts && JSON.stringify(b) > JSON.stringify(a)) ? b : a));
    if (JSON.stringify(out) === before) return false;
    p.isle = out; return true;
  }
  const pack = (p) => (p.isle ? { isle: p.isle } : {});

  const count = () => Object.keys(st().i).length;
  const slotsOf = (n) => Array.from({ length: SLOTS }, (_, k) => st().b[n + '.' + k] || null);
  const daysLeft = (b) => (b.f ? Math.max(0, b.f + b.w - dayNo()) : null);
  const isDone = (b) => !!(b && b.u);
  const doneOn = (n) => slotsOf(n).filter(isDone).length;
  const dinosOf = (n) => EGGS.map((_, j) => st().d[n + '.' + j]).filter(Boolean);
  const allDinos = () => Object.values(st().d);
  function bricks() {
    const s = st(), bank = Object.values(rec().bank || {}).reduce((a, v) => a + v, 0), from = s.i[0] ? todayKey(new Date(s.i[0].ts)) : '9999';
    const tasks = completions.filter((c) => c.status === 'approved' && c.day >= from).length;
    return Math.max(0, 8 + bank + tasks * 3 + Object.keys(s.q).length * 2 - Object.values(s.b).reduce((a, b) => a + b.n, 0));
  }
  /** Neue Insel anlegen: zwei besondere Bauwerke der Welt, dazu die am seltensten gebauten anderen. */
  function found(t) {
    const s = st(), n = count(), round = Math.floor(n / B.THEMES.length), own = B.THEMES[t].own, used = {};
    for (const b of Object.values(s.b)) used[b.k] = (used[b.k] || 0) + 1;
    const pool = shuffle([...B.COMMON, ...(round ? B.THEMES.flatMap((x) => x.own) : [])].filter((k) => !own.includes(k))).sort((a, b) => (used[a] || 0) - (used[b] || 0)).slice(0, SLOTS - 2);
    // Auf der ersten Insel beginnt es mit etwas Kleinem, die besonderen Bauwerke kommen in der Mitte und zum Schluss
    const l = n ? shuffle(pool) : B.COMMON.slice(0, SLOTS - 2); l.splice(3, 0, own[0]); l.push(own[1]);
    s.i[n] = { t, l, ts: now().getTime(), r: round }; save(); return n;
  }
  const theme = (n) => B.THEMES[st().i[n].t], title = (n) => (ADJ[st().i[n].r % ADJ.length] || '') + theme(n).name;
  function offers() {
    const all = Object.values(st().i).map((x) => x.t), len = B.THEMES.length, round = all.slice(Math.floor(all.length / len) * len), rest = B.THEMES.map((_, k) => k).filter((k) => !round.includes(k));
    const r = seeded(all.length * 7 + 3); return rest.map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]);
  }
  const mix = (n, len, k) => { const round = Math.floor(n / len), r = seeded(round * 31 + k), l = Array.from({ length: len }, (_, i) => [r(), i]).sort((a, b) => a[0] - b[0]); return l[n % len][1]; };
  const dinoName = (id) => { const [i, j] = id.split('.').map(Number), n = i * EGGS.length + j, r = Math.floor(n / B.NAMES.length); return B.NAMES[mix(n, B.NAMES.length, 5)] + (r ? ' ' + ['der Zweite', 'der Dritte', 'der Vierte', 'der Fünfte'][Math.min(3, r - 1)] : ''); };
  const findAt = (n) => ({ ...B.FINDS[mix(n, B.FINDS.length, 9)], tier: Math.min(2, Math.floor(n / B.FINDS.length)) });

  /* ---------- Bausteine verdienen (aus anderen Spielen) ---------- */
  const on = () => settings.gamesEnabled !== false && !(settings.gamesOff || []).includes(ID);
  function round(id) {
    if (id === ID || !on()) return 0;
    const got = GameKit.agg(ID, todayKey(), todayKey()).m.got || 0, n = Math.min(2, CAP - got); if (n <= 0) return 0;
    const p = rec(), b = p.bank || (p.bank = {}); b[device.id] = (b[device.id] || 0) + n;
    const r = GameKit.statRec(ID); r.m.got = (r.m.got || 0) + n; save();
    toast(`+${n} 🧱`, 1800); return n;
  }

  /* ---------- Bild der Insel ---------- */
  /** Aufteilung je nach Bildschirm: hoch 3 × 4, Tablet 4 × 3, Handy quer 6 × 2. u: Einheiten je Bildschirmpixel (hält Platz für die Knöpfe frei). */
  function geometry(n, W, H, u = 1) {
    const up = H > W, flat = W / H > 2.1, cols = up ? 3 : flat ? 6 : 4, rows = SLOTS / cols, top = up ? 176 : flat ? 104 : 136, r = seeded(n * 17 + 5), slots = [];
    const land = { x: up ? 52 : 66, y: top, w: W - (up ? 104 : 132) - (flat ? 78 * u : 0), h: H - top - (flat ? 50 : 82 * u + 34) }, cw = land.w / cols, rh = land.h / rows;
    for (let k = 0; k < SLOTS; k++) { const c = k % cols, q = Math.floor(k / cols); slots.push({ x: land.x + cw * (c + 0.5) + (r() - 0.5) * cw * 0.06, y: land.y + rh * (q + 0.84) + (r() - 0.5) * 10 }); }
    return { up, flat, cols, rows, land, slots, cw, rh, k: Math.min(1.5, cw / 152, rh / 176) };
  }
  function blob(l, grow, seed, pow = 0.5) {
    const r = seeded(seed), cx = l.x + l.w / 2, cy = l.y + l.h / 2, a = l.w / 2 + grow, b = l.h / 2 + grow, N = 26, pts = [];
    for (let k = 0; k < N; k++) { const t = k / N * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), w = 0.985 + r() * 0.03; pts.push([cx + Math.sign(c) * Math.abs(c) ** pow * a * w, cy + Math.sign(s) * Math.abs(s) ** pow * b * w]); }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], f = (p) => p.map((v) => v.toFixed(1)).join(' ');
    return 'M' + f(mid(pts[N - 1], pts[0])) + pts.map((p, k) => ` Q${f(p)} ${f(mid(p, pts[(k + 1) % N]))}`).join('') + ' Z';
  }
  /** Farben selbst mischen: ältere Geräte kennen color-mix nicht und würden die Insel schwarz malen. */
  const blend = (a, b, part) => { const f = (h) => (h.length === 4 ? [...h.slice(1)].map((c) => c + c) : h.slice(1).match(/../g)).map((v) => parseInt(v, 16)), p = f(a), q = f(b); return '#' + p.map((v, k) => Math.round(v * part + q[k] * (1 - part)).toString(16).padStart(2, '0')).join(''); };
  const txt = (e, x, y, s, more = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${s}" text-anchor="middle" ${more}>${e}</text>`;
  const act = (what, label, inner, cls = '', tr = '') => `<g class="il-act ${cls}" data-il="${what}" role="button" tabindex="0" aria-label="${esc(label)}" ${tr ? `transform="${tr}"` : ''}><g>${inner}</g></g>`;
  const Cap = (s) => s[0].toUpperCase() + s.slice(1);

  function slotSvg(n, k, g, active) {
    const b = st().b[n + '.' + k], { x, y } = g.slots[k], tr = `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${g.k.toFixed(3)})`, col = colorOf(n), hit = '<rect x="-78" y="-150" width="156" height="164" fill="transparent"/>';
    if (!b) {
      if (n !== count() - 1) return '<g></g>';
const soil = `<ellipse cx="0" cy="-8" rx="70" ry="26" fill="${active ? '#c4a67c' : '#a9743f'}"/><ellipse cx="0" cy="-13" rx="66" ry="23" fill="${active ? '#d8bf98' : '#c99257'}"/>` + '<g><path d="M-38 -16 q8 -6 16 0 M14 -22 q8 -6 16 0 M-6 -4 q8 -6 16 0" stroke="#a9743f" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6"/></g>';
      return act('plot:' + k, 'Freier Bauplatz', soil + (active ? '' : '<circle cx="0" cy="-34" r="33" fill="#2f8f5b"/><circle cx="0" cy="-39" r="33" fill="#4cc38a" stroke="#fff" stroke-width="5"/><path d="M0 -55 V-23 M-16 -39 H16" stroke="#fff" stroke-width="10" stroke-linecap="round"/>') + '<rect x="-74" y="-90" width="148" height="112" fill="transparent"/>', active ? 'dim' : '', tr);
    }
    const name = B.KIND[b.k][0], base = '<ellipse cx="0" cy="-1" rx="74" ry="13" fill="rgba(40,30,60,.16)"/>';
    if (b.u) return act('build:' + k, Cap(name), base + B.svg(b.k, col) + hit, '', tr);
    if (!b.f) {   // Baustelle: Bauwerk wächst Stein für Stein
      const h = 156 * b.n / b.c, id = `ilc${n}_${k}`;
      return act('site:' + k, `Baustelle, ${name}, noch ${b.c - b.n} Steine`, base + `<g opacity=".28" style="filter:grayscale(1)">${B.svg(b.k, col)}</g><clipPath id="${id}"><rect x="-90" y="${-h}" width="180" height="${h + 8}"/></clipPath><g clip-path="url(#${id})">${B.svg(b.k, col)}</g>
        <path d="M-72 2 V-122 M72 2 V-122 M-72 -40 H72 M-72 -84 H72 M-72 -122 H72" stroke="#b9792f" stroke-width="5" stroke-linecap="round" opacity=".75"/><g transform="translate(0 -146)"><rect x="-46" y="-21" width="92" height="36" rx="18" fill="#fff" stroke="#3a3350" stroke-width="3"/><text x="0" y="6" font-size="24" font-weight="900" text-anchor="middle" fill="#3a3350">${b.c - b.n} 🧱</text></g>` + hit, 'site', tr);
    }
    const left = daysLeft(b);
    const cloth = `<path d="M-64 0 Q-70 -70 -36 -112 Q0 -138 36 -112 Q70 -70 64 0 Q48 -8 32 0 Q16 -8 0 0 Q-16 -8 -32 0 Q-48 -8 -64 0 Z" fill="${left ? '#8fa3d8' : '#ff8fb3'}" stroke="#3a3350" stroke-width="4" stroke-linejoin="round"/><path d="M-30 -104 Q-40 -50 -34 -8 M30 -104 Q40 -50 34 -8" stroke="#3a3350" stroke-width="2.500" fill="none" opacity=".3"/>`.replace('2.500', '2.5');
    return left ? act('wait:' + k, `Die Dinos bauen noch, ${left} Nächte`, base + cloth + txt('🌙'.repeat(left), 0, -48, 34) + txt('🔨', 46, -112, 34, 'class="il-hammer"') + hit, '', tr)
      : act('open:' + k, 'Fertig! Auspacken', base + cloth + `<path d="M0 -126 V-2" stroke="${'#ffd23f'}" stroke-width="13"/>` + txt('🎀', 0, -104, 62) + hit, 'ready', tr);
  }
  const colorOf = (n) => { const r = st().i[n].r; return r ? { ...theme(n).col, a: B.THEMES[(st().i[n].t + r * 5) % B.THEMES.length].col.a, c: B.THEMES[(st().i[n].t + r * 7) % B.THEMES.length].col.c } : theme(n).col; };
  /** Dino in seiner Farbe als fertiges Bild: ruckelt nicht, wenn er sich bewegt. */
  const tinted = {};
  const dinoUri = (d) => { const a = d.s % DINOS.length, h = d.h % HUES.length, key = a + '.' + h; return tinted[key] || (tinted[key] = 'data:image/svg+xml,' + encodeURIComponent(DINOS[a].a.replace('<svg ', `<svg ${DINOS[a].a.includes('xmlns=') ? '' : 'xmlns="http://www.w3.org/2000/svg" '}width="240" height="240" `).replace(/(<svg[^>]*>)([\s\S]*)<\/svg>/, `$1<g style="filter:hue-rotate(${HUES[h]}deg)">$2</g></svg>`))); };
  const dinoImg = (d, size) => `<image href="${dinoUri(d)}" x="${-size / 2}" y="${-size}" width="${size}" height="${size}"/>` + (d.a ? txt(HATS[d.a % HATS.length], size * 0.24, -size * 0.8, size * 0.32) : '');

  /** Liefert { key, back, items, front }: nur was sich geändert hat, wird neu gezeichnet (sonst springen alle Bewegungen zurück). */
  function scene(n, W, H, mode, u) {
    const g = geometry(n, W, H, u), T = theme(n), s = st(), last = n === count() - 1, active = last && slotsOf(n).some((b) => b && !b.u), nt = night() || T.name === 'Mond-Insel', r = seeded(n * 91 + 2), day = dayNo(), L = g.land;
    const items = [];   // nach hinten/vorn sortiert
    for (let k = 0; k < SLOTS; k++) items.push([g.slots[k].y, slotSvg(n, k, g, active)]);
    const beds = shuffleBy(Array.from({ length: (g.cols + 1) * g.rows }, (_, k) => k), r).slice(0, g.up ? 8 : 9);   // Pflanzen zwischen den Bauplätzen, nie zwei übereinander
    beds.forEach((v, k) => { const c = v % (g.cols + 1), q = Math.floor(v / (g.cols + 1)), edge = c === 0 ? 14 : c === g.cols ? -14 : 0, y = L.y + g.rh * (q + (edge ? 0.55 : 0.34)); items.push([y, txt(T.plants[k % 3], L.x + g.cw * c + edge, y, ((edge ? 44 : 50) + r() * 12) * g.k)]); });
    // Bewohner und täglich wechselnde Besucher von anderen Inseln
    const home = Object.keys(s.d).filter((id) => id.startsWith(n + '.')), away = Object.keys(s.d).filter((id) => !id.startsWith(n + '.')), rd = seeded(day * 13 + n + 1), guests = home.length ? shuffleBy(away, rd).slice(0, 2) : [];
    const spots = shuffleBy(Array.from({ length: g.rows * (g.cols - 1) }, (_, k) => k), rd);   // jeder steht woanders
    [...home, ...guests].forEach((id, j) => {
      const d = s.d[id], hatch = d.d + 1 > day, q = Math.floor(spots[j] / (g.cols - 1)), c = 1 + (spots[j] % (g.cols - 1)), x = L.x + L.w * c / g.cols + (rd() - 0.5) * 30, y = L.y + g.rh * Math.min(g.rows - 0.02, q + 1.03);
      items.push([y + 1, hatch ? act('egg:' + id, 'Dino-Ei', txt('🥚', 0, 0, 66 * g.k, `class="il-egg" style="filter:hue-rotate(${HUES[d.h]}deg) saturate(2.4) sepia(.35)"`), '', `translate(${x.toFixed(1)} ${y.toFixed(1)})`)
        : act('dino:' + id, dinoName(id), `<g class="il-walk" style="animation-delay:-${(j * 2.7).toFixed(1)}s">${dinoImg(d, 90 * g.k)}</g>`, 'dino', `translate(${x.toFixed(1)} ${y.toFixed(1)})`)]);
    });
    for (const [id, o] of Object.entries(s.o)) if (!o.z && o.i === n) { const x = L.x + L.w * o.x, y = L.y + L.h * o.y; items.push([y, `<g class="il-deco" data-deco="${id}" ${mode === 'deco' ? 'tabindex="0" role="button" aria-label="Deko"' : ''} transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${txt(o.e, 0, 0, 58 * g.k)}</g>`]); }
    items.sort((a, b) => a[0] - b[0]);
    const f = feast(), found_ = s.f[b36(day)], z = g.k * (g.flat ? 0.8 : 1), spot = g.up ? { find: [W - 66, L.y + 34], feast: [62, L.y + 22] } : { find: [g.flat ? 52 : 66, H - 14 - 26 * z], feast: [L.x + L.w + (g.flat ? -20 : -40), H - 12] }, se = season();
    const fall = { winter: ['', 16], fruehling: ['🌸', 9], sommer: ['🦋', 4], herbst: ['🍂', 10] }[se], rs = seeded(day + 4);
    const sky = nt ? ['#1d2257', '#6a6fb5'] : T.sky;
    // Trampelpfade verbinden die Bauplätze
    const path = Array.from({ length: g.rows }, (_, q) => { const l = g.slots.slice(q * g.cols, (q + 1) * g.cols); return `M${l.map((p, k) => (k ? `Q${((l[k - 1].x + p.x) / 2).toFixed(0)} ${(p.y + (k % 2 ? 16 : -8)).toFixed(0)} ` : '') + `${p.x.toFixed(0)} ${(p.y - 6).toFixed(0)}`).join(' ')}`; }).join(' ') + g.slots.slice(0, -g.cols).map((p, k) => (k % g.cols === (Math.floor(k / g.cols) % 2 ? 0 : g.cols - 1) ? ` M${p.x.toFixed(0)} ${p.y.toFixed(0)} Q${(p.x + 50 * g.k).toFixed(0)} ${(p.y + g.rh / 2).toFixed(0)} ${g.slots[k + g.cols].x.toFixed(0)} ${g.slots[k + g.cols].y.toFixed(0)}` : '')).join('');
    const hy = L.y - 66, land = se === 'winter' && T.name !== 'Palmen-Insel' && T.name !== 'Wüsten-Insel' ? blend(T.land, '#ffffff', 0.62) : T.land;
    items.push([0, f ? act('feast', f[2], txt(f[0], 0, 0, 62 * z) + txt(f[1], 42 * z, 4, 38 * z), '', `translate(${spot.feast.map((v) => v.toFixed(0)).join(' ')})`) : '<g></g>']);
    items.push([0, last && !found_ ? act('find', 'Etwas ist angespült worden', `<circle cx="0" cy="${-20 * z}" r="${42 * z}" fill="#fff" stroke="#ffd23f" stroke-width="6"/>` + txt('🍾', 0, 0, 54 * z), 'call', `translate(${spot.find.map((v) => v.toFixed(0)).join(' ')})`) : '<g></g>']);
    return { key: [n, W, H, nt, se, day, mode].join('|'), g, items: items.map((x) => x[1]), svg: `<svg class="il-svg s-${se} ${nt ? 'nacht' : ''} ${mode === 'deco' ? 'deko' : ''}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id="ilsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="${T.sea}"/><rect width="${W}" height="${hy}" fill="url(#ilsky)"/>
      ${nt ? Array.from({ length: 16 }, () => `<circle cx="${(rs() * W).toFixed(0)}" cy="${(rs() * (hy - 14)).toFixed(0)}" r="${(1.5 + rs() * 2).toFixed(1)}" fill="#fff8d0"/>`).join('') : ''}${nt ? `<image href="assets/ui/scene/moonFull.webp" x="${W * 0.8}" y="${hy * 0.12}" width="${hy * 0.72}" height="${hy * 0.72}"/>` : `<circle cx="${W * 0.83}" cy="${hy * 0.55}" r="${hy * 0.42}" fill="#fff3b0" opacity=".6"/><circle cx="${W * 0.83}" cy="${hy * 0.55}" r="${hy * 0.3}" fill="#ffd23f"/>`}
      <g opacity="${nt ? 0.3 : 0.9}"><image href="assets/ui/scene/cloud1.webp" x="${W * 0.3}" y="${hy * 0.2}" width="${hy * 1.2}" height="${hy * 0.6}"/><image href="assets/ui/scene/cloud3.webp" x="${W * 0.58}" y="${hy * 0.3}" width="${hy}" height="${hy * 0.5}"/></g>
      <g stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45" fill="none">${Array.from({ length: 7 }, (_, k) => `<path d="M${(rs() * W).toFixed(0)} ${(k % 2 ? hy + 12 + rs() * 14 : H - 12 - rs() * 30).toFixed(0)} q9 -8 18 0 q9 8 18 0"/>`).join('')}</g>
      <path d="${blob(L, 48, n + 3)}" fill="#fff" opacity=".35" transform="translate(0 12)"/><path d="${blob(L, 36, n + 3)}" fill="${blend(T.sand, '#6b4a20', 0.76)}" transform="translate(0 14)"/><path d="${blob(L, 36, n + 3)}" fill="${T.sand}"/>
      <path d="${blob(L, 14, n + 8)}" fill="${blend(T.land, '#223344', 0.82)}" transform="translate(0 6)"/><path d="${blob(L, 14, n + 8)}" fill="${land}"/>
      <path d="${path}" stroke="${T.sand}" stroke-width="${30 * g.k}" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".75"/>
      <g class="il-items"></g>
      ${nt ? `<rect width="${W}" height="${H}" fill="#1a1d55" opacity=".3" style="pointer-events:none"/>` : ''}
      <g class="il-fall ${se}" style="pointer-events:none">${Array.from({ length: fall[1] }, (_, k) => { const z = 20 + rs() * 12, st_ = `style="--h:${H + 80}px;animation-delay:-${(k * 1.3).toFixed(1)}s;animation-duration:${(9 + rs() * 7).toFixed(1)}s"`; return `<g transform="translate(${(rs() * W).toFixed(0)} ${se === 'sommer' ? (L.y + rs() * L.h * 0.8).toFixed(0) : -40})">${fall[0] ? txt(fall[0], 0, 0, z, st_) : `<circle r="${(z / 5).toFixed(1)}" fill="#fff" opacity=".85" ${st_}/>`}</g>`; }).join('')}</g>
    </svg>` };
  }
  const shuffleBy = (l, r) => l.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

  /* ---------- Dino-Frage des Tages: wächst mit dem Können in den Lernspielen mit ---------- */
  function question() {
    const src = ['zahlen', 'muster', 'waage'].filter((id) => GameKit.get(id));
    for (let t = 0; t < 40; t++) {
      const g = GameKit.get(pick(src)), solved = Object.keys(GameKit.stars(g.id)).length, l = Math.max(0, Math.min(g.total - 1, solved - rnd(3)));
      const list = g._tasks ? g._tasks(l) : g._levels[l](), q = pick(list); if (q && q.choices && !q.custom) return { ...q, game: g.id };
    }
    return null;
  }

  const TALK = ['Schön, dass du da bist!', 'Ich habe heute schon gebadet.', 'Riech mal, wie gut es hier duftet!', 'Magst du mit mir Verstecken spielen?', 'Ich zähle gerade die Wolken.', 'Heute habe ich einen Schmetterling gesehen.', 'Mein Bauch knurrt. Hast du auch Hunger?', 'Du baust wirklich toll!', 'Ich kann ganz laut brüllen. Roar!', 'Pssst. Hörst du das Meer?', 'Ich habe von einem riesigen Keks geträumt.', 'Kannst du auf einem Bein stehen? Ich übe noch.',
    'Atme mal tief ein. Und wieder aus. Gut, oder?', 'Heute war ich mutig.', 'Ich habe meinem Freund geholfen.', 'Was hat dir heute Spaß gemacht?', 'Meine Lieblingsfarbe wechselt jeden Tag.', 'Weißt du, wie weit du schon zählen kannst?', 'Ich warte gern. Dann freue ich mich länger.', 'Erzähl Mama oder Papa, was du gebaut hast!', 'Der Mond sieht heute lustig aus.', 'Ich habe einen Stein gefunden. Der ist jetzt mein Freund.', 'Hüpfen macht wach!', 'Zusammen bauen macht am meisten Spaß.'];

  /* ---------- Spielablauf ---------- */
  function play(stage, _i, api) {
    let n = 0, mode = 'view', dead = false, sel = null, drag = null, timers = [];
    const s = st(), later = (f, ms) => timers.push(setTimeout(() => { if (!dead) f(); }, ms));
    if (!count()) found(0);
    n = count() - 1;
    stage.innerHTML = '<div class="isl"><div class="isl-view"></div><div class="isl-count"></div><div class="isl-bar"></div><div class="isl-tray" hidden></div><div class="isl-modal" hidden></div></div>';
    let drawn = { key: '', items: [] };
    const view = stage.querySelector('.isl-view'), count_ = stage.querySelector('.isl-count'), bar = stage.querySelector('.isl-bar'), tray = stage.querySelector('.isl-tray'), modal = stage.querySelector('.isl-modal');
    const active = () => slotsOf(count() - 1).findIndex((b) => b && !b.u);
    const eggDue = () => { const m = count() - 1, d = doneOn(m); const j = EGGS.findIndex((e, k) => d >= e && !st().d[m + '.' + k]); return j; };
    const complete = () => doneOn(count() - 1) === SLOTS && eggDue() < 0;
    const cur = () => n === count() - 1;

    function draw() {
      if (dead) return;
      const w = view.clientWidth || 1000, h = view.clientHeight || 640, a = w / h, W = Math.round(a >= 1 ? Math.min(1500, Math.max(1000, 760 * a)) : 760), H = Math.round(W / a);
      const sc = scene(n, W, H, mode, W / w); view._g = sc.g;
      if (sc.key !== drawn.key) { view.innerHTML = sc.svg; drawn = { key: sc.key, items: [] }; }
      const layer = view.querySelector('.il-items');
      if (drawn.items.length !== sc.items.length) layer.innerHTML = sc.items.join('');
      else sc.items.forEach((x, k) => { if (x === drawn.items[k]) return; const t = document.createElementNS('http://www.w3.org/2000/svg', 'g'); t.innerHTML = x; layer.children[k].replaceWith(t.firstElementChild); });
      drawn.items = sc.items;
      count_.innerHTML = `<button data-isl="bricks" aria-label="${bricks()} Bausteine"><span>🧱</span><b>${bricks()}</b></button>`;
      const q = !st().q[b36(dayNo())];
      bar.innerHTML = `<button class="isl-b ${q ? 'call' : ''}" data-isl="ask" aria-label="Dino-Frage"><span>🦕</span><i class="${q ? '' : 'ok'}">${q ? '?' : '✔'}</i></button><button class="isl-b" data-isl="album" aria-label="Fundstücke"><span>🐚</span></button>
        <button class="isl-b" data-isl="deco" aria-label="Dekorieren"><span>🌷</span></button><button class="isl-b ${complete() ? 'call' : ''}" data-isl="map" aria-label="Alle Inseln"><span>${complete() ? '⛵' : '🗺️'}</span></button>`;
      tray.hidden = mode !== 'deco'; bar.hidden = mode === 'deco';
      if (mode === 'deco' && !tray.dataset.n) { const seen = [...new Set(Array.from({ length: Object.keys(st().f).length }, (_, k) => findAt(k).e))].reverse(); tray.dataset.n = 1; tray.innerHTML = `<button class="isl-ok" data-isl="deco" aria-label="Fertig">✔</button><button class="isl-del" data-isl="del" aria-label="Weg damit">🗑️</button><div>${[...DECO, ...seen].map((e) => `<button data-add="${e}">${e}</button>`).join('')}</div>`; }
      if (mode !== 'deco') delete tray.dataset.n;
      mark();
    }
    const mark = () => view.querySelectorAll('[data-deco]').forEach((x) => x.classList.toggle('sel', x.dataset.deco === sel));

    /** Was ist gerade zu tun? Wird beim Start und auf Knopfdruck vorgelesen. */
    function hint() {
      const a = active(), b = a < 0 ? null : slotsOf(count() - 1)[a];
      if (complete()) return 'Deine Insel ist fertig! Tippe unten auf das Schiff und fahre zu einer neuen Insel.';
      if (b && b.f && !daysLeft(b)) return 'Da ist etwas fertig geworden! Tippe darauf und pack es aus.';
      if (eggDue() >= 0) return 'Ein Ei ist angekommen!';
      if (!st().f[b36(dayNo())]) return 'Am Strand liegt etwas. Tippe auf die Flasche.';
      if (!b) return 'Tippe auf einen freien Platz und such dir aus, was du bauen möchtest.';
      if (!b.f) return bricks() ? 'Tippe auf die Baustelle und lege Steine.' : 'Du brauchst noch Steine. Die bekommst du, wenn du ein anderes Spiel spielst oder eine Aufgabe schaffst.';
      const l = daysLeft(b); return `Die Dinos bauen in der Nacht weiter. ${l === 1 ? 'Morgen ist es fertig.' : `Noch ${SoftEnd.num(l)} Nächte, dann ist es fertig.`}`;
    }
    /** Fenster immer ganz zeigen: Passt der Inhalt nicht, wird er kleiner (Regal und Karte lassen sich stattdessen schieben). */
    function fitCard() {
      const card = modal.querySelector('.isl-card'), box = modal.querySelector('.isl-in'); if (!box || modal.hidden || modal.classList.contains('scroll')) return;
      box.style.zoom = 1; for (let k = 0; k < 6; k++) { const over = card.scrollHeight - card.clientHeight; if (over <= 1) break; box.style.zoom = Math.max(0.4, Number(box.style.zoom) * (card.clientHeight - 30) / (card.scrollHeight - 30 + 2)); }
    }
    const close = () => { modal.hidden = true; modal.innerHTML = ''; modal.onclick = null; };
    function open(html, cls = '') { modal.className = 'isl-modal ' + cls; modal.innerHTML = `<div class="isl-card"><button class="isl-x" data-isl-x aria-label="Zurück">✕</button><div class="isl-in">${html}</div></div>`; modal.hidden = false; fitCard(); later(fitCard, 350); if (document.documentElement.classList.contains('tv')) later(() => (modal.querySelector('button:not(.isl-x)') || modal.querySelector('button')).focus(), 60); }
    modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-isl-x]')) { sfx('click'); close(); } });

    function choose(k) {
      const m = count() - 1, a = active(); if (a >= 0) return api.say(slotsOf(m)[a].f ? 'Erst wird die andere Baustelle fertig. ' + hint() : 'Es gibt schon eine Baustelle. Bau erst dort weiter.');
      const isle = st().i[m], begun = slotsOf(m).filter(Boolean).map((b) => b.k), rest = isle.l.filter((x) => !begun.includes(x)).slice(0, 4), idx = begun.length, col = colorOf(m);
      open(`<h2>${COST[idx]} 🧱 ${NIGHTS[idx] ? '· ' + '🌙'.repeat(NIGHTS[idx]) : ''}</h2><div class="isl-pick">${rest.map((x) => `<button data-kind="${x}" aria-label="${esc(B.KIND[x][0])}"><svg viewBox="-85 -165 170 175">${B.svg(x, col)}</svg><i>✔</i></button>`).join('')}</div>`, 'pick');
      api.say('Was möchtest du bauen?'); let chosen = null;
      modal.querySelector('.isl-pick').onclick = (e) => {
        const b = e.target.closest('[data-kind]'); if (!b) return; const kind = b.dataset.kind; sfx('click');
        if (chosen !== kind) { chosen = kind; modal.querySelectorAll('[data-kind]').forEach((x) => x.classList.toggle('on', x === b)); api.say(Cap(B.KIND[kind][0]) + '. Tippe nochmal, wenn du das bauen willst.'); return; }
        st().b[m + '.' + k] = { k: kind, ts: now().getTime(), c: COST[idx], w: NIGHTS[idx], n: 0, f: 0, u: 0 }; save(); close(); draw(); api.say('Los geht es! Tippe auf die Baustelle und lege deine Steine.');
      };
    }
    function lay(k) {
      const b = st().b[n + '.' + k]; if (!bricks()) { sfx('bump'); return api.say(hint()); }
      b.n++; sfx('drop'); api.track('laid', 1);
      if (b.n >= b.c) {
        b.f = dayNo(); save(); draw(); sfx('up');
        return api.say(b.w ? `Alle Steine liegen! Jetzt bauen die Dinos in der Nacht weiter. ${b.w === 1 ? 'Morgen ist es fertig.' : `In ${SoftEnd.num(b.w)} Nächten ist es fertig.`}` : 'Fertig! Tippe darauf und pack es aus.');
      }
      save(); draw();
      if (!bricks()) api.say(hint()); else if (b.c - b.n === 1) api.say('Noch ein Stein!');
    }
    function unwrap(k) {
      const b = st().b[n + '.' + k]; b.u = 1; save(); draw(); sfx('fanfare'); Fx.confetti(70); api.track('built', 1);
      const d = doneOn(n), full = d === SLOTS;
      Speech.sayThen(`${pick(['Tada!', 'Schau mal!', 'Super!'])} ${Cap(B.KIND[b.k][0])} ist fertig!`, () => { if (dead) return; if (eggDue() >= 0) egg(); else if (full) api.say(hint()); });
      api.roundOver();
    }
    function egg() {
      const m = count() - 1, j = eggDue(); if (j < 0) return; const no = m * EGGS.length + j, r = seeded(no + 40), cols = shuffleBy(HUES.map((_, k) => k), r).slice(0, 3);
      open(`<h2>🥚</h2><div class="isl-pick eggs">${cols.map((h) => `<button data-egg="${h}" aria-label="Ei"><span style="filter:hue-rotate(${HUES[h]}deg) saturate(2.4) sepia(.35)">🥚</span></button>`).join('')}</div>`, 'must');
      api.say('Ein Dino möchte bei dir einziehen! Such dir ein Ei aus.');
      modal.querySelector('.isl-pick').onclick = (e) => {
        const b = e.target.closest('[data-egg]'); if (!b) return;
        st().d[m + '.' + j] = { s: mix(no, DINOS.length, 2), h: Number(b.dataset.egg), a: no < DINOS.length ? 0 : 1 + mix(no, HATS.length - 1, 3), d: dayNo(), ts: now().getTime() }; save(); close(); draw(); sfx('good');
        api.say('Das Ei wird jetzt schön warm gehalten. Morgen schlüpft der Dino.' + (complete() ? ' ' + hint() : ''));
      };
    }
    function find() {
      const day = b36(dayNo()), f = st().f; if (f[day]) return; const it = findAt(Object.keys(f).length); f[day] = 1; save(); draw(); sfx('coin'); api.track('finds', 1);
      open(`<div class="isl-find t${it.tier}">${it.e}</div><h2>${esc(it.name)}</h2>`); api.say(`${['', 'In Gold: ', 'Funkelnd: '][it.tier]}${it.name}! Das kommt in dein Regal.`);
    }
    function album() {
      const got = Object.keys(st().f).length, best = {}; for (let k = 0; k < got; k++) { const f = findAt(k); best[f.e] = Math.max(best[f.e] || 0, f.tier + 1); }
      const shelf = (sh) => { const all = B.FINDS.filter((x) => x.shelf === sh), have = all.filter((x) => best[x.e]); return `<h3>${esc(sh)}</h3><div class="isl-shelf">${have.map((x) => `<button class="t${best[x.e] - 1}" data-name="${esc(x.name)}">${x.e}</button>`).join('')}${have.length < all.length ? `<i>+${all.length - have.length}</i>` : ''}</div>`; };
      open(`<h2>🐚 ${Object.keys(best).length} / ${B.FINDS.length}</h2><div class="isl-shelves">${B.SHELVES.map(shelf).join('')}</div>`, 'wide scroll');
      api.say(got ? 'Das hast du schon alles gefunden. Tippe etwas an.' : 'Hier kommen deine Fundstücke hinein. Jeden Tag spült das Meer etwas an.');
      modal.querySelector('.isl-shelves').onclick = (e) => { const b = e.target.closest('[data-name]'); if (b) { sfx('click'); api.say(b.dataset.name); } };
    }
    function ask() {
      const day = b36(dayNo()); if (st().q[day]) return api.say('Die Dino-Frage hast du heute schon beantwortet. Morgen gibt es eine neue.');
      const q = question(); if (!q) return; const d = allDinos()[dayNo() % Math.max(1, allDinos().length)];
      open(`<div class="isl-asker"><svg viewBox="-60 -120 120 124">${d ? dinoImg(d, 110) : dinoImg({ s: 1, h: 0, a: 0 }, 110)}</svg></div><div class="quiz-box">${q.html || ''}<div class="g-choices">${q.choices.map((c, k) => `<button class="g-choice" data-k="${k}">${c.label}</button>`).join('')}</div></div>`, 'wide ask g-' + q.game);
      const line = 'Die Dino-Frage! ' + (q.say || ''); api.say(line);
      modal.querySelector('.isl-asker').onclick = () => api.say(line);
      modal.querySelector('.g-choices').onclick = (e) => {
        const b = e.target.closest('[data-k]'); if (!b || b.disabled) return; const c = q.choices[Number(b.dataset.k)];
        if (String(c.value) !== String(q.answer)) { b.disabled = true; b.classList.add('wrong'); sfx('bad'); return api.say('Hmm, noch nicht. Schau nochmal genau.'); }
        b.classList.add('right'); modal.querySelectorAll('.g-choice').forEach((x) => (x.disabled = true)); st().q[day] = 1; save(); sfx('good'); api.track('asked', 1); api.say('Richtig! Dafür bekommst du zwei Steine.'); later(() => { close(); draw(); }, 1900);
      };
    }
    function map() {
      const go = complete();
      open(`${go ? `<h2>⛵</h2><div class="isl-pick lands">${offers().map((t) => `<button data-new="${t}" aria-label="${esc(B.THEMES[t].name)}" style="--l:${B.THEMES[t].land};--s:${B.THEMES[t].sea};--d:${B.THEMES[t].sand}"><i></i><span>${B.THEMES[t].emoji}</span></button>`).join('')}</div>` : ''}<h2>🗺️</h2><div class="isl-map">${Object.keys(st().i).map(Number).sort((a, b) => b - a).map((m) => { const T = theme(m); return `<button data-isle="${m}" class="${m === n ? 'on' : ''}" style="--l:${T.land};--s:${T.sea};--d:${T.sand}" aria-label="${esc(title(m))}"><i></i><span>${T.emoji}</span><small>${doneOn(m) === SLOTS ? '⭐' : `${doneOn(m)} / ${SLOTS}`}</small></button>`; }).join('')}</div>`, 'wide scroll');
      api.say(go ? 'Wohin soll das Schiff fahren? Such dir eine neue Insel aus. Deine alten Inseln bleiben, du kannst sie immer besuchen.' : 'Das sind deine Inseln. Wenn alle zwölf Plätze bebaut sind, fährst du zu einer neuen.'); let chosen = null;
      modal.querySelector('.isl-card').onclick = (e) => {
        const o = e.target.closest('[data-isle]'), w = e.target.closest('[data-new]');
        if (o) { n = Number(o.dataset.isle); sfx('click'); close(); draw(); api.say(title(n)); }
        if (w) { const t = Number(w.dataset.new); if (chosen !== t) { chosen = t; modal.querySelectorAll('[data-new]').forEach((x) => x.classList.toggle('on', x === w)); return api.say(B.THEMES[t].name + '. Tippe nochmal, dann fahren wir los.'); } n = found(t); close(); draw(); sfx('fanfare'); Fx.confetti(60); api.say(`Willkommen auf deiner neuen Insel! ${title(n)}. ` + hint()); }
      };
    }

    /* Dekorieren: antippen in der Leiste, dann mit dem Finger verschieben */
    const decoOn = () => Object.values(st().o).filter((o) => !o.z && o.i === n).length;
    tray.addEventListener('click', (e) => {
      const a = e.target.closest('[data-add]'); if (!a) return;
      if (decoOn() >= 30) return api.say('Die Insel ist voll. Räum erst etwas weg.');
      sel = uid(); st().o[sel] = { i: n, e: a.dataset.add, x: +(0.42 + Math.random() * 0.16).toFixed(3), y: +(0.45 + Math.random() * 0.2).toFixed(3), ts: now().getTime() }; save(); sfx('drop'); draw();
    });
    const move = (dx, dy) => { const o = sel && st().o[sel]; if (!o || o.z) return; const L = view._g.land; o.x = +Math.max(0, Math.min(1, o.x + dx / L.w)).toFixed(3); o.y = +Math.max(0.06, Math.min(1.02, o.y + dy / L.h)).toFixed(3); o.ts = now().getTime(); };
    const svgPt = (e) => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(view.firstElementChild.getScreenCTM().inverse()); return [q.x, q.y]; };
    view.addEventListener('pointerdown', (e) => { if (mode !== 'deco') return; const d = e.target.closest('[data-deco]'); sel = d ? d.dataset.deco : null; mark(); if (!d) return; e.preventDefault(); drag = { id: e.pointerId, p: svgPt(e), el: d }; try { view.setPointerCapture(e.pointerId); } catch { /* egal */ } });
    view.addEventListener('pointermove', (e) => { if (!drag || drag.id !== e.pointerId) return; const p = svgPt(e); move(p[0] - drag.p[0], p[1] - drag.p[1]); drag.p = p; const o = st().o[sel], L = view._g.land; drag.el.setAttribute('transform', `translate(${(L.x + L.w * o.x).toFixed(1)} ${(L.y + L.h * o.y).toFixed(1)})`); });
    const up = (e) => { if (drag && drag.id === e.pointerId) { drag = null; save(); draw(); } };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);

    function tap(what) {
      const [w, id] = what.split(/:(.*)/); if (mode === 'deco') return;
      if (w === 'plot') { sfx('click'); return choose(Number(id)); }
      if (w === 'site') return lay(Number(id));
      if (w === 'open') return unwrap(Number(id));
      if (w === 'wait') { sfx('step'); return api.say(hint()); }
      if (w === 'find') return find();
      if (w === 'feast') { sfx('good'); Fx.confetti(40); return api.say(feast()[2]); }
      const e = view.querySelector(`[data-il="${what}"]`); if (e) { e.classList.remove('hop'); void e.getBoundingClientRect(); e.classList.add('hop'); }
      if (w === 'build') { sfx('click'); return api.say(Cap(B.KIND[st().b[n + '.' + id].k][0]) + '.'); }
      if (w === 'egg') { sfx('step'); return api.say('Das Ei wackelt schon. Morgen schlüpft der Dino.'); }
      if (w === 'dino') {
        sfx('good'); const d = st().d[id], done = slotsOf(n).filter(isDone), guest = !id.startsWith(n + '.'), near = done.length && Math.random() < 0.35 ? `Weißt du, was mir hier gefällt? ${Cap(B.KIND[pick(done).k][0])}!` : pick(TALK);
        return api.say(`Ich bin ${dinoName(id)}, ${DINOS[d.s].word}. ${guest ? 'Ich bin heute zu Besuch. ' : ''}${near}`);
      }
    }
    view.addEventListener('click', (e) => { const a = e.target.closest('[data-il]'); if (a) tap(a.dataset.il); });
    view.addEventListener('keydown', (e) => {
      const a = e.target.closest('[data-il]'), d = e.target.closest('[data-deco]');
      if (e.key === 'Enter' || e.key === ' ') { if (a) { e.preventDefault(); e.stopPropagation(); const w = a.dataset.il; tap(w); const again = view.querySelector(`[data-il="${w}"]`) || view.querySelector('[data-il]'); if (modal.hidden && again) again.focus(); } else if (d) { e.preventDefault(); e.stopPropagation(); sel = sel === d.dataset.deco ? null : d.dataset.deco; mark(); } return; }
      const v = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key]; if (d && sel === d.dataset.deco && v) { e.preventDefault(); e.stopPropagation(); move(...v); save(); draw(); view.querySelector(`[data-deco="${sel}"]`)?.focus(); }
    });
    stage.querySelector('.isl').addEventListener('click', (e) => {
      const b = e.target.closest('[data-isl]'); if (!b) return; const w = b.dataset.isl; sfx('click');
      if (w === 'bricks') { const k = bricks(); return api.say(`Du hast ${k === 1 ? 'einen Baustein' : k + ' Bausteine'}. Neue bekommst du, wenn du andere Spiele spielst, eine Aufgabe schaffst oder die Dino-Frage beantwortest.`); }
      if (w === 'ask') return ask(); if (w === 'album') return album(); if (w === 'map') return map();
      if (w === 'del') { if (!sel || !st().o[sel] || st().o[sel].z) return api.say('Tippe erst an, was weg soll.'); st().o[sel] = { z: 1, ts: now().getTime() }; sel = null; save(); return draw(); }
      if (w === 'deco') { mode = mode === 'deco' ? 'view' : 'deco'; sel = null; draw(); api.say(mode === 'deco' ? 'Jetzt kannst du schmücken. Tippe unten etwas an und schieb es, wohin du willst.' : 'Schön sieht das aus!'); }
    });
    const ro = new ResizeObserver(() => { if (!drag) draw(); if (!modal.hidden) fitCard(); }); ro.observe(view);
    draw();
    const first = !Object.keys(s.b).length, f = feast();
    api.say(first ? 'Willkommen auf deiner eigenen Insel! Hier baust du jeden Tag ein bisschen. ' + hint() : `Hallo! ${f && Math.random() < 0.5 ? f[2] + ' ' : ''}${hint()}`);
    if (eggDue() >= 0) later(egg, 1500);
    if (document.documentElement.classList.contains('tv')) later(() => (view.querySelector('.ready, .site, .call') || view.querySelector('[data-il]'))?.focus(), 80);
    return { destroy() { dead = true; ro.disconnect(); timers.forEach(clearTimeout); save(); }, repeat() { api.say(hint()); }, redraw: () => { if (modal.hidden && !drag) { n = Math.min(n, count() - 1); draw(); } }, hint };
  }

  const T0 = B.THEMES[0].col, at = (k, x, y, z) => `<g transform="translate(${x} ${y}) scale(${z})">${B.svg(k, T0)}</g>`;
  const api_ = { shift: 0, round, merge, pack, bricks, count, found, offers, slotsOf, findAt, dinoName, dayNo, feast, daysLeft, theme, title, _st: st, SLOTS, EGGS, NIGHTS, COST };
  GameKit.register({
    id: ID, title: 'Meine Dino-Insel', emoji: '🏝️', color: '#2fb3c9', endless: true, noStars: true, direct: true, hero: true, music: 'ruhe',
    short: 'Jeden Tag ein bisschen bauen', about: 'Das ist deine eigene Insel. Baue jeden Tag ein bisschen weiter.',
    cover: svgCover(`<ellipse cx="160" cy="146" rx="150" ry="30" fill="#f6e2ab"/><ellipse cx="160" cy="138" rx="132" ry="25" fill="#92d36e"/>${at('leuchtturm', 62, 138, 0.72)}${at('baumhaus', 238, 140, 0.76)}${at('huette', 118, 146, 0.62)}${DINOS[3].a.replace('<svg ', '<svg x="136" y="60" width="92" height="92" ')}`),
    worlds: [{ name: 'Dino-Insel', emoji: '🏝️', levels: 1 }], doing: 'baut', choosing: 'baut an der Dino-Insel',
    play, merge, pack,
    badge: () => `🧱 ${bricks()}${count() ? ` · 🏝️ ${count()}` : ''}`,
    prog: () => (count() ? `${title(count() - 1)}: ${slotsOf(count() - 1).filter(isDone).length} / ${SLOTS} gebaut · ${count()}. Insel · ${allDinos().length} Dinos · ${Object.keys(st().f).length} Fundstücke` : 'noch nicht begonnen'),
    stats: (a) => `${a.m.built || 0} ${a.m.built === 1 ? 'Bauwerk' : 'Bauwerke'} fertig, ${a.m.laid || 0} Steine gelegt${a.m.asked ? `, ${a.m.asked} Dino-Fragen gelöst` : ''}`,
  });
  // Die Insel steht in der Übersicht ganz oben
  GameKit.games.unshift(GameKit.games.pop());
  return api_;
})();
window.Insel = Insel;
