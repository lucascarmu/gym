import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureKeyFor, figureSvg, FIGURE_KEYS } from '../js/figures.js';
import { FIRMA } from '../js/dibujos.js';
import { SCENES } from '../js/scenes.js';
import { firmaActual } from '../tools/firma.mjs';
import { buildSeed } from '../js/seed.js';
import { load } from '../js/store.js';

const byName = (state, name) => Object.values(state.exercises).find((e) => e.name === name);

test('figureKeyFor matches names ignoring accents and case', () => {
  assert.equal(figureKeyFor('Press plano'), 'press-plano');
  assert.equal(figureKeyFor('Bíceps Scott'), 'biceps-scott');
  assert.equal(figureKeyFor('  polea   APERTURAS '), 'aperturas-polea-arrodillado');
});

test('figureKeyFor gives no drawing to unknown exercises', () => {
  assert.equal(figureKeyFor('Fondos en paralelas'), null);
});

test('every exercise of the original note has a drawing', () => {
  const state = buildSeed(new Date('2026-12-17T10:00:00'));
  const missing = Object.values(state.exercises).filter((e) => !e.figure).map((e) => e.name);
  assert.deepEqual(missing, []);
});

test('plano salida uses the bench press drawing', () => {
  assert.equal(figureKeyFor('Plano salida'), 'press-plano');
});

test('every drawing key the names point to exists', () => {
  for (const name of ['Hombro polea', 'Tríceps uni', 'Tríceps polea', 'Press militar uni', 'Sillón isquios', 'Elevación de cadera', 'Remo uni']) {
    assert.match(figureSvg(figureKeyFor(name)), /^<svg class="fig"/, name);
  }
});

test('figureSvg returns an svg for known keys and nothing otherwise', () => {
  assert.match(figureSvg('press-plano'), /^<svg class="fig"/);
  assert.equal(figureSvg(null), '');
  assert.equal(figureSvg('no-existe'), '');
});

test('the seed gives each exercise its drawing or null', () => {
  const state = buildSeed(new Date('2026-12-17T10:00:00'));
  assert.equal(byName(state, 'Press inclinado Smith').figure, 'press-inclinado-smith');
  assert.equal(byName(state, 'Polea aperturas').figure, 'aperturas-polea-arrodillado');
  assert.equal(byName(state, 'Hombro polea').figure, 'hombro-polea');
});

test('load adds drawings to data saved before drawings existed', () => {
  const old = buildSeed(new Date('2026-12-17T10:00:00'));
  for (const ex of Object.values(old.exercises)) delete ex.figure;
  const data = { 'gym.v1': JSON.stringify(old) };
  const storage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
  const state = load(storage);
  assert.equal(byName(state, 'Deadlift').figure, 'deadlift');
  assert.equal(byName(state, 'Tríceps polea').figure, 'triceps-polea');
});

test('load gives a drawing to exercises that were saved without one, now that it exists', () => {
  const old = buildSeed(new Date('2026-12-17T10:00:00'));
  byName(old, 'Remo uni').figure = null;
  byName(old, 'Dorsalera').figure = null;
  const data = { 'gym.v1': JSON.stringify(old) };
  const storage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
  const state = load(storage);
  assert.equal(byName(state, 'Remo uni').figure, 'remo-uni-polea');
  assert.equal(byName(state, 'Dorsalera').figure, 'dorsalera');
});

test('an exercise without a known drawing stays without one after loading', () => {
  const old = buildSeed(new Date('2026-12-17T10:00:00'));
  old.exercises.x = { id: 'x', name: 'Fondos en paralelas', step: 2.5, bodyweight: true, figure: null };
  const data = { 'gym.v1': JSON.stringify(old) };
  const storage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
  assert.equal(load(storage).exercises.x.figure, null);
});

test('load keeps the drawing of an exercise that was renamed', () => {
  const old = buildSeed(new Date('2026-12-17T10:00:00'));
  byName(old, 'Prensa').name = 'Prensa 45';
  const data = { 'gym.v1': JSON.stringify(old) };
  const storage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
  assert.equal(byName(load(storage), 'Prensa 45').figure, 'prensa');
});

test('every drawing uses the same frame, so the lines look equally thick in all of them', () => {
  const frames = new Set(FIGURE_KEYS.map((k) => figureSvg(k).match(/viewBox="([^"]+)"/)[1]));
  assert.equal(frames.size, 1, [...frames].join(' | '));
});

test('the drawings saved in the app match the current 3D scenes', () => {
  assert.deepEqual([...FIGURE_KEYS].sort(), Object.keys(SCENES).sort());
  assert.equal(FIRMA, firmaActual(), 'hay que volver a correr: npm run dibujos');
});
