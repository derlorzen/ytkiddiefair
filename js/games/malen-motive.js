/* Kinderkino – Malbuch: eigene Ausmal-Motive (selbst gezeichnet, schwarze Linien auf Weiß).
 * Jede Form ist weiß gefüllt und wird von hinten nach vorne gezeichnet – so entstehen geschlossene Flächen,
 * die der Farbeimer füllen kann. */
'use strict';

const MalMotive = (() => {
  const star = (cx, cy, r, n = 5) => {
    let d = '';
    for (let i = 0; i < n * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * 0.45 : r;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1);
    }
    return `<path d="${d}Z"/>`;
  };
  const cloud = (x, y, s = 1) => `<path d="M${x} ${y} a${20 * s} ${20 * s} 0 0 1 ${30 * s} -${18 * s} a${26 * s} ${26 * s} 0 0 1 ${48 * s} ${4 * s} a${20 * s} ${20 * s} 0 0 1 ${12 * s} ${34 * s} h-${80 * s} a${16 * s} ${16 * s} 0 0 1 -${10 * s} -${20 * s}Z"/>`;
  const flower = (cx, cy, r) => {
    let s = '';
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; s += `<circle cx="${(cx + Math.cos(a) * r * 0.8).toFixed(1)}" cy="${(cy + Math.sin(a) * r * 0.8).toFixed(1)}" r="${(r * 0.5).toFixed(1)}"/>`; }
    return s + `<circle cx="${cx}" cy="${cy}" r="${(r * 0.45).toFixed(1)}"/>`;
  };
  const sun = (cx, cy, r) => {
    let rays = '';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rays += `M${(cx + Math.cos(a) * (r + 8)).toFixed(1)} ${(cy + Math.sin(a) * (r + 8)).toFixed(1)} L${(cx + Math.cos(a) * (r + 24)).toFixed(1)} ${(cy + Math.sin(a) * (r + 24)).toFixed(1)} `; }
    return `<path d="${rays}" fill="none"/><circle cx="${cx}" cy="${cy}" r="${r}"/>`;
  };
  const tower = (x, y, w, h) => {
    const m = w / 5; let d = `M${x} ${y + h} L${x} ${y}`;
    for (let i = 0; i < 5; i++) d += ` L${x + i * m} ${y} ${i % 2 ? '' : `L${x + i * m} ${y - 18} L${x + (i + 1) * m} ${y - 18}`} L${x + (i + 1) * m} ${y}`;
    return `<path d="${d} L${x + w} ${y + h}Z"/>`;
  };
  const dot = (x, y, r = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#222"/>`;
  const ground = (y = 340) => `<path d="M0 ${y} Q200 ${y - 22} 400 ${y} L400 400 L0 400Z"/>`;

  const M = [
    { id: 'dino', name: 'Der kleine Dino', emoji: '🦖', art: () => ground() + sun(70, 70, 32)
      + `<path d="M150 190 L160 158 L180 182Z"/><path d="M178 175 L192 145 L208 172Z"/><path d="M206 170 L222 142 L236 172Z"/>`
      + `<path d="M150 262 Q60 272 26 226 Q90 250 160 228Z"/>`
      + `<rect x="160" y="268" width="36" height="74" rx="14"/><rect x="226" y="268" width="36" height="74" rx="14"/>`
      + `<ellipse cx="210" cy="232" rx="82" ry="66"/><ellipse cx="228" cy="248" rx="44" ry="38"/>`
      + `<path d="M240 192 Q248 122 290 102 Q350 90 362 130 Q366 162 320 166 L292 170 Q282 202 262 212Z"/>`
      + `<circle cx="318" cy="122" r="11"/>${dot(321, 123, 5)}<path d="M302 150 Q326 158 352 146" fill="none"/>`
      + `<path d="M268 218 Q300 220 302 242" fill="none"/>` },
    { id: 'fuchs', name: 'Fuchs', emoji: '🦊', art: () => ground(355)
      + `<path d="M240 330 C330 340 382 270 352 196 C342 250 300 282 240 292Z"/><path d="M352 196 C368 228 362 262 344 278 C330 256 334 224 352 196Z"/>`
      + `<ellipse cx="200" cy="282" rx="70" ry="74"/><path d="M168 232 Q200 300 232 232 Q200 252 168 232Z"/>`
      + `<ellipse cx="165" cy="352" rx="28" ry="14"/><ellipse cx="235" cy="352" rx="28" ry="14"/>`
      + `<path d="M140 122 L148 50 L192 100Z"/><path d="M260 122 L252 50 L208 100Z"/>`
      + `<path d="M120 130 Q200 70 280 130 Q262 200 200 216 Q138 200 120 130Z"/>`
      + `<path d="M158 170 Q200 150 242 170 Q226 210 200 216 Q174 210 158 170Z"/>`
      + `<ellipse cx="200" cy="190" rx="11" ry="8" fill="#222"/>${dot(170, 142, 7)}${dot(230, 142, 7)}` },
    { id: 'eule', name: 'Eule', emoji: '🦉', art: () => `<path d="M330 36 A42 42 0 1 0 372 100 A32 32 0 1 1 330 36Z"/>` + star(60, 60, 16) + star(110, 30, 10)
      + `<path d="M20 322 L380 300 L380 326 L20 348Z"/>`
      + `<path d="M120 142 L112 80 L166 120Z"/><path d="M280 142 L288 80 L234 120Z"/>`
      + `<ellipse cx="200" cy="222" rx="100" ry="114"/><ellipse cx="200" cy="252" rx="62" ry="74"/>`
      + `<path d="M175 232 q10 10 20 0 M205 232 q10 10 20 0 M190 262 q10 10 20 0 M175 292 q10 10 20 0 M205 292 q10 10 20 0" fill="none"/>`
      + `<path d="M110 190 Q78 250 120 312 Q132 250 110 190Z"/><path d="M290 190 Q322 250 280 312 Q268 250 290 190Z"/>`
      + `<circle cx="160" cy="166" r="34"/><circle cx="240" cy="166" r="34"/>${dot(165, 170, 12)}${dot(235, 170, 12)}`
      + `<path d="M188 192 L212 192 L200 216Z"/><path d="M170 328 l-8 18 M180 330 v18 M190 328 l8 18 M210 328 l-8 18 M220 330 v18 M230 328 l8 18" fill="none"/>` },
    { id: 'hund', name: 'Hund', emoji: '🐶', art: () => ground(352)
      + `<path d="M302 262 Q352 228 340 196 Q330 236 296 248Z"/>`
      + `<rect x="140" y="296" width="30" height="58" rx="12"/><rect x="182" y="300" width="30" height="56" rx="12"/><rect x="240" y="300" width="30" height="56" rx="12"/><rect x="278" y="296" width="30" height="58" rx="12"/>`
      + `<ellipse cx="220" cy="284" rx="96" ry="58"/><ellipse cx="246" cy="270" rx="30" ry="22"/>`
      + `<circle cx="140" cy="190" r="64"/>`
      + `<path d="M92 148 Q58 168 70 242 Q96 232 106 174Z"/><path d="M188 148 Q222 168 210 242 Q184 232 174 174Z"/>`
      + `<ellipse cx="140" cy="216" rx="32" ry="24"/><ellipse cx="140" cy="204" rx="11" ry="8" fill="#222"/>${dot(118, 176, 7)}${dot(162, 176, 7)}`
      + `<path d="M130 224 Q140 232 150 224" fill="none"/>`
      + `<circle cx="340" cy="350" r="28"/><path d="M314 340 Q340 356 366 340" fill="none"/>` },
    { id: 'katze', name: 'Katze', emoji: '🐱', art: () => ground(355)
      + `<path d="M252 338 Q340 340 330 262 Q346 250 352 266 Q362 362 258 356Z"/>`
      + `<path d="M140 352 Q118 240 200 220 Q282 240 260 352Z"/>`
      + `<path d="M140 132 L134 60 L186 106Z"/><path d="M260 132 L266 60 L214 106Z"/>`
      + `<ellipse cx="200" cy="160" rx="76" ry="64"/>`
      + `<ellipse cx="172" cy="150" rx="11" ry="15"/><ellipse cx="228" cy="150" rx="11" ry="15"/>${dot(174, 153, 5)}${dot(226, 153, 5)}`
      + `<path d="M192 176 L208 176 L200 186Z" fill="#222"/><path d="M126 180 L176 186 M126 196 L176 192 M274 180 L224 186 M274 196 L224 192" fill="none"/>`
      + `<ellipse cx="175" cy="352" rx="22" ry="12"/><ellipse cx="225" cy="352" rx="22" ry="12"/>`
      + `<circle cx="78" cy="330" r="36"/><path d="M52 312 Q86 330 102 362 M48 338 Q80 348 96 300" fill="none"/>` },
    { id: 'haus', name: 'Haus', emoji: '🏡', art: () => `<path d="M0 330 L400 330 L400 400 L0 400Z"/>` + sun(340, 60, 30) + cloud(50, 90)
      + `<rect x="250" y="84" width="30" height="60"/><path d="M70 182 L200 70 L330 182Z"/><rect x="90" y="180" width="220" height="150"/>`
      + `<rect x="175" y="246" width="50" height="84" rx="20"/>${dot(215, 292, 4)}`
      + `<rect x="110" y="204" width="46" height="46"/><path d="M133 204 v46 M110 227 h46" fill="none"/>`
      + `<rect x="244" y="204" width="46" height="46"/><path d="M267 204 v46 M244 227 h46" fill="none"/>`
      + `<circle cx="200" cy="138" r="18"/>`
      + `<rect x="348" y="250" width="20" height="80"/><circle cx="358" cy="226" r="38"/>` + flower(40, 312, 12) + flower(68, 318, 10) },
    { id: 'auto', name: 'Auto', emoji: '🚗', art: () => `<path d="M0 320 L400 320 L400 400 L0 400Z"/><path d="M30 362 h40 M110 362 h40 M190 362 h40 M270 362 h40 M350 362 h40" fill="none"/>`
      + sun(70, 70, 28) + cloud(250, 80)
      + `<path d="M40 282 L40 232 Q45 212 80 206 L120 200 L160 145 L272 145 L312 200 L350 210 Q366 216 366 240 L366 282Z"/>`
      + `<path d="M135 200 L170 160 L210 160 L210 200Z"/><path d="M226 200 L226 160 L264 160 L294 200Z"/><path d="M218 200 v74" fill="none"/>`
      + `<circle cx="350" cy="234" r="9"/><rect x="36" y="248" width="20" height="14" rx="4"/>`
      + `<circle cx="112" cy="286" r="36"/><circle cx="112" cy="286" r="14"/><circle cx="296" cy="286" r="36"/><circle cx="296" cy="286" r="14"/>` },
    { id: 'zug', name: 'Zug', emoji: '🚂', art: () => `<path d="M0 330 h400 v12 h-400Z"/><path d="M0 354 h400" fill="none"/>`
      + `<circle cx="124" cy="112" r="20"/><circle cx="156" cy="80" r="26"/><circle cx="198" cy="52" r="32"/>`
      + `<path d="M100 202 L94 150 L136 150 L130 202Z"/><rect x="88" y="138" width="54" height="16" rx="5"/>`
      + `<rect x="70" y="200" width="150" height="82" rx="20"/><path d="M110 200 v82 M150 200 v82" fill="none"/>`
      + `<rect x="200" y="136" width="132" height="20" rx="6"/><rect x="210" y="152" width="112" height="130" rx="8"/><rect x="236" y="172" width="60" height="50" rx="6"/>`
      + `<rect x="44" y="256" width="40" height="26" rx="5"/><circle cx="64" cy="226" r="12"/>`
      + `<circle cx="112" cy="302" r="30"/><circle cx="112" cy="302" r="9"/><circle cx="182" cy="302" r="30"/><circle cx="182" cy="302" r="9"/><circle cx="276" cy="302" r="30"/><circle cx="276" cy="302" r="9"/>` },
    { id: 'rakete', name: 'Rakete', emoji: '🚀', art: () => `<circle cx="80" cy="322" r="56"/><ellipse cx="80" cy="322" rx="96" ry="20" fill="none"/>`
      + `<circle cx="332" cy="80" r="40"/><circle cx="318" cy="70" r="8"/><circle cx="346" cy="96" r="10"/>`
      + star(70, 70, 18) + star(330, 230, 16) + star(120, 170, 11) + star(300, 340, 12)
      + `<path d="M176 300 Q200 382 224 300Z"/>`
      + `<path d="M160 228 L118 302 L166 288Z"/><path d="M240 228 L282 302 L234 288Z"/>`
      + `<path d="M200 38 Q262 110 246 292 L154 292 Q138 110 200 38Z"/><path d="M168 96 Q200 108 232 96" fill="none"/>`
      + `<circle cx="200" cy="160" r="30"/><circle cx="200" cy="160" r="19"/><path d="M158 238 Q200 252 242 238" fill="none"/>` },
    { id: 'fisch', name: 'Fisch', emoji: '🐠', art: () => `<path d="M0 340 Q100 320 200 340 Q300 360 400 336 L400 400 L0 400Z"/>`
      + `<path d="M40 342 Q18 290 46 248 Q62 290 56 342Z"/><path d="M350 342 Q330 280 360 228 Q376 290 368 342Z"/>`
      + `<circle cx="90" cy="112" r="12"/><circle cx="70" cy="72" r="9"/><circle cx="98" cy="40" r="14"/>`
      + `<path d="M250 200 L322 148 L310 200 L322 252Z"/><path d="M160 146 Q200 98 232 150Z"/>`
      + `<ellipse cx="190" cy="200" rx="90" ry="60"/><path d="M170 144 Q154 200 170 256 M216 144 Q200 200 216 256" fill="none"/>`
      + `<circle cx="130" cy="186" r="12"/>${dot(128, 186, 5)}<path d="M102 212 Q112 218 120 212" fill="none"/>`
      + `<path d="M248 348 Q270 308 292 348Z"/>` + star(322, 352, 22)
      + `<ellipse cx="320" cy="80" rx="28" ry="16"/><path d="M346 80 L366 66 L366 94Z"/>` },
    { id: 'schmetterling', name: 'Schmetterling', emoji: '🦋', art: () => ground(360) + flower(60, 330, 22) + flower(340, 335, 20)
      + `<path d="M200 190 Q118 58 58 110 Q28 192 200 202Z"/><path d="M200 190 Q282 58 342 110 Q372 192 200 202Z"/>`
      + `<path d="M200 202 Q88 210 100 292 Q150 322 200 212Z"/><path d="M200 202 Q312 210 300 292 Q250 322 200 212Z"/>`
      + `<circle cx="112" cy="132" r="22"/><circle cx="288" cy="132" r="22"/><circle cx="136" cy="262" r="16"/><circle cx="264" cy="262" r="16"/>`
      + `<ellipse cx="200" cy="212" rx="14" ry="72"/><circle cx="200" cy="130" r="18"/>`
      + `<path d="M193 116 Q180 82 165 76 M207 116 Q220 82 235 76" fill="none"/><circle cx="163" cy="74" r="6"/><circle cx="237" cy="74" r="6"/>` },
    { id: 'blumen', name: 'Blumen', emoji: '🌷', art: () => sun(340, 56, 26)
      + `<path d="M200 278 Q192 200 200 140 M196 278 Q150 230 120 170 M204 278 Q250 230 284 166" fill="none"/>`
      + `<path d="M196 232 Q150 200 138 222 Q160 246 196 238Z"/><path d="M204 214 Q248 186 262 206 Q240 232 204 222Z"/>`
      + flower(200, 120, 44) + flower(118, 166, 34) + flower(286, 162, 34)
      + `<path d="M132 290 L268 290 L250 380 L150 380Z"/><rect x="120" y="274" width="160" height="26" rx="6"/>` + star(200, 335, 18) },
    { id: 'regenbogen', name: 'Regenbogen', emoji: '🌈', art: () => `<path d="M0 362 Q200 322 400 362 L400 400 L0 400Z"/>` + sun(64, 62, 28)
      + [170, 146, 122, 98, 74].map((r) => `<path d="M${200 - r} 300 A${r} ${r} 0 0 1 ${200 + r} 300Z"/>`).join('')
      + cloud(10, 300, 1.15) + cloud(268, 300, 1.15)
      + `<path d="M296 60 q10 -10 20 0 q10 -10 20 0 M330 100 q8 -8 16 0 q8 -8 16 0" fill="none"/>` },
    { id: 'burg', name: 'Burg', emoji: '🏰', art: () => ground(350) + cloud(160, 60)
      + `<path d="M80 122 v-56 M320 122 v-56" fill="none"/><path d="M80 66 L118 78 L80 92Z"/><path d="M320 66 L358 78 L320 92Z"/>`
      + tower(110, 190, 180, 160) + tower(40, 140, 80, 210) + tower(280, 140, 80, 210)
      + `<path d="M170 350 L170 282 A30 30 0 0 1 230 282 L230 350Z"/><path d="M200 252 v98" fill="none"/>`
      + `<path d="M68 210 v-16 a12 12 0 0 1 24 0 v16Z"/><path d="M308 210 v-16 a12 12 0 0 1 24 0 v16Z"/><path d="M68 270 v-16 a12 12 0 0 1 24 0 v16Z"/><path d="M308 270 v-16 a12 12 0 0 1 24 0 v16Z"/>`
      + `<circle cx="200" cy="222" r="16"/>` },
    { id: 'eis', name: 'Eis', emoji: '🍦', art: () => sun(60, 60, 26)
      + `<path d="M150 212 L250 212 L200 372Z"/><path d="M162 248 L238 248 M176 290 L224 290 M188 330 L212 330" fill="none"/>`
      + `<circle cx="160" cy="188" r="50"/><circle cx="240" cy="188" r="50"/><circle cx="200" cy="122" r="56"/>`
      + `<path d="M180 100 l8 -6 M214 92 l8 4 M226 130 l6 -8 M170 134 l8 2 M200 140 l-2 -8" fill="none"/>`
      + `<path d="M200 66 Q210 34 236 26" fill="none"/><circle cx="200" cy="66" r="18"/>` + star(330, 110, 20) + star(320, 300, 14) },
    { id: 'bagger', name: 'Bagger', emoji: '🚜', art: () => ground(345) + sun(60, 56, 26)
      + `<path d="M286 342 Q332 284 386 342Z"/>`
      + `<path d="M236 232 L322 130 L342 146 L256 248Z"/><path d="M322 130 L372 222 L352 230 L306 146Z"/><path d="M334 222 L392 222 L382 272 L334 256Z"/>`
      + `<path d="M150 212 L150 120 L230 120 L242 212Z"/><path d="M165 136 L220 136 L228 192 L165 192Z"/>`
      + `<rect x="80" y="210" width="164" height="82" rx="10"/><rect x="96" y="226" width="40" height="30" rx="6"/>`
      + `<rect x="58" y="290" width="206" height="52" rx="26"/><circle cx="86" cy="316" r="16"/><circle cx="134" cy="316" r="12"/><circle cx="182" cy="316" r="12"/><circle cx="236" cy="316" r="16"/>` },
    { id: 'elefant', name: 'Elefant', emoji: '🐘', art: () => ground(352) + cloud(260, 70)
      + `<path d="M318 230 Q350 250 342 286" fill="none"/>`
      + `<rect x="130" y="270" width="40" height="80" rx="14"/><rect x="180" y="278" width="40" height="74" rx="14"/><rect x="240" y="278" width="40" height="74" rx="14"/><rect x="284" y="270" width="40" height="80" rx="14"/>`
      + `<ellipse cx="230" cy="240" rx="100" ry="70"/>`
      + `<path d="M84 190 Q60 260 84 300 Q100 296 98 270 Q92 240 110 214Z"/>`
      + `<circle cx="120" cy="170" r="60"/><path d="M136 140 Q200 110 196 186 Q186 236 140 226Z"/>${dot(102, 158, 7)}`
      + `<path d="M92 212 Q78 196 90 188" fill="none"/>` },
    { id: 'schneemann', name: 'Schneemann', emoji: '⛄', art: () => `<path d="M0 340 Q200 312 400 340 L400 400 L0 400Z"/>`
      + star(50, 60, 14, 6) + star(340, 50, 18, 6) + star(360, 200, 12, 6) + star(40, 200, 12, 6)
      + `<path d="M130 210 L64 166 M64 166 l-8 -18 M64 166 l-20 -2 M270 210 L336 166 M336 166 l8 -18 M336 166 l20 -2" fill="none"/>`
      + `<circle cx="200" cy="292" r="72"/><circle cx="200" cy="196" r="54"/><circle cx="200" cy="112" r="42"/>`
      + `<rect x="150" y="148" width="100" height="22" rx="10"/><path d="M220 160 L232 214 L252 210 L238 158Z"/>`
      + `<rect x="158" y="62" width="84" height="16" rx="4"/><rect x="172" y="12" width="56" height="54" rx="4"/>`
      + dot(184, 104, 6) + dot(216, 104, 6) + `<path d="M200 116 L242 126 L200 130Z"/>` + dot(200, 194, 6) + dot(200, 222, 6) + dot(200, 270, 7) + dot(200, 304, 7) },
  ];

  const wrap = (body, size = 800) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="${size}" height="${size}"><rect width="400" height="400" fill="#fff"/>`
    + `<g fill="#fff" stroke="#222" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
  const url = (m, size) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(wrap(m.art(), size));
  return { list: M, url };
})();
window.MalMotive = MalMotive;
