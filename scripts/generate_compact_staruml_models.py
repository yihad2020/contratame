"""Genera cinco modelos StarUML compactos y actuales para Contratame.

Los archivos resultantes son proyectos StarUML ERD autocontenidos. El objetivo
es que cada hoja pueda abrirse y editarse sin depender de extensiones distintas
al soporte ERD que ya usan los modelos historicos del proyecto.
"""

from __future__ import annotations

import base64
import json
import uuid
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "staruml-compactos"
NS = uuid.UUID("93d9257b-1854-4f4d-b6c2-2feec5c42c7d")


def sid(key: str) -> str:
    return base64.b64encode(uuid.uuid5(NS, key).bytes).decode("ascii")


def ref(value: str) -> dict[str, str]:
    return {"$ref": value}


MODELS = [
    {
        "file": "01-modelo-integrado-actual-es.mdj",
        "title": "Modelo integrado actual — versión 1",
        "subtitle": "Flujo vigente: identidad, perfil laboral, contratación, comunicación, confianza y soporte.",
        "entities": [
            ("perfil", "Perfil", "profiles", [("id", "uuid", "PK"), ("nombre y apellido", "text", ""), ("avatar_path", "text", ""), ("estado_cuenta", "text", "")]),
            ("laboral", "Perfil laboral", "worker_profiles", [("id", "uuid", "PK"), ("perfil_id", "uuid", "FK UQ"), ("biografia", "text", ""), ("estado_aprobacion", "text", "")]),
            ("categoria", "Categoría de servicio", "service_categories", [("id", "uuid", "PK"), ("nombre", "text", ""), ("activa", "boolean", "")]),
            ("servicio", "Servicio laboral", "worker_services", [("id", "uuid", "PK"), ("trabajador_id", "uuid", "FK"), ("categoria_id", "uuid", "FK"), ("titulo y precio", "datos", "")]),
            ("solicitud", "Solicitud de servicio", "service_requests", [("id", "uuid", "PK"), ("cliente_id", "uuid", "FK"), ("trabajador_id", "uuid", "FK"), ("servicio_id", "uuid", "FK"), ("estado", "text", "")]),
            ("cotizacion", "Cotización", "quotes", [("id", "uuid", "PK"), ("solicitud_id", "uuid", "FK"), ("revision", "integer", ""), ("monto_bob", "numeric", ""), ("estado", "text", "")]),
            ("contratacion", "Contratación", "bookings", [("id", "uuid", "PK"), ("solicitud_id", "uuid", "FK UQ"), ("cotizacion_aceptada_id", "uuid", "FK UQ"), ("estado", "text", "")]),
            ("conversacion", "Conversación", "conversations", [("id", "uuid", "PK"), ("solicitud_id", "uuid", "FK UQ"), ("estado", "text", "")]),
            ("mensaje", "Mensaje", "messages", [("id", "uuid", "PK"), ("conversacion_id", "uuid", "FK"), ("remitente_id", "uuid", "FK"), ("contenido", "text", "")]),
            ("resena", "Reseña", "reviews", [("id", "uuid", "PK"), ("contratacion_id", "uuid", "FK UQ"), ("calificacion", "smallint", ""), ("es_anonima", "boolean", "")]),
            ("reporte", "Reporte de usuario", "user_reports", [("id", "uuid", "PK"), ("denunciante_id", "uuid", "FK"), ("denunciado_id", "uuid", "FK"), ("contratacion_id", "uuid", "FK"), ("estado", "text", "")]),
            ("soporte", "Ticket de soporte", "support_tickets", [("id", "uuid", "PK"), ("perfil_id", "uuid", "FK"), ("categoria", "text", ""), ("asunto", "text", ""), ("estado", "text", "")]),
            ("notificacion", "Notificación", "notifications", [("id", "uuid", "PK"), ("perfil_id", "uuid", "FK"), ("tipo", "text", ""), ("destino_seguro", "datos", "")]),
        ],
        "relations": [
            ("perfil", "laboral", "habilita", "1", "0..1"),
            ("laboral", "servicio", "ofrece", "1", "0..*"),
            ("categoria", "servicio", "clasifica", "1", "0..*"),
            ("perfil", "solicitud", "crea", "1", "0..*"),
            ("laboral", "solicitud", "recibe", "1", "0..*"),
            ("servicio", "solicitud", "selecciona", "1", "0..*"),
            ("solicitud", "cotizacion", "recibe", "1", "0..*"),
            ("solicitud", "contratacion", "concreta", "1", "0..1"),
            ("cotizacion", "contratacion", "aceptada", "1", "0..1"),
            ("solicitud", "conversacion", "origina", "1", "1"),
            ("conversacion", "mensaje", "contiene", "1", "0..*"),
            ("contratacion", "resena", "obtiene", "1", "0..1"),
            ("perfil", "reporte", "presenta", "1", "0..*"),
            ("perfil", "soporte", "abre", "1", "0..*"),
            ("perfil", "notificacion", "recibe", "1", "0..*"),
        ],
        "cols": 5,
        "layout": {
            "notificacion": (0, 0), "laboral": (1, 1), "servicio": (1, 2), "categoria": (0, 3),
            "perfil": (2, 0), "solicitud": (2, 2), "cotizacion": (2, 3),
            "soporte": (3, 0), "conversacion": (3, 2), "contratacion": (3, 3), "resena": (3, 4),
            "reporte": (4, 0), "mensaje": (4, 2),
        },
        "direct_routes": [("perfil", "solicitud")],
    },
    {
        "file": "02-modelo-pagos-es.mdj",
        "title": "Premium opcional — versión 2",
        "subtitle": "Bs 50/mes. No procesa pagos de trabajos, no cobra comisión y no compra verificación.",
        "entities": [
            ("laboral", "Perfil laboral", "worker_profiles (actual)", [("id", "uuid", "PK"), ("perfil_id", "uuid", "FK UQ"), ("estado_aprobacion", "text", "")]),
            ("aprobacion", "Solicitud de aprobacion", "worker_approval_requests (actual)", [("id", "uuid", "PK"), ("trabajador_id", "uuid", "FK"), ("estado", "text", ""), ("revisado_por", "uuid", "FK")]),
            ("plan", "Plan Premium", "premium_plans (propuesta V2)", [("id", "uuid", "PK"), ("codigo", "text", "UQ"), ("precio_mensual_bob", "numeric", ""), ("activo", "boolean", "")]),
            ("suscripcion", "Suscripción Premium", "premium_subscriptions (propuesta V2)", [("id", "uuid", "PK"), ("trabajador_id", "uuid", "FK"), ("plan_id", "uuid", "FK"), ("estado y vigencia", "datos", "")]),
            ("evento", "Evento de facturación", "premium_billing_events (propuesta V2)", [("id", "uuid", "PK"), ("suscripcion_id", "uuid", "FK"), ("evento_proveedor", "text", "UQ"), ("tipo y fecha", "datos", "")]),
        ],
        "relations": [
            ("laboral", "aprobacion", "verificacion_gratuita", "1", "0..*"),
            ("laboral", "suscripcion", "contrata_opcional", "1", "0..*"),
            ("plan", "suscripcion", "define", "1", "0..*"),
            ("suscripcion", "evento", "registra", "1", "0..*"),
        ],
        "cols": 3,
    },
    {
        "file": "03-modelo-confianza-verificacion-es.mdj",
        "title": "Confianza y verificación gratuita",
        "subtitle": "La insignia Trabajador verificado deriva de aprobación administrativa y cuenta activa.",
        "entities": [
            ("perfil", "Perfil", "profiles", [("id", "uuid", "PK"), ("estado_cuenta", "text", ""), ("avatar_path", "text", "")]),
            ("laboral", "Perfil laboral", "worker_profiles", [("id", "uuid", "PK"), ("perfil_id", "uuid", "FK UQ"), ("estado_aprobacion", "text", "")]),
            ("aprobacion", "Solicitud de aprobacion", "worker_approval_requests", [("id", "uuid", "PK"), ("trabajador_id", "uuid", "FK"), ("estado", "text", ""), ("revisado_por", "uuid", "FK")]),
            ("auditoria", "Registro de auditoria", "audit_logs", [("id", "bigint", "PK"), ("actor_id", "uuid", "FK"), ("accion", "text", ""), ("entidad y metadatos", "datos", "")]),
            ("reporte", "Reporte de usuario", "user_reports", [("id", "uuid", "PK"), ("denunciante_id", "uuid", "FK"), ("denunciado_id", "uuid", "FK"), ("motivo y estado", "datos", "")]),
            ("soporte", "Ticket de soporte", "support_tickets", [("id", "uuid", "PK"), ("perfil_id", "uuid", "FK"), ("categoria y asunto", "datos", ""), ("estado", "text", "")]),
            ("soporte_msg", "Mensaje de soporte", "support_ticket_messages", [("id", "uuid", "PK"), ("ticket_id", "uuid", "FK"), ("autor_id", "uuid", "FK"), ("contenido", "text", "")]),
        ],
        "relations": [
            ("perfil", "laboral", "habilita", "1", "0..1"),
            ("laboral", "aprobacion", "solicita", "1", "0..*"),
            ("perfil", "auditoria", "actua", "0..1", "0..*"),
            ("perfil", "reporte", "presenta", "1", "0..*"),
            ("perfil", "soporte", "abre", "1", "0..*"),
            ("soporte", "soporte_msg", "contiene", "1", "0..*"),
        ],
        "cols": 4,
        "layout": {
            "auditoria": (0, 0), "perfil": (1, 1), "laboral": (1, 2), "aprobacion": (1, 3),
            "reporte": (2, 0), "soporte": (2, 1), "soporte_msg": (2, 2),
        },
    },
    {
        "file": "04-modelo-reportes-calificaciones-soporte-es.mdj",
        "title": "Reseñas, reportes y soporte — versión 1",
        "subtitle": "Reseñas ligadas a trabajos concluidos; identidad visible o anónima; soporte privado y moderación.",
        "entities": [
            ("perfil", "Perfil", "profiles", [("id", "uuid", "PK"), ("nombre y apellido", "text", ""), ("avatar_path", "text", ""), ("estado_cuenta", "text", "")]),
            ("contratacion", "Contratación", "bookings", [("id", "uuid", "PK"), ("cliente_id", "uuid", "FK"), ("trabajador_id", "uuid", "FK"), ("estado", "text", "")]),
            ("resena", "Reseña", "reviews", [("id", "uuid", "PK"), ("contratacion_id", "uuid", "FK UQ"), ("calificacion", "smallint", ""), ("comentario", "text", ""), ("es_anonima", "boolean", "")]),
            ("reporte", "Reporte de usuario", "user_reports", [("id", "uuid", "PK"), ("denunciante_id", "uuid", "FK"), ("denunciado_id", "uuid", "FK"), ("contratacion_id", "uuid", "FK"), ("motivo y estado", "datos", "")]),
            ("soporte", "Ticket de soporte", "support_tickets", [("id", "uuid", "PK"), ("perfil_id", "uuid", "FK"), ("categoria y asunto", "datos", ""), ("entidad_relacionada", "datos", ""), ("estado", "text", "")]),
            ("soporte_msg", "Mensaje de soporte", "support_ticket_messages", [("id", "uuid", "PK"), ("ticket_id", "uuid", "FK"), ("autor_id", "uuid", "FK"), ("contenido", "text", "")]),
            ("notificacion", "Notificación", "notifications", [("id", "uuid", "PK"), ("perfil_id", "uuid", "FK"), ("tipo y titulo", "datos", ""), ("destino_seguro", "datos", ""), ("leida_en", "timestamptz", "")]),
        ],
        "relations": [
            ("perfil", "contratacion", "participa", "1", "0..*"),
            ("contratacion", "resena", "obtiene", "1", "0..1"),
            ("perfil", "reporte", "presenta", "1", "0..*"),
            ("contratacion", "reporte", "contextualiza", "0..1", "0..*"),
            ("perfil", "soporte", "abre", "1", "0..*"),
            ("soporte", "soporte_msg", "contiene", "1", "0..*"),
            ("perfil", "notificacion", "recibe", "1", "0..*"),
        ],
        "cols": 4,
        "layout": {
            "notificacion": (1, 0), "perfil": (1, 1), "contratacion": (1, 2), "resena": (1, 3),
            "soporte": (2, 1), "reporte": (2, 2), "soporte_msg": (3, 1),
        },
    },
    {
        "file": "05-modelo-emparejamiento-es.mdj",
        "title": "Búsqueda y emparejamiento actual — versión 1",
        "subtitle": "Filtra trabajadores aprobados y activos por categoría, servicio, ubicación y disponibilidad; no persiste puntajes.",
        "entities": [
            ("perfil", "Perfil", "profiles", [("id", "uuid", "PK"), ("estado_cuenta", "text", "")]),
            ("laboral", "Perfil laboral", "worker_profiles", [("id", "uuid", "PK"), ("perfil_id", "uuid", "FK UQ"), ("estado_aprobacion", "text", ""), ("biografia y experiencia", "datos", "")]),
            ("ubicacion", "Ubicación laboral", "worker_locations", [("trabajador_id", "uuid", "PK FK"), ("ubicacion_privada", "geography", ""), ("zona_publica y ciudad", "text", ""), ("radio_m", "integer", "")]),
            ("categoria", "Categoría de servicio", "service_categories", [("id", "uuid", "PK"), ("nombre", "text", ""), ("activa", "boolean", "")]),
            ("servicio", "Servicio laboral", "worker_services", [("id", "uuid", "PK"), ("trabajador_id", "uuid", "FK"), ("categoria_id", "uuid", "FK"), ("titulo y precio", "datos", ""), ("activo", "boolean", "")]),
            ("disponibilidad", "Disponibilidad laboral", "worker_availability", [("id", "uuid", "PK"), ("trabajador_id", "uuid", "FK"), ("dia_semana", "smallint", ""), ("hora_inicio y fin", "time", "")]),
            ("solicitud", "Solicitud de servicio", "service_requests", [("id", "uuid", "PK"), ("cliente_id", "uuid", "FK"), ("trabajador_id", "uuid", "FK"), ("servicio_id", "uuid", "FK"), ("estado", "text", "")]),
        ],
        "relations": [
            ("perfil", "laboral", "habilita", "1", "0..1"),
            ("laboral", "ubicacion", "define_privada", "1", "0..1"),
            ("laboral", "servicio", "ofrece", "1", "0..*"),
            ("categoria", "servicio", "clasifica", "1", "0..*"),
            ("laboral", "disponibilidad", "organiza", "1", "0..*"),
            ("servicio", "solicitud", "seleccionado_en", "1", "0..*"),
        ],
        "cols": 4,
        "layout": {
            "ubicacion": (0, 1), "categoria": (0, 2),
            "perfil": (1, 0), "laboral": (1, 1), "servicio": (1, 2), "solicitud": (1, 3),
            "disponibilidad": (2, 1),
        },
    },
]


def make_text(diagram_id: str, key: str, text: str, top: int, size: int, bold: bool) -> dict:
    return {
        "_type": "UMLTextView",
        "_id": sid(f"{key}:text:{top}"),
        "_parent": ref(diagram_id),
        "font": f"Arial;{size};{1 if bold else 0}",
        "left": 35,
        "top": top,
        "width": 1350,
        "height": size + 8,
        "text": text,
    }


def build_model(spec: dict) -> dict:
    key = spec["file"]
    project_id = sid(f"{key}:project")
    model_id = sid(f"{key}:model")
    diagram_id = sid(f"{key}:diagram")
    entity_ids = {e[0]: sid(f"{key}:entity:{e[0]}") for e in spec["entities"]}
    entity_views: dict[str, str] = {}
    model_elements: list[dict] = []
    diagram_views: list[dict] = [
        make_text(diagram_id, key, spec["title"], 24, 20, True),
        make_text(diagram_id, key, spec["subtitle"], 54, 12, False),
    ]

    cols = spec.get("cols", 3)
    card_w, gap_x, start_x = 290, 190, 60
    start_y, gap_y = 135, 265
    positions: dict[str, tuple[int, int, int, int]] = {}

    for idx, (alias, name, table, columns) in enumerate(spec["entities"]):
        entity_id = entity_ids[alias]
        column_objs = []
        for cidx, (column_name, column_type, flags) in enumerate(columns):
            column_id = sid(f"{key}:column:{alias}:{cidx}")
            column_objs.append(
                {
                    "_type": "ERDColumn",
                    "_id": column_id,
                    "_parent": ref(entity_id),
                    "name": f"{column_name}{' [' + flags + ']' if flags else ''}",
                    "type": column_type,
                    "length": 0,
                    **({"primaryKey": True} if "PK" in flags else {}),
                    **({"foreignKey": True} if "FK" in flags else {}),
                    **({"unique": True} if "UQ" in flags else {}),
                }
            )

        entity_obj = {
            "_type": "ERDEntity",
            "_id": entity_id,
            "_parent": ref(model_id),
            "name": name,
            "documentation": f"Tabla: {table}",
            "columns": column_objs,
            "ownedElements": [],
        }
        model_elements.append(entity_obj)

        row, col = spec.get("layout", {}).get(alias, divmod(idx, cols))
        left = start_x + col * (card_w + gap_x)
        top = start_y + row * gap_y
        height = 48 + 18 * len(column_objs)
        positions[alias] = (left, top, card_w, height)
        view_id = sid(f"{key}:entity-view:{alias}")
        entity_views[alias] = view_id
        label_id = sid(f"{key}:entity-label:{alias}")
        compartment_id = sid(f"{key}:compartment:{alias}")
        column_views = []
        for cidx, column in enumerate(column_objs):
            column_views.append(
                {
                    "_type": "ERDColumnView",
                    "_id": sid(f"{key}:column-view:{alias}:{cidx}"),
                    "_parent": ref(compartment_id),
                    "model": ref(column["_id"]),
                    "font": "Arial;11;0",
                    "parentStyle": True,
                    "left": left + 6,
                    "top": top + 31 + 18 * cidx,
                    "width": card_w - 12,
                    "height": 14,
                }
            )
        diagram_views.append(
            {
                "_type": "ERDEntityView",
                "_id": view_id,
                "_parent": ref(diagram_id),
                "model": ref(entity_id),
                "subViews": [
                    {
                        "_type": "LabelView",
                        "_id": label_id,
                        "_parent": ref(view_id),
                        "font": "Arial;12;1",
                        "parentStyle": True,
                        "left": left + 4,
                        "top": top + 5,
                        "width": card_w - 8,
                        "height": 15,
                        "text": name,
                    },
                    {
                        "_type": "ERDColumnCompartmentView",
                        "_id": compartment_id,
                        "_parent": ref(view_id),
                        "model": ref(entity_id),
                        "subViews": column_views,
                        "font": "Arial;11;0",
                        "parentStyle": True,
                        "left": left,
                        "top": top + 26,
                        "width": card_w,
                        "height": height - 26,
                    },
                ],
                "font": "Arial;11;0",
                "parentStyle": False,
                "fillColor": "#EAF3FB",
                "lineColor": "#0B3C7B",
                "left": left,
                "top": top,
                "width": card_w,
                "height": height,
                "nameLabel": ref(label_id),
                "columnCompartment": ref(compartment_id),
            }
        )

    by_alias = {e[0]: e for e in spec["entities"]}
    by_id = {e["_id"]: e for e in model_elements}
    for ridx, (source, target, name, source_card, target_card) in enumerate(spec["relations"]):
        relationship_id = sid(f"{key}:relationship:{ridx}")
        source_entity = by_id[entity_ids[source]]
        relationship = {
            "_type": "ERDRelationship",
            "_id": relationship_id,
            "_parent": ref(source_entity["_id"]),
            "name": name,
            "end1": {
                "_type": "ERDRelationshipEnd",
                "_id": sid(f"{key}:relationship:{ridx}:end1"),
                "_parent": ref(relationship_id),
                "reference": ref(entity_ids[source]),
                "cardinality": source_card,
            },
            "end2": {
                "_type": "ERDRelationshipEnd",
                "_id": sid(f"{key}:relationship:{ridx}:end2"),
                "_parent": ref(relationship_id),
                "reference": ref(entity_ids[target]),
                "cardinality": target_card,
            },
        }
        source_entity["ownedElements"].append(relationship)

        view_id = sid(f"{key}:relationship-view:{ridx}")
        name_label = sid(f"{key}:relationship-name:{ridx}")
        tail_label = sid(f"{key}:relationship-tail:{ridx}")
        head_label = sid(f"{key}:relationship-head:{ridx}")
        sx, sy, sw, sh = positions[source]
        tx, ty, tw, th = positions[target]
        source_center_x, source_center_y = sx + sw // 2, sy + sh // 2
        target_center_x, target_center_y = tx + tw // 2, ty + th // 2
        delta_x = target_center_x - source_center_x
        delta_y = target_center_y - source_center_y
        lane = (ridx % 7) - 3
        if abs(delta_x) >= abs(delta_y):
            source_on_left = delta_x >= 0
            x1 = sx + sw if source_on_left else sx
            x2 = tx if source_on_left else tx + tw
            y1 = source_center_y + lane * 9
            y2 = target_center_y - lane * 9
            corridor_x = (x1 + x2) // 2 + lane * 7
            points = f"{x1}:{y1};{corridor_x}:{y1};{corridor_x}:{y2};{x2}:{y2}"
        else:
            source_above = delta_y >= 0
            y1 = sy + sh if source_above else sy
            y2 = ty if source_above else ty + th
            x1 = source_center_x + lane * 12
            x2 = target_center_x - lane * 12
            corridor_y = (y1 + y2) // 2 + lane * 7
            points = f"{x1}:{y1};{x1}:{corridor_y};{x2}:{corridor_y};{x2}:{y2}"
        diagram_views.append(
            {
                "_type": "ERDRelationshipView",
                "_id": view_id,
                "_parent": ref(diagram_id),
                "model": ref(relationship_id),
                "subViews": [
                    {"_type": "EdgeLabelView", "_id": name_label, "_parent": ref(view_id), "visible": True, "font": "Arial;10;0", "parentStyle": False, "height": 12, "alpha": 1.5707963268, "distance": 12, "hostEdge": ref(view_id), "edgePosition": 1},
                    {"_type": "EdgeLabelView", "_id": tail_label, "_parent": ref(view_id), "visible": True, "font": "Arial;10;0", "parentStyle": False, "height": 12, "alpha": 0.5235987756, "distance": 22, "hostEdge": ref(view_id), "edgePosition": 0},
                    {"_type": "EdgeLabelView", "_id": head_label, "_parent": ref(view_id), "visible": True, "font": "Arial;10;0", "parentStyle": False, "height": 12, "alpha": -0.5235987756, "distance": 22, "hostEdge": ref(view_id), "edgePosition": 2},
                ],
                "font": "Arial;10;0",
                "parentStyle": False,
                "lineColor": "#57728F",
                "head": ref(entity_views[target]),
                "tail": ref(entity_views[source]),
                "lineStyle": 1,
                "points": points,
                "nameLabel": ref(name_label),
                "tailNameLabel": ref(tail_label),
                "headNameLabel": ref(head_label),
            }
        )

    diagram = {
        "_type": "ERDDiagram",
        "_id": diagram_id,
        "_parent": ref(model_id),
        "name": spec["title"],
        "defaultDiagram": True,
        "ownedViews": diagram_views,
    }
    data_model = {
        "_type": "ERDDataModel",
        "_id": model_id,
        "_parent": ref(project_id),
        "name": spec["title"],
        "ownedElements": [diagram, *model_elements],
    }
    return {
        "_type": "Project",
        "_id": project_id,
        "name": f"Contratame! — {spec['title']}",
        "ownedElements": [data_model],
    }


def collect_ids(value, ids: set[str], refs: list[str]) -> None:
    if isinstance(value, dict):
        if isinstance(value.get("_id"), str):
            ids.add(value["_id"])
        if set(value) == {"$ref"}:
            refs.append(value["$ref"])
        for child in value.values():
            collect_ids(child, ids, refs)
    elif isinstance(value, list):
        for child in value:
            collect_ids(child, ids, refs)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    summary = []
    for spec in MODELS:
        project = build_model(spec)
        ids: set[str] = set()
        refs: list[str] = []
        collect_ids(project, ids, refs)
        missing = sorted(set(refs) - ids)
        if missing:
            raise RuntimeError(f"Referencias internas invalidas en {spec['file']}: {missing}")
        destination = OUT / spec["file"]
        destination.write_text(json.dumps(project, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        summary.append(f"{spec['file']}: {len(spec['entities'])} entidades, {len(spec['relations'])} relaciones")

    readme = """MODELOS STARUML COMPACTOS — CONTRATAME!\n\n"
    readme += "Alcance: version 1 implementada, salvo el archivo 02, que documenta Premium como propuesta de version 2.\n"
    readme += "Reglas centrales:\n"
    readme += "- Se usa trabajador y perfil laboral; no perfil profesional.\n"
    readme += "- La aprobacion y la insignia Trabajador verificado son gratuitas.\n"
    readme += "- Premium es opcional, cuesta Bs 50/mes y corresponde a la version 2.\n"
    readme += "- Los pagos de cada trabajo se coordinan entre cliente y trabajador; la app no los procesa ni cobra comision.\n"
    readme += "- El emparejamiento actual filtra datos vigentes; no almacena puntajes ni recomendaciones inventadas.\n\n"
    readme += "Contenido:\n- " + "\n- ".join(summary) + "\n"
    (OUT / "LEEME-ACTUALIZACION.txt").write_text(readme, encoding="utf-8")
    print(f"Generados {len(MODELS)} modelos en {OUT}")
    print("\n".join(summary))


if __name__ == "__main__":
    main()
