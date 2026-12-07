import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import {NOVA_CONFIG} from "./config.js";
const $=s=>document.querySelector(s);let sb;
function say(s){$("#msg").textContent=s}
async function boot(){
 if(NOVA_CONFIG.SUPABASE_URL.includes("YOUR_PROJECT")||NOVA_CONFIG.SUPABASE_ANON_KEY.includes("YOUR_")){say("أكمل config.js أولاً.");return;}
 sb=createClient(NOVA_CONFIG.SUPABASE_URL,NOVA_CONFIG.SUPABASE_ANON_KEY);
 const {data:{session}}=await sb.auth.getSession();if(session)await show();
 $("#signin").onclick=async()=>{const {error}=await sb.auth.signInWithPassword({email:$("#email").value,password:$("#password").value});if(error)say(error.message);else await show();};
 $("#logout").onclick=async()=>{await sb.auth.signOut();location.reload()};
 $("#adjust").onclick=async()=>{const {data,error}=await sb.rpc("nova_admin_adjust_points",{target_user:$("#uid").value.trim(),delta:Number($("#delta").value),note:$("#reason").value.trim()});$("#adjustmsg").textContent=error?.message||`تم تحديث الرصيد إلى ${data}`;if(!error)await show();};
}
async function show(){
 const {data:overview,error}=await sb.rpc("nova_admin_overview");
 if(error){say("هذا الحساب ليس Admin أو لم تُنفذ SQL: "+error.message);return;}
 $("#login").hidden=true;$("#panel").hidden=false;
 $("#users").textContent=overview.users;$("#points").textContent=overview.points_issued;$("#gens").textContent=overview.generations;$("#fails").textContent=overview.failed_generations;
 const {data,error:listErr}=await sb.from("profiles").select("id,email,display_name,role,points,created_at").order("created_at",{ascending:false}).limit(100);
 if(listErr){$("#users-list").textContent=listErr.message;return;}
 $("#users-list").innerHTML=data.map(u=>`<div class="row"><span>${esc(u.display_name||u.email||"—")}</span><span>${u.points}</span><span>${esc(u.role)}<br><small>${u.id}</small></span></div>`).join("");
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
boot();
