/* AppHaat: admin "Deals" tab. Confirm payments, pay sellers, refund buyers and solve problems. */
const ADM_DEAL_ORDER = { payment_review: 0, payout_pending: 1, disputed: 2, awaiting_payment: 3, in_escrow: 4, handed_over: 5, completed: 6, refunded: 7, cancelled: 8 };

async function adminDeals(){
  const { data, error } = await sb.from("deals").select("*").order("updated_at", { ascending: false }).limit(100);
  if (error) return `<div class="safe">Could not read the deals: ${esc(error.message)}<br>Run the Deals SQL first.</div>`;
  const list = (data || []).sort((a, b) => (ADM_DEAL_ORDER[a.status] ?? 9) - (ADM_DEAL_ORDER[b.status] ?? 9));
  const em = await emailMap(list.flatMap(d => [d.buyer_id, d.seller_id]));
  const need = list.filter(d => ["payment_review", "payout_pending", "disputed"].includes(d.status)).length;
  return `<div class="hint">${need ? `<b>${need}</b> deal${need === 1 ? "" : "s"} need${need === 1 ? "s" : ""} your action. They are shown first.` : "Nothing needs your action right now."}</div>` + (list.map(d => {
    const a = (act, label, ghost) => `<button class="btn small ${ghost ? "ghost" : ""} adDeal" data-act="${act}" data-id="${esc(d.id)}">${label}</button>`;
    let acts = "";
    if (["awaiting_payment", "payment_review"].includes(d.status)) acts = a("confirm_pay", PAYMENT_MODE === "escrow" ? "Escrow shows it secured. Confirm" : "Payment received. Secure it") + a("cancel", "Cancel", 1);
    else if (d.status === "payout_pending") acts = a("payout", PAYMENT_MODE === "escrow" ? "Escrow released it. Complete" : "Seller paid. Complete") + a("refund", "Refund buyer", 1);
    else if (d.status === "disputed") acts = a("reopen", "Resume the deal", 1) + a("payout", "Pay the seller", 1) + a("refund", "Refund buyer", 1);
    else if (["in_escrow", "handed_over"].includes(d.status)) acts = a("refund", "Refund buyer", 1);
    if (!["completed", "cancelled", "refunded"].includes(d.status)) acts += a("note", "Add a note", 1);
    return `<div class="mine"><div class="mrow"><strong>${esc(d.title)}</strong><span class="tag dtag-${esc(d.status)}">${esc(DEAL_LABEL[d.status] || d.status)}</span></div>
      <div class="hint">Price ${esc(cm(d.price, d.currency))} &middot; fee ${esc(String(d.commission_pct))}% = ${esc(cm(d.commission, d.currency))} &middot; ${PAYMENT_MODE === "escrow" ? "<b>seller gets " + esc(cm(d.seller_gets, d.currency)) + " (the escrow pays)</b>" : "<b>send the seller " + esc(cm(d.seller_gets, d.currency)) + "</b>"}</div>
      <div class="hint">Buyer: ${esc(em[d.buyer_id] || "unknown")}<br>Seller: ${esc(em[d.seller_id] || "unknown")}</div>
      ${d.pay_ref ? `<div class="hint">Buyer's payment reference: <b>${esc(d.pay_ref)}</b></div>` : ""}
      ${d.payout_info ? `<div class="hint">Seller's payout details: <b style="overflow-wrap:anywhere">${esc(d.payout_info)}</b></div>` : ""}
      ${d.handover_note ? `<div class="desc hint">Handover: ${esc(d.handover_note)}</div>` : ""}
      ${d.dispute_reason ? `<div class="safe">Problem: ${esc(d.dispute_reason)}</div>` : ""}
      ${d.payout_ref ? `<div class="hint">Payout reference: ${esc(d.payout_ref)}</div>` : ""}
      ${d.admin_note ? `<div class="hint">Note: ${esc(d.admin_note)}</div>` : ""}
      ${PAYMENT_MODE === "escrow" && ["awaiting_payment", "payment_review"].includes(d.status) ? `<div class="safe">Create the escrow transaction now: you are the <b>broker</b>, broker commission <b>${esc(cm(d.commission, d.currency))}</b> (${esc(String(d.commission_pct))}%), price <b>${esc(cm(d.price, d.currency))}</b>, buyer and seller as shown above. The escrow emails both of them an invitation.</div>` : ""}
      <div class="hint">Updated ${esc(timeAgo(d.updated_at))}</div><div class="row">${acts}</div></div>`;
  }).join("") || '<div class="empty">No deals yet. A deal starts when a seller accepts an offer.</div>');
}

document.addEventListener("click", async e => {
  const b = e.target.closest(".adDeal");
  if (!b || !isAdmin) return;
  const act = b.dataset.act;
  let ref = null, note = null;
  if (act === "payout") { ref = prompt(PAYMENT_MODE === "escrow" ? "Escrow transaction number (it must show as completed in the escrow):" : "Payout reference (for example the UTR or transaction ID of the money you sent to the seller):"); if (!ref) return; }
  else if (act === "refund") { ref = prompt("Refund reference (the transaction ID of the money you sent back to the buyer):"); if (!ref) return; }
  else if (act === "note") { note = prompt("Your note (both sides do not see it, but it stays on the deal):"); if (!note) return; }
  else if (act === "cancel" && !confirm("Cancel this deal? Only do this if no money was received.")) return;
  else if (act === "confirm_pay" && !confirm(PAYMENT_MODE === "escrow" ? "Confirm that the escrow shows the full amount as secured?" : "Confirm that you really received the full amount in your account?")) return;
  const { error } = await sb.rpc("admin_deal", { did: b.dataset.id, act, ref, note });
  if (error) { toast(error.message); return; }
  toast("Done."); loadSold(); renderAdmin();
});
