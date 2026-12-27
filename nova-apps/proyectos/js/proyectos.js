import { supabase, obtenerUsuario, esAdministrador } from "./auth/session.js";

const $ = id => document.getElementById(id);
const FUNCTION_NAME = "nova-projects";
let currentUser = null;
let currentNovaId = null;
let publicProjects = [];
let officialResources = [];
let activePublicationFilter = 'public';
let myProjects = [];
let incomingRequests = [];
let outgoingRequests = [];
let isAdmin = false;
let allAdminProjects = [];
let previewByProject = new Map();
async function loadApprovedPreviews(projectIds) {
  previewByProject = new Map();
  if (!projectIds.length) return;
  const { data, error } = await supabase.from("nova_public_product_media").select("creation_id,public_path").in("creation_id", projectIds);
  if (error) { console.warn("No se pudieron cargar las imágenes verificadas.", error); return; }
  for (const row of data || []) {
    const { data: urlData } = supabase.storage.from("nova-product-media").getPublicUrl(row.public_path);
    if (urlData?.publicUrl) previewByProject.set(row.creation_id, urlData.publicUrl);
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}
function novaId(value) { return value ? "NOVA-" + String(value).toUpperCase() : "ID NOVA no disponible"; }
function status(message, error = false) {
  const node = $("create-status");
  node.textContent = message;
  node.dataset.error = error ? "true" : "false";
  node.dataset.success = !error && message ? "true" : "false";
}
function typeName(type) {
  return ({proyecto:"Proyecto",aplicacion:"Aplicación",modulo:"Módulo",modelo:"Modelo",otro:"Otro"})[type] || type;
}
function projectStoragePrefix(project) {
  const id = "NOVA-" + String(project.nova_owner_id).toUpperCase();
  if (project.workspace_stage === "released") {
    const finalFolder = ({aplicacion:"aplicaciones",modulo:"modulos",modelo:"modelos"})[project.creation_type];
    if (finalFolder) return id + "/" + finalFolder + "/" + project.id;
  }
  return id + "/proyectos/" + project.creation_type + "/" + project.id;
}
function sensitiveFilePath(path) {
  const lower = String(path || "").toLowerCase();
  return /(^|\/)\.env($|\.)|\.(pem|key|p12|jks|keystore|sqlite|db)$|(^|\/)(id_rsa|id_ed25519)$/.test(lower);
}
function safeUploadPath(path) {
  return String(path || "").split("/").filter(Boolean)
    .map(part => part.replace(/[^\p{L}\p{N}._-]/gu, "_")).join("/");
}
async function listProjectFiles(project) {
  const prefix = projectStoragePrefix(project);
  const files = [];
  async function walk(folder, relative = "", depth = 0) {
    if (depth > 8 || files.length >= 100) return;
    const { data, error } = await supabase.storage.from("nova-user-projects").list(folder, {
      limit: 100, sortBy: { column: "name", order: "asc" }
    });
    if (error) throw error;
    for (const item of data || []) {
      if (!item.name) continue;
      const fullPath = folder + "/" + item.name;
      const rel = relative ? relative + "/" + item.name : item.name;
      if (item.id) {
        if (!sensitiveFilePath(rel)) files.push({ path: rel, fullPath, size: item.metadata?.size ?? null });
      } else {
        await walk(fullPath, rel, depth + 1);
      }
    }
  }
  await walk(prefix);
  return files;
}
async function handleViewFiles(event) {
  const button = event.target.closest("[data-view-files]");
  if (!button) return;
  const id = button.dataset.viewFiles;
  const project = [...myProjects, ...publicProjects, ...allAdminProjects].find(p => p.id === id);
  if (!project) return;
  const card = button.closest(".project-card");
  const box = card?.querySelector(".project-file-list");
  if (!box) return;
  if (!box.hidden) { box.hidden = true; return; }
  box.hidden = false;
  box.textContent = "Cargando archivos…";
  button.disabled = true;
  try {
    const files = await listProjectFiles(project);
    if (!files.length) {
      box.textContent = project.repository_url
        ? "No hay archivos cargados en Nova. Puedes abrir el repositorio GitHub enlazado."
        : "Este proyecto todavía no tiene archivos almacenados.";
      return;
    }
    const signed = await Promise.all(files.map(async file => {
      const { data, error } = await supabase.storage.from("nova-user-projects").createSignedUrl(file.fullPath, 120);
      return error || !data?.signedUrl ? null : { ...file, url: data.signedUrl };
    }));
    const valid = signed.filter(Boolean);
    box.innerHTML = valid.length ? valid.map(file =>
      `<div class="project-file"><span>${escapeHtml(file.path)} <small>${file.size ? Math.round(file.size/1024)+" KB" : ""}</small></span><a href="${escapeHtml(file.url)}" target="_blank" rel="noopener">Descargar</a></div>`
    ).join("") : "No se pudieron generar enlaces de descarga.";
  } catch (error) {
    box.textContent = error.message || "No se pudieron cargar los archivos.";
  } finally {
    button.disabled = false;
  }
}
async function handleProjectUpload(event) {
  const input = event.target.closest("[data-project-upload]");
  if (!input) return;
  const project = myProjects.find(p => p.id === input.dataset.projectUpload);
  if (!project || project.workspace_stage !== "development") {
    status("Los archivos de recursos verificados no se modifican directamente; crea una nueva versión.", true);
    input.value = "";
    return;
  }
  const files = Array.from(input.files || []);
  if (!files.length) return;
  input.disabled = true;
  try {
    const prefix = projectStoragePrefix(project);
    for (const file of files) {
      const rawPath = file.webkitRelativePath || file.name;
      if (sensitiveFilePath(rawPath)) throw new Error("No se permite cargar archivos de secretos o claves: " + file.name);
      const safePath = safeUploadPath(rawPath);
      const { error } = await supabase.storage.from("nova-user-projects")
        .upload(prefix + "/" + safePath, file, { upsert: true });
      if (error) throw new Error("No se pudo cargar " + file.name + ": " + error.message);
    }
    status(files.length + " archivo(s) añadido(s) al proyecto.");
  } catch (error) {
    status(error.message || "No se pudieron cargar los archivos.", true);
  } finally {
    input.disabled = false;
    input.value = "";
  }
}
async function invoke(body) {
  const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, { body });
  if (error) throw new Error(data?.error || error.message || "No se pudo completar la operación.");
  if (data?.error) throw new Error(data.error);
  return data;
}
async function invokeMedia(body) {
  const { data, error } = await supabase.functions.invoke("nova-product-media", { body });
  if (error) throw new Error(data?.error || error.message || "No se pudo verificar la imagen.");
  if (data?.error) throw new Error(data.error);
  return data;
}
function publicationImageUrl(value) {
  try { const url = new URL(String(value || ''), window.location.href); return (url.protocol === 'https:' || url.origin === window.location.origin) ? url.href : ''; } catch { return ''; }
}
function publicationRow(title, description, image, kind, meta, actions, id) {
  const row = document.createElement('article');
  row.className = 'project-card publication-row';
  row.dataset.publicationId = id || '';
  const safeImage = publicationImageUrl(image);
  const initials = escapeHtml(String(title || 'N').trim().slice(0,1).toUpperCase() || 'N');
  row.innerHTML = '<div class="publication-icon-wrap"><div class="publication-icon-fallback" aria-hidden="true">' + initials + '</div>' + (safeImage ? '<img class="publication-icon" src="' + escapeHtml(safeImage) + '" alt="" loading="lazy">' : '') + '</div><div class="publication-content"><div class="project-meta"><span class="pill">' + escapeHtml(kind) + '</span>' + (meta || '') + '</div><h3>' + escapeHtml(title || 'Publicación Nova') + '</h3><p>' + escapeHtml(description || 'Sin descripción disponible.') + '</p>' + (actions || '') + '</div>';
  const imageNode = row.querySelector('.publication-icon');
  if (imageNode) imageNode.addEventListener('error', () => imageNode.remove(), {once:true});
  return row;
}
function renderPublicProjects() {
  const term = $('project-search').value.trim().toLowerCase();
  const type = $('type-filter').value; const fn = $('function-filter').value; const sort = $('sort-filter').value;
  const publicRows = (activePublicationFilter === 'official' ? [] : publicProjects).filter(p => (!type || p.creation_type === type) && (!fn || p.function_category === fn) && (!term || (p.title + ' ' + p.description + ' ' + p.slug + ' ' + p.function_name + ' ' + p.function_category).toLowerCase().includes(term))).map(p => ({kind:'public',date:p.updated_at || p.created_at || '',item:p}));
  const officialRows = (activePublicationFilter === 'public' ? [] : officialResources).filter(p => (!type || p.type === type) && (!fn || p.category === fn) && (!term || (p.name + ' ' + p.description + ' ' + p.id + ' ' + p.category).toLowerCase().includes(term))).map(p => ({kind:'official',date:'',item:p}));
  const rows = publicRows.concat(officialRows);
  rows.sort((a,b) => sort === 'name' ? String(a.item.title || a.item.name).localeCompare(String(b.item.title || b.item.name),'es') : sort === 'type' ? String(a.item.creation_type || a.item.type).localeCompare(String(b.item.creation_type || b.item.type),'es') : sort === 'function' ? String(a.item.function_name || a.item.category || '').localeCompare(String(b.item.function_name || b.item.category || ''),'es') : new Date(b.date || 0)-new Date(a.date || 0));
  $('public-count').textContent = rows.length + ' publicaciones';
  const root = $('public-projects'); root.replaceChildren();
  if (!rows.length) { const empty=document.createElement('div'); empty.className='empty-card'; empty.textContent='No hay publicaciones que coincidan con esta selección.'; root.append(empty); return; }
  for (const entry of rows) {
    const p=entry.item;
    if (entry.kind === 'official') {
      const image=p.preview_image_url || './assets/images/apps/' + p.id + '.png';
      const meta='<span class="pill">'+escapeHtml(p.category || 'Nova')+'</span><span class="pill">'+escapeHtml(p.status || 'Disponible')+'</span>';
      const href=publicationImageUrl(p.workspace_url) || '#';
      const actions='<div class="project-actions"><a href="'+escapeHtml(href)+'" target="_blank" rel="noopener noreferrer">Ver en Nova Workspace</a></div>';
      root.append(publicationRow(p.name,p.description,image,'Oficial',meta,actions,p.id)); continue;
    }
    const author=p.owner_nickname || p.owner_display_name || 'Cuenta NOVA';
    const meta='<span class="pill">'+escapeHtml(typeName(p.creation_type))+'</span><span class="pill">'+escapeHtml(p.function_category || 'Otros')+'</span><span class="pill">Pública</span><span class="pill">'+(p.workspace_stage==='released'?'Verificado':'En desarrollo')+'</span>';
    const actions='<div class="owner-id">Autor: '+escapeHtml(novaId(p.nova_owner_id))+' · '+escapeHtml(author)+'</div><div class="project-meta"><span class="pill">Función: '+escapeHtml(p.function_name || 'General')+'</span><span class="pill">Licencia: '+escapeHtml(p.license || 'UNLICENSED')+'</span></div>' + (p.readme ? '<details><summary>Leer documentación</summary><pre class="project-readme">'+escapeHtml(p.readme.slice(0,12000))+'</pre></details>' : '') + '<div class="project-actions"><button type="button" data-view-files="'+escapeHtml(p.id)+'">Ver archivos</button>' + (p.repository_url ? '<a href="'+escapeHtml(p.repository_url)+'" target="_blank" rel="noopener noreferrer">Abrir repositorio</a>' : '') + (p.allow_copy_requests ? (currentUser && p.nova_owner_id !== currentNovaId ? '<button type="button" data-copy-request="'+escapeHtml(p.id)+'">Solicitar copia</button>' : !currentUser ? '<a href="./index.html">Inicia sesión para solicitar una copia</a>' : '') : '') + '</div><div class="project-file-list" hidden></div>';
    const card=publicationRow(p.title,p.description,previewByProject.get(p.id) || '', 'Pública',meta,actions,p.id); root.append(card);
  }
}
function setPublicationFilter(filter) {
  if (!['public','official','all'].includes(filter)) return; activePublicationFilter=filter;
  document.querySelectorAll('[data-publication-filter]').forEach(button => { const selected=button.dataset.publicationFilter===filter; button.classList.toggle('is-active',selected); button.setAttribute('aria-pressed',String(selected)); });
  renderPublicProjects();
}
async function loadPublicProjects() {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from("nova_public_creations")
      .select("id,nova_owner_id,creation_type,slug,title,description,status,repository_url,allow_copy_requests,owner_display_name,owner_nickname,license,readme,parent_creation_id,source_owner_nova_user_id,workspace_stage,verified_at,function_name,function_category,owner_confirmed_complete,created_at,updated_at")
      .order("updated_at", { ascending: false }).range(offset, offset + 499);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 500) break;
  }
  publicProjects = rows;
  await loadApprovedPreviews(rows.map(p => p.id));
  const response = await fetch('./catalogo/recursos.json', {cache:'no-store'});
  if (!response.ok) throw new Error('No se pudo cargar el catálogo oficial de Nova Workspace.');
  const catalog = await response.json();
  if (catalog?.schema_version !== 1 || catalog?.public_catalog !== true) throw new Error('El catálogo oficial no superó la validación.');
  officialResources = Object.values(catalog.categories || {}).flat().filter(item => item && item.id && item.name);
  renderPublicProjects();
}
async function loadAccount() {
  currentUser = await obtenerUsuario();
  if (!currentUser) {
    $("auth-required").hidden = false;
    $("create-project-form").hidden = true;
    $("my-projects").hidden = true;
    $("my-count").textContent = "Inicia sesión";
    return;
  }
  $("auth-required").hidden = true;
  $("create-project-form").hidden = false;
  const { data: identity, error: identityError } = await supabase.from("nova_user_identity")
    .select("nova_user_id").eq("user_id", currentUser.id).single();
  if (identityError) throw identityError;
  currentNovaId = identity.nova_user_id;
  isAdmin = await esAdministrador();
  try { await invoke({ action: "ensure_workspace" }); }
  catch (workspaceError) { status(workspaceError.message || "No se pudo preparar el espacio privado.", true); }
  await loadMyProjects();
  await loadRequests();
  if (isAdmin) {
    $("admin-section").hidden = false;
    await loadAdminProjects();
  } else {
    $("admin-section").hidden = true;
  }
  renderPublicProjects();
}
async function loadMyProjects() {
  const { data, error } = await supabase.from("nova_user_creations")
    .select("id,nova_owner_id,creation_type,slug,title,description,status,visibility,allow_copy_requests,repository_url,license,readme,parent_creation_id,source_owner_nova_user_id,workspace_stage,verified_at,function_name,function_category,owner_confirmed_complete,created_at,updated_at")
    .eq("nova_owner_id", currentNovaId).order("updated_at", { ascending: false });
  if (error) throw error;
  myProjects = data || [];
  $("my-count").textContent = myProjects.length + " proyectos";
  $("my-projects").hidden = false;
  const root = $("my-projects");
  root.replaceChildren();
  if (!myProjects.length) {
    const empty = document.createElement("div");
    empty.className = "empty-card";
    empty.textContent = "Todavía no has creado proyectos.";
    root.append(empty);
    return;
  }
  for (const p of myProjects) {
    const card = document.createElement("article");
    card.className = "project-card";
    card.innerHTML = `
      <div class="project-meta"><span class="pill">${escapeHtml(typeName(p.creation_type))}</span><span class="pill">${p.visibility === "public" ? "Público" : "Privado"}</span><span class="pill">${p.workspace_stage==="released"?"Verificado":"En desarrollo"}</span></div>
      <h3>${escapeHtml(p.title)}</h3>
      <p>${escapeHtml(p.description || "Sin descripción.")}</p>
      <div class="owner-id">ID NOVA propietario: ${escapeHtml(novaId(p.nova_owner_id))}</div>
      <label class="project-edit-field">Estado del proyecto
        <select data-project-status="${escapeHtml(p.id)}">
          <option value="idea" ${p.status==="idea"?"selected":""}>Idea</option>
          <option value="en_desarrollo" ${p.status==="en_desarrollo"?"selected":""}>En desarrollo</option>
          <option value="revision" ${p.status==="revision"?"selected":""}>Enviar a revisión</option>
          <option value="pausado" ${p.status==="pausado"?"selected":""}>Pausado</option>
          <option value="archivado" ${p.status==="archivado"?"selected":""}>Archivado</option>
        </select>
      </label>
      <label class="project-edit-field">Visibilidad
        <select data-project-visibility="${escapeHtml(p.id)}">
          <option value="private" ${p.visibility==="private"?"selected":""}>Privado</option>
          <option value="public" ${p.visibility==="public"?"selected":""}>Público</option>
        </select>
      </label>
      <label class="project-final-confirm"><input type="checkbox" data-owner-complete="${escapeHtml(p.id)}" ${p.owner_confirmed_complete ? "checked" : ""} ${p.workspace_stage==="released" ? "disabled" : ""}><span>Confirmo que este proyecto está finalizado y listo para revisión en Nova-Workspace.</span></label>
      <label class="project-edit-check"><input type="checkbox" data-copy-toggle="${escapeHtml(p.id)}" ${p.allow_copy_requests?"checked":""} ${p.visibility!=="public"?"disabled":""}> Permitir solicitudes de copia</label>
      <div class="project-meta"><span class="pill">Licencia: ${escapeHtml(p.license || "UNLICENSED")}</span></div>
      <label class="project-edit-field">Licencia o permiso
        <input type="text" maxlength="100" value="${escapeHtml(p.license || "UNLICENSED")}" data-project-license="${escapeHtml(p.id)}" placeholder="MIT, Apache-2.0, CC BY 4.0…">
      </label>
      <div class="project-actions"><button type="button" data-view-files="${escapeHtml(p.id)}">Ver archivos</button>${p.repository_url ? `<a href="${escapeHtml(p.repository_url)}" target="_blank" rel="noopener noreferrer">Abrir repositorio</a>` : ""}</div>
      ${p.workspace_stage==="development" ? `<label class="project-upload">Añadir archivos <input type="file" multiple data-project-upload="${escapeHtml(p.id)}"></label>` : "<p class='project-release-note'>Recurso verificado. Para modificar archivos, crea una nueva versión.</p>"}
      <div class="project-file-list" hidden></div>`;
    root.append(card);
  }
}
async function loadAdminProjects() {
  if (!isAdmin) return;
  const [projects, directory] = await Promise.all([
    supabase.from("nova_user_creations")
      .select("id,nova_owner_id,creation_type,slug,title,description,status,visibility,allow_copy_requests,repository_url,license,readme,parent_creation_id,source_owner_nova_user_id,workspace_stage,verified_at,function_name,function_category,owner_confirmed_complete,created_at,updated_at")
      .order("updated_at", { ascending: false }).limit(500),
    supabase.from("nova_user_directory")
      .select("nova_user_id,display_name,show_name_publicly")
  ]);
  if (projects.error) throw projects.error;
  if (directory.error) throw directory.error;
  allAdminProjects = projects.data || [];
  const names = new Map((directory.data || []).map(row => [row.nova_user_id,row]));
  $("admin-count").textContent = allAdminProjects.length + " proyectos";
  const root = $("admin-projects");
  root.replaceChildren();
  if (!allAdminProjects.length) {
    const empty = document.createElement("div");
    empty.className = "empty-card";
    empty.textContent = "Todavía no hay creaciones de usuarios.";
    root.append(empty);
    return;
  }
  for (const p of allAdminProjects) {
    const owner = names.get(p.nova_owner_id);
    const card = document.createElement("article");
    card.className = "project-card";
    card.innerHTML = `
      <div class="project-meta"><span class="pill">${escapeHtml(typeName(p.creation_type))}</span><span class="pill">${p.visibility==="public"?"Público":"Privado"}</span></div>
      <h3>${escapeHtml(p.title)}</h3>
      <p>${escapeHtml(p.description || "Sin descripción.")}</p>
      <div class="owner-id">ID NOVA: ${escapeHtml(novaId(p.nova_owner_id))}</div>
      <p><strong>Nombre del propietario:</strong> ${escapeHtml(owner?.display_name || "No definido")} · ${owner?.show_name_publicly ? "Público" : "Oculto para otros usuarios"}</p>
      <label class="project-edit-field">Estado del proyecto
        <select data-admin-status="${escapeHtml(p.id)}">
          <option value="idea" ${p.status==="idea"?"selected":""}>Idea</option>
          <option value="en_desarrollo" ${p.status==="en_desarrollo"?"selected":""}>En desarrollo</option>
          <option value="revision" ${p.status==="revision"?"selected":""}>En revisión</option>
          <option value="pausado" ${p.status==="pausado"?"selected":""}>Pausado</option>
          <option value="archivado" ${p.status==="archivado"?"selected":""}>Archivado</option>
        </select>
      </label>
      <label class="project-edit-field">Visibilidad
        <select data-admin-visibility="${escapeHtml(p.id)}">
          <option value="private" ${p.visibility==="private"?"selected":""}>Privado</option>
          <option value="public" ${p.visibility==="public"?"selected":""}>Público</option>
        </select>
      </label>
      <label class="project-edit-check"><input type="checkbox" data-admin-copy-toggle="${escapeHtml(p.id)}" ${p.allow_copy_requests?"checked":""} ${p.visibility!=="public"?"disabled":""}> Permitir solicitudes de copia</label>
      <div class="project-meta"><span class="pill">Función: ${escapeHtml(p.function_name || "General")}</span><span class="pill">Categoría: ${escapeHtml(p.function_category || "Otros")}</span><span class="pill">Licencia: ${escapeHtml(p.license || "UNLICENSED")}</span><span class="pill">Confirmación: ${p.owner_confirmed_complete?"Sí":"No"}</span><span class="pill">${p.workspace_stage==="released"?"Verificado":"En desarrollo"}</span></div>
      <label class="project-edit-field">Licencia o permiso
        <input type="text" maxlength="100" value="${escapeHtml(p.license || "UNLICENSED")}" data-admin-license="${escapeHtml(p.id)}">
      </label>
      <div class="project-actions"><button type="button" data-view-files="${escapeHtml(p.id)}">Ver archivos</button></div>
      ${p.workspace_stage==="development" && p.status==="revision" && p.owner_confirmed_complete ? `<div class="project-actions"><button type="button" data-release-project="${escapeHtml(p.id)}">Verificar y mover a carpeta final</button></div>` : ""}
      <div class="project-file-list" hidden></div>`;
    root.append(card);
  }
}
async function loadRequests() {
  const selection = "id,creation_id,requester_nova_user_id,owner_nova_user_id,status,message,decision_note,created_at,approved_license,fork_creation_id,copy_files_count,copy_error";
  const [incoming, outgoing] = await Promise.all([
    isAdmin
      ? supabase.from("nova_creation_copy_requests").select(selection).order("created_at", { ascending: false }).limit(200)
      : supabase.from("nova_creation_copy_requests").select(selection).eq("owner_nova_user_id", currentNovaId).order("created_at", { ascending: false }).limit(100),
    isAdmin
      ? Promise.resolve({ data: [], error: null })
      : supabase.from("nova_creation_copy_requests").select(selection).eq("requester_nova_user_id", currentNovaId).order("created_at", { ascending: false }).limit(100)
  ]);
  if (incoming.error) throw incoming.error;
  if (outgoing.error) throw outgoing.error;
  incomingRequests = incoming.data || [];
  outgoingRequests = outgoing.data || [];
  renderRequests();
}
function renderRequests() {
  const root = $("copy-requests");
  root.replaceChildren();
  const byId = new Map([...myProjects, ...publicProjects, ...allAdminProjects].map(p => [p.id,p]));
  if (!incomingRequests.length && !outgoingRequests.length) {
    const empty = document.createElement("div");
    empty.className = "empty-card";
    empty.textContent = "No tienes solicitudes de copia pendientes ni enviadas.";
    root.append(empty);
    return;
  }
  for (const req of incomingRequests) {
    const p = byId.get(req.creation_id);
    const card = document.createElement("article");
    card.className = "request-card";
    card.innerHTML = `
      <h3>Solicitud de copia recibida · ${escapeHtml(p?.title || "Proyecto")}</h3>
      <p>Solicitante: <span class="owner-id">${escapeHtml(novaId(req.requester_nova_user_id))}</span></p>
      <p>${escapeHtml(req.message || "Sin mensaje.")}</p>
      <p>Estado: <strong>${escapeHtml(req.status)}</strong></p>
      ${["pending","copy_failed"].includes(req.status) && req.owner_nova_user_id === currentNovaId ? `
        <div class="request-controls">
          <input class="request-license" data-license-for="${escapeHtml(req.id)}" value="${escapeHtml(p?.license === "UNLICENSED" ? "" : p?.license || "")}" placeholder="Licencia o permiso que autorizas">
          <button type="button" data-decide-copy="approved" data-request-id="${escapeHtml(req.id)}">Aprobar copia independiente</button>
          <button type="button" data-decide-copy="rejected" data-request-id="${escapeHtml(req.id)}">Rechazar</button>
        </div>` : ""}
      ${["pending","copy_failed"].includes(req.status) && req.owner_nova_user_id !== currentNovaId ? "<p>La decisión corresponde al propietario del proyecto.</p>" : ""}
      ${req.copy_error ? `<p class="status-line" data-error="true">Error: ${escapeHtml(req.copy_error)}</p>` : ""}
      ${req.fork_creation_id ? `<p>Copia creada · ${escapeHtml(req.copy_files_count || 0)} archivos</p>` : ""}
    `;
    root.append(card);
  }
  for (const req of outgoingRequests) {
    const p = publicProjects.find(item => item.id === req.creation_id);
    const card = document.createElement("article");
    card.className = "request-card";
    card.innerHTML = `
      <h3>Solicitud de copia enviada · ${escapeHtml(p?.title || "Proyecto")}</h3>
      <p>Propietario: <span class="owner-id">${escapeHtml(novaId(req.owner_nova_user_id))}</span></p>
      <p>Estado: <strong>${escapeHtml(req.status)}</strong></p>
      ${req.fork_creation_id ? `<p>Tu copia está creada. ID de proyecto: ${escapeHtml(req.fork_creation_id)}</p>` : ""}
      ${req.copy_error ? `<p class="status-line" data-error="true">Error: ${escapeHtml(req.copy_error)}</p>` : ""}
    `;
    root.append(card);
  }
}
async function handleCreate(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  status("Creando proyecto y preparando el almacenamiento…");
  try {
    const fd = new FormData(form);
    const files = Array.from(form.elements.files.files || []);
    const sampleImage = form.elements.sample_image?.files?.[0] || null;
    const repositoryImagePath = String(fd.get("repository_image_path") || "").trim();
    const visibility = String(fd.get("visibility") || "private");
    const license = String(fd.get("license") || "").trim();
    if (visibility === "public" && (!license || license.toUpperCase() === "UNLICENSED")) {
      throw new Error("Para publicar un proyecto como público, indica una licencia o permiso explícito (por ejemplo MIT, Apache-2.0 o GPL-3.0).");
    }
    const result = await invoke({
      action:"create_project",
      title:fd.get("title"),
      creation_type:fd.get("creation_type"),
      description:fd.get("description"),
      visibility:fd.get("visibility"),
      allow_copy_requests:fd.get("allow_copy_requests") === "on",
      license:fd.get("license"),
      repository_url:fd.get("repository_url"),
      readme:fd.get("readme"),
      function_name:fd.get("function_name"),
      function_category:fd.get("function_category")
    });
    let uploaded = 0;
    const projectPrefix = projectStoragePrefix(result.project);
    for (const file of files) {
      const rawPath = file.webkitRelativePath || file.name;
      if (sensitiveFilePath(rawPath)) throw new Error("No se permite cargar archivos de secretos o claves: " + file.name);
      const safePath = safeUploadPath(rawPath);
      const { error } = await supabase.storage.from("nova-user-projects")
        .upload(projectPrefix + "/" + safePath, file, { upsert:false });
      if (error) throw new Error("Proyecto creado, pero falló la carga de " + file.name + ": " + error.message);
      uploaded++;
    }
    let imageMessage = "";
    if (sampleImage) {
      if (!["image/png","image/jpeg","image/webp"].includes(sampleImage.type) || sampleImage.size > 10 * 1024 * 1024) throw new Error("La imagen de muestra debe ser PNG, JPEG o WebP y pesar hasta 10 MiB.");
      const imagePath = currentUser.id + "/" + result.project.id + "/" + crypto.randomUUID() + "-" + safeUploadPath(sampleImage.name);
      const { error: imageUploadError } = await supabase.storage.from("nova-product-media-staging").upload(imagePath, sampleImage, { upsert:false, contentType:sampleImage.type });
      if (imageUploadError) throw new Error("El proyecto se creó, pero no se pudo cargar la imagen: " + imageUploadError.message);
      const review = await invokeMedia({action:"review_uploaded",creation_id:result.project.id,staging_path:imagePath});
      imageMessage = review.status === "approved" ? " Imagen verificada y publicada." : " Imagen recibida; estado: " + review.status + ".";
    } else if (repositoryImagePath) {
      const review = await invokeMedia({action:"submit_repository",creation_id:result.project.id,repository_path:repositoryImagePath});
      imageMessage = review.status === "approved" ? " Imagen del repositorio verificada y publicada." : " Imagen del repositorio recibida; estado: " + review.status + ".";
    }
    form.reset();
    await loadMyProjects();
    await loadPublicProjects();
    status("Proyecto creado correctamente. Archivos subidos: " + uploaded + "." + imageMessage);
  } catch (error) {
    status(error.message || "No se pudo crear el proyecto.", true);
  } finally {
    button.disabled = false;
  }
}
async function handlePublicAction(event) {
  const requestButton = event.target.closest("[data-copy-request]");
  if (!requestButton) return;
  requestButton.disabled = true;
  try {
    const result = await invoke({action:"request_copy",creation_id:requestButton.dataset.copyRequest});
    status(result.message || "Solicitud enviada.");
    await loadRequests();
  } catch (error) {
    status(error.message || "No se pudo solicitar la copia.", true);
  } finally {
    requestButton.disabled = false;
  }
}
async function handleMyProjectChange(event) {
  if (event.target.closest("[data-project-upload]")) { await handleProjectUpload(event); return; }
  const visibilitySelect = event.target.closest("[data-project-visibility]");
  const copyToggle = event.target.closest("[data-copy-toggle]");
  const statusSelect = event.target.closest("[data-project-status]");
  const ownerComplete = event.target.closest("[data-owner-complete]");
  const licenseInput = event.target.closest("[data-project-license]");
  if (!visibilitySelect && !copyToggle && !statusSelect && !ownerComplete && !licenseInput) return;
  const id = visibilitySelect ? visibilitySelect.dataset.projectVisibility : copyToggle ? copyToggle.dataset.copyToggle : statusSelect ? statusSelect.dataset.projectStatus : ownerComplete ? ownerComplete.dataset.ownerComplete : licenseInput.dataset.projectLicense;
  const project = myProjects.find(p => p.id === id);
  if (!project) return;
  const visibility = visibilitySelect ? visibilitySelect.value : project.visibility;
  const allow = copyToggle ? copyToggle.checked : project.allow_copy_requests;
  const statusValue = statusSelect ? statusSelect.value : project.status;
  const licenseValue = licenseInput ? licenseInput.value.trim() : project.license;
  if ((visibility === "public" || (copyToggle && copyToggle.checked)) && (!licenseValue || licenseValue.toUpperCase() === "UNLICENSED")) {
    status("Define una licencia o permiso antes de compartir o aceptar copias.", true);
    if (visibilitySelect) visibilitySelect.value = "private";
    if (copyToggle) copyToggle.checked = false;
    return;
  }
  const updates = {visibility,status:statusValue,license:licenseValue,allow_copy_requests:visibility === "public" && allow};
  if (ownerComplete) updates.owner_confirmed_complete = ownerComplete.checked;
  const { error } = await supabase.from("nova_user_creations").update(updates).eq("id", id);
  if (error) {
    status(error.message, true);
    await loadMyProjects();
    return;
  }
  status(ownerComplete ? "Confirmación de finalización actualizada. El recurso todavía requiere verificación en Nova-Workspace." : "Proyecto actualizado.");
  await loadMyProjects();
  await loadPublicProjects();
}
async function handleAdminProjectChange(event) {
  if (!isAdmin) return;
  const visibilitySelect = event.target.closest("[data-admin-visibility]");
  const copyToggle = event.target.closest("[data-admin-copy-toggle]");
  const statusSelect = event.target.closest("[data-admin-status]");
  const licenseInput = event.target.closest("[data-admin-license]");
  if (!visibilitySelect && !copyToggle && !statusSelect && !licenseInput) return;
  const id = visibilitySelect ? visibilitySelect.dataset.adminVisibility : copyToggle ? copyToggle.dataset.adminCopyToggle : statusSelect ? statusSelect.dataset.adminStatus : licenseInput.dataset.adminLicense;
  const project = allAdminProjects.find(p => p.id === id);
  if (!project) return;
  const visibility = visibilitySelect ? visibilitySelect.value : project.visibility;
  const allow = copyToggle ? copyToggle.checked : project.allow_copy_requests;
  const statusValue = statusSelect ? statusSelect.value : project.status;
  const licenseValue = licenseInput ? licenseInput.value.trim() : project.license;
  if (visibility === "public" && (!licenseValue || licenseValue.toUpperCase() === "UNLICENSED")) {
    status("Define una licencia o permiso antes de hacer público el proyecto.", true);
    if (visibilitySelect) visibilitySelect.value = "private";
    return;
  }
  const { error } = await supabase.from("nova_user_creations").update({
    visibility,
    status: statusValue,
    license: licenseValue,
    allow_copy_requests: visibility === "public" && allow
  }).eq("id", id);
  if (error) {
    status(error.message, true);
    await loadAdminProjects();
    return;
  }
  status("Proyecto de usuario actualizado por administración.");
  await loadAdminProjects();
  await loadPublicProjects();
}
async function handleReleaseProject(event) {
  const button = event.target.closest("[data-release-project]");
  if (!button || !isAdmin) return;
  const project = allAdminProjects.find(item => item.id === button.dataset.releaseProject);
  if (!project) return;
  const verificationNote = window.prompt("Describe las pruebas y verificaciones realizadas para promover este recurso a su carpeta final:");
  if (!verificationNote || verificationNote.trim().length < 12) {
    status("La nota de verificación debe contener al menos 12 caracteres.", true);
    return;
  }
  button.disabled = true;
  try {
    const result = await invoke({
      action: "release_project",
      project_id: button.dataset.releaseProject,
      confirmed: true,
      verification_note: verificationNote.trim()
    });
    status(result.message || "Recurso verificado y promovido.");
    await loadMyProjects();
    await loadAdminProjects();
    await loadPublicProjects();
  } catch (error) {
    status(error.message || "No se pudo verificar el recurso.", true);
  } finally {
    button.disabled = false;
  }
}
async function handleRequestDecision(event) {
  const button = event.target.closest("[data-decide-copy]");
  if (!button) return;
  button.disabled = true;
  try {
    const decision = button.dataset.decideCopy;
    const requestId = button.dataset.requestId;
    const license = document.querySelector('[data-license-for="' + CSS.escape(requestId) + '"]')?.value || "";
    const result = await invoke({
      action:"decide_copy",
      request_id:requestId,
      decision,
      approved_license:license
    });
    status(result.message || "Solicitud actualizada.");
    await loadMyProjects();
    await loadRequests();
  } catch (error) {
    status(error.message || "No se pudo procesar la solicitud.", true);
  } finally {
    button.disabled = false;
  }
}
async function init() {
  $("publications-button").addEventListener("click", () => { const section=$("public-section"); section.hidden=false; $("publications-button").setAttribute("aria-expanded","true"); section.scrollIntoView({behavior:"smooth",block:"start"}); });
  document.querySelectorAll("[data-publication-filter]").forEach(button => button.addEventListener("click", () => setPublicationFilter(button.dataset.publicationFilter)));
  $("project-search").addEventListener("input", renderPublicProjects);
  $("type-filter").addEventListener("change", renderPublicProjects);
  $("function-filter").addEventListener("change", renderPublicProjects);
  $("sort-filter").addEventListener("change", renderPublicProjects);
  $("public-projects").addEventListener("click", handlePublicAction);
  $("public-projects").addEventListener("click", handleViewFiles);
  $("my-projects").addEventListener("change", handleMyProjectChange);
  $("my-projects").addEventListener("click", handleViewFiles);
  $("admin-projects").addEventListener("change", handleAdminProjectChange);
  $("admin-projects").addEventListener("click", handleReleaseProject);
  $("admin-projects").addEventListener("click", handleViewFiles);
  $("copy-requests").addEventListener("click", handleRequestDecision);
  $("create-project-form").addEventListener("submit", handleCreate);
  try {
    await loadPublicProjects();
    await loadAccount();
  } catch (error) {
    $("public-projects").textContent = error.message || "No se pudo cargar el catálogo.";
  }
  supabase.auth.onAuthStateChange(async () => {
    try { await loadAccount(); renderPublicProjects(); }
    catch (error) { status(error.message || "No se pudo actualizar la sesión.", true); }
  });
}
init();
