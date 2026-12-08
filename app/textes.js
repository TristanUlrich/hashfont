/* Sample text that follows what you draw. In Auto, the preview shows the glyph you
 * are editing inside real words and between the spacing letters type designers use
 * (n and o for lowercase, H and O for capitals), so every pixel is judged in context. */

const MOTS = `about above actually afternoon again against airplane alphabet already always amazing answer anyway apple april arrive autumn away
baby back badge balance banjo beach become before begin behind believe below between bicycle black blanket blue boat bottle box brave bridge bright brown buzz
cabin calm candle canyon carpet castle chalk change cheese circle city cloud coffee cold color copy corner cozy crayon cube cycle
dance dark daylight debug design desk diving doodle dozen dragon dream drift during dusk
eagle early earth easy echo edge eight eleven empty engine enjoy equal evening every exact exit extra
fabric famous february feather fifteen final finger fizzy flight focus forest fox frozen fuzzy
galaxy garden gauge gentle giraffe glass glyph golden good gravity green guitar
habit hammer happy harbor heavy helix hollow honey horizon huge humble hybrid
icon idea igloo image index inject inside invite iron island italic ivory
jacket jagged january jazz jelly jigsaw jingle join joker journey joy judge juggle july jump jungle junk
kayak keen kernel kettle keyboard kick kind kingdom kitchen kite kiwi knee knob know
ladder lamp large laser later layout lemon level light lizard loop lucky
magic maple marble maximum maybe melody mirror monday moon morning music mystery
nature navy nearby needle neon never night nine noodle north novel number
object ocean october offer often olive onion open orbit orange outline owl oxygen
paper parade pencil pepper pixel planet plaza pocket polar puzzle pyramid
quack quality quarter quartz queen quest quick quiet quill quilt quite quiver quiz quote
radar rainbow random really record rhythm river robot rocket rough royal
saturday sequence shadow silver sixty sketch smooth snow spacing sphinx square studio summer sunny
table tango teapot thirty thunder ticket tiger tiny today travel trophy tuesday type
ugly umbrella uncle under unique unity until upper upward urban useful usual utility
vacuum valley vanilla velvet verify very video violet vivid voice volume vowel voyage
wagon walnut warm water wave weekly whale window winter wizard wolf world
xenon xylophone x-ray yacht yard yearly yellow yesterday yogurt young yummy
zebra zero zigzag zinc zipper zodiac zone zoom`.split(/\s+/);

const ACCENTS = ['café', 'naïve', 'über', 'señor', 'façade', 'résumé', 'crème', 'Noël', 'jalapeño', 'São Paulo', 'Ångström', 'Zürich', 'déjà vu', 'piñata', 'Éclair', 'coöperate', 'Île', 'Öl', 'Ça va', 'Señora', 'Über', 'À la carte', 'Ñandú'];

export const PRESETS = [
  ['auto', 'Auto'],
  ['spacing', 'Spacing'],
  ['pangram', 'Pangram'],
  ['kerning', 'Kerning'],
  ['figures', 'Figures'],
  ['accents', 'Accents'],
  ['lookalikes', 'Look-alikes'],
  ['custom', 'Custom'],
];

const PANGRAMMES = [
  'Sphinx of black quartz, judge my vow.',
  'The quick brown fox jumps over the lazy dog.',
  'Pack my box with five dozen liquor jugs.',
  'How vexingly quick daft zebras jump!',
];

/** Le texte d'essai pour un mode et une lettre. `a` dit si la police a ce caractère. */
export function texteEssai(mode, nom, a = () => true) {
  const ch = nom === 'space' ? ' ' : [...nom].length === 1 ? nom : null;
  if (mode === 'pangram') return PANGRAMMES[0];
  if (mode === 'kerning') return 'To Ta Te Ty Yo LT LY AV VA AY P. T, r. ff "A" (j)';
  if (mode === 'figures') return '0123456789 12:45 3.14 +-=% 2026';
  // les lettres accentuées les plus courantes d'Europe de l'Ouest, en mots
  if (mode === 'accents') return 'Café crème, déjà vu à Zürich. Ça, señor? Noël, façade, São Paulo, Ångström.';
  // les caractères qu'on confond à petite taille : chacun doit rester distinct
  if (mode === 'lookalikes') return 'Il1| O0o rn m cl d vv w 5S 2Z 8B 6b 9g ([{ }])';
  if (mode === 'spacing') {
    if (!ch) return 'nnonoonn HHOHOOHH';
    if (/[a-z]/.test(ch)) return `nn${ch}nn oo${ch}oo n${ch}o${ch}n`;
    if (/[A-Z]/.test(ch)) return `HH${ch}HH OO${ch}OO H${ch}O${ch}H`;
    if (/[0-9]/.test(ch)) return `00${ch}00 11${ch}11 0${ch}1${ch}0`;
    return `nn${ch}nn HH${ch}HH oo${ch}oo`;
  }
  // Auto : des mots qui contiennent la lettre, puis la lettre entre ses voisines d'espacement
  if (!ch || ch === ' ') return PANGRAMMES[0];
  const bas = ch.toLowerCase();
  let mots;
  if (/[a-z]/i.test(ch) && !/[à-ÿÀ-ß]/.test(ch)) {
    // une capitale se teste dans des mots en capitales, une minuscule dans des mots en minuscules
    const haut = ch !== bas;
    mots = MOTS.filter((m) => m.includes(bas)).map((m) => (haut ? m.toUpperCase() : m)).filter((m) => [...m].every(a));
    mots.sort((x, y) => x.toLowerCase().indexOf(bas) - y.toLowerCase().indexOf(bas) || x.length - y.length);
    const pris = []; for (const m of mots) { if (pris.length >= 4) break; if (!pris.some((q) => q.slice(0, 3) === m.slice(0, 3))) pris.push(m); }
    mots = pris;
  } else if (/[0-9]/.test(ch)) {
    mots = [`${ch}${ch} km`, `${ch}0${ch}`, `1${ch}:4${ch}`, `$${ch}.99`];
  } else if (/\p{L}/u.test(ch)) {
    mots = ACCENTS.filter((m) => m.includes(ch)).slice(0, 3);
    if (!mots.length) mots = [`n${ch}n`];
  } else {
    mots = [`word${ch} word`, `(${ch})`, `a${ch}b`, `1${ch}2`];
  }
  const voisins = /[A-Z]/.test(ch) ? `HH${ch}HH OO${ch}OO` : /[a-z]/.test(ch) ? `nn${ch}nn oo${ch}oo` : '';
  return [mots.join(' '), voisins].filter(Boolean).join('  ');
}
