import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchCard } from '../js/views/watch.js';

// Si iOS cierra la app mientras corre el atajo, al volver tiene que poder pegar igual.
test('the Watch card always offers to paste', () => {
  const idle = watchCard({ watch: null });
  assert.match(idle, /data-watch-paste/);
  assert.match(idle, /Traer del Watch/);
  const inUse = watchCard({ watch: { kcal: 2408, days: 14, at: '2026-12-18T10:00:00.000Z' } });
  assert.match(inUse, /data-watch-paste/);
  assert.match(inUse, /Actualizar/);
});
