const EXAMPLE_SOURCE = `# Classes can define fields and methods
class User
  +id: UUID
  +email: string
  +login(password: string): boolean

class Session
  +token: string
  +expiresAt: DateTime

class Team
  +name: string
  +members(): User[]

class Admin extends User
  +invite(user: User): void
  +deactivate(user: User): void

class Role
  +name: string

User --> Session : creates
Team o-- User : contains
Admin *-- Role : owns
Admin --> Team : manages

note Security: Session tokens expire after 15 minutes`;

const svg = document.querySelector("#diagram");
const input = document.querySelector("#uml-input");
const errorBox = document.querySelector("#error-box");
const statusPill = document.querySelector("#parse-status");
const entityCount = document.querySelector("#entity-count");
const relationCount = document.querySelector("#relation-count");

document.querySelector("#load-example").addEventListener("click", () => {
  input.value = EXAMPLE_SOURCE;
  renderFromInput();
});

document.querySelector("#copy-text").addEventListener("click", async () => {
  await navigator.clipboard.writeText(input.value);
});

document.querySelector("#download-svg").addEventListener("click", () => {
  const markup = new XMLSerializer().serializeToString(svg);
  const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "diagram.svg";
  link.click();
  URL.revokeObjectURL(url);
});

input.addEventListener("input", debounce(renderFromInput, 120));
input.value = EXAMPLE_SOURCE;
renderFromInput();

function renderFromInput() {
  try {
    const model = parseUml(input.value);
    updateSummary(model);
    drawDiagram(model);
    showSuccess();
  } catch (error) {
    clearSvg();
    updateSummary({ classes: [], relations: [] });
    showError(error instanceof Error ? error.message : String(error));
  }
}

function parseUml(source) {
  const classes = [];
  const relations = [];
  const notes = [];
  const classMap = new Map();

  let currentClass = null;
  const lines = source.replace(/\r/g, "").split("\n");

  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const trimmed = rawLine.trim();

    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//")) {
      return;
    }

    const isIndented = /^\s+/.test(rawLine);
    if (isIndented) {
      if (!currentClass) {
        throw new Error(`Line ${lineNumber}: indented members must belong to a class.`);
      }
      currentClass.members.push(trimmed);
      return;
    }

    currentClass = null;

    const noteMatch = trimmed.match(/^note\s+([A-Za-z0-9_-]+)\s*:\s*(.+)$/);
    if (noteMatch) {
      notes.push({ title: noteMatch[1], body: noteMatch[2] });
      return;
    }

    const classMatch = trimmed.match(/^class\s+([A-Za-z][\w-]*)(?:\s+extends\s+([A-Za-z][\w-]*))?$/);
    if (classMatch) {
      const [, name, parent] = classMatch;
      if (classMap.has(name)) {
        throw new Error(`Line ${lineNumber}: duplicate class "${name}".`);
      }
      const item = { name, parent: parent || null, members: [] };
      classes.push(item);
      classMap.set(name, item);
      currentClass = item;
      if (parent) {
        relations.push({ from: parent, to: name, type: "<|--", label: "" });
      }
      return;
    }

    const relationMatch = trimmed.match(
      /^([A-Za-z][\w-]*)\s+(<\|--|\*--|o--|-->|--)\s+([A-Za-z][\w-]*)(?:\s*:\s*(.+))?$/
    );
    if (relationMatch) {
      const [, from, type, to, label] = relationMatch;
      relations.push({ from, to, type, label: label || "" });
      return;
    }

    throw new Error(`Line ${lineNumber}: could not parse "${trimmed}".`);
  });

  relations.forEach((relation, index) => {
    if (!classMap.has(relation.from) || !classMap.has(relation.to)) {
      throw new Error(
        `Relationship ${index + 1}: "${relation.from} ${relation.type} ${relation.to}" references an undefined class.`
      );
    }
  });

  return { classes, relations, notes };
}

function updateSummary(model) {
  entityCount.textContent = `${model.classes.length} ${model.classes.length === 1 ? "class" : "classes"}`;
  relationCount.textContent = `${model.relations.length} ${
    model.relations.length === 1 ? "relationship" : "relationships"
  }`;
}

function drawDiagram(model) {
  clearSvg();

  const width = Math.max(980, model.classes.length * 260);
  const noteHeight = model.notes.length ? 160 : 0;
  const classColumns = Math.max(1, Math.ceil(Math.sqrt(model.classes.length || 1)));
  const boxWidth = 220;
  const boxGapX = 70;
  const boxGapY = 60;
  const startX = 60;
  const startY = 60;

  const layout = new Map();
  model.classes.forEach((item, index) => {
    const col = index % classColumns;
    const row = Math.floor(index / classColumns);
    const height = 72 + Math.max(1, item.members.length) * 26;
    const x = startX + col * (boxWidth + boxGapX);
    const y = startY + row * (200 + boxGapY);
    layout.set(item.name, { x, y, width: boxWidth, height });
  });

  const rows = Math.max(1, Math.ceil(model.classes.length / classColumns));
  const height = startY + rows * 260 + noteHeight;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

  appendDefs(svg);

  const relationLayer = createSvg("g", { class: "relations" });
  const classLayer = createSvg("g", { class: "classes" });
  const noteLayer = createSvg("g", { class: "notes" });
  svg.append(relationLayer, classLayer, noteLayer);

  model.relations.forEach((relation) => {
    const from = layout.get(relation.from);
    const to = layout.get(relation.to);
    drawRelation(relationLayer, relation, from, to);
  });

  model.classes.forEach((item) => {
    drawClassBox(classLayer, item, layout.get(item.name));
  });

  model.notes.forEach((note, index) => {
    const x = startX + index * 280;
    const y = height - 140;
    drawNote(noteLayer, note, { x, y, width: 240, height: 92 });
  });
}

function drawClassBox(layer, item, box) {
  const group = createSvg("g", {});
  group.append(
    createSvg("rect", {
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      rx: 18,
      fill: "#fffaf5",
      stroke: "#2f2a24",
      "stroke-width": "2",
    })
  );

  group.append(
    createSvg("line", {
      x1: box.x,
      y1: box.y + 50,
      x2: box.x + box.width,
      y2: box.y + 50,
      stroke: "#2f2a24",
      "stroke-width": "2",
    })
  );

  group.append(
    createSvg("text", {
      x: box.x + box.width / 2,
      y: box.y + 32,
      "text-anchor": "middle",
      "font-size": "18",
      "font-weight": "700",
      fill: "#2f2a24",
    }, item.name)
  );

  item.members.forEach((member, index) => {
    group.append(
      createSvg("text", {
        x: box.x + 16,
        y: box.y + 76 + index * 24,
        "font-size": "14",
        fill: "#2f2a24",
        "font-family": "IBM Plex Mono, monospace",
      }, member)
    );
  });

  layer.append(group);
}

function drawRelation(layer, relation, from, to) {
  const fromPoint = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const toPoint = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
  const horizontalBias = Math.abs(fromPoint.x - toPoint.x) > Math.abs(fromPoint.y - toPoint.y);

  const start = horizontalBias
    ? { x: fromPoint.x < toPoint.x ? from.x + from.width : from.x, y: fromPoint.y }
    : { x: fromPoint.x, y: fromPoint.y < toPoint.y ? from.y + from.height : from.y };

  const end = horizontalBias
    ? { x: fromPoint.x < toPoint.x ? to.x : to.x + to.width, y: toPoint.y }
    : { x: toPoint.x, y: fromPoint.y < toPoint.y ? to.y : to.y + to.height };

  const line = createSvg("line", {
    x1: start.x,
    y1: start.y,
    x2: end.x,
    y2: end.y,
    stroke: "#4a4038",
    "stroke-width": "2.4",
  });

  if (relation.type === "-->") {
    line.setAttribute("marker-end", "url(#arrow)");
  }
  if (relation.type === "<|--") {
    line.setAttribute("marker-start", "url(#triangle)");
  }
  if (relation.type === "*--") {
    line.setAttribute("marker-start", "url(#diamond-filled)");
  }
  if (relation.type === "o--") {
    line.setAttribute("marker-start", "url(#diamond-open)");
  }

  layer.append(line);

  if (relation.label) {
    const labelX = (start.x + end.x) / 2;
    const labelY = (start.y + end.y) / 2 - 8;
    layer.append(
      createSvg("rect", {
        x: labelX - relation.label.length * 3.7 - 8,
        y: labelY - 14,
        width: relation.label.length * 7.4 + 16,
        height: 22,
        rx: 11,
        fill: "#fffaf5",
        opacity: "0.96",
      })
    );
    layer.append(
      createSvg(
        "text",
        {
          x: labelX,
          y: labelY + 1,
          "text-anchor": "middle",
          "font-size": "13",
          fill: "#4a4038",
        },
        relation.label
      )
    );
  }
}

function drawNote(layer, note, box) {
  layer.append(
    createSvg("rect", {
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      rx: 16,
      fill: "#f3df9b",
      stroke: "#2f2a24",
      "stroke-width": "2",
    })
  );
  layer.append(
    createSvg("text", {
      x: box.x + 16,
      y: box.y + 28,
      "font-size": "16",
      "font-weight": "700",
      fill: "#2f2a24",
    }, note.title)
  );
  wrapSvgText(layer, note.body, box.x + 16, box.y + 52, box.width - 28, 16);
}

function wrapSvgText(layer, text, x, y, maxWidth, lineHeight) {
  const words = text.split(/\s+/);
  let line = "";
  let row = 0;
  const approxCharWidth = 7;

  words.forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (next.length * approxCharWidth > maxWidth && line) {
      layer.append(
        createSvg("text", { x, y: y + row * lineHeight, "font-size": "13", fill: "#2f2a24" }, line)
      );
      line = word;
      row += 1;
      return;
    }
    line = next;
  });

  if (line) {
    layer.append(
      createSvg("text", { x, y: y + row * lineHeight, "font-size": "13", fill: "#2f2a24" }, line)
    );
  }
}

function appendDefs(root) {
  const defs = createSvg("defs", {});
  defs.append(
    createSvg(
      "marker",
      {
        id: "arrow",
        viewBox: "0 0 10 10",
        refX: "9",
        refY: "5",
        markerWidth: "8",
        markerHeight: "8",
        orient: "auto-start-reverse",
      },
      createSvg("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "#4a4038" })
    )
  );
  defs.append(
    createSvg(
      "marker",
      {
        id: "triangle",
        viewBox: "0 0 14 14",
        refX: "1",
        refY: "7",
        markerWidth: "12",
        markerHeight: "12",
        orient: "auto",
      },
      createSvg("path", { d: "M 14 7 L 1 1 L 1 13 z", fill: "#fffaf5", stroke: "#4a4038", "stroke-width": "1.3" })
    )
  );
  defs.append(
    createSvg(
      "marker",
      {
        id: "diamond-filled",
        viewBox: "0 0 14 14",
        refX: "2",
        refY: "7",
        markerWidth: "12",
        markerHeight: "12",
        orient: "auto",
      },
      createSvg("path", { d: "M 1 7 L 7 1 L 13 7 L 7 13 z", fill: "#4a4038" })
    )
  );
  defs.append(
    createSvg(
      "marker",
      {
        id: "diamond-open",
        viewBox: "0 0 14 14",
        refX: "2",
        refY: "7",
        markerWidth: "12",
        markerHeight: "12",
        orient: "auto",
      },
      createSvg("path", { d: "M 1 7 L 7 1 L 13 7 L 7 13 z", fill: "#fffaf5", stroke: "#4a4038", "stroke-width": "1.3" })
    )
  );
  root.append(defs);
}

function createSvg(tag, attrs, child) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
  if (typeof child === "string") {
    node.textContent = child;
  } else if (child) {
    node.append(child);
  }
  return node;
}

function clearSvg() {
  svg.replaceChildren();
}

function showSuccess() {
  errorBox.hidden = true;
  statusPill.textContent = "Parsed";
  statusPill.classList.remove("error");
}

function showError(message) {
  errorBox.hidden = false;
  errorBox.textContent = message;
  statusPill.textContent = "Parse error";
  statusPill.classList.add("error");
}

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), delay);
  };
}
