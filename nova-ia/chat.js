import { supabase, ADMIN_UID } from "./admin-core.js";
const API="https://nova-ia-api-production.up.railway.app";
const $=(s)=>document.querySelector(s);
const login=$("#chatLogin"),app=$("#chatApp"),status=$("#chatStatus"),log=$("#chatLog"),form=$("#chatForm"),input=$("#chatInput"),send=$("#chatSend");
let conversationId="web-"+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36));
const history=[];
function say(message){status.textContent=String(message||"");}
function bubble(role,message){const node=document.createElement("div");node.className="chat-message "+role;node.textContent=message;log.append(node);log.scrollTop=log.scrollHeight;return node;}
async function access(){
 login.hidden=true;app.hidden=true;say("Verificando sesión…");
 try{const {data,error}=await supabase.auth.getUser();if(error||!data?.user){login.hidden=false;say("Inicia sesión para abrir el chat.");return;}
 if(data.user.id!==ADMIN_UID){await supabase.auth.signOut();login.hidden=false;say("Esta versión web del chat está limitada a la cuenta propietaria autorizada.");return;}
 app.hidden=false;$("#chatAccount").textContent="Conectado como "+(data.user.email||"propietario");say("NOVA IA está lista.");}
 catch(error){login.hidden=false;say("No se pudo verificar la sesión: "+(error?.message||"error"));}
}
$("#chatLoginButton").addEventListener("click",async()=>{const b=$("#chatLoginButton");b.disabled=true;say("Conectando con Google…");try{const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.href.split("#")[0]}});if(error)throw error;}catch(error){say("Error de inicio de sesión: "+(error?.message||"error"));b.disabled=false;}});
$("#chatLogoutButton").addEventListener("click",async()=>{const {error}=await supabase.auth.signOut();if(error)say(error.message);else{history.length=0;log.replaceChildren();login.hidden=false;app.hidden=true;say("Sesión cerrada.");}});
form.addEventListener("submit",async(event)=>{
 event.preventDefault();const message=input.value.trim();if(!message)return;
 const {data,error:sessionError}=await supabase.auth.getSession();const token=data?.session?.access_token;
 if(sessionError||!token){say("La sesión expiró. Vuelve a iniciar sesión.");return;}
 bubble("user",message);history.push({role:"user",content:message});input.value="";input.disabled=true;send.disabled=true;say("NOVA IA está pensando…");
 const pending=bubble("assistant","…");
 try{
  const response=await fetch(API+"/v1/chat",{method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({conversation_id:conversationId,message,provider:"native",context_messages:history.slice(-20),persist_history:true})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.detail||result.error||("La API respondió HTTP "+response.status));
  pending.textContent=String(result.answer||"NOVA IA no devolvió texto.");history.push({role:"assistant",content:pending.textContent});conversationId=result.conversation_id||conversationId;say("Respuesta recibida.");
 }catch(error){pending.remove();say("No se pudo completar el mensaje: "+(error?.message||"error"));history.pop();}
 finally{input.disabled=false;send.disabled=false;input.focus();}
});
supabase.auth.onAuthStateChange(()=>{void access();});
void access();
