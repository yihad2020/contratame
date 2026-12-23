import Link from 'next/link';

import { listActivityEvents } from '@/lib/activity';
import { activityActions, activityModules } from '@/lib/activity-types';
import {
  activityActionLabels,
  activityModuleLabels,
  activityScreenLabel,
  parseActivityAction,
  parseActivityModule,
  parseProfileId,
} from '@/lib/activity-view';
import { formatDate } from '@/lib/format';

type ActivitySearchParams = {
  profileId?: string;
  module?: string;
  action?: string;
  beforeCreatedAt?: string;
  beforeId?: string;
};

function parseCursor(createdAt: string | undefined, id: string | undefined) {
  const parsedId = Number(id);
  const valid = typeof createdAt === 'string'
    && !Number.isNaN(Date.parse(createdAt))
    && Number.isSafeInteger(parsedId)
    && parsedId > 0;
  return valid ? { createdAt, id: parsedId } : { createdAt: null, id: null };
}

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<ActivitySearchParams>;
}) {
  const query = await searchParams;
  const profileId = parseProfileId(query.profileId);
  const activityModule = parseActivityModule(query.module);
  const action = parseActivityAction(query.action);
  const cursor = parseCursor(query.beforeCreatedAt, query.beforeId);
  const invalidProfile = Boolean(query.profileId?.trim()) && !profileId;

  let events: Awaited<ReturnType<typeof listActivityEvents>>['events'] = [];
  let hasMore = false;
  let loadError = false;
  try {
    const result = await listActivityEvents({
      profileId,
      module: activityModule,
      action,
      beforeCreatedAt: cursor.createdAt,
      beforeId: cursor.id,
    });
    events = result.events;
    hasMore = result.hasMore;
  } catch {
    loadError = true;
  }

  const last = events.at(-1);
  const nextParams = new URLSearchParams({
    ...(profileId ? { profileId } : {}),
    ...(activityModule ? { module: activityModule } : {}),
    ...(action ? { action } : {}),
    ...(last ? { beforeCreatedAt: last.created_at, beforeId: String(last.event_id) } : {}),
  });

  return <div className="page-stack">
    <header className="page-header">
      <div>
        <p className="eyebrow">MOD-15</p>
        <h1>Actividad funcional</h1>
        <p className="muted">Consulta minimizada de módulos y acciones. No contiene mensajes, búsquedas ni ubicaciones.</p>
      </div>
    </header>

    <form className="filter-form" method="get">
      <label>Módulo
        <select defaultValue={activityModule ?? ''} name="module">
          <option value="">Todos</option>
          {activityModules.map((value) => <option key={value} value={value}>{activityModuleLabels[value]}</option>)}
        </select>
      </label>
      <label>Acción
        <select defaultValue={action ?? ''} name="action">
          <option value="">Todas</option>
          {activityActions.map((value) => <option key={value} value={value}>{activityActionLabels[value]}</option>)}
        </select>
      </label>
      <label>Perfil (UUID)
        <input defaultValue={query.profileId ?? ''} name="profileId" placeholder="Opcional" />
      </label>
      <div className="filter-actions">
        <button className="button primary" type="submit">Aplicar filtros</button>
        <Link className="button secondary" href="/activity">Limpiar</Link>
      </div>
    </form>

    {invalidProfile ? <p className="alert error">El identificador del perfil no tiene un formato UUID válido.</p> : null}
    {loadError ? <p className="alert error">No se pudo consultar la actividad. Verifica que MOD-15 esté desplegado y vuelve a intentarlo.</p> : null}

    {!loadError && events.length ? <div className="table-wrap"><table>
      <thead><tr><th>Usuario</th><th>Módulo</th><th>Acción</th><th>Pantalla</th><th>Dispositivo</th><th>Fecha</th></tr></thead>
      <tbody>{events.map((event) => <tr key={event.event_id}>
        <td><strong>{event.display_name || 'Usuario'}</strong><small>{event.profile_id}</small></td>
        <td>{activityModuleLabels[event.module]}</td>
        <td>{activityActionLabels[event.action]}</td>
        <td>{activityScreenLabel(event.screen)}</td>
        <td>{event.platform === 'android' ? 'Android' : event.platform}<small>{event.app_version ? `Versión ${event.app_version}` : 'Versión no informada'}</small></td>
        <td>{formatDate(event.created_at)}</td>
      </tr>)}</tbody>
    </table></div> : null}

    {!loadError && !events.length ? <section className="empty-state"><h2>No hay actividad</h2><p className="muted">No existen eventos con los filtros seleccionados.</p></section> : null}
    {hasMore && last ? <Link className="button secondary" href={`/activity?${nextParams.toString()}`}>Página siguiente</Link> : null}
  </div>;
}
