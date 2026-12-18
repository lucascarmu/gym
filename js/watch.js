// Lee lo que copia el atajo «Gym Watch»: `gym-watch activa=N reposo=N dias=N` (kcal de los últimos
// días completos, sumadas). Devuelve el gasto diario promedio o por qué no sirve.

const MIN_DAYS = 7;
const MIN_KCAL = 1200;
const MAX_KCAL = 6000;

// El iPhone en español puede escribir 8.512, 8,512 o 8 512: se quedan solo los dígitos.
function number(text, key) {
  const match = text.match(new RegExp(`${key}\\s*=\\s*(\\d[\\d.,\\s\\u00a0\\u202f]*)`, 'i'));
  return match ? Number(match[1].replace(/\D/g, '')) : null;
}

export function parseWatch(text) {
  const source = String(text ?? '');
  if (!/gym-watch/i.test(source)) return { error: 'format' };
  const active = number(source, 'activa');
  const resting = number(source, 'reposo');
  const days = number(source, 'd[ií]as');
  if (active === null || resting === null || days === null) return { error: 'format' };
  if (days < MIN_DAYS) return { error: 'days', days };
  const kcal = Math.round((active + resting) / days);
  if (kcal < MIN_KCAL || kcal > MAX_KCAL) return { error: 'range', kcal };
  return { kcal, days };
}
