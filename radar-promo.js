/* AppHaat Radar: a one-time "new feature" sheet for visitors and members */
(function () {
  const KEY = "apphaat_radar_pop";
  setTimeout(() => {
    try {
      if (document.querySelector("dialog[open]")) return;
      if (Date.now() - Number(localStorage.getItem(KEY) || 0) < 10 * 864e5) return;
      localStorage.setItem(KEY, String(Date.now()));
    } catch (e) {}
    const d = $("radarNewDlg"); if (d && !d.open) d.showModal();
  }, 7000);
  document.addEventListener("click", (e) => {
    if (e.target.closest("#rdnYes")) { $("radarNewDlg").close(); openRadar(); }
    else if (e.target.closest("#rdnNo")) $("radarNewDlg").close();
  });
})();
