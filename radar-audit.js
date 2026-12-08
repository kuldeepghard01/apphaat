/* AppHaat Radar: the product checkup. It looks at what the scan found and says what to do and what not to do. */
const RADAR_DONTS = [
  "Do not copy the same title and description onto every page.",
  "Do not buy backlinks or fake upvotes. Google and the launch sites punish it.",
  "Do not stuff the same keyword again and again.",
  "Do not launch before someone can really try your product.",
  "Do not disappear on launch day. Answer every comment."
];
const RADAR_LEVEL = { bad: 0, warn: 1, info: 2 };

function radarAudit(f){
  const items = [], good = [];
  const add = (level, area, t, why, fix, dont) => items.push({ level, area, t, why, fix, dont: dont || "" });
  const ok = (area, t) => good.push({ area, t });
  const len = (s) => String(s || "").length;
  const store = f.kind === "play" || f.kind === "appstore";

  if (store) {
    const name = radarName(f, "");
    if (!name) add("warn", "Store", "We could not read the app name", "The public page did not show a clear name.", "Open your store page in a browser and check that the name shows.");
    else if (name.length > 30) add("warn", "Store", "The app name is long (" + name.length + " letters)", "Both stores allow 30 letters, and shorter names are easier to remember.", "Use a name of 30 letters or fewer. Put the main keyword in it.", "Do not stuff many keywords into the name.");
    else ok("Store", "The app name is short enough");
    if (len(f.description) < 80) add("warn", "Store", "The description looks short", "People read the first lines to decide whether to install.", "Start with the main benefit in the first two lines. Then list features.", "Do not start with a long history of the company.");
    else ok("Store", "The description has enough text");
    if (!f.icon && !(f.og && f.og.image)) add("warn", "Store", "We could not see an icon", "A clear icon gets more taps.", "Use a simple icon that is easy to see in small size.");
    else ok("Store", "The icon is visible");
    add("info", "Store", "Add at least 4 screenshots and a short video", "Screenshots are the first thing people check.", "Show the main screen first, with a short line of text on each picture.", "Do not use plain phone screenshots with no text.");
    add("info", "Store", "Ask happy users for a rating inside the app", "More good ratings help your ranking and trust.", "Ask after the user finished something useful, not on the first open.", "Do not ask for a 5-star rating in exchange for rewards.");
    add("info", "Store", "Reply to reviews, good and bad", "Stores and users notice an active developer.", "Reply in a polite way within a few days.");
    return radarScore(items, good, true);
  }

  f.https ? ok("Trust", "Your site uses HTTPS") : add("bad", "Trust", "Your site is not on HTTPS", "Browsers warn visitors and Google prefers secure sites.", "Turn on HTTPS with your host (it is free) and send all pages to it.", "Do not ask for passwords or payments on a page without HTTPS.");
  const tl = len(f.title);
  if (!tl) add("bad", "Google", "Your page has no title", "The title is the blue link people see on Google.", "Add a title of 30 to 60 letters with your name and what the product does.", "Do not use only 'Home' or 'Untitled'.");
  else if (tl < 20) add("warn", "Google", "Your title is very short (" + tl + " letters)", "A short title wastes space on Google.", "Use 30 to 60 letters: name plus what it does.");
  else if (tl > 65) add("warn", "Google", "Your title is long (" + tl + " letters)", "Google cuts titles after about 60 letters.", "Put the important words first and keep it near 60 letters.");
  else ok("Google", "The title length is good");
  const dl = len(f.description);
  if (!dl) add("bad", "Google", "Your page has no meta description", "It is the text under the title on Google. Without it, Google picks random text.", "Write 70 to 160 letters that say what you do and for whom.", "Do not copy the same description on every page.");
  else if (dl < 50) add("warn", "Google", "Your meta description is short (" + dl + " letters)", "There is space to explain more.", "Use 70 to 160 letters.");
  else if (dl > 170) add("warn", "Google", "Your meta description is long (" + dl + " letters)", "Google cuts it after about 160 letters.", "Put the main point in the first 150 letters.");
  else ok("Google", "The meta description is good");
  if (f.h1Count === 0) add("bad", "Content", "Your page has no main heading (H1)", "The H1 tells people and Google what the page is about.", "Add one H1 that says what your product does.", "Do not use an image of text as your only heading.");
  else if (f.h1Count > 1) add("warn", "Content", "Your page has " + f.h1Count + " main headings", "One clear main heading works best.", "Keep one H1 and use H2 for the other headings.");
  else ok("Content", "One clear main heading");
  if (!f.viewport) add("bad", "Mobile", "Your page is not set up for phones", "Most visitors use a phone. Google also ranks the mobile version first.", "Add the viewport tag: <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.", "Do not make people zoom and scroll sideways.");
  else ok("Mobile", "The page is set up for phones");
  if (/noindex/.test(f.robotsMeta || "")) add("bad", "Google", "Your page tells Google not to list it (noindex)", "Google will not show this page in search at all.", "Remove the noindex tag from pages you want people to find.");
  if (f.robotsBlocksAll) add("bad", "Google", "Your robots.txt blocks every crawler", "Google cannot read your site.", "Change robots.txt so it does not say Disallow: / for everyone.");
  const og = f.og || {};
  if (!og.image) add("warn", "Sharing", "No share image (og:image)", "Links look plain when people share them on WhatsApp, X and LinkedIn.", "Add an image of 1200x630 and the og:title and og:description tags.", "Do not use a tiny logo as the share image.");
  else if (!og.title || !og.description) add("info", "Sharing", "The share tags are incomplete", "A title and description make shared links click better.", "Add og:title and og:description.");
  else ok("Sharing", "Your links look good when shared");
  if (!f.twitterCard) add("info", "Sharing", "No Twitter/X card tag", "It controls how your link looks on X.", "Add <meta name=\"twitter:card\" content=\"summary_large_image\">.");
  if (!f.hasIcon) add("warn", "Trust", "No site icon (favicon)", "Tabs, bookmarks and Google show it. Without it the site looks unfinished.", "Add a favicon and an apple-touch-icon.");
  else if (!f.hasAppleIcon) add("info", "Trust", "No home screen icon (apple-touch-icon)", "Phones use it when people add your site to the home screen.", "Add a 180x180 apple-touch-icon.");
  if (!f.lang) add("info", "Google", "No language set on the page", "It helps Google and screen readers.", "Add lang=\"en\" (or your language) to the html tag.");
  if (!(f.schemaTypes || []).length) add("info", "Google", "No structured data", "It can give you richer results on Google.", "Add the structured data from your Google kit.");
  if (f.imgTotal > 0 && f.imgNoAlt / f.imgTotal > 0.5) add("warn", "Google", f.imgNoAlt + " of " + f.imgTotal + " images have no alt text", "Alt text helps Google Images and people who use screen readers.", "Describe each important image in a few words.", "Do not stuff keywords into alt text.");
  else if (f.imgTotal > 0) ok("Google", "Most images have alt text");
  if (f.words < 150) add("warn", "Content", "There is very little text (" + f.words + " words)", "Google has little to understand, and visitors have little to trust.", "Add what it does, who it is for, how it works, pricing and answers to common questions.", "Do not hide your text inside images.");
  else if (f.words < 300) add("info", "Content", "The page is short (" + f.words + " words)", "A little more detail often helps visitors decide.", "Add a short how-it-works section and a few questions with answers.");
  else ok("Content", "There is enough text");
  if (f.words > 200 && f.h2Count === 0) add("info", "Content", "No sub-headings", "Sub-headings make the page easy to scan.", "Split the page into sections with H2 headings.");
  if (!f.hasSitemap) add("warn", "Google", "No sitemap.xml found", "A sitemap helps Google find all your pages.", "Create a sitemap.xml and submit it in Google Search Console.");
  else ok("Google", "A sitemap exists");
  if (!f.hasRobotsTxt) add("info", "Google", "No robots.txt found", "It tells crawlers where to look.", "Add a simple robots.txt that points to your sitemap.");
  if (f.ms > 2500) add("bad", "Speed", "Your page is slow to start (" + (f.ms / 1000).toFixed(1) + " s)", "Slow pages lose visitors and rank lower.", "Use faster hosting or a CDN, and cache your pages.", "Do not load huge images or many scripts on the first screen.");
  else if (f.ms > 1200) add("warn", "Speed", "Your page starts a bit slowly (" + (f.ms / 1000).toFixed(1) + " s)", "Under one second feels fast.", "Use caching, a CDN and smaller images.");
  else ok("Speed", "The page answers quickly");
  if (f.htmlKb > 600) add("warn", "Speed", "The page code is heavy (" + f.htmlKb + " KB)", "Heavy pages load slowly on phones.", "Remove unused code and load scripts later.");
  if (f.htmlKb > 30 && !f.compressed) add("warn", "Speed", "Your pages are not compressed", "Compression makes pages load much faster.", "Turn on gzip or brotli at your host.");
  if (f.https && !f.hsts) add("info", "Trust", "No HSTS security header", "It forces browsers to always use HTTPS.", "Turn it on at your host or CDN.");
  const found = f.found || {};
  if (!found.privacy) add("warn", "Trust", "No privacy policy link", "Visitors, Google ads and app stores expect one.", "Add a privacy policy and link it in the footer.");
  if (!found.contact) add("warn", "Trust", "No contact link", "People trust a product they can reach.", "Add a contact page or an email address.");
  if (!found.terms) add("info", "Trust", "No terms link", "Terms protect you and tell users the rules.", "Add terms of service in the footer.");
  if (!found.about) add("info", "Trust", "No about page", "People like to know who is behind a product.", "Add a short page about you and the product.");
  if (!(f.social || []).length) add("info", "Trust", "No social profile links", "Links to real profiles make your product look real.", "Link your X, LinkedIn, GitHub or other profiles.");
  if (!(f.analytics || []).length) add("warn", "Growth", "No visitor analytics found", "You cannot grow what you cannot measure.", "Add a simple analytics tool (Plausible, Umami or Google Analytics).");
  else ok("Growth", "Analytics is installed");
  if (!found.cta) add("warn", "Growth", "No clear next step (button or link)", "Visitors need to know what to do: try, sign up or buy.", "Add one main button such as 'Start free' near the top.", "Do not show five different buttons that all ask for different things.");
  else ok("Growth", "There is a clear next step");
  if (f.internalLinks < 3) add("info", "Content", "Very few links to other pages", "Links help visitors and Google move through your site.", "Link to pricing, about, contact and your best pages.");
  return radarScore(items, good, false);
}
function radarScore(items, good, store){
  let s = 100; items.forEach((i) => { s -= i.level === "bad" ? 9 : i.level === "warn" ? 4 : 1; });
  items.sort((a, b) => RADAR_LEVEL[a.level] - RADAR_LEVEL[b.level]);
  return { score: Math.max(8, Math.min(100, s)), items, good, store, top: items.filter((i) => i.level !== "info").slice(0, 3) };
}
const radarGrade = (s) => (s >= 85 ? "Great" : s >= 70 ? "Good" : s >= 50 ? "Needs work" : "Needs a lot of work");
