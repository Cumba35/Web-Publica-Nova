import { supabase, setupAuth, guardPage, say } from "../../admin-core.js";

const API_BASE = "https://nova-ia-api-production.up.railway.app";
const $ = (selector) => document.querySelector(selector);

async function api(path, options = {}) {
  const { data, error } = await supabase.auth.getSession();
  const accessToken = data?.session?.access_token;
  if (error || !accessToken) throw new Error("La sesión de propietario ya no está disponible.");

  const headers = {
    "Authorization": "Bearer " + accessToken,
    "Accept": "application/json",
  };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(API_BASE + path, {
      method: options.method || "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new Error("No se pudo conectar con la API de NOVA. Comprueba la conexión y el acceso CORS.");
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.detail || result.error || ("La API respondió HTTP " + response.status + "."));
  }
  return result;
}

function addAction(container, label, path, confirmMessage = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary";
  button.textContent = label;
  button.addEventListener("click", async () => {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    button.disabled = true;
    try {
      await api(path, { method: "POST" });
      say(label + ": operación completada.");
      await loadBots();
    } catch (error) {
      say(label + ": " + (error?.message || "No se pudo completar la operación."));
      button.disabled = false;
    }
  });
  container.append(button);
}

function renderProviders(providers) {
  const root = $("#botProviders");
  root.replaceChildren();
  for (const provider of providers) {
    const item = document.createElement("span");
    item.className = "bot-provider";
    const names = {
      telegram: "Telegram",
      discord: "Discord",
      meta_facebook: "Facebook",
      meta_instagram: "Instagram",
      meta_whatsapp: "WhatsApp",
    };
    item.textContent = (names[provider.provider] || provider.provider) + " · " +
      (provider.status === "available" ? "Disponible" : "Próximamente");
    root.append(item);
  }
}

function renderBots(bots) {
  const root = $("#botList");
  root.replaceChildren();
  if (!bots.length) {
    const empty = document.createElement("p");
    empty.textContent = "Todavía no hay bots registrados en el control multi-bot.";
    root.append(empty);
    return;
  }

  for (const bot of bots) {
    const card = document.createElement("article");
    card.className = "bot-card";

    const title = document.createElement("h3");
    title.textContent = bot.label || "Bot sin nombre";
    card.append(title);

    const identity = document.createElement("p");
    identity.className = "bot-muted";
    identity.textContent = "Telegram · @" + (bot.username || "sin nombre de usuario") +
      " · ID remoto " + String(bot.remote_id || "no disponible");
    card.append(identity);

    const status = document.createElement("p");
    status.textContent = "Estado: " + String(bot.status || "desconocido");
    card.append(status);

    if (bot.last_checked_at) {
      const checked = document.createElement("p");
      checked.className = "bot-muted";
      checked.textContent = "Última comprobación: " + new Date(bot.last_checked_at).toLocaleString();
      card.append(checked);
    }
    if (bot.last_error) {
      const error = document.createElement("p");
      error.className = "bot-muted";
      error.textContent = "Último aviso: " + bot.last_error;
      card.append(error);
    }

    const actions = document.createElement("div");
    actions.className = "bot-actions";
    const id = encodeURIComponent(bot.id);

    if (bot.status !== "disconnected") {
      addAction(actions, "Comprobar token", "/v1/bots/" + id + "/test");
      if (bot.status === "active") {
        addAction(actions, "Pausar webhook", "/v1/bots/" + id + "/pause");
      } else {
        addAction(actions, "Activar webhook", "/v1/bots/" + id + "/resume");
      }
      addAction(actions, "Desconectar", "/v1/bots/" + id + "/disconnect",
        "Se eliminarán las credenciales locales y el webhook. Esto NO revoca el token remoto en BotFather. ¿Continuar?");
    }
    card.append(actions);

    if (bot.status !== "disconnected") {
      const rotateForm = document.createElement("form");
      rotateForm.className = "bot-rotate";
      const token = document.createElement("input");
      token.type = "password";
      token.minLength = 20;
      token.maxLength = 512;
      token.required = true;
      token.autocomplete = "new-password";
      token.placeholder = "Nuevo token para rotación";
      token.setAttribute("aria-label", "Nuevo token de Telegram");
      const rotate = document.createElement("button");
      rotate.type = "submit";
      rotate.textContent = "Rotar token";
      rotateForm.append(token, rotate);
      rotateForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!window.confirm("El nuevo token debe pertenecer al mismo bot de Telegram. ¿Rotar la credencial?")) return;
        rotate.disabled = true;
        try {
          await api("/v1/bots/" + id + "/credentials/rotate", {
            method: "POST",
            body: { token: token.value.trim() },
          });
          token.value = "";
          say("Credencial rotada. El webhook se volvió a registrar si el bot estaba activo.");
          await loadBots();
        } catch (error) {
          token.value = "";
          say("No se pudo rotar el token: " + (error?.message || "error"));
          rotate.disabled = false;
        }
      });
      card.append(rotateForm);
    }

    root.append(card);
  }
}

function renderBotApprovals(approvals) {
  const root = $("#botApprovals");
  root.replaceChildren();
  const pending = approvals.filter((item) => item.action === "bot.disconnect");
  if (!pending.length) {
    const empty = document.createElement("p");
    empty.textContent = "No hay solicitudes de desconexión pendientes.";
    root.append(empty);
    return;
  }
  for (const approval of pending) {
    const card = document.createElement("article");
    card.className = "bot-card";
    const title = document.createElement("h3");
    title.textContent = "Desconexión de bot";
    const detail = document.createElement("p");
    detail.className = "bot-muted";
    detail.textContent = "Bot: " + String(approval.target || "no identificado") +
      " · Fecha: " + new Date(approval.created_at).toLocaleString();
    const reason = document.createElement("p");
    reason.textContent = String(approval.reason || "Sin motivo adicional.");
    const actions = document.createElement("div");
    actions.className = "bot-actions";
    const approve = document.createElement("button");
    approve.type = "button";
    approve.textContent = "Aprobar desconexión";
    const reject = document.createElement("button");
    reject.type = "button";
    reject.className = "secondary";
    reject.textContent = "Rechazar";
    for (const [button, decision] of [[approve, "approved"], [reject, "rejected"]]) {
      button.addEventListener("click", async () => {
        const prompt = decision === "approved"
          ? "¿Confirmas desconectar este bot y retirar su webhook?"
          : "¿Rechazas esta solicitud de desconexión?";
        if (!window.confirm(prompt)) return;
        button.disabled = true;
        try {
          const result = await api("/v1/approvals/" + encodeURIComponent(approval.id) + "/decision", {
            method: "POST",
            body: {
              decision,
              reason: decision === "approved"
                ? "Aprobado explícitamente por el propietario desde el panel de bots."
                : "Rechazado explícitamente por el propietario desde el panel de bots.",
            },
          });
          say(decision === "approved"
            ? (result.operation_executed ? "Desconexión aprobada y ejecutada." : "Aprobación registrada.")
            : "Solicitud rechazada.");
          await Promise.all([loadBots(), loadApprovals()]);
        } catch (error) {
          say("No se pudo resolver la aprobación: " + (error?.message || "error"));
          button.disabled = false;
        }
      });
      actions.append(button);
    }
    card.append(title, detail, reason, actions);
    root.append(card);
  }
}

async function loadApprovals() {
  const refresh = $("#refreshBotApprovals");
  const root = $("#botApprovals");
  refresh.disabled = true;
  root.textContent = "Cargando aprobaciones pendientes…";
  try {
    const data = await api("/v1/approvals");
    renderBotApprovals(data.approvals || []);
  } catch (error) {
    root.textContent = error?.message || "No se pudieron cargar las aprobaciones.";
    say("No se pudieron cargar las aprobaciones: " + (error?.message || "error"));
  } finally {
    refresh.disabled = false;
  }
}

async function loadBots() {
  const refresh = $("#refreshBots");
  refresh.disabled = true;
  try {
    const [providerData, botData] = await Promise.all([
      api("/v1/bots/providers"),
      api("/v1/bots"),
    ]);
    renderProviders(providerData.providers || []);
    renderBots(botData.bots || []);
    say("Control de bots actualizado.");
  } catch (error) {
    $("#botList").textContent = error?.message || "No se pudo cargar la lista de bots.";
    say(error?.message || "No se pudo consultar la API de NOVA.");
  } finally {
    refresh.disabled = false;
  }
}

async function registerBot(event) {
  event.preventDefault();
  const label = $("#botLabel").value.trim();
  const tokenInput = $("#botToken");
  const userIds = $("#botUserIds").value.split(",").map((value) => value.trim()).filter(Boolean);
  if (userIds.some((value) => !/^\d+$/.test(value))) {
    say("Los IDs autorizados deben ser numéricos y estar separados por comas.");
    return;
  }
  const submit = $("#botSubmit");
  submit.disabled = true;
  try {
    const result = await api("/v1/bots", {
      method: "POST",
      body: {
        provider: "telegram",
        label,
        token: tokenInput.value.trim(),
        allowed_user_ids: userIds,
      },
    });
    tokenInput.value = "";
    const botId = result.bot?.id;
    if (!botId) throw new Error("La API no devolvió el identificador del bot registrado.");
    try {
      await api("/v1/bots/" + encodeURIComponent(botId) + "/webhook/register", { method: "POST" });
      say("Bot registrado y webhook activado correctamente.");
    } catch (error) {
      say("El bot quedó guardado, pero el webhook no se pudo activar: " + (error?.message || "error"));
    }
    $("#botForm").reset();
    await loadBots();
  } catch (error) {
    say("No se pudo registrar el bot: " + (error?.message || "error"));
  } finally {
    tokenInput.value = "";
    submit.disabled = false;
  }
}

async function start() {
  setupAuth();
  const authorized = await guardPage();
  if (!authorized) return;
  $("#botForm").addEventListener("submit", registerBot);
  $("#refreshBots").addEventListener("click", loadBots);
  $("#refreshBotApprovals").addEventListener("click", loadApprovals);
  await Promise.all([loadBots(), loadApprovals()]);
}

void start();
