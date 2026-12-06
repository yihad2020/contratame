/* Ejecuta en Node.js la definicion declarativa mantenida en el generador Python. */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const out = path.join(root, "output", "staruml-compactos");

function readModelDefinitions() {
  const source = fs.readFileSync(path.join(__dirname, "generate_compact_staruml_models.py"), "utf8");
  const start = source.indexOf("MODELS =") + "MODELS =".length;
  const end = source.indexOf("\n\n\ndef make_text", start);
  if (start < "MODELS =".length || end < 0) throw new Error("No se encontro MODELS en el generador Python");
  const literal = source.slice(start, end).trim();
  let converted = "";
  let quote = null;
  let escaped = false;
  for (const char of literal) {
    if (quote) {
      converted += char;
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      converted += char;
    } else if (char === "(") converted += "[";
    else if (char === ")") converted += "]";
    else converted += char;
  }
  return Function(`"use strict"; return (${converted});`)();
}

function sid(key) {
  return crypto.createHash("md5").update(`contratame-staruml:${key}`).digest("base64");
}
const ref = (value) => ({ $ref: value });

function textView(diagramId, key, text, top, size, bold) {
  return {
    _type: "UMLTextView", _id: sid(`${key}:text:${top}`), _parent: ref(diagramId),
    font: `Arial;${size};${bold ? 1 : 0}`, left: 35, top, width: 1350,
    height: size + 8, text,
  };
}

function buildModel(spec) {
  const key = spec.file;
  const projectId = sid(`${key}:project`);
  const modelId = sid(`${key}:model`);
  const diagramId = sid(`${key}:diagram`);
  const entityIds = Object.fromEntries(spec.entities.map((entity) => [entity[0], sid(`${key}:entity:${entity[0]}`)]));
  const entityViews = {};
  const modelElements = [];
  const diagramViews = [
    textView(diagramId, key, spec.title, 24, 20, true),
    textView(diagramId, key, spec.subtitle, 54, 12, false),
  ];
  const cols = spec.cols || 3;
  const cardWidth = 290;
  const gapX = 190;
  const startX = 60;
  const startY = 135;
  const gapY = 330;
  const positions = {};

  spec.entities.forEach(([alias, name, table, columns], index) => {
    const entityId = entityIds[alias];
    const columnObjects = columns.map(([columnName, columnType, flags], columnIndex) => ({
      _type: "ERDColumn",
      _id: sid(`${key}:column:${alias}:${columnIndex}`),
      _parent: ref(entityId),
      name: `${columnName}${flags ? ` [${flags}]` : ""}`,
      type: columnType,
      length: 0,
      ...(flags.includes("PK") ? { primaryKey: true } : {}),
      ...(flags.includes("FK") ? { foreignKey: true } : {}),
      ...(flags.includes("UQ") ? { unique: true } : {}),
    }));
    const entity = {
      _type: "ERDEntity", _id: entityId, _parent: ref(modelId), name,
      documentation: `Tabla: ${table}`, columns: columnObjects, ownedElements: [],
    };
    modelElements.push(entity);

    const [row, col] = spec.layout?.[alias] || [Math.floor(index / cols), index % cols];
    const left = startX + col * (cardWidth + gapX);
    const top = startY + row * gapY;
    const height = 48 + 18 * columnObjects.length;
    positions[alias] = [left, top, cardWidth, height, row, col];
    const viewId = sid(`${key}:entity-view:${alias}`);
    entityViews[alias] = viewId;
    const labelId = sid(`${key}:entity-label:${alias}`);
    const compartmentId = sid(`${key}:compartment:${alias}`);
    const columnViews = columnObjects.map((column, columnIndex) => ({
      _type: "ERDColumnView", _id: sid(`${key}:column-view:${alias}:${columnIndex}`),
      _parent: ref(compartmentId), model: ref(column._id), font: "Arial;11;0",
      parentStyle: true, left: left + 6, top: top + 31 + 18 * columnIndex,
      width: cardWidth - 12, height: 14,
    }));
    diagramViews.push({
      _type: "ERDEntityView", _id: viewId, _parent: ref(diagramId), model: ref(entityId),
      subViews: [
        {
          _type: "LabelView", _id: labelId, _parent: ref(viewId), font: "Arial;12;1",
          parentStyle: true, left: left + 4, top: top + 5, width: cardWidth - 8,
          height: 15, text: name,
        },
        {
          _type: "ERDColumnCompartmentView", _id: compartmentId, _parent: ref(viewId),
          model: ref(entityId), subViews: columnViews, font: "Arial;11;0", parentStyle: true,
          left, top: top + 26, width: cardWidth, height: height - 26,
        },
      ],
      font: "Arial;11;0", parentStyle: false, fillColor: "#EAF3FB", lineColor: "#0B3C7B",
      left, top, width: cardWidth, height, nameLabel: ref(labelId),
      columnCompartment: ref(compartmentId),
    });
  });

  const rowCount = Math.max(...Object.values(positions).map((position) => position[4])) + 1;
  const xGutter = (index, lane = 0) => {
    if (index === 0) return startX - 55 + lane * 5;
    if (index === cols) return startX + (cols - 1) * (cardWidth + gapX) + cardWidth + 55 + lane * 5;
    return startX + (index - 1) * (cardWidth + gapX) + cardWidth + Math.floor(gapX / 2) + lane * 5;
  };
  const yGutter = (index, lane = 0) => {
    if (index === 0) return startY - 55 + lane * 6;
    return startY + (index - 1) * gapY + 230 + lane * 6;
  };
  const compactPoints = (points) => points.filter((point, index) => index === 0 || point[0] !== points[index - 1][0] || point[1] !== points[index - 1][1]);
  const routeLength = (points) => points.slice(1).reduce((total, point, index) => total + Math.abs(point[0] - points[index][0]) + Math.abs(point[1] - points[index][1]), 0);
  const port = (alias, side, lane) => {
    const [left, top, width, height, row, col] = positions[alias];
    const centerX = left + Math.floor(width / 2);
    const centerY = top + Math.floor(height / 2);
    const offset = lane * 8;
    if (side === "left") return { side, orientation: "h", point: [left, centerY + offset], gutter: xGutter(col, lane), row, col };
    if (side === "right") return { side, orientation: "h", point: [left + width, centerY + offset], gutter: xGutter(col + 1, lane), row, col };
    if (side === "top") return { side, orientation: "v", point: [centerX + offset, top], gutter: yGutter(row, lane), row, col };
    return { side, orientation: "v", point: [centerX + offset, top + height], gutter: yGutter(row + 1, lane), row, col };
  };
  const buildRoute = (sourcePort, targetPort, lane) => {
    const [sx, sy] = sourcePort.point;
    const [tx, ty] = targetPort.point;
    let points;
    if (sourcePort.orientation === "h" && targetPort.orientation === "h") {
      let corridorIndex;
      if (sourcePort.row === targetPort.row) corridorIndex = (lane % 2 === 0) ? sourcePort.row : sourcePort.row + 1;
      else corridorIndex = Math.min(sourcePort.row, targetPort.row) + 1;
      const corridorY = yGutter(Math.max(0, Math.min(rowCount, corridorIndex)), lane);
      points = [[sx, sy], [sourcePort.gutter, sy], [sourcePort.gutter, corridorY], [targetPort.gutter, corridorY], [targetPort.gutter, ty], [tx, ty]];
    } else if (sourcePort.orientation === "v" && targetPort.orientation === "v") {
      let corridorIndex;
      if (sourcePort.col === targetPort.col) corridorIndex = (lane % 2 === 0) ? sourcePort.col : sourcePort.col + 1;
      else corridorIndex = Math.min(sourcePort.col, targetPort.col) + 1;
      const corridorX = xGutter(Math.max(0, Math.min(cols, corridorIndex)), lane);
      points = [[sx, sy], [sx, sourcePort.gutter], [corridorX, sourcePort.gutter], [corridorX, targetPort.gutter], [tx, targetPort.gutter], [tx, ty]];
    } else if (sourcePort.orientation === "h") {
      points = [[sx, sy], [sourcePort.gutter, sy], [sourcePort.gutter, targetPort.gutter], [tx, targetPort.gutter], [tx, ty]];
    } else {
      points = [[sx, sy], [sx, sourcePort.gutter], [targetPort.gutter, sourcePort.gutter], [targetPort.gutter, ty], [tx, ty]];
    }
    return compactPoints(points);
  };
  const asSegments = (points) => points.slice(1).map((point, index) => ({
    x1: points[index][0], y1: points[index][1], x2: point[0], y2: point[1],
  }));
  const geometryPenalty = (points, usedSegments) => {
    let penalty = 0;
    for (const candidate of asSegments(points)) {
      const candidateHorizontal = candidate.y1 === candidate.y2;
      for (const used of usedSegments) {
        const usedHorizontal = used.y1 === used.y2;
        if (candidateHorizontal && usedHorizontal && candidate.y1 === used.y1) {
          const low = Math.max(Math.min(candidate.x1, candidate.x2), Math.min(used.x1, used.x2));
          const high = Math.min(Math.max(candidate.x1, candidate.x2), Math.max(used.x1, used.x2));
          if (high - low > 2) penalty += 100000;
        } else if (!candidateHorizontal && !usedHorizontal && candidate.x1 === used.x1) {
          const low = Math.max(Math.min(candidate.y1, candidate.y2), Math.min(used.y1, used.y2));
          const high = Math.min(Math.max(candidate.y1, candidate.y2), Math.max(used.y1, used.y2));
          if (high - low > 2) penalty += 100000;
        } else if (candidateHorizontal !== usedHorizontal) {
          const horizontal = candidateHorizontal ? candidate : used;
          const vertical = candidateHorizontal ? used : candidate;
          if (
            vertical.x1 > Math.min(horizontal.x1, horizontal.x2)
            && vertical.x1 < Math.max(horizontal.x1, horizontal.x2)
            && horizontal.y1 > Math.min(vertical.y1, vertical.y2)
            && horizontal.y1 < Math.max(vertical.y1, vertical.y2)
          ) penalty += 50000;
        }
      }
    }
    return penalty;
  };

  const byId = Object.fromEntries(modelElements.map((entity) => [entity._id, entity]));
  const usedSegments = [];
  spec.relations.forEach(([source, target, name, sourceCard, targetCard], index) => {
    const relationshipId = sid(`${key}:relationship:${index}`);
    const sourceEntity = byId[entityIds[source]];
    sourceEntity.ownedElements.push({
      _type: "ERDRelationship", _id: relationshipId, _parent: ref(sourceEntity._id), name,
      end1: {
        _type: "ERDRelationshipEnd", _id: sid(`${key}:relationship:${index}:end1`),
        _parent: ref(relationshipId), reference: ref(entityIds[source]), cardinality: sourceCard,
      },
      end2: {
        _type: "ERDRelationshipEnd", _id: sid(`${key}:relationship:${index}:end2`),
        _parent: ref(relationshipId), reference: ref(entityIds[target]), cardinality: targetCard,
      },
    });
    const viewId = sid(`${key}:relationship-view:${index}`);
    const nameLabel = sid(`${key}:relationship-name:${index}`);
    const tailLabel = sid(`${key}:relationship-tail:${index}`);
    const headLabel = sid(`${key}:relationship-head:${index}`);
    const sides = ["left", "right", "top", "bottom"];
    let bestRoute = null;
    let bestScore = Number.POSITIVE_INFINITY;
    const forceDirect = (spec.direct_routes || []).some(([from, to]) => from === source && to === target);
    if (forceDirect) {
      const [sx, sy, sw, sh] = positions[source];
      const [tx, ty, tw, th] = positions[target];
      if (sx < tx) {
        const y = Math.floor(((sy + sh / 2) + (ty + th / 2)) / 2);
        bestRoute = [[sx + sw, y], [tx, y]];
      } else {
        const x = Math.floor(((sx + sw / 2) + (tx + tw / 2)) / 2);
        bestRoute = [[x, sy + sh], [x, ty]];
      }
    } else {
      for (let lane = -5; lane <= 5; lane += 1) {
        for (const sourceSide of sides) {
          for (const targetSide of sides) {
            const candidate = buildRoute(port(source, sourceSide, lane), port(target, targetSide, lane), lane);
            const score = routeLength(candidate) + geometryPenalty(candidate, usedSegments);
            if (score < bestScore) {
              bestScore = score;
              bestRoute = candidate;
            }
          }
        }
      }
    }
    usedSegments.push(...asSegments(bestRoute));
    const points = bestRoute.map(([x, y]) => `${x}:${y}`).join(";");
    diagramViews.push({
      _type: "ERDRelationshipView", _id: viewId, _parent: ref(diagramId), model: ref(relationshipId),
      subViews: [
        { _type: "EdgeLabelView", _id: nameLabel, _parent: ref(viewId), visible: true, font: "Arial;10;0", parentStyle: false, height: 12, alpha: 1.5707963268, distance: 12, hostEdge: ref(viewId), edgePosition: 1 },
        { _type: "EdgeLabelView", _id: tailLabel, _parent: ref(viewId), visible: true, font: "Arial;10;0", parentStyle: false, height: 12, alpha: 0.5235987756, distance: 22, hostEdge: ref(viewId), edgePosition: 0 },
        { _type: "EdgeLabelView", _id: headLabel, _parent: ref(viewId), visible: true, font: "Arial;10;0", parentStyle: false, height: 12, alpha: -0.5235987756, distance: 22, hostEdge: ref(viewId), edgePosition: 2 },
      ],
      font: "Arial;10;0", parentStyle: false, lineColor: "#57728F",
      head: ref(entityViews[target]), tail: ref(entityViews[source]), lineStyle: 1,
      points,
      nameLabel: ref(nameLabel), tailNameLabel: ref(tailLabel), headNameLabel: ref(headLabel),
    });
  });

  const diagram = {
    _type: "ERDDiagram", _id: diagramId, _parent: ref(modelId), name: spec.title,
    defaultDiagram: true, ownedViews: diagramViews,
  };
  const dataModel = {
    _type: "ERDDataModel", _id: modelId, _parent: ref(projectId), name: spec.title,
    ownedElements: [diagram, ...modelElements],
  };
  return {
    _type: "Project", _id: projectId, name: `Contratame! — ${spec.title}`,
    ownedElements: [dataModel],
  };
}

function collect(value, ids, refs) {
  if (Array.isArray(value)) value.forEach((child) => collect(child, ids, refs));
  else if (value && typeof value === "object") {
    if (typeof value._id === "string") ids.add(value._id);
    if (Object.keys(value).length === 1 && typeof value.$ref === "string") refs.push(value.$ref);
    Object.values(value).forEach((child) => collect(child, ids, refs));
  }
}

const models = readModelDefinitions();
fs.mkdirSync(out, { recursive: true });
const summaries = [];
for (const spec of models) {
  const project = buildModel(spec);
  const ids = new Set();
  const refs = [];
  collect(project, ids, refs);
  const missing = [...new Set(refs.filter((item) => !ids.has(item)))];
  if (missing.length) throw new Error(`Referencias invalidas en ${spec.file}: ${missing.join(", ")}`);
  fs.writeFileSync(path.join(out, spec.file), `${JSON.stringify(project, null, 2)}\n`, "utf8");
  summaries.push(`${spec.file}: ${spec.entities.length} entidades, ${spec.relations.length} relaciones`);
}

const readme = `MODELOS STARUML COMPACTOS — CONTRÁTAME!\n\nAlcance: versión 1 implementada, salvo el archivo 02, que documenta Premium como propuesta de versión 2.\nReglas centrales:\n- Se usa trabajador y perfil laboral; no perfil profesional.\n- La aprobación y la insignia Trabajador verificado son gratuitas.\n- Premium es opcional, cuesta Bs 50/mes y corresponde a la versión 2.\n- Los pagos de cada trabajo se coordinan entre cliente y trabajador; la app no los procesa ni cobra comisión.\n- El emparejamiento actual filtra datos vigentes; no almacena puntajes ni recomendaciones inventadas.\n\nContenido:\n- ${summaries.join("\n- ")}\n`;
fs.writeFileSync(path.join(out, "LEEME-ACTUALIZACION.txt"), readme, "utf8");
console.log(`Generados ${models.length} modelos en ${out}`);
console.log(summaries.join("\n"));
