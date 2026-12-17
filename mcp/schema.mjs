/* Un contrôle des arguments d'outil contre leur JSON Schema : seulement les mots-clés dont se servent
 * les schémas de hashfont (type, required, properties, additionalProperties, enum, items, minItems,
 * maxItems, minimum, maximum, maxLength, pattern, anyOf). Rend la liste des fautes, en anglais,
 * chacune avec son chemin, pour que l'agent corrige son appel. */
const typeDe = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
const accepte = (t, v) => { const k = typeDe(v); return t === k || (t === 'number' && k === 'integer'); };

export function valider(s, v, chemin = 'arguments') {
  const f = [];
  if (s.anyOf) {
    if (!s.anyOf.some((x) => !valider(x, v, chemin).length)) f.push(`${chemin}: expected ${s.anyOf.map((x) => x.type).join(' or ')}`);
    return f;
  }
  if (s.type) {
    const types = [].concat(s.type);
    if (!types.some((t) => accepte(t, v))) return [`${chemin}: expected ${types.join(' or ')}, got ${typeDe(v)}`];
  }
  if (s.enum && !s.enum.includes(v)) f.push(`${chemin}: must be one of ${s.enum.join(', ')}`);
  if (typeof v === 'number') {
    if (s.minimum !== undefined && v < s.minimum) f.push(`${chemin}: at least ${s.minimum}`);
    if (s.maximum !== undefined && v > s.maximum) f.push(`${chemin}: at most ${s.maximum}`);
  }
  if (typeof v === 'string') {
    // aucune chaîne sans limite : 4096 caractères par défaut
    const max = s.maxLength ?? 4096;
    if (v.length > max) { f.push(`${chemin}: at most ${max} characters`); return f; }
    if (s.pattern && !new RegExp(s.pattern, 'u').test(v)) f.push(`${chemin}: "${v.slice(0, 60)}" does not match ${s.pattern}`);
  }
  if (Array.isArray(v)) {
    if (s.minItems !== undefined && v.length < s.minItems) f.push(`${chemin}: at least ${s.minItems} items`);
    if (s.maxItems !== undefined && v.length > s.maxItems) f.push(`${chemin}: at most ${s.maxItems} items`);
    if (s.items) v.forEach((x, i) => f.push(...valider(s.items, x, `${chemin}[${i}]`)));
  }
  if (typeDe(v) === 'object') {
    for (const k of s.required || []) if (v[k] === undefined) f.push(`${chemin}.${k}: required`);
    for (const [k, x] of Object.entries(v)) {
      if (s.properties && Object.hasOwn(s.properties, k)) f.push(...valider(s.properties[k], x, `${chemin}.${k}`));
      else if (s.additionalProperties === false) f.push(`${chemin}.${k}: unknown property${s.properties ? ` (known: ${Object.keys(s.properties).join(', ')})` : ''}`);
    }
  }
  return f.slice(0, 20);
}

// auto-contrôle : node mcp/schema.mjs
if (import.meta.url === `file://${process.argv[1]}`) {
  const { strict: a } = await import('node:assert');
  const S = { type: 'object', additionalProperties: false, required: ['p'], properties: { p: { type: 'string', pattern: '^[a-z]+$' }, n: { type: 'integer', minimum: 1 }, g: { anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] } } };
  a.deepEqual(valider(S, { p: 'ab', n: 2, g: ['x'] }), []);
  a.equal(valider(S, {}).length, 1);
  a.equal(valider(S, { p: 'A', n: 0, z: 1, g: 3 }).length, 4);
  a.equal(valider(S, { p: 'a', n: 1.5 }).length, 1);
  a.equal(valider(S, { p: 'a', constructor: 1 }).length, 1);
  a.equal(valider(S, { p: 'a'.repeat(5000) }).length, 1);
  console.log('schema ok');
}
