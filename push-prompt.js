/* AppHaat: a friendly "turn on alerts" prompt after login. Browsers only allow alerts after the person agrees, so we ask nicely. */
const PUSH_ASK_KEY = "apphaat_push_ask";

function openPushAsk(needsInstall){
  $("paText").textContent = needsInstall
    ? "On iPhone, alerts work after you add AppHaat to your Home Screen. Tap Share, then Add to Home Screen, and open AppHaat from there."
    : "Turn on alerts to know the moment a buyer contacts you, makes an offer or saves your listing. You can turn them off any time.";
  $("paYes").hidden = !!needsInstall;
  $("paNo").textContent = needsInstall ? "Got it" : "Not now";
  try { localStorage.setItem(PUSH_ASK_KEY, String(Date.now())); } catch (e) {}
  if (!$("pushAskDlg").open) $("pushAskDlg").showModal();
}

/* Ask at most once a week, never when alerts are already on or blocked, and never on top of another screen */
async function maybeAskPush(){
  if (!user || document.querySelector("dialog[open]")) return;
  let last = 0;
  try { last = Number(localStorage.getItem(PUSH_ASK_KEY) || 0); } catch (e) {}
  if (Date.now() - last < 7 * 864e5) return;
  const s = await pushState();
  if (s === "off" && Notification.permission === "default") openPushAsk(false);
  else if (s === "needs-install") openPushAsk(true);
}

async function turnOnAlerts(){
  try { toast(await enablePush() ? "Alerts are on." : "Alerts were not allowed."); }
  catch (e) { toast("Could not turn on alerts. " + (e && e.message ? e.message : "")); console.error(e); }
  if (typeof renderMember === "function") renderMember();
}

document.addEventListener("click", e => {
  if (e.target.closest("#paYes")) { $("pushAskDlg").close(); turnOnAlerts(); }   /* called straight from the tap, as browsers require */
  else if (e.target.closest("#paNo")) $("pushAskDlg").close();
  else if (e.target.closest("#memPush")) turnOnAlerts();
});
