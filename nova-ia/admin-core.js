import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Clave publishable de Supabase: nunca es una clave de servicio.
export const SUPABASE_URL = "https://suirbghmnuxixktzkrze.supabase.co";
export const SUPABASE_KEY = "sb_publishable_1ZmYJ5J-A8hGDIcUIOiY3g_dYOKdnIp";
// La API vuelve a comprobar la identidad del propietario; este control solo oculta la interfaz.
export const ADMIN_UID = "e2b76b60-09b4-4e01-a93f-00c9bd7e257e";
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" } });
export function say(message) { const element = document.querySelector("#message"); if (element) element.textContent = String(message ?? ""); }
export function setupAuth() {
 const loginButton=document.querySelector("#loginBtn"), logoutButton=document.querySelector("#logoutBtn");
 if(loginButton&&!loginButton.dataset.authBound){loginButton.dataset.authBound="true";loginButton.addEventListener("click",async()=>{loginButton.disabled=true;say("Conectando con Google…");try{const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.href.split("#")[0]}});if(error)throw error;}catch(error){say("No se pudo iniciar sesión: "+(error?.message||"error"));loginButton.disabled=false;}});}
 if(logoutButton&&!logoutButton.dataset.authBound){logoutButton.dataset.authBound="true";logoutButton.addEventListener("click",async()=>{logoutButton.disabled=true;try{const {error}=await supabase.auth.signOut();if(error)throw error;window.location.href=window.location.pathname;}catch(error){say("No se pudo cerrar la sesión: "+(error?.message||"error"));logoutButton.disabled=false;}});}
}
export async function guardPage(){const login=document.querySelector("#login"),panel=document.querySelector("#panel");login?.classList.add("hidden");panel?.classList.add("hidden");say("Verificando autorización…");try{const {data,error}=await supabase.auth.getUser();if(error||!data?.user){login?.classList.remove("hidden");say("Inicia sesión con la cuenta Google autorizada.");return false;}if(data.user.id!==ADMIN_UID){await supabase.auth.signOut();login?.classList.remove("hidden");say("Acceso denegado: esta cuenta no está autorizada.");return false;}panel?.classList.remove("hidden");const account=document.querySelector("#account");if(account)account.textContent="Sesión autorizada: "+(data.user.email||"propietario");say("Acceso autorizado.");return true;}catch(error){login?.classList.remove("hidden");say("No se pudo verificar la autorización. Comprueba la conexión.");return false;}}
