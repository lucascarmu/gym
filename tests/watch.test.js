import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWatch } from '../js/watch.js';

test('parseWatch reads the shortcut line', () => {
  assert.deepEqual(parseWatch('gym-watch activa=8512 reposo=25200 dias=14'), { kcal: 2408, days: 14 });
});

test('parseWatch ignores thousands separators from a Spanish iPhone', () => {
  for (const n of ['8.512', '8,512', '8 512', '8 512', '8 512']) {
    assert.deepEqual(parseWatch(`gym-watch activa=${n} reposo=25.200 dias=14`), { kcal: 2408, days: 14 });
  }
});

test('parseWatch accepts capitals, accents and extra lines', () => {
  assert.deepEqual(parseWatch('\nGym-Watch Activa=7000 Reposo=21000 Días=14\n'), { kcal: 2000, days: 14 });
});

test('parseWatch rejects text that is not from the shortcut', () => {
  assert.deepEqual(parseWatch('hola'), { error: 'format' });
  assert.deepEqual(parseWatch('gym-watch activa=100 dias=14'), { error: 'format' });
  assert.deepEqual(parseWatch('activa=8512 reposo=25200 dias=14'), { error: 'format' });
  assert.deepEqual(parseWatch(''), { error: 'format' });
});

test('parseWatch needs at least 7 days', () => {
  assert.deepEqual(parseWatch('gym-watch activa=3000 reposo=10000 dias=6'), { error: 'days', days: 6 });
  assert.deepEqual(parseWatch('gym-watch activa=3000 reposo=10000 dias=0'), { error: 'days', days: 0 });
});

test('parseWatch rejects averages outside 1.200–6.000 kcal', () => {
  assert.deepEqual(parseWatch('gym-watch activa=0 reposo=8000 dias=7'), { error: 'range', kcal: 1143 });
  assert.deepEqual(parseWatch('gym-watch activa=30000 reposo=13000 dias=7'), { error: 'range', kcal: 6143 });
  assert.deepEqual(parseWatch('gym-watch activa=0 reposo=8400 dias=7'), { kcal: 1200, days: 7 });
});

test('parseWatch reads decimals the shortcut did not round', () => {
  assert.deepEqual(parseWatch('gym-watch activa=8.511,6 reposo=25.200,45 dias=14'), { kcal: 2408, days: 14 });
  assert.deepEqual(parseWatch('gym-watch activa=8511.6 reposo=25200.45 dias=14'), { kcal: 2408, days: 14 });
  assert.deepEqual(parseWatch('gym-watch activa=8,511.6 reposo=25,200.45 dias=14'), { kcal: 2408, days: 14 });
});

test('parseWatch reads long decimals from an unrounded sum', () => {
  assert.deepEqual(parseWatch('gym-watch activa=8.511,6345 reposo=25.200,4512 dias=14'), { kcal: 2408, days: 14 });
  assert.deepEqual(parseWatch('gym-watch activa=8511.634521 reposo=25200.45 dias=14'), { kcal: 2408, days: 14 });
});
