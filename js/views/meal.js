// Comidas guardadas («Desayuno»): se arman una vez y se cargan en el día con un toque. Lo que se cambia
// antes de cargar vale para ese día; «Guardar cambios» lo deja como la nueva versión.
import { mealDraft, draftTotals, amountText } from '../foods.js';
import { saveMeal, removeMeal, logMeal } from '../store.js';
import { esc, icon, haptic, toast, confirmSheet } from '../ui.js';
import { search, weigh } from './food-add.js';

const fmt = (n) => Math.round(n).toLocaleString('es-AR');
const plus = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const sameAs = (items) => JSON.stringify(items.map((x) => [x.food.id, x.grams, x.unit?.count ?? null]));

// Pantalla de una comida dentro del panel de «Agregar alimento». Sin `id`, es una comida nueva.
export function openMeal(ctx, panel, { date, id = null, query = '' }) {
  const { state } = ctx;
  let saved = id ? state.nutrition.meals[id] : null;
  let draft = saved ? mealDraft(state.nutrition, saved) : [];
  let name = saved?.name ?? '';
  const changed = () => Boolean(saved) && (sameAs(draft) !== sameAs(mealDraft(state.nutrition, saved)) || name.trim() !== saved.name);

  // Para elegir o cambiar un alimento se usa la pantalla de siempre; vuelve acá con el resultado.
  const backHere = () => show();
  const addFood = () => search(ctx, panel, date, '', {
    back: backHere,
    done: (item) => { draft.push(item); show(); },
  });
  const editItem = (i) => weigh(ctx, panel, {
    food: draft[i].food, date, item: draft[i],
    pick: { back: backHere, done: (item) => { draft[i] = item; show(); }, remove: () => { draft.splice(i, 1); show(); } },
  });

  function show() {
    const totals = draftTotals(draft);
    panel.root.innerHTML = `<div class="pn-top">
        <button class="close" aria-label="Volver al buscador">${icon.back}</button>
      </div>
      <div class="pn-body pn-scroll fd-meal">
        <input class="field fd-meal-name" name="name" value="${esc(name)}" placeholder="Nombre: Desayuno, Merienda…" autocomplete="off" enterkeyhint="done" aria-label="Nombre de la comida">
        <p class="ex-count">${draft.length
          ? `${fmt(totals.kcal)} kcal · ${fmt(totals.protein)} g de proteína, ${fmt(totals.carbs)} g de carbos y ${fmt(totals.fat)} g de grasas`
          : 'Sumá los alimentos que la forman, con su cantidad.'}</p>
        <div class="rows">
          ${draft.map((x, i) => `<button class="row" data-item="${i}"><span class="row-main"><span class="row-name">${esc(x.food.name)}</span>
            <span class="row-meta">${amountText(x)}</span></span><span class="fd-kcal">${fmt((x.food.kcal * x.grams) / 100)}</span></button>`).join('')}
          <button class="row add" data-add><span class="plus">${plus}</span><span class="row-main"><span class="row-name">Sumar alimento</span></span></button>
        </div>
        ${saved ? '<p class="note">Si cambiás algo, vale solo para esta vez. Para que quede así, guardá los cambios.</p>' : ''}
        <p class="fd-error" data-error role="alert"></p>
        <button class="save" data-log>${saved ? `Cargar ${esc(saved.name)}` : 'Guardar y cargar'}</button>
        ${saved ? `<button class="save quiet" data-keep hidden>Guardar cambios en ${esc(saved.name)}</button>
        <div class="fd-more"><button data-remove class="warn">Borrar comida</button></div>` : ''}
      </div>`;

    const input = panel.root.querySelector('.fd-meal-name');
    const error = panel.root.querySelector('[data-error]');
    const keep = panel.root.querySelector('[data-keep]');
    const refresh = () => { if (keep) keep.hidden = !changed(); };
    refresh();
    input.addEventListener('input', () => { name = input.value; refresh(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });

    const check = () => {
      if (!name.trim()) { error.textContent = 'Poné un nombre, por ejemplo «Desayuno».'; input.focus(); return false; }
      if (!draft.length) { error.textContent = 'Sumá al menos un alimento.'; return false; }
      return true;
    };

    panel.root.querySelector('.close').addEventListener('click', async () => {
      if (!saved && draft.length) {
        const ok = await confirmSheet({ title: '¿Salir sin guardar la comida?', message: 'Se pierden los alimentos que sumaste.', action: 'Salir' });
        if (!ok) return;
      }
      search(ctx, panel, date, query);
    });
    panel.root.querySelectorAll('[data-item]').forEach((b) => b.addEventListener('click', () => editItem(Number(b.dataset.item))));
    panel.root.querySelector('[data-add]').addEventListener('click', addFood);

    panel.root.querySelector('[data-log]').addEventListener('click', () => {
      if (!check()) return;
      const mealName = saved ? saved.name : name.trim();
      if (!saved) id = saveMeal(state, { name: mealName, items: draft });
      logMeal(state, { meal: { id, name: mealName }, items: draft, date }, new Date());
      ctx.save();
      haptic();
      panel.close();
      toast(`${mealName}: ${fmt(draftTotals(draft).kcal)} kcal`);
    });
    keep?.addEventListener('click', () => {
      if (!check()) return;
      saveMeal(state, { id, name: name.trim(), items: draft });
      saved = state.nutrition.meals[id];
      ctx.save();
      haptic();
      toast(`${saved.name} guardado`);
      show();
    });
    panel.root.querySelector('[data-remove]')?.addEventListener('click', async () => {
      const ok = await confirmSheet({ title: `¿Borrar ${saved.name}?`, message: 'Lo que ya cargaste con esta comida no cambia.', action: 'Borrar comida' });
      if (!ok) return;
      removeMeal(state, id);
      ctx.save();
      search(ctx, panel, date, '');
    });
    if (!saved && !name) input.focus();
  }

  show();
}
