/* AppHaat: admin "Send message" tab. Send a notice to one person or to a whole group. */
const NOTICE_AUD = { all: "Everyone", sellers: "Sellers", inactive: "Not activated", one: "One person" };

async function adminNotify(){
  const { data, error } = await sb.from("broadcasts").select("*").order("created_at", { ascending: false }).limit(15);
  const hist = (data || []).map(b => `<div class="mine"><div class="mrow"><strong>${esc(b.title)}</strong><span class="tag">${esc(NOTICE_AUD[b.audience] || b.audience)}</span></div>
    ${b.body ? `<div class="hint">${esc(b.body)}</div>` : ""}
    <div class="hint">${b.recipients} ${b.recipients === 1 ? "person" : "people"} &middot; ${esc(timeAgo(b.created_at))}${b.target ? " &middot; " + esc(b.target) : ""}</div></div>`).join("") || '<div class="empty">Nothing sent yet.</div>';
  return (error ? '<div class="safe">Run the Send message SQL first.</div>' : "") + `
    <p class="hint" style="margin-top:0">Your message appears in the bell of the people you choose, and as a push alert on phones that turned alerts on.</p>
    <label for="nfAud">Send to</label>
    <select class="f" id="nfAud"><option value="all">Everyone</option><option value="sellers">Sellers (anyone who listed something)</option><option value="inactive">Accounts not activated yet</option><option value="one">One person (by email)</option></select>
    <div id="nfOne" hidden><label for="nfEmail">Their email</label><input class="f" id="nfEmail" type="email" inputmode="email" autocapitalize="off"></div>
    <label for="nfTitle">Title</label><input class="f" id="nfTitle" maxlength="80">
    <label for="nfBody">Message (optional)</label><textarea class="f" id="nfBody" maxlength="300"></textarea>
    <label for="nfLink">Link (optional)</label><input class="f" id="nfLink" type="text" inputmode="url" autocapitalize="off" placeholder="https://example.com">
    <div class="msg" id="nfMsg" role="status" aria-live="polite"></div>
    <div class="row"><button class="btn" id="nfSend">Send</button><button class="btn ghost" id="nfTest">Send a test to me</button></div>
    <h3 style="font-size:17px;margin:18px 0 6px">Sent messages</h3>${hist}`;
}

function noticeForm(){
  const m = $("nfMsg"); m.className = "msg err";
  const aud = $("nfAud").value, title = $("nfTitle").value.trim();
  let link = $("nfLink").value.trim();
  if (title.length < 2) { m.textContent = "Write a title."; return null; }
  if (aud === "one" && !/^\S+@\S+\.\S+$/.test($("nfEmail").value.trim())) { m.textContent = "Enter the person's email."; return null; }
  if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;
  if (link && !safeUrl(link)) { m.textContent = "The link must be a valid web address."; return null; }
  return { audience: aud, target_email: $("nfEmail").value.trim() || null, title_in: title, body_in: $("nfBody").value.trim() || null, link_in: link || null };
}

document.addEventListener("change", e => { if (e.target.id === "nfAud") $("nfOne").hidden = e.target.value !== "one"; });

document.addEventListener("click", async e => {
  if (!isAdmin) return;
  const send = e.target.closest("#nfSend"), test = e.target.closest("#nfTest");
  if (!send && !test) return;
  const p = noticeForm(), m = $("nfMsg");
  if (!p) return;
  if (test) {
    const r = await sb.rpc("admin_send_notice", { ...p, audience: "me" });
    m.className = r.error ? "msg err" : "msg good"; m.textContent = r.error ? r.error.message : "Test sent to you. Check your bell.";
    return;
  }
  m.className = "msg"; m.textContent = "Checking who will get it...";
  const dry = await sb.rpc("admin_send_notice", { ...p, dry: true });
  if (dry.error) { m.className = "msg err"; m.textContent = dry.error.message; return; }
  const n = dry.data;
  if (!confirm(`Send "${p.title_in}" to ${n} ${n === 1 ? "person" : "people"}? This cannot be taken back.`)) { m.textContent = ""; return; }
  $("nfSend").disabled = true; m.textContent = "Sending...";
  const r = await sb.rpc("admin_send_notice", p);
  $("nfSend").disabled = false;
  if (r.error) { m.className = "msg err"; m.textContent = r.error.message; return; }
  toast("Sent to " + r.data + (r.data === 1 ? " person." : " people."));
  renderAdmin();
});
