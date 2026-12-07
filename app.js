import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { NOVA_CONFIG } from "./config.js";

const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const ar = document.documentElement.lang !== "en";
let supabase = null, session = null, profile = null, lang = "ar", busy = false;
const labels = new Map($$("[data-i18n]").map(el => [el, el.textContent]));
const toast = (m) => { const t=$("#toast"); if(!t) return; t.textContent=m; t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),2800); };
const tr = (a,e) => lang==="ar" ? a : e;

function setLang(next) {
  lang=next; document.documentElement.lang=next; document.documentElement.dir=next==="ar"?"rtl":"ltr";
  $("#langBtn").textContent=next==="ar"?"EN":"عربي";
  $$("[data-i18n]").forEach(el=>{ const k=el.dataset.i18n; if(next==="ar"&&labels.has(el)) el.textContent=labels.get(el); });
  $("#imagePrompt").placeholder=tr("مثال: إعلان سينمائي لمنتج فاخر بإضاءة احترافية...","Example: A cinematic luxury product advertisement with studio lighting...");
  $("#videoPrompt").placeholder=tr("مثال: لقطة سينمائية لمدينة مستقبلية وقت الغروب...","Example: A cinematic shot of a futuristic city at sunset...");
}
function go(page) {
  $$(".page").forEach(p=>p.classList.toggle("active",p.id==="page-"+page));
  $$(".nav-item").forEach(n=>n.classList.toggle("active",n.dataset.page===page));
  const active=$(`[data-page="${page}"]`); if($("#pageTitle")) $("#pageTitle").textContent=active?active.innerText.trim():page;
  $("#sidebar")?.classList.remove("open"); window.scrollTo({top:0,behavior:"smooth"});
}
document.addEventListener("click",e=>{const p=e.target.closest("[data-page]");if(p){e.preventDefault();go(p.dataset.page)}});
$("#menuBtn")?.addEventListener("click",()=>$("#sidebar")?.classList.toggle("open"));
$("#langBtn")?.addEventListener("click",()=>setLang(lang==="ar"?"en":"ar"));

function addAuthUI() {
  const bar=document.createElement("div"); bar.className="nova-authbar";
  bar.innerHTML=`<span id="nova-user-state">${tr("غير مسجل الدخول","Not signed in")}</span><button id="nova-auth-open">${tr("دخول / حساب جديد","Sign in / Create account")}</button><button id="nova-logout" hidden>${tr("خروج","Sign out")}</button><a id="nova-admin-link" href="./admin.html" hidden>${tr("إدارة الموقع","Admin")}</a>`;
  $(".top-actions")?.prepend(bar);
  const style=document.createElement("style"); style.textContent=`
  .nova-authbar{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:11px}
  .nova-authbar button,.nova-authbar a{border:1px solid #34415c;background:#18243a;color:#fff;padding:8px 10px;border-radius:9px;text-decoration:none;cursor:pointer}
  .nova-authbar #nova-auth-open{background:linear-gradient(110deg,#795bdf,#368fac);border:0}
  .nova-auth-modal{position:fixed;inset:0;background:#030713d9;z-index:50;display:grid;place-items:center;padding:18px}
  .nova-auth-box{width:min(440px,100%);background:#111b2d;border:1px solid #34415c;border-radius:18px;padding:22px;color:#fff;box-shadow:0 20px 70px #0009}
  .nova-auth-box h2{margin:0 0 8px}.nova-auth-box p{color:#aab5c8;font-size:13px;line-height:1.7}
  .nova-auth-box label{display:block;margin:12px 0 6px}.nova-auth-box input{width:100%;padding:12px;border-radius:9px;border:1px solid #35435d;background:#0b1322;color:#fff}
  .nova-auth-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.nova-auth-actions button{padding:11px 14px;border-radius:9px;border:0;cursor:pointer}
  .nova-auth-actions .primary{background:#8b6cff;color:white}.nova-auth-actions .secondary{background:#26334a;color:white}
  .nova-auth-close{float:left;background:none;color:#fff;border:0;font-size:22px;cursor:pointer}
  @media(max-width:700px){.nova-authbar{max-width:160px}.nova-authbar #nova-user-state{display:none}}
  `;
  document.head.append(style);
  const modal=document.createElement("div"); modal.className="nova-auth-modal"; modal.hidden=true;
  modal.innerHTML=`<div class="nova-auth-box" role="dialog" aria-modal="true">
    <button class="nova-auth-close" id="nova-auth-close" aria-label="Close">×</button>
    <h2>NOVA AI</h2><p>${tr("سجّل الدخول لحفظ أعمالك ورصيدك ومزامنة حسابك.","Sign in to save creations, points and sync your account.")}</p>
    <label>${tr("البريد الإلكتروني","Email")}</label><input id="nova-email" type="email" autocomplete="email" placeholder="you@example.com">
    <label>${tr("كلمة المرور","Password")}</label><input id="nova-password" type="password" autocomplete="current-password" minlength="8" placeholder="••••••••">
    <div class="nova-auth-actions"><button class="primary" id="nova-signin">${tr("تسجيل الدخول","Sign in")}</button><button class="secondary" id="nova-signup">${tr("إنشاء حساب","Create account")}</button><button class="secondary" id="nova-reset">${tr("نسيت كلمة المرور","Forgot password")}</button></div>
    <p id="nova-auth-message" aria-live="polite"></p>
  </div>`;
  document.body.append(modal);
  $("#nova-auth-open").onclick=()=>modal.hidden=false;
  $("#nova-auth-close").onclick=()=>modal.hidden=true;
  modal.addEventListener("click",e=>{if(e.target===modal)modal.hidden=true});
  const message=m=>$("#nova-auth-message").textContent=m;
  $("#nova-signin").onclick=async()=>{if(!supabase)return; const {error}=await supabase.auth.signInWithPassword({email:$("#nova-email").value.trim(),password:$("#nova-password").value}); message(error?.message||tr("تم تسجيل الدخول","Signed in"));};
  $("#nova-signup").onclick=async()=>{if(!supabase)return; const {error}=await supabase.auth.signUp({email:$("#nova-email").value.trim(),password:$("#nova-password").value,options:{emailRedirectTo:location.origin}}); message(error?.message||tr("افحص بريدك لتأكيد الحساب إذا كان تأكيد البريد مفعلاً.","Check your email to confirm your account if email confirmation is enabled."));};
  $("#nova-reset").onclick=async()=>{if(!supabase)return; const {error}=await supabase.auth.resetPasswordForEmail($("#nova-email").value.trim(),{redirectTo:location.origin}); message(error?.message||tr("إذا كان البريد مسجلاً فستصلك رسالة استعادة.","If the email exists, a recovery link will be sent."));};
  $("#nova-logout").onclick=()=>supabase?.auth.signOut();
}
async function loadProfile() {
  if(!session){profile=null;renderAccount();return;}
  const {data,error}=await supabase.from("profiles").select("id,email,display_name,points,role,created_at").eq("id",session.user.id).single();
  if(error){console.error(error);toast(tr("تعذر تحميل الحساب. تحقق من إعداد قاعدة البيانات.","Could not load profile. Check database setup."));return;}
  profile=data; renderAccount();
}
function renderAccount(){
  $("#nova-user-state").textContent=session?(profile?.email||session.user.email):tr("غير مسجل الدخول","Not signed in");
  $("#nova-auth-open").hidden=!!session; $("#nova-logout").hidden=!session;
  $("#nova-admin-link").hidden=profile?.role!=="admin";
  if(profile){updatePoints(profile.points);const name=profile.display_name||profile.email||"NOVA";$$(".profile-panel h2").forEach(x=>x.textContent=name);$$(".profile-panel p").forEach(x=>x.textContent=profile.email||"");}
  else {updatePoints(0);}
}
function updatePoints(n){["#pointsTop","#balanceStat","#rewardBalance"].forEach(s=>{const el=$(s);if(el)el.textContent=Number(n||0).toLocaleString()});}
async function invokeGenerate(kind,prompt,options={}){
  if(!session){toast(tr("سجّل الدخول أولاً.","Please sign in first."));$("#nova-auth-open").click();return;}
  if(busy)return; busy=true;
  const button=kind==="image"?"#imageGenerate":"#videoGenerate"; const b=$(button); if(b){b.disabled=true;b.dataset.old=b.textContent;b.textContent=tr("جارٍ الإرسال...","Submitting...");}
  try{
    const {data,error}=await supabase.functions.invoke("nova-generate",{body:{kind,prompt,options}});
    if(error)throw error;
    toast(tr("تم إرسال طلب التوليد. ستظهر النتيجة في المعرض عند اكتمال الربط.","Generation request submitted. Check the gallery when processing completes." ));
    if(data?.message)toast(data.message);
    await loadProfile();
  }catch(e){console.error(e);toast(e.message||tr("تعذر تنفيذ الطلب.","Could not submit request."));}
  finally{busy=false;if(b){b.disabled=false;b.textContent=b.dataset.old||tr("إنشاء","Generate");}}
}
async function init(){
  addAuthUI();
  const configured=NOVA_CONFIG.SUPABASE_URL.startsWith("https://")&&!NOVA_CONFIG.SUPABASE_URL.includes("YOUR_PROJECT")&&NOVA_CONFIG.SUPABASE_ANON_KEY.length>20&&!NOVA_CONFIG.SUPABASE_ANON_KEY.includes("YOUR_");
  if(!configured){toast(tr("أكمل بيانات Supabase في config.js أولاً.","Add Supabase credentials in config.js first."));return;}
  supabase=createClient(NOVA_CONFIG.SUPABASE_URL,NOVA_CONFIG.SUPABASE_ANON_KEY);
  const {data}=await supabase.auth.getSession(); session=data.session; await loadProfile();
  supabase.auth.onAuthStateChange(async(_event,s)=>{session=s; await loadProfile();});
  $("#imageGenerate").onclick=()=>{const prompt=$("#imagePrompt").value.trim();if(!prompt){toast(tr("اكتب وصف الصورة أولاً.","Enter an image prompt first."));return;}invokeGenerate("image",prompt,{style:$("#imageStyle")?.value||"realistic",ratio:$("#imageRatio")?.value||"1:1"});};
  $("#videoGenerate").onclick=()=>{const prompt=$("#videoPrompt").value.trim();if(!prompt){toast(tr("اكتب وصف الفيديو أولاً.","Enter a video prompt first."));return;}invokeGenerate("video",prompt,{duration:$("#videoDuration")?.value||"5",format:$("#videoFormat")?.value||"9:16"});};
  $("#adBtn").onclick=()=>toast(tr("نظام الإعلانات المكافئة يحتاج مزود إعلانات معتمد قبل منح النقاط.","Rewarded ads require an approved ad provider before credits can be awarded."));
}
init();
