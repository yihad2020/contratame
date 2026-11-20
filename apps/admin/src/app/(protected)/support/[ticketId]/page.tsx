import Link from 'next/link';
import { updateSupportTicket } from '@/app/actions/support';
import { formatDate } from '@/lib/format';
import { getSupportTicket } from '@/lib/support';
import { allowedSupportTransitions, supportCategoryLabels, supportStatusLabels } from '@/lib/support-model';

export default async function SupportTicketPage({ params, searchParams }: { params: Promise<{ ticketId: string }>; searchParams: Promise<{ error?: string; success?: string }> }) {
  const { ticketId } = await params;
  const query = await searchParams;
  const ticket = await getSupportTicket(ticketId);
  const options = [ticket.status, ...allowedSupportTransitions(ticket.status)];
  return <div className="page-stack">
    <Link className="back-link" href="/support">← Volver a soporte</Link>
    <header className="page-header split"><div><p className="eyebrow">{supportCategoryLabels[ticket.category]}</p><h1>{ticket.subject}</h1><p className="muted">Creada {formatDate(ticket.created_at)}</p></div><span className={`status ${ticket.status}`}>{supportStatusLabels[ticket.status]}</span></header>
    {query.error ? <p className="alert error" role="alert">{query.error}</p> : null}{query.success ? <p className="alert success" role="status">{query.success}</p> : null}
    <section className="detail-card"><h2>Usuario</h2><dl className="data-grid"><div><dt>Nombre</dt><dd>{ticket.requester_display_name}</dd></div><div><dt>Correo</dt><dd>{ticket.requester_email ?? '—'}</dd></div><div><dt>Estado de cuenta</dt><dd>{ticket.requester_account_status}</dd></div><div><dt>Relacionado</dt><dd>{ticket.related_entity_type ? `${ticket.related_entity_type} · ${ticket.related_entity_id}` : '—'}</dd></div></dl></section>
    <section className="detail-card"><h2>Descripción</h2><p>{ticket.description}</p></section>
    <section className="detail-card"><h2>Conversación</h2>{ticket.messages?.length ? ticket.messages.map((message) => <div key={message.message_id}><p><strong>{message.is_staff ? 'Soporte' : 'Usuario'}</strong> · <span className="muted">{formatDate(message.created_at)}</span></p><p>{message.body}</p></div>) : <p className="muted">Aún no hay mensajes.</p>}</section>
    {ticket.status !== 'closed' ? <section className="detail-card"><h2>Responder o cambiar estado</h2><p className="muted">«Esperando al usuario» y «Resuelta» requieren un mensaje. El usuario recibe una notificación.</p>
      <form action={updateSupportTicket} className="form-stack">
        <input name="ticketId" type="hidden" value={ticket.ticket_id} />
        <input name="currentStatus" type="hidden" value={ticket.status} />
        <label>Estado<select defaultValue={ticket.status} name="status">{options.map((status) => <option key={status} value={status}>{supportStatusLabels[status]}</option>)}</select></label>
        <label>Mensaje para el usuario<textarea maxLength={2000} name="message" rows={5} /><small className="muted">Entre 2 y 2.000 caracteres. No pidas contraseñas ni códigos.</small></label>
        <div className="button-row"><button className="button" type="submit">Guardar</button></div>
      </form>
    </section> : <p className="alert neutral">Esta consulta está cerrada y es inmutable.</p>}
  </div>;
}
