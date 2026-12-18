# Gasto del Apple Watch

Aprobado el 18/12/2026 («Dale»).

## Para qué

El objetivo de calorías sale de una estimación: gasto en reposo × «cuánto te movés» + un poco por
cada día de entrenamiento, y después se corrige de a 150 kcal según el peso de cada semana. El Apple
Watch mide lo que gastás de verdad. Con su promedio, el objetivo arranca más cerca y la corrección
semanal tiene menos para arreglar.

Una web app no puede leer Salud. El puente es un atajo de iPhone (Atajos) que lee Salud y copia los
números. La app los toma del portapapeles.

## Qué ve la persona

- En **Comida**, debajo de «Agregar alimento», una tarjeta **«Gasto del Apple Watch»**:
  - Sin datos todavía: «Con tu Apple Watch, el objetivo puede usar lo que gastás de verdad.» Botón
    **«Traer del Watch»**.
  - Usándolo: «Usás el gasto del Watch: 2.650 kcal por día (14 días, al 12/12).» Botón
    **«Actualizar»**.
- «Traer del Watch» / «Actualizar» abre el atajo **«Gym Watch»**. El atajo copia los números y la
  persona vuelve a la app con la flecha de iOS arriba a la izquierda. La tarjeta pasa a mostrar
  **«Pegar lo del Watch»** (leer el portapapeles necesita un toque; iOS muestra su burbuja «Pegar»).
- Al pegar, una hoja de confirmación: «Según el Watch gastás 2.650 kcal por día (14 días). Hoy
  estimamos 2.480. Tu objetivo pasa de 2.230 a 2.380 kcal.» **«Usar el del Watch»** / «Cancelar».
  Al actualizar con el Watch ya en uso, la misma hoja con los números nuevos.
- Si lo copiado no sirve, un aviso y no cambia nada:
  - no es del atajo: «No encontré los datos del atajo. Volvé a tocar Traer del Watch.»;
  - menos de 7 días: «El Watch tiene N días de datos. Hacen falta al menos 7.»;
  - promedio fuera de 1.200–6.000 kcal: «Ese número no parece bien. Revisá el atajo.»
- En **Ajustes → Comida**, debajo de «Tu estudio»:
  - **«Apple Watch»**: abre una pantalla con los pasos para armar el atajo una vez (con el nombre
    exacto «Gym Watch») y, si el Watch está en uso, **«Volver a la estimación»**.
- La línea de «Tu estudio» en Ajustes y el resultado del estudio muestran el objetivo con el gasto que
  esté en uso.

## Reglas

- **Gasto en uso:** si hay gasto del Watch guardado, el gasto diario es ese número; si no, la
  estimación de siempre. El objetivo (cambio según objetivo/ritmo, ajuste semanal, proteína, grasas,
  carbos) se calcula igual sobre el gasto en uso.
- **Gasto del Watch** = (energía activa + energía en reposo de los días con datos) ÷ cantidad de días,
  sobre los últimos 14 días completos (sin hoy). Se guarda `{ kcal, days, at }`.
- **Ajuste semanal al cambiar de fuente:** el ajuste acumulado corregía el error de la estimación, no
  aplica al número medido. Al pasar de la estimación al Watch, el ajuste vuelve a 0 (se guarda el
  anterior) y la cuenta semanal arranca de nuevo desde ese día. Al «Volver a la estimación», se
  recupera el ajuste guardado y la cuenta también arranca de nuevo.
  Al **actualizar** con el Watch ya en uso, el ajuste se mantiene: corrige lo que el Watch exagera o
  se queda corto.
- **Formato del portapapeles:** una línea `gym-watch activa=N reposo=N dias=N`, con N enteros. La app
  ignora separadores de miles (`8.512` o `8,512`) y espacios, y no distingue mayúsculas. Se asume
  kcal.
- Rehacer el estudio no borra el gasto del Watch.
- La copia de seguridad incluye el gasto del Watch (va dentro de `nutrition`).

## Enfoques considerados

- **Promedio del Watch en lugar de la estimación (elegido):** usa lo medido sin contar el gimnasio dos
  veces.
- Sumar cada día las calorías activas del Watch al objetivo: contaría dos veces el entrenamiento (ya
  está en el factor de actividad) y el Watch suele inflar las de fuerza.
- App nativa para iPhone y Watch con acceso directo a Salud: lo hace automático, pero hay que rehacer
  la app, usar Xcode y pagar la cuenta de desarrollador.
- Que el atajo abra la app con los datos en la dirección: abriría Safari, que tiene otro
  almacenamiento que la app instalada.

## Fuera de esto (por ahora)

- Traer el peso desde Salud.
- Mandar los entrenamientos a Salud.

## Para el que lo arma

- El atajo, en pasos para Atajos en español (a confirmar en el iPhone de Lucas): buscar muestras de
  salud de Energía activa de los últimos 14 días sin hoy, agrupadas por día → sumar y redondear →
  contar días; lo mismo con Energía en reposo; armar el texto; copiar al portapapeles. Los nombres
  exactos de las acciones y del filtro de fechas se ajustan cuando Lucas lo arme; el texto que copia
  no cambia.
- La app abre el atajo con `shortcuts://run-shortcut?name=Gym%20Watch`. Hay que probar en el iPhone
  que funciona desde la app instalada.
- Si `navigator.clipboard.readText` no está o falla, la hoja ofrece un campo para pegar a mano.
- Los días (`dias`) son los días con Energía en reposo: el Watch la registra todo el día que se usa,
  y la activa puede faltar un día de descanso total.
- Decisiones mías, no habladas: la tarjeta va en Comida y los pasos del atajo en Ajustes; el ajuste
  semanal vuelve a 0 al pasar al Watch y se recupera al volver; los límites de 7 días y
  1.200–6.000 kcal.
