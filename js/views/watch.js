// Gasto del Apple Watch: tarjeta en Comida y pasos para armar el atajo «Gym Watch» en Ajustes.
// Una web app no puede leer Salud: el atajo lee el gasto y lo copia; acá se pega.
import { parseWatch } from '../watch.js';
import { estimatedSpend, goalFor, latestWeight } from '../nutrition.js';
import { useWatch, stopWatch } from '../store.js';
import { icon, haptic, toast, confirmSheet, promptSheet } from '../ui.js';
import { openPanel } from './panel.js';

const SHORTCUT = 'shortcuts://run-shortcut?name=Gym%20Watch';
const fmt = (n) => Math.round(n).toLocaleString('es-AR');
const dayMonth = (iso) => new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' });
let waiting = false; // se abrió el atajo: «Pegar» pasa a ser el botón principal

const ERRORS = {
  format: () => 'No encontré los datos del atajo. Volvé a tocar Traer del Watch.',
  days: (r) => `El Watch tiene ${r.days} ${r.days === 1 ? 'día' : 'días'} de datos. Hacen falta al menos 7.`,
  range: () => 'Ese número no parece bien. Revisá el atajo.',
};

export function watchLine(nutrition) {
  const w = nutrition.watch;
  return w ? `Usás el gasto del Watch: ${fmt(w.kcal)} kcal por día (${w.days} días, al ${dayMonth(w.at)}).` : null;
}

// «Pegar» está siempre: si iOS cierra la app mientras corre el atajo, al volver se pega igual.
export function watchCard(nutrition) {
  const line = watchLine(nutrition);
  const text = waiting ? 'Cuando el atajo termine, volvé acá y tocá Pegar.'
    : line ?? 'Con tu Apple Watch, el objetivo puede usar lo que gastás de verdad. Primero armá el atajo en Ajustes → Apple Watch.';
  const run = `<button class="${waiting || line ? '' : 'primary'}" data-watch-run>${line ? 'Actualizar' : 'Traer del Watch'}</button>`;
  const paste = `<button class="${waiting ? 'primary' : ''}" data-watch-paste>Pegar lo del Watch</button>`;
  return `<div class="fd-card"><b>Gasto del Apple Watch</b>
    <p>${text}</p>
    <div class="fd-card-actions">${waiting ? paste + run : run + paste}</div></div>`;
}

async function readClipboard() {
  try {
    if (navigator.clipboard?.readText) return await navigator.clipboard.readText();
  } catch { /* sin permiso: se pega a mano */ }
  return promptSheet({ title: 'Pegá lo que copió el atajo', action: 'Listo', placeholder: 'gym-watch activa=… reposo=… dias=…' });
}

async function paste(ctx, rerender) {
  const text = await readClipboard();
  if (text === null) return;
  const result = parseWatch(text);
  if (result.error) { toast(ERRORS[result.error](result), 'error'); return; }

  const n = ctx.state.nutrition;
  const weight = latestWeight(n);
  const before = goalFor(n, weight).kcal;
  const after = goalFor({ ...n, watch: result, adjustment: n.watch ? n.adjustment : 0 }, weight).kcal;
  const now = n.watch ? `Hasta ahora usabas ${fmt(n.watch.kcal)} del Watch.` : `Hoy estimamos ${fmt(estimatedSpend(n.profile, weight))}.`;
  const ok = await confirmSheet({
    title: `Según el Watch gastás ${fmt(result.kcal)} kcal por día (${result.days} días).`,
    message: `${now} Tu objetivo pasa de ${fmt(before)} a ${fmt(after)} kcal.`,
    action: 'Usar el del Watch',
    tone: 'primary',
  });
  if (!ok) return;
  useWatch(ctx.state, result, new Date());
  ctx.save();
  haptic();
  waiting = false;
  toast(`Listo: ${fmt(after)} kcal por día`);
  rerender();
}

export function bindWatchCard(root, ctx, rerender) {
  root.querySelectorAll('[data-watch-run]').forEach((b) => b.addEventListener('click', () => {
    waiting = true;
    rerender();
    location.href = SHORTCUT;
  }));
  root.querySelector('[data-watch-paste]')?.addEventListener('click', () => paste(ctx, rerender));
}

export function openWatchSetup(ctx, { onDone } = {}) {
  const panel = openPanel({ onClose: onDone });
  const render = () => {
    const line = watchLine(ctx.state.nutrition);
    panel.root.innerHTML = `<div class="pn-top">
        <button class="close" aria-label="Cerrar">${icon.close}</button>
      </div>
      <div class="pn-body pn-scroll">
        <h1 class="title">Apple Watch</h1>
        <p class="note">Con tu gasto real según el Watch, el objetivo de calorías arranca más cerca. Hace falta un atajo de iPhone que lee Salud y copia los números; se arma una sola vez.</p>
        ${line ? `<p class="note">${line}</p>` : ''}
        <h2 class="section-title">Armar el atajo</h2>
        <ol class="steps">
          <li>En la app <b>Atajos</b>, tocá <b>+</b> y llamalo <b>Gym Watch</b>, con ese nombre exacto.</li>
          <li><b>Buscar muestras de salud</b>: tipo <b>Energía en reposo</b>, fecha de inicio <b>en los últimos 15 días</b>, <b>Agrupar por: Día</b>, ordenar por <b>Fecha de inicio</b>, <b>Más reciente primero</b>.</li>
          <li><b>Obtener elementos de la lista</b>: <b>Elementos en el rango</b> del <b>2</b> al <b>15</b> (deja afuera hoy, que no terminó).</li>
          <li><b>Calcular estadísticas</b>: <b>Suma</b>. Después, <b>Redondear número</b>.</li>
          <li><b>Contar</b> los elementos del paso 3: son los días.</li>
          <li>Repetí los pasos 2 a 4 con <b>Energía activa</b>.</li>
          <li><b>Texto</b>: <b>gym-watch activa=</b>[suma activa] <b>reposo=</b>[suma en reposo] <b>dias=</b>[días], con las variables de cada paso.</li>
          <li><b>Copiar al portapapeles</b> el texto.</li>
        </ol>
        <p class="note">La primera vez, Atajos pide permiso para leer Salud: tocá Permitir. Después, en Comida tocá <b>Traer del Watch</b>, esperá que termine el atajo, volvé con la flecha de arriba a la izquierda y tocá <b>Pegar lo del Watch</b>.</p>
        ${line ? '<button class="save" data-stop>Volver a la estimación</button>' : ''}
      </div>`;
    panel.root.querySelector('.close').addEventListener('click', panel.close);
    panel.root.querySelector('[data-stop]')?.addEventListener('click', async () => {
      const ok = await confirmSheet({
        title: '¿Volver a la estimación?',
        message: 'El objetivo vuelve a calcularse con tu estudio, con el ajuste semanal que tenías antes del Watch.',
        action: 'Volver a la estimación',
      });
      if (!ok) return;
      stopWatch(ctx.state, new Date());
      ctx.save();
      haptic();
      toast('Listo: el objetivo usa la estimación');
      panel.close();
    });
  };
  render();
}
