import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { listSupportTickets } from '@/lib/support';
import { isSupportCategory, isSupportStatus, supportCategoryLabels, supportStatusLabels } from '@/lib/support-model';
import { supportStatuses } from '@/lib/support-types';

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ status?: string; category?: string; page?: string; error?: string }> }) {
  const query = await searchParams;
  const status = isSupportStatus(query.status) ? query.status : null;
  const category = isSupportCategory(query.category) ? query.category : null;
  const page = Math.max(0, Math.min(1000, Number.parseInt(query.page ?? '0', 10) || 0));
  const { tickets, hasMore } = await listSupportTickets(status, category, page);
  const href = (next: { status?: string | null; category?: string | null; page?: number }) => {
    const params = new URLSearchParams();
    const s = next.status === undefined ? status : next.status;
    const c = next.category === undefined ? category : next.category;
    if (s) params.set('status', s);
    if (c) params.set('category', c);
    if (next.page) params.set('page', String(next.page));
    const text = params.toString();
    return text ? `/support?${text}` : '/support';
  };
  return <div className="page-stack">
    <header className="page-header"><div><p className="eyebrow">MOD-14</p><h1>Consultas de soporte</h1><p className="muted">Seguridad o posible estafa aparece primero. Cada respuesta notifica al usuario.</p></div></header>
    {query.error ? <p className="alert error">{query.error}</p> : null}
    <nav className="filter-tabs" aria-label="Estado de consultas">
      <Link className={status === null ? 'active' : ''} href={href({ status: null, page: 0 })}>Todas</Link>
      {supportStatuses.map((item) => <Link className={status === item ? 'active' : ''} href={href({ status: item, page: 0 })} key={item}>{supportStatusLabels[item]}</Link>)}
    </nav>
    <nav className="filter-tabs" aria-label="Categoría">
      <Link className={category === null ? 'active' : ''} href={href({ category: null, page: 0 })}>Todas las categorías</Link>
      {Object.entries(supportCategoryLabels).map(([value, label]) => <Link className={category === value ? 'active' : ''} href={href({ category: value, page: 0 })} key={value}>{label}</Link>)}
    </nav>
    {tickets.length ? <div className="table-wrap"><table><thead><tr><th>Asunto</th><th>Categoría</th><th>Usuario</th><th>Creada</th><th>Estado</th><th /></tr></thead><tbody>{tickets.map((ticket) => <tr key={ticket.ticket_id}><td><strong>{ticket.subject}</strong><small>{ticket.ticket_id}</small></td><td>{supportCategoryLabels[ticket.category]}</td><td>{ticket.requester_display_name}</td><td>{formatDate(ticket.created_at)}</td><td><span className={`status ${ticket.status}`}>{supportStatusLabels[ticket.status]}</span></td><td><Link className="row-link" href={`/support/${ticket.ticket_id}`}>Atender</Link></td></tr>)}</tbody></table></div> : <section className="empty-state"><h2>No hay consultas</h2><p className="muted">No existen consultas con este filtro.</p></section>}
    <div className="button-row">
      {page > 0 ? <Link className="button secondary" href={href({ page: page - 1 })}>Página anterior</Link> : null}
      {hasMore ? <Link className="button secondary" href={href({ page: page + 1 })}>Página siguiente</Link> : null}
    </div>
  </div>;
}
