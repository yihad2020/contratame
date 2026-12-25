# Contrátame! — Requisitos de MOD-04

## Marketplace / Explorar

**Módulo:** `MOD-04`  
**Estado:** Completo y validado  
**Implementación:** `IMP-006`

## 1. Reglas aprobadas

- El marketplace está disponible para usuarios autenticados, con correo confirmado y cuenta `active`.
- La elegibilidad pública se impone en PostgreSQL: cuenta `active`, worker `approved`, categoría activa y servicio coincidente activo.
- Workers `draft`, `pending_approval`, `rejected` o `suspended`, cuentas no activas y servicios inactivos nunca aparecen.
- La aplicación nunca recibe `private_location`; el mapa obtiene únicamente un punto público aproximado derivado en PostgreSQL sobre una cuadrícula cercana a 2 km.
- La búsqueda usa una RPC controlada `SECURITY DEFINER`, `search_path = ''`, objetos calificados y permiso solo para `authenticated`; no se concede lectura pública amplia sobre tablas privadas.
- Una ubicación de cliente es opcional, se mantiene solo en memoria durante la búsqueda y se usa con PostGIS sin seguimiento continuo.
- No hay calificaciones, conteos de reseñas, estrellas, popularidad ni recomendación hasta que exista reputación real.
- Cada fila representa un worker y el servicio activo coincidente elegido determinísticamente; el mismo worker no se duplica dentro de una página.

## 2. Requisitos funcionales y aceptación

### RF-031 — Explorar workers públicamente elegibles

El usuario podrá obtener resultados reales de trabajadores disponibles para publicación.

**Aceptación:** la RPC exige una cuenta confirmada y activa; aplica en backend `profiles.account_status = 'active'`, `worker_profiles.approval_status = 'approved'`, `service_categories.active = true` y `worker_services.active = true`; no depende de filtros cliente; los demás estados no aparecen en ninguna página.

### RF-032 — Buscar por texto

El usuario podrá buscar por título y descripción del servicio, categoría y contenido profesional relevante.

**Aceptación:** la consulta recorta el texto, limita su longitud, compara sin distinguir mayúsculas y minúsculas y usa PostgreSQL; una búsqueda vacía equivale a no filtrar y una entrada inválida se rechaza sin exponer error SQL.

### RF-033 — Filtrar resultados

El usuario podrá combinar categoría, ciudad, departamento, tipo de precio, rango de precio, experiencia mínima y día de disponibilidad.

**Aceptación:** los filtros se presentan en un modal que no desplaza los resultados; se aplican en la misma RPC; precio mínimo/máximo solo coincide con servicios que tienen precio; el día usa `worker_availability.active`; valores o combinaciones inválidas se rechazan; limpiar filtros restaura la búsqueda general; cerrar el modal no ejecuta una búsqueda nueva.

### RF-034 — Usar proximidad opcional

El usuario podrá solicitar permiso de ubicación en primer plano para buscar workers que atienden su posición.

**Aceptación:** denegar o fallar el permiso no bloquea la navegación general; no se inicia seguimiento continuo; PostGIS calcula la distancia desde el punto público aproximado (`public_location`), nunca desde `private_location`; solo se devuelve `distance_m`; se respeta el radio del worker y un radio adicional opcional de 1–50 km cuando el usuario lo selecciona.

### RF-035 — Paginar y actualizar resultados

Los resultados usarán páginas limitadas y orden estable.

**Aceptación:** tamaño por defecto móvil de 12 y máximo backend de 20; carga inicial, siguiente página, recarga, carga, vacío y fallo son explícitos; `total_count` determina si hay otra página; la app evita duplicados por `worker_id`; ninguna página evade elegibilidad. La experiencia de emparejamiento se muestra únicamente después de que el usuario confirma «Ver resultados» en el modal de filtros, durante un mínimo de cinco segundos y hasta que la RPC termine, sin porcentajes, conteos ni resultados inventados. La entrada inicial, el cambio de categoría, la búsqueda textual, la recarga y la paginación usan estados de carga normales y no abren esa experiencia. Los criterios visibles usan únicamente valores aplicados reales y omiten los ausentes.

### RF-036 — Ordenar con datos actuales

El usuario podrá ordenar solo mediante datos existentes y comparables.

**Aceptación:** orden predeterminado determinístico; distancia solo con ubicación; experiencia descendente disponible; precio ascendente solo cuando se eligió un tipo comparable `hourly`, `daily` o `fixed`; no existe orden por reputación, popularidad ni “recomendado”.

### RF-037 — Cargar categorías reales

Explorar cargará categorías activas administradas en `service_categories` y presentará las cinco categorías visuales aprobadas para la primera versión.

**Aceptación:** los identificadores y nombres proceden del catálogo real y se ordenan por `sort_order`; la interfaz muestra únicamente Electricidad, Plomería, Carpintería, Construcción y Limpieza, que cuentan con banner aprobado; no crea tarjetas de relleno para categorías sin recurso visual; una falla de catálogo se presenta como error recuperable y no fabrica contenido. La limitación es de presentación y no elimina registros de la base de datos.

### RF-038 — Presentar tarjetas compactas y veraces

Cada resultado mostrará únicamente información segura y disponible.

**Aceptación:** incluye identificador público, nombre minimizado derivado, foto autorizada o iniciales de respaldo, bio, experiencia, zona pública, ciudad/departamento, radio, servicio/categoría, descripción, tipo/precio y distancia opcional; el precio usa BOB o “Precio según cotización”. La tarjeta organiza estos datos en una superficie compacta con iconografía, verificación derivada de aprobación y una acción «Ver perfil» claramente identificable; no muestra dirección exacta, coordenadas, estados internos, estrellas ni conteos ficticios.

### RF-039 — Integrar Explore con Home y navegación

La acción “Necesito un servicio” y la pestaña “Explorar” abrirán la ruta real del marketplace.

**Aceptación:** Home, Explorar y Mi perfil son destinos funcionales; no se publican pestañas de solicitudes o mensajes; la navegación protegida existente permanece activa.

### RF-040 — Establecer la transición a perfil público

Cada tarjeta ofrecerá “Ver perfil” con un contrato de ruta basado en `workerId`.

**Aceptación:** MOD-04 crea solo la ruta segura mínima y no consulta ni inventa el perfil público completo; MOD-05 podrá reemplazar su contenido sin cambiar el identificador de navegación.

### RF-041 — Manejar estados recuperables

Explorar comunicará carga, búsqueda fallida, vacío, permiso denegado, catálogo no disponible y fallo de paginación.

**Aceptación:** el vacío dice “No encontramos profesionales con estos filtros.” y ofrece “Limpiar filtros”; los fallos permiten reintentar; un error de página conserva resultados previos; nunca se muestra el mensaje crudo de Supabase.

### RF-042 — Explorar trabajadores en un mapa interactivo

El cliente podrá visualizar en Android los trabajadores de la página actual mediante marcadores interactivos.

**Aceptación:** el mapa utiliza Google Maps, ajusta la cámara a los resultados y muestra únicamente coordenadas públicas aproximadas; tocar un marcador abre una tarjeta compacta con foto o iniciales, nombre minimizado, verificación, oficio, servicio, zona y precio, además de una acción al perfil. El mapa informa expresamente que las ubicaciones son aproximadas y nunca recibe la base privada.

## 3. Requisitos no funcionales y aceptación

### RNF-021 — Privacidad y mínimo privilegio

Las RPC serán la única lectura marketplace de datos privados relacionados. **Aceptación:** no se amplían SELECT/RLS de tablas profesionales; la búsqueda conserva su allowlist sin geometrías y la RPC del mapa devuelve solo `worker_id`, latitud y longitud aproximadas para un máximo de 20 trabajadores elegibles; ninguna devuelve snapshots, notas, estados internos, email, teléfono ni datos administrativos; `anon` no ejecuta las RPC.

### RNF-022 — Seguridad geográfica

PostGIS ejecutará distancia, cobertura y derivación de la ubicación pública. **Aceptación:** usa índices espaciales cuando corresponde, no calcula coordenadas en el cliente, nunca devuelve el punto exacto, aproxima el punto público al centro de una celda cercana a 2 km y no persiste ubicación del cliente.

### RNF-023 — Rendimiento y paginación

La búsqueda evitará N+1 e infraestructura adicional. **Aceptación:** una RPC resuelve cada página; índices parciales/compuestos y trigramas respaldan elegibilidad/filtros; límite máximo 20; orden total con `worker_id` como desempate.

### RNF-024 — Compatibilidad móvil

La experiencia seguirá Expo SDK 57, Android-first y el sistema UI existente. **Aceptación:** permiso foreground mediante `expo-location`, controles táctiles accesibles, scroll y export web compatibles; funcionalidad y claridad preceden al pulido final.

### RNF-025 — Veracidad de contenido

La UI no presentará señales inexistentes. **Aceptación:** sin reseñas, ratings, estrellas, certificación, disponibilidad “hoy” calculada, popularidad o recomendaciones hasta sus módulos correspondientes.

### RNF-026 — Mantenibilidad y tipado

Tipos, validación, servicio, componentes y pantalla permanecerán separados. **Aceptación:** TypeScript estricto, errores traducidos y lógica consultable fuera de componentes presentacionales; typecheck, lint y Jest deben pasar.

### RNF-027 — Trazabilidad y regresión

MOD-04 conservará la trazabilidad completa. **Aceptación:** `RF-031..041` y `RNF-021..027` enlazan `MOD-04`, `TEST-080..109`, la migración e `IMP-006`; las suites MOD-01/MOD-02/MOD-03 se reejecutan.

## 4. Fuera de alcance

Perfil público completo de MOD-05; solicitudes de servicio, cotizaciones, bookings, reviews, chat, notificaciones, favoritos, certificación, pagos y transacciones cliente-worker; seguimiento continuo; publicación de portafolio privado; algoritmo de recomendación o reputación.

## 5. Decisiones preservadas como pendientes

- Un radio global predeterminado de búsqueda; sin ubicación no se aplica y con ubicación solo se usa un radio adicional cuando el usuario lo selecciona.
- Reputación, certificación y perfil público completo; no se anticipan sus reglas.

## 6. Trazabilidad

| Requisitos | Módulo | Pruebas | Implementación |
|---|---|---|---|
| `RF-031..RF-042` | `MOD-04` | `TEST-080..TEST-113` | `IMP-006`, `IMP-040`, `IMP-041`, `IMP-043` |
| `RNF-021..RNF-027` | `MOD-04` | `TEST-080..TEST-113` | `IMP-006`, `IMP-040`, `IMP-041`, `IMP-043` |

## Verificación gratuita del trabajador (`IMP-025`)

- Un trabajador está verificado cuando su cuenta está activa y `worker_profiles.approval_status = 'approved'`. La verificación es gratuita, no vence y la otorga la aprobación administrativa de `MOD-03`.
- El cliente obtiene el indicador con `public.get_public_worker_verifications(uuid[])` (1 a 50 ids, solo usuarios autenticados activos). Devuelve únicamente `worker_id` e `is_verified` para trabajadores públicamente elegibles; no expone historial de aprobación, identidad del administrador, notas, ubicación privada ni campos internos de la cuenta, y no lee `certification_memberships`.
- La interfaz muestra un check verde con la etiqueta «Trabajador verificado». Nunca usa «Certificado», «Premium» ni «Pago verificado», ni sugiere garantía de calidad.
- Perfiles en borrador, pendientes, rechazados o suspendidos, y cuentas no activas, nunca muestran verificación.
- `get_public_worker_profile` y `search_marketplace_workers` no cambian; el indicador se consulta por separado para no alterar sus contratos.
