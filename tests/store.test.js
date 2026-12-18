import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSeed } from '../js/seed.js';
import {
  load, save, exportJSON, importJSON, openSessionFor, addSet, removeSet, finishSession, removeExerciseFromSession,
  setProfile, addWeight, addEntry, updateEntry, removeEntry, saveFood, removeFood, startFor, setUnitGrams, saveMeal, removeMeal, logMeal, removeGroup,
  applyAdjustment, dismissSuggestion, weighLater, useWatch, stopWatch,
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
  const state = load(fakeStorage());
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

// ---------- Comida ----------
const profile = { sex: 'male', age: 30, heightCm: 178, bodyFat: null, activity: 'sit', trainingDays: 4, goal: 'cut', pace: 'normal' };
const rice = { id: 'u1', name: 'Arroz blanco, cocido', kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 };
const at = (d, h = 12) => new Date(2026, 11, d, h, 0);

test('a new phone starts with empty food tracking', () => {
  const state = load(fakeStorage());
  assert.deepEqual(state.nutrition.entries, []);
  assert.equal(state.nutrition.profile, null);
});

test('an old backup without food tracking restores fine', () => {
  const old = buildSeed(new Date('2026-12-17T10:00:00'));
  delete old.nutrition;
  const state = importJSON(JSON.stringify(old));
  assert.deepEqual(state.nutrition.foods, {});
  assert.equal(state.nutrition.adjustment, 0);
});

test('setProfile also records that day\'s weight', () => {
  const state = load(fakeStorage());
  setProfile(state, { ...profile, weightKg: 80 }, at(17));
  assert.equal(state.nutrition.profile.goal, 'cut');
  assert.deepEqual(state.nutrition.weights, [{ date: '2026-12-17', kg: 80 }]);
});

test('addWeight keeps one weight per day, the last one', () => {
  const state = load(fakeStorage());
  addWeight(state, 80, at(17, 8));
  addWeight(state, 79.5, at(17, 20));
  addWeight(state, 79.8, at(24));
  assert.deepEqual(state.nutrition.weights.map((x) => x.kg), [79.5, 79.8]);
});

test('an entry keeps its values even if the food changes or is deleted later', () => {
  const state = load(fakeStorage());
  const id = saveFood(state, { name: 'Proteína Marca X', kcal: 400, protein: 80, carbs: 10, fat: 5, portion: 30 });
  const food = { id, ...state.nutrition.foods[id] };
  const entry = addEntry(state, { food, grams: 30, date: '2026-12-17' }, at(17));
  saveFood(state, { id, name: 'Proteína Marca X', kcal: 380, protein: 75, carbs: 12, fat: 5, portion: 30 });
  removeFood(state, id);
  assert.equal(state.nutrition.entries[0].per100.kcal, 400);
  assert.equal(entry.name, 'Proteína Marca X');
  assert.equal(state.nutrition.foods[id], undefined);
});

test('updateEntry changes the grams and removeEntry deletes it', () => {
  const state = load(fakeStorage());
  const entry = addEntry(state, { food: rice, grams: 200, date: '2026-12-17' }, at(17));
  updateEntry(state, entry.id, 250);
  assert.equal(state.nutrition.entries[0].grams, 250);
  removeEntry(state, entry.id);
  assert.equal(state.nutrition.entries.length, 0);
});

test('startFor opens in grams with the last amount, or the default for a new food', () => {
  const state = load(fakeStorage());
  assert.deepEqual(startFor(state, rice, null), { count: null, grams: null });
  addEntry(state, { food: rice, grams: 180, date: '2026-12-16' }, at(16));
  addEntry(state, { food: rice, grams: 220, date: '2026-12-17' }, at(17));
  assert.deepEqual(startFor(state, rice, null), { count: null, grams: 220 });
});

const egg = { id: 'uEgg', name: 'Huevo duro', kcal: 155, protein: 12.6, carbs: 1.1, fat: 10.6, unit: { one: 'huevo', many: 'huevos', grams: 50 } };

test('startFor opens a countable food in units: 1 the first time, then the last count', () => {
  const state = load(fakeStorage());
  assert.deepEqual(startFor(state, egg, egg.unit), { count: 1, grams: 50 });
  addEntry(state, { food: egg, grams: 100, date: '2026-12-17', unit: { ...egg.unit, count: 2 } }, at(17));
  assert.deepEqual(startFor(state, egg, egg.unit), { count: 2, grams: 100 });
  assert.deepEqual(startFor(state, egg, { ...egg.unit, grams: 60 }), { count: 2, grams: 120 });
  addEntry(state, { food: egg, grams: 75, date: '2026-12-18' }, at(18));
  assert.deepEqual(startFor(state, egg, egg.unit), { count: null, grams: 75 });
});

test('an entry counted in units keeps the unit of that moment; updateEntry can switch it', () => {
  const state = load(fakeStorage());
  const entry = addEntry(state, { food: egg, grams: 100, date: '2026-12-17', unit: { ...egg.unit, count: 2 } }, at(17));
  assert.deepEqual(entry.unit, { one: 'huevo', many: 'huevos', grams: 50, count: 2 });
  assert.equal(entry.grams, 100);
  updateEntry(state, entry.id, 150, { ...egg.unit, count: 3 });
  assert.deepEqual([entry.grams, entry.unit.count], [150, 3]);
  updateEntry(state, entry.id, 140);
  assert.equal(entry.grams, 140);
  assert.equal('unit' in entry, false);
});

test('setUnitGrams stores the weight of one unit for a food, and null forgets it', () => {
  const state = load(fakeStorage());
  assert.deepEqual(state.nutrition.unitGrams, {});
  setUnitGrams(state, 'uEgg', 60);
  assert.deepEqual(state.nutrition.unitGrams, { uEgg: 60 });
  setUnitGrams(state, 'uEgg', null);
  assert.deepEqual(state.nutrition.unitGrams, {});
});

const palta = { id: 'uPalta', name: 'Palta', kcal: 160, protein: 2, carbs: 8.5, fat: 14.7, unit: { one: 'palta', many: 'paltas', grams: 201 } };
const breakfast = [
  { food: egg, grams: 200, unit: { ...egg.unit, count: 4 } },
  { food: palta, grams: 100.5, unit: { ...palta.unit, count: 0.5 } },
  { food: rice, grams: 40, unit: null },
];

test('saveMeal keeps each food with its amount and values; saving again replaces it', () => {
  const state = load(fakeStorage());
  assert.deepEqual(state.nutrition.meals, {});
  const id = saveMeal(state, { name: 'Desayuno', items: breakfast });
  const meal = state.nutrition.meals[id];
  assert.equal(meal.name, 'Desayuno');
  assert.deepEqual(meal.items[0], { foodId: 'uEgg', name: 'Huevo duro', per100: { kcal: 155, protein: 12.6, carbs: 1.1, fat: 10.6 }, grams: 200, unit: { one: 'huevo', many: 'huevos', grams: 50, count: 4 } });
  assert.equal(meal.items[2].unit, null);
  saveMeal(state, { id, name: 'Desayuno de siempre', items: breakfast.slice(0, 2) });
  assert.equal(Object.keys(state.nutrition.meals).length, 1);
  assert.equal(state.nutrition.meals[id].items.length, 2);
  assert.equal(state.nutrition.meals[id].name, 'Desayuno de siempre');
  removeMeal(state, id);
  assert.deepEqual(state.nutrition.meals, {});
});

test('logMeal adds one entry per food, marked with the meal and a group of its own', () => {
  const state = load(fakeStorage());
  const id = saveMeal(state, { name: 'Desayuno', items: breakfast });
  const first = logMeal(state, { meal: { id, name: 'Desayuno' }, items: breakfast, date: '2026-12-18' }, at(18, 8));
  const second = logMeal(state, { meal: { id, name: 'Desayuno' }, items: breakfast.slice(0, 1), date: '2026-12-18' }, at(18, 20));
  assert.equal(state.nutrition.entries.length, 4);
  assert.deepEqual(first.map((e) => [e.name, e.grams, e.unit?.count ?? null]), [['Huevo duro', 200, 4], ['Palta', 100.5, 0.5], ['Arroz blanco, cocido', 40, null]]);
  assert.ok(first.every((e) => e.meal.id === id && e.meal.name === 'Desayuno' && e.meal.group === first[0].meal.group));
  assert.notEqual(first[0].meal.group, second[0].meal.group);
  removeGroup(state, first[0].meal.group);
  assert.deepEqual(state.nutrition.entries.map((e) => e.id), [second[0].id]);
});

test('applyAdjustment adds up and remembers when; dismiss and weigh later are remembered', () => {
  const state = load(fakeStorage());
  applyAdjustment(state, 150, at(17));
  applyAdjustment(state, -150, at(24));
  applyAdjustment(state, -150, at(31));
  assert.equal(state.nutrition.adjustment, -150);
  assert.equal(state.nutrition.adjustedAt, at(31).toISOString());
  dismissSuggestion(state, at(31, 13));
  weighLater(state, at(31, 14));
  assert.equal(state.nutrition.dismissedAt, at(31, 13).toISOString());
  assert.equal(state.nutrition.weighLaterOn, '2026-12-31');
});

test('useWatch starts the weekly count again and keeps the old adjustment', () => {
  const state = load(fakeStorage());
  applyAdjustment(state, 300, new Date('2026-12-01T10:00:00'));
  useWatch(state, { kcal: 2600, days: 14 }, new Date('2026-12-18T10:00:00'));
  assert.deepEqual(state.nutrition.watch, { kcal: 2600, days: 14, at: new Date('2026-12-18T10:00:00').toISOString() });
  assert.equal(state.nutrition.adjustment, 0);
  assert.equal(state.nutrition.adjustmentBeforeWatch, 300);
  assert.equal(state.nutrition.adjustedAt, new Date('2026-12-18T10:00:00').toISOString());
});

test('updating the Watch keeps the adjustment learned on top of it', () => {
  const state = load(fakeStorage());
  applyAdjustment(state, 300, new Date('2026-12-01T10:00:00'));
  useWatch(state, { kcal: 2600, days: 14 }, new Date('2026-12-18T10:00:00'));
  applyAdjustment(state, -150, new Date('2026-12-25T10:00:00'));
  useWatch(state, { kcal: 2550, days: 14 }, new Date('2027-01-10T10:00:00'));
  assert.equal(state.nutrition.adjustment, -150);
  assert.equal(state.nutrition.adjustmentBeforeWatch, 300);
  assert.equal(state.nutrition.watch.kcal, 2550);
  stopWatch(state, new Date('2027-01-20T10:00:00'));
  assert.equal(state.nutrition.adjustment, 300);
  assert.equal(state.nutrition.watch, null);
  assert.equal(state.nutrition.adjustmentBeforeWatch, null);
  assert.equal(state.nutrition.adjustedAt, new Date('2027-01-20T10:00:00').toISOString());
});

test('a backup from before the Watch loads without it', () => {
  const state = load(fakeStorage());
  delete state.nutrition.watch;
  delete state.nutrition.adjustmentBeforeWatch;
  const back = importJSON(exportJSON(state));
  assert.equal(back.nutrition.watch, null);
  assert.equal(back.nutrition.adjustmentBeforeWatch, null);
});
