/* Acceso directo a la ventana de conversación de NOVA IA. */
(() => {
  "use strict";
  function mount() {
    if (document.getElementById("nova-ia-public-launcher")) return;
    const link = document.createElement("a");
    link.id = "nova-ia-public-launcher";
    link.href = "/Web-Publica-Nova/nova-ia/";
    link.setAttribute("aria-label", "Abrir la ventana de chat de NOVA IA");
    link.title = "Abrir chat NOVA IA";
    const mark = document.createElement("span");
    mark.className = "nova-ia-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "IA";
    const label = document.createElement("span");
    label.textContent = "NOVA IA";
    link.append(mark, label);
    document.body.append(link);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();