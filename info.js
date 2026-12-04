/* AppHaat: tap-for-details panels (badges, steps, spots and numbers explain themselves) */
const STAT_INFO = {
  "Asking price": "The price the seller wants. If it is in a different currency from the one you picked, it is converted and shown with \u2248.",
  "Type": "Whether this is an app or a website.",
  "Monthly revenue": "Money the business brings in each month, before costs.",
  "Monthly profit": "What is left each month after costs.",
  "Profit multiple": "Asking price divided by yearly profit (monthly profit \u00D7 12). A multiple of 2.5x means the price equals 2.5 years of profit. Lower can mean better value, but always check the details.",
  "Age": "How long the app or website has been running.",
  "Monthly traffic": "Visitors or active users per month, as stated by the seller.",
  "Country": "Where the business is based, as stated by the seller."
};

function infoFor(el){
  const k = el.dataset.info;
  if (k === "how-escrow") return ["Safe handover with escrow", `<p>Neither side has to trust the other first. The buyer's money is held in escrow until everything is handed over and checked.</p>
    <p><b>The 5 steps</b></p>${dlist(DEAL_STEPS.map((s, i) => (i + 1) + ". " + s.t + ". " + s.d))}
    <p><b>For the buyer</b></p>${dlist(WHY_SAFE.buyer)}<p><b>For the seller</b></p>${dlist(WHY_SAFE.seller)}
    <p><b>What the seller hands over (a website)</b></p>${dlist(HANDOVER_LISTS.website)}
    <p><b>What the seller hands over (an app)</b></p>${dlist(HANDOVER_LISTS.android)}
    <p><b>Safety rules for both sides</b></p>${dlist(DEAL_RULES)}
    <p><b>The fee</b></p><p>Listing is free and buyers pay no fee. AppHaat takes ${esc(String(COMMISSION))}% of the agreed price, from the seller's payout, only when the deal is completed.</p>`];
  if (k === "how-list") return ["1. List", `<p>Create a free account, then add your app or website with its price, numbers and description. You pay nothing to list. AppHaat takes ${esc(String(COMMISSION))}% only when a deal is completed.</p><p>Every listing is reviewed before it goes live.</p><button class="btn gold" data-sell>Sell now</button>`];
  if (k === "how-verify") return ["2. Get verified", `<p>Prove you own it. Put your AppHaat code on your website, in a meta tag called apphaat-verify, or in your app store description. Then tap <b>Verify now</b> in My listings.</p><p>Verified listings get a badge, rank higher in trust, and are the only ones that can book a featured spot.</p>`];
  if (k === "how-connect") return ["3. Connect", `<p>Buyers send you a message and an optional offer. When you accept an offer, a Deal room opens. The buyer pays into escrow, you hand over, the buyer checks, and then you are paid.</p><p>Always check ownership before you pay, and keep all messages inside AppHaat.</p><button class="btn gold" data-info="how-escrow">See the full handover guide</button>`];
  if (k === "verified") return ["Verified", "<p>The seller proved they control this website or app by placing an AppHaat code on it.</p>"];
  if (k === "unverified") return ["Not verified yet", "<p>The seller has not proved ownership yet. Ask them to verify before you pay or share anything private.</p>"];
  if (k === "spots-how") return ["How Get seen first works", `<p>A spot is a paid place at the very top of the AppHaat home page. Your website or app is shown above every other listing, to every visitor.</p>
    <p><b>What you get</b></p>
    <ul><li>Seen by every visitor, even people who are not logged in.</li><li>On top for 7 days. New listings do not push it down.</li><li>A Sponsored label and your spot number, so buyers notice it.</li><li>Spot 1 is shown first, then Spot 2, then Spot 3.</li></ul>
    <p><b>How to get one</b></p>
    <ul><li>1. List your website or app and verify ownership.</li><li>2. Open My listings and tap Get featured.</li><li>3. Choose a spot and pay for one week.</li><li>4. We switch it on, and your listing moves to the top for 7 days.</li></ul>
    <p><b>Prices</b></p>
    <div class="stats">${Object.keys(SLOT_PRICES).map(Number).filter(r => r <= 3).map(r => `<div><span>Spot ${r}</span><b>${esc(money(SLOT_PRICES[r]))} / week</b></div>`).join("")}</div>
    <p class="hint">A spot brings more eyes to your listing. It does not promise a sale. See our <a href="refund.html" target="_blank" rel="noopener">Refund policy</a>.</p>
    <button class="btn gold" data-book>Book a spot</button>`];
  if (k === "spot") {
    const r = Number(el.dataset.rank), p = SLOT_PRICES[r], f = featured.find(x => x.rank === r);
    return [`Spot ${r} on the home page`, `<div class="stats">
      <div><span>Price</span><b>${esc(money(p))} / week</b></div>
      <div><span>In rupees</span><b>about \u20B9${esc(Math.round(p * USD_INR).toLocaleString("en-IN"))}</b></div>
      <div><span>Status</span><b>${f ? "Booked until " + esc(fmtDate(f.ends)) : "Available now"}</b></div>
      <div><span>Duration</span><b>7 days</b></div></div>
      <ul><li>${r === 1 ? "Your listing is the very first one every visitor sees." : r === 2 ? "Your listing is shown right after Spot 1." : "Your listing is shown right after Spot 2."}</li><li>It appears at the top of the home page for 7 days, above all other listings.</li><li>It carries a Sponsored label and your spot number.</li><li>Your listing must be live and verified.</li></ul>
      <p><b>How to book:</b> log in, open My listings, tap Get featured and request this spot. Pay as shown and we activate it.</p>
      <button class="btn gold" data-book>Book this spot</button>`];
  }
  const key = el.dataset.key;
  return [key, `<p>${STAT_INFO[key] || ""}</p><p class="hint">Numbers are entered by the seller. AppHaat does not check them unless the listing says so.</p>`];
}

document.addEventListener("click", e => {
  const c = e.target.closest("[data-cat]");
  if (c) {
    document.querySelectorAll("dialog[open]").forEach(d => d.close());
    $("fCat").value = c.dataset.cat; render();
    openBrowse();
    return;
  }
  if (e.target.closest("[data-book]")) { $("infoDlg").close(); $("promoBtn").onclick(); return; }
  if (e.target.closest("[data-sell]")) { $("infoDlg").close(); openSell(); return; }
  const el = e.target.closest("[data-info]");
  if (!el) return;
  const [title, html] = infoFor(el);
  $("infoTitle").textContent = title; $("infoBody").innerHTML = html;
  if (!$("infoDlg").open) $("infoDlg").showModal();
});
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches('div[data-info]')) { e.preventDefault(); e.target.click(); }
});
