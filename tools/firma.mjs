// Huella de lo que define los dibujos. js/dibujos.js guarda la de cuando se generó; si no coincide
// con la actual, hay que volver a generarlos (npm run dibujos).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const FUENTES = ['js/pictos.js', 'js/scenes.js', 'tools/dibujos.mjs'];

export function firmaActual() {
  const hash = createHash('sha1');
  for (const f of FUENTES) hash.update(readFileSync(new URL(`../${f}`, import.meta.url)));
  return hash.digest('hex').slice(0, 16);
}
