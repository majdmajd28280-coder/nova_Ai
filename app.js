import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { NOVA_CONFIG } from "./config.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
let supabase = null, session = null, profile = null, lang = "ar", busy = false;
const labels = new Map($$("[data-i18n]").map(el => [el, el.textContent]));
const toast = (m) => {
  const t = $("#toast");
  if (!t) return;
  t.textContent = m;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2800);
};
const tr = (a, e) => (lang === "ar" ? a : e);

function setLang(next) {
  lang = next;
  document.documentElement.lang = next;
  document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
  if ($("#langBtn")) $("#langBtn").textContent = next === "ar" ? "EN" : "عربي";
  $$("[data-i18n]").forEach(el => {
    if (next === "ar" && labels.has(el)) el.textContent = labels.get(el);
  });
  if ($("#imagePrompt")) {
    $("#imagePrompt").placeholder = tr(
      "مثال: إعلان سينمائي لمنتج فاخر بإضاءة احترافية...",
      "Example: A cinematic luxury product advertisement with studio lighting..."
    );
  }
  if ($("#videoPrompt")) {
    $("#videoPrompt").placeholder = tr(
      "مثال: لقطة سينمائية لمدينة مستقبلية وقت الغروب...",
      "Example: A cinematic shot of a futuristic city at sunset..."
    );
  }
}

function go(page) {
  $$(".page").forEach(p => p.classList.toggle("active", p.id === "page-" + page));
  $$(".nav-item").forEach(n => n.classList.toggle("active", n.dataset.page === page));
  const active = $(`[data-page="${page}"]`);
  if ($("#pageTitle")) $("#pageTitle").textContent = active ? active.innerText.trim() : page;
  $("#sidebar")?.classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.addEventListener("click", e => {
  const p = e.target.closest("[data-page]");
  if (p) {
    e.preventDefault();
    go(p.dataset.page);
  }
});
$("#menuBtn")?.addEventListener("click", () => $("#sidebar")?.classList.toggle("open"));
$("#langBtn")?.addEventListener("click", () => setLang(lang === "ar" ? "en" : "ar"));

async function signInWithGoogle() {
  if (!supabase) {
    toast(tr("تحقق من إعدادات Supabase في config.js أولاً.", "Check Supabase settings in config.js first."));
    return;
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: NOVA_CONFIG.REDIRECT_URL || "https://majdmajd28280-coder.github.io/nova_Ai/"
    }
  });
  if (error) {
    toast(error.message || tr("تعذر بدء تسجيل الدخول عبر Google.", "Could not start Google sign-in."));
  }
}

function addAuthUI() {
  const bar = document.createElement("div");
  bar.className = "nova-authbar";
  bar.innerHTML = `
    <span id="nova-user-state">${tr("غير مسجل الدخول", "Not signed in")}</span>
    <button id="nova-auth-open" type="button">${tr("دخول Google", "Sign in with Google")}</button>
    <button id="nova-logout" type="button" hidden>${tr("خروج", "Sign out")}</button>
    <a id="nova-admin-link" href="./admin.html" hidden>${tr("إدارة الموقع", "Admin")}</a>
  `;
  $(".top-actions")?.prepend(bar);

  const style = document.createElement("style");
  style.textContent = `
    .nova-authbar{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:11px}
    .nova-authbar button,.nova-authbar a{border:1px solid #34415c;background:#18243a;color:#fff;padding:8px 10px;border-radius:9px;text-decoration:none;cursor:pointer}
    .nova-authbar #nova-auth-open{background:linear-gradient(110deg,#795bdf,#368fac);border:0;font-weight:700}
    @media(max-width:700px){.nova-authbar{max-width:160px}.nova-authbar #nova-user-state{display:none}}
  `;
  document.head.append(style);

  $("#nova-auth-open").onclick = signInWithGoogle;
  $("#nova-logout").onclick = async () => {
    const { error } = await supabase?.auth.signOut();
    if (error) toast(error.message);
  };
}

async function loadProfile() {
  if (!session) {
    profile = null;
    renderAccount();
    return;
  }
  const { data, error } = await supabase
    .from("profiles")
    .select("id,email,display_name,points,role,created_at")
    .eq("id", session.user.id)
    .maybeSingle();

  if (error) {
    console.error(error);
  }
  profile = data || null;
  renderAccount();
}

function renderAccount() {
  const user = session?.user;
  const email = profile?.email || user?.email || "";
  const displayName =
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    (email ? email.split("@")[0] : "");

  if ($("#nova-user-state")) {
    $("#nova-user-state").textContent = user ? (email || displayName) : tr("غير مسجل الدخول", "Not signed in");
  }
  if ($("#nova-auth-open")) $("#nova-auth-open").hidden = !!user;
  if ($("#nova-logout")) $("#nova-logout").hidden = !user;
  if ($("#nova-admin-link")) $("#nova-admin-link").hidden = profile?.role !== "admin";

  if (user) {
    updatePoints(profile?.points ?? 250);
    $$(".profile-panel h2").forEach(x => { x.textContent = displayName || "NOVA User"; });
    $$(".profile-panel p").forEach(x => { x.textContent = email; });
  } else {
    updatePoints(0);
    $$(".profile-panel h2").forEach(x => { x.textContent = tr("مستخدم تجريبي", "Guest User"); });
    $$(".profile-panel p").forEach(x => { x.textContent = "guest@nova-ai.demo"; });
  }
}

function updatePoints(n) {
  ["#pointsTop", "#balanceStat", "#rewardBalance"].forEach(s => {
    const el = $(s);
    if (el) el.textContent = Number(n || 0).toLocaleString();
  });
}

async function invokeGenerate(kind, prompt, options = {}) {
  if (!session) {
    toast(tr("سجّل الدخول بحساب Google أولاً.", "Please sign in with Google first."));
    await signInWithGoogle();
    return;
  }
  if (busy) return;
  busy = true;
  const button = kind === "image" ? "#imageGenerate" : "#videoGenerate";
  const b = $(button);
  if (b) {
    b.disabled = true;
    b.dataset.old = b.textContent;
    b.textContent = tr("جارٍ الإرسال...", "Submitting...");
  }
  try {
    const { data, error } = await supabase.functions.invoke("nova-generate", {
      body: { kind, prompt, options }
    });
    if (error) throw error;
    toast(tr("تم إرسال طلب التوليد.", "Generation request submitted."));
    if (data?.message) toast(data.message);
    await loadProfile();
  } catch (e) {
    console.error(e);
    toast(e.message || tr("تعذر تنفيذ الطلب.", "Could not submit request."));
  } finally {
    busy = false;
    if (b) {
      b.disabled = false;
      b.textContent = b.dataset.old || tr("إنشاء", "Generate");
    }
  }
}

async function init() {
  addAuthUI();
  const configured =
    NOVA_CONFIG?.SUPABASE_URL?.startsWith("https://") &&
    !NOVA_CONFIG.SUPABASE_URL.includes("YOUR_PROJECT") &&
    NOVA_CONFIG?.SUPABASE_ANON_KEY?.length > 15;

  if (!configured) {
    toast(tr("أكمل بيانات Supabase في config.js أولاً.", "Add Supabase credentials in config.js first."));
    return;
  }

  supabase = createClient(NOVA_CONFIG.SUPABASE_URL, NOVA_CONFIG.SUPABASE_ANON_KEY);
  const { data } = await supabase.auth.getSession();
  session = data.session;
  await loadProfile();

  supabase.auth.onAuthStateChange(async (_event, s) => {
    session = s;
    await loadProfile();
  });

  if ($("#imageGenerate")) {
    $("#imageGenerate").onclick = () => {
      const prompt = $("#imagePrompt")?.value.trim();
      if (!prompt) {
        toast(tr("اكتب وصف الصورة أولاً.", "Enter an image prompt first."));
        return;
      }
      invokeGenerate("image", prompt, {
        style: $("#imageStyle")?.value || "realistic",
        ratio: $("#imageRatio")?.value || "1:1"
      });
    };
  }

  if ($("#videoGenerate")) {
    $("#videoGenerate").onclick = () => {
      const prompt = $("#videoPrompt")?.value.trim();
      if (!prompt) {
        toast(tr("اكتب وصف الفيديو أولاً.", "Enter a video prompt first."));
        return;
      }
      invokeGenerate("video", prompt, {
        duration: $("#videoDuration")?.value || "5",
        format: $("#videoFormat")?.value || "9:16"
      });
    };
  }

  if ($("#adBtn")) {
    $("#adBtn").onclick = () =>
      toast(tr("نظام الإعلانات المكافئة يحتاج مزود إعلانات معتمد قبل منح النقاط.", "Rewarded ads require an approved ad provider before credits can be awarded."));
  }
}

init();
