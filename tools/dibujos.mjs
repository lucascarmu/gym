// Genera js/dibujos.js: cada escena 3D de js/scenes.js fotografiada con js/pictos.js y pasada a
// vector. La app solo carga el resultado, así el teléfono no calcula nada.
// Correr después de cambiar una escena o el motor: npm run dibujos
import { writeFileSync } from 'node:fs';
import { draw, FRAME } from '../js/pictos.js';
import { SCENES } from '../js/scenes.js';
import { firmaActual } from './firma.mjs';

const only = process.argv.slice(2);
const entries = [];
for (const [key, scene] of Object.entries(SCENES)) {
  const start = Date.now();
  const { paths } = draw(scene);
  entries.push(`  '${key}': {\n${['e', 'w', 'b'].filter((t) => paths[t]).map((t) => `    ${t}: '${paths[t]}',`).join('\n')}\n  },`);
  if (!only.length || only.includes(key)) console.log(`${key.padEnd(28)} ${Date.now() - start} ms`);
}
const file = `// Generado por tools/dibujos.mjs (npm run dibujos) a partir de js/scenes.js. No editar a mano.
// Cada dibujo es un trazo por tono: e = máquina, w = peso, b = cuerpo.
export const FIRMA = '${firmaActual()}';
export const MARCO = '0 0 ${FRAME[0]} ${FRAME[1]}';
export const DIBUJOS = {
${entries.join('\n')}
};
`;
writeFileSync(new URL('../js/dibujos.js', import.meta.url), file);
console.log(`js/dibujos.js: ${(file.length / 1024).toFixed(0)} KB`);
