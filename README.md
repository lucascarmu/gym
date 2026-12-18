# Gym

App personal para registrar los pesos del gimnasio y contar calorías desde el iPhone. Funciona sin
internet y guarda todo en el teléfono.

## Instalar en el iPhone
1. Abrí https://lucascarmu.github.io/gym/ en **Safari**.
2. Tocá **Compartir** → **Agregar a pantalla de inicio**.
3. Abrila desde el ícono nuevo (desde ahí los datos quedan guardados de forma permanente).

## Comida
La pestaña **Comida** empieza con un estudio de nueve preguntas que calcula calorías y macros por día.
Después se carga lo que se come buscando el alimento y moviendo la regla hasta los gramos de la balanza.
Lo que se come contado (huevos, frutas, rebanadas, cucharadas, scoops) también se carga por unidades;
«Cambiar» guarda cuánto pesa una unidad tuya si no coincide con la tabla.
Los productos de marca se agregan con **Crear alimento**, copiando la etiqueta (por 100 g o por porción).
Lo que se come casi siempre igual (el desayuno, por ejemplo) se arma una vez con **Nueva comida** y después se carga
entera con un toque; las cantidades se pueden cambiar para ese día o guardar como la nueva versión.

La lista de alimentos sale de la tabla pública del USDA (FoodData Central, SR Legacy, dominio público).
Para regenerarla después de cambiar `tools/alimentos-lista.mjs`, bajá el CSV de
https://fdc.nal.usda.gov/download-datasets (archivo `FoodData_Central_sr_legacy_food_csv_2018-04.zip`; usa también sus porciones para el peso de
una unidad),
descomprimilo y corré:
```bash
npm run alimentos -- <carpeta descomprimida>
```

## Apple Watch
El objetivo de calorías puede usar el gasto diario promedio que mide el Apple Watch en lugar de la estimación del estudio.
Como una web app no puede leer Salud, un atajo de iPhone («Gym Watch») lee el gasto de los últimos 14 días y lo copia;
en Comida, **Traer del Watch** lo abre y **Pegar lo del Watch** lo toma. Los pasos para armar el atajo están en
Ajustes → **Apple Watch**, donde también se vuelve a la estimación.

## Copia de seguridad
Ajustes → **Guardar copia** genera un archivo `gym-AAAA-MM-DD.json`. Guardalo en iCloud Drive.
Si cambiás de teléfono o borrás la app, usá **Restaurar copia**.

## Publicar cambios
La app es un sitio estático (sin compilar). Para que el teléfono tome una versión nueva:
1. Subí el número de `VERSION` en `sw.js` (por ejemplo `gym-v1` → `gym-v2`).
2. Publicá los archivos con `git push` (GitHub Pages publica la rama `main` en uno o dos minutos).
3. Abrí la app dos veces: la primera descarga la versión nueva y la segunda la usa.

## Probar en la computadora
```bash
python3 -m http.server 8765
```
y abrí http://localhost:8765.

Tests de la lógica (necesita Node):
```bash
npm test
```
