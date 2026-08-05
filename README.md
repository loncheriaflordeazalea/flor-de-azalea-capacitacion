# Capacitación Flor de Azalea

Plataforma de e-learning gratuita para capacitar personal de nuevo ingreso de
Lonchería Flor de Azalea. Flujo "Siguiente → Siguiente": el empleado no
avanza hasta terminar el video o aprobar el quiz de la lección actual.

- **Frontend**: HTML/CSS/JS vanilla, sin build step, hosteado en GitHub Pages.
- **Backend**: Google Apps Script Web App conectado a un Google Sheet (sin
  base de datos externa, sin costo).
- **Fuente de verdad del temario**: el Google Sheet. El código no tiene
  lecciones ni roles hardcodeados más allá de la lógica genérica por
  `tipo` y `rol`.

## Estructura del repo

```
index.html        Pantallas: configuración, login, curso, final
app.js             Lógica de la app (fetch al backend, secuencia por rol, video/quiz)
styles.css         Estilos mobile-first (paleta ámbar/terracota)
apps-script/
  Code.gs          Código del backend (referencia — se despliega con clasp)
  appsscript.json  Manifiesto del proyecto de Apps Script
```

## 1. El Google Sheet (tabs)

El Apps Script crea y llena estas 3 pestañas automáticamente la primera vez
que alguien llama al backend (función `ensureSetup_` en `Code.gs`). Tú solo
editas el contenido después:

- **Lecciones**: `id, orden, titulo, tipo (video|quiz), youtube_id, rol`
  - `rol` vacío = lección común para todos los puestos.
  - Para agregar/editar lecciones, edita esta pestaña directamente. El
    frontend siempre lee desde aquí.
- **Quiz**: `quiz_id, lesson_id, pregunta, opcion_a, opcion_b, opcion_c,
  opcion_d, correcta`
  - `correcta` es la letra (`A`, `B`, `C` o `D`).
  - Puede haber varias filas (preguntas) para el mismo `lesson_id`.
- **Progreso**: la llena el Apps Script vía `doPost` (nombre, rol, lección,
  fecha, resultado del quiz). No la edites manualmente.

### Lógica de secuencia por rol

- `SUPERVISION`: ve **todas** las lecciones, en orden.
- Cualquier otro rol: ve las lecciones con `rol` vacío **o** igual a su rol,
  en orden. No existe columna "siguiente"; el siguiente paso es la próxima
  fila de esa secuencia ya filtrada y ordenada por `orden`.

## 2. Publicar el Apps Script

El proyecto ya está creado y desplegado con `clasp` (ver `apps-script/`).
Para volver a desplegar tras un cambio en `Code.gs`:

```bash
cd apps-script
clasp push
clasp deploy --description "descripción del cambio"
```

Configuración del Web App (ya definida en `appsscript.json`):
- **Ejecutar como**: Yo (el dueño del script)
- **Acceso**: Cualquiera

### Autorización manual (una sola vez)

La primera vez que el script accede al Spreadsheet, Google requiere que el
dueño autorice los permisos manualmente (esto **no** se puede automatizar
por API). Pasos, con la sesión de `loncheriaflordeazalea@gmail.com`:

1. Abre el proyecto en el editor de Apps Script.
2. En el menú de funciones (arriba), selecciona `doGet` (o `ensureSetup_`).
3. Haz clic en **Ejecutar**.
4. Aparecerá "Se requiere autorización" → **Revisar permisos** → elige la
   cuenta `loncheriaflordeazalea@gmail.com` → si aparece "Google no verificó
   esta app", haz clic en **Avanzado** → **Ir a Capacitación Flor de Azalea
   (no seguro)** → **Permitir**.
5. Después de esto, la URL del Web App (`.../exec`) queda accesible para
   cualquiera sin pedir login, y ya sirve JSON en vez de una página de
   "Acceso denegado".

Repite esto solo si el script se borra y se vuelve a crear desde cero.

## 3. Configurar la URL del backend (sin exponerla en el repo)

El repo **nunca** contiene la URL real del Web App — es un secreto de
despliegue, no del código fuente. La app la pide una sola vez por
dispositivo/navegador:

1. Abre la página del sitio (GitHub Pages) en el navegador.
2. Como no hay URL guardada todavía, verás la pantalla **"Configuración
   inicial"**.
3. Pega ahí la URL del Web App (`https://script.google.com/macros/s/AAAA.../exec`).
4. Se guarda en `localStorage` de ese navegador y no se vuelve a pedir.

Si necesitas resetear la URL en un dispositivo (por ejemplo, si rotaste el
deployment), abre la consola del navegador y ejecuta:

```js
localStorage.removeItem('fda_backend_url');
```

## 4. Activar GitHub Pages

En GitHub: **Settings → Pages → Build and deployment → Source: Deploy from
a branch → Branch: `main` / `/ (root)` → Save**.

El sitio queda publicado en `https://<usuario>.github.io/<repo>/`.

## 5. Progreso de los empleados

Cada vez que un empleado termina una lección, la app hace `POST` al backend
y se agrega una fila a la pestaña **Progreso** del Sheet, con marca de
tiempo del servidor. Ahí puedes revisar avance por empleado y puesto.

## Roles válidos

`SUPERVISION`, `COCINERA`, `AUX_COCINA`, `AUX_BEBIDAS`, `CAJERO`, `TORTERA`,
`AUX_SERVICIO`.
