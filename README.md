# VYTRAFIT

Plataforma para entrenadores personales con modelo de licencias. Funciona en PC, en el navegador del celular y como app Android.

**Demo de la interfaz (datos ficticios, sin servidor):** [anderssont-var.github.io/AnderssonT-var.github/demos/fitcoach/](https://anderssont-var.github.io/AnderssonT-var.github/demos/fitcoach/)

## Capturas

**Entrenador: pendientes, cumplimiento semanal y cobros**

![Panel del entrenador](docs/capturas/entrenador.jpg)

**Biblioteca: 1.326 ejercicios con animación, filtros por músculo y equipo**

![Biblioteca de ejercicios](docs/capturas/biblioteca.jpg)

**Ficha de ejercicio: animación, mapa muscular y pasos (Belt squat, nuevo)**

![Ficha del Belt squat](docs/capturas/ejercicio.jpg)

**Cliente: entrenamiento del día**

![Inicio del cliente](docs/capturas/cliente.jpg)

**Entrenamiento en vivo: series, récords, discos por lado y descanso**

![Entrenamiento en vivo](docs/capturas/entrenamiento.jpg)

**Insignias: rangos de Bronce a Élite y 13 logros**

![Insignias del cliente](docs/capturas/insignias.jpg)

**App Android: inicio y entrenamiento**

![App en el celular](docs/capturas/celular.jpg)

**Administrador: licencias**

![Licencias del administrador](docs/capturas/admin.jpg)

## Roles

- **Administrador:** genera códigos de licencia (1, 3, 6 o 12 meses), los renueva o revoca, y ve a cada entrenador con sus clientes e ingresos por licencias.
- **Entrenador:** activa su cuenta con un código de licencia. Gestiona clientes, arma rutinas por días, controla mensualidades, chatea con sus clientes y anima a su comunidad. Si la licencia vence o se revoca, el panel se bloquea hasta pagar o canjear un código (sus datos se conservan).
- **Cliente:** ve su rutina, entrena en modo en vivo desde el celular, registra su peso, ve su progreso y sus pagos, y habla con su entrenador.

## Biblioteca de ejercicios

Cada entrenador empieza con **1.326 ejercicios precargados**, cada uno con su **animación** de la técnica y su miniatura, servidas por el servidor en `/media/ejercicios/a|t/<id>.webp` (no van dentro del APK). Cada ejercicio trae:

- Animación de la técnica (en la ficha, la rutina y el entrenamiento) y miniatura para las listas.
- Músculo, equipo, nivel, músculos principales y secundarios (mapa muscular) y pasos de ejecución en español.
- Series, repeticiones y descanso sugeridos que se usan al agregarlo a una rutina.

Se filtran por **categoría**, **equipo**, **nivel** y tocando un músculo en el cuerpo, con búsqueda por nombre o músculo. El entrenador puede crear los suyos con su propia imagen y músculos.

- **Datos:** [exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset) (MIT), con nombres y pasos traducidos al español (`tools/exercises/build.py`).
- **Animaciones:** © [Gym visual](https://gymvisual.com/), con licencia. Los ejercicios que no trae el dataset (ids 20000+, por ejemplo Sentadilla péndulo y Belt squat) se generan con `tools/exercises/extras.py`.
- Las rutinas, récords e historial de la biblioteca anterior (217 ejercicios) se pasaron a los ids nuevos (`server/exmap.json`).

## Mapa muscular

Siluetas anatómicas de frente y espalda, de hombre o de mujer (cada cliente elige la suya en su perfil). Se usa en:

- **Ficha del ejercicio:** músculos principales y secundarios; toca un músculo para ver su nombre.
- **Biblioteca y selector de rutinas:** botón *Por músculo*: toca un músculo en el cuerpo y solo aparecen los ejercicios que lo trabajan.
- **Crear ejercicio:** se marcan los músculos tocando el cuerpo (un toque principal, dos secundario, tres quita).
- **Progreso del cliente (cliente y entrenador):** mapa de calor de series por semana por músculo en 7 o 30 días, barras con el rango de 10–20 series y la lista de músculos sin trabajar.
- **Editor de rutinas:** balance muscular de las series semanales que plantea la rutina, antes de guardarla.
- **Al terminar un entrenamiento:** mapa de los músculos trabajados ese día.

Trazos de las siluetas basados en [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) © 2022 ELABBASSI Hicham, licencia MIT (`src/ui/bodyPaths.js`).

## Marca propia de cada entrenador

Cada entrenador personaliza su cuenta sin afectar a los demás:

- **Perfil:** foto, especialidad, años de experiencia, presentación, especialidades, certificaciones y lo que incluye su plan. Sus asesorados lo ven en su app.
- **Marca:** logo, nombre comercial, frase de bienvenida y color. La app de sus asesorados se pinta con ese color y muestra su logo.
- **Acceso propio:** cada entrenador tiene su enlace (por ejemplo `#mendez-strength` o `#torres-fit`). Ese login muestra su logo y su nombre, y solo deja entrar a él y a sus asesorados; una cuenta de otro entrenador recibe un aviso.

Los asesorados también tienen su perfil: foto, “Sobre mí” y lesiones o molestias que su entrenador debe conocer.

## Seguimiento de cada asesorado

En la ficha de cada cliente, el entrenador tiene:

- **Medidas:** peso, % de grasa, cintura, cadera, pecho, brazo y muslo, con gráfico de evolución.
- **Fotos de progreso:** subida de varias fotos (frente, perfil, espalda), galería por fecha y comparación antes/después. El cliente también puede subir las suyas.
- **Notas privadas:** por categoría (técnica, lesión, nutrición, pagos), fijables arriba. El cliente no las ve.
- **Necesitan atención:** en el inicio, quién bajó su cumplimiento, dejó de entrenar, tiene un check-in sin revisar, un pago vencido o un comprobante por confirmar, no tiene rutina o escribió.
- **Cumplimiento** a 7, 30 y 90 días (entrenamientos hechos frente a los planificados), con filtros «En riesgo» y «Check-in por revisar» y etiquetas propias.
- **Cuestionario de inicio:** objetivo, experiencia, días, lugar, lesiones y notas que el asesorado llena al entrar.
- **Check-in semanal:** peso, cintura, fotos, energía, sueño, estrés, hambre y las preguntas del entrenador; se revisa lado a lado con el anterior y la respuesta le llega como mensaje.
- **Hábitos diarios** (sueño, agua, pasos, proteína o los que defina el entrenador) con cuadrícula de 14 días.
- **Nutrición:** calorías, macros, comidas del plan, agua y registro de lo que come con foto.
- **Programas por fases** y **planificación por semanas (mesociclos):** bloques, descargas, máximos (1RM) y kilos por semana; la fase en curso pasa a ser la rutina sola y el entrenamiento llega precargado.

## Funciones principales

- **Técnicas en rutinas:** drop sets, superseries (se alternan sin descanso; el descanso llega al cerrar la ronda), intensidad por RIR o RPE y tempo (ej. 3-1-1-0).
- **Inscripción desde el enlace del entrenador:** si el entrenador la abre en *Perfil y marca*, los nuevos asesorados se registran solos, aceptan el aviso de privacidad y empiezan su plan de prueba con la rutina inicial que él eligió.

| Área | Qué hace |
|---|---|
| Licencias | Códigos `FIT-XXXX-XXXX`, activación en el registro, días restantes, aviso de vencimiento, renovación que suma tiempo, revocación y reactivación |
| Clientes | Alta con acceso temporal, filtros (sin rutina, pago vencido, inactivos), ficha con resumen, rutina, historial, pagos y datos |
| Rutinas | Varios días por rutina, ejercicios con series, reps, descanso y notas, orden, plantillas reutilizables |
| Entrenamiento en vivo | Serie por serie con la carga anterior, discos por lado de la barra, temporizador de descanso con vibración y sonido, sesión que se reanuda, dificultad percibida, récords y mensaje al entrenador |
| Pagos | Mensualidades automáticas del mes, pendientes y vencidos por fecha, registro con método de pago |
| Comunicación | Mensajes 1 a 1, comunidad con publicaciones, retos, me gusta, comentarios y tabla del mes |
| Progreso | Entrenamientos por semana, volumen, peso corporal y récords personales |
| Insignias | Rango por XP (Bronce I a Élite) y 13 logros con su avance; en Progreso y en la ficha del asesorado |
| Series | Normales, de calentamiento (C) y al fallo (F); el calentamiento no cuenta para récords |
| Automatizaciones | Bienvenida, aviso de check-in, aviso por inactividad, felicitación de récords y cambio de fase |
| Cobro en línea | Enlace de pago, indicaciones y planes del entrenador; el asesorado paga y avisa con su comprobante |
| Notas de voz | En el chat, de hasta 3 minutos |
| Tu música (Android) | Controla la música de cualquier app (Spotify, YouTube Music, Apple Music…) desde el entrenamiento y un mini reproductor |

## Diseño

Estilo oscuro con acento neón (`#34F58F`), tipografías Sora (títulos) e Inter (texto), tarjetas redondeadas y el color de marca de cada entrenador. Al abrir la app hay una intro animada (la mancuerna en neón y VYTRAFIT letra por letra) y los avisos usan tonos propios de campana (`tools/sonidos/generar.py`).

## Seguridad

- **Contraseñas** cifradas con bcrypt (costo 12). Reglas mínimas: 8 caracteres con letras y números.
- **Sesiones:** token de acceso de 15 minutos y token de renovación de 30 días que cambia en cada uso. Si alguien reusa uno viejo (posible robo), se cierran todas las sesiones de esa cuenta. Cambiar la contraseña también cierra las demás sesiones.
- **Intentos de acceso:** bloqueo de 15 minutos tras 5 contraseñas incorrectas y límite de peticiones por IP. El mensaje de error no revela si el correo existe.
- **Contraseñas temporales:** cuando el entrenador crea un asesorado (o el admin ayuda a un entrenador), la persona debe crear su propia contraseña al entrar.
- **Permisos en el servidor:** cada acción revisa el rol y que el dato pertenezca a ese entrenador. Un entrenador no puede ver ni tocar asesorados de otro; el asesorado no recibe las notas privadas de su entrenador; el administrador no recibe medidas, entrenamientos ni fotos.
- **Licencias:** códigos `FIT-XXXX-XXXX-XXXX` aleatorios de 60 bits, de un solo uso (el canje es atómico, aunque dos personas lo intenten a la vez) y con límite de intentos. La vigencia se verifica en el servidor en cada petición.
- **Archivos privados:** fotos y comprobantes fuera de la carpeta pública; se abren solo con enlaces firmados que vencen. Se valida el tipo real de cada imagen.
- **Cabeceras:** CSP estricta, HSTS, sin `X-Powered-By`, CORS solo para orígenes conocidos.

Las pruebas automáticas (más de 100 casos de API, probadas en SQLite y en MySQL/MariaDB) cubren todo lo anterior, además de rutinas, drop sets, chat, plan de prueba y cobros.

## Privacidad (datos sensibles)

- Al primer ingreso, el asesorado acepta el **aviso de privacidad**, que explica que sus medidas, lesiones y **fotos del cuerpo son datos sensibles**.
- Las fotos requieren un **permiso aparte**, que se puede dar o retirar desde «Mi perfil». Sin él, ni el entrenador ni el asesorado pueden subir fotos.
- El asesorado puede **descargar sus datos** y **eliminar su cuenta**; el entrenador puede eliminar a un asesorado con todos sus datos.
- Política de privacidad y términos en `#privacidad` y `#terminos`. El responsable y el correo de contacto los configura el administrador en *Cobros → Datos legales*.

## Cobros de licencias

El administrador fija el **precio por mes** y los descuentos de 3, 6 y 12 meses, y publica sus datos bancarios. El entrenador elige un plan, paga y sube el comprobante desde *Suscripción*; el administrador lo aprueba en *Cobros* y la licencia se extiende sola. El monto siempre lo calcula el servidor. También se pueden generar códigos para venta directa.

## Tecnologías

- **Web:** React 18 · Vite · JavaScript · CSS · SVG interactivo (instalable como PWA)
- **Servidor:** Node.js · Express · Knex · MySQL (SQLite para desarrollo) · bcrypt · JWT · Zod · Helmet
- **Android:** Flutter (`mobile/`), compilado en GitHub Actions; notificaciones con Firebase, modo sin conexión y «Tu música» (Kotlin)

## Publicar en producción (Hostinger u otro hosting con Node.js)

1. Crea una base de datos **MySQL** y un sitio con **Node.js** (versión 20 o superior).
2. Sube el repositorio (o conéctalo desde GitHub) y crea el archivo `.env` a partir de `.env.example` con tus secretos, la base de datos y `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
3. Comandos del sitio:
   - Instalar: `npm install`
   - Compilar: `npm run build`
   - Iniciar: `npm start`
4. Activa **HTTPS** en el dominio. Al arrancar, el servidor crea las tablas y el administrador.
5. Entra con el administrador, ve a **Cobros** y define el precio, tus datos bancarios y los datos legales. Luego genera la primera licencia en **Licencias**.

### Rendimiento y mucha gente conectada a la vez

- **Sin rearmar si nada cambió:** cada cambio marca qué parte de los datos cambió (versiones en la tabla `state_versions`). La app pregunta cada 20 s y, si nada cambió, el servidor responde `304` sin tocar el resto de la base.
- **Historial sin reenviar:** el historial de entrenamientos (lo más pesado) solo se envía cuando cambia; la app guarda el que ya tiene.
- **Contraseñas en hilos aparte:** bcrypt corre en hilos de trabajo (`PW_THREADS`, 2 por defecto): muchos inicios de sesión a la vez ya no congelan el servidor.
- **Fila con cupo:** como mucho `STATE_BUILDS` (6) estados se arman a la vez; si el servidor se satura, les pide a las apps consultar con menos frecuencia (`X-Poll-Interval`: 20 → 45 → 90 s) y, en el peor caso, que esperen unos segundos. Los cambios siempre se atienden.
- **Límite por persona, no por conexión:** un gimnasio entero puede compartir el mismo wifi sin bloquearse.
- Se envía el detalle por serie de los últimos 4 meses y un resumen de los anteriores; los récords de todos los tiempos se guardan aparte. La exportación de datos siempre incluye el historial completo.
- Cada 6 horas se limpian sesiones vencidas, entrenamientos abandonados (más de 14 días sin terminar) y registros viejos.
- El servidor se apaga de forma ordenada (`SIGTERM`) y la tipografía va incluida en la app (sin depender de Google Fonts).

### Notificaciones

- **Navegador y web instalada (Android, PC, iPhone agregado a la pantalla de inicio):** Web Push. No requiere configurar nada: las claves se crean solas.
- **App Android:** el fin del descanso y el recordatorio de entrenar funcionan con notificaciones locales, sin configuración. Para recibir también mensajes, pagos y avisos del servidor en la app, activa Firebase:
  1. Crea un proyecto gratis en [console.firebase.google.com](https://console.firebase.google.com) y agrega una app Android con el paquete `com.atdev.fitcoachpro`.
  2. Descarga `google-services.json` y pega su contenido en el secreto del repositorio `GOOGLE_SERVICES_JSON` (Settings → Secrets → Actions). El próximo APK ya lo incluye.
  3. En Firebase → Configuración → Cuentas de servicio, genera una clave privada (JSON) y pégala en la variable `FCM_SERVICE_ACCOUNT` del servidor (hPanel → Node.js → Variables de entorno).
- Avisos que se envían: mensajes nuevos, rutina actualizada, entrenamiento terminado (al entrenador), pago por vencer y vencido, prueba por terminar o terminada, licencia por vencer, inscripción nueva, recordatorio de entrenar (hora y días que elige el asesorado) y fin del descanso con la pantalla apagada. De noche (21:00–8:00) no salen avisos programados.

### Tareas programadas y monitoreo

- Los recordatorios y avisos corren cada 5 minutos dentro del servidor.
- `.github/workflows/uptime.yml` revisa cada 10 minutos que `https://vytra.fit/api/health` responda; si falla, GitHub te avisa por correo.
- Para asegurar las tareas aunque el servidor esté sin visitas, define `CRON_KEY` (un texto largo aleatorio) en el servidor **y** como secreto del repositorio con el mismo valor: el monitor llamará a `/api/cron` en cada revisión. También sirve un cron de hPanel: `curl -s -X POST -H "X-Cron-Key: TU_CLAVE" https://vytra.fit/api/cron`.
- Los errores del servidor y de la app (pantallas) quedan en **Sistema** (administrador), agrupados, y el administrador recibe una notificación cuando falla el servidor.

### Sin conexión (web, web instalada en iPhone/Android y app Android)

Con la sesión iniciada, la app funciona sin internet:

- **Abre sin señal:** la web instalada (también desde Safari en iPhone) guarda todos sus archivos al instalarse; la app Android es nativa. Ambas guardan en el equipo lo último que llegó del servidor.
- **Todo se puede hacer sin señal:** entrenar y terminar, mensajes, peso, medidas, notas, rutinas, pagos, plantillas, perfil, comunidad, fotos… Cada cambio se guarda en el equipo, se ve al instante y queda en una cola.
- **Se sincroniza solo:** al volver la señal la cola se sube en orden. Cada acción lleva un identificador (`Idempotency-Key`): si llega dos veces, el servidor no la repite. La hora registrada es la real (`X-Op-At`).
- Si el servidor rechaza una acción (por ejemplo, datos que ya no existen) la app lo avisa y el administrador lo ve en **Sistema**.
- Necesitan conexión: iniciar sesión, crear cuentas de asesorados, restablecer contraseñas, generar mensualidades, crear ejercicios nuevos y todo lo del administrador.
- Al cerrar sesión a propósito se borran los datos guardados en el equipo (la app avisa si quedan cambios sin subir).

### Monitor del sistema (administrador → Sistema)

Se actualiza cada 10 s y guarda la historia en la base (tabla `metrics_log`, 30 días): solicitudes por minuto, tiempos de respuesta, errores, CPU, memoria, retraso del servidor, base de datos (consultas lentas, conexiones, tamaño), personas y equipos conectados (rol, plataforma, versión de la app), equipos con cambios sin subir, seguridad (inicios fallidos, bloqueos, reuso de sesión), notificaciones, tareas programadas, reinicios y errores agrupados. Revisa la salud cada 30 s y abre **alertas** (con notificación al administrador) si algo se sale de lo normal.

### Copias de seguridad

Respalda dos cosas, idealmente cada día:

1. La base de datos: `mysqldump -u USUARIO -p BASE > respaldo-$(date +%F).sql` (en Hostinger también desde hPanel → Copias de seguridad).
2. La carpeta privada de archivos (`UPLOAD_DIR`, por defecto `data/uploads`): fotos de progreso y comprobantes.

También se puede crear o cambiar el administrador con `npm run create-admin -- correo@dominio.com "Contraseña-segura-1" "Nombre"`.

### Producción actual: https://vytra.fit

- Hosting Business de Hostinger, Node.js 22 (Express), MySQL `u753080405_vytrafit`, SSL activo y redirección a HTTPS.
- Las variables de entorno (secretos, base de datos, `DATA_DIR`/`UPLOAD_DIR` fuera de la carpeta pública) están en hPanel → Node.js → Variables de entorno. No están en el repositorio.
- Fotos y comprobantes: `/home/u753080405/domains/vytra.fit/vytrafit-data/uploads` (no se borran al redesplegar).
- Para redesplegar: se empaqueta `main` como `app.zip` en la rama `hostinger-deploy`, Hostinger la clona en `public_html/deploy-src` y compila desde ese archivo. Si conectas GitHub en hPanel (Sitios web → Administrar → Git), se puede activar el despliegue automático en cada push.

## App Android

El APK se compila en GitHub Actions (`.github/workflows/android.yml`) y se publica en **Releases**:

- Automático al subir una etiqueta: `git tag v1.0.0 && git push origin v1.0.0`
- O con un commit a `main` que diga `[apk]` en el mensaje (versión `2.0.<número de compilación>`).
- O desde la pestaña **Actions → App Android → Run workflow**, escribiendo la dirección del servidor.

Por defecto la app usa `https://vytra.fit`. Para otro servidor, configura la variable del repositorio `API_URL` (Settings → Secrets and variables → Actions → Variables) con la dirección del servidor, por ejemplo `https://app.tudominio.com`. Si no está definida, la app la pregunta la primera vez.

Para publicar en Google Play, agrega estos secretos y el flujo firmará con tu clave y generará también el `.aab`: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

## Desarrollo local

```bash
npm install
npm run dev:seed      # SOLO desarrollo: base SQLite con datos de prueba
npm run dev:server    # API en http://localhost:3000
npm run dev           # app en http://localhost:5173
```

Contraseñas de los datos de prueba: `Admin2026` (admin@fitcoach.com), `Coach2026` (entrenadores), `Cliente2026` (asesorados).

## Estructura

```
server/       API: autenticación, permisos, licencias, cobros, archivos privados
  routes/     auth · admin · coach · client (y compartidas)
  scripts/    create-admin · dev-seed
src/
  store/      conexión con la API (api.js) y datos de la app (db.js)
  pages/      auth · admin · coach · client · shared · legal
  workout/    entrenamiento en vivo, historial y progreso
  ui/         componentes, mapa muscular y gráficos
mobile/       app Android nativa (Flutter): la que se publica en Releases
android/      proyecto Android anterior (Capacitor)
tools/        biblioteca de ejercicios (exercises/) y tonos de aviso (sonidos/)
```


## Página de presentación de cada entrenador

- Cada entrenador tiene su web en `https://vytra.fit/<enlace>` (el mismo enlace de su acceso con marca).
- Se edita en **Mi página** (web y app Android): portada, estilo, botones, redes y secciones (sobre mí, texto, tarjetas, cifras, planes, reseñas, galería, preguntas, video, llamado a la acción) que se pueden ordenar, ocultar y duplicar.
- «Trabajemos juntos» abre WhatsApp con un mensaje listo; «Iniciar sesión» lleva a `/#<enlace>`, el acceso con la marca del entrenador.
- El servidor arma el HTML (`server/landing.js`): sin scripts, carga rápida y vista previa al compartir por WhatsApp. Las fotos se comprimen en el equipo y se guardan como archivos públicos (`/p/img/<id>`); las que dejan de usarse se borran solas.
- Sin publicar (o sin licencia vigente), el enlace lleva directo al acceso. La vista previa privada usa `?preview=<firma>`.

---
Desarrollado por [Andersson Toapanta (A.T.)](https://anderssont-var.github.io/AnderssonT-var.github/)
