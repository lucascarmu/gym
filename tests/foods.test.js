import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALIMENTOS } from '../js/alimentos.js';
import { macrosFor } from '../js/nutrition.js';
import { normalize, allFoods, searchFoods, recentFoods, unitFor, countGrams, amountText } from '../js/foods.js';

// Excepciones con valores correctos del USDA: el alcohol aporta 7 kcal por gramo, y el cacao en polvo
// es un tercio fibra, que casi no aporta calorías.
const OUTSIDE_THE_RULE = new Set(['Cerveza', 'Vino tinto', 'Cacao amargo en polvo']);

test('every food has a unique name and an id', () => {
  const names = ALIMENTOS.map((f) => f.name);
  assert.equal(new Set(names).size, names.length);
  assert.ok(ALIMENTOS.every((f) => /^u\d+$/.test(f.id)));
  assert.ok(ALIMENTOS.length >= 200);
});

test('one scoop of One Fit whey gives the macros on its label', () => {
  const whey = ALIMENTOS.find((f) => f.name === 'Proteína One Fit (whey)');
  const m = macrosFor(whey, whey.unit.grams);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} vs ${b}`);
  near(m.kcal, 181);
  near(m.protein, 24);
  near(m.carbs, 7.2);
  near(m.fat, 6.3);
});

test('countable foods carry a unit taken from the USDA portions', () => {
  const unitOf = (name) => ALIMENTOS.find((f) => f.name === name).unit;
  assert.deepEqual(unitOf('Huevo duro'), { one: 'huevo', many: 'huevos', grams: 50 });
  assert.deepEqual(unitOf('Banana'), { one: 'banana', many: 'bananas', grams: 118 });
  assert.deepEqual(unitOf('Pasta de maní'), { one: 'cucharada', many: 'cucharadas', grams: 16 });
  assert.equal(unitOf('Proteína One Fit (whey)').grams, 40);
  assert.equal(unitOf('Arroz blanco, cocido'), undefined);
  assert.deepEqual(unitOf('Café'), { one: 'taza', many: 'tazas', grams: 237 });
  const counted = ALIMENTOS.filter((f) => f.unit);
  assert.ok(counted.length >= 60);
  for (const f of counted) {
    assert.ok(f.unit.one && f.unit.many && f.unit.grams > 0 && f.unit.grams < 1000, f.name);
  }
});

test('calories agree with protein, carbs and fat', () => {
  for (const f of ALIMENTOS) {
    if (OUTSIDE_THE_RULE.has(f.name)) continue;
    const fromMacros = 4 * f.protein + 4 * f.carbs + 9 * f.fat;
    const ok = Math.abs(fromMacros - f.kcal) <= Math.max(20, 0.15 * f.kcal);
    assert.ok(ok, `${f.name}: ${f.kcal} kcal, por macros ${Math.round(fromMacros)}`);
  }
});

test('normalize ignores accents and case', () => {
  assert.equal(normalize('Ñoquis de CALABAZA, cocidos'), 'noquis de calabaza, cocidos');
  assert.equal(normalize('Plátano'), 'platano');
});

const nutrition = (extra = {}) => ({ foods: {}, entries: [], ...extra });

test('search matches the start of each word, in any order', () => {
  const foods = allFoods(nutrition());
  const names = (q) => searchFoods(foods, q).map((f) => f.name);
  assert.ok(names('pollo coc').includes('Pechuga de pollo, cocida'));
  assert.ok(names('cocida pechuga').includes('Pechuga de pollo, cocida'));
  assert.ok(!names('pollo coc').includes('Pechuga de pollo, cruda'));
  const rice = names('arroz');
  assert.ok(rice.includes('Arroz blanco, crudo') && rice.includes('Arroz blanco, cocido'));
});

test('search ignores accents in what is typed', () => {
  const foods = allFoods(nutrition());
  assert.ok(searchFoods(foods, 'azucar').some((f) => f.name === 'Azúcar'));
  assert.ok(searchFoods(foods, 'BROCOLI').some((f) => f.name === 'Brócoli, cocido'));
});

test('names that start with the search come first', () => {
  const foods = allFoods(nutrition());
  const found = searchFoods(foods, 'pan');
  assert.equal(normalize(found[0].name).startsWith('pan'), true);
});

test('own foods show up, marked as yours, and recent ones come first', () => {
  const state = nutrition({
    foods: { pX: { name: 'Proteína Marca X', kcal: 400, protein: 80, carbs: 10, fat: 5, portion: 30 } },
  });
  const foods = allFoods(state);
  const own = foods.find((f) => f.id === 'pX');
  assert.equal(own.mine, true);
  const found = searchFoods(foods, 'prote', ['pX']);
  assert.equal(found[0].id, 'pX');
  assert.ok(found.some((f) => f.name === 'Proteína One Fit (whey)'));
});

test('recentFoods lists the last foods eaten, newest first, once each, with their grams', () => {
  const entry = (foodId, grams, at) => ({ foodId, name: foodId, grams, at, per100: {} });
  const rice = ALIMENTOS.find((f) => f.name === 'Arroz blanco, cocido');
  const egg = ALIMENTOS.find((f) => f.name === 'Huevo duro');
  const state = nutrition({
    entries: [entry(rice.id, 200, '2026-12-15T12:00'), entry(egg.id, 50, '2026-12-16T09:00'), entry(rice.id, 250, '2026-12-16T13:00')],
  });
  const recent = recentFoods(state, allFoods(state), 10);
  assert.deepEqual(recent.map((x) => [x.food.name, x.grams]), [['Arroz blanco, cocido', 250], ['Huevo duro', 50]]);
});

test('recentFoods skips own foods that were deleted', () => {
  const state = nutrition({ entries: [{ foodId: 'pGone', name: 'Borrado', grams: 30, at: '2026-12-16T09:00', per100: {} }] });
  assert.deepEqual(recentFoods(state, allFoods(state), 10), []);
});

test('unitFor: the USDA unit, the portion of an own food, or the weight the person set', () => {
  const egg = ALIMENTOS.find((f) => f.name === 'Huevo duro');
  const rice = ALIMENTOS.find((f) => f.name === 'Arroz blanco, cocido');
  const state = nutrition({ unitGrams: {} });
  assert.deepEqual(unitFor(state, egg), { one: 'huevo', many: 'huevos', grams: 50, base: 50 });
  assert.equal(unitFor(state, rice), null);
  assert.deepEqual(unitFor(state, { id: 'pX', portion: 30, mine: true }), { one: 'porción', many: 'porciones', grams: 30, base: 30 });
  assert.equal(unitFor(state, { id: 'pY', portion: null, mine: true }), null);
  state.unitGrams[egg.id] = 60;
  assert.deepEqual(unitFor(state, egg), { one: 'huevo', many: 'huevos', grams: 60, base: 50 });
  assert.equal(unitFor(nutrition(), egg).grams, 50); // estados sin unitGrams
});

test('countGrams multiplies and rounds to a tenth of a gram', () => {
  assert.equal(countGrams(2, { grams: 50 }), 100);
  assert.equal(countGrams(1.5, { grams: 13.5 }), 20.3);
  assert.equal(countGrams(3, { grams: 28.7 }), 86.1);
});

test('amountText says how much was eaten', () => {
  const unit = { one: 'huevo', many: 'huevos', grams: 50 };
  assert.equal(amountText({ grams: 100, unit: { ...unit, count: 2 } }), '2 huevos · 100 g');
  assert.equal(amountText({ grams: 50, unit: { ...unit, count: 1 } }), '1 huevo · 50 g');
  assert.equal(amountText({ grams: 20.3, unit: { one: 'cucharada', many: 'cucharadas', grams: 13.5, count: 1.5 } }), '1,5 cucharadas · 20 g');
  assert.equal(amountText({ grams: 4.2, unit: { one: 'cucharadita', many: 'cucharaditas', grams: 4.2, count: 1 } }), '1 cucharadita · 4,2 g');
  assert.equal(amountText({ grams: 250 }), '250 g');
});

test('recentFoods also gives the last entry, to show how much it was', () => {
  const egg = ALIMENTOS.find((f) => f.name === 'Huevo duro');
  const last = { foodId: egg.id, name: egg.name, grams: 100, at: '2026-12-16T09:00', per100: {}, unit: { ...egg.unit, count: 2 } };
  const recent = recentFoods(nutrition({ entries: [last] }), allFoods(nutrition()), 10);
  assert.equal(recent[0].entry, last);
});
