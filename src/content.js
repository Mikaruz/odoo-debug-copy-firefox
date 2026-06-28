(() => {
  "use strict";

  const DEBUG_VALUE = "1";
  const PANEL_ID = "odoo-dev-quickcopy-panel";
  const TOAST_ID = "odoo-dev-quickcopy-toast";

  const FIELD_LABELS = {
    fieldName: "Campo",
    model: "Modelo",
    type: "Tipo",
    relation: "Relación",
    domain: "Dominio",
    context: "Contexto",
    readonly: "Solo lectura",
    required: "Requerido",
    invisible: "Invisible",
    string: "Etiqueta",
    widget: "Widget",
    selection: "Selección",
    modifiers: "Modificadores",
    view: "Vista",
    button: "Botón",
    method: "Método",
    xmlId: "XML ID",
    recordId: "ID registro",
    action: "Acción",
    menu: "Menú"
  };

  const KEY_ORDER = [
    "fieldName", "model", "type", "relation", "domain", "context",
    "readonly", "required", "invisible", "string", "widget",
    "selection", "modifiers", "view", "button", "method", "xmlId",
    "recordId", "action", "menu"
  ];

  const KEY_ALIASES = [
    ["fieldName", ["campo", "field name", "technical name", "nombre tecnico", "nombre tecnico de campo", "nombre de campo", "field"]],
    ["model", ["modelo", "model", "res model", "res_model"]],
    ["type", ["tipo", "type", "field type"]],
    ["relation", ["relacion", "relation", "related model", "comodel", "comodel name", "comodel_name"]],
    ["domain", ["dominio", "domain"]],
    ["context", ["contexto", "context"]],
    ["readonly", ["solo lectura", "read only", "readonly", "read-only"]],
    ["required", ["requerido", "required"]],
    ["invisible", ["invisible", "oculto", "hidden"]],
    ["string", ["etiqueta", "label", "string", "nombre visible"]],
    ["help", ["ayuda", "help"]],
    ["widget", ["widget"]],
    ["selection", ["seleccion", "selection"]],
    ["modifiers", ["modificadores", "modifiers"]],
    ["view", ["vista", "view", "view type"]],
    ["button", ["boton", "button"]],
    ["method", ["metodo", "method"]],
    ["xmlId", ["xml id", "external id", "id externo", "xmlid"]],
    ["recordId", ["id registro", "record id", "res id", "res_id", "id"]],
    ["action", ["accion", "action"]],
    ["menu", ["menu", "menú"]]
  ];

  let lastClick = { x: Math.round(window.innerWidth / 2), y: 110 };
  let lastPanelPairsSignature = "";
  let lastPanelAt = 0;

  ensureDebugMode();

  document.addEventListener("click", onDocumentClick, true);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePanel();
  }, true);

  ready(() => {
    observeNativeDebugPopovers();
    scanExistingPopovers();
    setInterval(ensureDebugMode, 4000);
  });

  function ready(callback) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", callback, { once: true });
    } else {
      callback();
    }
  }

  function isLikelyOdooWebUrl() {
    return /\/web(?:\/|$)/.test(window.location.pathname);
  }

  function ensureDebugMode() {
    if (!isLikelyOdooWebUrl()) return;

    const url = new URL(window.location.href);
    const currentDebug = url.searchParams.get("debug");
    if (currentDebug === DEBUG_VALUE || currentDebug === "assets") return;

    url.searchParams.set("debug", DEBUG_VALUE);
    window.location.replace(url.toString());
  }

  function onDocumentClick(event) {
    lastClick = {
      x: event.clientX || Math.round(window.innerWidth / 2),
      y: event.clientY || 110
    };

    const source = findTooltipInfoElement(event.target);
    if (!source) return;

    const pairs = extractPairsFromTooltipElement(source);
    if (pairs.length) {
      markTarget(source);
      window.setTimeout(() => showPanel(pairs, lastClick), 40);
    }
  }

  function findTooltipInfoElement(target) {
    if (!target || target.nodeType !== Node.ELEMENT_NODE) return null;

    const selectors = [
      "[data-tooltip-info]",
      "[data-tooltip-template]",
      "[data-original-title]",
      "[data-bs-original-title]",
      "[title]",
      "[aria-label]"
    ].join(",");

    let element = target.closest(selectors);
    if (element && element.getAttribute("data-tooltip-info")) return element;

    let current = target;
    for (let i = 0; current && i < 8; i += 1, current = current.parentElement) {
      if (current.getAttribute && current.getAttribute("data-tooltip-info")) return current;
    }

    return element;
  }

  function markTarget(element) {
    try {
      element.classList.add("ozh-marked-debug-target");
      window.setTimeout(() => element.classList.remove("ozh-marked-debug-target"), 600);
    } catch (_) {
      // no-op
    }
  }

  function extractPairsFromTooltipElement(element) {
    const jsonAttributes = [
      "data-tooltip-info",
      "data-oe-tooltip-info",
      "data-debug-info"
    ];

    for (const attr of jsonAttributes) {
      const raw = element.getAttribute(attr);
      const parsed = parseMaybeJson(raw);
      if (parsed) {
        const pairs = extractPairsFromInfoObject(parsed);
        if (pairs.length) return pairs;
      }
    }

    const textAttributes = [
      "title",
      "data-original-title",
      "data-bs-original-title",
      "aria-label",
      "data-tooltip"
    ];

    for (const attr of textAttributes) {
      const raw = element.getAttribute(attr);
      const pairs = parseTextPairs(raw || "");
      if (pairs.length) return pairs;
    }

    return [];
  }

  function extractPairsFromInfoObject(info) {
    const pairs = [];
    const field = info.field && typeof info.field === "object" ? info.field : {};
    const modifiers = mergeObjects(info.modifiers, field.modifiers, info.fieldModifiers);
    const attrs = mergeObjects(info.attrs, field.attrs);

    addPair(pairs, "fieldName", firstDefined(field.name, info.name, info.fieldName, info.field_name, attrs.name));
    addPair(pairs, "model", firstDefined(field.model, info.model, info.resModel, info.res_model));
    addPair(pairs, "type", firstDefined(field.type, info.type, attrs.type));
    addPair(pairs, "relation", firstDefined(field.relation, field.comodel_name, field.comodelName, info.relation, info.comodel_name));
    addPair(pairs, "domain", firstDefined(field.domain, info.domain, attrs.domain));
    addPair(pairs, "context", firstDefined(field.context, info.context, attrs.context));
    addPair(pairs, "readonly", firstDefined(modifiers.readonly, attrs.readonly, field.readonly, info.readonly));
    addPair(pairs, "required", firstDefined(modifiers.required, attrs.required, field.required, info.required));
    addPair(pairs, "invisible", firstDefined(modifiers.invisible, attrs.invisible, field.invisible, info.invisible));
    addPair(pairs, "string", firstDefined(field.string, info.string, info.label, attrs.string));
    addPair(pairs, "help", firstDefined(field.help, info.help, attrs.help));
    addPair(pairs, "widget", firstDefined(field.widget, info.widget, attrs.widget));
    addPair(pairs, "selection", firstDefined(field.selection, info.selection));

    const modifiersValue = Object.keys(modifiers).length ? modifiers : undefined;
    addPair(pairs, "modifiers", modifiersValue);

    addPair(pairs, "view", firstDefined(info.viewType, info.view_type, info.view, getHashParam("view_type")));
    addPair(pairs, "button", firstDefined(info.button, info.buttonName, info.button_name));
    addPair(pairs, "method", firstDefined(info.method, info.methodName, info.method_name));
    addPair(pairs, "xmlId", firstDefined(info.xmlId, info.xml_id, info.externalId, info.external_id));
    addPair(pairs, "recordId", firstDefined(info.resId, info.res_id, getHashParam("id")));
    addPair(pairs, "action", firstDefined(info.action, getHashParam("action")));
    addPair(pairs, "menu", firstDefined(info.menu, getHashParam("menu_id")));

    if (!pairs.length) {
      for (const [key, value] of Object.entries(info)) {
        const canonical = canonicalKey(key) || key;
        const label = FIELD_LABELS[canonical] || prettifyKey(key);
        addPair(pairs, canonical, value, label);
      }
    }

    return orderAndDedupePairs(pairs);
  }

  function observeNativeDebugPopovers() {
    if (!document.body) return;

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          inspectPotentialNativeTooltip(node);
          node.querySelectorAll?.(".o_popover, .popover, [role='tooltip'], .tooltip, .modal, .modal-content").forEach(inspectPotentialNativeTooltip);
        }
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  function scanExistingPopovers() {
    document.querySelectorAll(".o_popover, .popover, [role='tooltip'], .tooltip, .modal, .modal-content").forEach(inspectPotentialNativeTooltip);
  }

  function inspectPotentialNativeTooltip(element) {
    if (!element || element.dataset?.ozhScanned === "1") return;

    const text = visibleText(element);
    if (!looksLikeTechnicalTooltip(text)) return;

    element.dataset.ozhScanned = "1";
    injectCopyButtonsIntoNativeTooltip(element);

  }

  function looksLikeTechnicalTooltip(text) {
    const normalized = normalize(text);
    if (!normalized || normalized.length > 20000) return false;

    const hasField = /\b(campo|field|modelo|model|tipo|type|dominio|domain|contexto|context|relacion|relation)\b/.test(normalized);
    const hasOdooValue = /\b(res\.|sale\.|account\.|stock\.|product\.|many2one|one2many|many2many|char|float|integer|boolean|selection|datetime|date)\b/.test(normalized);
    return hasField && hasOdooValue;
  }

  function injectCopyButtonsIntoNativeTooltip(root) {
    root.querySelectorAll("tr").forEach((row) => {
      if (row.dataset.ozhCopy === "1") return;
      const cells = Array.from(row.children).filter((child) => visibleText(child));
      if (cells.length < 2) return;

      const key = visibleText(cells[0]);
      const value = visibleText(cells.slice(1).find((cell) => visibleText(cell)) || cells[1]);
      if (!canonicalKey(key) || !value) return;

      row.dataset.ozhCopy = "1";
      const button = makeNativeCopyButton(value);
      cells[cells.length - 1].appendChild(button);
    });

    root.querySelectorAll("dl").forEach((dl) => {
      if (dl.dataset.ozhCopy === "1") return;
      const terms = Array.from(dl.querySelectorAll("dt"));
      terms.forEach((dt) => {
        const dd = nextElementMatching(dt, "DD");
        if (!dd || dd.dataset.ozhCopy === "1") return;
        const key = visibleText(dt);
        const value = visibleText(dd);
        if (!canonicalKey(key) || !value) return;
        dd.dataset.ozhCopy = "1";
        dd.appendChild(makeNativeCopyButton(value));
      });
      dl.dataset.ozhCopy = "1";
    });
  }

  function parsePairsFromNativeTooltip(root) {
    const pairs = [];

    root.querySelectorAll("tr").forEach((row) => {
      const cells = Array.from(row.children).filter((child) => visibleText(child));
      if (cells.length < 2) return;
      const rawKey = visibleText(cells[0]);
      const rawValue = visibleText(cells.slice(1).find((cell) => visibleText(cell)) || cells[1]);
      const key = canonicalKey(rawKey);
      if (key && rawValue) addPair(pairs, key, rawValue, FIELD_LABELS[key] || prettifyKey(rawKey));
    });

    root.querySelectorAll("dt").forEach((dt) => {
      const dd = nextElementMatching(dt, "DD");
      if (!dd) return;
      const rawKey = visibleText(dt);
      const rawValue = visibleText(dd);
      const key = canonicalKey(rawKey);
      if (key && rawValue) addPair(pairs, key, rawValue, FIELD_LABELS[key] || prettifyKey(rawKey));
    });

    if (!pairs.length) {
      parseTextPairs(visibleText(root)).forEach((pair) => pairs.push(pair));
    }

    return orderAndDedupePairs(pairs);
  }

  function parseTextPairs(text) {
    const pairs = [];
    if (!text) return pairs;

    const lines = text
      .replace(/\r/g, "\n")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    for (const line of lines) {
      const match = line.match(/^([^:：=]{2,60})\s*[:：=]\s*(.+)$/);
      if (!match) continue;
      const key = canonicalKey(match[1]);
      if (!key) continue;
      addPair(pairs, key, match[2]);
    }

    return orderAndDedupePairs(pairs);
  }

  function addPair(pairs, key, value, labelOverride) {
    if (value === undefined || value === null || value === "") return;

    const text = valueToText(value);
    if (!text) return;

    pairs.push({
      key,
      label: labelOverride || FIELD_LABELS[key] || prettifyKey(key),
      value: text
    });
  }

  function orderAndDedupePairs(pairs) {
    const seen = new Set();
    const cleaned = [];

    for (const pair of pairs) {
      const signature = `${pair.key}::${pair.value}`;
      if (seen.has(signature)) continue;
      seen.add(signature);
      cleaned.push(pair);
    }

    return cleaned.sort((a, b) => {
      const ia = KEY_ORDER.indexOf(a.key);
      const ib = KEY_ORDER.indexOf(b.key);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
  }

  function showPanel(pairs, clickPoint, options = {}) {
    const orderedPairs = orderAndDedupePairs(pairs).filter((pair) => pair.value !== undefined && pair.value !== "");
    if (!orderedPairs.length) return;

    const signature = JSON.stringify(orderedPairs.map((pair) => [pair.key, pair.value]));
    const now = Date.now();
    if (options.avoidSpam && signature === lastPanelPairsSignature && now - lastPanelAt < 1200) return;
    lastPanelPairsSignature = signature;
    lastPanelAt = now;

    closePanel();

    const panel = document.createElement("section");
    panel.id = PANEL_ID;
    panel.className = "ozh-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Información técnica de Odoo");

    const title = orderedPairs.find((pair) => pair.key === "fieldName")?.value ||
      orderedPairs.find((pair) => pair.key === "button")?.value ||
      orderedPairs.find((pair) => pair.key === "model")?.value ||
      "Odoo";

    panel.innerHTML = `
      <header class="ozh-header">
        <div class="ozh-title">Info Técnica | ${escapeHtml(title)}</div>
        <div class="ozh-actions">
          <button type="button" class="ozh-copy-all" title="Copiar todo">Copiar todo</button>
          <button type="button" class="ozh-close" title="Cerrar">×</button>
        </div>
      </header>
      <div class="ozh-body"></div>
    `;

    const body = panel.querySelector(".ozh-body");
    orderedPairs.forEach((pair) => {
      const row = document.createElement("div");
      row.className = "ozh-row";
      row.innerHTML = `
        <div class="ozh-key">${escapeHtml(pair.label)}</div>
        <pre class="ozh-value"></pre>
        <button type="button" class="ozh-row-copy" title="Copiar ${escapeHtml(pair.label)}">⧉</button>
      `;
      row.querySelector(".ozh-value").textContent = pair.value;
      row.querySelector(".ozh-row-copy").addEventListener("click", () => copyToClipboard(pair.value));
      body.appendChild(row);
    });

    panel.querySelector(".ozh-close").addEventListener("click", closePanel);
    panel.querySelector(".ozh-copy-all").addEventListener("click", () => {
      copyToClipboard(orderedPairs.map((pair) => `${pair.label}: ${pair.value}`).join("\n"));
    });

    document.documentElement.appendChild(panel);
    positionPanel(panel, clickPoint);
    enableDrag(panel);
  }

  function positionPanel(panel, clickPoint) {
    const margin = 16;
    const preferredLeft = (clickPoint?.x || window.innerWidth / 2) + 14;
    const preferredTop = (clickPoint?.y || 110) + 14;

    let left = preferredLeft;
    let top = preferredTop;

    const rect = panel.getBoundingClientRect();
    if (left + rect.width + margin > window.innerWidth) {
      left = Math.max(margin, window.innerWidth - rect.width - margin);
    }
    if (top + rect.height + margin > window.innerHeight) {
      top = Math.max(margin, window.innerHeight - rect.height - margin);
    }

    panel.style.left = `${Math.round(left)}px`;
    panel.style.top = `${Math.round(top)}px`;
  }

  function enableDrag(panel) {
    const header = panel.querySelector(".ozh-header");
    if (!header) return;

    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;

    header.addEventListener("mousedown", (event) => {
      if (event.target.closest("button")) return;
      dragging = true;
      const rect = panel.getBoundingClientRect();
      offsetX = event.clientX - rect.left;
      offsetY = event.clientY - rect.top;
      event.preventDefault();
    });

    document.addEventListener("mousemove", (event) => {
      if (!dragging) return;
      const margin = 8;
      const rect = panel.getBoundingClientRect();
      const left = Math.min(Math.max(margin, event.clientX - offsetX), window.innerWidth - rect.width - margin);
      const top = Math.min(Math.max(margin, event.clientY - offsetY), window.innerHeight - rect.height - margin);
      panel.style.left = `${Math.round(left)}px`;
      panel.style.top = `${Math.round(top)}px`;
    });

    document.addEventListener("mouseup", () => {
      dragging = false;
    });
  }

  function closePanel() {
    document.getElementById(PANEL_ID)?.remove();
  }

  async function copyToClipboard(text) {
    const value = String(text ?? "");
    try {
      await navigator.clipboard.writeText(value);
      showToast("Copiado");
      return;
    } catch (_) {
      // Firefox/HTTP fallback.
    }

    try {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      textarea.style.top = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
      showToast("Copiado");
    } catch (_) {
      showToast("No se pudo copiar");
    }
  }

  function showToast(message) {
    document.getElementById(TOAST_ID)?.remove();
    const toast = document.createElement("div");
    toast.id = TOAST_ID;
    toast.className = "ozh-toast";
    toast.textContent = message;
    document.documentElement.appendChild(toast);
    window.setTimeout(() => toast.remove(), 1200);
  }

  function makeNativeCopyButton(value) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ozh-native-copy";
    button.title = "Copiar";
    button.textContent = "⧉";
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      copyToClipboard(value);
    });
    return button;
  }

  function nextElementMatching(element, tagName) {
    let current = element.nextElementSibling;
    while (current) {
      if (current.tagName === tagName) return current;
      current = current.nextElementSibling;
    }
    return null;
  }

  function getHashParam(name) {
    const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : window.location.hash;
    const params = new URLSearchParams(hash);
    return params.get(name) || undefined;
  }

  function firstDefined(...values) {
    for (const value of values) {
      if (value !== undefined && value !== null && value !== "") return value;
    }
    return undefined;
  }

  function mergeObjects(...objects) {
    const result = {};
    for (const object of objects) {
      if (object && typeof object === "object" && !Array.isArray(object)) {
        Object.assign(result, object);
      }
    }
    return result;
  }

  function parseMaybeJson(value) {
    if (!value || typeof value !== "string") return null;

    const decoded = decodeHtmlEntities(value.trim());
    if (!decoded || !/^[{\[]/.test(decoded)) return null;

    try {
      return JSON.parse(decoded);
    } catch (_) {
      try {
        return JSON.parse(decoded.replace(/'/g, '"'));
      } catch (__) {
        return null;
      }
    }
  }

  function valueToText(value) {
    if (value === undefined || value === null) return "";
    if (typeof value === "boolean") return value ? "True" : "False";
    if (typeof value === "number") return String(value);
    if (typeof value === "string") return value.trim();
    try {
      return JSON.stringify(value, null, 2);
    } catch (_) {
      return String(value);
    }
  }

  function canonicalKey(rawKey) {
    const key = normalize(rawKey).replace(/[:：=]+$/g, "").trim();
    if (!key) return null;

    for (const [canonical, aliases] of KEY_ALIASES) {
      if (aliases.includes(key)) return canonical;
    }

    for (const [canonical, aliases] of KEY_ALIASES) {
      if (aliases.some((alias) => key.includes(alias))) return canonical;
    }

    return null;
  }

  function normalize(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function prettifyKey(key) {
    return String(key || "")
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }

  function visibleText(element) {
    if (!element) return "";
    return (element.innerText || element.textContent || "").replace(/\u00a0/g, " ").trim();
  }

  function decodeHtmlEntities(value) {
    const textarea = document.createElement("textarea");
    textarea.innerHTML = value;
    return textarea.value;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
})();
