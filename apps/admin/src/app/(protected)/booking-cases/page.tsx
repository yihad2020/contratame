import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { listBookingCases } from '@/lib/booking-cases';
import { bookingCaseStatusLabels, bookingCaseTypeLabels, type BookingCaseStatus, type BookingCaseType } from '@/lib/booking-case-types';

const statuses: (BookingCaseStatus|null)[]=[null,'open','under_review','resolved','dismissed'];
const types: (BookingCaseType|null)[]=[null,'no_show','dispute'];
export default async function BookingCasesPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const q=await searchParams; const status=statuses.includes(q.status as BookingCaseStatus)?q.status as BookingCaseStatus:null; const type=types.includes(q.type as BookingCaseType)?q.type as BookingCaseType:null;
 const valid=!!q.beforeCreatedAt&&!Number.isNaN(Date.parse(q.beforeCreatedAt))&&/^[0-9a-f-]{36}$/i.test(q.beforeCaseId??'');
 const result=await listBookingCases(type,status,valid?q.beforeCreatedAt!:null,valid?q.beforeCaseId!:null); const last=result.cases.at(-1);
 const next=last?`/booking-cases?${new URLSearchParams({...type&&{type},...status&&{status},beforeCreatedAt:last.created_at,beforeCaseId:last.case_id})}`:null;
 return <div className="page-stack"><header className="page-header"><div><p className="eyebrow">MOD-17</p><h1>Incidentes de contratación</h1><p className="muted">Inasistencias y disputas sin sanciones automáticas.</p></div></header>
 <form className="filter-bar"><select name="type" defaultValue={type??''}><option value="">Todos los tipos</option><option value="no_show">Inasistencia</option><option value="dispute">Disputa</option></select><select name="status" defaultValue={status??''}><option value="">Todos los estados</option>{statuses.slice(1).map(v=><option key={v} value={v!}>{bookingCaseStatusLabels[v!]}</option>)}</select><button className="button secondary" type="submit">Aplicar</button></form>
 {result.cases.length?<div className="table-wrap"><table><thead><tr><th>Tipo</th><th>Servicio</th><th>Reporta</th><th>Reportado</th><th>Creado</th><th>Estado</th><th /></tr></thead><tbody>{result.cases.map(item=><tr key={item.case_id}><td><strong>{bookingCaseTypeLabels[item.case_type]}</strong><small>{item.dispute_category??item.case_id}</small></td><td>{item.service_title}</td><td>{item.reporter_display_name}</td><td>{item.reported_display_name}</td><td>{formatDate(item.created_at)}</td><td><span className={`status ${item.case_status}`}>{bookingCaseStatusLabels[item.case_status]}</span></td><td><Link className="row-link" href={`/booking-cases/${item.case_id}`}>Revisar</Link></td></tr>)}</tbody></table></div>:<section className="empty-state"><h2>No hay casos</h2><p className="muted">No existen incidentes con estos filtros.</p></section>}
 {result.hasMore&&next?<Link className="button secondary" href={next}>Página siguiente</Link>:null}</div>;
}
