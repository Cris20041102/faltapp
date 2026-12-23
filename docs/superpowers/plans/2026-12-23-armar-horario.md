# Plan: armar el horario del próximo semestre en Faltapp

**Meta:** con la oferta académica de Phoenix, cada estudiante ve todas las combinaciones de secciones sin topes, ve qué eligen sus amigos de Faltapp y, con un botón, crea su semestre con ese horario.

**Decisiones del usuario (23-12-2026):** la oferta llega desde Phoenix (extensión y marcador; una persona de la carrera la actualiza para todos); primera versión incluye "ver lo que eligen tus amigos" y "crear el semestre con el horario".

## Datos reales de Phoenix (copiados con el mismo `snap` del marcador)
- Lista: `GET /modulos/bitacora/alumnos/informacion/fx_informacion_ofertas.php` (directo, sin pasar por el menú). Título (no es fila): `Ofertas Semestre 1 año 2027, Plan de Estudio [2534 / 0010] Ingeniería en Computación`. Filas: nivel `["5º Nivel", "text-white", 11, 0]`; ramo = 11 celdas `[ícono(clase fa-check|fa-cogs|fa-exclamation), Nº, Código, Nombre, T, E, L, Req, Régimen, Periodicidad, PDF]`. Solo los ramos con oferta tienen `<a onclick>` en el nombre: el clic llena y envía `document.formulario` (POST `fx_informacion_accion.php`) y responde el detalle.
- Detalle: fila sección `[["T 1"],["",..,1],["0/35"],["",..,1]]`; luego fila académico `[nombre, "Coordinador"]`; luego 1+ filas `["Sala : 109M" | "Laboratorio : X", "[Lu 16:15-17:45];"]`. Cabeceras de tipo `["Teoria"|"Ejercicio"|"Laboratorio", "text-white", 4, 0]`. Termina en la tabla `Nº | Académico | Carrera`.
- Seguir los enlaces necesita correr el `onclick` de Phoenix en su propio mundo JS: iframe oculto con la lista, `HTMLFormElement.prototype.submit` interceptado, clic, `fetch` POST con el `FormData` capturado. En la extensión eso va en un content script `world: "MAIN"` (`extension/oferta.js`) que conversa con `content.js` por `postMessage`.

## Piezas
1. **Copia (marcador `grabPages` + extensión):** página `oferta: [url, "", true]` (tercer elemento = seguir enlaces). Resultado `{ rows, titles, follow: [[índiceFila, filas], ...] }`. Seguir solo cada 12 h por navegador (localStorage de Phoenix `faltapp:oferta`); si no toca, solo la lista (sin `follow`), y Faltapp no sube nada.
2. **Lector `readPhoenix` → `oferta`:** `{ term: "1-2027", courses: [{ level, code, name, sections: [{ sec: "T-1", blocks: ["Lu 16:15-17:45"], room, teacher, seats }] }] }`. Ramos sin detalle se omiten.
3. **API:** `PUT /api/offers` (carrera = la del usuario, que vino de Phoenix; 403 si no tiene carrera), `GET /api/offers/current` (oferta más nueva de su carrera + su elección + elecciones de sus amigos aceptados), `PUT /api/offers/{id}/plan` (`courses`, `sections` validados contra la oferta). Tablas `offers` (portal, career, term únicos juntos; courses JSON) y `plan_choices` (user_id, offer_id; courses, sections JSON). Migración 0016.
4. **Pantalla `#armar`** (enlace desde Horario): ramos con casillas, combinaciones sin topes (una sección por tipo T/E/L de cada ramo), grilla semanal, orden (más amigos, menos ventanas, menos días, entrar tarde, salir temprano), iniciales de amigos en cada bloque, "Elegir esta opción" (guarda), "Crear semestre con este horario" (formulario de fechas → `POST /semesters` + un ramo Teoría con bloques T y E, y uno Laboratorio con L; % mínimo 60/70 como el PDF ULS).
5. **Importar:** si la lectura trae `oferta` con ramos, `PUT /api/offers` antes de seguir.

## Pruebas
- Unitarias: ofertas (crear/actualizar, otra carrera 403, sin carrera, validación de bloques y secciones), plan (validación contra la oferta, amigos solo aceptados ven la elección).
- E2E: Phoenix simulado con lista + formulario + detalle → marcador → oferta en el servidor → `#armar` muestra combinaciones → elegir → un amigo ve iniciales → crear semestre con ramos y bloques.
- E2E extensión: la oferta viaja con la importación.
