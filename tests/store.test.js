import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSeed } from '../js/seed.js';
import {
  load, save, exportJSON, importJSON, openSessionFor, addSet, removeSet, finishSession, removeExerciseFromSession,
} from '../js/store.js';

function fakeStorage() {
  const data = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); } };
}
const byName = (state, name) => Object.values(state.exercises).find((e) => e.name === name);

test('load with empty storage builds the routine from the note', () => {
  const state = load(fakeStorage());
  assert.equal(state.days.length, 3);
  assert.equal(Object.keys(state.exercises).length, 19);
  assert.equal(state.sessions.length, 3);
  assert.ok(state.sessions.every((x) => x.imported && x.finishedAt));
  assert.deepEqual(state.days.map((d) => d.name), ['Pecho, hombro y tríceps', 'Piernas', 'Espalda y bíceps']);
});

test('seed picks the weight step and bodyweight flag from the note', () => {
  const state = buildSeed(new Date('2026-12-17T10:00:00'));
  assert.equal(byName(state, 'Curl bíceps').step, 1);
  assert.equal(byName(state, 'Bíceps Scott').step, 1);
  assert.equal(byName(state, 'Press plano').step, 2.5);
  assert.equal(byName(state, 'Elevación de cadera').bodyweight, true);
});

test('save then load returns the same state', () => {
  const storage = fakeStorage();
  const state = load(storage);
  state.days[0].name = 'Empuje';
  save(state, storage);
  assert.deepEqual(load(storage), state);
});

test('importJSON rejects a file that is not a backup', () => {
  assert.throws(() => importJSON('{}'));
  assert.throws(() => importJSON('no es json'));
});

test('importJSON reads back an exported backup', () => {
  const state = buildSeed(new Date('2026-12-17T10:00:00'));
  assert.deepEqual(importJSON(exportJSON(state)), state);
});

test('addSet keeps adding to the same open session', () => {
  const state = buildSeed(new Date('2026-12-10T10:00:00'));
  const day = state.days[0];
  const now = new Date('2026-12-17T10:00:00');
  addSet(state, day.id, { exerciseId: day.exerciseIds[0], reps: 6, weight: 100 }, now);
  const { session } = addSet(state, day.id, { exerciseId: day.exerciseIds[0], reps: 6, weight: 90 }, new Date('2026-12-17T10:03:00'));
  assert.equal(state.sessions.length, 4);
  assert.equal(session.sets.length, 2);
  assert.equal(openSessionFor(state, day.id, new Date('2026-12-17T11:00:00')), session);
});

test('addSet reports a record when beating the best set', () => {
  const state = buildSeed(new Date('2026-12-10T10:00:00'));
  const day = state.days[0];
  const now = new Date('2026-12-17T10:00:00');
  const { record } = addSet(state, day.id, { exerciseId: day.exerciseIds[0], reps: 6, weight: 102.5 }, now);
  assert.equal(record, true);
});

test('an open session closes itself after 12 hours', () => {
  const state = buildSeed(new Date('2026-12-10T10:00:00'));
  const day = state.days[0];
  addSet(state, day.id, { exerciseId: day.exerciseIds[0], reps: 6, weight: 100 }, new Date('2026-12-17T10:00:00'));
  assert.equal(openSessionFor(state, day.id, new Date('2026-12-17T23:00:00')), null);
});

test('removeSet deletes one set', () => {
  const state = buildSeed(new Date('2026-12-10T10:00:00'));
  const day = state.days[0];
  const now = new Date('2026-12-17T10:00:00');
  addSet(state, day.id, { exerciseId: day.exerciseIds[0], reps: 6, weight: 100 }, now);
  const { session } = addSet(state, day.id, { exerciseId: day.exerciseIds[0], reps: 5, weight: 90 }, now);
  removeSet(state, session.id, 0);
  assert.deepEqual(session.sets.map((x) => x.weight), [90]);
});

test('finishSession drops an empty session', () => {
  const state = buildSeed(new Date('2026-12-10T10:00:00'));
  const day = state.days[0];
  const now = new Date('2026-12-17T10:00:00');
  const { session } = addSet(state, day.id, { exerciseId: day.exerciseIds[0], reps: 6, weight: 100 }, now);
  removeSet(state, session.id, 0);
  finishSession(state, session.id, now);
  assert.equal(state.sessions.length, 3);
});

test('finishSession keeps a session with sets and marks it finished', () => {
  const state = buildSeed(new Date('2026-12-10T10:00:00'));
  const day = state.days[0];
  const now = new Date('2026-12-17T10:00:00');
  const { session } = addSet(state, day.id, { exerciseId: day.exerciseIds[0], reps: 6, weight: 100 }, now);
  finishSession(state, session.id, now);
  assert.equal(session.finishedAt, now.toISOString());
  assert.equal(openSessionFor(state, day.id, now), null);
});

test('removeExerciseFromSession deletes that exercise and drops an empty session', () => {
  const state = buildSeed(new Date('2026-12-10T10:00:00'));
  const day = state.days[2];
  const imported = state.sessions[2];
  removeExerciseFromSession(state, imported.id, day.exerciseIds[0]);
  assert.ok(imported.sets.every((x) => x.exerciseId !== day.exerciseIds[0]));
  const { session } = addSet(state, day.id, { exerciseId: day.exerciseIds[0], reps: 6, weight: 90 }, new Date('2026-12-17T10:00:00'));
  removeExerciseFromSession(state, session.id, day.exerciseIds[0]);
  assert.equal(state.sessions.includes(session), false);
});
