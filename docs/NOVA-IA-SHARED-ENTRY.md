# Acceso compartido a NOVA IA

Fecha de actualización: 2026-12-03

El portal público `Web-Publica-Nova` es el único origen de publicación de las páginas del ecosistema. El acceso flotante global a NOVA IA se sirve desde este repositorio y abre la conversación central dentro de una ventana integrada.

## Recursos publicados

- CSS del lanzador: `/Web-Publica-Nova/assets/css/nova-assistant-launcher.css`
- JavaScript del lanzador: `/Web-Publica-Nova/assets/js/nova-assistant-launcher.js`
- Página de conversación: `/Web-Publica-Nova/nova-ia/`
- URL de la ventana integrada: `/Web-Publica-Nova/nova-ia/?embedded=1`

El botón flotante abre una ventana con iframe, permite minimizar/cerrar y ofrece «Abrir completa». En móvil la ventana ocupa la pantalla para que el chat sea usable. La página embebida no monta otro lanzador, evitando recursión.

## Autenticación y conversación

- El chat reutiliza el cliente y la sesión compartidos de Supabase Auth mediante `assets/js/supabase-client.js`.
- Los mensajes se envían a la Edge Function `nova-ia` con la clave publishable y el JWT de la sesión.
- La Edge Function se verificó activa en versión 49 con `verify_jwt=true`; el servidor mantiene la validación de identidad, roles y permisos. El frontend solo envía `mode: "chat"` y no ofrece un selector administrativo.
- El identificador de conversación se conserva en `sessionStorage` separado por ID de usuario. No se guardan tokens, mensajes ni datos privados en GitHub.
- El backend FastAPI de Railway y el panel administrativo de bots no se usan como endpoint de conversación pública. El panel de bots continúa separado y protegido.

## Límites de verificación

Los archivos del portal y sus dos copias se deben mantener idénticos. GitHub Actions valida estructura y despliegue, pero no sustituye una prueba interactiva con una sesión real. La prueba de inicio de sesión y envío de un mensaje desde Android debe confirmarse después de publicar; hasta entonces no se declara completada la prueba de extremo a extremo.

No publicar claves secretas, tokens GitHub, credenciales de proveedores, archivos de entorno ni paneles administrativos.


## Identidad conversacional oficial — 2026-12-03

- El nombre propio del asistente es **Nova**; **NOVA IA** es la denominación general dentro del ecosistema.
- Presentación oficial: «Hola, soy NOVA. Puedes conversar conmigo o enviarme comandos para trabajar con las funciones autorizadas de NOVA».
- Nova nunca debe decir que no tiene nombre ni que no puede tenerlo.
- A los usuarios nuevos sin apodo configurado les pregunta: «¿Con qué apodo quieres que te reconozca y te llame?».
- A los usuarios con apodo configurado los reconoce por ese apodo y no vuelve a preguntarlo innecesariamente.
