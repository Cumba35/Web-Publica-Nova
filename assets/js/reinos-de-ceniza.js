const DAILY_CODES_URL = "https://suirbghmnuxixktzkrze.supabase.co/functions/v1/reinos-daily-codes";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_1ZmYJ5J-A8hGDIcUIOiY3g_dYOKdnIp"; // gitleaks:allow — clave publishable pública de Supabase, no es un secreto.

const dailyStatus = document.getElementById("daily-code-status");
const dailyDate = document.getElementById("daily-code-date");
const dailyExpiry = document.getElementById("daily-code-expiry");
const dailyCodesRoot = document.getElementById("daily-codes");
const updatesRoot = document.getElementById("game-updates");

function formatDate(value) {
  const date = new Date(value + "T00:00:00Z");
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit", month: "long", year: "numeric", timeZone: "UTC"
  }).format(date);
}

function makeCodeCard(code) {
  const experience = code.type === "experience";
  const card = document.createElement("article");
  card.className = "daily-code-card";

  const label = document.createElement("span");
  label.className = "reward-label";
  label.textContent = experience ? "Recompensa · Experiencia" : "Recompensa · Economía";

  const title = document.createElement("h3");
  title.textContent = experience ? "Impulso de experiencia" : "Bolsa de Xendrias";

  const amount = document.createElement("p");
  amount.className = "reward-amount";
  amount.textContent = experience
    ? "+" + Number(code.amount).toLocaleString("es-ES") + " XP"
    : "+" + Number(code.amount).toLocaleString("es-ES") + " Xendrias";

  const codeWrap = document.createElement("div");
  codeWrap.className = "daily-code-value";

  const codeText = document.createElement("code");
  codeText.textContent = String(code.code);

  const copy = document.createElement("button");
  copy.className = "copy-code";
  copy.type = "button";
  copy.textContent = "Copiar código";
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(String(code.code));
      copy.textContent = "Copiado";
      window.setTimeout(() => { copy.textContent = "Copiar código"; }, 1600);
    } catch {
      copy.textContent = "Selecciona el código";
      codeText.tabIndex = 0;
      codeText.focus();
    }
  });

  const meta = document.createElement("p");
  meta.className = "daily-code-meta";
  meta.textContent = "Válido únicamente el " + formatDate(String(code.valid_on)) + " (UTC).";

  codeWrap.append(codeText, copy);
  card.append(label, title, amount, codeWrap, meta);
  return card;
}

async function loadDailyCodes() {
  try {
    const response = await fetch(DAILY_CODES_URL, {
      method: "GET",
      headers: { "apikey": SUPABASE_PUBLISHABLE_KEY, "Accept": "application/json" },
      cache: "no-store"
    });
    const data = await response.json();
    if (!response.ok || !Array.isArray(data.codes)) {
      throw new Error("daily_codes_unavailable");
    }
    const validCodes = data.codes.filter((code) =>
      ["experience", "xendrias"].includes(code.type) &&
      /^RC(XP|XD)-[A-Z0-9]{10}$/.test(String(code.code))
    );
    dailyCodesRoot.replaceChildren();
    if (!validCodes.length) {
      const empty = document.createElement("p");
      empty.className = "empty-updates";
      empty.textContent = "El servidor todavía no ha publicado los códigos de hoy.";
      dailyCodesRoot.append(empty);
    } else {
      validCodes.forEach((code) => dailyCodesRoot.append(makeCodeCard(code)));
    }
    dailyDate.textContent = formatDate(String(data.date));
    dailyExpiry.textContent = new Intl.DateTimeFormat("es-ES", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit", timeZone: "UTC", hourCycle: "h23"
    }).format(new Date(data.valid_until)) + " UTC";
    dailyStatus.textContent = "Códigos activos · el cambio se realiza a las 00:00 UTC.";
  } catch {
    dailyStatus.textContent = "No se pudo consultar el servidor de códigos. Inténtalo de nuevo más tarde.";
    dailyExpiry.textContent = "—";
    dailyCodesRoot.replaceChildren();
    const error = document.createElement("p");
    error.className = "empty-updates";
    error.textContent = "La publicación diaria no está disponible en este momento. No uses códigos de días anteriores.";
    dailyCodesRoot.append(error);
  }
}

async function loadUpdates() {
  try {
    const response = await fetch("./updates.json", { cache: "no-store" });
    if (!response.ok) throw new Error("updates_unavailable");
    const data = await response.json();
    const updates = Array.isArray(data.updates) ? data.updates : [];
    updatesRoot.replaceChildren();
    if (!updates.length) {
      const empty = document.createElement("p");
      empty.className = "empty-updates";
      empty.textContent = "Todavía no hay notas de versión publicadas. Las próximas actualizaciones verificadas aparecerán aquí.";
      updatesRoot.append(empty);
      return;
    }
    updates
      .slice()
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .forEach((update) => {
        const article = document.createElement("article");
        article.className = "update-card";
        const meta = document.createElement("div");
        meta.className = "update-meta";
        const version = document.createElement("span");
        version.textContent = String(update.version || "Novedad");
        const date = document.createElement("time");
        date.textContent = String(update.date || "");
        date.dateTime = String(update.date || "");
        meta.append(version, date);
        const title = document.createElement("h3");
        title.textContent = String(update.title || "Actualización");
        const summary = document.createElement("p");
        summary.textContent = String(update.summary || "");
        article.append(meta, title, summary);
        updatesRoot.append(article);
      });
  } catch {
    updatesRoot.replaceChildren();
    const error = document.createElement("p");
    error.className = "empty-updates";
    error.textContent = "No se pudo cargar el historial de actualizaciones.";
    updatesRoot.append(error);
  }
}


function renderLevelProgression() {
  const root = document.getElementById("level-progression");
  if (!root) return;
  const table = document.createElement("table");
  table.className = "level-table";
  const thead = document.createElement("thead");
  const header = document.createElement("tr");
  ["Nivel", "XP total para alcanzarlo", "XP para el siguiente nivel"].forEach((label) => {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = label;
    header.append(cell);
  });
  thead.append(header);
  const tbody = document.createElement("tbody");
  for (let level = 1; level <= 100; level += 1) {
    const row = document.createElement("tr");
    const totalXp = level === 1 ? 0 : 25 * (level - 1) * (level + 2);
    const nextXp = level === 100 ? "Nivel máximo" : (100 + 50 * (level - 1)).toLocaleString("es-ES") + " XP";
    [String(level), totalXp.toLocaleString("es-ES") + " XP", nextXp].forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.append(cell);
    });
    tbody.append(row);
  }
  table.append(thead, tbody);
  root.replaceChildren(table);
}

renderLevelProgression();
loadDailyCodes();
loadUpdates();
