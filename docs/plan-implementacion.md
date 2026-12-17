# App de pesos — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PWA instalable en iPhone para registrar series del gimnasio deslizando, con historial y gráficos de progreso.

**Architecture:** Sitio estático sin compilación. La lógica pura (parseo de la nota, sugerencias, récords, series para gráficos) vive en `js/logic.js` y se testea con `node --test`. El estado se guarda como un JSON en `localStorage` vía `js/store.js`. Cada pantalla es un módulo que pinta HTML con template strings y usa delegación de eventos.

**Tech Stack:** HTML, CSS, JS (ES modules), Service Worker, Web App Manifest, `node --test`, `rsvg-convert` para íconos.

**Spec:** `docs/diseno.md`

## Global Constraints
- Sin dependencias externas ni CDN: todo funciona offline.
- Textos en español rioplatense ("Deslizá", "Guardá").
- Diseñado para 393×852 (iPhone 15 Pro), respetando `env(safe-area-inset-*)`.
- Objetivos táctiles ≥ 44 px; un solo botón grande por pantalla de ejercicio.
- Todo cambio de datos se guarda al instante (`save(state)` tras cada mutación).
- Rutas relativas (la app vive en `/gym/`, no en la raíz).

## Review Focus
1. Cerrar la app a mitad del entrenamiento → al volver, la sesión sigue abierta con sus series (test en store: `openSessionFor`).
2. Ejercicio sin peso (elevación de cadera) → muestra solo reps; récord y gráfico usan reps (tests en logic).
3. Peso que no cae en el paso de la regla (12 kg con paso 2,5) → se redondea al paso más cercano sin romper el picker (`snapToStep`).
4. Restaurar una copia inválida o de otra app → mensaje de error, los datos actuales no se tocan (`importJSON` lanza).
5. Primera vez que se hace un ejercicio → no hay "vez pasada", se sugiere un valor razonable y no se marca récord.

---

## Modelo de datos

```js
state = {
  version: 1,
  days: [{ id, name, exerciseIds: [id] }],
  exercises: { [id]: { id, name, step: 2.5, bodyweight: false } },
  sessions: [{ id, dayId, startedAt: ISO, finishedAt: ISO|null, imported?: true,
               sets: [{ exerciseId, reps, weight /* null si bodyweight */, at: ISO }] }]
}
```

## Estructura de archivos

```
gym-app/
  index.html            shell: <main id="view">, barra de pestañas, <div id="overlay">
  manifest.webmanifest
  sw.js                 caché offline
  css/app.css
  js/logic.js           funciones puras
  js/seed.js            texto de la nota + buildSeed(now)
  js/store.js           load/save/export/import/sesiones
  js/picker.js          regla horizontal deslizante
  js/chart.js           gráfico SVG de línea + sparkline
  js/ui.js              helpers: h(), toast(), haptic(), confirmSheet()
  js/views/home.js, workout.js, progress.js, settings.js
  js/app.js             router por pestañas, arranque, registro del SW
  icons/icon.svg, icon-180.png, icon-512.png
  tests/logic.test.js, tests/store.test.js
  package.json          {"type":"module","scripts":{"test":"node --test tests/"}}
```

---

### Task 1: Lógica pura

**Files:** Create `js/logic.js`, `tests/logic.test.js`, `package.json`

**Interfaces — Produces:**
- `parseSetsText(text: string) -> {reps:number, weight:number|null}[]`
- `parseNote(text: string) -> {exercises: {name, sets}[]}[]` (un bloque por cada sección entre líneas `———`; las secciones vacías se ignoran)
- `snapToStep(value: number, step: number) -> number`
- `previousSets(state, exerciseId, excludeSessionId?) -> set[]` (de la sesión más reciente, distinta de la excluida, que tenga ese ejercicio)
- `suggestNext(prevSets, todaySets, exercise) -> {weight, reps}`
- `bestSet(sets, bodyweight) -> set|null`
- `isRecord(state, exerciseId, set, sessionId) -> boolean`
- `progressSeries(state, exerciseId) -> {date, value, reps, sessionId}[]` (orden cronológico)
- `formatSets(sets) -> string` y `formatWeight(n) -> string` ("42,5")
- `relativeDay(iso, now) -> string`
- `sessionStats(state, session) -> {sets, volume, records}`

- [ ] **Step 1: Tests que fallan** — en `tests/logic.test.js`:
  - `parseSetsText("6*100/6*90/6*90")` → `[{reps:6,weight:100},{reps:6,weight:90},{reps:6,weight:90}]`
  - `parseSetsText("6*45/ 8*40/5*40")` → 3 series (espacio tolerado); `parseSetsText("6*50/4*50/8*40/")` → 3 series (barra final)
  - `parseSetsText("12/9/")` → `[{reps:12,weight:null},{reps:9,weight:null}]`
  - `parseNote(nota de Lucas)` → 3 bloques con 8, 6 y 5 ejercicios; `Deadlift` (sin guion) → 3 series; `Hombro posterior manc` → `[13×20, 12×20]`
  - `snapToStep(12, 2.5) === 12.5`; `snapToStep(41, 2.5) === 40`; `snapToStep(12, 1) === 12`
  - `suggestNext([6×100, 6×90, 6×90], [], ex)` → `{weight:100,reps:6}`; con 1 serie hecha hoy → `{weight:90,reps:6}`; con 3 hechas → repite la última de hoy; sin historial y sin hoy → `{weight:20,reps:8}` (bodyweight: `{weight:null,reps:10}`)
  - `bestSet([6×90, 4×100, 2×100])` → `4×100`; bodyweight `[12, 9]` → `12`
  - `isRecord`: sin historial previo → `false`; 6×105 tras máximo 100 → `true`; 7×100 tras 6×100 → `true`; 6×100 tras 6×100 → `false`; bodyweight 13 tras 12 → `true`
  - `progressSeries`: 2 sesiones → valores `[90, 100]` en orden de fecha; bodyweight usa reps
  - `formatSets([6×100, 6×42.5])` → `"6×100 · 6×42,5"`; bodyweight → `"12 · 9"`
  - `relativeDay`: mismo día → `"hoy"`, 1 día → `"ayer"`, 3 → `"hace 3 días"`, 14 → `"hace 2 semanas"`
- [ ] **Step 2:** `npm test` → FAIL (módulo inexistente)
- [ ] **Step 3:** Implementar `js/logic.js`. Parseo de línea: `/^(.+?)\s*[—–-]?\s*(\d[\d*x×.,\/\s]*)$/`.
- [ ] **Step 4:** `npm test` → todos PASS

### Task 2: Datos iniciales y almacenamiento

**Files:** Create `js/seed.js`, `js/store.js`, `tests/store.test.js`

**Interfaces — Consumes:** `parseNote`. **Produces:**
- `NOTE_TEXT` (la nota tal cual), `buildSeed(now: Date) -> state` — días "Pecho · Hombro · Tríceps", "Piernas", "Espalda · Bíceps"; nombres con tildes corregidas; `step` = 2.5 salvo que algún peso no sea múltiplo de 2,5 → 1; `bodyweight` si ninguna serie tiene peso; una sesión `imported:true, finishedAt` por día con fecha `now`.
- `load(storage) -> state` (seed si vacío), `save(state, storage)`
- `exportJSON(state) -> string`, `importJSON(text) -> state` (lanza `Error` si falta `version`, `days`, `exercises` o `sessions`)
- `openSessionFor(state, dayId, now) -> session|null` (sin `finishedAt` y `startedAt` dentro de 12 h)
- `addSet(state, dayId, set, now) -> {session, record:boolean}` (crea la sesión si no hay abierta)
- `removeSet(state, sessionId, index)`, `finishSession(state, sessionId, now)` (borra la sesión si quedó vacía)
- `uid() -> string`

- [ ] **Step 1: Tests que fallan** — storage falso `{getItem,setItem}`:
  - `load` con storage vacío → 3 días, 19 ejercicios, 3 sesiones importadas; "Curl bíceps" y "Bíceps Scott" con `step:1`; "Elevación de cadera" `bodyweight:true`
  - `save` + `load` devuelven el mismo estado
  - `importJSON("{}")` lanza; `importJSON(exportJSON(s))` deep-equal a `s`
  - `addSet` dos veces → una sola sesión con 2 series; `openSessionFor` 13 h después → `null`
  - `finishSession` de una sesión sin series → la sesión desaparece
- [ ] **Step 2:** `npm test` → FAIL
- [ ] **Step 3:** Implementar `seed.js` y `store.js`. Clave de storage: `"gym.v1"`.
- [ ] **Step 4:** `npm test` → PASS

### Task 3: Shell, inicio y modo entrenamiento

**Files:** Create `index.html`, `css/app.css`, `js/ui.js`, `js/picker.js`, `js/app.js`, `js/views/home.js`, `js/views/workout.js`

**Interfaces — Consumes:** store y logic. **Produces:**
- `createPicker({values:number[], value, step, variant:'ruler'|'numbers', format, onChange}) -> {el, setValue(v)}` — contenedor con `overflow-x:auto; scroll-snap-type:x mandatory`, padding lateral 50 %, cada valor un ítem con `scroll-snap-align:center`; el índice se calcula con `Math.round(scrollLeft / itemWidth)` dentro de `requestAnimationFrame`.
- `renderHome(root, ctx)`, `openWorkout(dayId, ctx)`; `ctx = {state, save(), go(tab)}`
- `haptic()` — truco iOS 18: `<label>` con `<input type=checkbox switch>` oculto, `label.click()` dentro del gesto.

Comportamiento:
- Inicio: título "Entrenar", tarjetas grandes por día (nombre, cantidad de ejercicios, `relativeDay` de la última sesión, "En curso · N series" si hay una abierta). Tocar → `openWorkout`.
- Entrenamiento: overlay de pantalla completa con `scroll-snap-type:y mandatory`; una diapositiva por ejercicio más una final "Terminar". Cada diapositiva: nombre, "La vez pasada" (chips), "Hoy" (chips; tocar uno → confirmar borrar), "Serie N", número grande de peso + regla, número grande de reps + tira de números, botón "Guardar serie N" a lo ancho. Valores precargados con `suggestNext`. Al guardar: `haptic()`, chip nuevo animado, siguiente sugerencia, y "🏆 ¡Récord!" si `record`. Pista "Deslizá ↑ para el siguiente" debajo del botón. Barra de progreso arriba con un segmento por ejercicio (lleno si tiene series hoy). Botón × arriba a la izquierda sale sin cerrar la sesión.
- Diapositiva final: resumen (`sessionStats`) y botón "Terminar entrenamiento" → `finishSession`, toast, volver al inicio.
- Valores de la regla: de 0 a `max(100, ceil(maxHistórico × 1.5))` según `step`; reps de 1 a 40. Etiquetas en la regla cada 10 kg (paso 2,5 o 5) o cada 5 kg (paso 1).

- [ ] **Step 1:** Implementar los archivos.
- [ ] **Step 2:** Servir con `python3 -m http.server` y abrir en el panel del navegador a 393×852. Verificar: inicio muestra 3 tarjetas; en "Pecho · Hombro · Tríceps" la primera diapositiva dice "Press plano", "La vez pasada 6×100 · 6×90 · 6×90", sugerencia 100 kg / 6 reps; deslizar la regla cambia el número; guardar agrega el chip y sugiere 90 / 6; recargar la página y volver al día → la serie sigue ahí.

### Task 4: Progreso

**Files:** Create `js/chart.js`, `js/views/progress.js`

**Interfaces — Consumes:** `progressSeries`, `bestSet`, `formatSets`. **Produces:** `lineChart(points:{x:Date,y:number}[], {height, unit}) -> svgString`, `sparkline(values:number[]) -> svgString`, `renderProgress(root, ctx)`.

- Lista agrupada por día: nombre, mejor marca ("100 kg × 6"), sparkline, insignia de diferencia contra la primera sesión ("+10 kg", verde; "=" gris).
- Detalle (pantalla con ← volver): gráfico grande, récord, e historial por sesión (fecha + `formatSets`) del más nuevo al más viejo.
- Con una sola sesión: punto único y texto "Entrená unas semanas para ver tu curva".

- [ ] **Step 1:** Implementar. **Step 2:** En el navegador: tras guardar una serie de prueba, Progreso → Press plano muestra 2 puntos y el historial con 2 filas.

### Task 5: Ajustes

**Files:** Create `js/views/settings.js`

**Produces:** `renderSettings(root, ctx)`.
- Rutina: lista de días → editar día (renombrar, agregar ejercicio, renombrar ejercicio, subir/bajar, "sin peso", paso 1 / 2,5 / 5, borrar con confirmación). Agregar y borrar días. Borrar un ejercicio de un día no borra su historial.
- Copia: "Guardar copia" (`navigator.share` con archivo `gym-AAAA-MM-DD.json`; si no hay, descarga) y "Restaurar copia" (input file → confirmar → `importJSON`; error visible si falla).
- Instalación: instrucciones si `!navigator.standalone`. Estadísticas: entrenamientos y series guardadas. `navigator.storage.persist()` al arrancar.

- [ ] **Step 1:** Implementar. **Step 2:** En el navegador: renombrar un ejercicio se refleja en Entrenar; exportar y restaurar el mismo archivo deja todo igual; restaurar `{}` muestra error y no cambia nada.

### Task 6: Offline, ícono e instalación

**Files:** Create `sw.js`, `manifest.webmanifest`, `icons/*`; Modify `index.html`, `js/app.js`

- `sw.js`: caché `gym-v1` con todos los archivos; responde desde caché y actualiza en segundo plano; `activate` borra cachés viejas.
- Manifest: `name` "Gym", `display` "standalone", `start_url` "./", `background_color`/`theme_color` del tema.
- `index.html`: `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` "black-translucent", `apple-touch-icon` 180 px, `viewport-fit=cover`.
- Íconos: `rsvg-convert -w 180` y `-w 512` desde `icons/icon.svg`.

- [ ] **Step 1:** Implementar. **Step 2:** En el navegador: el SW queda activo; con el servidor apagado, recargar sigue mostrando la app.
