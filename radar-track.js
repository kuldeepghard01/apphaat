/* AppHaat Radar visit counter. It is anonymous: a random id in the browser, no IP address, no cookies. */
(function () {
  try {
    var s = document.currentScript, tok = s && s.getAttribute("data-p"), ua = navigator.userAgent;
    if (!tok || navigator.doNotTrack === "1" || /bot|crawl|spider|headless|lighthouse/i.test(ua)) return;
    var k = "radar_s_" + tok; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1");
    var vid = localStorage.getItem("radar_v"); if (!vid) { vid = Math.random().toString(36).slice(2, 12); localStorage.setItem("radar_v", vid); }
    var src = (new URLSearchParams(location.search).get("utm_source") || "").toLowerCase();
    if (!src) {
      var h = ""; try { h = new URL(document.referrer).hostname.replace(/^www\./, ""); } catch (e) {}
      src = !h ? "direct" : /producthunt\.com$/.test(h) ? "producthunt" : /ycombinator\.com$/.test(h) ? "hackernews" : /reddit\.com$|redd\.it$/.test(h) ? "reddit"
        : /betalist\.com$/.test(h) ? "betalist" : /indiehackers\.com$/.test(h) ? "indiehackers" : /(^|\.)google\.|bing\.com$|duckduckgo\.com$|yahoo\.com$/.test(h) ? "search"
        : /(^|\.)(t\.co|twitter\.com|x\.com)$/.test(h) ? "x" : /linkedin\.com$|lnkd\.in$/.test(h) ? "linkedin" : /facebook\.com$|instagram\.com$|fb\.com$/.test(h) ? "facebook"
        : /youtube\.com$|youtu\.be$/.test(h) ? "youtube" : /whatsapp\.com$|wa\.me$/.test(h) ? "whatsapp" : /(^|\.)t\.me$|telegram\.org$/.test(h) ? "telegram" : h;
    }
    var dev = /ipad|tablet/i.test(ua) ? "tablet" : /mobi|android|iphone/i.test(ua) ? "mobile" : "desktop";
    fetch("https://lsbjpdblcdlrddnrzqax.supabase.co/rest/v1/rpc/radar_visit", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", apikey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxzYmpwZGJsY2RscmRkbnJ6cWF4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzODM5MDEsImV4cCI6MjEwOTk1OTkwMX0.2XusRIKZCzFsXyTBZ6bQFOmYHbHGRoLq33xun3rCYiw", Authorization: "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxzYmpwZGJsY2RscmRkbnJ6cWF4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzODM5MDEsImV4cCI6MjEwOTk1OTkwMX0.2XusRIKZCzFsXyTBZ6bQFOmYHbHGRoLq33xun3rCYiw" }, body: JSON.stringify({ tok: tok, src: src, dev: dev, vid: vid }) });
  } catch (e) {}
})();
