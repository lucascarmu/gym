// Cuentas de la comida: metas del día, macros de lo que se come y ajuste semanal por peso.
// Funciones puras: no tocan la pantalla ni el almacenamiento.

const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');

// Fecha del teléfono (no UTC): algo comido a las 23:30 queda en ese día.
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Días desde 1970 de una fecha 'AAAA-MM-DD', sin que el cambio de horario mueva la cuenta.
function dayNumber(text) {
  const [y, m, d] = text.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY;
}

// Gasto en reposo: Mifflin-St Jeor; si se sabe la grasa corporal, Katch-McArdle (usa el peso magro).
export function restingEnergy({ sex, age, heightCm, bodyFat }, weightKg) {
  if (bodyFat) return 370 + 21.6 * weightKg * (1 - bodyFat / 100);
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'female' ? -161 : 5);
}

// Cuánto se mueve en el día. Más bajo que los factores clásicos (suelen pasarse); el ajuste semanal corrige.
const ACTIVITY = { sit: 1.2, stand: 1.35, active: 1.5 };
export function activityFactor(activity, trainingDays) {
  return Math.min(1.9, (ACTIVITY[activity] ?? 1.2) + 0.05 * trainingDays);
}

// Cuánto se suma o resta al gasto según objetivo y ritmo.
export const GOAL_CHANGE = {
  gain: { slow: 0.05, normal: 0.1, fast: 0.15 },
  cut: { slow: -0.1, normal: -0.2, fast: -0.25 },
};

// Gasto diario estimado con el estudio: reposo × cuánto se mueve.
export function estimatedSpend(profile, weightKg) {
  return restingEnergy(profile, weightKg) * activityFactor(profile.activity, profile.trainingDays);
}

// Metas del día. Proteína por kilo (más al definir), grasas por kilo y el resto en carbohidratos.
// Si los carbohidratos quedaran por debajo de 50 g, las grasas ceden hasta 0,6 g por kilo.
// `spend`: gasto medido (Apple Watch) en lugar del estimado.
export function targets(profile, weightKg, adjustment = 0, spend = null) {
  spend ??= estimatedSpend(profile, weightKg);
  const change = GOAL_CHANGE[profile.goal]?.[profile.pace] ?? 0;
  const kcal = Math.round((spend * (1 + change) + adjustment) / 10) * 10;
  const protein = Math.round((profile.goal === 'cut' ? 2 : 1.8) * weightKg);
  let fat = 0.9 * weightKg;
  let carbs = (kcal - 4 * protein - 9 * fat) / 4;
  if (carbs < 50) {
    fat = Math.max(0.6 * weightKg, (kcal - 4 * protein - 4 * 50) / 9);
    carbs = Math.max(0, (kcal - 4 * protein - 9 * fat) / 4);
  }
  return { kcal, protein, carbs: Math.round(carbs), fat: Math.round(fat) };
}

// Metas con el gasto en uso: el del Watch si se trajo, si no el estimado.
export function goalFor(nutrition, weightKg) {
  return targets(nutrition.profile, weightKg, nutrition.adjustment, nutrition.watch?.kcal ?? null);
}

const KEYS = ['kcal', 'protein', 'carbs', 'fat'];

// Gramos de una cantidad contada (2 huevos de 50 g = 100 g), a la décima de gramo.
export function countGrams(count, unit) {
  return Math.round(count * unit.grams * 10) / 10;
}

export function macrosFor(per100, grams) {
  return Object.fromEntries(KEYS.map((k) => [k, (per100[k] * grams) / 100]));
}

export function dayTotals(entries) {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const entry of entries) {
    const m = macrosFor(entry.per100, entry.grams);
    for (const k of KEYS) total[k] += m[k];
  }
  return total;
}

// Etiqueta "por porción" (por ejemplo, un scoop de 30 g) pasada a 100 g.
export function per100From(values, portionGrams) {
  return Object.fromEntries(KEYS.map((k) => [k, Math.round((values[k] * 100 * 100) / portionGrams) / 100]));
}

// Cambio de peso por semana, en % del peso: recta de mínimos cuadrados sobre los pesos de los últimos
// 28 días que sean posteriores al último ajuste. Hacen falta 3 pesos que cubran al menos 14 días.
export function weeklyRate(weights, since, now = new Date()) {
  const today = dayNumber(localDate(now));
  const after = since ? dayNumber(localDate(new Date(since))) : -Infinity;
  const points = weights
    .map((x) => ({ day: dayNumber(x.date), kg: x.kg }))
    .filter((x) => x.day > after && today - x.day <= 28);
  if (points.length < 3) return null;
  const days = points.map((x) => x.day);
  if (Math.max(...days) - Math.min(...days) < 14) return null;
  const n = points.length;
  const mx = days.reduce((a, b) => a + b, 0) / n;
  const my = points.reduce((a, x) => a + x.kg, 0) / n;
  const slope = points.reduce((a, x) => a + (x.day - mx) * (x.kg - my), 0)
    / points.reduce((a, x) => a + (x.day - mx) ** 2, 0);
  return (slope * 7 * 100) / my;
}

// Lo esperado, en % del peso por semana.
export const EXPECTED = {
  gain: { slow: [0.1, 0.3], normal: [0.2, 0.5], fast: [0.4, 0.8] },
  cut: { slow: [-0.5, -0.2], normal: [-0.8, -0.4], fast: [-1.0, -0.6] },
  keep: [-0.25, 0.25],
};
const STEP = 150;

export function expectedRange(profile) {
  return profile.goal === 'keep' ? EXPECTED.keep : EXPECTED[profile.goal][profile.pace];
}

// Si el peso no acompaña al objetivo, propone subir o bajar 150 kcal. No vuelve a proponer con los
// mismos pesos después de aplicar un ajuste o de "Ahora no".
export function suggestion(nutrition, now = new Date()) {
  const { profile, weights } = nutrition;
  if (!profile || !weights.length) return null;
  const last = weights.reduce((a, x) => (x.date > a ? x.date : a), '');
  if (nutrition.dismissedAt && localDate(new Date(nutrition.dismissedAt)) >= last) return null;
  const rate = weeklyRate(weights, nutrition.adjustedAt, now);
  if (rate === null) return null;
  const range = expectedRange(profile);
  if (rate < range[0]) return { change: STEP, rate, range };
  if (rate > range[1]) return { change: -STEP, rate, range };
  return null;
}

export function latestWeight(nutrition) {
  if (!nutrition.weights.length) return null;
  return nutrition.weights.reduce((a, x) => (x.date > a.date ? x : a)).kg;
}

// Pide pesarse a los 7 días del último peso; "Ahora no" lo esconde hasta el día siguiente.
export function weighInDue(nutrition, now = new Date()) {
  if (!nutrition.profile) return false;
  const today = localDate(now);
  if (nutrition.weighLaterOn === today) return false;
  if (!nutrition.weights.length) return true;
  const last = nutrition.weights.reduce((a, x) => (x.date > a ? x.date : a), '');
  return dayNumber(today) - dayNumber(last) >= 7;
}
