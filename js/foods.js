// Buscador de alimentos: la lista casera (js/alimentos.js) más los alimentos propios.
import { ALIMENTOS } from './alimentos.js';
import { countGrams } from './nutrition.js';

export { countGrams };

export function normalize(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

const words = (text) => normalize(text).split(/[^a-z0-9ñ%]+/).filter(Boolean);

// Los propios primero (con mine: true), después la lista.
export function allFoods(nutrition) {
  const own = Object.entries(nutrition.foods).map(([id, f]) => ({ id, ...f, mine: true }));
  own.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return [...own, ...ALIMENTOS];
}

// Cada palabra escrita tiene que ser el comienzo de alguna palabra del nombre, en cualquier orden.
// Orden: los comidos hace poco, después los que empiezan con lo escrito, después el resto (alfabético).
export function searchFoods(foods, query, recentIds = []) {
  const wanted = words(query);
  if (!wanted.length) return [];
  const recent = new Map(recentIds.map((id, i) => [id, i]));
  const first = normalize(query.trim());
  return foods
    .filter((f) => {
      const have = words(f.name);
      return wanted.every((w) => have.some((h) => h.startsWith(w)));
    })
    .map((f) => ({ f, rank: recent.has(f.id) ? recent.get(f.id) : normalize(f.name).startsWith(first) ? 1000 : 2000 }))
    .sort((a, b) => a.rank - b.rank || a.f.name.localeCompare(b.f.name, 'es'))
    .map((x) => x.f);
}

// Unidad para contar un alimento: la de la lista (un huevo, una cucharada), la porción de uno propio,
// o null si solo se pesa. `grams` usa el peso que la persona midió, si lo cambió; `base` es el original.
export function unitFor(nutrition, food) {
  const base = food.unit ?? (food.mine && food.portion ? { one: 'porción', many: 'porciones', grams: food.portion } : null);
  if (!base) return null;
  const own = nutrition.unitGrams?.[food.id];
  return { one: base.one, many: base.many, grams: own ?? base.grams, base: base.grams };
}

const comma = (n) => String(n).replace('.', ',');
const gramsText = (g) => (g < 10 ? comma(Math.round(g * 10) / 10) : Math.round(g).toLocaleString('es-AR'));

// «2 huevos · 100 g», o solo «250 g» si se pesó.
export function amountText(entry) {
  const g = `${gramsText(entry.grams)} g`;
  if (!entry.unit) return g;
  const { count, one, many } = entry.unit;
  return `${comma(count)} ${count === 1 ? one : many} · ${g}`;
}

// Últimos alimentos comidos, el más reciente primero, una vez cada uno, con los gramos y el registro de la última vez.
export function recentFoods(nutrition, foods, limit = 12) {
  const byId = new Map(foods.map((f) => [f.id, f]));
  const seen = new Set();
  const out = [];
  const entries = [...nutrition.entries].sort((a, b) => b.at.localeCompare(a.at));
  for (const entry of entries) {
    if (seen.has(entry.foodId)) continue;
    seen.add(entry.foodId);
    const food = byId.get(entry.foodId);
    if (food) out.push({ food, grams: entry.grams, entry });
    if (out.length >= limit) break;
  }
  return out;
}

// ---------- Comidas guardadas ----------

// Lista para la pantalla de una comida: cada alimento con sus valores actuales (si se borró, los
// guardados) y la cantidad de la comida.
export function mealDraft(nutrition, meal) {
  const byId = new Map(allFoods(nutrition).map((f) => [f.id, f]));
  return meal.items.map((item) => ({
    food: byId.get(item.foodId) ?? { id: item.foodId, name: item.name, ...item.per100 },
    grams: item.grams,
    unit: item.unit,
  }));
}

export function draftTotals(items) {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const { food, grams } of items) {
    for (const k of Object.keys(total)) total[k] += (food[k] * grams) / 100;
  }
  return total;
}

const half = (n) => {
  const whole = Math.floor(n);
  return n % 1 ? `${whole || ''}½` : String(n);
};
const shortName = (name) => name.split(/[ ,(]/)[0].toLowerCase();

// «4 huevos, ½ palta, 40 g de queso, 1 taza de café».
export function mealSummary(items) {
  return items.map(({ food, grams, unit }) => {
    if (!unit) return `${gramsText(grams)} g de ${shortName(food.name)}`;
    const word = unit.count <= 1 ? unit.one : unit.many;
    const said = normalize(food.name).includes(normalize(unit.one));
    return `${half(unit.count)} ${word}${said ? '' : ` de ${shortName(food.name)}`}`;
  }).join(', ');
}

// Renglones del día: un alimento suelto o una comida cargada junta, en el orden en que se comieron.
export function dayRows(entries) {
  const rows = [];
  const groups = new Map();
  for (const entry of [...entries].sort((a, b) => a.at.localeCompare(b.at))) {
    const g = entry.meal?.group;
    if (!g) { rows.push({ entry }); continue; }
    if (!groups.has(g)) {
      const row = { group: g, id: entry.meal.id, name: entry.meal.name, entries: [] };
      groups.set(g, row);
      rows.push(row);
    }
    groups.get(g).entries.push(entry);
  }
  return rows;
}
