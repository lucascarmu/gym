# Gasto del Apple Watch — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El objetivo de calorías puede usar el gasto diario promedio que mide el Apple Watch, traído con un atajo de iPhone por el portapapeles.

**Architecture:** Cuentas puras nuevas en `js/watch.js` (leer el texto del atajo) y un parámetro opcional de gasto en `targets`. El estado guarda `nutrition.watch` y el ajuste anterior; la pantalla suma una tarjeta en Comida y una pantalla de pasos en Ajustes (`js/views/watch.js`).

**Tech Stack:** JavaScript con módulos ES, sin compilar; tests con `node --test`; PWA servida por GitHub Pages.

**Spec:** `docs/diseno-watch.md`

## Global Constraints

- Textos en castellano rioplatense, como el resto de la app («Tocá», «Volvé»).
- Formato del portapapeles: `gym-watch activa=N reposo=N dias=N`, N enteros; se ignoran `.` `,` y espacios dentro de N; sin distinguir mayúsculas; `dias` también como `días`.
- Gasto del Watch = round((activa + reposo) / dias). Mínimo 7 días. Válido entre 1.200 y 6.000 kcal.
- Nombre del atajo: `Gym Watch`; se abre con `shortcuts://run-shortcut?name=Gym%20Watch`.
- Todo módulo nuevo va en `FILES` de `sw.js` (lo exige `tests/offline.test.js`).
- Sin dependencias nuevas.
- No tocar `tools/alimentos.mjs` (tiene un cambio sin guardar que no es de este trabajo).

## Review Focus

- Números con separador de miles del iPhone en español (`8.512`, `8,512`, `8 512`, espacio fino) → 8512. Test en Task 1.
- Texto del portapapeles con saltos de línea, mayúsculas o «días» con tilde → se lee igual. Test en Task 1.
- Traer del Watch dos veces y después volver a la estimación → recupera el ajuste de antes del Watch, no 0 ni el del medio. Test en Task 2.
- Copia de seguridad de antes de esto (sin `watch`) → carga con `watch: null` y el objetivo de siempre. Test en Task 2.
- iOS sin permiso para leer el portapapeles (o sin `navigator.clipboard`) → aparece un campo para pegar a mano. Chequeo en Task 3.

---

### Task 1: Cuentas — leer el atajo y gasto en uso

**Files:**
- Create: `js/watch.js`
- Modify: `js/nutrition.js`
- Test: `tests/watch.test.js` (nuevo), `tests/nutrition.test.js`

**Interfaces:**
- Produces:
  - `parseWatch(text: string) → { kcal: number, days: number } | { error: 'format' } | { error: 'days', days: number } | { error: 'range', kcal: number }` en `js/watch.js`.
  - `targets(profile, weightKg, adjustment = 0, spend = null)` en `js/nutrition.js`: si `spend` es un número, reemplaza `restingEnergy × activityFactor`.
  - `estimatedSpend(profile, weightKg) → number` (la estimación de siempre, sin redondear).
  - `goalFor(nutrition, weightKg) → { kcal, protein, carbs, fat }` = `targets(n.profile, weightKg, n.adjustment, n.watch?.kcal ?? null)`.

- [ ] **Step 1: Write the failing tests**

`tests/watch.test.js`:
```js
test('parseWatch reads the shortcut line', () => {
  assert.deepEqual(parseWatch('gym-watch activa=8512 reposo=25200 dias=14'), { kcal: 2408, days: 14 });
});
test('parseWatch ignores thousands separators from a Spanish iPhone', () => {
  for (const n of ['8.512', '8,512', '8 512', '8 512']) {
    assert.deepEqual(parseWatch(`gym-watch activa=${n} reposo=25.200 dias=14`), { kcal: 2408, days: 14 });
  }
});
test('parseWatch accepts capitals, accents and extra lines', () => {
  assert.deepEqual(parseWatch('\nGym-Watch Activa=7000 Reposo=21000 Días=14\n'), { kcal: 2000, days: 14 });
});
test('parseWatch rejects text that is not from the shortcut', () => {
  assert.deepEqual(parseWatch('hola'), { error: 'format' });
  assert.deepEqual(parseWatch('gym-watch activa=100 dias=14'), { error: 'format' });
  assert.deepEqual(parseWatch(''), { error: 'format' });
});
test('parseWatch needs at least 7 days', () => {
  assert.deepEqual(parseWatch('gym-watch activa=3000 reposo=10000 dias=6'), { error: 'days', days: 6 });
  assert.deepEqual(parseWatch('gym-watch activa=3000 reposo=10000 dias=0'), { error: 'days', days: 0 });
});
test('parseWatch rejects averages outside 1.200–6.000 kcal', () => {
  assert.deepEqual(parseWatch('gym-watch activa=0 reposo=8000 dias=7'), { error: 'range', kcal: 1143 });
  assert.deepEqual(parseWatch('gym-watch activa=30000 reposo=13000 dias=7'), { error: 'range', kcal: 6143 });
  assert.deepEqual(parseWatch('gym-watch activa=0 reposo=8400 dias=7'), { kcal: 1200, days: 7 });
});
```

En `tests/nutrition.test.js` (usa `lucas` de ese archivo):
```js
test('targets uses a measured spend instead of the estimate', () => {
  assert.equal(targets(lucas, 80, 0, 2500).kcal, 2000);      // 2500 × 0,8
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
```

- [ ] **Step 2: Run to verify they fail**

Run: `npm test`
Expected: FAIL — `parseWatch`, `goalFor`, `estimatedSpend` no existen.

- [ ] **Step 3: Implement**

`parseWatch` en `js/watch.js`: buscar `gym-watch` (sin mayúsculas) y los tres pares `clave=número`; el número es la tira de dígitos y separadores (`[\d.,\s  ]+`) a la que se le sacan todos los no-dígitos. Falta algo → `format`. Orden de chequeos: formato, días, rango. `targets`, `estimatedSpend` y `goalFor` en `js/nutrition.js`; `targets` usa `estimatedSpend` cuando `spend` es null.

- [ ] **Step 4: Run to verify they pass**

Run: `npm test`
Expected: PASS, incluidos los tests viejos de `targets`.

- [ ] **Step 5: Commit**

```bash
git add js/watch.js js/nutrition.js tests/watch.test.js tests/nutrition.test.js
git commit -m "Gasto del Watch: leer el atajo y usar el gasto medido"
```

### Task 2: Guardar el gasto del Watch

**Files:**
- Modify: `js/store.js`
- Test: `tests/store.test.js`

**Interfaces:**
- Consumes: el resultado bueno de `parseWatch` (`{ kcal, days }`).
- Produces:
  - `nutrition.watch: { kcal: number, days: number, at: string /* ISO */ } | null` y `nutrition.adjustmentBeforeWatch: number | null`, ambos en `emptyNutrition()` como `null`.
  - `useWatch(state, { kcal, days }, now = new Date())`: si no había Watch, guarda `adjustmentBeforeWatch = adjustment`, pone `adjustment = 0` y `adjustedAt = now`. Siempre: `watch = { kcal, days, at: now.toISOString() }`.
  - `stopWatch(state, now = new Date())`: `adjustment = adjustmentBeforeWatch ?? 0`, `adjustmentBeforeWatch = null`, `watch = null`, `adjustedAt = now`.

- [ ] **Step 1: Write the failing tests**

```js
test('useWatch starts the weekly count again and keeps the old adjustment', () => {
  const state = load(fakeStorage());
  applyAdjustment(state, 300, new Date('2026-12-01T10:00:00'));
  useWatch(state, { kcal: 2600, days: 14 }, new Date('2026-12-18T10:00:00'));
  assert.deepEqual(state.nutrition.watch, { kcal: 2600, days: 14, at: new Date('2026-12-18T10:00:00').toISOString() });
  assert.equal(state.nutrition.adjustment, 0);
  assert.equal(state.nutrition.adjustmentBeforeWatch, 300);
  assert.equal(state.nutrition.adjustedAt, new Date('2026-12-18T10:00:00').toISOString());
});
test('updating the Watch keeps the adjustment learned on top of it', () => {
  const state = load(fakeStorage());
  applyAdjustment(state, 300, new Date('2026-12-01T10:00:00'));
  useWatch(state, { kcal: 2600, days: 14 }, new Date('2026-12-18T10:00:00'));
  applyAdjustment(state, -150, new Date('2026-12-25T10:00:00'));
  useWatch(state, { kcal: 2550, days: 14 }, new Date('2027-01-10T10:00:00'));
  assert.equal(state.nutrition.adjustment, -150);
  assert.equal(state.nutrition.adjustmentBeforeWatch, 300);
  assert.equal(state.nutrition.watch.kcal, 2550);
  stopWatch(state, new Date('2027-01-20T10:00:00'));
  assert.equal(state.nutrition.adjustment, 300);
  assert.equal(state.nutrition.watch, null);
  assert.equal(state.nutrition.adjustmentBeforeWatch, null);
});
test('a backup from before the Watch loads without it', () => {
  const state = load(fakeStorage());
  delete state.nutrition.watch;
  delete state.nutrition.adjustmentBeforeWatch;
  const back = importJSON(exportJSON(state));
  assert.equal(back.nutrition.watch, null);
  assert.equal(back.nutrition.adjustmentBeforeWatch, null);
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npm test`
Expected: FAIL — `useWatch` no existe.

- [ ] **Step 3: Implement `useWatch`, `stopWatch` and the two `emptyNutrition` fields in `js/store.js`**

- [ ] **Step 4: Run to verify they pass**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/store.js tests/store.test.js
git commit -m "Gasto del Watch: guardarlo y volver a la estimación"
```

### Task 3: Pantallas — tarjeta en Comida y pasos en Ajustes

**Files:**
- Create: `js/views/watch.js`
- Modify: `js/views/food.js`, `js/views/settings.js`, `js/views/study.js`, `sw.js`, `css/app.css` (solo si hace falta para la lista de pasos), `README.md`

**Interfaces:**
- Consumes: `parseWatch` (Task 1), `goalFor`, `estimatedSpend`, `targets` (Task 1), `useWatch`, `stopWatch` (Task 2); de `ui.js`: `confirmSheet({ title, message, action, tone: 'primary' })`, `promptSheet`, `toast`, `haptic`; de `panel.js`: `openPanel`.
- Produces (en `js/views/watch.js`):
  - `watchCard(nutrition) → string` (HTML de la tarjeta, clase `fd-card`).
  - `bindWatchCard(root, ctx, rerender: () => void)`.
  - `openWatchSetup(ctx, { onDone })` (pantalla de Ajustes).

- [ ] **Step 1: Tarjeta en Comida**

`watchCard` y `bindWatchCard` según «Qué ve la persona» del diseño, con sus textos exactos. Un `let waiting = false` del módulo: «Traer del Watch»/«Actualizar» lo pone en true y abre `shortcuts://run-shortcut?name=Gym%20Watch` (`location.href`); mientras `waiting`, la tarjeta muestra «Pegar lo del Watch». Pegar: `navigator.clipboard.readText()`; si no existe o falla, `promptSheet({ title: 'Pegá lo que copió el atajo', action: 'Listo' })`. Con el texto: `parseWatch`; error → `toast(texto del diseño, 'error')` y `waiting` sigue en true; bien → `confirmSheet` con el mensaje del diseño (gasto del Watch, la estimación actual —`estimatedSpend` o el Watch anterior si ya está en uso— y el objetivo antes/después calculado con `goalFor` sobre una copia de `nutrition` con el nuevo `watch` y, si cambia de fuente, `adjustment: 0`). Confirmar → `useWatch`, `ctx.save()`, `haptic()`, `waiting = false`, `rerender()`. En `food.js`: la tarjeta va después del botón «Agregar alimento», solo el día de hoy, y `goal` pasa a `goalFor(n, weight)` (también en el toast de `data-apply`).

- [ ] **Step 2: Pasos en Ajustes y objetivo en el estudio**

En `settings.js`, debajo de «Tu estudio», un renglón «Apple Watch» con meta «Usás el gasto del Watch: N kcal por día.» o «Armá el atajo para traer tu gasto.»; abre `openWatchSetup`. Esa pantalla (`openPanel` con botón de cerrar, como el estudio) lista los pasos del atajo de la sección «Para el que lo arma» del diseño, en una `<ol class="steps">`, y si hay Watch muestra «Volver a la estimación» (`confirmSheet` → `stopWatch` → `ctx.save()` → `onDone`). `studyLine` usa `goalFor`. En `study.js`, `result()` usa `targets(profile, answers.weightKg, adjustment, watch?.kcal ?? null)` y, con Watch, la frase del gasto dice «Según tu Apple Watch gastás unas N kcal por día.» en vez de la de reposo + movimiento.

- [ ] **Step 3: Archivos sin internet y README**

Agregar `'js/watch.js'` y `'js/views/watch.js'` a `FILES` en `sw.js`. En `README.md`, una sección «Apple Watch» de 3–4 renglones: para qué sirve y que los pasos del atajo están en Ajustes → Apple Watch.

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS, incluido `every module the app loads is saved for offline use`.

- [ ] **Step 5: Probar en el navegador**

Con la vista previa (`python3 -m http.server 8765`), en la pestaña Comida con un estudio hecho: la tarjeta aparece; «Traer del Watch» cambia a «Pegar lo del Watch» (el link `shortcuts://` no abre nada en la Mac, está bien); pegar a mano `gym-watch activa=8.512 reposo=25.200 dias=14` muestra la hoja con 2.408 kcal y el objetivo nuevo; al confirmar, el disco usa el nuevo objetivo y la tarjeta dice «Usás el gasto del Watch». Pegar `hola` muestra el aviso. En Ajustes, «Apple Watch» muestra los pasos y «Volver a la estimación» devuelve el objetivo de antes. Sin errores en la consola. Captura de la tarjeta.

- [ ] **Step 6: Commit**

```bash
git add js/views/watch.js js/views/food.js js/views/settings.js js/views/study.js sw.js README.md css/app.css
git commit -m "Gasto del Watch: tarjeta en Comida y pasos del atajo en Ajustes"
```

### Task 4: Probar en el iPhone (con Lucas)

Solo cuando Lucas diga «publicala»: subir `VERSION` en `sw.js`, `git merge --ff-only` a `main`, `git push origin main`.

- [ ] **Step 1:** Lucas arma el atajo con los pasos de Ajustes y lo corre desde la app. Confirmar: el link abre Atajos desde la app instalada, la flecha de iOS vuelve a la app, «Pegar» lee el texto.
- [ ] **Step 2:** Si alguna acción o filtro de Atajos se llama distinto, corregir los pasos en `js/views/watch.js` (el texto copiado no cambia) y volver a publicar.
