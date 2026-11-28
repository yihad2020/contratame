-- Contrátame! — Datos visuales de demostración para el marketplace.
-- Uso exclusivo en el proyecto de desarrollo `contratame-dev`.
-- Idempotente: no modifica perfiles reales ni duplica los UUID fijos de esta semilla.

\if :{?demo_password}
\else
  \echo 'Falta -v demo_password=<clave temporal segura>'
  \quit 1
\endif

select set_config('app.demo_worker_password', :'demo_password', false);

begin;

do $$
declare
  item record;
  demo_password constant text := current_setting('app.demo_worker_password');
  profile_id uuid;
  worker_id uuid;
  service_id uuid;
  identity_id uuid;
begin
  for item in
    select *
    from jsonb_to_recordset($workers$
    [
      {"n":1,"first":"Mariela","last":"Vargas","email":"demo.worker01@contratame.invalid","years":7,"category":"00000000-0000-4000-8000-000000000001","title":"Instalaciones eléctricas seguras","description":"Instalación de luminarias, tomacorrientes y revisión preventiva de tableros eléctricos.","bio":"Electricista responsable, especializada en instalaciones domiciliarias y diagnóstico seguro de fallas.","pricing":"fixed","price":180,"area":"Equipetrol","lat":-17.7697,"lng":-63.2021,"radius":12000},
      {"n":2,"first":"Jorge","last":"Mendoza","email":"demo.worker02@contratame.invalid","years":10,"category":"00000000-0000-4000-8000-000000000002","title":"Plomería y reparación de fugas","description":"Diagnóstico de fugas, cambio de grifería y reparación de instalaciones sanitarias del hogar.","bio":"Plomero con experiencia en reparaciones urgentes, mantenimiento sanitario y trabajos bien terminados.","pricing":"quote","price":null,"area":"Hamacas","lat":-17.7456,"lng":-63.1708,"radius":15000},
      {"n":3,"first":"Lucía","last":"Cabrera","email":"demo.worker03@contratame.invalid","years":5,"category":"00000000-0000-4000-8000-000000000005","title":"Limpieza profunda del hogar","description":"Limpieza detallada de cocinas, baños, dormitorios y espacios comunes con atención cuidadosa.","bio":"Trabajadora puntual y organizada, enfocada en limpieza residencial profunda y mantenimiento semanal.","pricing":"hourly","price":35,"area":"Urbari","lat":-17.7929,"lng":-63.1961,"radius":10000},
      {"n":4,"first":"Rubén","last":"Suárez","email":"demo.worker04@contratame.invalid","years":16,"category":"00000000-0000-4000-8000-000000000003","title":"Muebles y reparaciones en madera","description":"Fabricación de muebles a medida, ajustes de puertas y restauración de trabajos de carpintería.","bio":"Carpintero con amplia experiencia en muebles funcionales, acabados duraderos y reparaciones precisas.","pricing":"quote","price":null,"area":"Plan 3000","lat":-17.8338,"lng":-63.1317,"radius":18000},
      {"n":5,"first":"Paola","last":"Rojas","email":"demo.worker05@contratame.invalid","years":12,"category":"00000000-0000-4000-8000-000000000004","title":"Construcción y mejoras domiciliarias","description":"Ejecución de muros, revoques, pisos y pequeñas ampliaciones con planificación del trabajo.","bio":"Maestra de obra dedicada a mejoras domiciliarias, coordinación de cuadrillas y control de acabados.","pricing":"daily","price":280,"area":"Los Lotes","lat":-17.8475,"lng":-63.1682,"radius":20000},
      {"n":6,"first":"Diego","last":"Ortiz","email":"demo.worker06@contratame.invalid","years":4,"category":"00000000-0000-4000-8000-000000000001","title":"Diagnóstico eléctrico domiciliario","description":"Revisión de cortocircuitos, enchufes, iluminación y consumo eléctrico en viviendas y negocios.","bio":"Electricista cuidadoso con formación práctica, atención clara y soluciones adaptadas a cada espacio.","pricing":"hourly","price":55,"area":"Centro","lat":-17.7834,"lng":-63.1821,"radius":9000},
      {"n":7,"first":"Valeria","last":"Céspedes","email":"demo.worker07@contratame.invalid","years":14,"category":"00000000-0000-4000-8000-000000000002","title":"Instalaciones sanitarias y grifería","description":"Cambio de grifos, sifones, lavamanos y soluciones para baja presión o pérdidas de agua.","bio":"Trabajadora experimentada en instalaciones sanitarias, reparaciones limpias y atención a domicilio.","pricing":"fixed","price":220,"area":"Mutualista","lat":-17.7651,"lng":-63.1559,"radius":14000},
      {"n":8,"first":"Carlos","last":"Vaca","email":"demo.worker08@contratame.invalid","years":8,"category":"00000000-0000-4000-8000-000000000003","title":"Carpintería para hogar y negocio","description":"Armado de repisas, mesas, puertas y muebles compactos con medidas acordadas previamente.","bio":"Carpintero creativo y ordenado, especializado en soluciones de madera para espacios pequeños.","pricing":"fixed","price":350,"area":"Villa Primero de Mayo","lat":-17.8066,"lng":-63.1343,"radius":16000},
      {"n":9,"first":"Andrea","last":"Flores","email":"demo.worker09@contratame.invalid","years":9,"category":"00000000-0000-4000-8000-000000000005","title":"Limpieza residencial completa","description":"Servicio programado de limpieza general, organización básica y preparación de ambientes.","bio":"Trabajadora confiable con experiencia en hogares, oficinas pequeñas y servicios programados.","pricing":"daily","price":200,"area":"Avenida Alemania","lat":-17.7564,"lng":-63.1887,"radius":12000},
      {"n":10,"first":"Marcos","last":"Rivero","email":"demo.worker10@contratame.invalid","years":20,"category":"00000000-0000-4000-8000-000000000004","title":"Obra gruesa y refacciones","description":"Refacciones, ampliaciones, contrapiso y mantenimiento estructural con evaluación previa.","bio":"Constructor con trayectoria en obras familiares, refacciones y supervisión responsable de materiales.","pricing":"quote","price":null,"area":"Pampa de la Isla","lat":-17.7818,"lng":-63.1196,"radius":22000},
      {"n":11,"first":"Sofía","last":"Salazar","email":"demo.worker11@contratame.invalid","years":3,"category":"00000000-0000-4000-8000-000000000001","title":"Iluminación y puntos eléctricos","description":"Colocación de luminarias, interruptores y nuevos puntos eléctricos para ambientes renovados.","bio":"Electricista joven y detallista, enfocada en iluminación funcional y trabajos residenciales ordenados.","pricing":"fixed","price":150,"area":"Las Palmas","lat":-17.7946,"lng":-63.2181,"radius":10000},
      {"n":12,"first":"Fernando","last":"Gutiérrez","email":"demo.worker12@contratame.invalid","years":11,"category":"00000000-0000-4000-8000-000000000003","title":"Muebles personalizados y montaje","description":"Diseño práctico, fabricación y montaje de muebles para dormitorios, cocinas y áreas de trabajo.","bio":"Carpintero dedicado a muebles personalizados, montaje cuidadoso y comunicación directa con clientes.","pricing":"quote","price":null,"area":"Doble Vía La Guardia","lat":-17.8252,"lng":-63.2058,"radius":18000}
    ]$workers$::jsonb)
    as source(
      n integer, first text, last text, email text, years smallint,
      category uuid, title text, description text, bio text,
      pricing text, price numeric, area text, lat double precision,
      lng double precision, radius integer
    )
  loop
    profile_id := format('d1000000-0000-4000-8000-%s', lpad(item.n::text, 12, '0'))::uuid;
    worker_id := format('d2000000-0000-4000-8000-%s', lpad(item.n::text, 12, '0'))::uuid;
    service_id := format('d3000000-0000-4000-8000-%s', lpad(item.n::text, 12, '0'))::uuid;
    identity_id := format('d4000000-0000-4000-8000-%s', lpad(item.n::text, 12, '0'))::uuid;

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data,
      raw_user_meta_data, confirmation_token, recovery_token,
      email_change_token_new, email_change, created_at, updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000', profile_id,
      'authenticated', 'authenticated', item.email,
      extensions.crypt(demo_password, extensions.gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('first_name', item.first, 'last_name', item.last),
      '', '', '', '', now(), now()
    ) on conflict (id) do nothing;

    update auth.users
    set confirmation_token = coalesce(confirmation_token, ''),
        recovery_token = coalesce(recovery_token, ''),
        email_change_token_new = coalesce(email_change_token_new, ''),
        email_change = coalesce(email_change, '')
    where id = profile_id;

    insert into auth.identities (
      id, provider_id, user_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) values (
      identity_id, item.email, profile_id,
      jsonb_build_object('sub', profile_id::text, 'email', item.email),
      'email', now(), now(), now()
    ) on conflict (provider_id, provider) do nothing;

    if not exists (select 1 from public.worker_profiles where id = worker_id) then
      insert into public.worker_profiles (
        id, profile_id, bio, years_experience, approval_status
      ) values (
        worker_id, profile_id, item.bio, item.years, 'draft'
      );

      perform set_config('request.jwt.claim.sub', profile_id::text, true);
      perform set_config('request.jwt.claim.role', 'authenticated', true);

      insert into public.worker_locations (
        worker_id, private_location, public_area_label, city,
        department, country_code, service_radius_m
      ) values (
        worker_id,
        extensions.st_setsrid(extensions.st_makepoint(item.lng, item.lat), 4326)::extensions.geography,
        item.area, 'Santa Cruz de la Sierra', 'Santa Cruz', 'BO', item.radius
      );

      insert into public.worker_services (
        id, worker_id, category_id, title, description,
        pricing_type, price_bob, active
      ) values (
        service_id, worker_id, item.category, item.title,
        item.description, item.pricing, item.price, true
      );

      insert into public.worker_availability (
        worker_id, day_of_week, start_time, end_time, active
      )
      select worker_id, day_number, time '08:00', time '17:30', true
      from generate_series(1, 6) as day_number;

      update public.worker_profiles
      set approval_status = 'approved'
      where id = worker_id;
    end if;
  end loop;

  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', '', true);
end;
$$;

commit;

select count(*) as demo_workers_ready
from public.worker_profiles
where id::text like 'd2000000-0000-4000-8000-%';
