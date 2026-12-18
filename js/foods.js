// Buscador de alimentos: la lista casera (js/alimentos.js) más los alimentos propios.
import { ALIMENTOS } from './alimentos.js';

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

// Últimos alimentos comidos, el más reciente primero, una vez cada uno, con los gramos de la última vez.
export function recentFoods(nutrition, foods, limit = 12) {
  const byId = new Map(foods.map((f) => [f.id, f]));
  const seen = new Set();
  const out = [];
  const entries = [...nutrition.entries].sort((a, b) => b.at.localeCompare(a.at));
  for (const entry of entries) {
    if (seen.has(entry.foodId)) continue;
    seen.add(entry.foodId);
    const food = byId.get(entry.foodId);
    if (food) out.push({ food, grams: entry.grams });
    if (out.length >= limit) break;
  }
  return out;
}
