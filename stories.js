/* AppHaat: community stories. Members share an experience with photos. The admin approves each one before it appears. */
let storiesList = [], storyTab = "all";
const STORY_STATUS = { pending: "Pending review", approved: "Published", rejected: "Not published" };
const excerpt = (t, n) => (String(t).length > n ? String(t).slice(0, n).trim() + "..." : String(t));
const storyPhotos = (s) => (s.photos || []).map(safeUrl).filter(Boolean);
const VID_EXT = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
const VID_MAX_MB = 40, VID_MAX_SEC = 90;
function ytId(u){ const m = String(u).match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : ""; }
const videoLength = (f) => new Promise(res => { const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => { URL.revokeObjectURL(v.src); res(v.duration); }; v.onerror = () => res(0); v.src = URL.createObjectURL(f); });
const videoPath = (u) => { const i = String(u || "").indexOf("/story-videos/"); return i > 0 ? decodeURIComponent(u.slice(i + 14)) : ""; };
/* Only our own storage or a YouTube embed is ever shown */
function videoHtml(url){
  const u = safeUrl(url);
  if (!u) return "";
  if (/^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}$/.test(u)) return `<div class="vwrap"><iframe src="${esc(u)}" title="Story video" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
  if (u.indexOf("/storage/v1/object/public/story-videos/") > 0) return `<video class="svid" controls playsinline preload="metadata" src="${esc(u)}"></video>`;
  return "";
}

async function loadStories(){
  const { data } = await sb.from("public_stories").select("*").order("created_at", { ascending: false }).limit(30);
  storiesList = data || [];
  const row = $("storyRow");
  row.hidden = !storiesList.length;
  row.innerHTML = storiesList.slice(0, 8).map(storyCard).join("");
}

function storyCard(s){
  const img = storyPhotos(s)[0];
  return `<button class="story-card" data-story="${esc(s.id)}">${s.video_url ? '<span class="story-play">&#9654; Video</span>' : ""}${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : '<div class="story-ph">&#10077;</div>'}
    <div class="story-body"><b>${esc(s.title)}</b><span class="hint">${esc(excerpt(s.body, 90))}</span><span class="hint">${esc(s.author_name)} &middot; ${esc(timeAgo(s.created_at))}</span></div></button>`;
}

async function openStories(tab){
  storyTab = tab === "mine" ? "mine" : "all";
  if (!$("storiesDlg").open) $("storiesDlg").showModal();
  $("storiesBody").innerHTML = '<div class="empty">Loading...</div>';
  const tabs = `<div class="chips" style="margin-bottom:10px"><button class="chip stTab" data-t="all" aria-pressed="${storyTab === "all"}">All stories</button><button class="chip stTab" data-t="mine" aria-pressed="${storyTab === "mine"}">My stories</button></div><div class="row" style="margin:0 0 10px"><button class="btn gold small" id="storyShare2">Share your story</button></div>`;
  if (storyTab === "all") {
    await loadStories();
    $("storiesBody").innerHTML = tabs + (storiesList.map(storyCard).join("") || '<div class="empty">No stories yet. Be the first to share yours.</div>');
    return;
  }
  if (!user) { $("storiesBody").innerHTML = tabs + '<div class="empty">Log in to see your stories.</div>'; return; }
  const { data } = await sb.from("stories").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
  $("storiesBody").innerHTML = tabs + ((data || []).map(s => `<div class="mine"><div class="mrow"><strong>${esc(s.title)}</strong><span class="tag">${esc(STORY_STATUS[s.status] || s.status)}</span></div>
    <div class="hint">${esc(excerpt(s.body, 120))}</div>${s.status === "rejected" && s.admin_note ? `<div class="safe">${esc(s.admin_note)}</div>` : ""}
    <div class="row"><button class="btn small ghost stDel" data-id="${esc(s.id)}">Delete</button></div></div>`).join("") || '<div class="empty">You have not shared a story yet.</div>');
}

function openStory(id){
  const s = storiesList.find(x => x.id === id);
  if (!s) return;
  $("storyBody").innerHTML = `<div class="dlg-head"><h2>${esc(s.title)}</h2><button class="x" data-close aria-label="Close">&times;</button></div>
    <div class="hint">${esc(s.author_name)} &middot; ${esc(timeAgo(s.created_at))}</div>
    ${videoHtml(s.video_url)}
    ${storyPhotos(s).length ? `<div class="shots">${storyPhotos(s).map(u => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer"><img src="${esc(u)}" alt="" loading="lazy"></a>`).join("")}</div>` : ""}
    <p class="desc">${esc(s.body)}</p>
    <div class="safe">Stories are shared by members and checked by AppHaat before they are published. They are personal experiences, not advice.</div>`;
  if (!$("storyDlg").open) $("storyDlg").showModal();
}

function openStoryForm(){
  if (!user) { openAuth("login", "Log in to share your story."); return; }
  $("storyForm").innerHTML = `<div class="dlg-head"><h2>Share your story</h2><button class="x" data-close aria-label="Close">&times;</button></div>
    <p class="hint" style="margin-top:0">Tell other members about your experience on AppHaat, good or bad. Add photos if you like. We read every story before it is published.</p>
    <label for="sfTitle">Title</label><input class="f" id="sfTitle" maxlength="100" placeholder="e.g. I sold my blog in two weeks">
    <label for="sfBody">Your story</label><textarea class="f" id="sfBody" maxlength="3000" style="min-height:170px" placeholder="What happened, and what would you tell someone starting out?"></textarea>
    <label for="sfPhotos">Photos (optional, up to 4)</label><input class="f" id="sfPhotos" type="file" accept="image/png,image/jpeg,image/webp" multiple>
    <div class="hint">PNG, JPG or WebP, up to 3 MB each.</div>
    <label for="sfVideo">Video (optional)</label><input class="f" id="sfVideo" type="file" accept="video/mp4,video/webm,video/quicktime">
    <div class="hint">MP4, WebM or MOV, up to ${VID_MAX_MB} MB and ${VID_MAX_SEC} seconds. Hold your phone sideways for the best result.</div>
    <label for="sfVideoLink">Or paste a YouTube link</label><input class="f" id="sfVideoLink" type="text" inputmode="url" autocapitalize="off" placeholder="https://youtu.be/...">
    <div class="hint">Use a link for a longer video. Choose either a file or a link.</div>
    <label class="chk" style="margin:10px 0"><input type="checkbox" id="sfAgree"> This is my own honest experience, and I allow AppHaat to publish it after review. I will not share phone numbers, links or private details.</label>
    <div class="msg" id="sfMsg" role="status" aria-live="polite"></div>
    <div class="row"><button class="btn" id="sfGo">Send for review</button></div>`;
  if (!$("storyFormDlg").open) $("storyFormDlg").showModal();
}

async function submitStory(){
  const m = $("sfMsg"), title = $("sfTitle").value.trim(), body = $("sfBody").value.trim(), files = [...$("sfPhotos").files];
  const EXT = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
  m.className = "msg err";
  if (title.length < 5) { m.textContent = "Write a title (at least 5 letters)."; return; }
  if (body.length < 40) { m.textContent = "Write a little more (at least 40 letters)."; return; }
  if (files.length > 4) { m.textContent = "Choose up to 4 photos."; return; }
  if (files.some(f => !EXT[f.type] || f.size > 3145728)) { m.textContent = "Photos must be PNG, JPG or WebP, up to 3 MB each."; return; }
  const vf = $("sfVideo").files[0], vlink = $("sfVideoLink").value.trim();
  let videoUrl = null;
  if (vf && vlink) { m.textContent = "Choose either a video file or a YouTube link, not both."; return; }
  if (vlink) { const id = ytId(vlink); if (!id) { m.textContent = "That does not look like a YouTube link."; return; } videoUrl = "https://www.youtube-nocookie.com/embed/" + id; }
  if (vf) {
    if (!VID_EXT[vf.type]) { m.textContent = "The video must be MP4, WebM or MOV."; return; }
    if (vf.size > VID_MAX_MB * 1048576) { m.textContent = "The video is bigger than " + VID_MAX_MB + " MB. Use a shorter video, or paste a YouTube link."; return; }
    m.className = "msg"; m.textContent = "Checking the video...";
    const dur = await videoLength(vf);
    if (!dur || !isFinite(dur)) { m.className = "msg err"; m.textContent = "We could not read this video. Try another video, or paste a YouTube link."; return; }
    if (dur > VID_MAX_SEC) { m.className = "msg err"; m.textContent = "The video is longer than " + VID_MAX_SEC + " seconds. Use a shorter video, or paste a YouTube link."; return; }
    m.className = "msg err";
  }
  if (!$("sfAgree").checked) { m.textContent = "Please tick the box to agree."; return; }
  $("sfGo").disabled = true; m.className = "msg"; m.textContent = "Sending...";
  const photos = [];
  for (let i = 0; i < files.length; i++) {
    const p = `${user.id}/story-${Date.now()}-${i}.${EXT[files[i].type]}`;
    const up = await sb.storage.from("icons").upload(p, files[i], { contentType: files[i].type, upsert: false });
    if (up.error) { $("sfGo").disabled = false; m.className = "msg err"; m.textContent = "Could not upload a photo. Please try again."; return; }
    photos.push(sb.storage.from("icons").getPublicUrl(p).data.publicUrl);
  }
  if (vf) {
    m.textContent = "Uploading the video. This can take a minute...";
    const vp = `${user.id}/story-${Date.now()}.${VID_EXT[vf.type]}`;
    const vu = await sb.storage.from("story-videos").upload(vp, vf, { contentType: vf.type, upsert: false });
    if (vu.error) { $("sfGo").disabled = false; m.className = "msg err"; m.textContent = "Could not upload the video. Try a smaller one, or paste a YouTube link."; return; }
    videoUrl = sb.storage.from("story-videos").getPublicUrl(vp).data.publicUrl;
  }
  const { error } = await sb.from("stories").insert({ user_id: user.id, title, body, photos, video_url: videoUrl });
  $("sfGo").disabled = false;
  if (error) { m.className = "msg err"; m.textContent = error.message; return; }
  $("storyFormDlg").close();
  toast("Thanks! Your story was sent for review.");
  openStories("mine");
}

document.addEventListener("click", async e => {
  const t = e.target;
  const sc = t.closest("[data-story]"); if (sc) { openStory(sc.dataset.story); return; }
  if (t.closest("#storiesAll")) { openStories("all"); return; }
  if (t.closest("#storyShare") || t.closest("#storyShare2")) { openStoryForm(); return; }
  if (t.closest("#pgoStories")) { $("profDlg").close(); openStories("mine"); return; }
  const tb = t.closest(".stTab"); if (tb) { openStories(tb.dataset.t); return; }
  if (t.closest("#sfGo")) { submitStory(); return; }
  const d = t.closest(".stDel");
  if (d) {
    if (!confirm("Delete this story?")) return;
    const sv = await sb.from("stories").select("video_url").eq("id", d.dataset.id).maybeSingle();
    const r = await sb.from("stories").delete().eq("id", d.dataset.id).select("id");
    if (!r.error && r.data.length && videoPath(sv.data && sv.data.video_url)) sb.storage.from("story-videos").remove([videoPath(sv.data.video_url)]);
    toast(r.error || !r.data.length ? "Could not delete it." : "Story deleted.");
    loadStories(); openStories("mine");
  }
});
loadStories();
