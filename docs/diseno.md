# Diseño: app de registro de pesos (gimnasio)

Fecha: 2026-12-17 · Estado: aprobado por Lucas

## Intención
Reemplazar la nota del bloc donde Lucas anota sus series (`6*100/6*90/6*90`) y que
sobreescribe cada semana. La app tiene que ser igual de rápida de cargar, guardar cada
entrenamiento en vez de pisarlo y mostrar cómo progresa semana a semana. Uso personal,
desde su iPhone 15 Pro, sin depender de la computadora.

## Objetivos
- Cargar cada serie en el momento, apenas termina, con una mano y sin pensar.
- Pocos botones chicos: gestos de deslizar (estilo TikTok/Instagram) en lugar de +/−.
- Historial completo por fecha y gráfico de progreso por ejercicio.
- Arrancar con su rutina actual ya cargada (los 3 días y los últimos pesos de su nota).
- Que se vea atractiva.

## No objetivos (por ahora)
- Contador de calorías (viene después, en la misma app).
- Sincronización en la nube, cuentas, varios usuarios.
- Temporizador de descanso, notificaciones, planes de entrenamiento.

## Anti-objetivos
- Que cargar una serie lleve más tiempo que escribirla en la nota.
- Perder datos (cerrar la app a mitad del entrenamiento no puede borrar nada).

## Restricciones
- Gratis. Sin cuenta de desarrollador de Apple.
- Funciona sin internet en el gimnasio.
- Publicable en GitHub Pages como sitio de proyecto (`lucascarmu.github.io/gym`),
  sin tocar su portfolio. El código es público; los datos quedan solo en el teléfono.

## Enfoques considerados
1. **Web app instalable (PWA)** — elegida. Gratis, se instala desde Safari en la pantalla
   de inicio, funciona offline, datos en el teléfono. Riesgo: si se borra la app se
   pierden los datos → copia de seguridad a un archivo.
2. **App nativa (SwiftUI)** — descartada: con cuenta gratis caduca cada 7 días y hay que
   reinstalarla desde la Mac.
3. **Artifact de Claude con datos guardados** — descartada: depende de la app de Claude.

## Cómo funciona (decidido con Lucas)
- Inicio: sus días como tarjetas grandes, con la fecha de la última vez.
- Modo entrenamiento: un ejercicio por pantalla; **deslizar hacia arriba pasa al
  siguiente** (como TikTok). Cada pantalla muestra lo de la vez anterior.
- Peso y repeticiones vienen precargados con lo que hizo en esa misma serie la vez
  anterior; se ajustan **deslizando** una regla horizontal; un único botón grande
  confirma la serie.
- Cada serie se guarda al instante. Al final, una pantalla de resumen.
- Aviso de récord cuando supera su mejor marca en un ejercicio.
- Progreso: gráfico de la mejor serie de cada sesión a lo largo del tiempo, e historial
  con el mismo formato de su nota (`6×100 · 6×90 · 6×90`).
- Editar días y ejercicios; ejercicios sin peso (solo reps).
- Copia de seguridad: exportar/importar un archivo (iCloud Drive).
- Modo oscuro, números grandes.

## Decisiones mías (Claude), corregibles
- HTML/CSS/JS sin frameworks ni compilación: nada que mantener, carga instantánea.
- Datos en `localStorage` (alcanza para años de entrenamientos) + pedido de
  almacenamiento persistente.
- Regla de peso con paso de 2,5 kg por defecto; 1 kg en ejercicios con mancuernas cuyos
  pesos no son múltiplos de 2,5 (ej.: 12 kg). Configurable por ejercicio.
- Métrica del gráfico: peso máximo de la sesión (reps máximas si el ejercicio no lleva
  peso).
- La nota se importa como una sesión inicial por día, marcada "Importado de tu nota".
- Nombres con tildes corregidas ("Curp Bicep" → "Curl bíceps").
- Navegación inferior con 3 pestañas grandes: Entrenar, Progreso, Ajustes.

## Agregado 2026-12-17: dibujos de ejercicios
- Pictogramas 3D fijos, estilo cartelería (referencia que mandó Lucas): cada ejercicio es una
  escena 3D simple (`js/scenes.js`) que el motor (`js/pictos.js`) fotografía en vista 3/4. Cuerpo
  en tiza, máquina en gris, lo que se mueve (disco, cable, mancuerna, rodillo) en el color del día.
  La animación se probó y se sacó a pedido de Lucas: un dibujo quieto es más simple.
- La persona tiene las mismas medidas en todos los ejercicios. Para ejercicios a un brazo, la pose
  trae ese brazo aparte (`left` / `right`).
- Cómo se dibuja (cambiado el 2026-12-17 porque Lucas pidió que las líneas tengan el mismo grosor
  en toda la figura): el motor "fotografía" la escena punto por punto, como un render 3D, y anota
  qué pieza se ve en cada punto y a qué distancia está. Donde lo que se ve salta más de 5 cm en
  distancia (el brazo de atrás contra el torso, el cuerpo contra el banco) pone una línea del color
  del fondo, siempre del mismo grosor, sobre la pieza de atrás. Donde las piezas se tocan (hombro,
  codo, rodilla, la espalda en el banco, la mano en la barra) no hay salto y la silueta queda unida;
  la línea termina con punta redonda donde el salto se acaba, en vez de afinarse. La regla solo mira
  la geometría 3D, así que sirve para cualquier pose o aparato nuevo.
- Todos los dibujos se encuadran en el mismo marco (330 × 200), así la línea mide lo mismo en todos.
- Los discos llevan su aro grabado (una línea del mismo grosor sobre la cara que mira a la cámara).
- Se borran los restos sueltos: pedacitos mucho más finos que la pieza a la que pertenecen, que
  quedan cuando una línea corta una pieza casi tapada.
- Los dibujos se calculan una vez en la computadora (`npm run dibujos`, que escribe
  `js/dibujos.js`); el celular solo carga el resultado. Un test avisa si `js/pictos.js`,
  `js/scenes.js` o `tools/dibujos.mjs` cambiaron y no se volvieron a generar.
- En los dos press de banco la cabeza va apenas levantada, mirando la barra: con la cabeza apoyada,
  el pecho la tapaba casi entera desde esta cámara. El curl se mira desde el lado del brazo que
  trabaja.
- Todos los ejercicios de la nota tienen dibujo. Descripciones de Lucas (2026-12-17): hombro polea =
  lateral en polea baja; tríceps uni = polea baja, sentado en un banco, tirando hacia arriba;
  tríceps polea = hacia abajo con barra; press militar uni = máquina, un brazo; sillón isquios =
  sentado; elevación de cadera = piernas colgado de una barra; remo uni = polea baja sentado;
  curl bíceps = sentado en un banco, un brazo; hombro posterior = pecho apoyado en banco inclinado,
  codos hacia los costados. "Plano salida" usa el dibujo del press plano.
- Un ejercicio guardado sin dibujo recibe el que corresponde a su nombre cuando ese dibujo existe;
  uno nuevo con un nombre conocido lo recibe al agregarlo.
- `docs/galeria.html` muestra todos los dibujos juntos; `docs/dibujos.png`, la lámina;
  `docs/dibujos-antes-ahora.png`, la comparación con el método anterior.
- "Agregar ejercicio" ofrece volver a agregar los que se quitaron (conservan historial).

## Agregado 2026-12-17: conteo de calorías
Diseño aparte en `docs/diseno-calorias.md`; plan en `docs/plan-calorias.md`.

## Agregado 2026-12-17: progreso en fuerza y en peso con reps
- Pedido de Lucas: ver progreso también cuando repite el peso y hace más repeticiones, sin perder de
  vista qué peso y cuántas repeticiones hizo.
- Enfoques considerados: solo el peso más alto (lo que había; no muestra las reps de más), kilos
  totales movidos (baja si un día hace una serie menos aunque esté más fuerte) y fuerza estimada.
  Lucas eligió fuerza estimada, con un selector para ver peso y reps (idea suya).
- Fuerza estimada = peso × (1 + reps ÷ 30) (fórmula de Epley; con 1 rep es el peso). Cada día vale
  su mejor serie según esa cuenta.
- En el detalle de un ejercicio, un selector "Fuerza | Peso y reps" arriba del gráfico (no se
  cambia deslizando porque arrastrar sobre el gráfico recorre los días). Empieza en Fuerza y se
  recuerda la última elección en el teléfono. Los números de arriba (récord, cuánto subió) siguen
  la vista elegida.
- "Peso y reps": la línea es el peso más alto del día y cada punto lleva sus repeticiones. Si no
  entran todas, quedan las del primero, el último, los cambios de peso y los récords de reps.
- En las dos vistas, tocar o arrastrar muestra arriba todas las series de ese día.
- El historial marca cuando hizo más repeticiones que nunca con un peso que ya había levantado
  ("+2 reps con 100 kg"; si pasa con varios pesos el mismo día, se muestra el más pesado).
- La lista de Progreso usa la fuerza estimada para la mini línea y el "+".
- Ejercicios sin peso: sin selector, se miden en repeticiones como antes.
