import { supabase, NOVA_SUPABASE_KEY } from "../assets/js/supabase-client.js";

const API_URL = "https://suirbghmnuxixktzkrze.supabase.co/functions/v1/nova-ia";
const $ = (selector) => document.querySelector(selector);
const login = $("#chatLogin");
const app = $("#chatApp");
const status = $("#chatStatus");
const log = $("#chatLog");
const officialIntroduction = "Hola, soy NOVA. Puedes conversar conmigo o enviarme comandos para trabajar con las funciones autorizadas de NOVA.";
const initialIntroduction = log.querySelector(".chat-message.assistant");
if (initialIntroduction) initialIntroduction.textContent = officialIntroduction;
const form = $("#chatForm");
const input = $("#chatInput");
const send = $("#chatSend");
const loginButton = $("#chatLoginButton");
let activeSession = null;
let conversationId = null;
let busy = false;
const history = [];

const embedded = new URLSearchParams(location.search).get("embedded") === "1";
if (embedded) {
  document.body.classList.add("is-embedded");
  loginButton.hidden = true;
  login.querySelector("p").textContent =
    "Cierra esta ventana, inicia sesión desde el icono de cuenta del portal NOVA y vuelve a abrir el chat.";
}

function say(message) { status.textContent = String(message || ""); }
function bubble(role, message, error = false) {
  const node = document.createElement("div");
  node.className = "chat-message " + role + (error ? " error" : "");
  node.textContent = String(message ?? "");
  log.append(node);
  log.scrollTop = log.scrollHeight;
  return node;
}
function storageKey() {
  return activeSession?.user?.id ? "nova_ia_conversation_" + activeSession.user.id : "";
}
function restoreConversation() {
  const key = storageKey();
  if (!key) { conversationId = null; return; }
  try { conversationId = sessionStorage.getItem(key) || null; }
  catch { conversationId = null; }
}
function saveConversation() {
  const key = storageKey();
  if (!key) return;
  try {
    if (conversationId) sessionStorage.setItem(key, conversationId);
    else sessionStorage.removeItem(key);
  } catch {}
}
function applySession(session) {
  activeSession = session || null;
  const signedIn = Boolean(activeSession?.access_token && activeSession?.user?.id);
  login.hidden = signedIn;
  app.hidden = !signedIn;
  send.disabled = !signedIn;
  if (signedIn) {
    restoreConversation();
    $("#chatAccount").textContent = "Sesión NOVA activa";
    say("Sesión cargada. NOVA IA verificará identidad y permisos en el servidor.");
  } else {
    conversationId = null;
    $("#chatAccount").textContent = "";
    say(embedded
      ? "Inicia sesión en el portal para utilizar NOVA IA."
      : "Inicia sesión con tu cuenta NOVA para conversar.");
  }
}
async function accessToken() {
  const result = await supabase.auth.getSession();
  if (result.error || !result.data?.session?.access_token) {
    throw new Error("La sesión NOVA expiró. Inicia sesión nuevamente.");
  }
  activeSession = result.data.session;
  return activeSession.access_token;
}
async function callNova(payload) {
  const token = await accessToken();
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": NOVA_SUPABASE_KEY,
      "Authorization": "Bearer " + token
    },
    body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Supabase rechazó la sesión o los permisos. Inicia sesión nuevamente.");
    }
    if (response.status === 429) throw new Error("Se alcanzó el límite temporal de solicitudes. Espera un momento.");
    throw new Error(result.error || result.detail || ("La función respondió HTTP " + response.status));
  }
  return result;
}
const wait = (ms) => new Promise(resolve => window.setTimeout(resolve, ms));
async function monitorTask(taskId, pending) {
  for (let attempt = 0; attempt < 60 && pending.isConnected; attempt++) {
    await wait(3000);
    try {
      const result = await callNova({ mode: "chat", action: "task.status", task_id: taskId });
      const task = result.task;
      if (!task) throw new Error("La API no devolvió el estado del trabajo.");
      if (task.status === "succeeded") {
        pending.textContent = task.answer || "El trabajo terminó sin respuesta textual.";
        return;
      }
      if (task.status === "failed") {
        pending.textContent = "El trabajo falló: " + (task.last_error || "error no especificado") + " · ID " + taskId;
        pending.classList.add("error");
        return;
      }
      if (task.status === "cancelled") {
        pending.textContent = "El trabajo fue cancelado · ID " + taskId;
        return;
      }
      pending.textContent = "NOVA está trabajando en segundo plano… " +
        (task.progress || (task.status === "queued" ? "En cola." : "En ejecución.")) +
        "\nPuedes continuar la conversación. ID: " + taskId;
    } catch (error) {
      pending.textContent = "No pude consultar el progreso: " + (error?.message || "error") + " · ID " + taskId;
      pending.classList.add("error");
      return;
    }
  }
}
loginButton.addEventListener("click", async () => {
  loginButton.disabled = true;
  say("Conectando con Google…");
  try {
    const redirect = new URL(location.href);
    redirect.searchParams.delete("embedded");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirect.toString() }
    });
    if (error) throw error;
  } catch (error) {
    say("No se pudo iniciar sesión: " + (error?.message || "error"));
    loginButton.disabled = false;
  }
});
$("#chatLogoutButton").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) say("No se pudo cerrar sesión: " + error.message);
  else {
    history.length = 0;
    log.replaceChildren();
    bubble("assistant", "Sesión cerrada. Vuelve a iniciar sesión para conversar.");
  }
});
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  const message = input.value.trim();
  if (!message) { input.focus(); return; }
  if (!activeSession?.access_token) {
    say("Inicia sesión con tu cuenta NOVA para enviar mensajes.");
    return;
  }
  if (/contraseñ|password|clave|credencial|código de acceso|codigo de acceso|pin de|token de/i.test(message)) {
    bubble("assistant", "Por seguridad, no envíes contraseñas, claves, tokens ni códigos de acceso.", true);
    return;
  }
  busy = true;
  send.disabled = true;
  input.disabled = true;
  bubble("user", message);
  history.push({ role: "user", content: message });
  input.value = "";
  const pending = bubble("assistant", "NOVA IA está pensando…");
  try {
    const payload = { mode: "chat", message };
    if (conversationId) payload.conversation_id = conversationId;
    const result = await callNova(payload);
    const answer = typeof result.answer === "string" ? result.answer :
      typeof result.text === "string" ? result.text :
      typeof result.response === "string" ? result.response : "";
    if (!answer.trim() && !result.task_id) throw new Error("La función respondió sin contenido.");
    pending.textContent = answer || "NOVA IA inició un trabajo en segundo plano.";
    history.push({ role: "assistant", content: pending.textContent });
    if (result.conversation_id) {
      conversationId = result.conversation_id;
      saveConversation();
    }
    if (result.task_id) {
      pending.textContent += "\n\nTrabajo iniciado. Consultando progreso…";
      void monitorTask(result.task_id, pending);
    }
    say("Respuesta recibida.");
  } catch (error) {
    pending.textContent = "No se pudo completar el mensaje: " + (error?.message || "error de conexión");
    pending.classList.add("error");
    say("No se pudo completar la solicitud.");
  } finally {
    busy = false;
    send.disabled = !activeSession?.access_token;
    input.disabled = false;
    input.focus();
    log.scrollTop = log.scrollHeight;
  }
});
$("#chatNewConversation")?.addEventListener("click", () => {
  conversationId = null;
  saveConversation();
  history.length = 0;
  log.replaceChildren();
  bubble("assistant", "Conversación nueva. ¿En qué puedo ayudarte?");
});
input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});
supabase.auth.onAuthStateChange((_event, session) => applySession(session));
const initial = await supabase.auth.getSession();
if (initial.error) say("No se pudo consultar la sesión NOVA.");
else applySession(initial.data?.session || null);
