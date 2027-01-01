import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signInWithCredential,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  onAuthStateChanged, signOut, setPersistence, browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc,
  collection, collectionGroup, query, where, orderBy, limit, onSnapshot, getDocs,
  startAt, endAt, serverTimestamp, increment, arrayUnion, arrayRemove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* ================= config ================= */
const firebaseConfig = {
  apiKey: "AIzaSyAHJt6Y1360qzpkWHYW0ruZQcX11oJ_XB8",
  authDomain: "tamreed-afandy.firebaseapp.com",
  projectId: "tamreed-afandy",
  storageBucket: "tamreed-afandy.firebasestorage.app",
  messagingSenderId: "306342846908",
  appId: "1:306342846908:web:bed46a253851b8f3c8cbb9"
};
const ADMIN_EMAIL = "ahmedshafaay37@gmail.com";
const GSI_CLIENT_ID = "306342846908-0gs344e30udej78qr35ejjt2mpmjuibh.apps.googleusercontent.com";
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
let authErrorCode = null;
(async () => {
  try { await setPersistence(auth, browserLocalPersistence); } catch (_) {}
  let t = 0;
  try { t = Number(localStorage.getItem("authAttempt") || 0); } catch (_) {}
  try {
    const res = await getRedirectResult(auth);
    if (!res && t && Date.now() - t < 300000) authErrorCode = "returned-no-session";
  } catch (err) {
    authErrorCode = (err && err.code) ? err.code : "redirect-error";
  }
  try { localStorage.removeItem("authAttempt"); } catch (_) {}
  if (authErrorCode && !state.user) renderAuth();
})();

/* ================= helpers ================= */
const appEl = document.getElementById("app");
const toastEl = document.getElementById("toast");
const modalEl = document.getElementById("modal");
const ROLE = { student: "طالب تمريض", nurse: "ممرض/ممرضة", graduate: "خريج", teacher: "مدرس" };
const state = { user: null, me: null, unsubs: [], draftImage: null, photoDraft: null, postImage: null, editing: null };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = (s, n) => String(s ?? "").trim().slice(0, n);

function timeAgo(ts) {
  if (!ts) return "الآن";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "الآن";
  if (s < 3600) return `قبل ${Math.floor(s / 60)} دقيقة`;
  if (s < 86400) return `قبل ${Math.floor(s / 3600)} ساعة`;
  if (s < 604800) return `قبل ${Math.floor(s / 86400)} يوم`;
  return d.toLocaleDateString("ar-EG", { day: "numeric", month: "short" });
}
function clock(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
}
function initials(name) {
  const p = String(name || "؟").trim().split(/\s+/);
  return esc((p[0]?.[0] || "؟") + (p[1]?.[0] || ""));
}
function avatar(user, size = 44, cls = "") {
  const style = `width:${size}px;height:${size}px;font-size:${Math.round(size / 2.9)}px`;
  if (user && user.photo) return `<div class="avatar ${cls}" style="${style}"><img src="${user.photo}" alt=""></div>`;
  return `<div class="avatar ${cls}" style="${style}">${initials(user && user.name)}</div>`;
}
function toast(msg, ms = 2600) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (toastEl.hidden = true), ms);
}
function openSheet(html) { modalEl.innerHTML = `<div class="sheet">${html}</div>`; modalEl.hidden = false; }
function closeSheet() { modalEl.hidden = true; modalEl.innerHTML = ""; }
modalEl.addEventListener("click", (e) => { if (e.target === modalEl || e.target.closest("[data-action='close-modal']")) closeSheet(); });
const stopUnsubs = () => { state.unsubs.forEach((u) => { try { u(); } catch (_) {} }); state.unsubs = []; };

async function compressImage(file, maxDim = 1280, quality = 0.72) {
  const bmp = await createImageBitmap(file);
  let w = bmp.width, h = bmp.height;
  const k = Math.min(1, maxDim / Math.max(w, h));
  w = Math.round(w * k); h = Math.round(h * k);
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  cv.getContext("2d").drawImage(bmp, 0, 0, w, h);
  let q = quality, url = cv.toDataURL("image/jpeg", q);
  while (url.length > 480000 && q > 0.32) { q -= 0.1; url = cv.toDataURL("image/jpeg", q); }
  return url;
}

/* ================= shell ================= */
function shell(inner, tab) {
  const t = (key, label, icon) =>
    `<a href="#/${key}" class="tablink"><button class="${tab === key ? "on" : ""}">${icon}<span>${label}</span></button></a>`;
  return `<div class="shell">
    <header class="top">
      <div class="brand"><div class="brandmark">${ICON.pulse}</div><div><b>تمريض افندي</b><span>مجتمع التمريض</span></div></div>
      <a href="#/me"><button class="iconbtn">${avatar(state.me, 32)}</button></a>
    </header>
    <main class="wrap">${inner}</main>
    <nav class="tabbar">
      ${t("feed", "الرئيسية", ICON.home)}
      ${t("members", "الأعضاء", ICON.users)}
      ${t("chats", "الرسائل", ICON.chat)}
      ${t("me", "حسابي", ICON.user)}
    </nav>
  </div>`;
}

const ICON = {
  pulse: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h3l2-5 3.5 10L15 9l2 3h4"/></svg>`,
  home: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>`,
  users: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5"/><path d="M17 11a3 3 0 1 0-1.6-5.5"/><path d="M18 20c0-2.4-.8-4-2-5"/></svg>`,
  chat: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H8l-5 3 1.4-4.6A8 8 0 1 1 21 12z"/></svg>`,
  user: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6"/></svg>`,
  heart: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-9.3A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7 3.3C19 15.6 12 20 12 20z"/></svg>`,
  heartFill: `<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.4-7-9.3A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7 3.3C19 15.6 12 20 12 20z"/></svg>`,
  comment: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a7.5 7.5 0 0 1-7.5 7.5H9l-5 3 1.3-4.3A7.5 7.5 0 1 1 20 12z"/></svg>`,
  image: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 18 5-5 4 3.5L16 13l4 4"/></svg>`,
  send: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12 16-8-6 8 6 8z"/></svg>`,
  trash: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>`,
  shield: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6z"/></svg>`,
  back: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m14 6-6 6 6 6"/></svg>`,
  google: `<svg width="19" height="19" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.2 17.6 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-2.8-.4-4.1H24v8.4h12.6c-.3 2.1-1.7 5.2-4.8 7.3l7.5 5.8c4.4-4.1 6.8-10.1 6.8-17.4z"/><path fill="#FBBC05" d="M10.4 28.7A14.6 14.6 0 0 1 9.6 24c0-1.6.3-3.2.8-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8z"/><path fill="#34A853" d="M24 48c6.2 0 11.5-2 15.3-5.6l-7.5-5.8c-2 1.4-4.7 2.4-7.8 2.4-6.4 0-11.7-3.7-13.6-8.9l-7.8 6.1C6.5 42.6 14.6 48 24 48z"/></svg>`
};

/* ---------- email + password path (works without cookies, popups or redirects) ---------- */
let emailMode = "signin";
const AUTH_ERR = {
  "auth/invalid-email": "الإيميل مش مظبوط.",
  "auth/missing-password": "اكتب الباسورد.",
  "auth/weak-password": "الباسورد لازم 6 حروف أو أرقام على الأقل.",
  "auth/email-already-in-use": "الإيميل ده متسجل قبل كده. جرّب تدخل بيه.",
  "auth/wrong-password": "الباسورد غلط.",
  "auth/invalid-credential": "الإيميل أو الباسورد غلط.",
  "auth/user-not-found": "مفيش حساب بالإيميل ده. اعمل حساب جديد.",
  "auth/too-many-requests": "محاولات كتير. استنى دقيقة وجرّب تاني.",
  "auth/network-request-failed": "النت واقع. جرّب تاني.",
  "auth/operation-not-allowed": "الدخول بالإيميل مش مفعّل في المشروع.",
  "auth/unauthorized-domain": "الدومين ده مش مسموح في إعدادات Firebase.",
  "auth/internal-error": "مشكلة مؤقتة في السيرفر. جرّب تاني."
};
function setAuthMsg(t) {
  const el = document.getElementById("authMsg");
  if (el) el.textContent = t;
}
async function submitEmail(e) {
  if (e) e.preventDefault();
  const em = (document.getElementById("authEmail") || {}).value || "";
  const pw = (document.getElementById("authPass") || {}).value || "";
  const btn = document.getElementById("authSubmit");
  if (!em.trim() || !pw) { setAuthMsg("اكتب الإيميل والباسورد."); return; }
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>'; }
  try {
    if (emailMode === "signup") await createUserWithEmailAndPassword(auth, em.trim(), pw);
    else await signInWithEmailAndPassword(auth, em.trim(), pw);
  } catch (err) {
    const code = (err && err.code) ? err.code : "unknown";
    setAuthMsg((AUTH_ERR[code] || "مش قادر أدخّلك.") + " (" + code + ")");
    if (btn) { btn.disabled = false; btn.textContent = emailMode === "signup" ? "إنشاء حساب جديد" : "الدخول بالإيميل والباسورد"; }
  }
}

function isInAppBrowser() {
  const ua = navigator.userAgent || "";
  if (/(FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|LinkedInApp|WhatsApp|MicroMessenger|Snapchat)/i.test(ua)) return true;
  return /Android/i.test(ua) && /;\s*wv[);]/i.test(ua);
}
function inAppNotice() {
  if (!isInAppBrowser()) return "";
  return `<div class="card" style="margin-top:6px;padding:14px;text-align:center;max-width:330px">
    <p style="margin:0 0 10px;font-size:13px;line-height:1.8;color:#0F3D3E">جوه متصفح تطبيق؟ دخول جوجل ممكن يتقفل هنا. استخدم الإيميل والباسورد فوق، أو افتح الصفحة في كروم:</p>
    <a class="btn primary" style="display:inline-flex;background:#0F3D3E;color:#fff;padding:11px 20px;font-size:14px;text-decoration:none" href="intent://tamreed-afandy.firebaseapp.com/#Intent;scheme=https;package=com.android.chrome;end">افتح في كروم</a>
  </div>`;
}

/* ================= auth screens ================= */
function renderAuth(msg) {
  stopUnsubs();
  const signup = emailMode === "signup";
  appEl.innerHTML = `<div class="auth">
    <div class="authmark">${ICON.pulse}</div>
    <h1>تمريض افندي</h1>
    <p>مجتمع واحد للتمريض: شارك، عرّف نفسك، وابدأ دردشة بطلب موافقة — باحترام وخصوصية.</p>
    <div id="gsiSlot" class="gsi-slot"></div>
    <button class="btn primary" id="fallbackBtn" data-action="signin" style="display:none">${ICON.google} الدخول بحساب جوجل</button>
    <div class="authdiv"><span>أو</span></div>
    <form class="authform" id="authForm">
      <input id="authEmail" type="email" inputmode="email" autocomplete="username" placeholder="الإيميل" required>
      <input id="authPass" type="password" autocomplete="${signup ? "new-password" : "current-password"}" placeholder="الباسورد (6 حروف على الأقل)" required>
      <button class="btn primary block" id="authSubmit" type="submit">${signup ? "إنشاء حساب جديد" : "الدخول بالإيميل والباسورد"}</button>
      <button class="btn ghost block" type="button" data-action="toggle-email-mode">${signup ? "عندي حساب بالفعل — دخول" : "معنديش حساب — إنشاء حساب"}</button>
    </form>
    <p class="authmsg" id="authMsg">${esc(msg || (authErrorCode ? "تعذّر تسجيل الدخول (" + authErrorCode + "). جرّب تاني أو استخدم الإيميل." : ""))}</p>
    ${inAppNotice()}
  </div>`;
  mountGSI();
  const f = document.getElementById("authForm");
  if (f) f.addEventListener("submit", submitEmail);
}

/* ---------- Google Identity Services (no popup, no third-party storage) ---------- */
let gsiReady = false;
function mountGSI(tries = 0) {
  const slot = document.getElementById("gsiSlot");
  const fallback = document.getElementById("fallbackBtn");
  if (!slot) return;
  if (!(window.google && google.accounts && google.accounts.id)) {
    if (tries < 20) return setTimeout(() => mountGSI(tries + 1), 300);
    if (fallback) fallback.style.display = "inline-flex";
    return;
  }
  try {
    if (!gsiReady) {
      google.accounts.id.initialize({
        client_id: GSI_CLIENT_ID,
        auto_select: false,
        cancel_on_tap_outside: true,
        callback: async (resp) => {
          try {
            await signInWithCredential(auth, GoogleAuthProvider.credential(resp.credential));
          } catch (err) {
            authErrorCode = (err && err.code) ? err.code : "gsi-credential";
            renderAuth();
          }
        }
      });
      gsiReady = true;
    }
    slot.innerHTML = "";
    google.accounts.id.renderButton(slot, {
      type: "standard", theme: "filled_black", size: "large",
      text: "continue_with", shape: "pill", locale: "ar", width: 300
    });
    if (fallback) fallback.style.display = "inline-flex";
  } catch (err) {
    authErrorCode = "gsi-init";
    if (fallback) fallback.style.display = "inline-flex";
  }
}

function renderPending() {
  stopUnsubs();
  appEl.innerHTML = `<div class="auth"><div class="authmark">${ICON.shield}</div>
    <h1>طلبك تحت المراجعة</h1>
    <p>حسابك اتسجل، ومحتاج موافقة الإدارة قبل ما تشوف المنصة أو تشارك فيها. هتقدر تدخل أول ما يتم القبول.</p>
    <button class="btn ghost" data-action="signout">تسجيل الخروج</button></div>`;
}

function renderRejected() {
  stopUnsubs();
  appEl.innerHTML = `<div class="auth"><div class="authmark">${ICON.shield}</div>
    <h1>طلب الانضمام اترفض</h1>
    <p>لو ده حصل بالغلط، كلّم إدارة المنصة.</p>
    <button class="btn ghost" data-action="signout">تسجيل الخروج</button></div>`;
}

function renderBanned() {
  stopUnsubs();
  appEl.innerHTML = `<div class="auth"><div class="authmark">${ICON.shield}</div>
    <h1>الحساب موقوف</h1>
    <p>حسابك متوقف من إدارة المنصة. لو في حاجة غلط كلّم الإدارة.</p>
    <button class="btn primary" data-action="signout">تسجيل الخروج</button></div>`;
}

/* ================= onboarding / profile edit ================= */
function profileForm(p) {
  const val = p || { name: "", role: "student", place: "", bio: "", photo: "" };
  const photo = state.photoDraft !== null ? state.photoDraft : val.photo || "";
  return `<div class="card" style="padding:16px">
    <h2 style="margin:0 0 4px;font-size:19px">${p ? "تعديل البروفايل" : "كمّل بروفايلك"}</h2>
    <p class="tiny muted" style="margin:0 0 16px">البروفايل بيظهر لأي حد بيحاول يكلمك، فخليه واضح.</p>
    <div class="avatar-edit">
      ${photo ? `<div class="avatar" style="width:72px;height:72px"><img src="${photo}" alt=""></div>` : `<div class="avatar" style="width:72px;height:72px;font-size:24px">${initials(val.name || (state.user && state.user.displayName))}</div>`}
      <div style="display:flex;flex-direction:column;gap:6px">
        <button class="btn ghost sm" data-action="pick-photo">تغيير الصورة</button>
        ${photo ? `<button class="btn sm" style="color:#B4413A" data-action="clear-photo">مسح الصورة</button>` : ""}
      </div>
      <input id="photoInput" type="file" accept="image/*" hidden>
    </div>
    <label class="field"><label>الاسم</label>
      <input class="input" id="fName" maxlength="60" value="${esc(val.name)}" placeholder="اسمك اللي هيظهر للناس"></label>
    <div class="field"><label>الدور</label>
      <div class="chips" id="roleChips">
        ${Object.entries(ROLE).map(([k, t]) => `<button class="chip ${val.role === k ? "on" : ""}" data-action="role" data-role="${k}">${t}</button>`).join("")}
      </div>
      <input type="hidden" id="fRole" value="${esc(val.role)}"></div>
    <label class="field"><label>المكان</label>
      <input class="input" id="fPlace" maxlength="60" value="${esc(val.place)}" placeholder="مثال: الجيزة / مستشفى المعادي"></label>
    <label class="field"><label>نبذة قصيرة عنك</label>
      <textarea class="input" id="fBio" maxlength="300" placeholder="سنتين خبرة في العناية المركزة، بحب التعليم والأسئلة...">${esc(val.bio)}</textarea></label>
    <button class="btn primary block" data-action="save-profile">${p ? "حفظ التعديلات" : "دخول المنصة"}</button>
  </div>`;
}

function renderOnboarding() {
  stopUnsubs();
  state.photoDraft = null;
  appEl.innerHTML = `<div class="shell"><main class="wrap" style="padding-top:28px">
    <div style="text-align:center;margin-bottom:18px">
      <div class="brandmark" style="margin:0 auto 10px;width:52px;height:52px;border-radius:16px">${ICON.pulse}</div>
      <h1 style="font-size:22px;margin:0">أهلًا ${esc(state.user?.displayName || "")}</h1>
      <p class="tiny muted">خطوة واحدة وتكون جوه تمريض افندي</p>
    </div>
    ${profileForm(null)}
  </main></div>`;
  wireProfileForm();
}

function wireProfileForm() {
  const inp = document.getElementById("photoInput");
  if (inp) inp.addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      state.photoDraft = await compressImage(f, 420, 0.75);
      if (state.editing) renderEditProfile(); else renderOnboarding();
    } catch (err) { toast("الصورة مش قابلة للقراءة، جرّب صورة تانية"); }
  });
}

/* ================= feed ================= */
function renderFeed() {
  stopUnsubs();
  state.draftImage = null;
  appEl.innerHTML = shell(`
    <div class="card composer">
      <div style="display:flex;gap:10px">
        ${avatar(state.me, 40)}
        <textarea id="postText" placeholder="شارك حاجة مع زمايلك…"></textarea>
      </div>
      <div id="composerPreview"></div>
      <div class="row">
        <div class="left"><button class="btn ghost sm" data-action="pick-post-image">${ICON.image} صورة</button></div>
        <button class="btn accent sm" data-action="publish">نشر</button>
      </div>
      <input id="postImageInput" type="file" accept="image/*" hidden>
    </div>
    <div id="posts"><div class="empty">بيحمّل البوستات…</div></div>`, "feed");

  document.getElementById("postImageInput").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    toast("بنجهّز الصورة…");
    try {
      state.draftImage = await compressImage(f, 1280, 0.7);
      document.getElementById("composerPreview").innerHTML =
        `<div class="preview"><img src="${state.draftImage}" alt=""><button data-action="clear-post-image">✕</button></div>`;
    } catch (_) { toast("الصورة مش قابلة للقراءة"); }
  });

  const q = query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(30));
  state.unsubs.push(onSnapshot(q, (snap) => {
    const box = document.getElementById("posts");
    if (!box) return;
    box.innerHTML = snap.docs.length ? snap.docs.map((d) => postCard(d.id, d.data())).join("")
      : `<div class="empty">لسه مفيش بوستات. ابدأ أنت 🙌</div>`;
  }, (err) => {
    const box = document.getElementById("posts");
    if (box) box.innerHTML = `<div class="empty">مشكلة في التحميل: ${esc(err.message)}</div>`;
  }));
}

function postCard(id, p) {
  const liked = (p.likedBy || []).includes(state.me.uid);
  const canDel = p.uid === state.me.uid || state.me.isAdmin;
  return `<article class="card post" data-post="${id}">
    <div class="head">
      <a href="#/u/${esc(p.uid)}">${avatar({ photo: p.photo, name: p.name }, 42)}</a>
      <div class="who"><b>${esc(p.name)}</b>
        <div class="meta">${esc(ROLE[p.role] || "عضو")} · ${timeAgo(p.createdAt)}</div></div>
      ${canDel ? `<button class="act" data-action="del-post" data-id="${id}">${ICON.trash}</button>` : ""}
    </div>
    ${p.text ? `<div class="body">${esc(p.text)}</div>` : ""}
    ${p.image ? `<div class="pic"><img src="${p.image}" alt=""></div>` : ""}
    <div class="acts">
      <button class="act ${liked ? "on" : ""}" data-action="like" data-id="${id}">${liked ? ICON.heartFill : ICON.heart} ${p.likeCount || 0}</button>
      <button class="act" data-action="comments" data-id="${id}">${ICON.comment} ${p.commentCount || 0}</button>
    </div>
    <div class="comments" id="cm-${id}"></div>
  </article>`;
}

function commentRow(postId, cid, c) {
  const canDel = c.uid === state.me.uid || state.me.isAdmin;
  return `<div class="comment">
    ${avatar({ photo: c.photo, name: c.name }, 30)}
    <div class="bubble"><b>${esc(c.name)}</b>${esc(c.text)}</div>
    ${canDel ? `<button class="act" data-action="del-comment" data-id="${postId}" data-cid="${cid}">${ICON.trash}</button>` : ""}
  </div>`;
}

async function toggleComments(postId) {
  const box = document.getElementById("cm-" + postId);
  if (!box) return;
  if (box.classList.contains("open")) { box.classList.remove("open"); box.innerHTML = ""; return; }
  box.classList.add("open");
  box.innerHTML = `<div class="empty tiny">بيحمّل…</div>`;
  try {
    const snap = await getDocs(query(collection(db, "posts", postId, "comments"), orderBy("createdAt", "asc"), limit(100)));
    box.innerHTML = (snap.docs.map((d) => commentRow(postId, d.id, d.data())).join("") || `<div class="empty tiny">مفيش تعليقات لسه</div>`)
      + `<div class="comment-form"><input id="ci-${postId}" maxlength="1000" placeholder="اكتب تعليق…">
         <button class="btn ghost sm" data-action="add-comment" data-id="${postId}">إرسال</button></div>`;
    const inp = document.getElementById("ci-" + postId);
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") addComment(postId); });
  } catch (err) { box.innerHTML = `<div class="empty tiny">${esc(err.message)}</div>`; }
}

async function publishPost() {
  const ta = document.getElementById("postText");
  const text = clean(ta ? ta.value : "", 2000);
  if (!text && !state.draftImage) return toast("اكتب حاجة أو ضيف صورة");
  try {
    await addDoc(collection(db, "posts"), {
      uid: state.me.uid, name: state.me.name, photo: state.me.photo || "", role: state.me.role,
      text, image: state.draftImage || "", likeCount: 0, commentCount: 0, likedBy: [], createdAt: serverTimestamp()
    });
    state.draftImage = null;
    toast("تم النشر");
  } catch (err) { toast("مش قادر أنشر: " + err.code); }
}

async function toggleLike(postId) {
  const ref = doc(db, "posts", postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const liked = (snap.data().likedBy || []).includes(state.me.uid);
  try {
    await updateDoc(ref, {
      likedBy: liked ? arrayRemove(state.me.uid) : arrayUnion(state.me.uid),
      likeCount: increment(liked ? -1 : 1)
    });
  } catch (err) { toast("مش قادر: " + err.code); }
}

async function addComment(postId) {
  const inp = document.getElementById("ci-" + postId);
  const text = clean(inp ? inp.value : "", 1000);
  if (!text) return;
  try {
    await addDoc(collection(db, "posts", postId, "comments"), {
      uid: state.me.uid, name: state.me.name, photo: state.me.photo || "", text, createdAt: serverTimestamp()
    });
    await updateDoc(doc(db, "posts", postId), { commentCount: increment(1) });
    inp.value = "";
  } catch (err) { toast("مش قادر أعلّق: " + err.code); }
}

async function deleteComment(postId, cid) {
  if (!confirm("تحذف التعليق؟")) return;
  try {
    await deleteDoc(doc(db, "posts", postId, "comments", cid));
    await updateDoc(doc(db, "posts", postId), { commentCount: increment(-1) });
  } catch (err) { toast("مش قادر أحذف: " + err.code); }
}

async function deletePost(postId) {
  if (!confirm("تحذف البوست؟")) return;
  try { await deleteDoc(doc(db, "posts", postId)); toast("تم الحذف"); }
  catch (err) { toast("مش قادر أحذف: " + err.code); }
}

/* ================= members ================= */
function renderMembers(term = "") {
  stopUnsubs();
  appEl.innerHTML = shell(`
    <div class="searchbar">${ICON.users}<input id="mSearch" placeholder="دوّر على زميل بالاسم…" value="${esc(term)}"></div>
    <div id="people"><div class="empty">بيحمّل…</div></div>`, "members");
  const inp = document.getElementById("mSearch");
  let t;
  inp.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => loadPeople(inp.value.trim()), 350); });
  loadPeople(term);
}

async function loadPeople(term) {
  const box = document.getElementById("people");
  if (!box) return;
  try {
    const base = collection(db, "users");
    const q = term
      ? query(base, orderBy("name"), startAt(term), endAt(term + "\uf8ff"), limit(25))
      : query(base, orderBy("createdAt", "desc"), limit(25));
    const snap = await getDocs(q);
    const docs = snap.docs.filter((d) => {
      const u = d.data();
      return d.id !== state.me.uid && (!u.status || u.status === "active");
    });
    box.innerHTML = docs.length
      ? docs.map((d) => personRow(d.id, d.data())).join("")
      : `<div class="empty">مفيش نتايج</div>`;
  } catch (err) {
    box.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
  }
}

function personRow(id, u) {
  return `<a href="#/u/${esc(id)}"><div class="card person">
    ${avatar(u, 48)}
    <div class="info"><b>${esc(u.name)}${u.banned ? ' <span class="pill grey">موقوف</span>' : ""}</b>
      <span>${esc(ROLE[u.role] || "عضو")}${u.place ? " · " + esc(u.place) : ""}</span></div>
    <span class="muted">›</span>
  </div></a>`;
}

/* ================= profile ================= */
async function renderProfile(uid) {
  stopUnsubs();
  appEl.innerHTML = shell(`<div class="empty">بيحمّل…</div>`, "members");
  let snap;
  try { snap = await getDoc(doc(db, "users", uid)); }
  catch (err) { appEl.innerHTML = shell(`<div class="empty">${esc(err.message)}</div>`, "members"); return; }
  if (!snap.exists()) { appEl.innerHTML = shell(`<div class="empty">البروفايل مش موجود</div>`, "members"); return; }
  const u = snap.data();
  const mine = uid === state.me.uid;
  let chat = null;
  if (!mine) {
    try {
      const cs = await getDocs(query(collection(db, "chats"), where("members", "array-contains", state.me.uid)));
      chat = cs.docs.find((d) => (d.data().members || []).includes(uid)) || null;
    } catch (_) {}
  }
  let actions = "";
  if (mine) {
    actions = `<button class="btn ghost block" data-action="edit-profile">تعديل بروفايلي</button>`;
  } else if (chat) {
    const st = chat.data().status;
    actions = `<button class="btn primary block" data-action="open-chat" data-id="${chat.id}">${st === "accepted" ? "فتح المحادثة" : st === "pending" ? "الطلب لسه معلّق" : "المحادثة"}</button>`;
  } else {
    actions = `<button class="btn accent block" data-action="request-chat" data-id="${uid}" data-name="${esc(u.name)}" data-direct="0">طلب محادثة</button>`;
  }
  if (state.me.isAdmin && !mine) {
    actions += `<button class="btn outline block" data-action="request-chat" data-id="${uid}" data-name="${esc(u.name)}" data-direct="1">${ICON.shield} رسالة مباشرة (أدمن)</button>`;
    actions += u.banned
      ? `<button class="btn ghost block" data-action="unban" data-id="${uid}">إعادة تفعيل الحساب</button>`
      : `<button class="btn danger block" data-action="ban" data-id="${uid}">إيقاف الحساب</button>`;
    actions += `<button class="btn block" style="color:#B4413A;border:1.5px solid #E6C9C6" data-action="purge-user" data-id="${uid}" data-name="${esc(u.name || "")}">حذف الحساب نهائيًا</button>`;
  }
  appEl.innerHTML = shell(`
    <div class="card profile-hero">
      ${avatar(u, 92)}
      <h2>${esc(u.name)}</h2>
      <div class="sub">${esc(ROLE[u.role] || "عضو")}${u.place ? " · " + esc(u.place) : ""}</div>
      ${u.banned ? `<div class="pill grey">حساب موقوف</div>` : ""}
      ${u.bio ? `<div class="bio">${esc(u.bio)}</div>` : `<div class="bio muted tiny">مفيش نبذة لسه</div>`}
      <div class="profile-actions">${actions}</div>
    </div>`, "members");
}

function renderEditProfile() {
  stopUnsubs();
  appEl.innerHTML = shell(profileForm(state.me), "me");
  wireProfileForm();
}

/* ================= chats ================= */
function renderChats() {
  stopUnsubs();
  appEl.innerHTML = shell(`<div id="chatlist"><div class="empty">بيحمّل…</div></div>`, "chats");
  const q = query(collection(db, "chats"), where("members", "array-contains", state.me.uid));
  state.unsubs.push(onSnapshot(q, (snap) => {
    const box = document.getElementById("chatlist");
    if (!box) return;
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.lastAt?.toMillis?.() || b.updatedAt?.toMillis?.() || 0) - (a.lastAt?.toMillis?.() || a.updatedAt?.toMillis?.() || 0));
    box.innerHTML = rows.length ? rows.map(chatRow).join("")
      : `<div class="empty">مفيش محادثات لسه.<br>افتح بروفايل أي زميل وابعت طلب محادثة.</div>`;
  }, (err) => {
    const box = document.getElementById("chatlist");
    if (box) box.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
  }));
}

function chatRow(c) {
  const other = (c.members || []).find((m) => m !== state.me.uid) || "";
  const info = (c.info && c.info[other]) || { name: "عضو" };
  const pending = c.status === "pending";
  const iAmRecipient = pending && c.requestedBy !== state.me.uid;
  const preview = pending ? (iAmRecipient ? "طلب محادثة: " + (c.reason || "") : "طلبك مستني موافقة")
    : c.status === "rejected" ? "الطلب اترفض" : (c.lastMessage || "ابدأ الكلام…");
  return `<a href="#/chat/${esc(c.id)}"><div class="card chatrow">
    ${avatar(info, 46)}
    <div class="info"><b>${esc(info.name)} ${pending && iAmRecipient ? '<span class="pill orange">طلب</span>' : ""}</b>
      <span>${esc(preview)}</span></div>
    <div class="tiny muted">${c.lastAt ? timeAgo(c.lastAt) : timeAgo(c.updatedAt || c.createdAt)}</div>
  </div></a>`;
}

function renderChat(id) {
  stopUnsubs();
  appEl.innerHTML = shell(`<div id="chatwrap"><div class="empty">بيحمّل…</div></div>`, "chats");
  state.unsubs.push(onSnapshot(doc(db, "chats", id), (snap) => {
    const wrap = document.getElementById("chatwrap");
    if (!wrap) return;
    if (!snap.exists()) { wrap.innerHTML = `<div class="empty">المحادثة مش موجودة</div>`; return; }
    const c = snap.data();
    const other = (c.members || []).find((m) => m !== state.me.uid) || "";
    const info = (c.info && c.info[other]) || { name: "عضو" };
    const head = `<div class="card" style="padding:10px;display:flex;align-items:center;gap:8px;margin-bottom:12px">
      <a href="#/chats"><button class="iconbtn">${ICON.back}</button></a>
      <a href="#/u/${esc(other)}" style="display:flex;align-items:center;gap:10px;flex:1">
        ${avatar(info, 40)}<div><b style="font-size:14.5px">${esc(info.name)}</b>
        <div class="tiny muted">${esc(ROLE[info.role] || "")}</div></div></a></div>`;

    if (c.status === "pending") {
      const recipient = c.requestedBy !== state.me.uid;
      wrap.innerHTML = head + `<div class="card request-card">
        <div class="pill orange">طلب محادثة</div>
        <p style="margin:10px 0 0;font-size:14px">${recipient ? esc(info.name) + " بيطلب يكلمك" : "طلبك مستني موافقة " + esc(info.name)}</p>
        <div class="reason">${esc(c.reason || "")}</div>
        ${recipient ? `<div class="request-actions">
          <button class="btn primary" style="flex:1" data-action="accept-chat" data-id="${id}">قبول</button>
          <button class="btn outline" style="flex:1" data-action="reject-chat" data-id="${id}">رفض</button></div>` : ""}
      </div>`;
      return;
    }
    if (c.status === "rejected") {
      wrap.innerHTML = head + `<div class="card request-card"><div class="pill grey">الطلب اترفض</div>
        <p style="margin:10px 0 0">مفيش محادثة مفتوحة.</p>
        ${c.requestedBy === state.me.uid ? `<button class="btn ghost sm" style="margin-top:12px" data-action="re-request" data-id="${id}">ابعت طلب تاني</button>` : ""}</div>`;
      return;
    }
    if (!document.getElementById("msgs")) {
      wrap.innerHTML = head + `<div class="thread" id="msgs"></div>
        <div class="replybar"><input id="msgInput" maxlength="2000" placeholder="اكتب رسالة…">
        <button class="btn primary sm" data-action="send-msg" data-id="${id}">${ICON.send}</button></div>`;
      document.getElementById("msgInput").addEventListener("keydown", (e) => { if (e.key === "Enter") sendMessage(id); });
      const mq = query(collection(db, "chats", id, "messages"), orderBy("createdAt", "asc"), limit(200));
      state.unsubs.push(onSnapshot(mq, (ms) => {
        const box = document.getElementById("msgs");
        if (!box) return;
        box.innerHTML = ms.docs.map((d) => {
          const m = d.data();
          return `<div class="msg ${m.uid === state.me.uid ? "me" : "them"}">${esc(m.text)}<span class="t">${clock(m.createdAt)}</span></div>`;
        }).join("") || `<div class="empty tiny">ابدأ الكلام…</div>`;
      }));
    }
  }));
}

function openRequestSheet(uid, name, direct) {
  openSheet(`<h3>${direct ? "رسالة مباشرة" : "طلب محادثة"}</h3>
    <p>${direct ? "كأدمن، الرسالة توصل على طول بدون انتظار موافقة." : "أول رسالة لازم تكون طلب بسبب قصير، و" + esc(name) + " يقبل أو يرفض."}</p>
    <label class="field"><label>سبب قصير</label>
      <textarea class="input" id="reqReason" maxlength="200" placeholder="مثال: عايز أسألك عن شغل العناية المركزة"></textarea></label>
    <div style="display:flex;gap:8px">
      <button class="btn primary" style="flex:1" data-action="send-request" data-id="${uid}" data-name="${esc(name)}" data-direct="${direct ? 1 : 0}">إرسال</button>
      <button class="btn ghost" data-action="close-modal">إلغاء</button></div>`);
}

async function sendRequest(uid, name, direct) {
  const reason = clean(document.getElementById("reqReason")?.value, 200);
  if (!direct && !reason) return toast("اكتب سبب قصير");
  const id = [state.me.uid, uid].sort().join("__");
  try {
    const otherSnap = await getDoc(doc(db, "users", uid));
    const o = otherSnap.exists() ? otherSnap.data() : { name, photo: "", role: "" };
    await setDoc(doc(db, "chats", id), {
      members: [state.me.uid, uid].sort(),
      requestedBy: state.me.uid,
      reason: reason || "رسالة مباشرة من الإدارة",
      status: direct ? "accepted" : "pending",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastMessage: "", lastAt: null, lastSender: null,
      info: {
        [state.me.uid]: { name: state.me.name, photo: state.me.photo || "", role: state.me.role },
        [uid]: { name: o.name || name, photo: o.photo || "", role: o.role || "" }
      }
    });
    closeSheet();
    location.hash = "#/chat/" + id;
  } catch (err) { toast("مش قادر أبعت الطلب: " + err.code); }
}

async function sendMessage(id) {
  const inp = document.getElementById("msgInput");
  const text = clean(inp?.value, 2000);
  if (!text) return;
  inp.value = "";
  try {
    await addDoc(collection(db, "chats", id, "messages"), { uid: state.me.uid, text, createdAt: serverTimestamp() });
    await updateDoc(doc(db, "chats", id), {
      lastMessage: text.slice(0, 80), lastAt: serverTimestamp(), lastSender: state.me.uid, updatedAt: serverTimestamp()
    });
  } catch (err) { toast("الرسالة مبعتتش: " + err.code); }
}

/* ================= me ================= */
function openPurgeSheet(id, name) {
  openSheet(`<h3>حذف الحساب نهائيًا</h3>
    <p>هيتمسح بروفايل <b>${esc(name || "العضو")}</b> وكل بوستاته وتعليقاته ورسايله وطلباته، ومش هيبقى ليه أي أثر في المنصة. حساب الدخول نفسه بيفضل موجود، فلو سجّل تاني بنفس الإيميل هيدخل قايمة الانتظار من الأول.</p>
    <p class="tiny muted">الخطوة دي مش بترجع.</p>
    <div style="display:flex;gap:8px">
      <button class="btn" style="flex:1;background:#B4413A;color:#fff" data-action="purge-confirm" data-id="${id}">تأكيد الحذف</button>
      <button class="btn ghost" style="flex:1" data-action="close-modal">إلغاء</button></div>`);
}

async function purgeUser(id) {
  const done = { posts: 0, comments: 0, chats: 0, messages: 0 };
  const postsSnap = await getDocs(query(collection(db, "posts"), where("uid", "==", id), limit(300)));
  for (const p of postsSnap.docs) {
    const cs = await getDocs(collection(db, "posts", p.id, "comments"));
    for (const c of cs.docs) { await deleteDoc(doc(db, "posts", p.id, "comments", c.id)); done.comments++; }
    await deleteDoc(doc(db, "posts", p.id));
    done.posts++;
  }
  try {
    const cg = await getDocs(query(collectionGroup(db, "comments"), where("uid", "==", id), limit(300)));
    for (const c of cg.docs) { await deleteDoc(c.ref); done.comments++; }
  } catch (_) { /* collection-group index not ready yet */ }
  const chatsSnap = await getDocs(query(collection(db, "chats"), where("members", "array-contains", id), limit(300)));
  for (const ch of chatsSnap.docs) {
    const ms = await getDocs(collection(db, "chats", ch.id, "messages"));
    for (const m of ms.docs) { await deleteDoc(doc(db, "chats", ch.id, "messages", m.id)); done.messages++; }
    await deleteDoc(doc(db, "chats", ch.id));
    done.chats++;
  }
  await deleteDoc(doc(db, "users", id));
  return done;
}

async function renderRequests() {
  stopUnsubs();
  appEl.innerHTML = shell(`
    <div class="card" style="padding:16px">
      <h2 style="margin:0 0 4px;font-size:19px">طلبات الانضمام</h2>
      <p class="tiny muted" style="margin:0 0 14px">أي حد بيسجل جديد بيفضل هنا لحد ما تقبله. قبل القبول مبيشوفش أي بوستات ولا يقدر يبعت حاجة.</p>
      <div id="reqList"><div class="empty">بيحمّل…</div></div>
    </div>`, "me");
  try {
    const snap = await getDocs(query(collection(db, "users"), where("status", "==", "pending"), limit(100)));
    const box = document.getElementById("reqList");
    if (!box) return;
    box.innerHTML = snap.docs.length ? snap.docs.map((d) => {
      const u = d.data();
      return `<div class="person">
        ${avatar(u, 40)}
        <div class="pinfo"><b>${esc(u.name || "بدون اسم")}</b>
          <span class="tiny muted">${esc(ROLE[u.role] || "عضو")}${u.place ? " · " + esc(u.place) : ""} · ${esc(u.email || "")}</span></div>
        <div style="display:flex;gap:6px">
          <button class="btn primary sm" data-action="approve-user" data-id="${d.id}">قبول</button>
          <button class="btn ghost sm" data-action="reject-user" data-id="${d.id}">رفض</button>
          <button class="btn sm" style="color:#B4413A" data-action="purge-user" data-id="${d.id}" data-name="${esc(u.name || "")}">حذف</button>
        </div></div>`;
    }).join("") : `<div class="empty">مفيش طلبات جديدة</div>`;
  } catch (err) {
    document.getElementById("reqList").innerHTML = `<div class="empty">${esc(err.message)}</div>`;
  }
}

function renderMe() {
  stopUnsubs();
  const u = state.me;
  appEl.innerHTML = shell(`
    <div class="card profile-hero">
      ${avatar(u, 92)}
      <h2>${esc(u.name)}</h2>
      <div class="sub">${esc(ROLE[u.role] || "عضو")}${u.place ? " · " + esc(u.place) : ""}</div>
      ${u.bio ? `<div class="bio">${esc(u.bio)}</div>` : ""}
      ${u.isAdmin ? `<div class="pill" style="margin-bottom:12px">${ICON.shield} أدمن المنصة</div>` : ""}
      <div class="profile-actions">
        ${u.isAdmin ? `<button class="btn accent block" data-action="open-requests">طلبات الانضمام</button>` : ""}
        <button class="btn ghost block" data-action="edit-profile">تعديل بروفايلي</button>
        <button class="btn outline block" data-action="signout">تسجيل الخروج</button>
      </div>
    </div>
    <div class="card" style="padding:14px">
      <div class="tiny muted" style="line-height:1.9">
        خصوصيتك: مفيش حد يقدر يبعتلك رسالة مباشرة. أي حد بيبعتلك أول مرة بيبعت «طلب محادثة» بسبب، وأنت اللي تقرر.
      </div>
    </div>`, "me");
}

async function saveProfile() {
  const name = clean(document.getElementById("fName").value, 60);
  const role = document.getElementById("fRole").value;
  const place = clean(document.getElementById("fPlace").value, 60);
  const bio = clean(document.getElementById("fBio").value, 300);
  const photo = state.photoDraft !== null ? state.photoDraft : (state.me?.photo || "");
  if (!name) return toast("اكتب اسمك");
  const payload = { name, role, place, bio, photo };
  try {
    if (state.me) {
      await updateDoc(doc(db, "users", state.me.uid), payload);
      state.me = { ...state.me, ...payload };
      state.photoDraft = null;
      toast("تم الحفظ");
      renderMe();
    } else {
      const u = state.user;
      const isAdminUser = u.email === ADMIN_EMAIL;
      await setDoc(doc(db, "users", u.uid), {
        ...payload, email: u.email, banned: false, isAdmin: isAdminUser,
        status: isAdminUser ? "active" : "pending", createdAt: serverTimestamp()
      });
      state.me = { uid: u.uid, ...payload, email: u.email, banned: false, isAdmin: isAdminUser, status: isAdminUser ? "active" : "pending" };
      state.photoDraft = null;
      if (isAdminUser) { location.hash = "#/feed"; } else { renderPending(); }
    }
  } catch (err) { toast("مش قادر أحفظ: " + err.code); }
}

/* ================= events ================= */
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const a = el.dataset.action, id = el.dataset.id;
  if (a === "signin") {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    authErrorCode = null;
    try { localStorage.setItem("authAttempt", String(Date.now())); } catch (_) {}
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      const fallback = ["auth/popup-blocked", "auth/operation-not-supported-in-this-environment",
        "auth/cancelled-popup-request", "auth/popup-closed-by-user", "auth/timeout"].includes(err.code);
      if (fallback) {
        try { await signInWithRedirect(auth, provider); }
        catch (e2) { authErrorCode = e2.code || err.code || "unknown"; renderAuth(); }
      } else {
        authErrorCode = err.code || "unknown";
        renderAuth();
      }
    }
  }
  else if (a === "toggle-email-mode") { emailMode = emailMode === "signin" ? "signup" : "signin"; authErrorCode = null; renderAuth(); }
  else if (a === "signout") { await signOut(auth); }
  else if (a === "pick-photo") { document.getElementById("photoInput").click(); }
  else if (a === "clear-photo") { state.photoDraft = ""; state.editing ? renderEditProfile() : renderOnboarding(); }
  else if (a === "role") {
    document.querySelectorAll("#roleChips .chip").forEach((c) => c.classList.remove("on"));
    el.classList.add("on");
    document.getElementById("fRole").value = el.dataset.role;
  }
  else if (a === "save-profile") { el.innerHTML = '<span class="spinner"></span>'; await saveProfile(); }
  else if (a === "pick-post-image") { document.getElementById("postImageInput").click(); }
  else if (a === "clear-post-image") { state.draftImage = null; document.getElementById("composerPreview").innerHTML = ""; }
  else if (a === "publish") { el.innerHTML = '<span class="spinner"></span>'; await publishPost(); el.innerHTML = "نشر"; }
  else if (a === "like") { await toggleLike(id); }
  else if (a === "comments") { await toggleComments(id); }
  else if (a === "add-comment") { await addComment(id); }
  else if (a === "del-comment") { await deleteComment(id, el.dataset.cid); }
  else if (a === "del-post") { await deletePost(id); }
  else if (a === "request-chat") { openRequestSheet(id, el.dataset.name, el.dataset.direct === "1"); }
  else if (a === "send-request") { await sendRequest(id, el.dataset.name, el.dataset.direct === "1"); }
  else if (a === "open-chat") { location.hash = "#/chat/" + id; }
  else if (a === "accept-chat") { await updateDoc(doc(db, "chats", id), { status: "accepted", updatedAt: serverTimestamp() }); toast("تم القبول"); }
  else if (a === "reject-chat") { await updateDoc(doc(db, "chats", id), { status: "rejected", updatedAt: serverTimestamp() }); toast("تم الرفض"); }
  else if (a === "re-request") {
    const why = prompt("اكتب سبب قصير للطلب:");
    if (why && clean(why, 200)) {
      try {
        await updateDoc(doc(db, "chats", id), { status: "pending", reason: clean(why, 200), updatedAt: serverTimestamp() });
        toast("تم إرسال الطلب تاني");
      } catch (err) { toast("مش قادر أبعت الطلب: " + err.code); }
    }
  }
  else if (a === "send-msg") { await sendMessage(id); }
  else if (a === "edit-profile") { state.editing = true; state.photoDraft = null; renderEditProfile(); }
  else if (a === "ban") { if (confirm("توقف حساب العضو؟")) { await updateDoc(doc(db, "users", id), { banned: true }); toast("الحساب اتوقف"); renderProfile(id); } }
  else if (a === "unban") { await updateDoc(doc(db, "users", id), { banned: false }); toast("الحساب اتعاد تفعيله"); renderProfile(id); }
  else if (a === "open-requests") { location.hash = "#/requests"; }
  else if (a === "approve-user") { el.disabled = true; await updateDoc(doc(db, "users", id), { status: "active" }); toast("تم القبول"); renderRequests(); }
  else if (a === "reject-user") { if (confirm("ترفض طلب الانضمام؟")) { el.disabled = true; await updateDoc(doc(db, "users", id), { status: "rejected" }); toast("تم الرفض"); renderRequests(); } }
  else if (a === "purge-user") { openPurgeSheet(id, el.dataset.name || ""); }
  else if (a === "purge-confirm") {
    const btn = el;
    btn.disabled = true; btn.textContent = "بيحذف…";
    try {
      const r = await purgeUser(id);
      closeSheet();
      toast(`اتحذف نهائيًا (${r.posts} بوست، ${r.comments} تعليق، ${r.messages} رسالة)`);
      if (location.hash.indexOf("#/requests") === 0) renderRequests();
      else if (location.hash.indexOf("#/u/") === 0) { location.hash = "#/members"; }
      else route();
    } catch (err) {
      btn.disabled = false; btn.textContent = "تأكيد الحذف";
      toast("مش قادر أحذف: " + (err.code || err.message));
    }
  }
  else if (a === "close-modal") { closeSheet(); }
});

/* ================= routing ================= */
function route() {
  const h = location.hash.replace(/^#\/?/, "") || "feed";
  const [view, arg] = h.split("/");
  window.scrollTo({ top: 0 });
  if (view === "feed") return renderFeed();
  if (view === "members") return renderMembers("");
  if (view === "chats") return renderChats();
  if (view === "chat") return renderChat(arg);
  if (view === "u") return renderProfile(arg);
  if (view === "me") return renderMe();
  if (view === "requests") return renderRequests();
  renderFeed();
}
window.addEventListener("hashchange", route);

onAuthStateChanged(auth, async (u) => {
  state.user = u;
  if (!u) { state.me = null; renderAuth(); return; }
  try {
    const snap = await getDoc(doc(db, "users", u.uid));
    if (snap.exists()) {
      const d = snap.data();
      state.me = { uid: u.uid, ...d, isAdmin: (u.email || d.email) === ADMIN_EMAIL };
      if (d.banned) return renderBanned();
      if (!state.me.isAdmin) {
        if (d.status === "pending") return renderPending();
        if (d.status === "rejected") return renderRejected();
      }
      route();
    } else {
      state.me = null;
      renderOnboarding();
    }
  } catch (err) {
    renderAuth("في مشكلة في قراءة البيانات: " + err.code);
  }
});
