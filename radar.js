/* AppHaat Radar: scan a product, get a launch kit for each platform, and see where visitors come from */
let rdProj = null, rdItems = {}, rdCodes = {}, rdTab = "kit", rdPending = "", rdStepT = null, rdSaveT = {};
const RD_SRC = { ph: "producthunt", hn: "hackernews", reddit: "reddit", bl: "betalist", ih: "indiehackers", seo: "search" };
const rdHost = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return String(u || ""); } };
const rdList = (a) => `<ul class="dlist">${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
const rdShort = (id) => (rdCodes[id] ? radarLink(rdCodes[id]) : "");
const rdTag = (id) => "utm_source=" + RD_SRC[id] + "&utm_medium=radar&utm_campaign=apphaat_radar";
/* The link to put on each platform. A website gets campaign tags. A Play Store page gets a referrer. Other store pages get a counted short link. */
function rdMainLink(id){
  const u = rdProj.url;
  if (rdProj.kind === "website") return u + (u.includes("?") ? "&" : "?") + rdTag(id);
  if (rdProj.kind === "play") return u + (u.includes("?") ? "&" : "?") + "referrer=" + enc(rdTag(id));
  return rdShort(id) || u;
}
const rdIcon = (p, cls) => { const u = safeUrl(p.icon_url); return `<span class="${cls}">${u ? `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : esc((p.name || "?").charAt(0).toUpperCase())}</span>`; };
const rdRing = (n) => `<div class="rd-ring ${n >= 80 ? "ok" : n < 50 ? "low" : ""}" style="--p:${n}"><b>${n}</b></div>`;

function openRadar(url){
  if (!user) { rdPending = url || ""; openAuth("login", "Log in to use AppHaat Radar. It is free."); return; }
  if (!$("radarDlg").open) $("radarDlg").showModal();
  const u = url || rdPending; rdPending = "";
  rdHome(u);
}
const rdResume = () => { if (rdPending && user) openRadar(rdPending); };

async function rdHome(prefill){
  rdProj = null; clearInterval(rdStepT);
  $("radarBody").innerHTML = '<div class="empty">Loading...</div>';
  const { data } = await sb.from("radar_projects").select("id,url,name,icon_url,score,kind,details,created_at").eq("user_id", user.id).order("created_at", { ascending: false });
  const ids = (data || []).map((p) => p.id), done = {};
  if (ids.length) ((await sb.from("radar_items").select("project_id,status").in("project_id", ids)).data || []).forEach((x) => { if (x.status === "launched") done[x.project_id] = (done[x.project_id] || 0) + 1; });
  $("radarBody").innerHTML = `<div class="dlg-head"><h2>AppHaat Radar</h2><button class="x" data-close aria-label="Close">&times;</button></div>
    <div class="rd-hero"><div class="rd-sweep" aria-hidden="true"></div><div><b>Launch your product. See where your users come from.</b><span>Paste a link. Radar checks it, picks the 5 launch platforms that fit your product best, writes a kit for each, adds Google SEO, and counts the taps on your links.</span></div></div>
    <label for="rdUrl">Your product link</label>
    <input class="f" id="rdUrl" type="text" inputmode="url" autocapitalize="off" placeholder="https://yourproduct.com or a Play Store link" value="${esc(prefill || "")}">
    <div class="msg" id="rdMsg" role="status" aria-live="polite"></div>
    <div class="row"><button class="btn gold" id="rdScan">Scan my product</button></div>
    <div class="hint">Free. We open your public page the way a visitor does. We never post anything for you.</div>
    <h3 style="font-size:17px;margin:20px 0 8px">Your products</h3>
    ${(data || []).map((p) => `<div class="mine rd-card">${rdIcon(p, "rd-ic")}<div class="rd-meta"><b>${esc(p.name || rdHost(p.url))}</b><small>${esc(rdHost(p.url))}</small><span class="hint">Launched on ${done[p.id] || 0} of ${(((p.details || {}).picks || []).length || 5) + 1} platforms</span></div>${p.score != null ? rdRing(p.score) : ""}<button class="btn small rdOpen" data-id="${esc(p.id)}">Open</button></div>`).join("") || '<div class="empty">No products yet. Paste your link above to start.</div>'}`;
}

function rdScanning(url){
  const steps = ["Opening your page", "Checking Google basics", "Checking trust and speed", "Writing your launch kit"];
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

async function rdOpen(id){
  if (!$("radarDlg").open) $("radarDlg").showModal();
  $("radarBody").innerHTML = '<div class="empty">Loading...</div>';
  const [p, it, lk] = await Promise.all([sb.from("radar_projects").select("*").eq("id", id).maybeSingle(), sb.from("radar_items").select("*").eq("project_id", id), sb.from("radar_links").select("platform,code").eq("project_id", id)]);
  if (!p.data) { rdHome(); return; }
  rdProj = p.data; rdItems = {}; rdCodes = {};
  (it.data || []).forEach((x) => { rdItems[x.platform] = x; }); (lk.data || []).forEach((x) => { rdCodes[x.platform] = x.code; });
  await Promise.all(rdPicks().filter((x) => x !== "seo" && !rdCodes[x]).map(async (x) => { const r = await sb.rpc("radar_link", { pid: id, plat: x }); if (!r.error) rdCodes[x] = r.data; }));
  rdRender();
}

function rdRender(){
  const p = rdProj, a = radarAudit(p.scan || {});
  $("radarBody").innerHTML = `<div class="dlg-head"><h2>AppHaat Radar</h2><button class="x" data-close aria-label="Close">&times;</button></div>
    <button class="btn ghost small rdBack">&larr; My products</button>
    <div class="rd-top">${rdIcon(p, "rd-ic big")}<div class="rd-meta"><b>${esc(p.name || rdHost(p.url))}</b><small>${esc(rdHost(p.url))}</small><span class="hint">${esc(radarGrade(a.score))}</span></div>${rdRing(a.score)}</div>
    <div class="chips" style="margin:12px 0"><button class="chip rdTab" data-t="kit" aria-pressed="${rdTab === "kit"}">Launch kit</button><button class="chip rdTab" data-t="check" aria-pressed="${rdTab === "check"}">Checkup</button><button class="chip rdTab" data-t="stats" aria-pressed="${rdTab === "stats"}">Analytics</button></div>
    <div id="rdTabBody">${rdTab === "kit" ? rdKitHtml() : rdTab === "check" ? rdCheckHtml(a) : '<div class="empty">Loading...</div>'}</div>`;
  if (rdTab === "kit") rdCounters(); if (rdTab === "stats") rdStatsLoad();
}

/* ---------- which platforms to show ---------- */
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

/* ---------- launch kit ---------- */
function rdKit(pl){
  const saved = rdItems[pl.id] && rdItems[pl.id].content;
  return saved && Object.keys(saved).length ? saved : pl.kit(rdProj.details || {}, rdMainLink(pl.id), rdProj.scan || {}, rdShort(pl.id));
}
function rdDetailsHtml(){
  const d = rdProj.details || {};
  return `<details class="inq" ${d.why ? "" : "open"}><summary>Your product details (this is what the kits are written from)</summary>
    <div class="hint">Add why you built it and who it is for. It makes every kit much better.</div>
    <label for="rdName">Name</label><input class="f" id="rdName" maxlength="60" value="${esc(d.name)}">
    <label for="rdTagl">One line (what it does)</label><input class="f" id="rdTagl" maxlength="140" value="${esc(d.tagline)}">
    <label for="rdCat">Category</label><select class="f" id="rdCat">${RADAR_CATS.map((c) => `<option ${c === d.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
    <label for="rdAbout">About (2 or 3 sentences)</label><textarea class="f" id="rdAbout" maxlength="500">${esc(d.about)}</textarea>
    <div class="rd-why"><b>Why we ask these two questions</b><p>Launch sites like Product Hunt, Hacker News and Reddit react to a real story and a clear audience, not to a list of features. Radar can read your page, but it cannot know <b>why you built it</b> or <b>who it is for</b>. Only you know that. Your answers go into your first comment and your post. Two short lines are enough. If you skip them, those parts stay in [brackets] and you fill them before you launch.</p></div>
    <label for="rdWhy">Why did you build it? (one line, like telling a friend)</label><input class="f" id="rdWhy" maxlength="200" value="${esc(d.why)}" placeholder="Example: I run a small shop and was tired of answering the same WhatsApp questions all day.">
    <label for="rdWho">Who is it for?</label><input class="f" id="rdWho" maxlength="150" value="${esc(d.who)}" placeholder="Example: Small shop owners who sell on WhatsApp.">
    <label for="rdPoints">What it does (one point on each line)</label><textarea class="f" id="rdPoints" maxlength="400">${esc(d.points)}</textarea>
    <label for="rdKeys">Keywords (comma separated)</label><input class="f" id="rdKeys" maxlength="200" value="${esc(d.keys)}">
    <div class="row"><button class="btn small" id="rdRegen">Update all kits</button></div></details>`;
}
function rdCard(pl, why){
  const c = rdKit(pl), it = rdItems[pl.id] || {}, launched = it.status === "launched", main = rdMainLink(pl.id), short = rdShort(pl.id);
  const left = radarLeft(c);
  return `<article class="rdp" data-p="${pl.id}">
    <div class="rdp-head"><span class="rdp-mark" style="background:${pl.color}">${esc(pl.mark)}</span><div><b>${esc(pl.name)}</b><small>${esc(pl.best)}</small></div><span class="tag ${launched ? "rd-launched" : ""}">${launched ? "Launched" : "To do"}</span></div>
    ${why ? `<div class="rdp-why"><b>Why Radar picked it:</b> ${esc(why)}</div>` : ""}
    <div class="rdp-prev">${rdIcon(rdProj, "rd-ic")}<div><b>${esc(c.name || rdProj.name)}</b><small>${esc(c.tagline || c.titleTag || c.title || rdProj.tagline || "")}</small></div></div>
    ${pl.fields.map((f) => `<div class="rdf"><div class="rdf-top"><label for="rdf-${pl.id}-${f.k}">${esc(f.label)}${f.soft ? " (suggested)" : ""}</label><span class="rdf-n" id="rdn-${pl.id}-${f.k}"></span></div>
      ${f.long ? `<textarea class="f${f.code ? " code" : ""}" rows="${f.code ? 8 : 4}" id="rdf-${pl.id}-${f.k}" data-p="${pl.id}" data-k="${f.k}">${esc(c[f.k] || "")}</textarea>` : `<input class="f" id="rdf-${pl.id}-${f.k}" data-p="${pl.id}" data-k="${f.k}" value="${esc(c[f.k] || "")}">`}
      <button class="btn small ghost rdCopy" data-p="${pl.id}" data-k="${f.k}">Copy</button></div>`).join("")}
    ${left ? '<div class="safe">Fill the parts in [brackets] before you launch. Those are things only you know.</div>' : ""}
    ${pl.seo ? "" : `${short ? `<div class="rdp-link"><span>Radar link (counts taps)</span><code>${esc(short)}</code><button class="btn small ghost rdCopyV" data-v="${esc(short)}">Copy</button></div>` : ""}
    ${short && short === main ? "" : `<div class="rdp-link"><span>Real website link</span><code>${esc(main)}</code><button class="btn small ghost rdCopyV" data-v="${esc(main)}">Copy</button></div>`}
    <div class="hint">Put the Radar link in your text or comment, so Radar can count the taps. Use the real website link where a site asks for your website address.</div>
    <div class="rdf"><div class="rdf-top"><label for="rdf-${pl.id}-_post">After you launch: paste the link of your post</label></div><input class="f" id="rdf-${pl.id}-_post" data-p="${pl.id}" data-k="_post" value="${esc(c._post || "")}" placeholder="https://..."></div>`}
    <details class="inq"><summary>Do and do not</summary><p><b>Do</b></p>${rdList(pl.dos)}<p><b>Do not</b></p>${rdList(pl.donts)}</details>
    <div class="row"><button class="btn gold rdLaunch" data-p="${pl.id}">Launch now</button><button class="btn small ghost rdAll" data-p="${pl.id}">Copy everything</button><button class="btn small ghost rdDone" data-p="${pl.id}">${launched ? "Mark as not launched" : "Mark as launched"}</button></div>
    <div class="hint">${esc(pl.when)}${pl.how ? ". " + esc(pl.how) : ""}</div>${pl.seo ? "" : `<button class="btn small ghost rdDrop" data-p="${pl.id}">Remove from my list</button>`}</article>`;
}
function rdKitHtml(){
  const info = rdInfo(), picks = rdPicks(), more = [...info.more, ...info.picks].filter((id) => !picks.includes(id)).slice(0, 8);
  return `<p class="hint" style="margin-top:0">Radar looked at your product and picked the platforms that fit it best. Every word is a draft you can change. Tap <b>Launch now</b> to copy your text and open the platform.</p>${rdDetailsHtml()}
    ${picks.map((id) => rdCard(radarPlatform(id), id === "seo" ? "Every product needs to be found on Google, and it is free." : info.why[id])).join("")}
    ${more.length ? `<h3 class="rd-area">More places that could fit</h3><div class="rd-more">${more.map((id) => { const pl = radarPlatform(id); return `<div class="rd-more-row"><span class="rdp-mark sm" style="background:${pl.color}">${esc(pl.mark)}</span><div><b>${esc(pl.name)}</b><small>${esc(info.why[id] || pl.best)}</small></div><button class="btn small ghost rdAdd" data-p="${id}">Add</button></div>`; }).join("")}</div>` : ""}`;
}
function rdCounters(){
  RADAR_PLATFORMS.forEach((pl) => pl.fields.forEach((f) => {
    const el = document.getElementById("rdf-" + pl.id + "-" + f.k), n = document.getElementById("rdn-" + pl.id + "-" + f.k); if (!el || !n) return;
    const len = el.value.length; n.textContent = len + " / " + f.max; n.className = "rdf-n" + (len > f.max ? " over" : "");
    el.classList.toggle("rd-todo", /\[[^\]]{4,}\]/.test(el.value));
  }));
}
function rdPersist(id){
  clearTimeout(rdSaveT[id]);
  rdSaveT[id] = setTimeout(() => { const it = rdItems[id] || {}; sb.from("radar_items").upsert({ project_id: rdProj.id, platform: id, content: it.content, status: it.status || "todo", launched_at: it.launched_at || null }, { onConflict: "project_id,platform" }); }, 700);
}
function rdText(pl){ const c = rdKit(pl); return pl.fields.map((f) => f.label + ":\n" + (c[f.k] || "")).join("\n\n"); }
const rdCopy = (t, msg) => { try { navigator.clipboard.writeText(t).then(() => toast(msg || "Copied."), () => toast("Could not copy. Press and hold the text to copy it.")); } catch (e) { toast("Could not copy. Press and hold the text to copy it."); } };

async function rdRegen(){
  const v = (id) => $(id).value.trim(), d = { name: v("rdName"), tagline: v("rdTagl"), cat: v("rdCat"), about: v("rdAbout"), why: v("rdWhy"), who: v("rdWho"), points: v("rdPoints"), keys: v("rdKeys") };
  if (!d.name || !d.tagline) { toast("Add a name and one line first."); return; }
  if (!confirm("Write all the kits again from these details? Changes you made inside a kit will be replaced, and the platforms are chosen again.")) return;
  d.picks = radarPick(rdProj.scan || {}, d).picks;
  await sb.from("radar_projects").update({ details: d, name: d.name, tagline: d.tagline, category: d.cat, updated_at: new Date().toISOString() }).eq("id", rdProj.id);
  await sb.from("radar_items").update({ content: {} }).eq("project_id", rdProj.id);
  rdProj = { ...rdProj, details: d, name: d.name, tagline: d.tagline, category: d.cat };
  Object.keys(rdItems).forEach((k) => { rdItems[k].content = {}; });
  rdRender(); toast("All kits were updated.");
}

document.addEventListener("input", (e) => {
  const t = e.target; if (!t.dataset || !t.dataset.p || !t.dataset.k || !rdProj) return;
  const pl = radarPlatform(t.dataset.p); if (!pl) return;
  const c = { ...rdKit(pl), [t.dataset.k]: t.value };
  rdItems[pl.id] = { ...(rdItems[pl.id] || {}), platform: pl.id, content: c };
  rdCounters(); rdPersist(pl.id);
});

document.addEventListener("click", async (e) => {
  const t = e.target;
  if (t.closest("#rdScan")) { rdDoScan($("rdUrl").value); return; }
  if (t.closest("#radarGo")) { openRadar(($("radarUrl") || {}).value || ""); return; }
  const op = t.closest(".rdOpen"); if (op) { rdTab = "kit"; rdOpen(op.dataset.id); return; }
  if (t.closest(".rdBack")) { rdHome(); return; }
  const tb = t.closest(".rdTab"); if (tb) { rdTab = tb.dataset.t; rdRender(); return; }
  if (!rdProj) return;
  if (t.closest("#rdRegen")) { rdRegen(); return; }
  const cp = t.closest(".rdCopy"); if (cp) { rdCopy(document.getElementById("rdf-" + cp.dataset.p + "-" + cp.dataset.k).value); return; }
  const cv = t.closest(".rdCopyV"); if (cv) { rdCopy(cv.dataset.v, "Link copied."); return; }
  const ca = t.closest(".rdAll"); if (ca) { rdCopy(rdText(radarPlatform(ca.dataset.p)), "Everything was copied."); return; }
  const ln = t.closest(".rdLaunch");
  if (ln) {
    const pl = radarPlatform(ln.dataset.p), c = rdKit(pl);
    if (radarLeft(c) && !confirm("Some parts in [brackets] are still empty. Launch anyway?")) return;
    try { navigator.clipboard.writeText(rdText(pl)); } catch (er) {}
    window.open(pl.submit(c, rdMainLink(pl.id)), "_blank", "noopener");
    toast("Your text was copied. Paste it into the form.");
    track("radar_launch", { p: pl.id });
    return;
  }
  const ad = t.closest(".rdAdd"); if (ad) { const x = ad.dataset.p; if (!rdCodes[x]) { const r = await sb.rpc("radar_link", { pid: rdProj.id, plat: x }); if (!r.error) rdCodes[x] = r.data; } await rdSavePicks([...rdPicks(), x]); rdRender(); toast("Added to your list."); return; }
  const dp = t.closest(".rdDrop"); if (dp) { await rdSavePicks(rdPicks().filter((x) => x !== dp.dataset.p)); rdRender(); toast("Removed from your list."); return; }
  const dn = t.closest(".rdDone");
  if (dn) {
    const id = dn.dataset.p, was = (rdItems[id] || {}).status === "launched";
    rdItems[id] = { ...(rdItems[id] || {}), platform: id, content: rdKit(radarPlatform(id)), status: was ? "todo" : "launched", launched_at: was ? null : new Date().toISOString() };
    await sb.from("radar_items").upsert({ project_id: rdProj.id, platform: id, content: rdItems[id].content, status: rdItems[id].status, launched_at: rdItems[id].launched_at }, { onConflict: "project_id,platform" });
    rdRender(); toast(was ? "Marked as not launched." : "Nice! Marked as launched.");
  }
});
