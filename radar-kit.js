/* AppHaat Radar: the list of platforms, one page for each platform, and your product details */
const RD_LINKFIELD = { ph: "comment", reddit: "body", ih: "body" };   /* the text where the Radar link goes */
const rdSaveT = {};
const rdShortWhy = (t) => clipWords(String(t || "").split(/(?<=[.!?])\s/)[0], 76);

function rdKit(pl){
  const saved = rdItems[pl.id] && rdItems[pl.id].content;
  return saved && Object.keys(saved).length ? saved : pl.kit(rdProj.details || {}, rdMainLink(pl.id), rdProj.scan || {}, rdShort(pl.id));
}
function rdPersist(id){
  clearTimeout(rdSaveT[id]);
  rdSaveT[id] = setTimeout(() => { const it = rdItems[id] || {}; sb.from("radar_items").upsert({ project_id: rdProj.id, platform: id, content: it.content, status: it.status || "todo", launched_at: it.launched_at || null }, { onConflict: "project_id,platform" }); }, 600);
}
/* the Radar link must be inside the text, or the taps cannot be counted. We add it ourselves, so nobody has to remember. */
function rdHasLink(pl){ const f = RD_LINKFIELD[pl.id], s = rdShort(pl.id); return !f || !s || String(rdKit(pl)[f] || "").includes(s); }
function rdAddLink(pl){
  const f = RD_LINKFIELD[pl.id], s = rdShort(pl.id); if (!f || !s || rdHasLink(pl)) return false;
  const c = rdKit(pl);
  rdItems[pl.id] = { ...(rdItems[pl.id] || {}), platform: pl.id, content: { ...c, [f]: String(c[f] || "").trim() + "\n\nTry it here: " + s } };
  rdPersist(pl.id); return true;
}
const rdText = (pl) => { const c = rdKit(pl); return pl.fields.map((f) => f.label + ":\n" + (c[f.k] || "")).join("\n\n"); };
const rdCopy = (t, msg) => { try { navigator.clipboard.writeText(t).then(() => toast(msg || "Copied."), () => toast("Could not copy. Press and hold the text to copy it.")); } catch (e) { toast("Could not copy. Press and hold the text to copy it."); } };

/* ---------- screen 1: the list ---------- */
function rdListScreen(){
  const info = rdInfo(), picks = rdPicks(), shown = picks.filter((id) => id !== "seo"), d = rdProj.details || {};
  const launched = shown.filter((id) => (rdItems[id] || {}).status === "launched").length;
  const row = (id, why) => { const pl = radarPlatform(id), st = (rdItems[id] || {}).status === "launched";
    return `<button class="rdl" data-p="${id}"><span class="rdp-mark" style="background:${pl.color}">${esc(pl.mark)}</span><span class="rdl-t"><b>${esc(pl.name)}</b><small>${esc(why)}</small></span><span class="tag ${st ? "rd-launched" : ""}">${st ? "Launched" : "To do"}</span><span class="rdl-go" aria-hidden="true">&rsaquo;</span></button>`; };
  const more = [...info.more, ...info.picks].filter((id) => !picks.includes(id)).slice(0, 8);
  return `<div class="rd-prog"><div><b>${launched} of ${shown.length}</b> launched</div><div class="rd-bar"><i style="width:${Math.round(launched * 100 / Math.max(1, shown.length))}%"></i></div></div>
    <button class="rd-prod rdDetails">${rdIcon(rdProj, "rd-ic")}<span class="rdl-t"><b>${esc(d.name || rdProj.name)}</b><small>${esc(d.tagline || "")}</small>${d.why && d.who ? "" : '<small class="rd-warnline">Add why you built it and who it is for. It makes every text better.</small>'}</span><span class="rd-edit">Edit</span></button>
    <h3 class="rd-area">Best places for your product</h3>
    <div class="rdl-list">${shown.map((id) => row(id, rdShortWhy(info.why[id]))).join("")}</div>
    <h3 class="rd-area">Be found on Google</h3>
    <div class="rdl-list">${row("seo", "Free, and every product needs it")}</div>
    ${more.length ? `<details class="inq"><summary>More places that could fit (${more.length})</summary><div class="rd-more">${more.map((id) => { const pl = radarPlatform(id); return `<div class="rd-more-row"><span class="rdp-mark sm" style="background:${pl.color}">${esc(pl.mark)}</span><div><b>${esc(pl.name)}</b><small>${esc(rdShortWhy(info.why[id] || pl.best))}</small></div><button class="btn small ghost rdAdd" data-p="${id}">Add</button></div>`; }).join("")}</div></details>` : ""}`;
}

/* ---------- screen 2: one platform ---------- */
function rdPlatformScreen(id){
  const pl = radarPlatform(id); if (!pl) return rdListScreen();
  const added = rdAddLink(pl), c = rdKit(pl), it = rdItems[id] || {}, launched = it.status === "launched", main = rdMainLink(id), short = rdShort(id);
  const why = id === "seo" ? "Every product needs to be found on Google, and it is free." : rdInfo().why[id];
  const field = (f) => `<div class="rdf"><div class="rdf-top"><label for="rdf-${pl.id}-${f.k}">${esc(f.label)}${f.soft ? " (suggested)" : ""}</label><span class="rdf-n" id="rdn-${pl.id}-${f.k}"></span></div>
    ${f.long ? `<textarea class="f${f.code ? " code" : ""}" rows="${f.code ? 8 : 5}" id="rdf-${pl.id}-${f.k}" data-p="${pl.id}" data-k="${f.k}">${esc(c[f.k] || "")}</textarea>` : `<input class="f" id="rdf-${pl.id}-${f.k}" data-p="${pl.id}" data-k="${f.k}" value="${esc(c[f.k] || "")}">`}
    <button class="btn small ghost rdCopy" data-p="${pl.id}" data-k="${f.k}">Copy</button></div>`;
  let n = 1; const step = (t) => `<div class="rd-sh"><span>${n++}</span>${esc(t)}</div>`;
  return `<button class="btn ghost small rdSubBack">&larr; All platforms</button>
    <div class="rdp-head big"><span class="rdp-mark" style="background:${pl.color}">${esc(pl.mark)}</span><div><b>${esc(pl.name)}</b><small>${esc(pl.best)}</small></div><span class="tag ${launched ? "rd-launched" : ""}">${launched ? "Launched" : "To do"}</span></div>
    ${why ? `<div class="rdp-why"><b>Why Radar picked it:</b> ${esc(why)}</div>` : ""}
    ${step("Check your words")}
    <div class="rdp-prev">${rdIcon(rdProj, "rd-ic")}<div><b>${esc(c.name || rdProj.name)}</b><small>${esc(c.tagline || c.titleTag || c.title || rdProj.tagline || "")}</small></div></div>
    ${pl.fields.map(field).join("")}
    ${radarLeft(c) ? '<div class="safe">Fill the parts in [brackets] before you launch. Those are things only you know.</div>' : ""}
    ${added ? '<div class="rd-ok">We added your Radar link to the text for you, so every tap is counted.</div>' : RD_LINKFIELD[id] && short ? '<div class="rd-ok">Your Radar link is already inside the text, so every tap is counted. You do not need to remember it.</div>' : ""}
    ${pl.seo ? "" : `${step("Your links")}
    ${short ? `<div class="rdp-link"><span>Radar link (counts taps)</span><code>${esc(short)}</code><button class="btn small ghost rdCopyV" data-v="${esc(short)}">Copy</button></div>` : ""}
    ${short && short === main ? "" : `<div class="rdp-link"><span>Real website link</span><code>${esc(main)}</code><button class="btn small ghost rdCopyV" data-v="${esc(main)}">Copy</button></div>`}
    <div class="hint">Use the Radar link in your text or comment. Use the real website link where a site asks for your website address.</div>`}
    ${step("Launch")}
    <div class="row"><button class="btn gold rdLaunch" data-p="${pl.id}">Launch now</button><button class="btn small ghost rdAll" data-p="${pl.id}">Copy all text</button></div>
    <div class="hint">${esc(pl.when)}${pl.how ? ". " + esc(pl.how) : ""}</div>
    ${pl.seo ? "" : `${step("After you launch")}<div class="rdf"><div class="rdf-top"><label for="rdf-${pl.id}-_post">Paste the link of your post</label></div><input class="f" id="rdf-${pl.id}-_post" data-p="${pl.id}" data-k="_post" value="${esc(c._post || "")}" placeholder="https://..."></div>`}
    <div class="row"><button class="btn small ${launched ? "ghost" : ""} rdDone" data-p="${pl.id}">${launched ? "Mark as not launched" : "Mark as launched"}</button>${pl.seo ? "" : `<button class="btn small ghost rdDrop" data-p="${pl.id}">Remove from my list</button>`}</div>
    <details class="inq"><summary>Do and do not</summary><p><b>Do</b></p>${rdList(pl.dos)}<p><b>Do not</b></p>${rdList(pl.donts)}</details>`;
}
function rdCounters(){
  RADAR_PLATFORMS.forEach((pl) => pl.fields.forEach((f) => {
    const el = document.getElementById("rdf-" + pl.id + "-" + f.k), n = document.getElementById("rdn-" + pl.id + "-" + f.k); if (!el || !n) return;
    const len = el.value.length; n.textContent = len + " / " + f.max; n.className = "rdf-n" + (len > f.max && !f.soft ? " over" : "");
    el.classList.toggle("rd-todo", /\[[^\]]{4,}\]/.test(el.value));
  }));
}

/* ---------- screen 3: your product details ---------- */
function rdDetailsScreen(){
  const d = rdProj.details || {};
  return `<button class="btn ghost small rdSubBack">&larr; All platforms</button>
    <h3 style="font-size:18px;margin:12px 0 4px">Your product details</h3>
    <div class="hint" style="margin-top:0">Every text in your launch kits is written from this.</div>
    <div class="rd-why"><b>Why we ask two questions</b><p>Launch sites like Product Hunt, Hacker News and Reddit react to a real story and a clear audience, not to a list of features. Radar can read your page, but it cannot know <b>why you built it</b> or <b>who it is for</b>. Only you know that. Two short lines are enough. If you skip them, those parts stay in [brackets] and you fill them before you launch.</p></div>
    <label for="rdWhy">Why did you build it? (one line, like telling a friend)</label><input class="f" id="rdWhy" maxlength="200" value="${esc(d.why)}" placeholder="Example: I run a small shop and was tired of answering the same WhatsApp questions all day.">
    <label for="rdWho">Who is it for?</label><input class="f" id="rdWho" maxlength="150" value="${esc(d.who)}" placeholder="Example: Small shop owners who sell on WhatsApp.">
    <label for="rdName">Name</label><input class="f" id="rdName" maxlength="60" value="${esc(d.name)}">
    <label for="rdTagl">One line (what it does)</label><input class="f" id="rdTagl" maxlength="140" value="${esc(d.tagline)}">
    <label for="rdCat">Category</label><select class="f" id="rdCat">${RADAR_CATS.map((c) => `<option ${c === d.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
    <label for="rdAbout">About (2 or 3 sentences)</label><textarea class="f" id="rdAbout" maxlength="500">${esc(d.about)}</textarea>
    <label for="rdPoints">What it does (one point on each line)</label><textarea class="f" id="rdPoints" maxlength="400">${esc(d.points)}</textarea>
    <label for="rdKeys">Keywords (comma separated)</label><input class="f" id="rdKeys" maxlength="200" value="${esc(d.keys)}">
    <div class="row"><button class="btn gold" id="rdRegen">Save and rewrite all texts</button><button class="btn ghost" id="rdSaveDet">Save only</button></div>
    <div class="hint">Rewriting replaces changes you made inside a platform's text, and chooses the platforms again if you changed the category.</div>`;
}
function rdFormDetails(){
  const v = (id) => $(id).value.trim();
  return { ...(rdProj.details || {}), name: v("rdName"), tagline: v("rdTagl"), cat: v("rdCat"), about: v("rdAbout"), why: v("rdWhy"), who: v("rdWho"), points: v("rdPoints"), keys: v("rdKeys") };
}
async function rdSaveDetails(rewrite){
  const d = rdFormDetails();
  if (!d.name || !d.tagline) { toast("Add a name and one line first."); return; }
  if (rewrite) {
    if (!confirm("Write all the texts again from these details? Changes you made inside a platform's text will be replaced.")) return;
    d.picks = radarPick(rdProj.scan || {}, d).picks;
  }
  await sb.from("radar_projects").update({ details: d, name: d.name, tagline: d.tagline, category: d.cat, updated_at: new Date().toISOString() }).eq("id", rdProj.id);
  rdProj = { ...rdProj, details: d, name: d.name, tagline: d.tagline, category: d.cat };
  if (rewrite) { await sb.from("radar_items").update({ content: {} }).eq("project_id", rdProj.id); Object.keys(rdItems).forEach((k) => { rdItems[k].content = {}; }); }
  rdSub = ""; rdRender(); rdTop(); toast(rewrite ? "All texts were rewritten." : "Saved.");
}

document.addEventListener("input", (e) => {
  const t = e.target; if (!t.dataset || !t.dataset.p || !t.dataset.k || !rdProj) return;
  const pl = radarPlatform(t.dataset.p); if (!pl) return;
  rdItems[pl.id] = { ...(rdItems[pl.id] || {}), platform: pl.id, content: { ...rdKit(pl), [t.dataset.k]: t.value } };
  rdCounters(); rdPersist(pl.id);
});

document.addEventListener("click", async (e) => {
  const t = e.target; if (!rdProj) return;
  const go = t.closest(".rdl"); if (go) { rdSub = go.dataset.p; rdRender(); rdTop(); return; }
  if (t.closest(".rdDetails")) { rdSub = "details"; rdRender(); rdTop(); return; }
  if (t.closest(".rdSubBack")) { rdSub = ""; rdRender(); rdTop(); return; }
  if (t.closest("#rdRegen")) { rdSaveDetails(true); return; }
  if (t.closest("#rdSaveDet")) { rdSaveDetails(false); return; }
  const cp = t.closest(".rdCopy"); if (cp) { rdCopy(document.getElementById("rdf-" + cp.dataset.p + "-" + cp.dataset.k).value); return; }
  const cv = t.closest(".rdCopyV"); if (cv) { rdCopy(cv.dataset.v, "Link copied."); return; }
  const ca = t.closest(".rdAll"); if (ca) { rdCopy(rdText(radarPlatform(ca.dataset.p)), "All the text was copied."); return; }
  const ln = t.closest(".rdLaunch");
  if (ln) {
    const pl = radarPlatform(ln.dataset.p);
    if (rdAddLink(pl)) { rdRender(); toast("We added your Radar link to the text."); }
    const c = rdKit(pl);
    if (radarLeft(c) && !confirm("Some parts in [brackets] are still empty. Launch anyway?")) return;
    try { navigator.clipboard.writeText(rdText(pl)); } catch (er) {}
    window.open(pl.submit(c, rdMainLink(pl.id)), "_blank", "noopener");
    toast("Your text was copied. Paste it into the form.");
    track("radar_launch", { p: pl.id });
    return;
  }
  const ad = t.closest(".rdAdd");
  if (ad) { const x = ad.dataset.p; if (!rdCodes[x]) { const r = await sb.rpc("radar_link", { pid: rdProj.id, plat: x }); if (!r.error) rdCodes[x] = r.data; } await rdSavePicks([...rdPicks(), x]); rdRender(); toast("Added to your list."); return; }
  const dp = t.closest(".rdDrop"); if (dp) { await rdSavePicks(rdPicks().filter((x) => x !== dp.dataset.p)); rdSub = ""; rdRender(); rdTop(); toast("Removed from your list."); return; }
  const dn = t.closest(".rdDone");
  if (dn) {
    const id = dn.dataset.p, was = (rdItems[id] || {}).status === "launched";
    rdItems[id] = { ...(rdItems[id] || {}), platform: id, content: rdKit(radarPlatform(id)), status: was ? "todo" : "launched", launched_at: was ? null : new Date().toISOString() };
    await sb.from("radar_items").upsert({ project_id: rdProj.id, platform: id, content: rdItems[id].content, status: rdItems[id].status, launched_at: rdItems[id].launched_at }, { onConflict: "project_id,platform" });
    rdRender(); toast(was ? "Marked as not launched." : "Nice! Marked as launched.");
  }
});
