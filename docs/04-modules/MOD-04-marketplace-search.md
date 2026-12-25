# MOD-04 — Marketplace / Explorar

**Estado:** Completo y validado  
**Requisitos:** `RF-031..RF-042`, `RNF-021..RNF-027`
**Pruebas:** `TEST-080..TEST-109`  
**Registro:** `IMP-006`

## 1. Objetivo y responsabilidades

MOD-04 publica el primer marketplace funcional para clientes autenticados. Permite explorar, buscar, filtrar, ordenar y paginar workers aprobados mediante un único contrato PostgreSQL seguro; añade distancia opcional sin revelar la base privada.

## 2. Datos y frontera pública

```text
cliente active + confirmado
        │
        ▼
search_marketplace_workers(...)
        │
        ├── profiles active
        ├── worker_profiles approved
        ├── service_categories active
        ├── worker_services active
        ├── worker_availability active (filtro opcional)
        └── worker_locations.public_location (punto aproximado, PostGIS)
                    │
                    ▼
     salida explícita sin geometrías ni datos de revisión
```

La búsqueda contiene solo `worker_id`, `display_name`, bio, experiencia, zona/ciudad/departamento, radio de servicio, servicio/categoría coincidente, precio opcional, distancia opcional y `total_count`. Una segunda RPC recibe hasta 20 identificadores visibles y devuelve solo `worker_id`, latitud y longitud públicas aproximadas. `display_name` minimiza el apellido a su inicial. Ninguna RPC devuelve `profile_id`, `private_location`, `worker_approval_requests`, estado interno, contacto, email, roles ni rutas privadas de Storage.

## 3. Contrato de búsqueda

`search_marketplace_workers` acepta texto, categoría, ciudad, departamento, coordenada efímera del cliente, radio opcional, tipo/rango de precio, experiencia mínima, día de disponibilidad, orden, offset y límite.

- Texto: título/descripcion de servicio, categoría y bio, sin distinguir mayúsculas/minúsculas.
- Ubicación: exige latitud/longitud juntas; el worker debe cubrir al cliente con `service_radius_m`; el radio de búsqueda opcional limita adicionalmente a 1–50 km.
- Precio: rango solo sobre servicios con monto; ordenar por precio exige un tipo comparable concreto.
- Disponibilidad: existencia de al menos un rango activo para el día 0–6.
- Resultado: una fila por worker, eligiendo un servicio coincidente de manera determinística.
- Paginación: offset/limit sobre un orden total y estable, máximo 20 filas, con `total_count`.

## 4. Ordenamiento

- `default`: orden de categoría, título de servicio y `worker_id`.
- `distance`: distancia ascendente y `worker_id`; exige ubicación.
- `experience_desc`: años descendentes y `worker_id`.
- `price_asc`: precio ascendente y `worker_id`; exige `hourly`, `daily` o `fixed`.

No existe ranking por reputación, popularidad o recomendación en la RPC. Desde `IMP-069`, la app envía `distance` cuando hay ubicación y no se eligió otro orden, y ordena las búsquedas por texto en el dispositivo (ver el final del documento).

## 5. Experiencia móvil

- Ruta protegida `/(app)/explore`, enlazada desde Home y navegación inferior.
- Búsqueda textual, carrusel de las cinco categorías con banner aprobado, filtros dentro de un modal responsive y orden permitido.
- El modal mantiene los resultados en su posición, organiza zona, precio, experiencia, disponibilidad y orden con iconografía, y se cierra sin aplicar cambios mediante el fondo, el botón de cierre o la acción nativa de Android.
- Las categorías activas sin banner no generan placeholders; permanecen intactas en PostgreSQL y podrán incorporarse cuando cuenten con un recurso visual aprobado.
- Ubicación foreground opcional mediante `expo-location`; permanece en memoria de pantalla.
- Tarjetas compactas en superficies blancas con foto autorizada o iniciales, verificación, oficio, ubicación pública, experiencia, precio veraz y acción «Ver perfil»; no muestran dirección exacta. Desde `IMP-069` muestran la calificación pública cuando existen reseñas.
- Carga inicial, recarga, vacío, error y carga de página adicional.
- Solo la confirmación explícita de «Ver resultados» en el modal de filtros usa la pantalla de emparejamiento con la mascota, frases rotativas y hasta tres valores reales. Permanece un mínimo de cinco segundos para que la transición pueda apreciarse, no presenta etiquetas decorativas, porcentajes ni barra inferior. La entrada a Explorar, categoría, búsqueda textual, recarga y paginación conservan estados de carga normales.
- Mapa Google interactivo en Android con cámara ajustada a la página actual. Cada marcador abre una tarjeta con avatar, datos rápidos y acceso al perfil; la interfaz indica que la ubicación es aproximada.
- Ruta `/(app)/worker/[workerId]` como transición mínima para MOD-05, sin fabricar un perfil público.

## 6. Seguridad y privacidad

- RPC `SECURITY DEFINER` con `search_path = ''`, objetos calificados y `auth.uid()`.
- Ejecución revocada a `public`/`anon` y concedida solo a `authenticated`.
- La RPC vuelve a exigir correo confirmado y cuenta activa mediante la frontera MOD-01.
- No se cambian las políticas owner/admin ni se concede SELECT marketplace a tablas privadas.
- Desde `IMP-072`, PostGIS mide distancia, cobertura y radio desde `public_location` y retorna la distancia redondeada; la búsqueda no lee `private_location`, por lo que consultar desde varios puntos no permite deducirla.
- `private.approximate_worker_location` deriva `public_location` al centro de una celda cercana a 2 km; el cliente no puede escribir ni reconstruir la base privada.
- `get_marketplace_worker_map_points(uuid[])` exige cuenta activa, limita 20 ids y devuelve puntos solo para trabajadores públicamente elegibles.
- La app usa únicamente la clave publicable; no hay secretos ni `service_role`.

## 7. Rendimiento

La migración agrega índices enfocados para elegibilidad aprobada, servicios/categorías activos, disponibilidad y texto con `pg_trgm`; reutiliza el GIST existente de `public_location`. Cada página se resuelve con una RPC y evita consultas por tarjeta.

## 8. Fuera de alcance

Perfil público completo, portafolio público, seguimiento geográfico, solicitudes, cotizaciones, reservas, reseñas, favoritos, chat, notificaciones, certificación y pagos.

## 9. Decisiones no resueltas

MOD-04 no define un radio global automático, reputación, popularidad ni reglas del perfil MOD-05. Esos datos no se simulan.

## 10. Validación final

MOD-04 quedó completo y validado dentro del alcance automatizado aprobado. El reset local aplicó MOD-01 a MOD-04 y pgTAP aprobó **4 archivos / 213 aserciones**, incluidas **54/54** de MOD-04. Aprobaron TypeScript, ESLint, Jest (**6 suites / 61 pruebas**), Expo Doctor (**21/21**), alineación de dependencias Expo, export web y `git diff --check`; sus avisos LF/CRLF fueron informativos.

La compatibilidad de Jest conserva `jest-expo` y agrega a `moduleDirectories`, después de `node_modules`, la ruta relativa `<rootDir>/node_modules/expo/node_modules`. `expo-modules-core` permanece transitiva bajo Expo y no es una dependencia directa.

La migración `20260928010000_mod04_marketplace_search.sql` fue aplicada satisfactoriamente al proyecto Supabase de desarrollo vinculado. Los historiales local y remoto están sincronizados y el lint vinculado de los esquemas `public`/`private` informó `No schema errors found`.

Las pruebas confirmaron elegibilidad exclusiva de workers aprobados, exclusión de cuentas/workers/servicios no elegibles, allowlist segura, ausencia de coordenadas privadas, bloqueo de lectura cruzada de ubicaciones y bloqueo anónimo. Búsqueda, filtros, PostGIS, orden y paginación quedaron validados localmente.

No existe confirmación explícita de un smoke test manual en Android. Esa comprobación queda diferida a la integración móvil continua y a las pruebas E2E finales; no se registra como aprobada.

## Verificación gratuita del trabajador (`IMP-025`)

- Un trabajador está verificado cuando su cuenta está activa y `worker_profiles.approval_status = 'approved'`. La verificación es gratuita, no vence y la otorga la aprobación administrativa de `MOD-03`.
- El cliente obtiene el indicador con `public.get_public_worker_verifications(uuid[])` (1 a 50 ids, solo usuarios autenticados activos). Devuelve únicamente `worker_id` e `is_verified` para trabajadores públicamente elegibles; no expone historial de aprobación, identidad del administrador, notas, ubicación privada ni campos internos de la cuenta, y no lee `certification_memberships`.
- La interfaz muestra un check verde con la etiqueta «Trabajador verificado». Nunca usa «Certificado», «Premium» ni «Pago verificado», ni sugiere garantía de calidad.
- Perfiles en borrador, pendientes, rechazados o suspendidos, y cuentas no activas, nunca muestran verificación.
- `get_public_worker_profile` y `search_marketplace_workers` no cambian; el indicador se consulta por separado para no alterar sus contratos.

## Ajuste visual y carga del mapa (`IMP-066`)

- La tarjeta separa la categoría del servicio: la categoría utiliza una etiqueta azul compacta y el título del servicio conserva una línea propia, evitando bloques sobredimensionados.
- La experiencia se presenta como una cápsula verde compacta, con borde y ancho limitado, sin competir con el precio ni con la acción principal.
- El mapa Android fuerza el tipo estándar y mantiene una superficie blanca con el mensaje «Cargando ubicaciones...» hasta que Google Maps confirma la carga de sus mosaicos.
- La clave de Google Maps conserva la restricción del paquete `com.contratamebo.app` y admite el certificado SHA-1 de la firma release vigente. La clave no se documenta ni se incorpora como secreto nuevo al repositorio.
- La pantalla continúa mostrando únicamente ubicaciones públicas aproximadas y conserva la interacción de marcador, resumen y acceso al perfil.

## Búsqueda por intención, radio y mapa completo (`IMP-069`)

- La búsqueda por texto interpreta acentos, errores leves y palabras relacionadas con `search/trade-lexicon.ts`, reúne candidatos con la RPC existente y ordena por coincidencia, distancia y calificación.
- El radio de búsqueda (2, 5, 10, 25 km o sin límite) está visible en Explorar y en el mapa completo; usa `p_radius_m` y se dibuja como círculo alrededor del cliente.
- El mapa se abre a pantalla completa y conserva filtros, selección y encuadre al cerrarse.
- No cambian las RPC, la elegibilidad ni las reglas de ubicación aproximada. Detalle y límites en `IMP-069`.
