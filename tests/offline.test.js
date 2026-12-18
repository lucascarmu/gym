import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

// Sigue los import desde js/app.js: todo lo que la app carga tiene que quedar guardado para abrir sin internet.
function modulesFrom(entry) {
  const seen = new Set();
  const visit = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const dir = path.slice(0, path.lastIndexOf('/') + 1);
    for (const [, spec] of read(path).matchAll(/import[^'"]*['"](\.[^'"]+)['"]/g)) {
      visit(new URL(spec, new URL(dir, 'http://x/')).pathname.slice(1));
    }
  };
  visit(entry);
  return [...seen];
}

test('every module the app loads is saved for offline use', () => {
  const files = read('sw.js').match(/const FILES = \[([\s\S]*?)\];/)[1];
  const listed = new Set([...files.matchAll(/'([^']+)'/g)].map((m) => m[1]));
  const missing = modulesFrom('js/app.js').filter((m) => !listed.has(m));
  assert.deepEqual(missing, []);
});
