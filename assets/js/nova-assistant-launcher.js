/* Lanzador flotante global del chat NOVA IA, servido desde Web-Publica-Nova. */
(() => {
  "use strict";
  if (new URLSearchParams(location.search).get("embedded") === "1") return;
  const CHAT_URL = "/Web-Publica-Nova/nova-ia/?embedded=1";
  const FULL_CHAT_URL = "/Web-Publica-Nova/nova-ia/";

  function createChatWindow() {
    const dialog = document.createElement("section");
    dialog.id = "nova-ia-chat-window";
    dialog.className = "nova-ia-chat-window";
    dialog.hidden = true;
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "false");
    dialog.setAttribute("aria-label", "Conversación con NOVA IA");

    const header = document.createElement("div");
    header.className = "nova-ia-chat-window-header";
    const heading = document.createElement("strong");
    heading.textContent = "NOVA IA";
    const actions = document.createElement("div");
    actions.className = "nova-ia-chat-window-actions";

    const full = document.createElement("a");
    full.href = FULL_CHAT_URL;
    full.target = "_blank";
    full.rel = "noopener noreferrer";
    full.textContent = "Abrir completa";
    full.setAttribute("aria-label", "Abrir el chat de NOVA IA en una página completa");

    const minimize = document.createElement("button");
    minimize.type = "button";
    minimize.textContent = "—";
    minimize.title = "Minimizar chat";
    minimize.setAttribute("aria-label", "Minimizar chat de NOVA IA");

    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.title = "Cerrar chat";
    close.setAttribute("aria-label", "Cerrar chat de NOVA IA");
    actions.append(full, minimize, close);
    header.append(heading, actions);

    const frame = document.createElement("iframe");
    frame.title = "Chat autenticado de NOVA IA";
    frame.loading = "lazy";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src = CHAT_URL;

    dialog.append(header, frame);
    document.body.append(dialog);

    const launcher = document.getElementById("nova-ia-public-launcher");
    const hide = () => {
      dialog.hidden = true;
      if (launcher) {
        launcher.setAttribute("aria-expanded", "false");
        launcher.focus();
      }
    };
    minimize.addEventListener("click", hide);
    close.addEventListener("click", hide);
    return dialog;
  }

  function mount() {
    if (document.getElementById("nova-ia-public-launcher")) return;
    const launcher = document.createElement("button");
    launcher.id = "nova-ia-public-launcher";
    launcher.type = "button";
    launcher.setAttribute("aria-label", "Abrir ventana de chat de NOVA IA");
    launcher.setAttribute("aria-controls", "nova-ia-chat-window");
    launcher.setAttribute("aria-expanded", "false");
    launcher.title = "Chatear o dar instrucciones a NOVA IA";

    const image = document.createElement("img");
    image.src = "/Web-Publica-Nova/assets/icons/nova-ia.svg";
    image.alt = "";
    image.width = 40;
    image.height = 40;
    image.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.textContent = "NOVA IA";
    launcher.append(image, label);
    document.body.append(launcher);

    let dialog = null;
    launcher.addEventListener("click", () => {
      if (!dialog) dialog = createChatWindow();
      dialog.hidden = !dialog.hidden;
      launcher.setAttribute("aria-expanded", String(!dialog.hidden));
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !dialog || dialog.hidden) return;
      dialog.hidden = true;
      launcher.setAttribute("aria-expanded", "false");
      launcher.focus();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();
