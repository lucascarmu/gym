// Genera js/alimentos.js: valores por 100 g de cada alimento de tools/alimentos-lista.mjs, tomados
// de la tabla pública del USDA (SR Legacy, dominio público).
// Uso: npm run alimentos -- <carpeta con food.csv y food_nutrient.csv>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LISTA } from './alimentos-lista.mjs';

const NUTRIENTS = { 1008: 'kcal', 1003: 'protein', 1005: 'carbs', 1004: 'fat' };

// Lector de CSV con comillas (los nombres del USDA tienen comas y comillas dobles).
function* rows(text) {
  let field = ''; let row = []; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; } else if (c === '\n') { row.push(field); yield row; row = []; field = ''; } else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); yield row; }
}

const dir = process.argv[2];
if (!dir) {
  console.error('Uso: npm run alimentos -- <carpeta del USDA SR Legacy en CSV>');
  process.exit(1);
}

const idByDescription = new Map();
for (const [id, , description] of rows(readFileSync(join(dir, 'food.csv'), 'utf8'))) idByDescription.set(description, id);

const missing = LISTA.filter((x) => !idByDescription.has(x.usda));
if (missing.length) {
  const words = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  for (const m of missing) {
    const want = words(m.usda);
    const near = [...idByDescription.keys()]
      .map((d) => ({ d, score: want.filter((w) => d.toLowerCase().includes(w)).length }))
      .sort((a, b) => b.score - a.score).slice(0, 4).map((x) => `    ${x.d}`);
    console.error(`No está en el USDA: ${m.name} → ${m.usda}\n${near.join('\n')}`);
  }
  process.exit(1);
}

const wanted = new Map(LISTA.map((x) => [idByDescription.get(x.usda), {}]));
for (const [, fdc, nutrient, amount] of rows(readFileSync(join(dir, 'food_nutrient.csv'), 'utf8'))) {
  const key = NUTRIENTS[nutrient];
  if (key && wanted.has(fdc)) wanted.get(fdc)[key] = Math.round(Number(amount) * 10) / 10;
}

const foods = LISTA.map((x) => {
  const id = idByDescription.get(x.usda);
  const v = wanted.get(id);
  for (const key of Object.values(NUTRIENTS)) {
    if (v[key] === undefined) throw new Error(`${x.name}: falta ${key} en el USDA`);
  }
  return { id: `u${id}`, name: x.name, group: x.group, ...v };
});

const out = `// Generado por tools/alimentos.mjs a partir de tools/alimentos-lista.mjs y la tabla pública del
// USDA (FoodData Central, SR Legacy, dominio público). No editar a mano: npm run alimentos.
// Valores por 100 g: kcal, proteína, carbohidratos y grasas (g).
export const ALIMENTOS = [
${foods.map((f) => `  ${JSON.stringify(f)},`).join('\n')}
];
`;
writeFileSync(new URL('../js/alimentos.js', import.meta.url), out);
console.log(`js/alimentos.js: ${foods.length} alimentos, ${Math.round(out.length / 1024)} KB`);
