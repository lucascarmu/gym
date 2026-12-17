import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSetsText, parseNote, snapToStep, previousSets, suggestNext, bestSet,
  isRecord, progressSeries, formatSets, formatWeight, relativeDay, sessionStats, strength,
} from '../js/logic.js';
import { NOTE_TEXT } from '../js/seed.js';

const s = (reps, weight) => ({ reps, weight });
const bar = { id: 'e1', name: 'Press plano', step: 2.5, bodyweight: false };
const hip = { id: 'e2', name: 'Elevación de cadera', step: 2.5, bodyweight: true };

function stateWith(sessions) {
  return { version: 1, days: [], exercises: { e1: bar, e2: hip }, sessions };
}
function session(id, date, sets) {
  return { id, dayId: 'd1', startedAt: date, finishedAt: date, sets };
}

test('parseSetsText reads reps*weight sets', () => {
  assert.deepEqual(parseSetsText('6*100/6*90/6*90'), [s(6, 100), s(6, 90), s(6, 90)]);
});

test('parseSetsText tolerates spaces and a trailing slash', () => {
  assert.equal(parseSetsText('6*45/ 8*40/5*40').length, 3);
  assert.deepEqual(parseSetsText('6*50/4*50/8*40/'), [s(6, 50), s(4, 50), s(8, 40)]);
});

test('parseSetsText reads reps-only sets as weight null', () => {
  assert.deepEqual(parseSetsText('12/9/'), [s(12, null), s(9, null)]);
});

test('parseNote splits the note into 3 days', () => {
  const days = parseNote(NOTE_TEXT);
  assert.deepEqual(days.map((d) => d.exercises.length), [8, 6, 5]);
  const deadlift = days[1].exercises.find((e) => e.name === 'Deadlift');
  assert.equal(deadlift.sets.length, 3);
  const post = days[2].exercises.find((e) => e.name === 'Hombro posterior manc');
  assert.deepEqual(post.sets, [s(13, 20), s(12, 20)]);
});

test('snapToStep rounds to the nearest step', () => {
  assert.equal(snapToStep(12, 2.5), 12.5);
  assert.equal(snapToStep(41, 2.5), 40);
  assert.equal(snapToStep(12, 1), 12);
});

test('suggestNext follows last time set by set', () => {
  const prev = [s(6, 100), s(6, 90), s(6, 90)];
  assert.deepEqual(suggestNext(prev, [], bar), { weight: 100, reps: 6 });
  assert.deepEqual(suggestNext(prev, [s(6, 100)], bar), { weight: 90, reps: 6 });
  const today = [s(6, 100), s(6, 90), s(5, 90)];
  assert.deepEqual(suggestNext(prev, today, bar), { weight: 90, reps: 5 });
});

test('suggestNext with no history gives a sensible default', () => {
  assert.deepEqual(suggestNext([], [], bar), { weight: 20, reps: 8 });
  assert.deepEqual(suggestNext([], [], hip), { weight: null, reps: 10 });
});

test('bestSet picks the heaviest, then most reps', () => {
  assert.deepEqual(bestSet([s(6, 90), s(4, 100), s(2, 100)], false), s(4, 100));
  assert.deepEqual(bestSet([s(12, null), s(9, null)], true), s(12, null));
  assert.equal(bestSet([], false), null);
});

test('previousSets returns the latest other session with the exercise', () => {
  const st = stateWith([
    session('a', '2026-12-01T10:00:00Z', [{ exerciseId: 'e1', ...s(6, 90) }]),
    session('b', '2026-12-08T10:00:00Z', [{ exerciseId: 'e1', ...s(6, 100) }]),
    session('c', '2026-12-15T10:00:00Z', [{ exerciseId: 'e1', ...s(1, 1) }]),
  ]);
  assert.deepEqual(previousSets(st, 'e1', 'c').map((x) => x.weight), [100]);
});

test('isRecord compares against earlier sessions', () => {
  const st = stateWith([
    session('a', '2026-12-01T10:00:00Z', [{ exerciseId: 'e1', ...s(6, 100) }, { exerciseId: 'e2', ...s(12, null) }]),
    session('now', '2026-12-08T10:00:00Z', []),
  ]);
  assert.equal(isRecord(st, 'e1', s(6, 105), 'now'), true);
  assert.equal(isRecord(st, 'e1', s(7, 100), 'now'), true);
  assert.equal(isRecord(st, 'e1', s(6, 100), 'now'), false);
  assert.equal(isRecord(st, 'e2', s(13, null), 'now'), true);
});

test('isRecord is false the first time an exercise is done', () => {
  const st = stateWith([session('now', '2026-12-08T10:00:00Z', [])]);
  assert.equal(isRecord(st, 'e1', s(6, 100), 'now'), false);
});

test('progressSeries gives best value per session in date order', () => {
  const st = stateWith([
    session('b', '2026-12-08T10:00:00Z', [{ exerciseId: 'e1', ...s(6, 100) }, { exerciseId: 'e2', ...s(9, null) }]),
    session('a', '2026-12-01T10:00:00Z', [{ exerciseId: 'e1', ...s(6, 90) }, { exerciseId: 'e2', ...s(12, null) }]),
  ]);
  assert.deepEqual(progressSeries(st, 'e1').map((p) => p.value), [90, 100]);
  assert.deepEqual(progressSeries(st, 'e2').map((p) => p.value), [12, 9]);
});

test('formatSets writes sets like the note', () => {
  assert.equal(formatSets([s(6, 100), s(6, 42.5)]), '6×100 / 6×42,5');
  assert.equal(formatSets([s(12, null), s(9, null)]), '12 / 9');
  assert.equal(formatWeight(42.5), '42,5');
});

test('relativeDay speaks like a person', () => {
  const now = new Date('2026-12-17T20:00:00');
  assert.equal(relativeDay('2026-12-17T08:00:00', now), 'hoy');
  assert.equal(relativeDay('2026-12-16T23:00:00', now), 'ayer');
  assert.equal(relativeDay('2026-12-14T10:00:00', now), 'hace 3 días');
  assert.equal(relativeDay('2026-12-03T10:00:00', now), 'hace 2 semanas');
});

test('sessionStats counts sets, volume and records', () => {
  const st = stateWith([
    session('a', '2026-12-01T10:00:00Z', [{ exerciseId: 'e1', ...s(6, 100) }]),
    session('b', '2026-12-08T10:00:00Z', [{ exerciseId: 'e1', ...s(6, 105) }, { exerciseId: 'e1', ...s(6, 90) }]),
  ]);
  assert.deepEqual(sessionStats(st, st.sessions[1]), { sets: 2, volume: 1170, records: 1 });
});

test('strength estimates a one-rep max from weight and reps', () => {
  assert.equal(strength(100, 1), 100);
  assert.equal(strength(100, 6), 120);
  assert.ok(Math.abs(strength(100, 8) - 126.67) < 0.01);
  assert.ok(strength(100, 8) > strength(105, 6), 'two more reps with 100 beat 105 for 6');
});

test('progressSeries gives the best estimated strength of each session', () => {
  const st = stateWith([
    session('a', '2026-12-01T10:00:00Z', [{ exerciseId: 'e1', ...s(6, 100) }, { exerciseId: 'e1', ...s(12, 90) }]),
    session('b', '2026-12-08T10:00:00Z', [{ exerciseId: 'e2', ...s(12, null) }]),
  ]);
  const [a] = progressSeries(st, 'e1');
  assert.ok(Math.abs(a.strength - 126) < 1e-9, `12×90 estimates more than 6×100 (${a.strength})`);
  assert.deepEqual([a.weight, a.reps], [100, 6], 'the heaviest set is still the one shown as weight');
  assert.equal(progressSeries(st, 'e2')[0].strength, null);
});

test('progressSeries marks more reps with a weight already lifted', () => {
  const st = stateWith([
    session('a', '2026-12-01T10:00:00Z', [{ exerciseId: 'e1', ...s(6, 100) }, { exerciseId: 'e1', ...s(6, 90) }]),
    session('b', '2026-12-08T10:00:00Z', [{ exerciseId: 'e1', ...s(8, 100) }, { exerciseId: 'e1', ...s(6, 90) }]),
    session('c', '2026-12-15T10:00:00Z', [{ exerciseId: 'e1', ...s(6, 105) }]),
    session('d', '2026-12-22T10:00:00Z', [{ exerciseId: 'e1', ...s(7, 105) }, { exerciseId: 'e1', ...s(9, 90) }]),
    session('e', '2026-12-29T10:00:00Z', [{ exerciseId: 'e2', ...s(12, null) }]),
    session('f', '2027-01-05T10:00:00Z', [{ exerciseId: 'e2', ...s(14, null) }]),
  ]);
  assert.deepEqual(progressSeries(st, 'e1').map((p) => p.repGain), [
    null,
    { weight: 100, gain: 2 },
    null,
    { weight: 105, gain: 1 },
  ]);
  assert.deepEqual(progressSeries(st, 'e2').map((p) => p.repGain), [null, null], 'reps-only exercises already chart reps');
});
