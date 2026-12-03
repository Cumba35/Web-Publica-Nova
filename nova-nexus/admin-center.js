import { supabase, ADMIN_UID } from "../nova-ia/admin-core.js";
const $ = (selector) => document.querySelector(selector);
const login = $("#adminLogin");
const menu = $("#adminMenu");
const status = $("#adminStatus");
function setStatus(message){ if(status) status.textContent=String(message||""); }
async function refreshAccess(){
 login.hidden=true; menu.hidden=true; setStatus("Verificando autorización…");
 try{
  const {data,error}=await supabase.auth.getUser();
  if(error||!data?.user){login.hidden=false;setStatus("Inicia sesión con la cuenta Google autorizada.");return;}
  if(data.user.id!==ADMIN_UID){await supabase.auth.signOut();login.hidden=false;setStatus("Acceso denegado: cuenta no autorizada.");return;}
  menu.hidden=false;$("#adminAccount").textContent="Sesión autorizada: "+(data.user.email||"propietario");setStatus("Acceso autorizado.");
 }catch(error){login.hidden=false;setStatus("No se pudo verificar la sesión: "+(error?.message||"error"));}
}
$("#adminLoginButton").addEventListener("click",async()=>{
 const button=$("#adminLoginButton");button.disabled=true;setStatus("Conectando con Google…");
 try{const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.href.split("#")[0]}});if(error)throw error;}
 catch(error){setStatus("No se pudo iniciar sesión: "+(error?.message||"error"));button.disabled=false;}
});
$("#adminLogoutButton").addEventListener("click",async()=>{
 const button=$("#adminLogoutButton");button.disabled=true;
 try{const {error}=await supabase.auth.signOut();if(error)throw error;window.location.reload();}
 catch(error){setStatus("No se pudo cerrar sesión: "+(error?.message||"error"));button.disabled=false;}
});
supabase.auth.onAuthStateChange(()=>{void refreshAccess();});
void refreshAccess();
