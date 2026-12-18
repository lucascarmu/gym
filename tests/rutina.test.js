import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addExerciseToDay, removeExerciseFromDay, removedExercises } from '../js/store.js';
import { CATALOG, FIGURE_KEYS, figureKeyFor } from '../js/figures.js';

const sample = () => ({
  version: 1,
  days: [{ id: 'd1', name: 'Pecho', exerciseIds: ['e1'] }, { id: 'd2', name: 'Piernas', exerciseIds: [] }],
  exercises: { e1: { id: 'e1', name: 'Press plano', step: 2.5, bodyweight: false, figure: 'press-plano' } },
  sessions: [],
});

test('the catalog offers every drawing exactly once', () => {
  const keys = CATALOG.flatMap((g) => g.items.map((x) => x.figure));
  assert.deepEqual([...keys].sort(), [...FIGURE_KEYS].sort());
});

test('catalog names find their own drawing', () => {
  for (const item of CATALOG.flatMap((g) => g.items)) assert.equal(figureKeyFor(item.name), item.figure, item.name);
});

test('adding from the catalog creates the exercise with its drawing', () => {
  const state = sample();
  const ex = addExerciseToDay(state, 'd2', { name: 'Prensa', figure: 'prensa' });
  assert.equal(ex.figure, 'prensa');
  assert.equal(ex.bodyweight, false);
  assert.deepEqual(state.days[1].exerciseIds, [ex.id]);
  assert.equal(state.exercises[ex.id], ex);
});

test('a custom exercise has no drawing', () => {
  const state = sample();
  const ex = addExerciseToDay(state, 'd1', { name: 'Fondos en paralelas' });
  assert.equal(ex.figure, null);
  assert.deepEqual(state.days[0].exerciseIds, ['e1', ex.id]);
});

test('bodyweight catalog items are added as reps only', () => {
  const state = sample();
  const ex = addExerciseToDay(state, 'd2', { name: 'Elevación de piernas colgado', figure: 'elevacion-piernas-colgado', bodyweight: true });
  assert.equal(ex.bodyweight, true);
});

test('removing takes the exercise out of the day but keeps it and its history', () => {
  const state = sample();
  removeExerciseFromDay(state, 'd1', 'e1');
  assert.deepEqual(state.days[0].exerciseIds, []);
  assert.ok(state.exercises.e1);
  assert.deepEqual(removedExercises(state).map((x) => x.id), ['e1']);
});

test('adding a removed exercise again brings back the same one', () => {
  const state = sample();
  removeExerciseFromDay(state, 'd1', 'e1');
  const ex = addExerciseToDay(state, 'd2', { name: 'Press plano', figure: 'press-plano' });
  assert.equal(ex.id, 'e1');
  assert.equal(Object.keys(state.exercises).length, 1);
  assert.deepEqual(removedExercises(state), []);
});

test('an exercise still used in another day is not reused', () => {
  const state = sample();
  const ex = addExerciseToDay(state, 'd2', { name: 'Press plano', figure: 'press-plano' });
  assert.notEqual(ex.id, 'e1');
});
