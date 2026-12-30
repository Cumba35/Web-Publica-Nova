# Web Pública Nova

Portal público de distribución del ecosistema NOVA.

- **Repositorio:** https://github.com/Cumba35/Web-Publica-Nova
- **Rama:** `main`
- **URL pública:** https://cumba35.github.io/Web-Publica-Nova/
- **Sitios:** portada + doce micrositios.
- **Repositorios fuente:** permanecen privados.

## Sitios publicados

1. [Nova Apps — tienda oficial](https://cumba35.github.io/Web-Publica-Nova/nova-apps/)
12. [Reinos de Ceniza — ficha del juego](https://cumba35.github.io/Web-Publica-Nova/nova-apps/juegos/reinos-de-ceniza/)
2. [Nova E-commerce](https://cumba35.github.io/Web-Publica-Nova/nova-ecommerce/)
3. [Nova Bank](https://cumba35.github.io/Web-Publica-Nova/nova-bank/)
4. [Nova Novels](https://cumba35.github.io/Web-Publica-Nova/nova-novels/)
5. [Nova Nexus](https://cumba35.github.io/Web-Publica-Nova/nova-nexus/)
6. [Noticias Nova](https://cumba35.github.io/Web-Publica-Nova/noticias-nova/)
7. [Nova Chat](https://cumba35.github.io/Web-Publica-Nova/nova-chat/)
8. [Multimedia Nova](https://cumba35.github.io/Web-Publica-Nova/multimedia-nova/)
9. [NOVA IA](https://cumba35.github.io/Web-Publica-Nova/nova-ia/)
10. [Fútbol Nova](https://cumba35.github.io/Web-Publica-Nova/futbol-nova/)
11. [NOVA Engine](https://cumba35.github.io/Web-Publica-Nova/nova-engine/)
12. [Reinos de Ceniza: Bajo la Corona](https://cumba35.github.io/Web-Publica-Nova/reinos-de-ceniza/)

Nova Workspace queda excluido del portal público.

## Estructura y diseño

- `index.html`: portada con el catálogo público de proyectos y monogramas SVG propios.
- `reinos-de-ceniza/`: micrositio oficial del videojuego, códigos diarios conectados al servidor y registro de actualizaciones.
- `assets/css/site.css`: estilos compartidos, responsive, acentos cromáticos por proyecto, foco de teclado y soporte para movimiento reducido.
- `assets/icons/`: favicon SVG independiente para cada proyecto.
- `assets/nova-mark.svg`: favicon general del portal.
- Cada micrositio conserva su propia ficha, enlaces de acceso y aviso de estado funcional.

## Donaciones

Todas las páginas públicas incluyen un acceso común a la sección de donaciones. La sección informa que las aportaciones serán voluntarias, sin beneficios para el donante, y que se podrá elegir anonimato ante NOVA o reconocimiento público opcional mediante nombre/seudónimo. **No hay checkout activo ni se solicitan datos de pago** hasta confirmar un proveedor legalmente compatible con la residencia del propietario en Cuba. El validador exige que todas las páginas públicas mantengan el enlace global.

## Validación y despliegue

El workflow `.github/workflows/pages.yml`:
1. Ejecuta `python3 scripts/validate_site.py` para revisar todas las páginas, enlaces y recursos locales, anclas, metadatos básicos y controles de accesibilidad.
2. Busca patrones de secretos en los archivos públicos.
3. Publica el artefacto en GitHub Pages.
4. Comprueba por HTTPS la portada y las nueve rutas, exigiendo una respuesta correcta y un documento con `<title>`.

**Última versión comprobada:** commit `7bfbdf929bd388fbf3dc1502bfa1b85d1c7bb676`. El workflow [Deploy Web Publica Nova — run 43323743895](https://github.com/Cumba35/Web-Publica-Nova/actions/runs/43323743895) terminó con build, deploy y verificación HTTPS de las once rutas correctos.

## Estado funcional y límites

Estas páginas son superficies públicas informativas y enlaces de acceso; no sustituyen los frontends autenticados ni crean servicios de backend por sí solas.

- Nova Apps funciona como tienda/catálogo oficial de aplicaciones, videojuegos, módulos y proyectos; la comunidad de creadores se mantiene en una sección independiente.
- Nova E-commerce enlaza a la PWA existente. No se habilitan cobros ni pagos reales.
- Nova Bank enlaza a su frontend autenticado; no es un banco físico ni expone saldos u operaciones.
- Nova Novels mantiene WordPress como biblioteca pública activa. No se republican obras ni portadas hasta revisar derechos y atribución.
- Nova Nexus presenta el proyecto sin publicar paneles ni documentación interna.
- Noticias Nova no muestra titulares ficticios ni activa un feed hasta disponer de un flujo editorial verificado.
- Nova Chat permanece en desarrollo; no se presenta como mensajería operativa.
- Multimedia Nova publica un panel autenticado en `multimedia-nova/`; la API permanece en Railway y las conexiones Dropbox/Google requieren autorización individual. Las pruebas reales de carga/descarga siguen pendientes.
- NOVA IA mantiene una ficha informativa pública. El panel de control de bots se sirve en `nova-ia/admin-bots.htm`, fuera del sitemap y con `noindex`; exige la cuenta Google del propietario y usa la API autenticada de Railway. La sesión real desde el dominio público debe validarse después del despliegue.

No publicar repositorios fuente completos, archivos `.env`, claves, tokens, datos de usuarios, bases de datos, paneles administrativos ni documentación interna.

## Acceso público y estado de aplicaciones — 2026-11-12

- Las diez fichas públicas se publican desde este repositorio mediante GitHub Pages: portada, Nova Apps, Nova E-commerce, Nova Bank, Nova Novels, Nova Nexus, Multimedia Nova, NOVA IA, Nova Chat y Noticias Nova.
- Las fichas públicas son accesibles sin iniciar sesión y describen el alcance y el estado real de cada proyecto. No equivalen a que todas las aplicaciones interactivas estén desplegadas.
- Se retiraron botones que apuntaban a rutas de GitHub Pages de `Nova-APPS`, porque ese repositorio es privado y GitHub Pages no está actualmente habilitado allí. No se exponen repositorios privados ni paneles financieros/administrativos.
- Nova Apps, E-commerce, Bank y el panel web de Multimedia conservan avisos explícitos hasta que exista un despliegue público seguro y verificado. Nova Bank seguirá requiriendo acceso autenticado y permisos.
- Se añadió `sitemap.xml` y `robots.txt`; el validador comprueba que el sitemap contenga las diez rutas y rechaza enlaces hacia el despliegue no publicado de Nova Apps.
- Antes de publicar funciones interactivas, deben probarse autenticación, RLS, permisos por rol, configuración de dominios, formularios, API y flujos reales sin datos de producción.


## Multimedia Nova — panel público autenticado (2026-11-18)

- La ruta pública `multimedia-nova/` ahora contiene el panel de archivos integrado desde la versión funcional de `Cumba35/Nova-APPS`.
- Reutiliza el proyecto Supabase existente mediante su clave publishable (no es una clave secreta) y exige una sesión NOVA para consultar proveedores, archivos y realizar operaciones.
- El inicio de sesión con Google se redirige al sitio principal de Nova Apps para conservar el flujo OAuth ya establecido; después de iniciar sesión, se puede regresar al panel público.
- La interfaz incluye conexión/desconexión de Dropbox y Google Drive, selección de archivos, carga, descarga, listado y sincronización, según las rutas disponibles en la API.
- La API aplica autenticación y aislamiento por usuario; no se publican tokens OAuth ni credenciales privadas en este repositorio.
- Estado: código guardado y verificado en GitHub. El despliegue queda sujeto a las validaciones de GitHub Actions; todavía no se declara probada una sesión real ni una transferencia real de archivos.


### Despliegue del panel Multimedia Nova — 2026-11-18

- Commit de publicación: `5db5e4e8f8aee22f18d536cacfcdcd57b67338e9`.
- GitHub Actions: [Deploy Web Publica Nova — run 44355817460](https://github.com/Cumba35/Web-Publica-Nova/actions/runs/44355817460) terminó correctamente.
- Validaciones estructurales, espejo público de Fútbol Nova y escaneo de secretos: correctos.
- Verificación HTTPS automatizada de las diez rutas públicas: correcta.
- El panel Multimedia Nova ya está incluido en el artefacto publicado. Pendiente: prueba interactiva con una cuenta NOVA real, autorización OAuth de Dropbox y transferencia real de un archivo.


### Corrección del destino de inicio de sesión de Multimedia Nova — 2026-11-18

- Se corrigió el parámetro `redirectTo` del acceso Google: ahora vuelve a la ruta pública `https://cumba35.github.io/Web-Publica-Nova/multimedia-nova/`, no a `https://cumba35.github.io/Nova-APPS/` (repositorio privado que no debe usarse como URL pública).
- El cambio quedó en el archivo `multimedia-nova/index.html` mediante el commit `db403a2b8092e744a6c9bdd2410ae0c2576ba09a`.
- Pendiente validar que la URL exacta esté permitida en Supabase Auth Redirect URLs y completar una prueba real de Google OAuth desde Android. No se declara completada la autenticación hasta esa prueba.


## Menú global y cuenta — 2026-11-18

- Todas las páginas HTML deben cargar exactamente una vez `assets/js/site-navigation.js`, que incorpora el controlador compartido de cuenta y menú.
- El único control global para abrir el panel es el icono circular de usuario; la navegación antigua del encabezado permanece oculta para evitar controles duplicados.
- El panel agrupa Cuenta de usuario, Ajustes de esta página, apariencia clara/oscura, Otras páginas NOVA y Donaciones.
- El botón expone `aria-controls` y `aria-expanded`; Escape cierra el panel y devuelve el foco al botón.
- El validador comprueba el cargador compartido y rechaza botones de menú antiguos. El despliegue verifica también la ruta pública de Fútbol Nova.
- Límite de verificación: los workflows comprueban estructura, enlaces, despliegue HTTPS y secretos; no sustituyen una prueba interactiva con una cuenta real de Google/Supabase ni verifican cambios de perfil en producción.


### Endurecimiento del menú global — 2026-11-18 (continuación)

- El cambio de apariencia tolera que el navegador bloquee `localStorage`: el tema sigue aplicándose durante la página aunque no pueda persistirse.
- Los rótulos del control de apariencia indican la acción disponible (cambiar a claro/oscuro) y su estado se expone mediante `aria-pressed`.
- El modo claro incluye estilos específicos para Multimedia Nova y Fútbol Nova, además de los estilos generales del portal.
- La validación estática comprueba que el controlador compartido contiene inicio de sesión Google, edición de perfil, cierre de sesión, persistencia de tema, accesibilidad y cierre con Escape.
- Las pruebas de GitHub Actions no pueden sustituir una autorización OAuth real ni confirmar cambios de perfil en una cuenta del propietario; esa comprobación requiere una sesión interactiva autorizada.


## Investigación de código abierto y evolución social — 2026-11-18

- Se añadió el inventario de repositorios públicos revisados, estado de licencias, compatibilidad técnica, propuesta de red social estilo Facebook, recomendador transparente, arquitectura, privacidad y etapas de implementación: [docs/OPEN_SOURCE_RESEARCH_AND_SOCIAL_ROADMAP.md](docs/OPEN_SOURCE_RESEARCH_AND_SOCIAL_ROADMAP.md).
- La documentación distingue referencias de código que podrían reutilizarse de proyectos cuya licencia todavía no se ha confirmado. No se copió código de terceros ni se habilitaron funciones sociales sin backend y controles de acceso.
- Los datos personales, publicaciones, mensajes y actividad de usuarios deben permanecer en el backend protegido, nunca en este repositorio público.


## NOVA Social — primera versión funcional

- Se añadió `/nova-social/` con publicaciones de texto y enlaces HTTPS, etiquetas, privacidad de publicación, feed «Para ti», «Siguiendo» y cronológico.
- Incluye perfiles públicos/privados, seguir/dejar de seguir, solicitudes de seguimiento, reacciones, comentarios, guardados, compartir enlaces, bloqueo/desbloqueo, reportes y notificaciones internas.
- El recomendador inicial es heurístico y explicable: temas elegidos, cuentas seguidas, actualidad y diversidad de autores. No usa mensajes privados ni datos de otras aplicaciones.
- La base de datos usa diez tablas sociales separadas y RLS; solo usuarios autenticados pueden consultar las tablas sociales. Los reportes se pueden enviar, pero la cola de moderación administrativa aún requiere su interfaz protegida.
- Los diez archivos SQL están guardados en `supabase/migrations/` con las versiones del historial de producción `Nova-Nexus`; `NOVA-STAGING` registró los mismos nombres con versiones remotas distintas. La correspondencia exacta de los diez pares está en `docs/SOCIAL_FEATURES_IMPLEMENTATION.md`.
- Pruebas de RLS ejecutadas en NOVA-STAGING con cuentas ficticias dentro de una transacción revertida; no se guardaron datos de prueba.
- La primera versión no habilita imágenes/vídeos, notificaciones push, mensajes privados, federación ActivityPub ni integraciones externas automáticas. Los bloqueos se pueden revisar y deshacer desde «Cuentas bloqueadas».
- Documentación técnica: [Social implementation](docs/SOCIAL_FEATURES_IMPLEMENTATION.md) y [External integrations](docs/EXTERNAL_SOCIAL_INTEGRATIONS.md) y [Open-source research](docs/OPEN_SOURCE_RESEARCH_AND_SOCIAL_ROADMAP.md).


## Repositorio canónico de publicación — 2026-12-02

- **Único origen de GitHub Pages:** [Cumba35/Web-Publica-Nova](https://github.com/Cumba35/Web-Publica-Nova), rama `main`.
- **URL publicada:** https://cumba35.github.io/Web-Publica-Nova/.
- `Nova-Nexus-C35/Web-Publica-Nova` es únicamente la copia espejo de respaldo/sincronización: puede ejecutar validaciones, pero su workflow no despliega GitHub Pages.
- El workflow aplica esta regla mediante la condición `github.repository == 'Cumba35/Web-Publica-Nova'` en el job `deploy`. Así se evita publicar dos sitios desde dos copias.
- Los repositorios fuente, incluido `Nova-APPS`, permanecen privados y no son orígenes de GitHub Pages.


## NOVA IA — restauración del despliegue Railway — 2026-12-02

- Se restableció la conexión de Railway con el repositorio fuente privado `Cumba35/Nova-IA`, rama `main`, directorio `/backend`.
- El nuevo despliegue de `nova-ia-api` (`4a40d68c-c104-4879-9a6c-1ea69f7fae98`) terminó con estado `SUCCESS` el 2 de diciembre de 2026.
- El servicio conserva el dominio `https://nova-ia-api-production.up.railway.app/`.
- Este resultado confirma el despliegue, pero no equivale a una prueba de `/health`, autenticación multiusuario ni conversación web. La interfaz pública de chat continúa deshabilitada hasta completar esas pruebas.
- La autenticación Google/Supabase sigue pendiente de comprobar con una sesión real y de confirmar las URL de redirección autorizadas.

## NOVA account session indicator — 2026-12-03

Supabase Auth logs confirmed a successful Google login event and a successful /callback response (HTTP 302) for the account test on 2026-12-03. The issue reported was that the public site's account control did not visibly indicate the active session.

Updated `assets/js/account.js` to display a persistent session status beside the account button, refresh the session when the page becomes visible, and provide clearer status/error feedback. This is a frontend presentation/recovery improvement; it does not by itself certify a full security review or authorize enabling the public NOVA IA chat.

The change was applied to both repository copies and their file blob SHA was verified identical: `0f3d80ff0b776ce4ccb0369a69bd66dda87cf43a`.

## NOVA IA — corrección de intercambio PKCE — 2026-12-03

El usuario confirmó que Google redirigía a `/nova-ia/` con un parámetro `?code=`, pero la interfaz indicaba que no había sesión. Se cambió el manejo del callback: `detectSessionInUrl` se desactiva en el cliente compartido y `assets/js/account.js` intercambia explícitamente el código mediante `supabase.auth.exchangeCodeForSession(code)` antes de consultar/mostrar la sesión. El parámetro `code` se elimina de la URL únicamente después de un intercambio exitoso; los errores se muestran en el estado de cuenta.

Los cambios se aplicaron en ambas copias públicas y se verificaron SHA idénticos:
- `assets/js/account.js`: `00c442f04849d7a4311deab281419889d8932918`
- `assets/js/supabase-client.js`: `d0c201c7540540786f9af39c1f31b1ed772bc765`

El código OAuth compartido por el usuario es de un solo uso y de corta duración; no debe reutilizarse. Tras la publicación, debe iniciar un flujo Google nuevo en el mismo navegador/dispositivo que inició la autorización PKCE. La sesión visible aún requiere prueba de extremo a extremo.


## NOVA IA — corrección de clave pública Supabase — 2026-12-03

El usuario reportó el error de autenticación `Invalid API key`. Se consultaron las claves publishable activas del proyecto Supabase `suirbghmnuxixktzkrze` y se comparó el valor configurado en `assets/js/supabase-client.js`. La clave del frontend tenía una diferencia de un carácter respecto de la clave publishable activa. Se corrigió el valor en el cliente compartido. No se modificó ni publicó ninguna clave secreta o `service_role`.

La comparación previa confirmó que `assets/js/supabase-client.js` y este README eran idénticos en ambas copias antes del cambio. La corrección se aplicó en ambos repositorios. Pendiente: comprobar los SHA posteriores, confirmar el despliegue del repositorio canónico `Cumba35/Web-Publica-Nova` y repetir el inicio de sesión Google para validar la sesión de extremo a extremo. El chat público permanece deshabilitado hasta superar esa prueba.


## NOVA IA — resultado de prueba de inicio de sesión — 2026-12-03 03:02 UTC

El usuario confirmó que, después de corregir la clave publishable de Supabase en `assets/js/supabase-client.js`, NOVA IA pudo iniciar sesión correctamente. El workflow canónico `Deploy Web Publica Nova` para el commit `3d9a06d855ea0578457a32f55d7a9c7e69b03f6e` terminó con conclusión `success` (run 333). La auditoría separada de Gitleaks terminó en `failure` porque clasificó la clave publishable pública del frontend como `generic-api-key`; no identificó una clave `service_role` ni una credencial secreta. Este hallazgo queda pendiente de tratar mediante configuración segura del escáner.

La autenticación inicial queda confirmada por el reporte del usuario. Aún falta verificar persistencia tras recargar/cerrar y volver a abrir la página, así como comprobar autorización y endpoints antes de habilitar el chat público. Mantener el chat público deshabilitado hasta completar esas pruebas.


## NOVA IA — persistencia de sesión confirmada — 2026-12-03 03:03 UTC

Después de la confirmación inicial del inicio de sesión, el usuario informó que la sesión de NOVA IA se mantiene activa tras recargar/volver a abrir la página. Esto confirma la persistencia de la sesión en la prueba interactiva realizada desde su navegador/dispositivo.

La autenticación y su persistencia quedan confirmadas según la prueba reportada por el usuario. Aún no se consideran validados la autorización de todas las operaciones, los endpoints protegidos, ni la seguridad completa del backend. La interfaz pública de chat debe permanecer deshabilitada hasta completar esas comprobaciones. Sigue pendiente resolver el falso positivo de Gitleaks para la clave publishable pública mediante una excepción precisa y segura, sin excluir el archivo completo ni debilitar el escaneo.


## NOVA IA — ventana de chat global — 2026-12-03

- El botón flotante global abre una ventana integrada que carga la conversación central de `/Web-Publica-Nova/nova-ia/?embedded=1`; también permite minimizar, cerrar o abrir el chat completo.
- El chat se publica desde este repositorio, sin cargar el frontend desde `Nova-APPS` ni exponer repositorios fuente.
- `nova-ia/chat.js` reutiliza la sesión compartida Supabase Auth y llama a la Edge Function `nova-ia` con JWT obligatorio. La función se verificó activa en versión 49 con `verify_jwt=true`; el servidor decide roles y permisos.
- El frontend usa únicamente la clave publishable. No se expone el backend FastAPI ni el panel administrativo de bots como chat público.
- La ventana embebida no vuelve a montar el lanzador, y el ID de conversación se conserva temporalmente en `sessionStorage` separado por usuario.
- Los cambios requieren CI/despliegue y una prueba real desde Android con sesión autenticada antes de declarar el chat E2E operativo.


## NOVA Engine — navegador como plataforma principal

- **Página pública:** https://cumba35.github.io/Web-Publica-Nova/nova-engine/
- NOVA Engine adopta una arquitectura *browser-first*: el navegador será el entorno principal de ejecución, desarrollo y uso del editor.
- La dirección técnica contempla un núcleo compartido compilado a WebAssembly, una capa web de interfaz e integración con APIs del navegador, y un adaptador gráfico con WebGPU y alternativa WebGL2 cuando corresponda.
- PC y Android serán destinos compatibles construidos alrededor del mismo núcleo y formato de proyecto; no serán la base de la que dependa la versión web.
- Esta decisión define la arquitectura objetivo, no certifica que el editor, el runtime o la exportación estén terminados. La ficha pública comunica expresamente el estado real y no presenta una demo inexistente.
- El código fuente y la documentación interna permanecen en los repositorios privados de NOVA Engine.


## Comunidad NOVA y publicación de proyectos — 2026-12-27

- Nova Nexus publica la convocatoria para colaboradores de los proyectos NOVA en desarrollo: https://cumba35.github.io/Web-Publica-Nova/nova-nexus/#colabora.
- Nova Apps incorpora el portal público de proyectos comunitarios: https://cumba35.github.io/Web-Publica-Nova/nova-apps/proyectos/.
- Los usuarios registrados pueden crear proyectos, cargar archivos al bucket privado, elegir visibilidad, editar su ficha y enviar el proyecto a revisión. La publicación pública conserva atribución e ID NOVA.
- Los proyectos comunitarios permanecen separados del catálogo oficial. La promoción a recursos finales exige revisión administrativa y verificación.
- El frontend comunitario usa el cliente Supabase compartido del portal, la sesión Google existente y la Edge Function autenticada `nova-projects`; no se exponen claves de servicio.
- El menú de cuenta global enlaza a la convocatoria y al portal de creación desde todas las páginas públicas.
- La actualización visual compartida toma como referencia las fichas de creadores y controles de publicación de itch.io/Modrinth y las pautas de contribución de GitHub. Las licencias, autoría, privacidad y estados se muestran antes de publicar.


## Reinos de Ceniza: página oficial y recompensas diarias — 2026-12-30

- Página pública: https://cumba35.github.io/Web-Publica-Nova/reinos-de-ceniza/.
- La ficha está enlazada desde el portal principal y desde Nova Nexus.
- La sección de códigos consulta la Edge Function `reinos-daily-codes`; muestra los códigos de experiencia y Xendrias publicados por el servidor, su fecha UTC y la validez.
- El feed `reinos-de-ceniza/updates.json` queda como fuente de notas de versión. No se inventan números de versión ni se muestran cambios como publicados hasta que exista una actualización confirmada.
- La página distingue los pilares de diseño de las funciones terminadas y muestra el estado real del proyecto: preproducción, Android como plataforma objetivo y prototipo 2D heredado no equivalente al juego final.
