/* Kinderkino – Kanal-Vorschläge im Elternbereich, gefiltert nach Alter und Interessen.
 *
 * Die Liste wird von Hand gepflegt. Kanal-IDs stammen von den YouTube-Kanalseiten,
 * Altersangaben von FLIMMO (flimmo.de), Stand Dezember 2026.
 * age: null = bei der FLIMMO-Suche kein Eintrag gefunden – keine Altersangabe raten! */
'use strict';

const SG_INTERESTS = [
  { key: 'bauen', label: '🧱 Bauen' },
  { key: 'kreativ', label: '🎨 Malen & Basteln' },
  { key: 'natur', label: '🌳 Natur' },
  { key: 'musik', label: '🎵 Musik & Tanzen' },
  { key: 'geschichten', label: '📖 Geschichten & Lernen' },
];

const SG_AGES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const SG_CHANNELS = [
  { id: 'UClDpmdSHiZSRflR0Ih9GoiQ', title: 'Malen mit Evi', age: 5, tags: ['kreativ'], note: 'Zeichnen und Malen zum Mitmachen' },
  { id: 'UC2n8YiAwyJJTQo2zpPKzcog', title: 'Tanzfee Tina Tausendstern', age: 5, tags: ['natur', 'musik'], note: 'Natur entdecken und mitmachen' },
  { id: 'UC91MMRlxNMvkxhU4JDJdcuQ', title: 'Lichterkinder', age: 5, tags: ['musik'], note: 'Kinderlieder, von Kindern gesungen' },
  { id: 'UCntNNM4nboooNCVmMafhybA', title: 'I’m Jette', age: 11, tags: ['kreativ'], note: 'DIY- und Kreativideen' },
  { id: 'UCuX9Erp-0a_lA504zYEwq7g', title: 'KiKANiNCHEN', age: 3, tags: ['kreativ', 'geschichten'], note: 'Vorschulprogramm mit Basteln und Geschichten' },
  { id: 'UCWJrFr2eMgCKjggMep71XPQ', title: 'Der singende Bauernhof', age: 3, tags: ['musik'], note: 'Tanzbare Kinderlieder' },
  { id: 'UCx-LlEGFXPe74sV83VNfe0Q', title: 'ZDFchen', age: 3, tags: ['geschichten'], note: 'ZDF-Angebot für Kinder unter sechs' },
  { id: 'UCC3tWgdy_qhQdAaDv_VrL_g', title: 'Stadt Baustein', age: null, tags: ['bauen'], note: 'Vater und Sohn bauen eine LEGO-Stadt' },
  { id: 'UCqZT7jP26FEkZTPA6cfiArQ', title: 'Lennarts Bricks', age: null, tags: ['bauen'], note: 'Eigene LEGO-Bauwerke und Anleitungen' },
  { id: 'UCvgevVEIgB3T6ed67KEDkMg', title: 'Bob Brickman', age: null, tags: ['bauen'], note: 'Bau einer eigenen LEGO-Stadt' },
  { id: 'UCJ-c1vQHVZZ6S6xhjjNo7Gg', title: 'SteinaufStein', age: null, tags: ['bauen'], note: 'Rund um LEGO' },
];

/** Passende, noch nicht freigegebene Kanäle – getrennt nach mit und ohne Altersangabe. */
function suggestionsFor(age, interests, sources) {
  const have = new Set(sources.map((s) => s.key));
  const wanted = new Set(interests);
  const hits = (c) => c.tags.filter((t) => wanted.has(t)).length;
  const matching = SG_CHANNELS.filter((c) => !wanted.size || hits(c));
  const open = matching.filter((c) => !have.has(sourceKey('channel', c.id)));
  // Erst die meisten Treffer, dann die Altersangabe, die dem Kind am nächsten ist
  const rated = open.filter((c) => c.age !== null && c.age <= age).sort((a, b) => hits(b) - hits(a) || b.age - a.age);
  const unrated = open.filter((c) => c.age === null).sort((a, b) => hits(b) - hits(a));
  return { rated, unrated, added: matching.length - open.length };
}

function suggestionRow(c) {
  const url = 'https://www.youtube.com/channel/' + c.id;
  const flimmo = 'https://www.flimmo.de/?q=' + encodeURIComponent(c.title);
  const interests = SG_INTERESTS.filter((i) => c.tags.includes(i.key)).map((i) => i.label).join(' · ');
  return `<div class="src sg" data-sg="${esc(c.id)}">
    <span class="src-ph">📺</span>
    <div class="src-info">
      <b>${esc(c.title)}</b>
      <small>${c.age === null ? 'ohne Altersangabe' : `ab ${c.age} (FLIMMO)`} · ${interests}<br>${esc(c.note)}</small>
      <div class="sg-links"><a href="${url}" target="_blank" rel="noopener">Auf YouTube ansehen</a>${c.age === null ? '' : ` <a href="${esc(flimmo)}" target="_blank" rel="noopener">FLIMMO</a>`}</div>
    </div>
    <button class="btn primary" data-act="adopt">Übernehmen</button>
  </div>`;
}

function suggestionsPanelHtml() {
  const age = Number(settings.childAge) || 0;
  const interests = settings.interests || [];
  const chip = (attr, value, label, on) =>
    `<button class="btn sg-chip ${on ? 'primary' : ''}" ${attr}="${value}" aria-pressed="${on}">${label}</button>`;

  let result = '<p class="hint">Wähle zuerst das Alter, dann erscheinen die Vorschläge.</p>';
  if (age) {
    const { rated, unrated, added } = suggestionsFor(age, interests, settings.sources);
    result = '';
    if (rated.length) result += `<div class="src-list">${rated.map(suggestionRow).join('')}</div>`;
    if (unrated.length) {
      result += `<p class="hint"><b>Ohne Altersangabe</b> – bitte vor dem Übernehmen selbst ansehen:</p>
        <div class="src-list">${unrated.map(suggestionRow).join('')}</div>`;
    }
    if (!result) result = '<p class="hint">Keine weiteren Vorschläge für diese Auswahl.</p>';
    if (added) result += `<p class="hint">${added} passende${added === 1 ? 'r Kanal ist' : ' Kanäle sind'} schon freigegeben.</p>`;
  }

  return `<section class="panel" id="suggestions">
    <h2>💡 Vorschläge</h2>
    <p class="hint">Alter deines Kindes</p>
    <div class="row">${SG_AGES.map((a) => chip('data-sg-age', a, a, a === age)).join('')}</div>
    <p class="hint">Interessen (nichts gewählt = alle)</p>
    <div class="row">${SG_INTERESTS.map((i) => chip('data-sg-interest', i.key, i.label, interests.includes(i.key))).join('')}</div>
    ${result}
  </section>`;
}
