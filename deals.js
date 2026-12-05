/* AppHaat: Deal room. Handover step by step, with the buyer's payment held in escrow until the buyer confirms. */
const DEAL_LABEL = { awaiting_payment: "Waiting for payment", payment_review: "Checking payment", in_escrow: "Payment secured", handed_over: "Buyer is checking", payout_pending: "Paying the seller", completed: "Completed", disputed: "Problem raised", cancelled: "Cancelled", refunded: "Refunded" };
const DEAL_CLOSED = ["completed", "cancelled", "refunded"];
const EV_LABEL = { agreed: "Price agreed", paid: "Buyer says the payment was sent", escrow: "Payment secured in escrow", handover: "Seller handed over", accepted: "Buyer confirmed everything", payout: "Seller was paid", dispute: "A problem was raised", cancel: "Deal cancelled", refund: "Buyer was refunded", reopen: "Deal resumed", note: "Note from AppHaat" };
let curDeal = null;
const fdate = (t) => (t ? new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");

function dealStepIndex(d){
  const s = d.status;
  if (s === "completed") return 5;
  if (s === "payout_pending") return 4;
  if (s === "handed_over") return 3;
  if (s === "in_escrow") return 2;
  if (s === "disputed") return d.handed_at ? 3 : d.escrow_at ? 2 : 1;
  return 1;
}
function dealStepper(d){
  const cur = dealStepIndex(d);
  return `<ol class="dsteps">${DEAL_STEPS.map((s, i) => `<li class="${i < cur ? "done" : i === cur ? "now" : ""}"><span class="dn">${i < cur ? "&#10003;" : i + 1}</span><div><b>${esc(s.t)}</b><small>${esc(s.d)}</small></div></li>`).join("")}</ol>`;
}
function dealMoney(d){
  return `<div class="dmoney"><div><span>Deal price</span><b>${esc(cm(d.price, d.currency))}</b></div><div><span>AppHaat fee (${esc(String(d.commission_pct))}%)</span><b>${esc(cm(d.commission, d.currency))}</b></div><div><span>Seller receives</span><b>${esc(cm(d.seller_gets, d.currency))}</b></div></div>
    <div class="hint">The buyer pays only the deal price. AppHaat's fee is taken from the seller's payout, and only when the deal is completed.</div>${PAYMENT_MODE === "escrow" ? '<div class="hint">The escrow company charges its own fee on top, shared as agreed in the escrow invitation. Very small deals pay a higher share because of the escrow minimum fee.</div>' : ""}`;
}
const dlist = (arr) => `<ul class="dlist">${arr.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
const dcard = (cls, h, body) => `<div class="dnow ${cls}"><div class="dnow-h">${h}</div>${body}</div>`;

function payoutForm(d){
  return `<label for="dlPayout">${PAYMENT_MODE === "escrow" ? "Your email on the escrow (we invite you there to get paid)" : "Where should we send your payout? (UPI ID, PayPal email or bank details)"}</label><input class="f" id="dlPayout" maxlength="300" value="${esc(d.payout_info || "")}">
    <div class="row"><button class="btn small ghost dlPayInfo">Save payout details</button></div>`;
}

function dealNow(d, role, methods){
  const s = d.status, price = cm(d.price, d.currency);
  const usd = d.currency === "USD" ? d.price : Math.round(d.price / USD_INR * 100) / 100, inr = d.currency === "INR" ? d.price : Math.round(d.price * USD_INR);
  if (s === "cancelled") return dcard("end", "This deal was cancelled", "<p>No money was taken. The listing is open for new offers.</p>");
  if (s === "refunded") return dcard("end", "The buyer was refunded", `<p>The payment went back to the buyer${d.refund_ref ? ". Reference: <b>" + esc(d.refund_ref) + "</b>" : ""}. The listing is open for new offers.</p>`);
  if (s === "disputed") return dcard("warn", "Our team is looking at the problem", `<p>${esc(d.dispute_reason || "")}</p><p>The money stays in escrow. We will contact both of you. Please keep your messages in AppHaat chat.</p>`);
  if (role === "buyer") {
    if (s === "awaiting_payment" && PAYMENT_MODE === "escrow") {
      const elink = safeUrl(ESCROW_URL) ? `<div class="row"><a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(safeUrl(ESCROW_URL))}">Open the escrow</a></div>` : "";
      return dcard("go", "Your turn: pay into escrow", `<p>AppHaat sets up a protected escrow transaction for this deal and emails you an invitation (check your inbox and spam). Pay the full price of <b>${esc(price)}</b> inside the escrow, never to the seller directly. The seller gets nothing until you approve.</p>${elink}
        <label for="dlRef">Escrow transaction number (from the invitation)</label><input class="f" id="dlRef" maxlength="120">
        <div class="row"><button class="btn gold dlPay">I have paid</button><button class="btn ghost small dlCancel">Cancel the deal</button></div>`);
    }
    if (s === "awaiting_payment") {
      const link = safeUrl(ESCROW_URL) ? `<div class="row"><a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(safeUrl(ESCROW_URL))}">Open the escrow page</a></div>` : "";
      const pm = methods.map(x => methodHtml(x, usd, inr)).join("");
      return dcard("go", "Your turn: pay into escrow", `<p>Pay exactly <b>${esc(price)}</b> using the escrow details below. Do not pay the seller directly. The seller does not get the money until you confirm that you received everything.</p>
        ${link}${pm || (link ? "" : `<div class="empty">Payment details are not set up yet. Please contact ${supportHtml()}.</div>`)}
        <label for="dlRef">Payment reference (UTR or transaction ID)</label><input class="f" id="dlRef" maxlength="120">
        <div class="row"><button class="btn gold dlPay">I have paid</button><button class="btn ghost small dlCancel">Cancel the deal</button></div>`);
    }
    if (s === "payment_review") return dcard("wait", "We are checking your payment", `<p>You said you paid. Reference: <b>${esc(d.pay_ref || "")}</b>. ${PAYMENT_MODE === "escrow" ? "We check that the escrow shows your payment as secured." : "We confirm it, usually within a few hours."} Nothing goes to the seller.</p>`);
    if (s === "in_escrow") return dcard("wait", "Your payment is secured", `<p>The seller will now hand over. We will tell you as soon as they do. This is what you should receive:</p>${dlist(handoverList(d.platform))}`);
    if (s === "handed_over") {
      const late = d.inspect_until && new Date(d.inspect_until) < new Date();
      return dcard("go", "Your turn: check everything", `<p>The seller says everything was handed over on ${esc(fdate(d.handed_at))}:</p><div class="desc">${esc(d.handover_note || "")}</div>
        <p>${late ? "The check time has ended. Please confirm or raise a problem. Our team will contact you." : "You have until <b>" + esc(fdate(d.inspect_until)) + "</b> to check."} Tick each item you received and tested:</p>
        <ul class="dcheck">${handoverList(d.platform).map(x => `<li><label><input type="checkbox" class="dlTick"> ${esc(x)}</label></li>`).join("")}</ul>
        <label class="chk"><input type="checkbox" id="dlSure"> I have received and checked everything. I want to release the payment to the seller.</label>
        <div class="row"><button class="btn gold dlOk" disabled>Everything is fine. Release payment</button></div>
        <div class="hint">If something is wrong, raise a problem below. Do not confirm.</div>`);
    }
    if (s === "payout_pending") return dcard("wait", "You confirmed. Thank you", PAYMENT_MODE === "escrow" ? "<p><b>One more step:</b> open the escrow and approve the transaction there too, so the money is released to the seller. The deal shows as completed when the escrow is done.</p>" : "<p>We are paying the seller now. The deal will show as completed in a short while.</p>");
    if (s === "completed") return dcard("done", "Deal completed", `<p>The ${esc(d.title)} is now yours. Congratulations! Please change all passwords and keys if you have not yet.</p><div class="row"><button class="btn gold small" id="storyShare">Share your story</button></div>`);
  }
  if (role === "seller") {
    if (s === "awaiting_payment" || s === "payment_review") return dcard("wait", "Waiting for the buyer's payment", `<p>${s === "payment_review" ? "The buyer says they paid. We are checking it." : "The buyer has not paid yet."} <b>Do not hand over anything yet.</b> We tell you as soon as the payment is secured in escrow.</p>${payoutForm(d)}`);
    if (s === "in_escrow") return dcard("go", "Your turn: hand over", `<p>The buyer's payment of <b>${esc(price)}</b> is secured in escrow. You can hand over safely now. Make sure you hand over all of this:</p>${dlist(handoverList(d.platform))}
      <label for="dlNote">What did you hand over? (a record for both sides)</label><textarea class="f" id="dlNote" maxlength="1000" placeholder="For example: domain transfer code sent, hosting moved, backup and logins shared."></textarea>
      ${payoutForm(d)}<div class="row"><button class="btn gold dlHand">I have handed everything over</button></div>`);
    if (s === "handed_over") return dcard("wait", "Waiting for the buyer to check", `<p>You handed over on ${esc(fdate(d.handed_at))}. The buyer can check until <b>${esc(fdate(d.inspect_until))}</b>. If you have not heard by then, our team will step in.</p>${payoutForm(d)}`);
    if (s === "payout_pending") return dcard("wait", "The buyer confirmed", `<p>Your payout of <b>${esc(cm(d.seller_gets, d.currency))}</b> ${PAYMENT_MODE === "escrow" ? "is being released by the escrow. Watch your email for it." : "is being prepared. Make sure your payout details are right:"}</p>${payoutForm(d)}`);
    if (s === "completed") return dcard("done", "Deal completed. You were paid", `<p><b>${esc(cm(d.seller_gets, d.currency))}</b> was sent to you${d.payout_ref ? ". Reference: <b>" + esc(d.payout_ref) + "</b>" : ""}. Congratulations!</p><div class="row"><button class="btn gold small" id="storyShare">Share your story</button></div>`);
  }
  return "";
}

function renderDeal(d, ev, nm, methods){
  const role = user.id === d.buyer_id ? "buyer" : user.id === d.seller_id ? "seller" : "admin";
  const other = role === "buyer" ? d.seller_id : d.buyer_id;
  const open = !DEAL_CLOSED.includes(d.status);
  const dispute = (role !== "admin" && ["in_escrow", "handed_over"].includes(d.status)) ? `<details class="inq"><summary>Raise a problem</summary><textarea class="f" id="dlWhy" maxlength="1000" placeholder="What went wrong? Our team will help."></textarea><div class="row"><button class="btn small ghost dlDispute">Send to AppHaat</button></div></details>` : "";
  const why = WHY_SAFE[role] ? `<details class="inq"><summary>How this protects you</summary>${dlist(WHY_SAFE[role])}</details>` : "";
  return `<div class="dlg-head"><h2>Deal room</h2><button class="x" data-close aria-label="Close">&times;</button></div>
    <div class="mrow"><strong>${esc(d.title)}</strong><span class="tag dtag-${esc(d.status)}">${esc(DEAL_LABEL[d.status] || d.status)}</span></div>
    <div class="hint">You are the <b>${esc(role)}</b>${role !== "admin" ? " &middot; with " + esc(nm[other] || "the other side") : ""}</div>
    ${dealMoney(d)}${dealStepper(d)}${dealNow(d, role, methods)}${dispute}
    <div class="row"><button class="btn small ghost dlChat" data-l="${esc(d.listing_id)}" data-b="${esc(d.buyer_id)}" data-title="${esc(d.title)}" data-who="${esc(nm[other] || "")}">Message ${role === "buyer" ? "the seller" : "the buyer"}</button></div>
    ${why}<details class="inq"><summary>Safety rules for both sides</summary>${dlist(DEAL_RULES)}</details>
    <h3 style="font-size:16px;margin:16px 0 6px">What happened so far</h3>
    ${ev.map(e => `<div class="dev"><b>${esc(EV_LABEL[e.kind] || e.kind)}</b><span class="hint">${esc(timeAgo(e.created_at))}${e.note && e.kind !== "agreed" ? " &middot; " + esc(e.note) : ""}</span></div>`).join("")}
    ${open ? "" : '<div class="hint">This deal is closed.</div>'}`;
}

async function openDeal(did){
  if (!$("dealDlg").open) $("dealDlg").showModal();
  $("dealBody").innerHTML = '<div class="empty">Loading...</div>';
  const [a, b] = await Promise.all([sb.from("deals").select("*").eq("id", did).maybeSingle(), sb.from("deal_events").select("*").eq("deal_id", did).order("created_at")]);
  const d = a.data;
  if (!d) { $("dealBody").innerHTML = '<div class="empty">This deal was not found.</div>'; return; }
  curDeal = d;
  const nm = await nameMap([d.buyer_id, d.seller_id]);
  let methods = [];
  if (d.buyer_id === user.id && d.status === "awaiting_payment") {
    await settingsReady;
    methods = (await sb.from("payment_methods").select("*").eq("enabled", true).order("created_at")).data || [];
  }
  $("dealBody").innerHTML = renderDeal(d, b.data || [], nm, methods);
}

async function openDealByOffer(oid){
  const { data, error } = await sb.rpc("open_deal", { oid });
  if (error) { toast(error.message); return; }
  openDeal(data);
}

async function openMyDeals(){
  if (!user) { openAuth("login", "Please log in to see your deals."); return; }
  if (!$("dealsDlg").open) $("dealsDlg").showModal();
  $("dealsBody").innerHTML = '<div class="empty">Loading...</div>';
  const { data } = await sb.from("deals").select("*").or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`).order("updated_at", { ascending: false });
  $("dealsBody").innerHTML = (data || []).map(d => `<div class="mine"><div class="mrow"><strong>${esc(d.title)}</strong><span class="tag dtag-${esc(d.status)}">${esc(DEAL_LABEL[d.status] || d.status)}</span></div>
    <div class="hint">You are the ${d.buyer_id === user.id ? "buyer" : "seller"} &middot; ${esc(cm(d.price, d.currency))} &middot; ${esc(timeAgo(d.updated_at))}</div>
    <div class="row"><button class="btn small dlOpen" data-id="${esc(d.id)}">Open the deal room</button></div></div>`).join("") || '<div class="empty">No deals yet. When an offer is accepted, the deal room opens here.</div>';
}

async function dealAct(rpc, args, okMsg){
  const { error } = await sb.rpc(rpc, args);
  if (error) { toast(error.message); return false; }
  toast(okMsg); checkNotifs();
  openDeal(curDeal.id);
  return true;
}

document.addEventListener("change", e => {
  if (e.target.id === "dlSure" || e.target.classList.contains("dlTick")) {
    const all = [...document.querySelectorAll(".dlTick")].every(x => x.checked);
    const ok = document.querySelector(".dlOk");
    if (ok) ok.disabled = !(all && $("dlSure") && $("dlSure").checked);
  }
});

document.addEventListener("click", async e => {
  const t = e.target;
  if (t.closest("#pgoDeals")) { $("profDlg").close(); openMyDeals(); return; }
  const op = t.closest(".dlOpen"); if (op) { openDeal(op.dataset.id); return; }
  const dr = t.closest(".offDeal"); if (dr) { openDealByOffer(dr.dataset.oid); return; }
  const ch = t.closest(".dlChat"); if (ch) { $("dealDlg").close(); openThread(ch.dataset.l, ch.dataset.b, ch.dataset.title, ch.dataset.who); return; }
  if (!curDeal) return;
  if (t.closest(".dlPay")) dealAct("deal_pay", { did: curDeal.id, ref: $("dlRef").value }, "Thanks. We are checking your payment.");
  else if (t.closest(".dlHand")) dealAct("deal_handover", { did: curDeal.id, note: $("dlNote").value, payout: $("dlPayout") ? $("dlPayout").value : null }, "Handover recorded. The buyer will check it.");
  else if (t.closest(".dlPayInfo")) dealAct("deal_payout_info", { did: curDeal.id, info: $("dlPayout").value }, "Payout details saved.");
  else if (t.closest(".dlOk")) { if (confirm("Release the payment to the seller? This cannot be undone.")) dealAct("deal_accept", { did: curDeal.id }, "Thank you. We are paying the seller."); }
  else if (t.closest(".dlDispute")) dealAct("deal_dispute", { did: curDeal.id, reason: $("dlWhy").value }, "Your problem was sent. Our team will help.");
  else if (t.closest(".dlCancel")) { if (confirm("Cancel this deal? No money has been paid.")) dealAct("deal_cancel", { did: curDeal.id }, "The deal was cancelled."); }
});
