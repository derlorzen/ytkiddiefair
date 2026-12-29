// Rechnet mit Brunos echter Sprungkraft aus, welche Stellen eines Levels er erreichen kann.
// Läuft im Browser (page.evaluate). Liefert unerreichbare Knochen, Kisten und Plattformen sowie, ob das Ziel erreichbar ist.
export function wege([li, over = {}]) {
  const g = GameKit.games.find((x) => x.id === 'bruno'), { G, JUMP, MAXV, FALL, CUT, H } = { ...g._phys, ...over }, L = g._gen(li), W = 0.78, HH = 0.9, Q = 0.25;
  const raft = new Set(); for (const m of L.movers) for (let x = m.x0; x < m.x1 + m.w; x++) raft.add(x + ',' + m.y);   // Flöße fahren hin und her: überall einmal
  const tile = (x, y) => (x < 0 || x >= L.width ? '#' : y < 0 || y >= H ? ' ' : L.map[y][x]), solid = (x, y) => '#=?B'.includes(tile(x, y)), floor = (x, y) => solid(x, y) || raft.has(x + ',' + y);
  const bones = new Set(), boxes = new Set(), stood = new Set(), seen = new Set(), todo = [];
  const grab = (x, y) => L.meat.forEach(([mx, my], k) => { if (!bones.has(k) && x + W > mx + 0.2 && x < mx + 0.8 && y + HH > my + 0.2 && y < my + 0.8) bones.add(k); });
  const spike = (x, y) => { const sy = Math.floor(y + HH - 0.05); for (let t = Math.floor(x); t <= Math.floor(x + W); t++) if (tile(t, sy) === '^' && y + HH > sy + 0.45 && x + W > t + 0.15 && x < t + 0.85) return true; return false; };
  const land = (x, y) => { const k = Math.round(x / Q) + ',' + Math.round(y * 10); if (seen.has(k)) return; seen.add(k); todo.push([x, y]); const ty = Math.round(y + HH); for (let t = Math.floor(x + 0.04); t <= Math.floor(x + W - 0.04); t++) if (floor(t, ty)) stood.add(t + ',' + ty); };
  /** Ein Flug: Startgeschwindigkeit, gehaltene Bilder, Richtung d1 bis Bild ts, danach d2. */
  const fly = (x, y, vx, vy, hold, d1, ts, d2) => {
    for (let f = 0; f < 240; f++) {
      const d = f < ts ? d1 : d2; if (d) vx = Math.max(-MAXV, Math.min(MAXV, vx + d * 0.008)); else vx *= 0.94;
      vy = Math.min(FALL, vy + G * (f >= hold && vy < 0 ? CUT : 1));
      x += vx; const t0 = Math.floor(y + 0.02), t1 = Math.floor(y + HH - 0.02);
      if (vx > 0) { const tx = Math.floor(x + W); for (let t = t0; t <= t1; t++) if (solid(tx, t)) { x = tx - W - 0.001; vx = 0; break; } } else if (vx < 0) { const tx = Math.floor(x); for (let t = t0; t <= t1; t++) if (solid(tx, t)) { x = tx + 1.001; vx = 0; break; } }
      const prev = y + HH; y += vy; const l0 = Math.floor(x + 0.04), l1 = Math.floor(x + W - 0.04);
      if (vy > 0) { const ty = Math.floor(y + HH); for (let t = l0; t <= l1; t++) if (solid(t, ty) || (raft.has(t + ',' + ty) && prev <= ty + 0.05)) { y = ty - HH; if (!spike(x, y)) { grab(x, y); land(x, y); } return; } }
      else { const ty = Math.floor(y); let hit = null; for (let t = l0; t <= l1; t++) if (solid(t, ty) && (hit == null || Math.abs(t + 0.5 - x - W / 2) < Math.abs(hit + 0.5 - x - W / 2))) hit = t; if (hit != null) { y = ty + 1; vy = 0; if (tile(hit, ty) === '?') boxes.add(hit + ',' + ty); } }
      if (y > H || spike(x, y)) return; grab(x, y);
    }
  };
  let sy = 0; while (!solid(2, sy)) sy++; land(2.1, sy - HH);
  while (todo.length) {
    const [x, y] = todo.pop(), ty = Math.round(y + HH); grab(x, y);
    for (const d of [-1, 1]) {   // gehen, an Kanten hinunterfallen
      const nx = x + d * Q, edge = d > 0 ? nx + W : nx; if (nx < 0 || solid(Math.floor(edge), ty - 1) || spike(nx, y)) continue;
      if (floor(Math.floor(nx + 0.04), ty) || floor(Math.floor(nx + W - 0.04), ty)) land(nx, y); else fly(nx, y, d * MAXV, 0, 0, d, 99, d);
    }
    for (const v0 of [0, -MAXV, MAXV]) for (const hold of [99, 8]) for (const [a, ts, b] of [[0, 0, 0], [1, 99, 1], [-1, 99, -1], [0, 14, 1], [0, 14, -1], [1, 14, 0], [-1, 14, 0], [1, 20, -1], [-1, 20, 1]]) fly(x, y, v0, -JUMP, hold, a, ts, b);
  }
  const plat = []; for (let y = 0; y < H; y++) for (let x = 0; x < L.width; x++) if ('=?'.includes(L.map[y][x]) && (x === 0 || !'=?'.includes(L.map[y][x - 1]))) { let e = x; while ('=?'.includes(L.map[y][e] || '#')) e++; let ok = false; for (let t = x; t < e; t++) ok ||= stood.has(t + ',' + y); if (!ok) plat.push([x, y]); }
  return { li, bones: L.meat.filter((_, k) => !bones.has(k)), boxes: Object.keys(L.blocks).filter((k) => !boxes.has(k)), plat, goal: [...stood].some((k) => +k.split(',')[0] >= L.goal.x) };
}
