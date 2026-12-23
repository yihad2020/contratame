# IMP-068 — Contacto por WhatsApp en el perfil del trabajador y avisos push por defecto

**Fecha:** 2026-12-23
**Módulos:** `MOD-05`, `MOD-11`
**Origen:** revisión de la APK `1.2.0` (build 3) por el responsable del proyecto.

## Resultado implementado

### Botón de WhatsApp en el perfil público del trabajador

- Nueva migración aditiva `supabase/migrations/20261223020000_public_worker_whatsapp_contact.sql` con la RPC `public.get_public_worker_whatsapp_contact(uuid)`.
- `SECURITY DEFINER`, `search_path = ''`, solo `authenticated` con cuenta activa y confirmada; `anon` y `public` sin ejecución.
- Devuelve únicamente `profiles.phone` del trabajador (ya normalizado a formato internacional por MOD-01) cuando el trabajador es públicamente elegible: cuenta activa, `approved`, con ubicación y con al menos un servicio activo en categoría activa. En cualquier otro caso devuelve `null`.
- No devuelve `profile_id`, correo, coordenadas ni ubicación privada.
- `get_public_worker_profile` no cambia y conserva su allowlist de once columnas sin datos de contacto. Esto modifica de forma acotada la regla previa de MOD-05 que omitía el teléfono: el teléfono del trabajador elegible pasa a estar disponible para usuarios autenticados activos mediante esta RPC separada, por decisión del responsable del proyecto.
- La app consulta la RPC por separado. Si falla (por ejemplo, si la migración aún no está aplicada en el entorno remoto), el perfil se muestra igual y el botón queda oculto.
- `whatsappPhoneDigits` convierte el número a dígitos internacionales para `wa.me`: conserva números `+…`, agrega `591` a celulares bolivianos locales de 8 dígitos (6/7) o con prefijo `591`/`00591`, y descarta valores no utilizables.
- El botón «Escribir a <nombre> por WhatsApp» usa `AppButton` secundario con el icono de chat, aparece debajo de «Solicitar servicio» y se oculta si el trabajador no tiene número utilizable.
- Al tocarlo intenta `whatsapp://send?phone=<dígitos>` y, si no se puede abrir, usa `https://wa.me/<dígitos>`. Si ninguna opción abre, muestra «No pudimos abrir WhatsApp. Verifica que esté instalado o inténtalo desde tu navegador.»

### Avisos push habilitados por defecto

- `PushNotificationManager` (montado al entrar a la zona autenticada) ahora llama `synchronizePushRegistration(true)`: solicita el permiso de Android mientras todavía se pueda preguntar y registra el token del dispositivo cuando se concede.
- No existe preferencia de push en base de datos (`device_push_tokens` solo guarda tokens), así que no se requiere migración para este cambio.
- Esto reemplaza el consentimiento contextual descrito en `RF-202` y `ADR-006` («sin solicitar permiso al primer arranque»), por decisión del responsable del proyecto. La tarjeta de la bandeja sigue disponible para reintentar o abrir ajustes si el permiso fue denegado.

## Validación ejecutada

- `npm run typecheck` (apps/mobile): PASS.
- `npm run lint` (apps/mobile): PASS.
- Jest completo: 68 suites / 452 pruebas PASS, incluidas 6 pruebas nuevas de `whatsapp-contact`.
- `supabase migration up --local`: aplicó `20261223020000_public_worker_whatsapp_contact.sql` en la base local.
- pgTAP local: 30 archivos / 1330 aserciones PASS, incluida la nueva suite `public_worker_whatsapp_contact.test.sql` (13 aserciones) y `mod05_public_worker_profile.test.sql`.
- `supabase db lint --local --schema public,private`: sin errores.

## Pendiente externo

- Aplicar `20261223020000_public_worker_whatsapp_contact.sql` en `contratame-dev` antes de probar el botón en un dispositivo.
- Compilar una nueva APK (no se compiló en este cambio) y probar en Android real.
