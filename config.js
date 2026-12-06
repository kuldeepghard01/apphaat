/* AppHaat: settings and shared helpers */
const SUPABASE_URL = "https://lsbjpdblcdlrddnrzqax.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxzYmpwZGJsY2RscmRkbnJ6cWF4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzODM5MDEsImV4cCI6MjEwOTk1OTkwMX0.2XusRIKZCzFsXyTBZ6bQFOmYHbHGRoLq33xun3rCYiw";
let SUPPORT_EMAIL = ""; // set from the admin panel (Settings)
let SLOT_PRICES = { 1: 20, 2: 15, 3: 10 }; // set from the admin panel (Settings)
let BANNER = { text: "", link: "", image: "", ratio: "" }; // top banner, set from the admin panel (Settings)
let USD_INR = 88; // rupees per dollar, set from the admin panel (Settings)
let DISPLAY = "USD";
try { if (localStorage.getItem("apphaat_cur") === "INR") DISPLAY = "INR"; } catch (e) {}
/* Display currencies. USD and INR are the main ones. The others use approximate rates set in Admin > Settings. */
const CUR = { USD: ["$", "en-US", "US Dollar"], INR: ["\u20B9", "en-IN", "Indian Rupee"], EUR: ["\u20AC", "de-DE", "Euro"], GBP: ["\u00A3", "en-GB", "British Pound"], AED: ["AED ", "en-AE", "UAE Dirham"], AUD: ["A$", "en-AU", "Australian Dollar"], CAD: ["C$", "en-CA", "Canadian Dollar"], SGD: ["S$", "en-SG", "Singapore Dollar"] };
let FX = { EUR: 0.92, GBP: 0.78, AED: 3.6725, AUD: 1.52, CAD: 1.38, SGD: 1.34 };
const perUSD = (c) => (c === "USD" ? 1 : c === "INR" ? USD_INR : FX[c] || 1);
function convert(n, from){ n = Number(n); if (from === DISPLAY) return n; return n / perUSD(from) * perUSD(DISPLAY); }
function moneyL(l, n){ // amounts of a listing, shown in the visitor's chosen currency
  const from = l.currency || "USD", v = convert(n, from), c = CUR[DISPLAY] || CUR.USD;
  return (from !== DISPLAY ? "\u2248 " : "") + c[0] + v.toLocaleString(c[1], { maximumFractionDigits: v < 100 ? 2 : 0 });
}
let savedIds = new Set(); // ids of listings the visitor saved to the wishlist
let AUTH_PROVIDERS = []; // social login buttons to show, set from the admin panel (Settings)
let BIZ = { name: "", address: "", phone: "" }; // business details shown on the Contact page, set in Admin > Settings
let ONLINE_PAY = false; // automatic online payments (Razorpay), switched on in the admin panel
let FREE_LIMIT = 100; // first N sign-ups get a free account, set from the admin panel
let COMMISSION = 12, ESCROW_URL = "", INSPECT_DAYS = 3, PAYMENT_MODE = "escrow"; // set from the admin panel (Settings)
let ACCOUNT_FEE = 5; // set from the admin panel (Settings)
const CATEGORIES = ["Games", "Tools & Utilities", "Social", "Shopping & E-commerce", "Education", "Finance", "Entertainment", "Health & Fitness", "Travel", "Blog & Content", "SaaS & Business", "AI & Automation", "Other"];
const CURRENCY = "$"; // change to "₹" if you want rupees

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (id) => document.getElementById(id);
let all = [], featured = [], filterType = "all", query = "", user = null, authMode = "login";

function esc(s){
  return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function safeUrl(u){
  try { const x = new URL(u); return (x.protocol === "http:" || x.protocol === "https:") ? x.href : ""; }
  catch { return ""; }
}
function money(n){ return CURRENCY + Number(n).toLocaleString("en-IN"); }
function toast(t){
  const d = document.createElement("div");
  d.className = "toast"; d.textContent = t; d.setAttribute("popover", "manual"); d.setAttribute("role", "status");
  document.body.appendChild(d);
  try { d.showPopover(); } catch (e) {}
  setTimeout(() => d.remove(), 3200);
}

/* Settings saved by the admin (account fee, slot prices, support email) */
async function loadSettings(){
  const { data } = await sb.from("settings").select("key,value");
  (data || []).forEach(r => {
    if (r.key === "support_email") SUPPORT_EMAIL = r.value || "";
    if (r.key === "auth_providers") AUTH_PROVIDERS = String(r.value || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
    if (r.key === "business_name") BIZ.name = r.value || "";
    if (r.key === "business_address") BIZ.address = r.value || "";
    if (r.key === "support_phone") BIZ.phone = r.value || "";
    if (r.key === "online_pay") ONLINE_PAY = r.value === "on";
    if (r.key === "free_limit") FREE_LIMIT = Number(r.value) || 0;
    if (r.key === "usd_inr" && Number(r.value) > 0) USD_INR = Number(r.value);
    if (r.key === "fx_rates") String(r.value || "").split(",").forEach(x => { const [k, v] = x.split("=").map(y => y.trim()); if (CUR[k] && k !== "USD" && k !== "INR" && Number(v) > 0) FX[k] = Number(v); });
    if (r.key === "banner_text") BANNER.text = r.value || "";
    if (r.key === "banner_link") BANNER.link = r.value || "";
    if (r.key === "banner_image") BANNER.image = r.value || "";
    if (r.key === "banner_ratio") BANNER.ratio = r.value || "";
    if (r.key === "account_fee") ACCOUNT_FEE = Number(r.value) || 0;
    if (r.key === "commission_pct") COMMISSION = Math.min(50, Math.max(0, Number(r.value) || 0));
    if (r.key === "escrow_url") ESCROW_URL = r.value || "";
    if (r.key === "payment_mode") PAYMENT_MODE = r.value === "manual" ? "manual" : "escrow";
    if (r.key === "inspect_days") INSPECT_DAYS = Math.max(1, Number(r.value) || 3);
    if (r.key === "slot_prices") {
      const p = String(r.value).split(",").map(x => Number(x.trim())).filter(x => isFinite(x) && x >= 0).slice(0, 20);
      if (p.length) { SLOT_PRICES = {}; p.forEach((v, i) => { SLOT_PRICES[i + 1] = v; }); }
    }
  });
}
const settingsReady = loadSettings();

/* Type shown to visitors: Website, Android app, iOS app, or both */
function platformLabel(l){
  if (l.type === "website") return "Website";
  if (l.type === "bot") return "AI automation or bot";
  return ({ android: "Android app", ios: "iOS app", cross: "Android & iOS app" })[l.platform] || "App";
}
