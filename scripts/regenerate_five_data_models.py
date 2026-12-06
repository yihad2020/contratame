from __future__ import annotations

from pathlib import Path
from xml.sax.saxutils import escape

from pypdf import PdfReader, PdfWriter
from reportlab.graphics import renderPDF, renderSVG
from reportlab.graphics.shapes import Drawing, Line, Rect, String
from reportlab.lib import colors


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / ".tmp" / "modelado-cinco-actualizado"
SVG_OUT = OUT
MMD_OUT = OUT / "fuente-mermaid"

W, H = 1400, 990
NAVY = colors.HexColor("#17324D")
BLUE = colors.HexColor("#1769AA")
GREEN = colors.HexColor("#237A4A")
ORANGE = colors.HexColor("#C97900")
RED = colors.HexColor("#B23535")
INK = colors.HexColor("#17212B")
MUTED = colors.HexColor("#52606D")
LINE = colors.HexColor("#B9C6D2")
PALE_BLUE = colors.HexColor("#EAF4FC")
PALE_GREEN = colors.HexColor("#EAF7EF")
PALE_ORANGE = colors.HexColor("#FFF4E5")
PALE_RED = colors.HexColor("#FDECEC")
WHITE = colors.white


def text(draw: Drawing, x: float, y: float, value: str, size=11, color=INK, bold=False, anchor="start"):
    draw.add(String(x, y, value, fontName="Helvetica-Bold" if bold else "Helvetica", fontSize=size,
                    fillColor=color, textAnchor=anchor))


def line(draw: Drawing, x1, y1, x2, y2, color=LINE, width=1.2, dash=None):
    item = Line(x1, y1, x2, y2, strokeColor=color, strokeWidth=width)
    if dash:
        item.strokeDashArray = dash
    draw.add(item)


def wrap(value: str, limit: int) -> list[str]:
    words = value.split()
    rows, current = [], ""
    for word in words:
        trial = f"{current} {word}".strip()
        if len(trial) <= limit:
            current = trial
        else:
            if current:
                rows.append(current)
            current = word
    if current:
        rows.append(current)
    return rows


def node(draw: Drawing, x, y, w, h, title, table_name, fields, tone="current"):
    palette = {
        "current": (PALE_BLUE, BLUE, NAVY),
        "trust": (PALE_GREEN, GREEN, GREEN),
        "proposed": (PALE_ORANGE, ORANGE, ORANGE),
        "legacy": (PALE_RED, RED, RED),
    }
    fill, border, header = palette[tone]
    draw.add(Rect(x, y, w, h, rx=8, ry=8, fillColor=fill, strokeColor=border, strokeWidth=1.5))
    draw.add(Rect(x, y + h - 44, w, 44, rx=8, ry=8, fillColor=header, strokeColor=header))
    draw.add(Rect(x, y + h - 44, w, 8, fillColor=header, strokeColor=header))
    text(draw, x + 10, y + h - 18, title, 11, WHITE, True)
    text(draw, x + 10, y + h - 34, table_name, 8, WHITE)
    cy = y + h - 62
    for field in fields:
        for row in wrap(field, max(22, int(w / 7.5))):
            text(draw, x + 10, cy, row, 8.5, INK)
            cy -= 14


def arrow(draw: Drawing, x1, y1, x2, y2, label="", proposed=False):
    color = ORANGE if proposed else colors.HexColor("#75889A")
    line(draw, x1, y1, x2, y2, color, 1.4, [6, 4] if proposed else None)
    if label:
        text(draw, (x1 + x2) / 2, (y1 + y2) / 2 + 5, label, 8, MUTED, anchor="middle")


def header(draw: Drawing, number: int, title_value: str, subtitle: str):
    text(draw, 55, 930, title_value, 28, INK, True)
    text(draw, 55, 899, subtitle, 14, MUTED)
    text(draw, 1345, 930, f"Hoja {number} de 5", 16, INK, True, "end")
    text(draw, 1345, 900, "Contrátame! · Modelado de datos", 12, MUTED, False, "end")
    line(draw, 55, 878, 1345, 878, INK, 1.3)


def footer(draw: Drawing, note: str):
    draw.add(Rect(55, 35, 1290, 58, fillColor=PALE_BLUE, strokeColor=BLUE, strokeWidth=1))
    rows = wrap(note, 185)
    for i, row in enumerate(rows[:3]):
        text(draw, 70, 72 - i * 16, row, 9.5, INK)


def sheet1() -> Drawing:
    d = Drawing(W, H)
    header(d, 1, "Modelo integrado actual de Contrátame!", "Esquema implementado y deuda técnica identificada")
    node(d, 60, 650, 210, 165, "Perfil", "profiles", ["PK/FK id", "nombre, apellido", "estado_cuenta"])
    node(d, 60, 430, 210, 145, "Roles", "user_roles", ["PK perfil_id + rol", "FK otorgado_por"])
    node(d, 320, 650, 230, 165, "Perfil profesional", "worker_profiles", ["PK id", "FK/UQ perfil_id", "estado_aprobacion"])
    node(d, 320, 430, 230, 145, "Solicitud aprobación", "worker_approval_requests", ["FK profesional_id", "estado, snapshot", "FK revisado_por"], "trust")
    node(d, 320, 205, 230, 150, "Certificación LEGADA", "certification_memberships", ["Implementación anterior", "Bs 50 / 12 meses", "retirar o migrar"], "legacy")
    node(d, 610, 650, 220, 165, "Servicios", "worker_services", ["FK profesional_id", "FK categoría_id", "precio BOB"])
    node(d, 610, 430, 220, 145, "Ubicación", "worker_locations", ["geography privada", "zona pública", "radio_m"])
    node(d, 880, 650, 220, 165, "Solicitud", "service_requests", ["FK cliente", "FK profesional", "FK servicio", "estado"])
    node(d, 880, 430, 220, 145, "Cotización", "quotes", ["FK solicitud", "revisión, monto", "estado"])
    node(d, 880, 205, 220, 150, "Contratación", "bookings", ["FK solicitud", "FK cotización aceptada", "estado"])
    node(d, 1150, 650, 200, 165, "Comunicación", "conversations / messages", ["participantes", "mensajes privados", "notificaciones"])
    node(d, 1150, 430, 200, 145, "Confianza", "reviews / reports", ["reseñas verificadas", "reportes", "auditoría"], "trust")
    arrow(d, 270, 730, 320, 730, "0..1")
    arrow(d, 435, 650, 435, 575, "1:N")
    arrow(d, 435, 430, 435, 355, "legado")
    arrow(d, 550, 730, 610, 730, "1:N")
    arrow(d, 830, 730, 880, 730, "selecciona")
    arrow(d, 990, 650, 990, 575, "1:N")
    arrow(d, 990, 430, 990, 355, "0..1")
    arrow(d, 1100, 730, 1150, 730, "1:1")
    arrow(d, 1100, 280, 1150, 500, "genera")
    footer(d, "Regla vigente: la aprobación y verificación profesional son gratuitas. certification_memberships permanece solo como legado técnico y no representa el modelo comercial final. Premium pertenece a la versión 2.")
    return d


def sheet2() -> Drawing:
    d = Drawing(W, H)
    header(d, 2, "Modelo Premium — versión 2", "Suscripción opcional de Bs 50 mensuales · no implementada")
    node(d, 70, 620, 230, 160, "Perfil profesional", "worker_profiles (actual)", ["PK id", "estado_aprobacion", "debe estar aprobado"])
    node(d, 70, 370, 230, 160, "Aprobación gratuita", "worker_approval_requests", ["revisión administrativa", "sin cobro", "habilita visibilidad"], "trust")
    node(d, 390, 650, 230, 160, "Plan Premium", "premium_plans (v2)", ["PK id", "UQ código", "precio_mensual_bob = 50", "activo"], "proposed")
    node(d, 390, 380, 230, 190, "Suscripción Premium", "premium_subscriptions (v2)", ["FK profesional_id", "FK plan_id", "estado", "inicio, vencimiento", "renovación automática"], "proposed")
    node(d, 710, 650, 240, 160, "Proveedor de facturación", "externo / Google Play", ["producto externo", "compra digital", "sin secretos en la app"], "proposed")
    node(d, 710, 380, 240, 190, "Evento de facturación", "premium_billing_events (v2)", ["UQ evento proveedor", "compra / renovación", "cancelación / gracia", "vencimiento / revocación"], "proposed")
    node(d, 1040, 650, 280, 160, "Derecho Premium", "derivado en backend", ["activo solo si verificado", "RLS / backend", "el cliente no se autoactiva"], "trust")
    node(d, 1040, 380, 280, 190, "Beneficios pendientes", "decisión futura", ["definir antes de implementar", "no mejora calificaciones", "no compra confianza", "patrocinio siempre rotulado"], "proposed")
    arrow(d, 185, 620, 185, 530, "gratis")
    arrow(d, 300, 700, 390, 475, "0..N")
    arrow(d, 505, 650, 505, 570, "1:N", True)
    arrow(d, 620, 475, 710, 475, "1:N", True)
    arrow(d, 830, 650, 830, 570, "notifica", True)
    arrow(d, 950, 475, 1040, 700, "actualiza", True)
    arrow(d, 1180, 650, 1180, 570, "habilita", True)
    footer(d, "Los pagos por trabajos se coordinan directamente entre cliente y profesional. Contrátame! no procesa ese dinero, no ofrece custodia y no retiene comisiones. Esta hoja modela únicamente la futura suscripción Premium.")
    return d


def sheet3() -> Drawing:
    d = Drawing(W, H)
    header(d, 3, "Modelo de confianza y verificación", "Aprobación administrativa gratuita · seguridad y trazabilidad")
    node(d, 65, 650, 220, 160, "Perfil profesional", "worker_profiles", ["estado_aprobacion", "datos profesionales", "cuenta activa"])
    node(d, 65, 400, 220, 170, "Solicitud aprobación", "worker_approval_requests", ["snapshot", "pendiente / aprobada", "rechazada con motivo"], "trust")
    node(d, 365, 650, 230, 160, "Verificación pública", "derivada", ["worker aprobado", "cuenta activa", "sin pago"], "trust")
    node(d, 365, 400, 230, 170, "Documentos privados", "propuesta", ["Storage privado", "acceso administrativo", "retención por definir"], "proposed")
    node(d, 675, 650, 230, 160, "Revisión administrativa", "panel admin", ["aprobar / rechazar", "actor y hora servidor", "mínimo dato necesario"], "trust")
    node(d, 675, 400, 230, 170, "Registro auditoría", "audit_logs", ["append-only", "acción / entidad", "metadata minimizada"])
    node(d, 985, 650, 230, 160, "Reporte de usuario", "user_reports", ["motivo / estado", "sin sanción automática", "resolución admin"])
    node(d, 985, 400, 230, 170, "Señal de riesgo", "propuesta", ["regla / evidencia", "revisión humana", "confirmada / descartada"], "proposed")
    arrow(d, 175, 650, 175, 570, "1:N")
    arrow(d, 285, 730, 365, 730, "deriva")
    arrow(d, 595, 730, 675, 730, "gestiona")
    arrow(d, 790, 650, 790, 570, "audita")
    arrow(d, 905, 730, 985, 730, "atiende")
    arrow(d, 1100, 650, 1100, 570, "puede generar", True)
    footer(d, "La verificación no se compra: deriva de la aprobación administrativa gratuita. Premium es comercial y separado; nunca modifica aprobación, reputación, reportes, sanciones ni resultados de verificación.")
    return d


def sheet4() -> Drawing:
    d = Drawing(W, H)
    header(d, 4, "Reportes, calificaciones, soporte y ayuda", "Modelo actual y ampliaciones propuestas")
    node(d, 60, 650, 210, 160, "Reseña", "reviews (actual)", ["FK booking único", "calificación 1-5", "comentario inmutable"], "trust")
    node(d, 60, 405, 210, 170, "Reporte", "user_reports (actual)", ["denunciante / denunciado", "motivo / estado", "resolución admin"], "trust")
    node(d, 340, 650, 220, 160, "Dimensiones", "rating_dimensions", ["calidad", "puntualidad", "comunicación", "por definir"], "proposed")
    node(d, 340, 405, 220, 170, "Evidencia reporte", "report_evidence", ["ruta Storage privada", "mime / tamaño", "retención por definir"], "proposed")
    node(d, 630, 650, 220, 160, "Respuesta reseña", "review_responses", ["una por reseña", "autor profesional", "moderación"], "proposed")
    node(d, 630, 405, 220, 170, "Caso de soporte", "support_cases", ["categoría / prioridad", "estado / asignado", "booking o reporte opcional"], "proposed")
    node(d, 920, 650, 220, 160, "Centro de ayuda", "help_articles", ["FAQ", "prevención de estafas", "contenido versionado"], "proposed")
    node(d, 920, 405, 220, 170, "Mensajes soporte", "support_case_messages", ["caso / autor", "contenido privado", "adjuntos"], "proposed")
    node(d, 1190, 525, 170, 180, "Medida admin", "propuesta", ["advertencia", "suspensión", "apelación", "siempre auditada"], "proposed")
    arrow(d, 270, 730, 340, 730, "1:N", True)
    arrow(d, 270, 490, 340, 490, "1:N", True)
    arrow(d, 560, 730, 630, 730, "0..1", True)
    arrow(d, 560, 490, 630, 490, "0..1:N", True)
    arrow(d, 850, 490, 920, 490, "1:N", True)
    arrow(d, 1140, 490, 1190, 595, "resuelve", True)
    footer(d, "Una queja o reporte puede relacionarse con un trabajo, pero Contrátame! no decide reembolsos ni custodia dinero del servicio. Soporte orienta, documenta y modera conductas o contenido dentro de la plataforma.")
    return d


def sheet5() -> Drawing:
    d = Drawing(W, H)
    header(d, 5, "Modelo de emparejamiento robusto", "Explicable, multicriterio, justo y compatible con PostGIS")
    node(d, 60, 665, 210, 150, "Necesidad cliente", "entrada", ["categoría / servicio", "zona", "presupuesto", "fecha preferida"])
    node(d, 60, 430, 210, 160, "Candidato elegible", "worker_profiles", ["aprobado y activo", "servicio vigente", "cobertura", "disponibilidad"])
    node(d, 340, 665, 220, 150, "Prefiltro seguro", "PostGIS + reglas", ["distancia / radio", "categoría", "estado", "sin ubicación privada"])
    node(d, 340, 430, 220, 160, "Señales de calidad", "datos derivados", ["calificación verificada", "trabajos terminados", "respuesta", "cancelaciones"])
    node(d, 640, 665, 220, 150, "Puntaje candidato", "matching_scores", ["componentes separados", "pesos versionados", "sin caja negra"], "proposed")
    node(d, 640, 430, 220, 160, "Explicación", "match_explanations", ["por qué aparece", "factores principales", "sin datos sensibles"], "proposed")
    node(d, 940, 665, 220, 150, "Ranking orgánico", "resultado", ["relevancia", "calidad", "equidad", "diversidad"])
    node(d, 940, 430, 220, 160, "Patrocinio Premium", "opcional v2", ["rotulado Patrocinado", "cupo limitado", "no altera confianza"], "proposed")
    node(d, 1210, 545, 150, 170, "Resultado", "lista explicable", ["orgánico", "patrocinado separado", "feedback"])
    arrow(d, 270, 740, 340, 740, "filtra")
    arrow(d, 270, 510, 340, 510, "señales")
    arrow(d, 560, 740, 640, 740, "puntúa", True)
    arrow(d, 560, 510, 640, 510, "explica", True)
    arrow(d, 860, 740, 940, 740, "ordena", True)
    arrow(d, 860, 510, 940, 510, "justifica", True)
    arrow(d, 1160, 740, 1210, 630, "combina")
    arrow(d, 1160, 510, 1210, 590, "separa")
    footer(d, "Premium no otorga verificación, mejores calificaciones ni una ventaja oculta. Si en la versión 2 existe visibilidad pagada, debe mostrarse separada y rotulada como Patrocinado, preservando el ranking orgánico.")
    return d


MMD = {
    "01-modelo-integrado-actual-es.mmd": """classDiagram\nclass Perfil\nclass PerfilProfesional\nclass SolicitudAprobacion\nclass CertificacionLegada\nclass Servicio\nclass Solicitud\nclass Cotizacion\nclass Contratacion\nclass Resena\nclass Reporte\nPerfil \"1\" -- \"0..1\" PerfilProfesional\nPerfilProfesional \"1\" -- \"0..*\" SolicitudAprobacion : verificacion_gratuita\nPerfilProfesional \"1\" -- \"0..*\" CertificacionLegada : retirar_o_migrar\nPerfilProfesional \"1\" -- \"0..*\" Servicio\nSolicitud \"1\" -- \"0..*\" Cotizacion\nSolicitud \"1\" -- \"0..1\" Contratacion\nContratacion \"1\" -- \"0..1\" Resena\n""",
    "02-modelo-pagos-es.mmd": """classDiagram\nclass PerfilProfesional\nclass SolicitudAprobacion\nclass PlanPremium\nclass SuscripcionPremium\nclass EventoFacturacionPremium\nclass DerechoPremium\nPerfilProfesional \"1\" -- \"0..*\" SolicitudAprobacion : verificacion_gratuita\nPerfilProfesional \"1\" -- \"0..*\" SuscripcionPremium : contrata_v2\nPlanPremium \"1\" -- \"0..*\" SuscripcionPremium\nSuscripcionPremium \"1\" -- \"0..*\" EventoFacturacionPremium\nSuscripcionPremium \"1\" -- \"0..1\" DerechoPremium\n""",
    "03-modelo-confianza-verificacion-es.mmd": """classDiagram\nclass PerfilProfesional\nclass SolicitudAprobacion\nclass VerificacionPublica\nclass RevisionAdministrativa\nclass DocumentoPrivado\nclass RegistroAuditoria\nPerfilProfesional \"1\" -- \"0..*\" SolicitudAprobacion\nSolicitudAprobacion \"1\" -- \"0..1\" VerificacionPublica : deriva_gratis\nRevisionAdministrativa \"1\" -- \"0..*\" SolicitudAprobacion\nRevisionAdministrativa \"1\" -- \"0..*\" RegistroAuditoria\n""",
    "04-modelo-reportes-calificaciones-soporte-es.mmd": """classDiagram\nclass Resena\nclass DimensionCalificacion\nclass RespuestaResena\nclass Reporte\nclass EvidenciaReporte\nclass CasoSoporte\nclass MensajeSoporte\nclass ArticuloAyuda\nResena \"1\" -- \"0..*\" DimensionCalificacion\nResena \"1\" -- \"0..1\" RespuestaResena\nReporte \"1\" -- \"0..*\" EvidenciaReporte\nReporte \"0..1\" -- \"0..*\" CasoSoporte\nCasoSoporte \"1\" -- \"0..*\" MensajeSoporte\n""",
    "05-modelo-emparejamiento-es.mmd": """flowchart LR\nA[Necesidad del cliente] --> B[Prefiltro PostGIS y elegibilidad]\nC[Profesionales aprobados y activos] --> B\nB --> D[Puntaje multicriterio versionado]\nE[Calidad y comportamiento derivados] --> D\nD --> F[Ranking organico explicable]\nD --> G[Explicacion del resultado]\nH[Premium v2] --> I[Espacio patrocinado rotulado]\nF --> J[Resultados]\nI --> J\n""",
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    MMD_OUT.mkdir(parents=True, exist_ok=True)
    sheets = [sheet1(), sheet2(), sheet3(), sheet4(), sheet5()]
    names = [
        "01-modelo-integrado-actual-es",
        "02-modelo-pagos-es",
        "03-modelo-confianza-verificacion-es",
        "04-modelo-reportes-calificaciones-soporte-es",
        "05-modelo-emparejamiento-es",
    ]
    pdf_parts = []
    for name, drawing in zip(names, sheets):
        renderSVG.drawToFile(drawing, str(SVG_OUT / f"{name}.svg"))
        part = OUT / f"{name}.pdf"
        renderPDF.drawToFile(drawing, str(part))
        pdf_parts.append(part)
    for name, source in MMD.items():
        (MMD_OUT / name).write_text(source, encoding="utf-8")
    writer = PdfWriter()
    for part in pdf_parts:
        for page in PdfReader(str(part)).pages:
            writer.add_page(page)
    with (OUT / "modelos-datos-contratame-es.pdf").open("wb") as stream:
        writer.write(stream)
    (OUT / "LEEME-ACTUALIZACION.txt").write_text(
        "Actualizado 2026-11-19. Los SVG, PDF y fuentes Mermaid son canónicos. "
        "Los archivos StarUML anteriores se conservan únicamente como fuente histórica y no deben usarse para imprimir.\n",
        encoding="utf-8",
    )
    print(OUT)


if __name__ == "__main__":
    main()
