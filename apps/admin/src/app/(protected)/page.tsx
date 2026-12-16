import Link from 'next/link';

import type { DemandStat, PlatformStatistics } from '@/lib/analytics-types';
import { getPlatformStatistics } from '@/lib/analytics';
import { getApprovalCounts } from '@/lib/approvals';
import { formatDate } from '@/lib/format';

const requestStatusLabels: Record<string, string> = {
  pending: 'Pendientes',
  quoted: 'Cotizadas',
  accepted: 'Aceptadas',
  rejected: 'Rechazadas',
  cancelled: 'Canceladas',
  expired: 'Vencidas',
};

function formatWeek(value: string) {
  return new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short', timeZone: 'America/La_Paz' })
    .format(new Date(`${value}T12:00:00-04:00`));
}

function percentage(value: number) {
  return `${new Intl.NumberFormat('es-BO', { maximumFractionDigits: 1 }).format(value)} %`;
}

function DemandList({
  rows,
  label,
}: {
  rows: (DemandStat & Record<string, string | number>)[];
  label: 'area_label' | 'category_name';
}) {
  if (!rows.length) return <p className="muted">Todavía no hay solicitudes suficientes para mostrar demanda.</p>;
  const maximum = Math.max(...rows.map((row) => row.request_count), 1);
  return <div className="ranking-list">{rows.map((row) => <article key={String(row[label])}>
    <div className="ranking-copy"><strong>{row[label]}</strong><span>{row.request_count} solicitudes · {percentage(row.share_percent)}</span></div>
    <div className="ranking-track" aria-hidden="true"><span style={{ width: `${(row.request_count / maximum) * 100}%` }} /></div>
  </article>)}</div>;
}

function AnalyticsContent({ stats }: { stats: PlatformStatistics }) {
  const summary = stats.summary;
  const repeatRate = summary.customers_with_requests
    ? summary.repeat_customers * 100 / summary.customers_with_requests
    : 0;
  const maximumWeeklyUsers = Math.max(...stats.weekly_new_users.map((week) => week.count), 1);

  return <>
    <section aria-labelledby="key-metrics-title">
      <div className="section-heading"><div><p className="eyebrow">Indicadores principales</p><h2 id="key-metrics-title">Estado de la plataforma</h2></div><small>Actualizado {formatDate(stats.generated_at)}</small></div>
      <div className="analytics-grid">
        <article className="analytics-card"><span>Nuevos esta semana</span><strong>{summary.new_users_current_week}</strong><small>{summary.total_users} usuarios registrados en total</small></article>
        <article className="analytics-card"><span>Clientes recurrentes</span><strong>{summary.repeat_customers}</strong><small>{percentage(repeatRate)} de quienes solicitaron servicios</small></article>
        <article className="analytics-card"><span>Solicitudes en 30 días</span><strong>{summary.requests_last_30_days}</strong><small>{summary.total_requests} solicitudes históricas</small></article>
        <article className="analytics-card"><span>Trabajadores verificados</span><strong>{summary.approved_workers}</strong><small>Perfiles laborales aprobados y públicos</small></article>
        <article className="analytics-card"><span>Conversión a contratación</span><strong>{percentage(summary.request_to_booking_rate)}</strong><small>{summary.total_bookings} contrataciones registradas</small></article>
        <article className="analytics-card"><span>Trabajos completados</span><strong>{summary.completed_bookings}</strong><small>{percentage(summary.booking_completion_rate)} de las contrataciones</small></article>
        <article className="analytics-card"><span>Calificación promedio</span><strong>{summary.total_reviews ? summary.average_rating.toFixed(1) : '—'}</strong><small>{summary.total_reviews} reseñas publicadas</small></article>
      </div>
    </section>

    <section className="dashboard-panels" aria-label="Tendencias de uso">
      <article className="dashboard-panel weekly-panel">
        <div className="panel-heading"><div><p className="eyebrow">Últimas 8 semanas</p><h2>Usuarios nuevos por semana</h2></div></div>
        <div className="weekly-chart">{stats.weekly_new_users.map((week) => <div className="weekly-column" key={week.week_start}>
          <strong>{week.count}</strong>
          <div className="weekly-track" aria-hidden="true"><span style={{ height: `${Math.max((week.count / maximumWeeklyUsers) * 100, week.count ? 8 : 0)}%` }} /></div>
          <small>{formatWeek(week.week_start)}</small>
        </div>)}</div>
      </article>

      <article className="dashboard-panel">
        <div className="panel-heading"><div><p className="eyebrow">Demanda geográfica</p><h2>Zonas más solicitadas</h2></div></div>
        <DemandList rows={stats.demanded_areas} label="area_label" />
        <p className="privacy-note">Se agrupan las zonas públicas declaradas en las solicitudes; no se consulta la ubicación exacta.</p>
      </article>

      <article className="dashboard-panel">
        <div className="panel-heading"><div><p className="eyebrow">Demanda por oficio</p><h2>Categorías más solicitadas</h2></div></div>
        <DemandList rows={stats.demanded_categories} label="category_name" />
      </article>

      <article className="dashboard-panel">
        <div className="panel-heading"><div><p className="eyebrow">Flujo de solicitudes</p><h2>Distribución por estado</h2></div></div>
        {stats.request_statuses.length ? <div className="status-summary">{stats.request_statuses.map((row) => <div key={row.status}><span>{requestStatusLabels[row.status] ?? row.status}</span><strong>{row.count}</strong></div>)}</div> : <p className="muted">Todavía no hay solicitudes registradas.</p>}
      </article>
    </section>
  </>;
}

export default async function DashboardPage() {
  const [approvalResult, analyticsResult] = await Promise.allSettled([
    getApprovalCounts(),
    getPlatformStatistics(),
  ]);
  const counts = approvalResult.status === 'fulfilled' ? approvalResult.value : { pending: 0, reviewed: 0 };
  const stats = analyticsResult.status === 'fulfilled' ? analyticsResult.value : null;

  return (
    <div className="page-stack">
      <header className="page-header"><div><p className="eyebrow">MOD-16</p><h1>Resumen administrativo</h1><p className="muted">Indicadores operativos para entender el uso, la demanda y el cumplimiento del servicio.</p></div></header>

      <section aria-labelledby="approvals-title">
        <div className="section-heading"><div><p className="eyebrow">Acciones pendientes</p><h2 id="approvals-title">Revisión de perfiles laborales</h2></div></div>
        <div className="metric-grid">
          <article className="metric-card"><span>Solicitudes pendientes</span><strong>{counts.pending}</strong><Link className="button primary" href="/worker-approvals?status=pending">Ver solicitudes</Link></article>
          <article className="metric-card"><span>Revisadas</span><strong>{counts.reviewed}</strong><Link className="button secondary" href="/worker-approvals?status=approved">Ver historial</Link></article>
        </div>
      </section>

      {stats ? <AnalyticsContent stats={stats} /> : <section className="alert neutral"><strong>Estadísticas no disponibles.</strong><p>Aplica la migración de MOD-16 para habilitar los indicadores agregados. Las demás funciones administrativas siguen disponibles.</p></section>}
    </div>
  );
}
