/* AppHaat: Buyer Demand Board. Buyers post what they want to buy, sellers with a matching listing contact them. */
let demands = [], myDemandIds = new Set(), myLive = [], demTab = "all", demType = "all";
const DEM_ICON = '<svg class="ic" aria-hidden="true"><use href="#i-search"/></svg>';
const demBudget = (d) => (d.budget_max > 0 ? (d.budget_min > 0 ? cm(d.budget_min, d.currency) + " to " : "Up to ") + cm(d.budget_max, d.currency) : "Set your budget");
const DEM_TYPES = { any: "Any type", website: "Website", android: "Android app", ios: "iOS app", bot: "AI automation or bot" };
const DEM_CHIP = { all: "All", website: "Websites", android: "Android apps", ios: "iOS apps", bot: "AI & bots" };
const typeFits = (t, l) => t === "any" || (t === "website" ? l.type === "website" : t === "bot" ? l.type === "bot" : l.type === "app" && (l.platform === t || l.platform === "cross"));

async function loadDemands(){
  const { data } = await sb.from("demand_board").select("*").order("created_at", { ascending: false }).limit(60);
  demands = data || [];
  myDemandIds = new Set();
  if (user) { const r = await sb.from("demands").select("id").eq("user_id", user.id); (r.data || []).forEach(x => myDemandIds.add(x.id)); }
  myLive = [];
  if (user) { const l = await sb.from("listings").select("price,currency,type,platform").eq("owner_id", user.id).eq("status", "approved"); myLive = l.data || []; }
  renderDemandPreview();
}

/* mode: undefined = normal card, "static" = same card without the button, "preview" = live preview inside the form */
function demandCard(d, full, mode){
  const mine = myDemandIds.has(d.id);
  const match = !mode && !mine && myLive.some(l => typeFits(d.type, l) && convert(l.price, l.currency || "USD") <= convert(d.budget_max, d.currency));
  const keys = String(d.keywords || "").split(",").map(x => x.trim()).filter(Boolean).slice(0, 6);
  const fresh = !mode && Date.now() - new Date(d.created_at).getTime() < 2 * 864e5;
  const act = mode ? "" : mine ? '<span class="tag">Your request</span>' : `<button class="btn gold small demRespond" data-id="${esc(d.id)}">I have this</button>`;
  const resp = mode === "preview" ? "" : d.responses + (d.responses === 1 ? " response" : " responses");
  return `<article class="dcard${match ? " dc-match" : ""}">
    <div class="dc-top"><span class="dc-ic">${DEM_ICON}</span><div class="dc-main"><h3>${esc(d.title)}</h3><div class="dc-meta">${d.category ? esc(d.category) + " &middot; " : ""}${esc(mode === "preview" ? "Just now" : timeAgo(d.created_at))}</div></div><span class="tag">${esc(DEM_TYPES[d.type] || "Any type")}</span></div>
    <div class="dc-budget"><span>Budget</span><b>${esc(demBudget(d))}</b></div>
    ${keys.length ? `<div class="dc-keys">${keys.map(k => `<span>${esc(k)}</span>`).join("")}</div>` : ""}
    ${full && d.details ? `<p class="dc-det">${esc(d.details)}</p>` : ""}
    <div class="dc-foot"><span class="dc-resp">${fresh ? '<i class="dc-new">New</i>' : ""}${match ? '<i class="dc-m">Matches your listing</i>' : ""}${esc(resp)}</span>${act}</div></article>`;
}
function renderDemandPreview(){
  if (typeof renderLanding === "function") setTimeout(renderLanding, 0);
  $("demandPreview").innerHTML = demands.length ? '<div class="dgrid">' + demands.slice(0, 3).map(d => demandCard(d, false)).join("") + "</div>"
    : '<div class="empty"><b>No requests yet</b><br>Be the first to tell sellers what you want to buy.</div>';
  const c = $("demCount"); if (c) c.textContent = demands.length ? "(" + demands.length + ")" : "";
}

async function openDemands(){
  if (!$("demandsDlg").open) $("demandsDlg").showModal();
  $("demandsBody").innerHTML = '<div class="empty">Loading...</div>';
  await loadDemands();
  const tabs = `<div class="chips" style="margin-bottom:12px"><button class="chip demTab" data-tab="all" aria-pressed="${demTab === "all"}">All requests (${demands.length})</button><button class="chip demTab" data-tab="mine" aria-pressed="${demTab === "mine"}">My requests</button></div>`;
  if (demTab === "mine") {
    if (!user) { $("demandsBody").innerHTML = tabs + '<div class="empty">Log in to see your requests.</div>'; return; }
    const [r, c] = await Promise.all([sb.from("demands").select("*").eq("user_id", user.id).order("created_at", { ascending: false }), sb.from("demand_responses").select("demand_id")]);
    const cnt = {}; (c.data || []).forEach(x => { cnt[x.demand_id] = (cnt[x.demand_id] || 0) + 1; });
    $("demandsBody").innerHTML = tabs + '<div class="dgrid">' + ((r.data || []).map(d => {
      const live = d.status === "open" && new Date(d.expires_at) > new Date();
      return `<article class="dcard"><div class="dc-top"><span class="dc-ic">${DEM_ICON}</span><div class="dc-main"><h3>${esc(d.title)}</h3><div class="dc-meta">${esc(timeAgo(d.created_at))}</div></div><span class="tag">${live ? "Open" : "Closed"}</span></div>
        <div class="dc-budget"><span>Budget</span><b>${esc(demBudget(d))}</b></div>
        <div class="dc-foot"><span class="dc-resp">${cnt[d.id] || 0} ${(cnt[d.id] || 0) === 1 ? "response" : "responses"}</span><span class="row" style="margin:0"><button class="btn small ghost demDel" data-id="${esc(d.id)}">Remove</button><button class="btn small" data-open-inbox>Messages</button></span></div></article>`;
    }).join("") || '<div class="empty">You have not posted a request yet.</div>') + "</div>";
    return;
  }
  const n = (t) => demands.filter(d => t === "all" || d.type === t || d.type === "any").length;
  const chips = `<div class="chips" style="margin-bottom:12px">${["all", "website", "android", "ios", "bot"].map(t => `<button class="chip demType" data-t="${t}" aria-pressed="${demType === t}">${DEM_CHIP[t]} (${n(t)})</button>`).join("")}</div>`;
  const list = demands.filter(d => demType === "all" || d.type === demType || d.type === "any");
  $("demandsBody").innerHTML = tabs + '<div class="dem-cta"><div><b>Cannot find what you want?</b><span>Post your request and let sellers come to you.</span></div><button class="btn gold" id="demandPost2">Post what you want to buy</button></div>' + chips +
    '<div class="dgrid">' + (list.map(d => demandCard(d, true)).join("") || '<div class="empty">No requests match. Try another type.</div>') + "</div>";
}

function openDemandForm(){
  if (!user) { openAuth("login", "Log in to post a request."); return; }
  $("demForm").innerHTML = `<div class="dlg-head"><h2>What do you want to buy?</h2><button class="x" data-close aria-label="Close">&times;</button></div>
    <p class="hint" style="margin-top:0">Tell sellers what you are looking for. Sellers with a matching listing contact you in your Inbox.</p>
    <div class="dem-prev" id="demPrev"></div>
    <div class="fcard"><h3>1. What are you looking for?</h3>
      <label for="dTitle">Your request</label><input class="f" id="dTitle" maxlength="100" placeholder="e.g. WordPress blog under 20,000">
      <div class="fgrid"><div><label for="dType">Type</label><select class="f" id="dType">${Object.keys(DEM_TYPES).map(k => `<option value="${k}">${esc(DEM_TYPES[k])}</option>`).join("")}</select></div>
      <div><label for="dCat">Category (optional)</label><select class="f" id="dCat"><option value="">Any category</option>${CATEGORIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</select></div></div>
      <label for="dKeys">Keywords (optional, separate with commas)</label><input class="f" id="dKeys" maxlength="100" placeholder="WordPress, blog, travel"></div>
    <div class="fcard"><h3>2. Your budget</h3>
      <label for="dCur">Currency</label><select class="f" id="dCur"><option value="INR">Indian Rupee (&#8377;)</option><option value="USD">US Dollar ($)</option></select>
      <div class="fgrid"><div><label for="dMin">Minimum (optional)</label><input class="f" id="dMin" type="number" inputmode="decimal" min="0" step="any"></div>
      <div><label for="dMax">Maximum</label><input class="f" id="dMax" type="number" inputmode="decimal" min="0" step="any"></div></div></div>
    <div class="fcard"><h3>3. More details (optional)</h3>
      <textarea class="f" id="dDetails" maxlength="1000" placeholder="Traffic, revenue, age or anything else that matters to you"></textarea></div>
    <div class="msg" id="dMsg" role="status" aria-live="polite"></div>
    <div class="row"><button class="btn gold" id="dGo">Post request</button></div>
    <div class="safe">Sellers with a matching listing are notified. They contact you in your Inbox. Your request stays open for 30 days. You can remove it any time from Demand board, My requests.</div>`;
  demPreview();
  if (!$("demandFormDlg").open) $("demandFormDlg").showModal();
}
function demPreview(){
  const el = $("demPrev"); if (!el) return;
  const max = Number($("dMax").value), min = $("dMin").value === "" ? 0 : Number($("dMin").value), title = $("dTitle").value.trim();
  if (!title && !(max > 0)) { el.innerHTML = '<div class="hint">Your request will appear here as you type.</div>'; return; }
  el.innerHTML = demandCard({ id: "preview", title: title || "Your request", type: $("dType").value, category: $("dCat").value, keywords: $("dKeys").value, currency: $("dCur").value, budget_max: max > 0 ? max : 0, budget_min: min, created_at: new Date().toISOString(), responses: 0 }, false, "preview");
}
document.addEventListener("input", e => { if (e.target.closest && e.target.closest("#demForm")) demPreview(); });

async function openRespond(id){
  if (!user) { openAuth("login", "Log in to contact the buyer."); return; }
  const d = demands.find(x => x.id === id);
  if (!d) return;
  $("respBody").innerHTML = '<div class="empty">Loading...</div>';
  if (!$("respondDlg").open) $("respondDlg").showModal();
  const { data } = await sb.from("listings").select("id,title,price,currency,type,platform").eq("owner_id", user.id).eq("status", "approved");
  const mine = data || [];
  if (!mine.length) { $("respBody").innerHTML = '<div class="empty">You need a live listing to respond. Tap Sell to add one.</div>'; return; }
  const fit = (l) => typeFits(d.type, l) && convert(l.price, l.currency || "USD") <= convert(d.budget_max, d.currency);
  mine.sort((a, b) => fit(b) - fit(a));
  $("respBody").innerHTML = `${demandCard(d, true, "static")}
    <label for="rdList">Which of your listings fits?</label>
    <select class="f" id="rdList" data-did="${esc(d.id)}">${mine.map(l => `<option value="${esc(l.id)}">${esc(l.title)} (${esc(cm(l.price, l.currency))})${fit(l) ? " - matches" : ""}</option>`).join("")}</select>
    <label for="rdMsg">Message to the buyer (optional)</label><textarea class="f" id="rdMsg" maxlength="500" placeholder="Hi, I have a listing that matches your request."></textarea>
    <div class="msg" id="rdOut" role="status" aria-live="polite"></div>
    <div class="row"><button class="btn" id="rdGo">Contact the buyer</button></div>`;
}

document.addEventListener("click", async e => {
  const t = e.target;
  if (t.closest("#demandAll") || t.closest("#footDemand") || t.closest("#pgoDemand")) { if (t.closest("#pgoDemand")) $("profDlg").close(); if (t.closest("#footDemand")) e.preventDefault(); demTab = "all"; openDemands(); return; }
  if (t.closest("#demandPost") || t.closest("#demandPost2")) { openDemandForm(); return; }
  const rs = t.closest(".demRespond"); if (rs) { openRespond(rs.dataset.id); return; }
  const tb = t.closest(".demTab"); if (tb) { demTab = tb.dataset.tab; openDemands(); return; }
  const ty = t.closest(".demType"); if (ty) { demType = ty.dataset.t; openDemands(); return; }
  if (t.closest("[data-open-inbox]")) { $("demandsDlg").close(); openInbox(); return; }
  const dl = t.closest(".demDel");
  if (dl) {
    if (!confirm("Remove this request? Sellers will no longer see it. Chats you already started stay in your Inbox.")) return;
    const r = await sb.from("demands").delete().eq("id", dl.dataset.id).select("id");
    toast(r.error || !r.data.length ? "Could not remove the request." : "Request removed.");
    loadDemands(); openDemands();
    return;
  }
  if (t.closest("#dGo")) {
    const m = $("dMsg"), title = $("dTitle").value.trim(), max = Number($("dMax").value), min = $("dMin").value === "" ? null : Number($("dMin").value);
    m.className = "msg err";
    if (title.length < 5) { m.textContent = "Write what you want to buy (at least 5 letters)."; return; }
    if (!(max > 0)) { m.textContent = "Enter your maximum budget."; return; }
    if (min !== null && (!(min >= 0) || min > max)) { m.textContent = "The minimum budget must be between 0 and your maximum."; return; }
    $("dGo").disabled = true; m.className = "msg"; m.textContent = "Posting...";
    const { error } = await sb.from("demands").insert({ user_id: user.id, title, type: $("dType").value, category: $("dCat").value || null, keywords: $("dKeys").value.trim() || null, currency: $("dCur").value, budget_max: max, budget_min: min, details: $("dDetails").value.trim() || null });
    $("dGo").disabled = false;
    if (error) { m.className = "msg err"; m.textContent = error.message; return; }
    $("demandFormDlg").close(); toast("Request posted. Sellers with matching listings are being notified.");
    demTab = "mine"; openDemands();
    return;
  }
  if (t.closest("#rdGo")) {
    const m = $("rdOut"); $("rdGo").disabled = true; m.className = "msg"; m.textContent = "Sending...";
    const { error } = await sb.rpc("respond_to_demand", { did: $("rdList").dataset.did, lid: $("rdList").value, msg: $("rdMsg").value.trim() || null });
    $("rdGo").disabled = false;
    if (error) { m.className = "msg err"; m.textContent = error.message; return; }
    $("respondDlg").close(); $("demandsDlg").close(); toast("Sent. The buyer can reply in your Inbox."); openInbox();
  }
});

loadDemands();
