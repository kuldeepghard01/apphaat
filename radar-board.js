/* AppHaat Radar: the checkup and the analytics board */
const RD_SRC_NAME = { producthunt: "Product Hunt", hackernews: "Hacker News", reddit: "Reddit", betalist: "BetaList", indiehackers: "Indie Hackers", search: "Google and search", x: "X (Twitter)", linkedin: "LinkedIn", facebook: "Facebook and Instagram", whatsapp: "WhatsApp", telegram: "Telegram", youtube: "YouTube", direct: "Direct or unknown" };
const RD_SRC_COLOR = { producthunt: "#da552f", hackernews: "#ff6600", reddit: "#ff4500", betalist: "#4b6ee6", indiehackers: "#0e2439", search: "#1a73e8", x: "#111", linkedin: "#0a66c2", facebook: "#1877f2", whatsapp: "#25d366", telegram: "#26a5e4", youtube: "#f00", direct: "#7a809e" };
const RD_AREAS = ["Google", "Content", "Mobile", "Sharing", "Trust", "Speed", "Growth", "Store"];

function rdCheckHtml(a){
  const top = a.top.length ? `<div class="rd-fix"><b>Fix these first</b>${a.top.map((i, n) => `<div><span>${n + 1}</span><p>${esc(i.t)}</p></div>`).join("")}</div>` : '<div class="rd-fix good"><b>Nothing urgent. Nice work.</b></div>';
  const groups = RD_AREAS.map((ar) => ({ ar, list: a.items.filter((i) => i.area === ar) })).filter((g) => g.list.length);
  return `<div class="rd-score-card">${rdRing(a.score)}<div><b>${esc(radarGrade(a.score))}</b><span>${a.store ? "A limited checkup. We can only see your public store page." : "From " + (rdProj.scan && rdProj.scan.words ? rdProj.scan.words + " words, " : "") + "a look at your page, Google basics, trust and speed."}</span></div></div>
    ${top}
    ${groups.map((g) => `<h3 class="rd-area">${esc(g.ar)}</h3>${g.list.map((i) => `<div class="rda rda-${i.level}"><span class="rda-dot" aria-hidden="true"></span><div><b>${esc(i.t)}</b><p>${esc(i.why)}</p><p><b>Do:</b> ${esc(i.fix)}</p>${i.dont ? `<p><b>Do not:</b> ${esc(i.dont)}</p>` : ""}</div></div>`).join("")}`).join("")}
    ${a.good.length ? `<h3 class="rd-area">What is already good</h3><ul class="rd-good">${a.good.map((g) => `<li>${esc(g.t)}</li>`).join("")}</ul>` : ""}
    <h3 class="rd-area">Things never to do when you launch</h3>${rdList(RADAR_DONTS)}
    <div class="row"><button class="btn" id="rdRescan">Scan again</button></div><div class="hint">Fixed something? Scan again to see your new score. Your launch kit words are kept.</div>`;
}

async function rdStatsLoad(){
  const box = document.getElementById("rdTabBody"), p = rdProj;
  const { data: s, error } = await sb.rpc("radar_stats", { pid: p.id, days: 30 });
  if (!rdProj || rdProj.id !== p.id || rdTab !== "stats") return;
  if (error || !s) { box.innerHTML = `<div class="safe">Could not load the numbers. ${esc(error ? error.message : "")}</div>`; return; }
  const web = p.kind === "website", seen = s.seen, links = s.links || [], total = s.clicks || 0;
  const picks = rdPicks().filter((id) => id !== "seo");
  const ids = [...picks, ...links.filter((l) => l.clicks > 0 && !picks.includes(l.platform)).map((l) => l.platform)];
  const cmax = Math.max(1, ...links.map((x) => x.clicks)), best = links.filter((x) => x.clicks > 0)[0];
  const bestName = best ? ((radarPlatform(best.platform) || {}).name || best.platform) : "";
  const launched = picks.filter((id) => (rdItems[id] || {}).status === "launched").length;
  const days = []; for (let i = 29; i >= 0; i--) days.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
  const dm = {}; (s.clicks_daily || []).forEach((x) => { dm[x.d] = x.n; });
  const vals = days.map((d) => dm[d] || 0), mx = Math.max(1, ...vals), w = 330 / 30;
  const chart = `<svg viewBox="0 0 330 72" class="trend" role="img" aria-label="Taps per day">${vals.map((v, i) => { const h = Math.max(1, Math.round(v / mx * 60)); return `<rect x="${(i * w + 1).toFixed(1)}" y="${68 - h}" width="${(w - 2).toFixed(1)}" height="${h}" rx="2" class="bar-n"><title>${days[i]}: ${v} taps</title></rect>`; }).join("")}</svg>`;
  const snippet = `<script async src="${new URL("radar-track.js", location.href).href}" data-p="${p.token}"></script>`;
  const ask = "Please add this line inside the <head> of every page of my website, just before </head>:\n\n" + snippet;
  const results = picks.map((id) => { const pl = radarPlatform(id), it = rdItems[id] || {}, post = safeUrl((it.content || {})._post || "");
    return `<div class="rd-more-row"><span class="rdp-mark sm" style="background:${pl.color}">${esc(pl.mark)}</span><div><b>${esc(pl.name)}</b><small>${it.status === "launched" ? "Launched" : "Not launched yet"}${post ? "" : ". Paste your post link in the launch kit to see it here."}</small>${id === "hn" && post ? '<small id="rdhn">Reading Hacker News...</small>' : ""}</div>${post ? `<a class="btn small ghost" href="${esc(post)}" target="_blank" rel="noopener noreferrer">Open my post</a>` : ""}</div>`; }).join("");
  box.innerHTML = `<div class="stats" style="margin:0 0 12px">${tile("Taps on your Radar links (30 days)", total)}${tile("Best platform", bestName || "None yet")}${tile("Launched on", launched + " of " + picks.length)}${seen ? tile("Visitors counted on your site", s.visitors || 0) : ""}</div>
    ${best ? `<div class="rd-best">Most people came from <b>${esc(bestName)}</b> (${best.clicks} tap${best.clicks === 1 ? "" : "s"}).</div>` : '<div class="hint">No taps yet. Copy a Radar link below, put it in your post or comment, and the numbers appear here.</div>'}
    <h3 class="rd-area">Which platform sends people</h3>
    <div class="hint">Every platform has its own Radar link. Each tap on it is counted here. You do not need to install anything.</div>
    ${ids.map((id) => { const pl = radarPlatform(id) || { name: id, color: "#7a809e" }, l = links.find((x) => x.platform === id) || { clicks: 0 };
      return `<div class="sbar"><div class="sbar-top"><span><i class="rd-dot" style="background:${pl.color}"></i>${esc(pl.name)}</span><b>${l.clicks}</b></div><div class="sbar-fill"><i style="width:${Math.round(l.clicks * 100 / cmax)}%"></i></div>${rdShort(id) ? `<button class="btn small ghost rdCopyV" data-v="${esc(rdShort(id))}">Copy Radar link</button>` : ""}</div>`; }).join("")}
    <h3 class="rd-area">Taps per day</h3>${chart}
    ${(s.devices || []).length ? `<div class="hint">${s.devices.map((d) => esc(d.k) + " " + d.n).join(" &middot; ")}</div>` : ""}
    <h3 class="rd-area">Your launch results</h3>${results}
    <div class="hint">Radar reads Hacker News points and comments by itself. For the other platforms, open your post to see the votes there.</div>
    ${web ? `<details class="inq"><summary>Optional: also count every visitor on your own website</summary>
      <p>The Radar links already count taps with no setup. If you also want to see every person who reaches your website, add one small line to your site. <b>This is optional. Most people skip it.</b> It is anonymous: no IP address, no cookies.</p>
      ${seen ? `<div class="rd-ok">The counter is working. Last visit counted ${esc(timeAgo(seen))}.</div>` : ""}
      <textarea class="f code" rows="3" readonly id="rdSnip">${esc(snippet)}</textarea>
      <div class="row"><button class="btn small ghost rdCopyV" data-v="${esc(snippet)}">Copy the line</button><a class="btn small ghost" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${enc(ask)}">Send to my developer (WhatsApp)</a><a class="btn small ghost" href="mailto:?subject=${enc("Please add one line to my website")}&body=${enc(ask)}">Email it</a></div>
      <p><b>Where it goes:</b> in the <b>head</b> of your site, so it runs on every page.</p>
      ${rdList(["Plain HTML or GitHub Pages: open index.html, paste the line just before </head>, save and upload again.", "WordPress: install the free plugin 'WPCode', open it and paste the line in the Header box.", "Wix: Settings, then Custom Code, then Add Code. Choose Head and All pages.", "Shopify: Online Store, Themes, Edit code, open theme.liquid and paste it just before </head>.", "Blogger: Theme, then Edit HTML. Paste it just before </head>.", "Webflow: Site settings, then Custom code, then Head code.", "Someone else built your site? Use the WhatsApp or email button above and send it to them."])}
      ${(s.sources || []).length ? `<h3 class="rd-area">Visitors on your site, by source</h3>${s.sources.map((x) => `<div class="sbar"><div class="sbar-top"><span><i class="rd-dot" style="background:${RD_SRC_COLOR[x.k] || "#7a809e"}"></i>${esc(RD_SRC_NAME[x.k] || x.k)}</span><b>${x.visits} <span class="hint">${x.visitors} people</span></b></div></div>`).join("")}` : ""}</details>`
    : `<div class="safe">${p.kind === "play" ? "Your Play Store links carry a referrer tag, so you can also check Install referrer in Google Play Console." : "Store pages cannot run a counter. The Radar links are the way to count taps from each platform."}</div>`}
    <div class="hint">These numbers are taps on your links. They do not show views of your post on the launch platform.</div>`;
  rdHnLoad();
}
async function rdHnLoad(){
  const el = document.getElementById("rdhn"); if (!el) return;
  const post = ((rdItems.hn || {}).content || {})._post || "", m = String(post).match(/item\?id=(\d+)/);
  if (!m) { el.textContent = "Paste your Hacker News post link (it looks like news.ycombinator.com/item?id=...) to see the points."; return; }
  try { const r = await fetch("https://hacker-news.firebaseio.com/v0/item/" + m[1] + ".json"); const j = await r.json(); el.textContent = j ? "Hacker News says: " + (j.score || 0) + " points and " + (j.descendants || 0) + " comments." : "Could not find that post."; }
  catch (e) { el.textContent = "Could not read Hacker News right now."; }
}

document.addEventListener("click", async (e) => {
  if (!e.target.closest("#rdRescan") || !rdProj) return;
  rdDoScan(rdProj.url);
});
