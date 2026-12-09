/* AppHaat Radar: the shell (your products, scanning, and the three tabs) */
let rdProj = null, rdItems = {}, rdCodes = {}, rdTab = "kit", rdSub = "", rdPending = "", rdStepT = null;
const RD_SRC = { ph: "producthunt", hn: "hackernews", reddit: "reddit", bl: "betalist", ih: "indiehackers", seo: "search" };
const rdHost = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return String(u || ""); } };
const rdList = (a) => `<ul class="dlist">${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
const rdShort = (id) => (rdCodes[id] ? radarLink(rdCodes[id]) : "");
const rdTag = (id) => "utm_source=" + (RD_SRC[id] || id) + "&utm_medium=radar&utm_campaign=apphaat_radar";
/* the real website link for each platform: a website gets campaign tags, a Play Store page gets a referrer */
function rdMainLink(id){
  const u = rdProj.url;
  if (rdProj.kind === "website") return u + (u.includes("?") ? "&" : "?") + rdTag(id);
  if (rdProj.kind === "play") return u + (u.includes("?") ? "&" : "?") + "referrer=" + enc(rdTag(id));
  return rdShort(id) || u;
}
const rdIcon = (p, cls) => { const u = safeUrl(p.icon_url); return `<span class="${cls}">${u ? `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : esc((p.name || "?").charAt(0).toUpperCase())}</span>`; };
const rdRing = (n) => `<div class="rd-ring ${n >= 80 ? "ok" : n < 50 ? "low" : ""}" style="--p:${n}"><b>${n}</b></div>`;
const rdTop = () => { const d = document.getElementById("radarDlg"); if (d) d.scrollTop = 0; const b = document.getElementById("radarBody"); if (b) b.scrollTop = 0; };

function openRadar(url){
  if (!user) { rdPending = url || ""; openAuth("login", "Log in to use AppHaat Radar. It is free."); return; }
  if (!$("radarDlg").open) $("radarDlg").showModal();
  const u = url || rdPending; rdPending = "";
  rdHome(u);
}
const rdResume = () => { if (rdPending && user) openRadar(rdPending); };

async function rdHome(prefill){
  rdProj = null; rdSub = ""; clearInterval(rdStepT);
  $("radarBody").innerHTML = '<div class="empty">Loading...</div>';
  const { data } = await sb.from("radar_projects").select("id,url,name,icon_url,score,kind,details,created_at").eq("user_id", user.id).order("created_at", { ascending: false });
  const ids = (data || []).map((p) => p.id), done = {};
  if (ids.length) ((await sb.from("radar_items").select("project_id,status").in("project_id", ids)).data || []).forEach((x) => { if (x.status === "launched") done[x.project_id] = (done[x.project_id] || 0) + 1; });
  $("radarBody").innerHTML = `<div class="dlg-head"><h2>AppHaat Radar</h2><button class="x" data-close aria-label="Close">&times;</button></div>
    <div class="rd-hero"><div class="rd-sweep" aria-hidden="true"></div><div><b>Launch your product. See where your users come from.</b><span>Paste a link. Radar checks it, picks the 5 launch platforms that fit your product best, writes the text for each, and counts the taps on your links.</span></div></div>
    <label for="rdUrl">Your product link</label>
    <input class="f" id="rdUrl" type="text" inputmode="url" autocapitalize="off" placeholder="https://yourproduct.com or a Play Store link" value="${esc(prefill || "")}">
    <div class="msg" id="rdMsg" role="status" aria-live="polite"></div>
    <div class="row"><button class="btn gold" id="rdScan">Scan my product</button></div>
    <div class="hint">Free. We open your public page the way a visitor does. We never post anything for you.</div>
    <h3 style="font-size:17px;margin:20px 0 8px">Your products</h3>
    ${(data || []).map((p) => `<div class="mine rd-card">${rdIcon(p, "rd-ic")}<div class="rd-meta"><b>${esc(p.name || rdHost(p.url))}</b><small>${esc(rdHost(p.url))}</small><span class="hint">Launched on ${done[p.id] || 0} of ${((p.details || {}).picks || []).length || 5}</span></div>${p.score != null ? rdRing(p.score) : ""}<div class="rd-btns"><button class="btn small rdOpen" data-id="${esc(p.id)}">Open</button><button class="btn small ghost rdDel" data-id="${esc(p.id)}" aria-label="Remove this product">Remove</button></div></div>`).join("") || '<div class="empty">No products yet. Paste your link above to start.</div>'}`;
}

function rdScanning(url){
  const steps = ["Opening your page", "Checking Google basics", "Checking trust and speed", "Writing your launch texts"];
  $("radarBody").innerHTML = `<div class="dlg-head"><h2>AppHaat Radar</h2><button class="x" data-close aria-label="Close">&times;</button></div>
    <div class="rd-scanning"><div class="rd-radar" aria-hidden="true"><i></i></div><h3>Scanning ${esc(rdHost(url))}</h3><p class="hint">This takes about 10 seconds.</p>
    <ul class="rd-steps">${steps.map((s, i) => `<li class="${i === 0 ? "on" : ""}">${esc(s)}</li>`).join("")}</ul></div>`;
  let n = 0; clearInterval(rdStepT);
  rdStepT = setInterval(() => { n = Math.min(n + 1, steps.length - 1); document.querySelectorAll(".rd-steps li").forEach((li, i) => { li.className = i < n ? "done" : i === n ? "on" : ""; }); }, 2200);
}
async function rdScanCall(url){
  const r = await sb.functions.invoke("radar-scan", { body: { url } });
  if (r.error) {
    let m = ""; try { const j = await r.error.context.json(); m = j.error || j.message || ""; } catch (e) {}
    return { ok: false, error: /not found/i.test(m) || !m ? "Radar's scan is not switched on yet. Please tell the AppHaat team." : m };
  }
  return r.data || { ok: false, error: "The scan did not answer. Please try again." };
}
async function rdDoScan(rawUrl){
  let url = String(rawUrl || "").trim();
  const say = (t) => { const m = $("rdMsg"); if (m) { m.className = "msg err"; m.textContent = t; } else toast(t); };
  if (!url) { say("Paste your product link first."); return; }
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  if (!/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(url)) { say("That does not look like a web address."); return; }
  track("radar_scan", {});
  rdScanning(url);
  const res = await rdScanCall(url);
  clearInterval(rdStepT);
  if (!res.ok) { await rdHome(url); say(res.error); return; }
  const id = await rdSaveScan(res.facts, url);
  if (!id) { await rdHome(url); say("Could not save your product. You can keep up to 5 products. Remove one first."); return; }
  rdTab = "kit"; await rdOpen(id);
}
async function rdSaveScan(f, url){
  const host = rdHost(f.finalUrl || url), d = radarDefaults(f, host), a = radarAudit(f);
  d.picks = radarPick(f, d).picks;
  const row = { url: f.finalUrl || url, name: d.name, tagline: d.tagline, icon_url: f.icon || (f.og && f.og.image) || "", kind: f.kind || "website", category: d.cat, details: d, scan: f, score: a.score, updated_at: new Date().toISOString() };
  const ex = await sb.from("radar_projects").select("id,details").eq("user_id", user.id).eq("url", row.url).maybeSingle();
  if (ex.data) {
    const keep = {}; Object.keys(ex.data.details || {}).forEach((k) => { if (String(ex.data.details[k] || "").trim()) keep[k] = ex.data.details[k]; });
    row.details = { ...d, ...keep }; row.name = row.details.name; row.tagline = row.details.tagline; row.category = row.details.cat;
    const up = await sb.from("radar_projects").update(row).eq("id", ex.data.id);
    return up.error ? null : ex.data.id;
  }
  const ins = await sb.from("radar_projects").insert({ ...row, user_id: user.id }).select("id").single();
  return ins.error ? null : ins.data.id;
}

/* which platforms are on this product's list */
function rdInfo(){ return radarPick(rdProj.scan || {}, rdProj.details || {}); }
function rdPicks(){
  const d = rdProj.details || {};
  let p = (Array.isArray(d.picks) ? d.picks : []).filter((id) => radarPlatform(id) && id !== "seo");
  if (!p.length) p = rdInfo().picks;
  return [...p, "seo"];
}
async function rdSavePicks(picks){
  const d = { ...(rdProj.details || {}), picks: picks.filter((x) => x !== "seo") };
  rdProj = { ...rdProj, details: d };
  await sb.from("radar_projects").update({ details: d }).eq("id", rdProj.id);
}

async function rdOpen(id){
  if (!$("radarDlg").open) $("radarDlg").showModal();
  $("radarBody").innerHTML = '<div class="empty">Loading...</div>';
  const [p, it, lk] = await Promise.all([sb.from("radar_projects").select("*").eq("id", id).maybeSingle(), sb.from("radar_items").select("*").eq("project_id", id), sb.from("radar_links").select("platform,code").eq("project_id", id)]);
  if (!p.data) { rdHome(); return; }
  rdProj = p.data; rdItems = {}; rdCodes = {}; rdSub = "";
  (it.data || []).forEach((x) => { rdItems[x.platform] = x; }); (lk.data || []).forEach((x) => { rdCodes[x.platform] = x.code; });
  await Promise.all(rdPicks().filter((x) => x !== "seo" && !rdCodes[x]).map(async (x) => { const r = await sb.rpc("radar_link", { pid: id, plat: x }); if (!r.error) rdCodes[x] = r.data; }));
  rdRender();
}

function rdRender(){
  const p = rdProj, a = radarAudit(p.scan || {}), deep = rdTab === "kit" && rdSub;
  let body = '<div class="empty">Loading...</div>';
  if (rdTab === "kit") body = rdSub === "details" ? rdDetailsScreen() : rdSub ? rdPlatformScreen(rdSub) : rdListScreen();
  else if (rdTab === "check") body = rdCheckHtml(a);
  $("radarBody").innerHTML = `<div class="dlg-head"><h2>AppHaat Radar</h2><button class="x" data-close aria-label="Close">&times;</button></div>
    ${deep ? "" : `<button class="btn ghost small rdBack">&larr; My products</button>
    <div class="rd-top">${rdIcon(p, "rd-ic big")}<div class="rd-meta"><b>${esc(p.name || rdHost(p.url))}</b><small>${esc(rdHost(p.url))}</small><span class="hint">Your product score: ${esc(radarGrade(a.score))}</span></div>${rdRing(a.score)}</div>
    <div class="rd-tabs" role="tablist"><button class="rdTab" data-t="kit" aria-pressed="${rdTab === "kit"}">Launch</button><button class="rdTab" data-t="check" aria-pressed="${rdTab === "check"}">Checkup</button><button class="rdTab" data-t="stats" aria-pressed="${rdTab === "stats"}">Results</button></div>`}
    <div id="rdTabBody">${body}</div>`;
  if (deep) rdCounters();
  if (rdTab === "stats") rdStatsLoad();
}

document.addEventListener("click", (e) => {
  const t = e.target;
  if (t.closest("#rdScan")) { rdDoScan($("rdUrl").value); return; }
  if (t.closest("#radarGo")) { openRadar(($("radarUrl") || {}).value || ""); return; }
  const op = t.closest(".rdOpen"); if (op) { rdTab = "kit"; rdOpen(op.dataset.id); return; }
  const rm = t.closest(".rdDel");
  if (rm) { if (!confirm("Remove this product from Radar? Its launch texts and link counts will be deleted.")) return; sb.from("radar_projects").delete().eq("id", rm.dataset.id).then((r) => { toast(r.error ? "Could not remove it." : "Removed."); rdHome(); }); return; }
  if (t.closest(".rdBack")) { rdHome(); return; }
  const tb = t.closest(".rdTab"); if (tb && rdProj) { rdTab = tb.dataset.t; rdSub = ""; rdRender(); rdTop(); return; }
});
