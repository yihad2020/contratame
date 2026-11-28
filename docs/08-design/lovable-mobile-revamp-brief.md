# UI-03 — Brief maestro para prototipo visual en Lovable

**Estado:** dirección visual aprobada; traducción nativa registrada en `IMP-018`
**Plataforma objetivo de producción:** Android / Expo SDK 57 / React Native / Expo Router
**Herramienta de prototipado:** Lovable, en un proyecto independiente y sin backend
**Alcance funcional preservado:** `MOD-01..MOD-13`

## 1. Propósito

Crear un prototipo navegable, estático y mobile-first que reemplace la dirección visual genérica actual de Contrátame! por una experiencia propia, creíble para Bolivia y coherente con un marketplace de oficios.

Lovable se utiliza únicamente para explorar y aprobar presentación, jerarquía, navegación, componentes, contenido de interfaz e interacción. El resultado no es código de producción y no autoriza cambios en entidades, reglas, estados, RPC, RLS, privacidad, seguridad ni arquitectura.

La adopción aprobada se realiza manualmente sobre los componentes React Native existentes. No se integra ni se ejecuta el código web generado por Lovable dentro de la aplicación.

## 2. Frontera obligatoria

- No conectar Supabase ni otro backend.
- No solicitar ni almacenar credenciales.
- No usar datos reales de usuarios.
- No implementar autenticación real, pagos, mapas reales, carga de archivos ni tiempo real.
- No conectar el repositorio de producción durante la exploración inicial.
- Usar datos ficticios claramente identificables como fixtures del prototipo.
- Conservar todos los estados y capacidades documentados; si falta una regla, representar la interfaz como pendiente y no inventarla.
- Diseñar para una futura traducción manual a React Native; evitar que el diseño dependa de efectos exclusivos del navegador.

## 3. Dirección de producto

Contrátame! es un marketplace móvil que conecta clientes con trabajadores independientes: electricistas, plomeros, limpieza, carpintería, construcción, jardinería, pintura, mecánica y otros oficios manuales.

Contexto inicial:

- Bolivia.
- Android primero.
- Santa Cruz de la Sierra como foco geográfico inicial.
- Idioma principal: español claro y cotidiano.
- Moneda: bolivianos, presentada como `Bs`.
- Los usuarios normales pueden contratar servicios; convertirse en trabajador es una capacidad adicional, no una cuenta separada.

## 4. Concepto visual: “Oficio local, confianza visible”

La interfaz debe sentirse como una herramienta cotidiana construida para contratar trabajo real, no como una plantilla SaaS, una fintech o un dashboard generado por IA.

Sensación buscada:

- humana, directa y competente;
- local sin recurrir a folclore literal;
- enérgica pero sobria;
- táctil, utilitaria y claramente Android;
- densa cuando el trabajo lo exige, pero nunca abarrotada;
- confiable para coordinar acceso a domicilios, pagos acordados y trabajo presencial.

Referencias abstractas permitidas:

- señalética pintada de talleres y comercios de barrio;
- etiquetas de herramientas, libretas de trabajo y órdenes de servicio;
- luz cálida de Santa Cruz y materiales honestos;
- fotografía documental de personas trabajando, no fotografías corporativas posadas.

No usar banderas, patrones andinos decorativos, monumentos ni clichés culturales como atajo visual.

## 5. Lenguaje visual

### Color

- Azul de marca como acción y reconocimiento, no como bloque dominante en todas las pantallas.
- Verde como acento de confianza, disponibilidad, aprobación y verificación cuando corresponda.
- Azul tinta oscuro para texto y barras de navegación.
- Fondo cálido muy claro, semejante a papel o cal, en lugar de gris SaaS azulado.
- Blanco reservado para superficies que realmente necesitan separación.
- Amarillo de seguridad u ocre únicamente como acento funcional y muy limitado.
- Rojo solo para error, bloqueo, rechazo o acciones destructivas.

Evitar gradientes, brillos, glassmorphism, blobs, fondos neón y superficies translúcidas apiladas.

### Tipografía

- Encabezados con personalidad editorial, compactos y firmes.
- Texto de interfaz altamente legible en pantallas Android económicas.
- Diferenciar encabezados, cifras/precios, etiquetas y cuerpo sin depender de demasiados tamaños.
- Evitar texto diminuto, mayúsculas prolongadas y espaciado de letras ornamental.

Para el prototipo web se puede usar una pareja como `Bricolage Grotesque` + `Inter`, siempre que exista un fallback limpio. La implementación nativa elegirá posteriormente una equivalencia compatible con Expo.

### Forma y profundidad

- Radios moderados: 10–16 px; píldoras solo para estados, filtros y selecciones compactas.
- Bordes visibles y separadores útiles.
- Sombras casi inexistentes; usar jerarquía, color de superficie y borde.
- Botones principales sólidos, anchos y con verbos claros.
- No colocar todo dentro de tarjetas. Priorizar listas, secciones abiertas y divisores.
- Iconos de una sola familia, outline/filled según estado.
- Área táctil mínima equivalente a 48 px.

### Fotografía e ilustración

- Reservar fotografía para autenticación, cabeceras selectas y perfiles/portafolio.
- Priorizar imágenes documentales de oficios y contextos bolivianos plausibles.
- No usar fotografías genéricas de oficina, apretones de manos o personas señalando laptops.
- La mascota —oso amistoso con camiseta azul atendiendo un teléfono— aparece solo en splash, onboarding o estados vacíos importantes.

## 6. Antipatrones prohibidos

- Dashboard de métricas para el cliente.
- Cuadrículas de tarjetas flotantes idénticas.
- Tarjetas dentro de tarjetas.
- Cabecera azul enorme repetida en todas las rutas.
- “Hero” de marketing dentro de la aplicación autenticada.
- Barras decorativas de carga o porcentajes falsos.
- FAB sin acción primaria inequívoca.
- Emojis como iconografía permanente.
- Gradientes y glassmorphism.
- Exceso de badges.
- Texto genérico como “Impulsa tu experiencia” o “Todo en un solo lugar”.
- Contenido inventado que implique funciones no existentes.
- Coordenadas privadas, identificadores UUID o metadatos técnicos visibles.

## 7. Arquitectura de navegación que debe conservarse

Barra inferior persistente con cinco destinos:

1. Inicio.
2. Explorar.
3. Solicitudes.
4. Chat.
5. Mi perfil.

Las pantallas de detalle usan navegación de retorno. Notificaciones se abren desde la cabecera. Favoritos, reportes, verificación y perfil profesional se acceden desde Mi perfil o desde acciones contextuales existentes. Premium pertenece a una segunda versión.

## 8. Pantallas ancla de alta fidelidad

Estas pantallas definen primero el sistema visual y deben quedar completas antes de expandir variantes:

### A. Inicio

- Saludo breve y contexto local.
- Acción principal `Necesito un servicio`.
- Entrada clara a explorar profesionales.
- Resumen de actividad reciente realista, sin métricas decorativas.
- Entrada secundaria a `Mi perfil profesional`, adaptada al estado del trabajador.
- Notificaciones visibles pero no dominantes.
- Barra inferior completa.

### B. Explorar profesionales

- Búsqueda por oficio o servicio.
- Filtros de categoría, cercanía y precio sin convertir la pantalla en formulario.
- Resultados en filas o tarjetas horizontales de alta información.
- Nombre, oficio, zona pública, distancia cuando esté disponible, calificación, modalidad de precio y verificación gratuita.
- Nunca mostrar ubicación privada exacta.
- Estados de carga, sin resultados, error y paginación.

### C. Perfil público del trabajador

- Identidad profesional y aprobación/verificación gratuita claramente presentadas; Premium no debe confundirse con confianza.
- Zona pública y radio de servicio, sin coordenadas privadas.
- Biografía, servicios, disponibilidad, portafolio y reseñas.
- Acciones: favorito, reportar y `Solicitar servicio`.
- El CTA debe permanecer claro en una pantalla larga.

### D. Nueva solicitud

- Flujo enfocado en descripción, preferencias opcionales de fecha/hora, presupuesto de referencia y ubicación privada del trabajo.
- Revisión final antes de enviar.
- Explicar visualmente qué ubicación ve el profesional y qué información permanece privada.
- Preferencias de fecha y hora independientes; no presentarlas como reserva definitiva.

### E. Detalle de solicitud y cotizaciones

- Estado actual y siguiente acción legible.
- Datos del trabajo y ubicación según permisos.
- Conversación vinculada.
- Cotizaciones del trabajador con precio, mensaje y vigencia.
- Al aceptar una cotización, pedir fecha y hora definitivas completas; usar preferencias existentes solo como prellenado editable.
- Aceptación deshabilitada hasta que exista horario final válido.

### F. Detalle de contratación

- Progreso vertical o secuencial: `Programado → En progreso → Esperando confirmación → Completado`.
- Fecha/hora definitiva, trabajo acordado, participantes y dirección privada autorizada.
- Acciones distintas para cliente y profesional.
- Acceso a chat, reporte y reseña cuando corresponda.
- Cancelación/disputa no debe inventarse porque continúa pendiente.

### G. Chat

- Lista de conversaciones vinculadas a solicitudes reales.
- Conversación con contexto persistente del trabajo.
- Mensajes propios/ajenos claramente diferenciados sin burbujas exageradas.
- Mensajes de sistema preservan su comportamiento especial.
- Entrada de texto normalizada de 1–2.000 caracteres y contador cerca del límite.
- Estados de conversación activa/cerrada, envío, error y reconexión.

### H. Mi perfil

- Resumen de identidad y correo.
- Grupos: profesional, actividad y cuenta.
- Edición de nombre, apellido y teléfono.
- Accesos a perfil profesional, verificación, favoritos y reportes.
- Cierre de sesión claramente separado.
- Evitar apariencia de menú de configuración genérico de iOS.

## 9. Familias adicionales que el prototipo debe cubrir

### Autenticación y cuenta

- Iniciar sesión.
- Crear cuenta con nombre, apellido, correo, contraseña y teléfono opcional.
- Verificar correo.
- Restauración/carga de sesión sin mostrar fugazmente contenido protegido.
- Cuenta suspendida.
- Cuenta desactivada.
- Error de perfil/cuenta con reintento seguro.

### Perfil profesional y aprobación

- Introducción al perfil profesional.
- Seis pasos: datos profesionales, servicios/precios, disponibilidad, zona, portafolio, revisión/envío.
- Estados `draft`, `pending_approval`, `approved`, `rejected`, `suspended`.
- Rechazado puede corregir y reenviar el mismo perfil.
- La aprobación/verificación administrativa es gratuita; Premium será opcional y separado en la versión 2.

### Solicitudes, cotizaciones y bookings

- Lista de solicitudes con perspectivas cliente/profesional donde aplique.
- Detalle de solicitud.
- Crear/revisar cotización.
- Aceptación con confirmación de horario.
- Lista de trabajos.
- Detalle y transiciones de ciclo.
- Reseña de trabajo completado.

### Actividad y confianza

- Notificaciones con leído/no leído, historial y tiempo relativo.
- Favoritos con vacío, lista y eliminación.
- Crear reporte privado.
- Lista de mis reportes.
- Detalle del reporte con estado.
- Verificación profesional gratuita derivada de la aprobación administrativa. La futura pantalla Premium de la versión 2 mostrará Bs 50 mensuales, sin inventar beneficios ni proveedor todavía.

## 10. Estados y permisos que deben verse en UI

- Todo usuario autenticado normal puede actuar como cliente.
- Cliente no es un rol exclusivo.
- Capacidad profesional proviene del perfil de trabajador.
- Privilegios administrativos están separados y no aparecen como selector editable.
- Solo trabajadores aprobados y activos aparecen públicamente.
- Aprobación administrativa es gratuita.
- Premium será opcional, costará Bs 50 mensuales y no concederá aprobación, verificación ni reputación.
- Estados suspendido/desactivado bloquean acceso conforme al producto.
- Acciones no autorizadas no deben parecer disponibles.
- La UI nunca sustituye controles RLS/backend; el prototipo solo comunica el estado.

## 11. Privacidad que el diseño debe comunicar

- La zona pública del trabajador es aproximada y apta para búsqueda.
- La ubicación exacta de la base del trabajador es privada.
- La ubicación exacta de una solicitud es separada, privada y accesible solo a participantes autorizados según el ciclo.
- No mostrar latitud/longitud crudas.
- Diferenciar con texto breve `Zona pública` y `Dirección privada`.
- Portafolio, conversaciones, reportes y documentos administrativos respetan sus fronteras existentes.

## 12. Fixtures del prototipo

Los siguientes ejemplos son exclusivamente visuales:

- Cliente: `María Fernanda`.
- Profesional: `Carlos Rojas`, electricista, `Equipetrol Norte`, 4,8 estrellas.
- Servicio: `Instalación de tomacorrientes`, `Desde Bs 120`.
- Solicitud: `Revisar cortocircuito en la cocina`.
- Preferencia: `viernes 18 de diciembre`, `por la tarde`.
- Reserva definitiva de ejemplo: `18 dic, 15:30`.
- Estados: pendiente, cotizada, programada, en progreso, confirmación pendiente y completada.

No presentar los fixtures como usuarios reales ni como datos conectados.

## 13. Comportamiento responsive del prototipo

- Diseñar primero para 390 × 844 px.
- Verificar 360 × 800 y 412 × 915 px.
- En escritorio, mostrar la aplicación en un lienzo de ancho móvil o adaptar el contenido sin convertirlo en dashboard de escritorio.
- Respetar safe areas, teclado, scroll, barra inferior y CTA persistentes.
- Formularios largos deben seguir siendo utilizables con teclado visible.

## 14. Entregables esperados de Lovable

1. Prototipo navegable con todas las familias indicadas.
2. Las ocho pantallas ancla con fidelidad alta.
3. Variantes cliente/profesional y estados críticos.
4. Página interna `Sistema visual` con:
   - colores y usos;
   - tipografía y escala;
   - espaciado y radios;
   - botones, campos, chips, filas, tarjetas, estados y navegación;
   - ejemplos correctos e incorrectos.
5. Página interna `Mapa de pantallas` con rutas y conexiones.
6. Controles visibles para recorrer fixtures/estados del prototipo sin autenticación real.
7. Sin publicación pública automática.

## 15. Prompt inicial para Lovable

```text
Crea un proyecto NUEVO e independiente llamado “Contrátame! — Mobile Design Prototype”.

Quiero un prototipo web navegable y estático que represente el rediseño completo de una aplicación Android construida realmente con React Native + Expo. No conectes backend, Supabase, autenticación, APIs, almacenamiento ni datos reales. No publiques el proyecto. Usa únicamente fixtures locales y deja claro en la interfaz interna que es un prototipo visual.

Contrátame! es un marketplace móvil boliviano para contratar trabajadores independientes: electricistas, plomeros, limpieza, carpintería, construcción, jardinería, pintura, mecánica y otros oficios. El foco inicial es Santa Cruz de la Sierra. Todo el texto visible debe estar en español natural y la moneda debe mostrarse como Bs.

La dirección visual se llama “Oficio local, confianza visible”. Debe sentirse humana, directa, competente, táctil y propia de un servicio local. Inspírate de forma abstracta en señalética de talleres, órdenes de trabajo, etiquetas de herramientas, luz cálida y fotografía documental. No uses folclore literal ni clichés bolivianos.

Usa azul de marca para acciones, verde para confianza/aprobación/verificación, azul tinta oscuro para texto y un fondo cálido casi blanco. Evita por completo gradientes, glassmorphism, blobs, neón, tarjetas flotantes repetitivas, dashboards de métricas, tarjetas dentro de tarjetas, sombras excesivas, FAB arbitrarios y texto genérico de startup. No pongas todo dentro de tarjetas. Usa listas, secciones abiertas, bordes y divisores. Diseña para 390 × 844 px, verifica 360 × 800 y 412 × 915, objetivos táctiles de al menos 48 px y patrones Android reconocibles.

Conserva una barra inferior de cinco destinos: Inicio, Explorar, Solicitudes, Chat y Mi perfil. Las pantallas de detalle deben tener retorno. Las notificaciones se abren desde la cabecera.

Construye primero ocho pantallas ancla de alta fidelidad: Inicio; Explorar; Perfil público del trabajador; Nueva solicitud; Detalle de solicitud y cotizaciones; Detalle de contratación; Chat; Mi perfil. Después extiende el mismo sistema a: iniciar sesión, crear cuenta, verificar correo, estados de cuenta bloqueada/error; onboarding profesional de seis pasos; estados draft/pending_approval/approved/rejected/suspended; listas de solicitudes y trabajos; crear cotización; aceptar cotización con fecha y hora definitivas; reseña; notificaciones; favoritos; crear/listar/ver reportes; verificación profesional gratuita. Premium queda para una segunda versión.

Reglas que la interfaz debe respetar:
- todo usuario autenticado normal puede contratar como cliente;
- cliente no es un rol exclusivo;
- trabajador es una capacidad adicional;
- solo trabajadores activos y aprobados aparecen públicamente;
- aprobación administrativa es gratuita;
- la verificación profesional deriva de la aprobación administrativa y es gratuita;
- Premium es una suscripción separada de Bs 50 mensuales para la segunda versión y nunca reemplaza aprobación o verificación;
- fecha y hora preferidas de una solicitud son opcionales e independientes;
- aceptar una cotización exige confirmar fecha y hora finales completas;
- no inventes cancelación ni disputas;
- nunca muestres ubicación privada exacta de trabajadores, coordenadas crudas, UUID ni metadatos técnicos;
- distingue zona pública de trabajador y dirección privada del trabajo;
- chat solo existe vinculado a una solicitud real;
- mensajes de usuario admiten 1–2.000 caracteres después de normalizar espacios y muestran contador cerca del límite;
- reportes y moderación son privados.

Usa fixtures claramente ficticios: María Fernanda como cliente; Carlos Rojas como electricista en Equipetrol Norte, 4,8 estrellas; servicio “Instalación de tomacorrientes” desde Bs 120; solicitud “Revisar cortocircuito en la cocina”; horario final de ejemplo 18 dic, 15:30.

Incluye estados loading, empty, error, disabled, offline/retry cuando sean útiles, y variantes cliente/profesional. Crea además una pantalla interna “Sistema visual” con tokens y componentes, y una pantalla “Mapa de pantallas” con el flujo navegable. Incluye un selector de escenarios para revisar estados sin autenticación real.

No conviertas esto en una landing page. Debe abrir directamente como una aplicación móvil funcional de demostración. Antes de construir, sintetiza la dirección visual y asegúrate de que cualquier decisión adicional sea puramente de presentación y no una regla de negocio nueva.
```

## 16. Criterio para trasladar a Expo

Una pantalla solo podrá pasar del prototipo a producción cuando:

- su comportamiento exista ya en la documentación o implementación;
- no agregue estados ni reglas;
- preserve la privacidad y autorización existentes;
- pueda expresarse con componentes React Native mantenibles;
- tenga estados de carga, vacío, error y deshabilitado pertinentes;
- funcione en Android con safe areas, teclado y accesibilidad;
- sea aprobada visualmente antes de implementar el siguiente grupo.
