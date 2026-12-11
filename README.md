# Sistema Legislativo HSN

Página web de la Prosecretaría Parlamentaria del Honorable Senado de la Nación Argentina que reúne en un solo lugar los proyectos, comisiones, agenda, órdenes del día, sanciones y pliegos del Senado, con un asistente de consulta con inteligencia artificial. Se actualiza sola dos veces por día.

**Web:** https://prosecretaria-parlamentaria-hsn.github.io/hsn-sistema-legislativo/

---

## Qué incluye la web

| Sección | Qué muestra |
| --- | --- |
| **Inicio** | Resumen y accesos a cada sección. Acá está el ícono flotante del asistente. |
| **Consultar** | Asistente de IA con fichas: se le pregunta en lenguaje natural y responde con los datos del sistema, citando los expedientes. Ver [Consultar](#consultar-asistente-de-ia). |
| **Proyectos** | Buscador con filtros (año, tipo, bloque, provincia, origen, comisión, autor, fechas, "Con OD"), tabla dinámica y estadísticas. Cada proyecto lleva sus marcas: Orden del Día, preferencia solicitada, sancionado, enviado a Diputados, dado cuenta / pendiente de dar cuenta. Exporta a Excel y PDF según los filtros activos. |
| **Senadores** | Fichas de los senadores con bloque, provincia y datos de contacto. |
| **Comisiones** | Comisiones permanentes con integrantes, cupos y vacantes, historial de cambios, proyectos en trámite y próxima reunión. Se puede descargar en PDF. |
| **Agenda** | Reuniones de comisiones, con temario enlazado a cada expediente y marca de reuniones suspendidas. |
| **Ayuda Memoria** | Órdenes del Día con dictamen: tipo de proyecto, autor/es, contenido, firmantes, disidencias y minoría. Filtros por comisión, autor, bloque y tipo. Exporta a Excel y PDF. Incluye la solapa Preferencias. |
| **Sanciones HSN** | Leyes sancionadas, acuerdos aprobados y otros, tomados de los Boletines de Novedades. |
| **Pliegos judiciales** | Seguimiento de pliegos del Poder Judicial: etapa, audiencia pública (realizada o programada), Orden del Día y sanción. |
| **Extraordinarias** | Sesiones extraordinarias. |
| **Herramientas para sesión** | Utilidades para usar durante la sesión (por ejemplo, el tablero de votación). |

### Exportar a Excel y PDF
- Disponible en Proyectos y en Ayuda Memoria.
- Respeta los filtros aplicados; el encabezado del archivo indica cuáles.
- El Excel sale con formato institucional (encabezado azul, filas alternadas, links a los expedientes y filtros en las columnas).
- El PDF sale en A4 horizontal, con encabezado, paginado y links.
- Si se exportan más de 1500 proyectos a PDF, la página pide confirmación (conviene filtrar antes).
- Cuando un expediente no tiene autor individual, se muestra el origen: Poder Ejecutivo, Cámara de Diputados, Nota de un particular o Senado (sin autor individual).

### Tipografía y diseño
- Tipografía Montserrat en toda la página y en los PDF. Si falta `data/fonts_montserrat.json`, usa Poppins como respaldo.
- Azul institucional `#1B5EA2`. Colores propios por tipo de proyecto y por bloque.

---

## Consultar (asistente de IA)

Pestaña **Consultar** (y ícono flotante en **Inicio**). Responde con los datos del sistema, cita los expedientes y abre su **ficha** al lado de la conversación.

- **Fichas:** proyectos (con recorrido: ingreso, paso por cada comisión con fechas, dictamen, sanción), órdenes del día, sanciones (con votación), comisiones y pliegos. Cada ficha se puede **descargar en PDF**.
- **Cómo funciona:** el navegador arma la pregunta y se la envía a un servicio intermedio (Cloudflare Worker) que llama al modelo de lenguaje. El asistente usa **herramientas** que consultan los datos ya cargados en la página (proyectos, sanciones, sesiones y votaciones, etc.), así las respuestas salen de los datos y no de la memoria del modelo.
- **Límite de uso:** 40 preguntas por persona por día.
- **Aviso:** las respuestas las genera una IA y pueden tener errores; siempre hay que verificarlas en el expediente oficial. La web lo indica en pantalla.
- **Código:** `scripts/consultar/` (`consultar.html`, `consultar.css`, `consultar.js`). Las herramientas del asistente y su prompt están declaradas en `scripts/generar_web.py`.
- **Importante:** la clave del modelo **no está en el repositorio**. Vive como secreto en el Worker de Cloudflare. Nunca debe subirse al repo, a un chat ni a un documento.

---

## Cómo funciona

```
Scrapers (senado.gob.ar)  →  data/*.json  →  generar_web.py  →  index.html  →  generar_diseno_nuevo.py  →  web publicada
```

1. Los **scrapers** (`scripts/scraper_*.py`) descargan datos del sitio del Senado y los guardan en `data/`.
2. `scripts/generar_web.py` lee todos los datos y arma un `index.html` autosuficiente: los datos van embebidos, no hace falta servidor y funciona abriendo el archivo.
3. `scripts/generar_diseno_nuevo.py` aplica el diseño actual (barra lateral, botones, etc.) sobre ese `index.html`. El resultado es lo que se publica.
4. GitHub Pages publica `index.html` desde la rama `main`.

Todo el front es JavaScript puro. Las únicas librerías externas se cargan por CDN: SheetJS, jsPDF y ExcelJS (esta última recién al exportar a Excel).

### Pliegos: audiencias
- El scraper de pliegos detecta los pliegos judiciales que el Senado recibió y la planilla todavía no tiene.
- El cartel **"Audiencia dd/mm/aaaa · hora · salón"** sale solo de la **Agenda**: si un pliego figura en una audiencia pública de la Comisión de Acuerdos que todavía no pasó, se muestra ese cartel. Si la audiencia ya pasó, se muestra "Ya tuvo audiencia".
- La Agenda se arma a partir de los boletines de reuniones de comisiones; si hay un cambio de fecha, se corrige en `data/agenda_overrides.json`.

### Paso por comisiones
`data/proyectos.json` guarda, para cada expediente, el campo `giros` con la fecha de ingreso y de egreso de cada comisión. Se completa con `scripts/agregar_giros.py` a partir de las planillas de trazabilidad (`data/trazabilidad_*.csv`). Los expedientes posteriores a la última planilla muestran la comisión sin fechas hasta que se cargue una planilla nueva.

---

## Actualización automática

El workflow **"Actualizar datos legislativos"** (`.github/workflows/actualizar.yml`):
- Corre todos los días a las **09:00 y a las 22:00 (hora de Argentina)** y se puede lanzar a mano desde **Actions → Run workflow**. Tarda entre 35 y 45 minutos.
- Ejecuta los scrapers (los incrementales siguen aunque alguno falle), regenera el `index.html` y guarda los cambios en el repo.
- Las corridas programadas de GitHub a veces se demoran unos minutos u horas.

El workflow **"Publicar correcciones de agenda y comisiones"** (`agenda_overrides.yml`) es el **rápido**: regenera la web cuando se modifica `data/agenda_overrides.json`, `data/dpp_cambios.json` o `data/sesiones_extraordinarias.json` (correcciones manuales). También se puede lanzar a mano. No ejecuta los scrapers.

> **No correr dos workflows a la vez.** Si dos corridas modifican `index.html` al mismo tiempo, la segunda falla al guardar con un conflicto. La primera queda bien; basta con volver a correr una sola vez cuando termine.

---

## Cómo subir cambios a mano (desde la web de GitHub)

1. Entrar a la carpeta correspondiente (`scripts/` o `data/`).
2. **Add file → Upload files** y arrastrar el archivo (reemplaza al anterior).
3. **Commit changes**.
4. Si se subió un `.yml`, subirlo al final.
5. Ir a **Actions → Actualizar datos legislativos → Run workflow** (o al rápido, si solo cambió la agenda o las comisiones) para regenerar la web.
6. Recargar la página con Ctrl+F5.

---

## Si algo falla

| Síntoma | Qué hacer |
| --- | --- |
| La web no muestra lo nuevo | Revisar en Actions que la corrida haya terminado en verde; recargar con Ctrl+F5. |
| Una corrida falló con "merge conflict" | Fue un choque entre dos corridas. Esperar a que no haya ninguna en curso y correr el workflow una vez. |
| Un expediente aparece sin actualizar | Cada corrida revisa un lote acotado; puede tardar varios días. |
| Un pliego nuevo no aparece | Revisar que su título del Senado se pueda leer (cargo y candidato). Si el scraper no lo reconoce, ajustar `scripts/scraper_pliegos.py`. |
| El asistente no responde o da error | Revisar el Worker de Cloudflare (clave del modelo, cuota diaria, límites). |
| Un scraper falla | La web sigue con el último dato guardado; el sitio del Senado puede bloquear o demorar pedidos. |

---


## Estructura del repositorio

```
.github/workflows/    Automatizaciones (actualizar.yml, agenda_overrides.yml)
scripts/              Scrapers y generadores
  generar_web.py          Arma el index.html (incluye las herramientas del asistente)
  generar_diseno_nuevo.py Aplica el diseño actual
  consultar/              Pestaña Consultar (html, css, js)
  pliegos/                Pestaña Pliegos
  scraper_proyectos.py    Proyectos y su estado (archivo, caducidad, sanción, dar cuenta)
  scraper_od.py           Órdenes del Día
  scraper_sanciones.py    Boletines de Novedades
  scraper_agenda.py       Reuniones de comisiones
  scraper_comisiones.py   Integrantes de comisiones
  scraper_dpp.py          Cambios de integrantes
  scraper_senadores.py    Senadores
  scraper_pliegos.py      Pliegos judiciales
  scraper_noticias.py     Noticias del Senado
  agregar_giros.py        Paso de cada expediente por las comisiones
  generar_ayuda_memoria.py / parse_ayuda_memoria.py / actualizar_ayuda_memoria.py
data/                 Bases en JSON, fotos y fuentes
  proyectos.json, od.json, sanciones.json, acuerdos.json, agenda.json,
  comisiones.json, senadores.json, votaciones.json, pliegos_*.json, ayuda_memoria*.json
  fonts_montserrat.json, fonts_poppins.json   Fuentes para los PDF
docs/                 Documentación técnica (ESTADO_PROYECTO.md y otros)
editor.html           Editor para correcciones manuales de agenda y comisiones
index.html            Página generada (no se edita a mano)
requirements.txt      Dependencias de Python
```

### Datos principales
- `proyectos.json`: un registro por expediente (número, año, tipo, extracto, autores, bloques, comisiones, giros, fecha, origen, link, y su estado: sancionado, archivado, caducado). El detalle de campos está en `docs/ESTADO_PROYECTO.md`.
- `od.json`: Órdenes del Día con sus expedientes y el PDF.
- `sanciones.json`: ítems de los Boletines de Novedades (ley, acuerdo, preferencia, etc.).
- `votaciones.json`: resultados de las votaciones por sanción.
- `ayuda_memoria*.json`: dictámenes con autor, firmantes, disidencias y minoría.

---

## Uso local

```
pip install -r requirements.txt
python scripts/generar_web.py
python scripts/generar_diseno_nuevo.py
```

Después se abre `index.html` en el navegador. En Windows, usar `py` en lugar de `python`.

---

## Limitaciones conocidas

- Un expediente puede tardar varios días en actualizar su estado: cada corrida revisa un lote acotado de expedientes abiertos.
- Faltan los expedientes sancionados anteriores a 2025 que no tienen su proyecto cargado (los scrapers cubren desde 2025).
- La Ayuda Memoria necesita depurarse después de cada Boletín de Novedades (ver `docs/ESTADO_PROYECTO.md`, sección de pendientes).
- Las citas combinadas del boletín tipo "S-252 y 308/26" no se reconocen automáticamente.
- Las fechas de paso por comisión llegan hasta la última planilla de trazabilidad cargada.
- El asistente de IA puede equivocarse; es una versión de prueba.
- El sitio del Senado puede bloquear o demorar pedidos; si un scraper falla, la web sigue con el último dato guardado.

---

## Documentación adicional

- `docs/ESTADO_PROYECTO.md`: arquitectura, esquema de datos, convenciones y pendientes.
- `docs/PROMPT_MIGRACION_PROYECTOS.md` e informes de trazabilidad: historial de la migración de proyectos.

_Prosecretaría Parlamentaria · Honorable Senado de la Nación Argentina_
