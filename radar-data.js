/* AppHaat Radar: the launch platforms and the words for each one (all written from what the scan found, and always editable) */
const RADAR_CATS = ["AI & Automation", "SaaS & Business", "Developer tools", "Productivity", "Marketing", "E-commerce", "Education", "Finance", "Health & Fitness", "Games", "Social", "Design", "Other"];
const RADAR_TOPICS = {
  "AI & Automation": ["Artificial Intelligence", "Bots", "Productivity"], "SaaS & Business": ["SaaS", "Productivity", "Business"], "Developer tools": ["Developer Tools", "Open Source", "Tech"],
  "Productivity": ["Productivity", "Task Management", "Tech"], "Marketing": ["Marketing", "SEO", "Growth"], "E-commerce": ["E-Commerce", "Marketing", "Shopping"], "Education": ["Education", "Productivity", "Tech"],
  "Finance": ["Fintech", "Finance", "Payments"], "Health & Fitness": ["Health & Fitness", "Wellness", "Lifestyle"], "Games": ["Games", "Fun", "Mobile"], "Social": ["Social Network", "Community", "Messaging"],
  "Design": ["Design Tools", "Productivity", "No-Code"], "Other": ["Tech", "Productivity", "Website"]
};
const RADAR_SUBS = ["SideProject", "IMadeThis", "alphaandbetausers"];
const RSTOP = new Set("the and for with that this your you our are was were will can from have has not but all any more most into about their they them than then also just like get got use used using make made new best top free online app apps website site page home welcome page one two its it's we us to of in on at by an a is as or be if so do how what why when who which".split(" "));

const enc = encodeURIComponent;
const lowerFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
/* cut at a word, never in the middle of one, no dots at the end */
function clipWords(s, n){
  s = String(s || "").replace(/\s+/g, " ").trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n), i = cut.lastIndexOf(" ");
  let out = (i > n * 0.55 ? cut.slice(0, i) : cut).replace(/[\s,;:\-–—&]+$/, "");
  const tail = /\s(and|or|with|for|to|of|in|on|at|the|a|an|but|from|by|as|that|your|our)$/i;
  while (tail.test(out)) out = out.replace(tail, "").replace(/[\s,;:\-–—&]+$/, "");
  return out;
}
const tl = (s) => String(s || "").replace(/[.!?\s]+$/, "");
/* cut at the end of a sentence if one fits */
function clipSentence(s, n){
  s = String(s || "").replace(/\s+/g, " ").trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n), m = [...cut.matchAll(/[.!?](\s|$)/g)].pop();
  return m && m.index > n * 0.5 ? cut.slice(0, m.index + 1) : clipWords(s, n - 1) + ".";
}
const neutral = (s) => String(s || "").replace(/!+/g, "").replace(/\b(the )?(best|ultimate|revolutionary|amazing|world'?s|number one|#1|game[- ]chang\w+|incredible|perfect)\b/gi, "").replace(/\s{2,}/g, " ").replace(/\s+([,.:;])/g, "$1").trim();

function radarName(f, host){
  let t = String(f.title || "").replace(/\s*[-–|]\s*Apps on Google Play$/i, "").replace(/\s+on the App Store$/i, "").trim();
  const parts = t.split(/\s[|\-–—·•]\s|:\s/).map((x) => x.trim()).filter(Boolean);
  const site = f.og && f.og.site ? f.og.site.trim() : "";
  let name = site && site.length <= 40 ? site : (parts.filter((p) => p.length <= 40 && !/^(home|welcome|index)$/i.test(p)).sort((a, b) => a.length - b.length)[0] || parts[0] || "");
  if (!name) name = String(host || "").replace(/^www\./, "").split(".")[0];
  return clipWords(name, 40).replace(/^./, (c) => c.toUpperCase());
}
function radarTagline(f, name){
  const cands = [f.og && f.og.description, f.description, (f.h1 || [])[0], String(f.title || "").split(/\s[|\-–—·•]\s|:\s/).slice(1).join(" - ")].map((x) => String(x || "").trim()).filter((x) => x && x.toLowerCase() !== String(name).toLowerCase());
  const first = cands.map((c) => c.split(/(?<=[.!?])\s/)[0]).find((c) => c.length >= 12) || cands[0] || "";
  return neutral(clipWords(first, 90));
}
function radarKeywords(f, cat){
  const text = [f.title, f.description, (f.h1 || []).join(" "), (f.h2 || []).join(" ")].join(" ").toLowerCase().replace(/[^a-z0-9\s-]/g, " ");
  const freq = {};
  text.split(/\s+/).filter((w) => w.length >= 4 && !RSTOP.has(w) && !/^\d+$/.test(w)).forEach((w) => { freq[w] = (freq[w] || 0) + 1; });
  const top = Object.keys(freq).sort((a, b) => freq[b] - freq[a]).slice(0, 7);
  return [...new Set([...top, String(cat || "").toLowerCase()].filter(Boolean))].slice(0, 8);
}
function radarGuessCat(f){
  const t = [f.title, f.description, (f.h1 || []).join(" "), (f.h2 || []).join(" ")].join(" ").toLowerCase();
  const has = (re) => re.test(t);
  if (has(/\b(ai|gpt|llm|chatbot|automation|automate|agent|assistant|bot)\b/)) return "AI & Automation";
  if (has(/\b(api|sdk|developer|developers|code|open source|github|cli)\b/)) return "Developer tools";
  if (has(/\b(shop|store|cart|checkout|ecommerce|e-commerce|products)\b/)) return "E-commerce";
  if (has(/\b(learn|course|courses|lesson|students|education|tutor)\b/)) return "Education";
  if (has(/\b(game|games|play|gaming)\b/)) return "Games";
  if (has(/\b(invoice|payments?|finance|crypto|bank|loan|budget)\b/)) return "Finance";
  if (has(/\b(health|fitness|workout|diet|wellness|meditation)\b/)) return "Health & Fitness";
  if (has(/\b(seo|marketing|leads|campaign|newsletter)\b/)) return "Marketing";
  if (has(/\b(design|figma|ui kit|logo|template)\b/)) return "Design";
  if (has(/\b(community|social|friends|chat|messaging)\b/)) return "Social";
  if (has(/\b(saas|platform|dashboard|teams|business|software)\b/)) return "SaaS & Business";
  return "Productivity";
}
/* the first draft of the product details; the person can change every word */
function radarDefaults(f, host){
  const name = radarName(f, host), cat = radarGuessCat(f), tagline = radarTagline(f, name);
  const about = clipSentence(String(f.description || (f.og && f.og.description) || f.textSample || tagline).replace(/\s+/g, " "), 400);
  return { name, tagline, about, cat, keys: radarKeywords(f, cat).join(", "), points: (f.h2 || []).slice(0, 3).map((x) => clipWords(x, 80)).join("\n"), why: "", who: "" };
}

const PH = "[write it here]";
const ph = (v, hint) => (String(v || "").trim() ? String(v).trim() : "[" + hint + "]");
const bullets = (d) => String(d.points || "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 4).map((x) => "- " + x).join("\n") || "- [what it does]\n- [what makes it different]";

const RADAR_PLATFORMS = [
  { id: "ph", name: "Product Hunt", mark: "P", color: "#da552f", best: "Launch day buzz and your first users", when: "Pick a day, launch just after midnight Pacific time",
    fields: [{ k: "name", label: "Product name", max: 40 }, { k: "tagline", label: "Tagline", max: 60 }, { k: "topics", label: "Topics (up to 3)", max: 120 }, { k: "desc", label: "Description", max: 260, long: 1 }, { k: "comment", label: "First comment (from the maker)", max: 1500, long: 1 }],
    kit: (d, link, f, short) => ({ name: clipWords(d.name, 40), tagline: neutral(clipWords(d.tagline, 60)), topics: (RADAR_TOPICS[d.cat] || RADAR_TOPICS.Other).join(", "), desc: clipSentence(d.about, 260),
      comment: `Hi everyone, I'm the maker of ${d.name}.\n\n${ph(d.why, "why you built it, in one line")}\n\n${tl(d.tagline)}. It is made for ${ph(d.who, "who it is for")}.\n\nTry it here: ${short || link}\n\nI would love your honest feedback, especially on [one thing you want feedback on]. Thank you for taking a look!` }),
    submit: () => "https://www.producthunt.com/posts/new",
    dos: ["Use your own name and account, not the product's.", "Prepare a 240x240 thumbnail and at least 2 gallery images (1270x760).", "Answer every comment on launch day."],
    donts: ["Do not put emojis or slogans in the product name.", "Do not ask people to upvote. Ask for feedback.", "Do not use hype words like 'best' or 'revolutionary'."] },
  { id: "hn", name: "Hacker News (Show HN)", mark: "Y", color: "#ff6600", best: "Technical people, honest feedback", when: "A weekday morning (US Eastern time) works well",
    fields: [{ k: "title", label: "Title (must start with Show HN:)", max: 80 }, { k: "comment", label: "First comment", max: 1500, long: 1 }],
    kit: (d, link) => { const head = "Show HN: " + clipWords(d.name, 30) + " - "; return { title: head + neutral(clipWords(d.tagline, 80 - head.length)),
      comment: `Hi HN, I'm the maker. ${ph(d.why, "why you built it, in one line")}\n\n${d.about}\n\nYou can try it here without signing up: [yes or no, and how].\n\nI would like feedback on [one specific question]. I'm around to answer questions.` }; },
    submit: (c, link) => "https://news.ycombinator.com/submitlink?u=" + enc(link) + "&t=" + enc(c.title || ""),
    dos: ["It must be something people can try. A sign-up page or a landing page alone is not a Show HN.", "Stay around and answer questions.", "Keep the title plain and under 80 characters."],
    donts: ["Do not use capital letters, exclamation marks or praise in the title.", "Do not ask friends to upvote or comment.", "Do not post a waitlist."] },
  { id: "reddit", name: "Reddit", mark: "R", color: "#ff4500", best: "Real users and honest opinions", when: "Read the community's rules first, then post once",
    fields: [{ k: "sub", label: "Community (without r/)", max: 40 }, { k: "title", label: "Post title", max: 300 }, { k: "body", label: "Post text", max: 2500, long: 1 }],
    kit: (d, link, f, short) => ({ sub: radarSubsFor(radarTags(f || {}, d))[0], title: clipWords("I built " + d.name + ": " + lowerFirst(neutral(d.tagline)), 300),
      body: `Hi everyone! I built **${d.name}**: ${lowerFirst(d.tagline)}\n\n**Who it is for:** ${ph(d.who, "who it is for")}\n\n**What it does:**\n${bullets(d)}\n\n${ph(d.why, "why you built it, in one line")}\n\nLink: ${short || link}\n\nI would love your feedback on [one specific question].` }),
    submit: (c, link) => "https://www.reddit.com/r/" + enc(c.sub || RADAR_SUBS[0]) + "/submit?type=LINK&url=" + enc(link) + "&title=" + enc(c.title || ""),
    dos: ["Every community has its own rules. Read them before you post.", "Share the story and ask a real question.", "Reply to comments."],
    donts: ["Do not post the same link in many communities on the same day.", "Do not post only a link with no story.", "Do not ask for upvotes."] },
  { id: "bl", name: "BetaList", mark: "B", color: "#4b6ee6", best: "Early adopters who like new startups", when: "Submit early, reviews can take time",
    fields: [{ k: "name", label: "Startup name", max: 40 }, { k: "tagline", label: "One-line pitch (keep it short)", max: 60 }, { k: "desc", label: "Description (keep it plain)", max: 400, long: 1 }, { k: "cat", label: "Category", max: 60 }],
    kit: (d) => ({ name: clipWords(d.name, 40), tagline: neutral(clipWords(d.tagline, 60)), desc: clipSentence(d.about, 400).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ""), cat: d.cat }),
    submit: () => "https://betalist.com/submit",
    dos: ["Link only your website. Extra links are not wanted.", "Make sure the page shows a clear next step, such as a sign-up or a try button."],
    donts: ["Do not use emojis or unusual characters.", "Do not submit a page with no clear next step."] },
  { id: "ih", name: "Indie Hackers", mark: "I", color: "#0e2439", best: "Founders, feedback and your story", when: "Share your story, not just a link",
    fields: [{ k: "title", label: "Post title", max: 100 }, { k: "body", label: "Post text", max: 2500, long: 1 }],
    kit: (d, link, f, short) => ({ title: "Show IH: " + clipWords(d.name, 30) + " - " + neutral(clipWords(d.tagline, 55)),
      body: `Hey Indie Hackers! I'm building ${d.name}: ${lowerFirst(d.tagline)}\n\n**Why I built it:** ${ph(d.why, "why you built it")}\n\n**Who it is for:** ${ph(d.who, "who it is for")}\n\n**Where I am:** [users, revenue or stage]\n\n**What I need:** [feedback, beta testers or advice]\n\nLink: ${short || link}` }),
    submit: () => "https://www.indiehackers.com/new-post",
    dos: ["Tell the story, share numbers if you have them, and ask for something specific.", "New accounts may need to take part in the community a little before they can post links."],
    donts: ["Do not post only 'check out my product'.", "Do not only talk about yourself. Help others in the comments too."] },
  { id: "seo", name: "Google (SEO)", mark: "G", color: "#1a73e8", best: "Getting found on Google, for free", when: "Do it today, results come over weeks",
    fields: [{ k: "titleTag", label: "Title tag", max: 60 }, { k: "metaDesc", label: "Meta description", max: 155, long: 1 }, { k: "keys", label: "Keywords (to use in your text)", max: 200 }, { k: "ogTitle", label: "Share title (Open Graph)", max: 60 }, { k: "ogDesc", label: "Share description", max: 155, long: 1 }, { k: "jsonld", label: "Structured data (paste in your page head)", max: 1200, long: 1, code: 1 }],
    kit: (d, link, f) => { const url = (f && f.finalUrl) || link; return { titleTag: clipWords(d.name + " - " + d.tagline, 60), metaDesc: clipSentence(d.about, 155), keys: d.keys, ogTitle: clipWords(d.name + " | " + d.tagline, 60), ogDesc: clipSentence(d.about, 155),
      jsonld: '<script type="application/ld+json">\n' + JSON.stringify({ "@context": "https://schema.org", "@type": "SoftwareApplication", name: d.name, description: clipSentence(d.about, 155), url, applicationCategory: d.cat }, null, 2) + "\n</script>" }; },
    submit: () => "https://search.google.com/search-console",
    seo: 1,
    dos: ["Add your site to Google Search Console and submit your sitemap.", "Put the title and description in your page head, and use your keywords in your headings and text."],
    donts: ["Do not stuff keywords again and again.", "Do not use the same title on every page.", "Do not buy backlinks."] }
];
const radarPlatform = (id) => RADAR_PLATFORMS.find((p) => p.id === id);
const radarLeft = (c) => Object.values(c || {}).some((v) => /\[[^\]]{4,}\]/.test(String(v)));
const radarLink = (code) => new URL("r.html?c=" + code, location.href).toString();

/* ---------- what kind of product is it? (used to pick the right platforms) ---------- */
function radarTags(f, d){
  const t = [f.title, f.description, (f.h1 || []).join(" "), (f.h2 || []).join(" "), d.keys, d.about].join(" ").toLowerCase();
  const tg = new Set(), has = (re) => re.test(t), c = d.cat;
  if (c === "AI & Automation" || has(/\b(ai|gpt|llm|chatbot|agent|machine learning|automation|automate)\b/)) tg.add("ai");
  if (c === "Developer tools" || has(/\b(api|sdk|developers?|cli|open source|github|framework|library|devops)\b/)) tg.add("dev");
  if (c === "SaaS & Business" || has(/\b(saas|dashboard|crm|b2b|workflow|subscription)\b/)) tg.add("saas");
  if (c === "Games" || has(/\b(game|games|gaming|puzzle)\b/)) tg.add("game");
  if (c === "E-commerce") tg.add("ecom");
  if (c === "Design" || has(/\b(figma|ui kit)\b/)) tg.add("design");
  if (c === "Marketing") tg.add("marketing"); if (c === "Productivity") tg.add("prod"); if (c === "Education") tg.add("edu"); if (c === "Finance") tg.add("fin"); if (c === "Health & Fitness") tg.add("health"); if (c === "Social") tg.add("social");
  if (has(/\bopen[- ]source\b/)) tg.add("open");
  if (f.kind === "play") tg.add("play"); if (f.kind === "appstore") tg.add("ios");
  if (f.kind === "play" || f.kind === "appstore") tg.add("mobile"); else tg.add("web");
  return tg;
}
function radarSubsFor(tg){
  if (tg.has("game")) return ["playmygame", "IndieGaming", "SideProject"];
  if (tg.has("play")) return ["SideProject", "androidapps"];
  if (tg.has("ios")) return ["SideProject", "iosapps"];
  if (tg.has("dev") || tg.has("open")) return ["SideProject", "webdev", "opensource"];
  return RADAR_SUBS;
}
const anyOf = (tg, a) => a.some((x) => tg.has(x));
/* each platform says how well it fits this product (0 to 100) and why */
const RADAR_FIT = {
  ph: (tg) => [78 - (tg.has("game") ? 6 : 0), "The biggest daily launch audience. Good for almost any product that has a clear story."],
  hn: (tg) => anyOf(tg, ["dev", "open"]) ? [88, "Developers love to try new tools and give honest feedback."] : anyOf(tg, ["ai", "saas"]) ? [68, "Technical readers give sharp feedback. Your product must be something they can try."] : tg.has("mobile") ? [30, "Show HN wants something people can try, which is harder for a store app."] : [38, "Only worth it if people can try your product without signing up."],
  reddit: (tg) => tg.has("game") ? [76, "Gamers test and share new games in their own communities."] : tg.has("mobile") ? [66, "App communities give honest feedback on new apps."] : [62, "Real users give honest opinions. Pick one community that fits."],
  bl: (tg) => anyOf(tg, ["game", "ecom"]) ? [40, "Early adopters look here, but it is mostly for new tech startups."] : [60 + (anyOf(tg, ["saas", "ai", "web"]) ? 10 : 0), "Early adopters look here for new startups to try."],
  ih: (tg) => anyOf(tg, ["saas", "dev", "marketing", "ai", "prod"]) ? [72, "Founders and indie makers love a good build story and real numbers."] : [45, "Founders read it. Good if you tell your story."],
  peerlist: (tg) => anyOf(tg, ["dev", "design", "open", "ai"]) ? [76, "Builders, developers and designers launch here every Monday."] : tg.has("saas") ? [60, "A friendly community of builders with a weekly launch."] : [38, "A community of builders. A weaker fit for your kind of product."],
  uneed: (tg) => anyOf(tg, ["saas", "ai", "dev", "prod", "marketing"]) ? [72, "A launch board for software, AI and indie tools."] : [44, "A launch board for tech products."],
  devhunt: (tg) => tg.has("dev") ? [92, "Made only for developer tools: APIs, CLIs, SDKs and open source."] : [0, ""],
  saashub: (tg) => anyOf(tg, ["saas", "dev", "marketing", "prod", "ai"]) ? [64, "People who compare software find you here, next to known tools."] : [28, ""],
  alt: (tg) => anyOf(tg, ["prod", "saas", "design", "ai", "mobile"]) ? [56, "Shows your product to people who search for an alternative to a known app."] : [40, "Shows your product to people who search for an alternative to a known app."],
  taaft: (tg) => tg.has("ai") ? [84, "People use this directory only to find AI tools."] : [0, ""],
  fp: (tg) => tg.has("ai") ? [72, "Another place where people go to find AI tools."] : [0, ""],
  itch: (tg) => tg.has("game") ? [90, "The home of indie games. People play right on the page."] : [0, ""],
  ln: () => [42, "A simple directory of new startups. Quick to submit."],
  bp: () => [40, "A small community of early adopters."],
  cb: () => [34, "A company profile that makes you look real to partners and press."]
};
/* the best 5 launch platforms for this product, and the next few as extra choices (Google SEO is always added) */
function radarPick(f, d){
  const tg = radarTags(f || {}, d || {}), why = {};
  const rank = Object.keys(RADAR_FIT).map((id) => { const [score, w] = RADAR_FIT[id](tg); why[id] = w; return { id, score }; }).filter((x) => x.score > 0 && radarPlatform(x.id)).sort((a, b) => b.score - a.score);
  return { picks: rank.slice(0, 5).map((x) => x.id), more: rank.slice(5).map((x) => x.id), why, tags: [...tg] };
}

/* ---------- more places to launch (the words follow a simple common shape) ---------- */
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;
const DIR_FIELDS = [{ k: "name", label: "Name", max: 40, soft: 1 }, { k: "tagline", label: "One-line pitch", max: 60, soft: 1 }, { k: "desc", label: "Description", max: 300, soft: 1, long: 1 }, { k: "cat", label: "Category", max: 60, soft: 1 }, { k: "tags", label: "Tags or keywords", max: 150, soft: 1 }];
const dirKit = (extra) => (d) => ({ name: clipWords(d.name, 40), tagline: neutral(clipWords(d.tagline, 60)), desc: clipSentence(d.about, 300).replace(emojiRe, ""), cat: d.cat, tags: d.keys, ...(extra ? extra(d) : {}) });
const DIR_DOS = ["Use the same name and one-line pitch on every platform.", "Add a working link and real screenshots."];
const DIR_DONTS = ["Do not use emojis or hype words.", "Do not submit before your page works."];
const dir = (id, name, mark, color, best, when, url, how, extraFields, extraKit) => ({ id, name, mark, color, best, when, how, home: !!how, fields: DIR_FIELDS.concat(extraFields || []), kit: dirKit(extraKit), submit: () => url, dos: DIR_DOS, donts: DIR_DONTS });
RADAR_PLATFORMS.push(
  dir("peerlist", "Peerlist Launchpad", "P", "#00aa45", "Builders, developers and designers", "Projects launch every Monday", "https://peerlist.io/launchpad", "You need a Peerlist profile. Finish it before you launch."),
  dir("uneed", "Uneed", "U", "#e11d74", "Indie tools, SaaS and AI products", "Free queue, with paid fast options", "https://www.uneed.best/submit-a-tool", "Create an account first, then fill the form."),
  dir("devhunt", "DevHunt", "D", "#2d6cdf", "Developer tools", "A weekly launch for developer tools", "https://devhunt.org/", "Sign in, open your account, submit your tool and pick a launch week."),
  dir("saashub", "SaaSHub", "S", "#2b9348", "People comparing software", "Submit once, it stays listed", "https://www.saashub.com/", "Tap Submit a product on the site."),
  dir("alt", "AlternativeTo", "A", "#0f766e", "People looking for an alternative app", "Submit once, it stays listed", "https://alternativeto.net/", "Sign in, open your profile menu and tap Add new application.", [{ k: "altto", label: "It is an alternative to (a well-known app)", max: 80, soft: 1 }], () => ({ altto: "[the well-known app yours replaces]" })),
  dir("taaft", "There's An AI For That", "T", "#6c47ff", "People searching for AI tools", "Submit once, it stays listed", "https://theresanaiforthat.com/", "Look for the Submit button on the site."),
  dir("fp", "Futurepedia", "F", "#0ea5e9", "People searching for AI tools", "Submit once, it stays listed", "https://www.futurepedia.io/", "Look for Submit a tool on the site."),
  dir("itch", "itch.io", "i", "#fa5c5c", "Indie games people can play at once", "Upload when your game is playable", "https://itch.io/game/new", "Create a free account, then add your game page."),
  dir("ln", "Launching Next", "L", "#475569", "A simple directory of new startups", "Takes about a minute", "https://www.launchingnext.com/submit/", ""),
  dir("bp", "Betapage", "B", "#7c3aed", "Early adopters", "Create an account, then submit", "https://betapage.co/", "Create an account, then tap Submit Startup."),
  dir("cb", "Crunchbase", "C", "#0b5cad", "A profile that makes you look real", "Do it once", "https://www.crunchbase.com/add-new", "Create a free account first, then choose Company.")
);
