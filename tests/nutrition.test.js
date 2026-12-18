import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  localDate, restingEnergy, activityFactor, targets, macrosFor, dayTotals, per100From, weeklyRate, suggestion,
  latestWeight, weighInDue, estimatedSpend, goalFor,
} from '../js/nutrition.js';

const near = (actual, expected, tol = 0.01) => assert.ok(Math.abs(actual - expected) <= tol, `${actual} ≠ ${expected}`);
const lucas = { sex: 'male', age: 30, heightCm: 178, bodyFat: null, activity: 'sit', trainingDays: 4, goal: 'cut', pace: 'normal' };

test('localDate uses the phone clock, not UTC', () => {
  assert.equal(localDate(new Date(2026, 11, 17, 23, 30)), '2026-12-17');
  assert.equal(localDate(new Date(2026, 0, 5, 0, 10)), '2026-01-05');
});

test('restingEnergy uses Mifflin-St Jeor, or Katch-McArdle when body fat is known', () => {
  near(restingEnergy(lucas, 80), 1767.5);
  near(restingEnergy({ ...lucas, sex: 'female', age: 25, heightCm: 165 }, 60), 1345.25);
  near(restingEnergy({ ...lucas, bodyFat: 15 }, 80), 1838.8);
});

test('activityFactor adds a little per training day', () => {
  near(activityFactor('sit', 4), 1.4);
  near(activityFactor('stand', 0), 1.35);
  near(activityFactor('active', 7), 1.85);
});

test('targets for cutting at a normal pace', () => {
  assert.deepEqual(targets(lucas, 80), { kcal: 1980, protein: 160, carbs: 173, fat: 72 });
});

test('targets for gaining use less protein per kilo', () => {
  assert.deepEqual(targets({ ...lucas, goal: 'gain' }, 80), { kcal: 2720, protein: 144, carbs: 374, fat: 72 });
});

test('the weekly adjustment moves calories and carbs only', () => {
  const base = targets(lucas, 80);
  const more = targets(lucas, 80, 150);
  assert.equal(more.kcal, 2130);
  assert.deepEqual([more.protein, more.fat], [base.protein, base.fat]);
  assert.ok(more.carbs - base.carbs >= 37 && more.carbs - base.carbs <= 38);
});

test('targets uses a measured spend instead of the estimate', () => {
  assert.equal(targets(lucas, 80, 0, 2500).kcal, 2000); // 2500 × 0,8
  assert.equal(targets(lucas, 80, 150, 2500).kcal, 2150);
  assert.deepEqual(targets(lucas, 80, 0, null), targets(lucas, 80));
});

test('goalFor uses the Watch when there is one', () => {
  const n = { profile: lucas, adjustment: 0, watch: null };
  assert.deepEqual(goalFor(n, 80), targets(lucas, 80));
  assert.equal(goalFor({ ...n, watch: { kcal: 2500, days: 14, at: '2026-12-18T10:00:00.000Z' } }, 80).kcal, 2000);
});

test('estimatedSpend is resting energy times activity', () => {
  near(estimatedSpend(lucas, 80), 1767.5 * 1.4);
});

test('carbs never go negative and fat gives way first', () => {
  const small = { sex: 'female', age: 25, heightCm: 155, bodyFat: null, activity: 'sit', trainingDays: 0, goal: 'cut', pace: 'fast' };
  const t = targets(small, 45, -600);
  assert.ok(t.carbs >= 0, `carbohidratos ${t.carbs}`);
  assert.equal(t.fat, 27, 'fat stops at 0,6 g per kilo');
});

test('macrosFor scales the values per 100 g to the grams eaten', () => {
  const rice = { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 };
  const m = macrosFor(rice, 250);
  near(m.kcal, 325); near(m.protein, 6.75); near(m.carbs, 70); near(m.fat, 0.75);
});

test('dayTotals adds up every entry', () => {
  const t = dayTotals([
    { grams: 200, per100: { kcal: 100, protein: 20, carbs: 0, fat: 2 } },
    { grams: 50, per100: { kcal: 400, protein: 10, carbs: 60, fat: 10 } },
  ]);
  assert.deepEqual(t, { kcal: 400, protein: 45, carbs: 30, fat: 9 });
});

test('per100From turns a label per scoop into values per 100 g', () => {
  assert.deepEqual(per100From({ kcal: 120, protein: 24, carbs: 3, fat: 1.5 }, 30), { kcal: 400, protein: 80, carbs: 10, fat: 5 });
});

const w = (date, kg) => ({ date, kg });
const now = new Date(2026, 10, 16, 9, 0);

test('weeklyRate is the trend in percent of body weight per week', () => {
  near(weeklyRate([w('2026-11-01', 80), w('2026-11-08', 80.4), w('2026-11-15', 80.8)], null, now), 0.4975, 0.001);
});

test('weeklyRate needs three weights over two weeks', () => {
  assert.equal(weeklyRate([w('2026-11-08', 80), w('2026-11-15', 80.4)], null, now), null);
  assert.equal(weeklyRate([w('2026-11-05', 80), w('2026-11-10', 80.2), w('2026-11-15', 80.4)], null, now), null);
});

test('weeklyRate ignores weights from before the last adjustment', () => {
  const weights = [w('2026-11-01', 80), w('2026-11-08', 80.4), w('2026-11-15', 80.8)];
  assert.equal(weeklyRate(weights, new Date(2026, 10, 8, 20, 0).toISOString(), now), null);
});

const nutrition = (goal, kgs, extra = {}) => ({
  profile: { ...lucas, goal, pace: 'normal' },
  weights: [w('2026-11-01', kgs[0]), w('2026-11-08', kgs[1]), w('2026-11-15', kgs[2])],
  adjustment: 0, adjustedAt: null, dismissedAt: null, ...extra,
});

test('suggestion: gaining too slowly asks for more calories', () => {
  assert.equal(suggestion(nutrition('gain', [80, 80, 80]), now).change, 150);
});

test('suggestion: within the expected range says nothing', () => {
  assert.equal(suggestion(nutrition('gain', [80, 80.4, 80.8]), now), null);
});

test('suggestion: gaining too fast asks for fewer calories', () => {
  const s = suggestion(nutrition('gain', [80, 80.8, 81.6]), now);
  assert.equal(s.change, -150);
  assert.deepEqual(s.range, [0.2, 0.5]);
});

test('suggestion: cutting too slowly asks for fewer calories', () => {
  assert.equal(suggestion(nutrition('cut', [80, 79.9, 79.8]), now).change, -150);
});

test('suggestion: not again after applying or after "not now"', () => {
  assert.equal(suggestion(nutrition('gain', [80, 80, 80], { adjustedAt: new Date(2026, 10, 15, 20).toISOString() }), now), null);
  assert.equal(suggestion(nutrition('gain', [80, 80, 80], { dismissedAt: new Date(2026, 10, 15, 21).toISOString() }), now), null);
});

test('latestWeight is the most recent one recorded', () => {
  assert.equal(latestWeight({ weights: [w('2026-11-01', 80), w('2026-11-15', 79.2), w('2026-11-08', 79.6)] }), 79.2);
  assert.equal(latestWeight({ weights: [] }), null);
});

test('weighInDue after 7 days without weighing, unless postponed today', () => {
  const base = { profile: lucas, weights: [w('2026-11-09', 80)], weighLaterOn: null };
  assert.equal(weighInDue(base, new Date(2026, 10, 15, 9)), false);
  assert.equal(weighInDue(base, new Date(2026, 10, 16, 9)), true);
  assert.equal(weighInDue({ ...base, weighLaterOn: '2026-11-16' }, new Date(2026, 10, 16, 22)), false);
  assert.equal(weighInDue({ ...base, weighLaterOn: '2026-11-16' }, new Date(2026, 10, 17, 8)), true);
  assert.equal(weighInDue({ ...base, profile: null }, new Date(2026, 10, 16, 9)), false);
});
