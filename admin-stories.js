/* AppHaat: admin "Stories" tab. Read each story, then publish it or say no. (This file works on its own.) */
const ADM_STORY_STATUS = { pending: "Pending review", approved: "Published", rejected: "Not published" };
const admVideoPath = (u) => { const i = String(u || "").indexOf("/story-videos/"); return i > 0 ? decodeURIComponent(u.slice(i + 14)) : ""; };
function admVideoHtml(url){
  const u = safeUrl(url);
  if (!u) return "";
  if (/^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}$/.test(u)) return `<div class="vwrap"><iframe src="${esc(u)}" title="Story video" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
  if (u.indexOf("/storage/v1/object/public/story-videos/") > 0) return `<video class="svid" controls playsinline preload="metadata" src="${esc(u)}"></video>`;
  return "";
}

async function adminStories(){
  const { data, error } = await sb.from("stories").select("*").order("created_at", { ascending: false }).limit(100);
  if (error) return `<div class="safe">Could not read the stories: ${esc(error.message)}<br>Run the Stories SQL first.</div>`;
  const list = (data || []).sort((a, b) => (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1));
  const em = await emailMap(list.map(s => s.user_id));
  return `<div class="hint">Read the story, the photos and the video. Publish only honest, safe stories. Pending stories are shown first.</div>` + (list.map(s => {
    const photos = (s.photos || []).map(safeUrl).filter(Boolean);
    return `<div class="mine"><div class="mrow"><strong>${esc(s.title)}</strong><span class="tag">${esc(ADM_STORY_STATUS[s.status] || s.status)}</span></div>
      <div class="hint">${esc(s.author_name)} &middot; ${esc(em[s.user_id] || "unknown")} &middot; ${esc(timeAgo(s.created_at))}</div>
      <div class="desc">${esc(s.body)}</div>
      ${admVideoHtml(s.video_url)}
      ${photos.length ? `<div class="shots">${photos.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer"><img src="${esc(u)}" alt="" loading="lazy"></a>`).join("")}</div>` : ""}
      ${s.admin_note ? `<div class="hint">Note: ${esc(s.admin_note)}</div>` : ""}
      <div class="row">${s.status !== "approved" ? `<button class="btn small stOk" data-id="${esc(s.id)}">Publish</button>` : ""}${s.status !== "rejected" ? `<button class="btn small ghost stNo" data-id="${esc(s.id)}">Do not publish</button>` : ""}<button class="btn small ghost stAdel" data-id="${esc(s.id)}">Delete</button></div></div>`;
  }).join("") || '<div class="empty">No stories yet.</div>');
}

document.addEventListener("click", async e => {
  if (!isAdmin) return;
  const ok = e.target.closest(".stOk"), no = e.target.closest(".stNo"), del = e.target.closest(".stAdel");
  if (!ok && !no && !del) return;
  const refresh = () => { if (typeof loadStories === "function") loadStories(); renderAdmin(); };
  const done = (r, msg) => { if (r.error) toast("Action failed: " + r.error.message); else { toast(msg); refresh(); } };
  if (ok) { done(await run(sb.from("stories").update({ status: "approved", admin_note: null, reviewed_at: new Date().toISOString() }).eq("id", ok.dataset.id)), "Story published."); return; }
  if (no) {
    const note = prompt("Reason (the author will see this). You can leave it empty.");
    if (note === null) return;
    done(await run(sb.from("stories").update({ status: "rejected", admin_note: note.trim() || null, reviewed_at: new Date().toISOString() }).eq("id", no.dataset.id)), "Story not published.");
    return;
  }
  if (confirm("Delete this story for good? A copy is kept in the recycle bin.")) {
    const sv = await sb.from("stories").select("video_url").eq("id", del.dataset.id).maybeSingle();
    const r = await run(sb.from("stories").delete().eq("id", del.dataset.id));
    if (!r.error && admVideoPath(sv.data && sv.data.video_url)) sb.storage.from("story-videos").remove([admVideoPath(sv.data.video_url)]);
    done(r, "Story deleted.");
  }
});
