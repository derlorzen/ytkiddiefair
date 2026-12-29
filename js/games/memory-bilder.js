/* Kinderkino – Bilder fürs Memory: selbst gezeichnete Dinos, Haushaltsgeräte und Gefühle (SVG, 120×120). */
'use strict';

window.MemoryBilder = (() => {
  const INK = '#3a3350';
  const svg = (x) => `<svg viewBox="0 0 120 120" aria-hidden="true"><g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none">${x}</g></svg>`;
  const p = (d, f = 'none', more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
  const c = (x, y, r, f = 'none', more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${more}/>`;
  const el = (x, y, rx, ry, f = 'none', more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${more}/>`;
  const r = (x, y, w, h, rx, f = 'none', more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${more}/>`;
  const NO = 'stroke="none"';
  const eye = (x, y, s = 5) => c(x, y, s, '#fff', 'stroke-width="2"') + c(x + s * 0.25, y, s * 0.48, INK, NO);
  const leg = (x, y, w, h, f) => p(`M${x} ${y} V${y + h - 4} Q${x} ${y + h} ${x + 4} ${y + h} H${x + w} Q${x + w + 3} ${y + h - 6} ${x + w - 2} ${y + h - 8} V${y} Z`, f);
  const spots = (f, ...l) => l.map(([x, y, s]) => c(x, y, s, f, NO)).join('');

  const DINOS = [
    ['Tyrannosaurus', 'ein Tyrannosaurus', 'Der Tyrannosaurus hat riesige Zähne und winzige Arme.',
      leg(38, 76, 15, 32, '#d8492f')
      + p('M5 66 C22 72 32 52 50 46 C58 42 56 30 60 22 C67 8 98 8 108 20 C114 28 112 36 104 38 L84 41 L104 45 C102 54 92 55 84 54 C86 70 80 86 62 90 C40 94 18 86 5 66 Z', '#ef6a45')
      + p('M83 55 C85 70 79 84 64 88 C70 76 68 62 74 53 Z', '#ffd9a8', NO)
      + p('M88 41 l3 5 l4 -5 l3 5 l3 -6', '#fff', 'stroke-width="2"') + leg(52, 80, 17, 29, '#ef6a45')
      + p('M74 62 q10 2 13 8 M87 70 l5 -2 M87 70 l3 4') + eye(80, 24, 6) + c(103, 23, 1.6, INK, NO) + spots('#c23f28', [40, 60, 4], [30, 69, 3], [52, 58, 3])],
    ['Triceratops', 'ein Triceratops', 'Der Triceratops hat drei Hörner.',
      leg(20, 78, 14, 28, '#4b8f8c') + leg(56, 78, 14, 28, '#4b8f8c')
      + p('M3 82 C14 78 14 56 38 50 C60 46 78 54 80 74 C80 92 60 94 42 94 C24 94 16 88 3 82 Z', '#63b7b0') + leg(30, 82, 15, 26, '#63b7b0') + leg(62, 82, 15, 26, '#63b7b0')
      + p('M62 62 C52 40 66 20 84 24 C96 27 98 42 94 54 Z', '#ffb74d') + spots('#e8853a', [68, 44, 4], [76, 34, 4], [86, 32, 3.5])
      + p('M88 46 L112 22 L99 52 Z', '#fff8e6') + p('M74 58 C76 44 98 44 106 58 C116 66 114 80 100 80 C84 82 72 74 74 58 Z', '#63b7b0') + p('M106 60 L116 46 L113 66 Z', '#fff8e6')
      + eye(89, 60, 5) + p('M98 74 q6 1 10 -3')],
    ['Stegosaurus', 'ein Stegosaurus', 'Der Stegosaurus hat Platten auf dem Rücken.',
      [[26, 54, -24], [42, 42, -10], [59, 38, 2], [76, 45, 16]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${p('M-10 12 L-9 -8 L0 -24 L9 -8 L10 12 Z', '#ff8a65')}</g>`).join('')
      + leg(26, 78, 13, 28, '#6f9f3f') + leg(64, 78, 13, 28, '#6f9f3f')
      + p('M4 62 C14 70 22 52 42 46 C62 40 80 50 88 64 C94 62 112 62 114 74 C114 84 98 86 88 84 C74 96 40 96 26 88 C14 82 6 74 4 62 Z', '#8fc552') + p('M30 88 C46 95 72 94 86 84 C70 86 46 86 30 88 Z', '#e4f2bb', NO)
      + leg(36, 84, 14, 24, '#8fc552') + leg(72, 84, 14, 24, '#8fc552') + p('M9 68 L2 54 M15 70 L12 54', 'none', 'stroke-width="5"') + eye(102, 70, 4.5) + p('M104 79 q5 0 8 -3')],
    ['Brachiosaurus', 'ein Brachiosaurus', 'Der Brachiosaurus hat einen ganz langen Hals.',
      leg(26, 80, 13, 28, '#3f86c4') + leg(58, 80, 13, 28, '#3f86c4')
      + p('M3 92 C16 90 16 62 40 58 C60 56 68 58 72 44 C74 30 74 14 88 9 C100 5 114 12 113 20 C112 28 100 28 92 28 C88 40 92 60 84 78 C78 96 40 96 26 88 C18 90 10 94 3 92 Z', '#5aa9e6')
      + leg(36, 84, 14, 24, '#5aa9e6') + leg(66, 84, 14, 24, '#5aa9e6') + eye(94, 16, 4.5) + p('M102 23 q6 0 9 -3') + spots('#3f86c4', [44, 70, 5], [58, 68, 4], [52, 80, 4], [77, 52, 3])],
    ['Flugsaurier', 'ein Flugsaurier', 'Der Flugsaurier kann durch die Luft segeln.',
      p('M52 56 C40 34 22 22 4 22 C10 30 8 36 12 42 C18 42 20 50 26 54 C32 54 36 64 44 70 Z', '#ab7be0') + p('M66 56 C74 30 92 14 116 12 C108 22 112 28 106 36 C98 38 98 46 92 50 C84 52 80 62 72 68 Z', '#ab7be0')
      + p('M40 80 C46 60 60 50 72 56 C76 64 70 76 58 82 L44 98 L46 86 Z', '#c79bf2') + p('M50 86 l-4 16 M58 82 l-1 17') + p('M66 66 C60 54 48 50 44 38 C58 42 72 46 80 56 L114 74 L78 74 C72 74 68 72 66 66 Z', '#c79bf2') + p('M80 66 L108 73', 'none', 'stroke-width="2"') + eye(74, 61, 4.5)],
    ['Ankylosaurus', 'ein Ankylosaurus', 'Der Ankylosaurus hat eine Keule am Schwanz.',
      leg(34, 78, 13, 24, '#a9793f') + leg(68, 78, 13, 24, '#a9793f') + p('M34 80 C24 80 20 72 14 66', 'none', 'stroke-width="11"') + p('M34 80 C24 80 20 72 14 66', 'none', 'stroke="#d3a25d" stroke-width="6"') + el(12, 58, 10, 9, '#8a5f2e')
      + p('M84 66 C92 58 114 60 115 74 C115 86 98 88 86 86 Z', '#d3a25d') + p('M26 84 C24 54 48 44 62 44 C80 44 96 58 92 84 C76 92 42 92 26 84 Z', '#8a5f2e') + p('M28 84 C44 91 76 91 91 84', 'none', 'stroke="#d3a25d" stroke-width="5"')
      + [[40, 62], [56, 54], [73, 58], [48, 74], [64, 71], [80, 73]].map(([x, y]) => p(`M${x - 6} ${y + 4} L${x} ${y - 8} L${x + 6} ${y + 4} Z`, '#f3d9a4', 'stroke-width="2"')).join('')
      + leg(42, 86, 13, 20, '#d3a25d') + leg(74, 86, 13, 20, '#d3a25d') + eye(102, 70, 4.5) + p('M102 80 q6 1 10 -3')],
    ['Spinosaurus', 'ein Spinosaurus', 'Der Spinosaurus hat ein großes Segel auf dem Rücken.',
      p('M22 62 C24 20 46 6 58 8 C72 12 78 30 76 56 Z', '#ffca3a') + p('M34 54 L40 22 M46 50 L51 14 M59 48 L63 18', 'none', 'stroke-width="2.5"')
      + leg(34, 78, 14, 30, '#a83268') + p('M3 76 C18 76 22 58 40 52 C56 48 66 52 74 44 C80 34 92 32 98 36 L117 44 C119 50 114 53 108 53 L92 55 C88 62 86 76 76 84 C60 96 22 92 3 76 Z', '#d64c86')
      + leg(48, 82, 16, 26, '#d64c86') + p('M80 68 q10 2 11 10 M91 78 l5 -1 M91 78 l1 5') + eye(91, 42, 4.5) + p('M98 50 L115 48', 'none', 'stroke-width="2"')],
    ['Parasaurolophus', 'ein Parasaurolophus', 'Der Parasaurolophus trötet mit seinem Kopf wie eine Trompete.',
      p('M88 30 C74 26 58 16 46 6 C44 16 62 34 80 42 Z', '#ff7043') + leg(34, 78, 14, 30, '#2f8f63')
      + p('M4 84 C18 80 22 58 42 54 C58 52 68 54 72 42 C74 28 86 24 96 28 C106 32 116 40 114 46 C110 52 98 50 92 50 C90 62 90 78 78 86 C62 96 36 92 28 86 C18 86 10 88 4 84 Z', '#46b987')
      + p('M90 54 C90 66 88 78 78 85 C82 72 78 62 82 52 Z', '#d7f3dd', NO) + leg(48, 82, 16, 26, '#46b987') + p('M82 66 q8 4 7 14') + eye(91, 36, 4.5) + p('M102 45 q6 1 10 -1') + p('M36 62 v14 M48 58 v16 M60 57 v14', 'none', 'stroke="#2f8f63" stroke-width="4"')],
    ['Meeressaurier', 'ein Meeressaurier', 'Der Meeressaurier schwimmt mit Flossen durch das Meer.',
      r(3, 3, 114, 114, 18, '#bfe9f7', NO) + c(100, 44, 4, '#fff', 'stroke-width="1.5"') + c(108, 32, 3, '#fff', 'stroke-width="1.5"')
      + p('M30 78 C20 92 12 94 8 104 C24 104 38 96 42 86 Z', '#2b6f9e') + p('M8 66 C20 70 24 56 42 54 C58 52 64 56 68 42 C70 26 74 14 88 14 C100 14 108 22 104 28 C100 32 90 30 86 32 C82 44 88 62 80 74 C70 88 36 90 24 78 C16 78 10 74 8 66 Z', '#3f97cf')
      + p('M78 74 C64 84 34 86 26 78 C44 76 62 74 78 74 Z', '#e3f5ff', NO) + p('M58 78 C60 94 70 100 82 106 C86 94 80 82 72 74 Z', '#3f97cf') + eye(87, 21, 4.5) + p('M94 27 q5 0 8 -2') + p('M6 112 q9 -7 18 0 t18 0 t18 0 t18 0 t18 0 t18 0', 'none', 'stroke="#5db7dc"')],
    ['Dino-Ei', 'ein Dino-Ei', 'Aus dem Ei schlüpft ein kleiner Dino.',
      p('M14 104 q46 -16 92 0 q-46 14 -92 0 Z', '#d9b36a') + p('M34 62 C34 30 86 30 86 62 Z', '#9ad25a') + p('M52 40 l3 -9 l5 8 l4 -9 l5 9', '#ff8a65') + eye(50, 53, 6.5) + eye(70, 53, 6.5)
      + p('M24 72 L34 60 L43 70 L52 59 L61 70 L70 59 L79 70 L87 60 L96 72 C96 94 82 108 60 108 C38 108 24 94 24 72 Z', '#fff4d6') + spots('#f0b46a', [40, 84, 6], [60, 94, 7], [80, 83, 5], [58, 80, 3.5])],
  ];

  const GERAETE = [
    ['Waschmaschine', 'die Waschmaschine', 'Die Waschmaschine wäscht unsere Kleidung.',
      r(18, 10, 84, 100, 9, '#f4f7fb') + p('M18 32 H102') + r(26, 17, 24, 9, 3, '#9ec5f0', 'stroke-width="2"') + c(76, 21.5, 5, '#ff8a65', 'stroke-width="2"') + c(91, 21.5, 3, '#7bd389', 'stroke-width="2"')
      + c(60, 70, 30, '#c8d2e0') + c(60, 70, 22, '#8fd3f5') + p('M39 74 q10 -8 21 0 t21 0 C80 98 40 98 39 74 Z', '#4aa8dc', NO) + p('M50 80 l8 -10 l14 4 l-4 13 Z', '#ff7096', 'stroke-width="2"') + c(52, 62, 3, '#fff', NO) + c(66, 59, 4, '#fff', NO)],
    ['Staubsauger', 'der Staubsauger', 'Der Staubsauger saugt den Schmutz vom Boden.',
      p('M38 62 C30 18 70 6 92 30 L98 92', 'none', 'stroke-width="9"') + p('M38 62 C30 18 70 6 92 30 L98 92', 'none', 'stroke="#aeb8c8" stroke-width="4"') + p('M80 94 H114 L116 106 H78 Z', '#6c7a90')
      + p('M8 88 C8 62 26 54 44 56 C62 58 70 72 70 88 C70 98 62 100 54 100 H22 C12 100 8 96 8 88 Z', '#ef4f5f') + p('M22 74 q14 -10 30 0', 'none', 'stroke="#ffb3bb" stroke-width="5"') + c(24, 98, 11, '#4a4660') + c(24, 98, 4, '#d5d9e4', 'stroke-width="2"') + c(58, 101, 7, '#4a4660')],
    ['Toaster', 'der Toaster', 'Der Toaster macht das Brot knusprig.',
      p('M32 54 V26 C24 14 40 10 48 12 C60 10 66 20 58 26 V54 Z', '#f2b766') + p('M66 54 V26 C58 14 74 10 82 12 C94 10 100 20 92 26 V54 Z', '#f2b766') + p('M39 46 V26 M73 46 V26', 'none', 'stroke="#fbe0b0" stroke-width="7"')
      + p('M12 58 C12 48 20 44 28 44 H90 C100 44 106 50 106 58 V92 C106 98 102 102 96 102 H22 C16 102 12 98 12 92 Z', '#4dbfb2') + p('M24 50 H96', 'none', 'stroke-width="5"') + r(104, 62, 11, 8, 3, '#ff8a65') + c(86, 84, 7, '#fff') + p('M86 84 l3 -4') + p('M24 68 V90 M36 68 V90', 'none', 'stroke="#a5e5dc" stroke-width="5"') + p('M24 102 v6 M94 102 v6', 'none', 'stroke-width="6"')],
    ['Kühlschrank', 'der Kühlschrank', 'Der Kühlschrank hält das Essen kalt.',
      r(10, 8, 58, 102, 7, '#e8f6ff') + r(16, 14, 46, 90, 4, '#fff', 'stroke-width="2"') + p('M16 40 H62 M16 68 H62', 'none', 'stroke-width="2.5"') + r(22, 21, 10, 19, 2, '#fff') + p('M22 28 h10', 'none', 'stroke="#4aa8dc" stroke-width="4"') + p('M40 40 l16 0 v-8 Z', '#ffd34d') + c(28, 60, 7, '#ff5a5f') + p('M28 53 l2 -4') + p('M42 68 q8 -22 14 0 Z', '#ff9b3d') + el(39, 91, 14, 8, '#8ccf5f') + p('M68 8 L108 20 V104 L68 110 Z', '#7cc4ee') + p('M80 46 v20', 'none', 'stroke-width="5"') + p('M76 34 L100 38 M76 80 L100 78', 'none', 'stroke="#b9e2f8" stroke-width="4"') + p('M18 110 v5 M60 110 v5', 'none', 'stroke-width="5"')],
    ['Herd', 'der Herd', 'Auf dem Herd wird gekocht. Vorsicht, heiß!',
      p('M44 10 q6 -5 0 -9 M60 10 q6 -5 0 -9 M76 10 q6 -5 0 -9', 'none', 'stroke="#aab4c5" transform="translate(0 3)"') + r(36, 18, 48, 24, 5, '#ff7a59') + p('M36 26 h-9 M84 26 h9', 'none', 'stroke-width="6"') + p('M34 18 H86', 'none', 'stroke-width="5"')
      + r(14, 44, 92, 68, 7, '#5f6b80') + p('M14 62 H106') + [28, 44, 76, 92].map((x) => c(x, 53, 4.5, '#fff', 'stroke-width="2"')).join('') + r(24, 74, 72, 30, 5, '#ffc857') + p('M34 69 H86', 'none', 'stroke="#fff" stroke-width="4"') + p('M42 96 q18 -26 36 0 Z', '#c97a3a')],
    ['Föhn', 'der Föhn', 'Der Föhn trocknet die nassen Haare.',
      p('M46 62 L40 106 Q39 112 46 112 H54 Q60 112 61 106 L68 64 Z', '#c2408f') + r(47, 78, 11, 14, 4, '#fff', 'stroke-width="2"') + p('M44 14 C60 14 72 20 88 20 V60 C72 60 62 68 44 68 C10 68 10 14 44 14 Z', '#f06bb5') + r(86, 16, 10, 48, 3, '#6b5b7d') + c(40, 41, 14, '#ffd0ea') + p('M34 35 h12 M33 41 h14 M34 47 h12', 'none', 'stroke-width="2.5"') + p('M103 28 q6 -4 12 0 M103 41 q6 -4 13 0 M103 54 q6 -4 12 0', 'none', 'stroke="#5bb5e8" stroke-width="4"')],
    ['Bügeleisen', 'das Bügeleisen', 'Das Bügeleisen macht die Hemden glatt.',
      p('M34 62 C30 26 44 24 62 24 H84 C98 24 100 40 100 58', 'none', 'stroke-width="17"') + p('M34 62 C30 26 44 24 62 24 H84 C98 24 100 40 100 58', 'none', 'stroke="#5a86e8" stroke-width="11"') + p('M8 88 C16 62 36 54 60 54 H104 C108 54 110 58 110 62 V88 Z', '#7fa6f5') + p('M4 88 H113 V98 H4 Z', '#d7dde8') + c(76, 71, 9, '#fff') + p('M76 71 l4 -5') + p('M26 80 C32 70 42 66 54 66', 'none', 'stroke="#c4d6ff" stroke-width="5"') + p('M16 108 q5 -5 0 -9 M40 112 q5 -5 0 -9 M66 112 q5 -5 0 -9 M92 110 q5 -5 0 -9', 'none', 'stroke="#aab4c5" transform="translate(0 3)"')],
    ['Wasserkocher', 'der Wasserkocher', 'Der Wasserkocher macht Wasser heiß.',
      p('M82 40 C112 34 112 92 84 92', 'none', 'stroke-width="13"') + p('M82 40 C112 34 112 92 84 92', 'none', 'stroke="#ffb03a" stroke-width="7"') + p('M34 30 L12 40 L26 58 Z', '#ffc65c') + p('M34 28 H80 L90 98 H22 Z', '#ffc65c') + p('M34 28 C36 14 78 14 80 28 Z', '#ff9b3d') + c(57, 14, 5, INK) + p('M46 50 H70 L74 86 H42 Z', '#d9f3ff') + p('M44.5 64 q7 -5 13.5 0 t13.5 0 L74 86 H42 Z', '#58b7ea', NO) + r(16, 98, 80, 11, 5, '#6b5b7d') + p('M10 28 q-6 -6 0 -11 M22 24 q-6 -6 0 -11', 'none', 'stroke="#aab4c5" stroke-width="4"')],
    ['Mixer', 'der Mixer', 'Der Mixer rührt den Kuchenteig.',
      p('M70 48 V74 M88 48 V74') + el(70, 80, 8, 13, 'none') + el(88, 80, 8, 13, 'none') + p('M70 68 V93 M88 68 V93', 'none', 'stroke-width="2"') + p('M40 32 C20 34 20 8 42 10 H74', 'none', 'stroke-width="11"') + p('M40 32 C20 34 20 8 42 10 H74', 'none', 'stroke="#3fae6a" stroke-width="5"')
      + p('M24 34 C24 26 32 24 40 24 H90 C104 24 108 32 108 40 C108 48 102 52 94 52 H40 C30 52 24 44 24 34 Z', '#5fd08b') + c(40, 38, 5, '#fff', 'stroke-width="2"') + p('M54 38 H90', 'none', 'stroke="#c1f2d3" stroke-width="5"') + p('M38 84 H116 C114 104 102 113 78 113 C52 113 40 104 38 84 Z', '#ffd9ec') + p('M44 84 q8 -7 16 0 t17 0 t17 0 t16 0 Z', '#fff2b8')],
    ['Fernseher', 'der Fernseher', 'Im Fernseher laufen Filme.',
      p('M44 30 L30 8 M66 30 L84 8') + c(30, 8, 3.5, '#ff5a5f') + c(84, 8, 3.5, '#ff5a5f') + r(6, 28, 108, 72, 11, '#9a6a45') + r(15, 37, 74, 54, 8, '#a8e4ff') + p('M16 78 q20 -20 38 -4 q14 -14 34 0 V84 Q88 90 82 90 H22 Q16 90 16 84 Z', '#7ccf6a', NO) + c(72, 51, 8, '#ffd34d', NO) + r(15, 37, 74, 54, 8) + c(101, 48, 5.5, '#ffd34d') + c(101, 64, 5.5, '#ff8a65') + p('M97 78 h8 M97 85 h8') + p('M28 100 L22 112 M92 100 L98 112', 'none', 'stroke-width="6"')],
  ];

  /* Gefühle: immer dasselbe Kind, nur Gesicht und Farbe ändern sich */
  const face = (bg, inner, { skin = '#ffd9b0', back = '', cheeks = '#ffb39a' } = {}) => r(3, 3, 114, 114, 20, bg, NO) + back + c(18, 68, 8, skin) + c(102, 68, 8, skin) + c(60, 64, 42, skin)
    + p('M18 58 C16 26 40 14 62 14 C86 14 104 30 102 58 C94 50 90 42 86 34 C70 44 46 42 36 34 C32 44 28 52 18 58 Z', '#8a5230') + (cheeks ? el(33, 79, 7, 5, cheeks, NO) + el(87, 79, 7, 5, cheeks, NO) : '') + inner;
  const dot = (x, y, s = 5) => el(x, y, s, s * 1.25, INK, NO) + c(x + s * 0.3, y - s * 0.5, s * 0.32, '#fff', NO);
  const big = (x, y, s, q = 3.5) => c(x, y, s, '#fff', 'stroke-width="2.5"') + c(x, y, q, INK, NO);
  const GEFUEHLE = [
    ['fröhlich', 'fröhlich', 'Das Kind ist fröhlich. Was macht dich fröhlich?', face('#ffe27a', dot(43, 62) + dot(77, 62) + p('M36 76 Q60 80 84 76 C82 100 38 100 36 76 Z', '#a8323e') + p('M46 92 Q60 82 74 92 Q60 99 46 92 Z', '#ff8a94', NO))],
    ['traurig', 'traurig', 'Das Kind ist traurig. Was hilft dir, wenn du traurig bist?', face('#a9d3f5', dot(43, 66) + dot(77, 66) + p('M34 56 Q42 50 50 49 M86 56 Q78 50 70 49') + p('M44 94 Q60 80 76 94') + p('M40 76 C32 88 33 95 40 95 C47 95 48 88 40 76 Z', '#59b4f0', 'stroke-width="2"') + p('M80 76 C72 88 73 95 80 95 C87 95 88 88 80 76 Z', '#59b4f0', 'stroke-width="2"'), { cheeks: '' })],
    ['wütend', 'wütend', 'Das Kind ist wütend. Dann hilft es, tief durchzuatmen.', face('#ff9d8a', dot(43, 67, 4.5) + dot(77, 67, 4.5) + p('M32 50 L52 60 M88 50 L68 60', 'none', 'stroke-width="6"') + r(42, 82, 36, 13, 5, '#fff') + p('M51 82 v13 M60 82 v13 M69 82 v13 M42 88.5 h36', 'none', 'stroke-width="2"') + p('M9 34 q6 -8 -1 -16 M111 34 q-6 -8 1 -16', 'none', 'stroke="#fff" stroke-width="5"'), { skin: '#ffab8c', cheeks: '#f4705c' })],
    ['ängstlich', 'ängstlich', 'Das Kind hat Angst. Dann tut eine Umarmung gut.', face('#c8b6f0', big(43, 64, 10, 3) + big(77, 64, 10, 3) + p('M32 50 Q40 43 50 46 M88 50 Q80 43 70 46') + p('M42 90 q6 -7 12 0 t12 0 t12 0'), { skin: '#ffe9d2', cheeks: '' })],
    ['überrascht', 'überrascht', 'Das Kind ist überrascht. Oh! Damit hat es nicht gerechnet.', face('#ffbf80', big(43, 62, 9, 4.5) + big(77, 62, 9, 4.5) + p('M34 45 Q42 38 51 43 M86 45 Q78 38 69 43') + el(60, 89, 9, 12, '#a8323e') + p('M12 22 l6 6 M8 38 h8 M108 22 l-6 6 M112 38 h-8', 'none', 'stroke="#fff" stroke-width="5"'))],
    ['müde', 'müde', 'Das Kind ist müde. Es braucht Schlaf.', face('#8795d6', p('M35 65 Q43 72 51 65 M69 65 Q77 72 85 65') + el(60, 89, 7, 9, '#a8323e') + p('M84 10 h13 l-13 14 h13 M102 28 h9 l-9 10 h9', 'none', 'stroke="#fff" stroke-width="4"'))],
    ['verliebt', 'lieb', 'Das Kind hat jemanden sehr lieb. Wen hast du lieb?', face('#ffb3d1', [43, 77].map((x) => p(`M${x} 73 C${x - 19} 60 ${x - 8} 48 ${x} 57 C${x + 8} 48 ${x + 19} 60 ${x} 73 Z`, '#ef3e5b', 'stroke-width="2.5"')).join('') + p('M42 84 Q60 100 78 84') + p('M103 28 c-13 -9 -6 -17 0 -10 c6 -7 13 1 0 10 Z', '#ef3e5b', 'stroke-width="2.5"'))],
    ['stolz', 'stolz', 'Das Kind ist stolz. Es hat etwas geschafft!', face('#a6e3b0', p('M34 65 Q43 55 52 65 M68 65 Q77 55 86 65') + p('M40 80 Q62 98 82 78') + p('M60 1 l6.5 11 l13 2.5 l-9 9.5 l1.5 13 l-12 -5.5 l-12 5.5 l1.5 -13 l-9 -9.5 l13 -2.5 Z', '#ffd034'))],
    ['schüchtern', 'schüchtern', 'Das Kind ist schüchtern. Es braucht noch etwas Zeit.', face('#f3d3b8', p('M36 60 Q43 53 50 60 M70 60 Q77 53 84 60', 'none', 'stroke-width="2.5"') + el(46, 68, 4, 5, INK, NO) + el(80, 68, 4, 5, INK, NO) + p('M52 87 q8 5 15 -1') + p('M12 106 C10 92 24 88 32 94 C42 92 48 100 44 110 Z M108 106 C110 92 96 88 88 94 C78 92 72 100 76 110 Z', '#ffd9b0'), { cheeks: '#ff7d7d' })],
    ['krank', 'krank', 'Das Kind ist krank. Gute Besserung!', face('#c5dba0', p('M35 66 h16 M69 66 h16 M36 56 l14 3 M84 56 l-14 3') + p('M46 92 Q58 84 70 91') + p('M64 90 L94 104', 'none', 'stroke-width="10"') + p('M64 90 L94 104', 'none', 'stroke="#fff" stroke-width="5"') + c(95, 104, 6, '#ef4f5f') + p('M26 38 Q60 26 94 38 L96 50 Q60 38 24 50 Z', '#7cc4ee'), { skin: '#e4e8a8', cheeks: '#f3a07a' })],
  ];

  const make = (l) => l.map(([name, word, line, x]) => ({ name, word, line, a: svg(x) }));
  return { DINOS: make(DINOS), GERAETE: make(GERAETE), GEFUEHLE: make(GEFUEHLE) };
})();
