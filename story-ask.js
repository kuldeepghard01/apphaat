/* AppHaat: gently ask people to share their story when something good happens (a deal is agreed or sold, or a good chat). */
const ASK_KEY = "apphaat_story_ask", SEEN_KEY = "apphaat_story_seen";
let chatCount = 0, chatBoth = false;
const ASK_TEXTS = {
  deal: ["Deal agreed!", "Congratulations. Would you like to share how it went? Your story helps other members, and we check it before it is published."],
  sold: ["Congratulations on the sale!", "Would you like to share how it went? Your story helps other members, and we check it before it is published."],
  chat: ["Enjoying the conversation?", "When you are ready, share your AppHaat experience with the community. We check every story before it is published."]
};
const readJ = (k) => { try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) { return []; } };
function storySeen(ids){
  const a = readJ(SEEN_KEY);
  ids.forEach(i => { if (!a.includes(i)) a.push(i); });
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(a.slice(-60))); } catch (e) {}
}

/* Not too often (once a day after a deal, once in 3 days after a chat), and not if the person shared a story this month */
async function askStory(reason){
  if (!user || $("storyAskDlg").open) return;
  let last = 0;
  try { last = Number(localStorage.getItem(ASK_KEY) || 0); } catch (e) {}
  if (Date.now() - last < (reason === "chat" ? 3 * 864e5 : 864e5)) return;
  const r = await sb.from("stories").select("created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1);
  if (r.data && r.data.length && Date.now() - new Date(r.data[0].created_at).getTime() < 30 * 864e5) return;
  const [t, x] = ASK_TEXTS[reason] || ASK_TEXTS.deal;
  $("saTitle").textContent = t; $("saText").textContent = x;
  try { localStorage.setItem(ASK_KEY, String(Date.now())); } catch (e) {}
  if (!$("storyAskDlg").open) $("storyAskDlg").showModal();
}

/* The other person in a deal: they see the question the next time they open AppHaat */
async function maybeAskStoryDeals(){
  if (!user || document.querySelector("dialog[open]")) return;
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [o, s] = await Promise.all([
    sb.from("offers").select("id").eq("status", "accepted").gt("created_at", since).limit(10),
    sb.from("sales").select("offer_id").gt("sold_at", since).limit(10)
  ]);
  const ids = [...(o.data || []).map(x => "o" + x.id), ...(s.data || []).map(x => "o" + x.offer_id)];
  const seen = readJ(SEEN_KEY), fresh = ids.filter(i => !seen.includes(i));
  if (!fresh.length) return;
  storySeen(fresh);
  askStory("deal");
}

/* After a real two-sided conversation (8 or more messages), once per chat */
function maybeAskStoryChat(){
  if (!thread || chatCount < 8 || !chatBoth) return;
  const key = "c" + thread.listingId + thread.buyerId;
  if (readJ(SEEN_KEY).includes(key)) return;
  storySeen([key]);
  askStory("chat");
}

document.addEventListener("click", e => {
  if (e.target.closest("#saYes")) { $("storyAskDlg").close(); openStoryForm(); }
  else if (e.target.closest("#saNo")) $("storyAskDlg").close();
});
