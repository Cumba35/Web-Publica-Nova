(() => {
  "use strict";
  const root = document.getElementById("nova-official-projects");
  const search = document.getElementById("nova-project-search");
  const category = document.getElementById("nova-project-category");
  const count = document.getElementById("nova-project-count");
  if (!root || !search || !category || !count) return;

  let projects = [];
  const make = (tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const collaborationUrl = (project) => {
    const url = new URL("https://github.com/Cumba35/Web-Publica-Nova/issues/new");
    url.searchParams.set("template", "colaborar.yml");
    url.searchParams.set("title", "Solicitud de colaboración: " + project.name);
    return url.toString();
  };
  function render() {
    const term = search.value.trim().toLocaleLowerCase("es");
    const group = category.value;
    const filtered = projects.filter((p) => {
      const haystack = [p.name, p.category, p.description, p.status].join(" ").toLocaleLowerCase("es");
      return (!term || haystack.includes(term)) && (!group || p.category === group);
    });
    root.replaceChildren();
    count.textContent = filtered.length + " de " + projects.length + " proyectos oficiales";
    if (!filtered.length) {
      root.append(make("p", "notice", "No hay proyectos que coincidan con la búsqueda."));
      return;
    }
    for (const p of filtered) {
      const card = make("article", "official-project-card");
      const top = make("div", "project-card-top");
      top.append(make("span", "project-category", p.category));
      const title = make("h3", "", p.name);
      const description = make("p", "", p.description);
      const status = make("p", "project-status", "Estado: " + p.status);
      const actions = make("div", "project-card-actions");
      const join = make("a", "button", "Solicitar invitación de colaborador");
      join.href = collaborationUrl(p);
      join.target = "_blank";
      join.rel = "noopener noreferrer";
      const source = make("a", "project-source-link", p.source_label || "Ver código fuente en GitHub");
      source.href = p.source_url;
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      actions.append(join, source);
      card.append(top, title, description, status, actions);
      root.append(card);
    }
  }
  fetch("./proyectos-oficiales.json", { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw new Error("No se pudo cargar el catálogo.");
      return response.json();
    })
    .then((data) => {
      projects = Array.isArray(data.projects) ? data.projects : [];
      const categories = [...new Set(projects.map((p) => p.category))].sort((a,b) => a.localeCompare(b, "es"));
      for (const value of categories) {
        const option = make("option", "", value);
        option.value = value;
        category.append(option);
      }
      render();
    })
    .catch(() => {
      root.replaceChildren(make("p", "notice", "No se pudo cargar el catálogo oficial. Puedes volver a intentarlo más tarde."));
      count.textContent = "Catálogo no disponible";
    });
  search.addEventListener("input", render);
  category.addEventListener("change", render);
})();
