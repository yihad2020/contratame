from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re
from typing import Iterable

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Flowable,
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "output" / "pdf" / "modelado-datos-contratame-es.pdf"

BLUE = colors.HexColor("#1769AA")
NAVY = colors.HexColor("#17324D")
GREEN = colors.HexColor("#2E9D61")
INK = colors.HexColor("#17212B")
MUTED = colors.HexColor("#52606D")
LINE = colors.HexColor("#CBD5DF")
PALE_BLUE = colors.HexColor("#EAF4FC")
PALE_GREEN = colors.HexColor("#EAF7EF")
PALE_ORANGE = colors.HexColor("#FFF4E5")
PALE_RED = colors.HexColor("#FDECEC")
WHITE = colors.white


def register_fonts() -> tuple[str, str]:
    regular = Path("C:/Windows/Fonts/arial.ttf")
    bold = Path("C:/Windows/Fonts/arialbd.ttf")
    if regular.exists() and bold.exists():
        pdfmetrics.registerFont(TTFont("ContratameRegular", str(regular)))
        pdfmetrics.registerFont(TTFont("ContratameBold", str(bold)))
        return "ContratameRegular", "ContratameBold"
    return "Helvetica", "Helvetica-Bold"


FONT, FONT_BOLD = register_fonts()
PAGE_SIZE = landscape(A4)

ACCENTS = {
    "academica": "académica", "administracion": "administración", "ampliacion": "ampliación",
    "aplicacion": "aplicación", "apelacion": "apelación", "asignacion": "asignación",
    "atomica": "atómica", "auditoria": "auditoría", "autorizacion": "autorización",
    "automaticos": "automáticos", "busqueda": "búsqueda", "calificacion": "calificación",
    "catalogo": "catálogo", "certificacion": "certificación", "comunicacion": "comunicación",
    "conversacion": "conversación", "contratacion": "contratación", "contratame": "Contrátame",
    "cotizacion": "cotización", "criticas": "críticas", "decision": "decisión",
    "definicion": "definición", "despues": "después", "dimension": "dimensión",
    "direccion": "dirección", "espanol": "español", "evidencia": "evidencia",
    "extension": "extensión", "fisica": "física", "guia": "guía",
    "implementacion": "implementación", "impresion": "impresión", "informacion": "información",
    "investigacion": "investigación", "limites": "límites", "metricas": "métricas",
    "minimos": "mínimos", "moderacion": "moderación", "notificacion": "notificación",
    "operacion": "operación", "pagina": "página", "participacion": "participación",
    "politicas": "políticas", "polimorfica": "polimórfica", "proposito": "propósito",
    "publicacion": "publicación", "publicas": "públicas", "publico": "público",
    "relacion": "relación", "replica": "réplica", "reputacion": "reputación",
    "resolucion": "resolución", "retencion": "retención", "revision": "revisión",
    "sancion": "sanción", "satisfaccion": "satisfacción", "tecnologia": "tecnología",
    "transaccion": "transacción", "ubicacion": "ubicación", "unica": "única",
    "unico": "único", "validacion": "validación",
}
ACCENT_PATTERN = re.compile(r"\b(" + "|".join(map(re.escape, ACCENTS)) + r")\b", re.IGNORECASE)


def es(text: str) -> str:
    def replace(match: re.Match[str]) -> str:
        original = match.group(0)
        replacement = ACCENTS[original.lower()]
        if original.isupper():
            return replacement.upper()
        if original[:1].isupper():
            return replacement[:1].upper() + replacement[1:]
        return replacement
    return ACCENT_PATTERN.sub(replace, text)


styles = getSampleStyleSheet()
styles.add(ParagraphStyle(
    name="TitleES", fontName=FONT_BOLD, fontSize=25, leading=29,
    textColor=NAVY, alignment=TA_LEFT, spaceAfter=8,
))
styles.add(ParagraphStyle(
    name="SubtitleES", fontName=FONT, fontSize=11, leading=15,
    textColor=MUTED, alignment=TA_LEFT,
))
styles.add(ParagraphStyle(
    name="H1ES", fontName=FONT_BOLD, fontSize=17, leading=20,
    textColor=NAVY, spaceBefore=3, spaceAfter=8,
))
styles.add(ParagraphStyle(
    name="H2ES", fontName=FONT_BOLD, fontSize=11, leading=14,
    textColor=BLUE, spaceBefore=4, spaceAfter=4,
))
styles.add(ParagraphStyle(
    name="BodyES", fontName=FONT, fontSize=8.6, leading=11.5,
    textColor=INK, spaceAfter=5,
))
styles.add(ParagraphStyle(
    name="SmallES", fontName=FONT, fontSize=7.2, leading=9.2,
    textColor=MUTED,
))
styles.add(ParagraphStyle(
    name="TableHeaderES", fontName=FONT_BOLD, fontSize=7.2, leading=8.5,
    textColor=WHITE, alignment=TA_LEFT,
))
styles.add(ParagraphStyle(
    name="TableCellES", fontName=FONT, fontSize=6.8, leading=8.5,
    textColor=INK,
))
styles.add(ParagraphStyle(
    name="CalloutES", fontName=FONT, fontSize=8, leading=11,
    textColor=INK, backColor=PALE_BLUE, borderColor=BLUE,
    borderWidth=0.7, borderPadding=7, spaceAfter=7,
))


def p(text: str, style: str = "BodyES") -> Paragraph:
    return Paragraph(es(text), styles[style])


def bullet(text: str) -> Paragraph:
    return Paragraph(es(f"&#8226;&nbsp; {text}"), styles["BodyES"])


def table(headers: list[str], rows: list[list[str]], widths: list[float]) -> Table:
    data = [[p(value, "TableHeaderES") for value in headers]]
    data.extend([[p(value, "TableCellES") for value in row] for row in rows])
    result = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT")
    result.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("GRID", (0, 0), (-1, -1), 0.35, LINE),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, colors.HexColor("#F7F9FB")]),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return result


@dataclass(frozen=True)
class Node:
    key: str
    title: str
    table_name: str
    fields: tuple[str, ...]
    x: float
    y: float
    w: float
    h: float
    tone: str = "current"


@dataclass(frozen=True)
class Edge:
    source: str
    target: str
    label: str


class Diagram(Flowable):
    def __init__(self, nodes: Iterable[Node], edges: Iterable[Edge], width: float = 760, height: float = 425):
        super().__init__()
        self.nodes = {node.key: node for node in nodes}
        self.edges = list(edges)
        self.width = width
        self.height = height

    def wrap(self, avail_width, avail_height):
        scale = min(1.0, avail_width / self.width, avail_height / self.height)
        self._scale = scale
        return self.width * scale, self.height * scale

    def draw(self):
        canvas = self.canv
        scale = getattr(self, "_scale", 1.0)
        canvas.saveState()
        canvas.scale(scale, scale)

        for edge in self.edges:
            source = self.nodes[edge.source]
            target = self.nodes[edge.target]
            x1, y1 = source.x + source.w / 2, source.y + source.h / 2
            x2, y2 = target.x + target.w / 2, target.y + target.h / 2
            dx, dy = x2 - x1, y2 - y1
            if abs(dx) >= abs(dy):
                x1 = source.x + (source.w if dx > 0 else 0)
                x2 = target.x + (0 if dx > 0 else target.w)
            else:
                y1 = source.y + (source.h if dy > 0 else 0)
                y2 = target.y + (0 if dy > 0 else target.h)
            canvas.setStrokeColor(colors.HexColor("#8A99A8"))
            canvas.setLineWidth(0.65)
            canvas.line(x1, y1, x2, y2)
            if edge.label:
                mx, my = (x1 + x2) / 2, (y1 + y2) / 2
                canvas.setFillColor(WHITE)
                canvas.rect(mx - 18, my - 4, 36, 8, fill=1, stroke=0)
                canvas.setFillColor(MUTED)
                canvas.setFont(FONT, 5.7)
                canvas.drawCentredString(mx, my - 2, es(edge.label))

        for node in self.nodes.values():
            if node.tone == "proposed":
                fill, border, header = PALE_ORANGE, colors.HexColor("#D48B20"), colors.HexColor("#C97900")
            elif node.tone == "sensitive":
                fill, border, header = PALE_RED, colors.HexColor("#C94949"), colors.HexColor("#A93333")
            elif node.tone == "trust":
                fill, border, header = PALE_GREEN, GREEN, colors.HexColor("#237A4A")
            else:
                fill, border, header = PALE_BLUE, BLUE, NAVY
            canvas.setFillColor(fill)
            canvas.setStrokeColor(border)
            canvas.setLineWidth(0.8)
            canvas.roundRect(node.x, node.y, node.w, node.h, 5, fill=1, stroke=1)
            canvas.setFillColor(header)
            canvas.roundRect(node.x, node.y + node.h - 22, node.w, 22, 5, fill=1, stroke=0)
            canvas.rect(node.x, node.y + node.h - 22, node.w, 6, fill=1, stroke=0)
            canvas.setFillColor(WHITE)
            canvas.setFont(FONT_BOLD, 7.2)
            canvas.drawString(node.x + 5, node.y + node.h - 9, es(node.title))
            canvas.setFont(FONT, 5.7)
            canvas.drawString(node.x + 5, node.y + node.h - 17, es(node.table_name))
            canvas.setFillColor(INK)
            canvas.setFont(FONT, 5.8)
            cursor = node.y + node.h - 32
            for field in node.fields:
                canvas.drawString(node.x + 5, cursor, es(field))
                cursor -= 8
        canvas.restoreState()


def page_header_footer(canvas, doc):
    canvas.saveState()
    width, height = PAGE_SIZE
    canvas.setStrokeColor(LINE)
    canvas.setLineWidth(0.5)
    canvas.line(14 * mm, 12 * mm, width - 14 * mm, 12 * mm)
    canvas.setFont(FONT, 6.5)
    canvas.setFillColor(MUTED)
    canvas.drawString(14 * mm, 7.5 * mm, "Contrátame! - Modelado de datos - 2026-11-19")
    canvas.drawRightString(width - 14 * mm, 7.5 * mm, f"Página {doc.page}")
    canvas.restoreState()


def section_title(number: str, title: str, subtitle: str | None = None):
    items = [p(f"{number}. {title}", "H1ES")]
    if subtitle:
        items.append(p(subtitle, "SubtitleES"))
        items.append(Spacer(1, 5))
    return items


def professional_diagram() -> Diagram:
    nodes = [
        Node("auth", "Usuario Auth", "auth.users (externa)", ("PK id",), 8, 335, 105, 58),
        Node("profile", "Perfil", "profiles", ("PK/FK id", "nombre, apellido", "estado_cuenta"), 140, 325, 112, 72),
        Node("role", "Rol", "user_roles", ("PK/FK perfil_id", "PK rol", "FK otorgado_por"), 140, 220, 112, 72),
        Node("worker", "Perfil profesional", "worker_profiles", ("PK id", "FK/UQ perfil_id", "estado_aprobacion"), 292, 315, 124, 82),
        Node("location", "Ubicacion", "worker_locations", ("PK/FK profesional_id", "ubicacion_privada", "zona, ciudad, radio"), 472, 340, 128, 78, "sensitive"),
        Node("service", "Servicio", "worker_services", ("PK id", "FK profesional_id", "FK categoria_id", "precio BOB"), 472, 235, 128, 86),
        Node("category", "Categoria", "service_categories", ("PK id", "UQ slug", "activa"), 634, 240, 116, 72),
        Node("availability", "Disponibilidad", "worker_availability", ("PK id", "FK profesional_id", "dia y horario"), 292, 190, 124, 72),
        Node("portfolio", "Portafolio", "worker_portfolio_items", ("PK id", "FK profesional_id", "ruta Storage"), 472, 120, 128, 72),
        Node("approval", "Solicitud aprobacion", "worker_approval_requests", ("PK id", "FK profesional_id", "snapshot", "FK revisado_por"), 292, 70, 124, 84),
        Node("cert", "Certificacion LEGADA", "certification_memberships", ("PK id", "FK profesional_id", "estado", "precio y vigencia"), 472, 20, 128, 84, "sensitive"),
    ]
    edges = [
        Edge("auth", "profile", "1:1"), Edge("profile", "role", "1:N"),
        Edge("profile", "worker", "1:0..1"), Edge("worker", "location", "1:0..1"),
        Edge("worker", "service", "1:N"), Edge("category", "service", "1:N"),
        Edge("worker", "availability", "1:N"), Edge("worker", "portfolio", "1:N"),
        Edge("worker", "approval", "1:N"), Edge("worker", "cert", "legado"),
    ]
    return Diagram(nodes, edges)


def transaction_diagram() -> Diagram:
    nodes = [
        Node("profile", "Perfil cliente", "profiles", ("PK id", "estado_cuenta"), 8, 330, 108, 60),
        Node("worker", "Profesional", "worker_profiles", ("PK id", "FK perfil_id"), 8, 230, 108, 60),
        Node("service", "Servicio", "worker_services", ("PK id", "FK profesional_id"), 8, 130, 108, 60),
        Node("request", "Solicitud servicio", "service_requests", ("PK id", "FK cliente", "FK profesional", "FK servicio", "estado"), 170, 270, 128, 96),
        Node("requestloc", "Ubicacion exacta", "service_request_locations", ("PK/FK solicitud_id", "geography", "direccion"), 342, 345, 128, 72, "sensitive"),
        Node("conversation", "Conversacion", "conversations", ("PK id", "FK/UQ solicitud_id", "estado"), 342, 245, 128, 72),
        Node("message", "Mensaje", "messages", ("PK id", "FK conversacion", "FK remitente", "contenido"), 520, 245, 118, 82),
        Node("quote", "Cotizacion", "quotes", ("PK id", "FK solicitud", "revision", "monto BOB", "estado"), 342, 125, 128, 92),
        Node("booking", "Contratacion", "bookings", ("PK id", "FK/UQ solicitud", "FK/UQ cotizacion", "FK cliente", "FK profesional", "estado"), 520, 105, 128, 108),
        Node("history", "Historial estados", "booking_status_history", ("PK id", "FK contratacion", "estado anterior/nuevo", "FK actor"), 666, 155, 92, 92),
        Node("review", "Resena", "reviews", ("PK id", "FK/UQ contratacion", "calificacion 1-5", "comentario"), 520, 8, 128, 82, "trust"),
    ]
    edges = [
        Edge("profile", "request", "1:N"), Edge("worker", "request", "1:N"),
        Edge("service", "request", "1:N"), Edge("request", "requestloc", "1:1"),
        Edge("request", "conversation", "1:1"), Edge("conversation", "message", "1:N"),
        Edge("request", "quote", "1:N"), Edge("request", "booking", "1:0..1"),
        Edge("quote", "booking", "1:0..1"), Edge("booking", "history", "1:N"),
        Edge("booking", "review", "1:0..1"),
    ]
    return Diagram(nodes, edges)


def trust_diagram() -> Diagram:
    nodes = [
        Node("profile", "Perfil", "profiles", ("PK id", "estado_cuenta"), 12, 315, 115, 60),
        Node("worker", "Profesional", "worker_profiles", ("PK id", "FK perfil_id"), 12, 210, 115, 60),
        Node("booking", "Contratacion", "bookings", ("PK id", "FK cliente", "FK profesional"), 12, 105, 115, 68),
        Node("review", "Resena verificada", "reviews", ("PK id", "FK/UQ contratacion", "calificacion 1-5", "inmutable"), 190, 300, 132, 82, "trust"),
        Node("report", "Reporte usuario", "user_reports", ("PK id", "FK denunciante", "FK denunciado", "FK contratacion opcional", "motivo y estado"), 190, 150, 132, 100, "trust"),
        Node("favorite", "Favorito", "favorites", ("PK/FK perfil", "PK/FK profesional"), 190, 55, 132, 62),
        Node("cert", "Certificacion LEGADA", "certification_memberships", ("PK id", "FK profesional", "estado y vigencia"), 375, 300, 132, 72, "sensitive"),
        Node("notification", "Notificacion", "notifications", ("PK id", "FK perfil", "tipo", "entidad relacionada"), 375, 190, 132, 78),
        Node("audit", "Auditoria", "audit_logs", ("PK bigint id", "FK actor opcional", "accion", "entidad", "metadata"), 375, 55, 132, 92, "sensitive"),
        Node("admin", "Administrador", "user_roles", ("PK perfil_id + rol", "rol = admin"), 570, 195, 125, 68),
    ]
    edges = [
        Edge("booking", "review", "1:0..1"), Edge("profile", "report", "1:N"),
        Edge("booking", "report", "0..1:N"), Edge("profile", "favorite", "1:N"),
        Edge("worker", "favorite", "1:N"), Edge("worker", "cert", "legado"),
        Edge("profile", "notification", "1:N"), Edge("profile", "audit", "0..1:N"),
        Edge("admin", "report", "modera"), Edge("admin", "audit", "genera"),
    ]
    return Diagram(nodes, edges)


def proposed_diagram() -> Diagram:
    nodes = [
        Node("review", "Resena actual", "reviews", ("PK id", "calificacion global"), 8, 330, 112, 62, "trust"),
        Node("dimension", "Dimension", "rating_dimensions", ("PK id", "UQ codigo", "activa"), 170, 350, 120, 68, "proposed"),
        Node("score", "Puntaje", "review_dimension_scores", ("PK/FK resena", "PK/FK dimension", "puntaje 1-5"), 170, 260, 120, 72, "proposed"),
        Node("response", "Respuesta", "review_responses", ("PK id", "FK/UQ resena", "FK autor", "moderacion"), 8, 220, 112, 82, "proposed"),
        Node("report", "Reporte actual", "user_reports", ("PK id", "motivo", "estado"), 335, 335, 120, 68, "trust"),
        Node("evidence", "Evidencia", "report_evidence", ("PK id", "FK reporte", "ruta Storage", "mime y tamano"), 500, 335, 120, 78, "proposed"),
        Node("case", "Caso soporte", "support_cases", ("PK id", "FK solicitante", "FK reporte opcional", "categoria/prioridad", "estado/asignado"), 335, 195, 120, 102, "proposed"),
        Node("supportmsg", "Mensaje soporte", "support_case_messages", ("PK id", "FK caso", "FK autor", "contenido/interno"), 500, 210, 120, 82, "proposed"),
        Node("attachment", "Adjunto", "support_case_attachments", ("PK id", "FK caso", "FK mensaje opcional", "ruta Storage"), 650, 210, 100, 82, "proposed"),
        Node("category", "Categoria ayuda", "help_categories", ("PK id", "UQ slug", "activa"), 335, 70, 120, 68, "proposed"),
        Node("article", "Articulo / FAQ", "help_articles", ("PK id", "FK categoria", "tipo", "estado/version"), 500, 60, 120, 82, "proposed"),
    ]
    edges = [
        Edge("review", "score", "1:N"), Edge("dimension", "score", "1:N"),
        Edge("review", "response", "1:0..1"), Edge("report", "evidence", "1:N"),
        Edge("report", "case", "0..1:N"), Edge("case", "supportmsg", "1:N"),
        Edge("case", "attachment", "1:N"), Edge("supportmsg", "attachment", "0..1:N"),
        Edge("category", "article", "1:N"),
    ]
    return Diagram(nodes, edges)


def premium_diagram() -> Diagram:
    nodes = [
        Node("worker", "Perfil profesional", "worker_profiles (actual)", ("PK id", "estado_aprobacion"), 25, 205, 135, 72),
        Node("approval", "Aprobacion gratuita", "worker_approval_requests", ("PK id", "FK profesional", "estado", "FK revisado_por"), 25, 70, 135, 86, "trust"),
        Node("plan", "Plan Premium", "premium_plans (v2)", ("PK id", "UQ codigo", "precio mensual BOB", "activo"), 255, 230, 145, 86, "proposed"),
        Node("subscription", "Suscripcion Premium", "premium_subscriptions (v2)", ("PK id", "FK profesional", "FK plan", "estado", "inicio/vencimiento"), 255, 85, 145, 100, "proposed"),
        Node("event", "Evento facturacion", "premium_billing_events (v2)", ("PK id", "FK suscripcion", "UQ evento proveedor", "tipo", "procesado_en"), 500, 90, 155, 100, "proposed"),
    ]
    edges = [
        Edge("worker", "approval", "1:N gratis"),
        Edge("worker", "subscription", "1:N opcional"),
        Edge("plan", "subscription", "1:N"),
        Edge("subscription", "event", "1:N"),
    ]
    return Diagram(nodes, edges, width=720, height=330)


def build_story():
    story: list = []
    story.extend([
        Spacer(1, 22 * mm),
        p("CONTRATAME!", "H2ES"),
        p("Modelado de datos", "TitleES"),
        p("Diagrama de clases, modelo relacional y propuestas de confianza, soporte y Premium v2", "SubtitleES"),
        Spacer(1, 12 * mm),
        Table([
            [p("Base", "TableHeaderES"), p("Resultado", "TableHeaderES")],
            [p("Esquema real", "TableCellES"), p("22 tablas publicas verificadas en las migraciones.", "TableCellES")],
            [p("Tecnologia", "TableCellES"), p("PostgreSQL, PostGIS, Supabase Auth, Storage, RLS y RPC.", "TableCellES")],
            [p("Estado", "TableCellES"), p("Modelo actual descriptivo; ampliaciones de soporte claramente marcadas como propuestas.", "TableCellES")],
            [p("Fecha", "TableCellES"), p("19 de noviembre de 2026", "TableCellES")],
        ], colWidths=[45 * mm, 150 * mm], style=[
            ("BACKGROUND", (0, 0), (-1, 0), NAVY),
            ("GRID", (0, 0), (-1, -1), 0.4, LINE),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 7),
            ("RIGHTPADDING", (0, 0), (-1, -1), 7),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]),
        Spacer(1, 12 * mm),
        p("Documento preparado para revision academica e impresion. Los nombres de tablas se conservan en ingles por trazabilidad tecnica; sus conceptos y explicaciones se presentan en espanol.", "CalloutES"),
        PageBreak(),
    ])

    story.extend(section_title("1", "Resumen ejecutivo"))
    story.extend([
        p("El modelo actual separa identidad, oferta profesional, transaccion, comunicacion y confianza. Las relaciones criticas se protegen tanto con claves foraneas y unicidad como con operaciones controladas y RLS."),
        table(
            ["Dominio", "Tablas", "Responsabilidad"],
            [
                ["Identidad", "profiles, user_roles", "Cuenta de aplicacion, estado y rol administrativo."],
                ["Oferta profesional", "7 tablas worker/service", "Onboarding, servicios, zona, agenda, portafolio y aprobacion."],
                ["Contratacion", "service_requests, quotes, bookings y auxiliares", "Solicitud, ubicacion privada, cotizacion y ciclo del trabajo."],
                ["Comunicacion", "conversations, messages, notifications", "Interaccion privada y avisos persistentes."],
                ["Confianza", "reviews, user_reports, favorites, audit_logs", "Reputacion verificada, denuncias, aprobacion gratuita y trazabilidad."],
                ["Legado", "certification_memberships", "Certificacion pagada anterior; debe retirarse o migrarse."],
            ],
            [34 * mm, 77 * mm, 145 * mm],
        ),
        Spacer(1, 5),
        p("Hallazgo principal", "H2ES"),
        p("La aprobacion y verificacion profesional son gratuitas. La tabla certification_memberships pertenece a una implementacion anterior y no representa el modelo comercial final. Premium costara Bs 50 mensuales y se implementara en una segunda version; no reemplazara aprobacion, reputacion ni moderacion.", "CalloutES"),
        p("Convenciones", "H2ES"),
        bullet("PK: clave primaria. FK: clave foranea. UQ: valor o relacion unica."),
        bullet("Las ubicaciones exactas se consideran datos sensibles y se aislan en tablas especializadas."),
        bullet("Los promedios de reputacion se derivan; no se almacenan como una fuente duplicada."),
        bullet("auth.users es una entidad externa gestionada por Supabase Auth."),
        PageBreak(),
    ])

    story.extend(section_title("2", "Diagrama de clases - identidad y oferta profesional", "Modelo implementado"))
    story.append(professional_diagram())
    story.append(PageBreak())

    story.extend(section_title("3", "Diagrama de clases - solicitud y contratacion", "Modelo implementado"))
    story.append(transaction_diagram())
    story.append(PageBreak())

    story.extend(section_title("4", "Diagrama de clases - confianza y moderacion", "Modelo implementado"))
    story.append(trust_diagram())
    story.append(PageBreak())

    entity_rows = [
        ["profiles", "Perfil de aplicacion 1:1 con Auth.", "id -> auth.users", "account_status"],
        ["user_roles", "Rol administrativo y otorgante.", "profile_id, granted_by", "PK compuesta"],
        ["worker_profiles", "Extension profesional del perfil.", "profile_id", "UNIQUE(profile_id)"],
        ["worker_locations", "Base exacta privada y zona publica.", "worker_id", "PK/FK 1:0..1, PostGIS"],
        ["service_categories", "Catalogo de oficios/servicios.", "-", "UNIQUE(slug)"],
        ["worker_services", "Servicio ofrecido y precio.", "worker_id, category_id", "tipo/precio consistente"],
        ["worker_availability", "Rangos recurrentes semanales.", "worker_id", "sin solapamiento"],
        ["worker_portfolio_items", "Metadatos de imagen privada.", "worker_id", "ruta Storage"],
        ["worker_approval_requests", "Historial inmutable de envios.", "worker_id, reviewed_by", "una pendiente"],
        ["service_requests", "Solicitud directa cliente-profesional.", "cliente, worker, servicio", "servicio pertenece al worker"],
        ["service_request_locations", "Direccion y punto exactos.", "service_request_id", "PK/FK 1:1, PostGIS"],
        ["conversations", "Canal asociado a la solicitud.", "service_request_id", "UNIQUE(solicitud)"],
        ["messages", "Mensajes de participantes.", "conversation_id, sender", "texto/sistema"],
        ["notifications", "Avisos persistentes.", "profile_id", "referencia polimorfica controlada"],
        ["quotes", "Revisiones de cotizacion.", "service_request_id", "revision unica; una aceptada"],
        ["bookings", "Contratacion por cotizacion aceptada.", "solicitud, cotizacion, partes", "1:1 solicitud/cotizacion"],
        ["booking_status_history", "Trazabilidad del ciclo.", "booking_id, actor", "append-only"],
        ["reviews", "Reseña verificada post-servicio.", "booking_id", "una por booking; 1-5"],
        ["favorites", "Relacion perfil-profesional.", "profile_id, worker_id", "PK compuesta"],
        ["user_reports", "Denuncia y moderacion.", "denunciante, denunciado, booking", "contexto/motivo unico"],
        ["certification_memberships", "Entidad legada por migrar o retirar.", "worker_id", "no usar como monetizacion final"],
        ["audit_logs", "Eventos administrativos sensibles.", "actor_profile_id", "append-only"],
    ]
    story.extend(section_title("5", "Diccionario resumido de entidades", "22 tablas publicas implementadas"))
    story.append(table(["Tabla", "Proposito", "FK principales", "Integridad clave"], entity_rows, [43 * mm, 78 * mm, 65 * mm, 70 * mm]))
    story.append(PageBreak())

    story.extend(section_title("6", "Integridad, privacidad y seguridad"))
    security_rows = [
        ["Ubicacion base del trabajador", "Privado sensible", "worker_locations", "Nunca lectura publica directa; busqueda mediante RPC."],
        ["Ubicacion exacta del trabajo", "Privado sensible", "service_request_locations", "Separada 1:1; acceso por participacion y etapa."],
        ["Mensajes", "Privado", "messages", "Solo participantes de la conversacion."],
        ["Denuncias", "Privado sensible", "user_reports", "Reportante y administracion mediante contratos controlados."],
        ["Reseñas", "Publico minimizado", "reviews", "Sin identidad del cliente ni datos del booking."],
        ["Auditoria", "Administrativo", "audit_logs", "Append-only; sin escritura arbitraria."],
        ["Portafolio", "Privado hasta elegibilidad", "worker_portfolio_items + Storage", "Rutas persistidas; URLs firmadas temporales."],
    ]
    story.append(table(["Dato", "Clasificacion", "Ubicacion", "Control"], security_rows, [58 * mm, 37 * mm, 63 * mm, 98 * mm]))
    story.extend([
        Spacer(1, 7),
        p("Operaciones atomicas clave", "H2ES"),
        bullet("Enviar perfil: validar completitud, crear snapshot/solicitud y cambiar estado en una transaccion."),
        bullet("Crear solicitud: insertar solicitud, ubicacion, conversacion y notificacion de forma atomica."),
        bullet("Aceptar cotizacion: bloquear revision vigente, crear booking e historial sin duplicados."),
        bullet("Crear reseña: verificar cliente y booking completado, insertar una vez y notificar."),
        bullet("Moderar reporte: bloquear fila, validar transicion, actualizar y registrar auditoria."),
        Spacer(1, 5),
        p("Principio de seguridad", "H2ES"),
        p("La aplicacion movil no debe ser la frontera final de autorizacion. Propiedad, estado, elegibilidad y transiciones criticas se verifican en PostgreSQL mediante RLS, restricciones, triggers y RPC con privilegios minimos.", "CalloutES"),
        PageBreak(),
    ])

    story.extend(section_title("7", "Revision del sistema de reputacion y reportes"))
    strengths = [
        ["Reseña verificable", "Solo nace de un booking completado por el cliente real."],
        ["Antifraude basico", "fraud_or_scam y unsafe_behavior son motivos formales de reporte."],
        ["Moderacion trazable", "Estados controlados, revisor, timestamp, resolucion y audit log."],
        ["Privacidad", "La reputacion publica omite identidad del autor y contexto privado."],
        ["Consistencia", "Promedio y cantidad se calculan desde reseñas; no se duplican."],
    ]
    gaps = [
        ["Calificacion", "Solo existe nota global; faltan criterios por dimension."],
        ["Replica", "No existe respuesta publica unica del profesional."],
        ["Evidencia", "Los reportes no admiten archivos privados."],
        ["Soporte", "No existe ticket/caso con prioridad, asignacion, mensajes y seguimiento."],
        ["Ayuda", "No existe FAQ o centro de ayuda administrable/versionado."],
        ["Politicas", "Faltan SLA, retencion, apelacion, sancion y escalamiento externo."],
    ]
    two_columns = Table([
        [p("FORTALEZAS ACTUALES", "TableHeaderES"), p("BRECHAS PRIORITARIAS", "TableHeaderES")],
        [table(["Capacidad", "Evidencia"], strengths, [35 * mm, 84 * mm]), table(["Area", "Brecha"], gaps, [35 * mm, 84 * mm])],
    ], colWidths=[126 * mm, 126 * mm])
    two_columns.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, 0), GREEN),
        ("BACKGROUND", (1, 0), (1, 0), colors.HexColor("#C97900")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 3),
        ("RIGHTPADDING", (0, 0), (-1, -1), 3),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(two_columns)
    story.extend([
        Spacer(1, 8),
        p("Conclusion", "H2ES"),
        p("El modelo vigente es una base correcta para el MVP: evita reseñas anonimas o inventadas y ofrece moderacion de denuncias. La ampliacion debe priorizar evidencia y soporte antes que algoritmos automaticos de riesgo, porque las reglas de sancion y apelacion todavia no estan definidas.", "CalloutES"),
        PageBreak(),
    ])

    story.extend(section_title("8", "Diagrama propuesto - confianza, soporte y ayuda", "Entidades conceptuales no implementadas"))
    story.append(proposed_diagram())
    story.append(PageBreak())

    proposed_rows = [
        ["rating_dimensions", "Catalogo de criterios.", "codigo unico, nombre, orden, activa", "Definir dimensiones y obligatoriedad."],
        ["review_dimension_scores", "Puntaje por criterio.", "review_id + dimension_id, 1-5", "Definir calculo del global."],
        ["review_responses", "Respuesta del profesional.", "una por reseña, autor, estado", "Moderacion y derecho a replica."],
        ["report_evidence", "Archivos privados de denuncia.", "reporte, uploader, ruta, mime, bytes", "Tipos, limites y retencion."],
        ["support_cases", "Caso de ayuda/estafa/disputa.", "solicitante, booking/reporte opcional, prioridad, estado, asignado", "Categorias, SLA y roles."],
        ["support_case_messages", "Conversacion usuario-soporte.", "caso, autor, contenido, interno", "Visibilidad y retencion."],
        ["support_case_attachments", "Adjuntos del caso.", "caso/mensaje, ruta, mime", "Antivirus, limites, acceso."],
        ["help_categories", "Organizacion del centro de ayuda.", "slug, nombre, activa, orden", "Gobernanza editorial."],
        ["help_articles", "FAQ, guia o alerta antifraude.", "categoria, tipo, titulo, contenido, estado, version", "Publicacion y versionado."],
    ]
    story.extend(section_title("9", "Catalogo de ampliaciones propuestas"))
    story.append(table(["Entidad", "Proposito", "Campos nucleares", "Decision pendiente"], proposed_rows, [47 * mm, 62 * mm, 89 * mm, 58 * mm]))
    story.extend([
        Spacer(1, 7),
        p("Flujo antifraude recomendado", "H2ES"),
        p("Señal de riesgo -> guia/FAQ -> reporte con evidencia -> caso de soporte vinculado -> investigacion administrativa -> resolucion auditada. El reporte y el caso no deben duplicar archivos ni datos sensibles; deben relacionarse por claves.", "CalloutES"),
        PageBreak(),
    ])

    story.extend(section_title("10", "Diagrama propuesto - Premium", "Version 2; no implementado"))
    story.append(premium_diagram())
    story.extend([
        Spacer(1, 6),
        p("Regla de negocio", "H2ES"),
        p("Cualquier persona puede registrarse. El administrador aprueba y verifica gratuitamente el perfil profesional antes de publicarlo. Premium es opcional, cuesta Bs 50 mensuales y solo agrega beneficios que se definan para la segunda version. Los pagos por trabajos se coordinan directamente entre cliente y profesional; Contratame! no los procesa ni retiene comisiones.", "CalloutES"),
        PageBreak(),
    ])

    decisions = [
        ["1", "Dimensiones de calificacion", "Nombres, obligatoriedad y efecto sobre el promedio."],
        ["2", "Moderacion de reseñas", "Ocultamiento, apelacion, historial y respuesta del trabajador."],
        ["3", "Evidencia", "Formatos, tamaño, cifrado, antivirus y retencion."],
        ["4", "SLA de soporte", "Prioridades, tiempos de primera respuesta y escalamiento."],
        ["5", "Roles", "Administrador, moderador, agente de soporte y permisos exactos."],
        ["6", "Consecuencias", "Advertencia, suspension, cierre y proceso de apelacion."],
        ["7", "Seguridad fisica", "Criterios para derivar a autoridades o emergencias."],
        ["8", "Privacidad", "Que informacion ve cada parte durante y despues del caso."],
        ["9", "Retencion", "Plazos para reportes, mensajes, evidencia y auditoria."],
        ["10", "Metricas", "Volumen, fraude confirmado, resolucion, reincidencia y satisfaccion."],
    ]
    story.extend(section_title("11", "Decisiones requeridas antes de migrar"))
    story.append(table(["Nro.", "Tema", "Definicion necesaria"], decisions, [15 * mm, 70 * mm, 171 * mm]))
    story.extend([
        Spacer(1, 8),
        p("Orden de implementacion sugerido", "H2ES"),
        bullet("1. Centro de ayuda y contenido antifraude versionado."),
        bullet("2. Evidencia privada vinculada a reportes."),
        bullet("3. Casos de soporte, mensajes, adjuntos y asignacion."),
        bullet("4. Integracion reporte-booking-caso con auditoria."),
        bullet("5. Calificacion multidimensional y respuesta a reseña."),
        bullet("6. Automatizacion de riesgo solo despues de contar con politicas y datos suficientes."),
        bullet("7. Retirar o migrar certification_memberships antes de produccion."),
        bullet("8. Definir beneficios, facturacion, cancelacion y gracia de Premium v2."),
        Spacer(1, 6),
        p("Nota de alcance", "H2ES"),
        p("Este documento no crea migraciones ni altera la aplicacion. Las entidades propuestas requieren requisitos funcionales, criterios de aceptacion, ADR, migraciones reproducibles, RLS, pruebas pgTAP y validacion de privacidad antes de considerarse parte del sistema.", "CalloutES"),
    ])
    return story


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    document = SimpleDocTemplate(
        str(OUTPUT),
        pagesize=PAGE_SIZE,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=13 * mm,
        bottomMargin=16 * mm,
        title="Contratame! - Modelado de datos",
        author="Proyecto Contratame!",
        subject="Diagrama de clases y modelo de datos en espanol",
    )
    document.build(build_story(), onFirstPage=page_header_footer, onLaterPages=page_header_footer)
    print(OUTPUT)


if __name__ == "__main__":
    main()
