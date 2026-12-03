import { supabase, ADMIN_UID } from "../nova-ia/admin-core.js";
const $ = (selector) => document.querySelector(selector);
const login = $("#adminLogin");
const menu = $("#adminMenu");
const status = $("#adminStatus");
function setStatus(message){ if(status) status.textContent=String(message||""); }
function renderAccess(user){
 const authorized=!!user && user.id===ADMIN_UID;
 login.hidden=authorized;
 menu.hidden=!authorized;
 if(authorized){
  $("#adminAccount").textContent="Sesión autorizada: "+(user.email||"propietario");
  setStatus("Acceso autorizado.");
 }else if(user){
  $("#adminAccount").textContent="";
  setStatus("Acceso denegado: cuenta no autorizada.");
 }else{
  $("#adminAccount").textContent="";
  setStatus("Inicia sesión con la cuenta Google autorizada.");
 }
}
async function refreshAccess(){
 login.hidden=true;menu.hidden=true;setStatus("Verificando autorización…");
 try{
  const {data,error}=await supabase.auth.getUser();
  if(error)throw error;
  renderAccess(data?.user||null);
 }catch(error){
  login.hidden=false;menu.hidden=true;
  setStatus("No se pudo verificar la sesión: "+(error?.message||"error"));
 }
}
$("#adminLoginButton").addEventListener("click",async()=>{
 const button=$("#adminLoginButton");button.disabled=true;setStatus("Conectando con Google…");
 try{const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.href.split("#")[0]}});if(error)throw error;}
 catch(error){setStatus("No se pudo iniciar sesión: "+(error?.message||"error"));button.disabled=false;}
});
$("#adminLogoutButton").addEventListener("click",async()=>{
 const button=$("#adminLogoutButton");button.disabled=true;
 try{const {error}=await supabase.auth.signOut();if(error)throw error;renderAccess(null);}
 catch(error){setStatus("No se pudo cerrar sesión: "+(error?.message||"error"));}
 finally{button.disabled=false;}
});
// El callback solo actualiza la interfaz. No llamar getUser/refreshSession dentro
// de onAuthStateChange: evita reentradas y bloqueos del cliente Auth.
supabase.auth.onAuthStateChange((_event,session)=>renderAccess(session?.user||null));
void refreshAccess();
