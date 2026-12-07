/* Collections by use: each one is a rule on what was measured on the font's pixels, never a
 * hand-picked list. A family belongs to a collection when one of its styles passes the rule.
 * `f` is a font of the library index (index.json); `m` its line in files/mesures.json:
 * [characters of ordinary text on a 128-pixel line, 1 if the ten digits share one width]. */

const ascii = (f) => ((f.coverage || {})['Basic Latin'] || 0) === 100;
const complet = (f, ...langues) => langues.every((l) => ((f.coverage || {})[l] || 0) === 100);

export const COLLECTIONS = [
  { id: 'oled', titre: 'Small screens', pour: 'small screens', page: 'small-screens',
    regle: '8 px tall or less, all of printable ASCII, and 21 characters or more on a 128-pixel line, the width of a 128x64 OLED.',
    exemple: 'Temp 21.5C  WiFi 87%', modele: 'spleen-5x8',
    garde: (f, m) => f.height <= 8 && ascii(f) && !!m && m[0] >= 21 },
  { id: 'chiffres', titre: 'Scores and clocks', pour: 'scores and clocks', page: 'scores-and-clocks',
    regle: 'Proportional letters with lowercase, and ten digits of the same width: a score or a clock does not jump as it counts.',
    exemple: 'SCORE 004250  12:07', modele: 'carreau',
    garde: (f, m) => !f.monospace && f.lowercase && ascii(f) && !!m && m[1] === 1 },
  { id: 'dialogue', titre: 'Game dialogue', pour: 'game dialogue', page: 'game-dialogue',
    regle: 'Proportional with lowercase, 7 to 16 px tall, with French, German and Spanish complete.',
    exemple: 'Where did you find this key?', modele: 'pixel-operator-16',
    garde: (f) => !f.monospace && f.lowercase && f.height >= 7 && f.height <= 16 && complet(f, 'French', 'German', 'Spanish') },
  { id: 'titres', titre: 'Title screens', pour: 'title screens', page: 'title-screens',
    regle: '12 px tall or more, and drawn for display, in capitals, for sport or for games, or heavy.',
    exemple: 'GAME OVER', modele: 'jersey-15',
    garde: (f) => f.height >= 12 && ((f.tags || []).some((t) => ['display', 'caps', 'sport', 'game', 'blackletter'].includes(t)) || f['weight-class'] === 'heavy') },
  { id: 'code', titre: 'Code and terminals', pour: 'code and terminals', page: 'code-and-terminals',
    regle: 'Monospace with lowercase, all of printable ASCII, and the box drawing characters of terminal interfaces.',
    exemple: 'if (x > 0) { x--; }', modele: 'departure-mono',
    garde: (f) => f.monospace && f.lowercase && ascii(f) && (f.scripts || []).includes('Box drawing') },
  { id: 'europe', titre: 'All of Europe', pour: 'all of Europe', page: 'all-of-europe',
    regle: 'Latin Extended, Greek and Cyrillic in the same font.',
    exemple: 'Česko  Ελλάδα  Россия', modele: 'cozette',
    garde: (f) => ['Latin Extended', 'Greek', 'Cyrillic'].every((s) => (f.scripts || []).includes(s)) },
];
