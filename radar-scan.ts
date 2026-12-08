// AppHaat Radar: the "scan" function. Deploy it in Supabase as an Edge Function named  radar-scan
// (keep "Verify JWT" ON, so only logged-in AppHaat users can use it).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const MAX_BYTES = 1_500_000, DAILY_LIMIT = 20;

function privateIp(h: string): boolean {
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
}
async function checkHost(u: URL): Promise<string | null> {
  if (!/^https?:$/.test(u.protocol)) return "Only http and https links can be scanned.";
  const h = u.hostname.toLowerCase();
  if (u.port && !["80", "443"].includes(u.port)) return "This port is not allowed.";
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".localhost") || h.includes(":") || privateIp(h)) return "This address cannot be scanned.";
  if (!h.includes(".")) return "Enter a full website address.";
  try {
    // @ts-ignore: not every runtime has it
    const a = await Deno.resolveDns(h, "A");
    if (a.some((x: string) => privateIp(x))) return "This address cannot be scanned.";
  } catch (_) { /* no DNS answer here: the fetch below will tell */ }
  return null;
}
async function get(url: string, timeoutMs = 8000, method = "GET"): Promise<{ res: Response; finalUrl: string; ms: number }> {
  let cur = url; const t0 = Date.now();
  for (let i = 0; i < 5; i++) {
    const u = new URL(cur);
    const bad = await checkHost(u);
    if (bad) throw new Error(bad);
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeoutMs);
    const res = await fetch(cur, { method, redirect: "manual", signal: ctl.signal, headers: { "User-Agent": "Mozilla/5.0 (compatible; AppHaatRadar/1.0; +https://github.com/)", "Accept": "text/html,application/xhtml+xml" } });
    clearTimeout(timer);
    if ([301, 302, 303, 307, 308].includes(res.status) && res.headers.get("location")) { cur = new URL(res.headers.get("location")!, cur).toString(); continue; }
    return { res, finalUrl: cur, ms: Date.now() - t0 };
  }
  throw new Error("Too many redirects.");
}
async function readText(res: Response, max: number): Promise<string> {
  const reader = res.body?.getReader(); if (!reader) return "";
  const parts: Uint8Array[] = []; let size = 0;
  while (size < max) { const { done, value } = await reader.read(); if (done || !value) break; parts.push(value); size += value.length; }
  try { await reader.cancel(); } catch (_) { /* done */ }
  const all = new Uint8Array(Math.min(size, max)); let o = 0;
  for (const p of parts) { const take = Math.min(p.length, all.length - o); all.set(p.subarray(0, take), o); o += take; if (o >= all.length) break; }
  return new TextDecoder("utf-8", { fatal: false }).decode(all);
}
const dec = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const strip = (s: string) => dec(s.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<noscript[\s\S]*?<\/noscript>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const attr = (tag: string, name: string) => { const m = tag.match(new RegExp("[\\s\"']" + name + "\\s*=\\s*(\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i")); return m ? dec(m[2] ?? m[3] ?? m[4] ?? "") : ""; };
const abs = (href: string, base: string) => { try { return new URL(href, base).toString(); } catch (_) { return ""; } };

function parse(html: string, base: string) {
  const f: Record<string, unknown> = {};
  const mt = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i); f.title = mt ? strip(mt[1]).slice(0, 300) : "";
  const meta: Record<string, string> = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) { const t = m[0]; const k = (attr(t, "name") || attr(t, "property") || attr(t, "http-equiv")).toLowerCase(); const v = attr(t, "content"); if (k && v && !(k in meta)) meta[k] = v; }
  f.description = (meta["description"] || "").slice(0, 600); f.keywords = (meta["keywords"] || "").slice(0, 300);
  f.og = { title: meta["og:title"] || "", description: meta["og:description"] || "", image: abs(meta["og:image"] || "", base), site: meta["og:site_name"] || "", type: meta["og:type"] || "" };
  f.twitterCard = meta["twitter:card"] || ""; f.viewport = !!meta["viewport"]; f.robotsMeta = (meta["robots"] || "").toLowerCase(); f.themeColor = !!meta["theme-color"];
  const links: { rel: string; href: string; sizes: string }[] = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) { const t = m[0]; links.push({ rel: attr(t, "rel").toLowerCase(), href: attr(t, "href"), sizes: attr(t, "sizes") }); }
  const canon = links.find((l) => l.rel === "canonical"); f.canonical = canon ? abs(canon.href, base) : "";
  f.hreflang = links.filter((l) => l.rel === "alternate").length;
  const icons = links.filter((l) => /icon/.test(l.rel) && l.href).map((l) => ({ href: abs(l.href, base), size: parseInt((l.sizes || "0").split("x")[0]) || 0, apple: l.rel.includes("apple") }));
  f.hasIcon = icons.length > 0; f.hasAppleIcon = icons.some((i) => i.apple);
  const best = icons.sort((a, b) => (b.apple ? 1000 : 0) + b.size - ((a.apple ? 1000 : 0) + a.size))[0];
  f.icon = best ? best.href : "";
  f.manifest = links.some((l) => l.rel === "manifest");
  const lang = html.match(/<html\b[^>]*>/i); f.lang = lang ? attr(lang[0], "lang") : "";
  const heads = (tag: string) => [...html.matchAll(new RegExp("<" + tag + "\\b[^>]*>([\\s\\S]*?)</" + tag + ">", "gi"))].map((m) => strip(m[1])).filter(Boolean);
  const h1 = heads("h1"), h2 = heads("h2"), h3 = heads("h3");
  f.h1 = h1.slice(0, 5).map((x) => x.slice(0, 160)); f.h1Count = h1.length; f.h2 = h2.slice(0, 8).map((x) => x.slice(0, 120)); f.h2Count = h2.length; f.h3Count = h3.length;
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  f.imgTotal = imgs.length; f.imgNoAlt = imgs.filter((t) => !/\salt\s*=\s*("[^"]+"|'[^']+')/i.test(t)).length;
  f.schemaTypes = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].flatMap((m) => [...m[1].matchAll(/"@type"\s*:\s*"([^"]+)"/g)].map((x) => x[1])).slice(0, 6);
  const text = strip(html); f.words = text ? text.split(" ").length : 0; f.textSample = text.slice(0, 1200);
  const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (_) { return ""; } };
  const myHost = hostOf(base);
  const anchors = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => ({ href: attr(m[0], "href"), text: strip(m[1]).toLowerCase().slice(0, 60) }));
  let internal = 0, external = 0; const social = new Set<string>(); const found: Record<string, boolean> = {};
  for (const a of anchors) {
    if (!a.href || a.href.startsWith("#") || a.href.startsWith("javascript")) continue;
    const full = abs(a.href, base); const h = hostOf(full);
    if (h && h === myHost) internal++; else if (h) external++;
    for (const s of ["twitter.com", "x.com", "linkedin.com", "github.com", "facebook.com", "instagram.com", "youtube.com", "t.me", "discord.gg", "discord.com"]) if (h === s || h.endsWith("." + s)) social.add(s);
    const hay = (a.href + " " + a.text).toLowerCase();
    if (/privacy/.test(hay)) found.privacy = true; if (/terms|conditions/.test(hay)) found.terms = true; if (/contact|support|help@/.test(hay) || a.href.startsWith("mailto:")) found.contact = true;
    if (/about/.test(hay)) found.about = true; if (/pricing|plans/.test(hay)) found.pricing = true; if (/blog|news|docs|guide/.test(hay)) found.content = true;
    if (/sign ?up|get started|try|download|buy|start free|demo|install|join|book/.test(a.text)) found.cta = true;
  }
  f.internalLinks = internal; f.externalLinks = external; f.social = [...social]; f.found = found;
  const lower = html.toLowerCase();
  f.analytics = ["googletagmanager.com", "google-analytics.com", "gtag(", "plausible.io", "umami", "posthog", "fathom", "clarity.ms", "mixpanel", "segment.com", "cloudflareinsights", "matomo"].filter((k) => lower.includes(k)).slice(0, 4);
  f.htmlKb = Math.round(html.length / 1024);
  return f;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("Authorization") || "";
    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ ok: false, error: "Please log in." }, 401);
    const body = await req.json().catch(() => ({}));
    let raw = String(body.url || "").trim();
    if (!raw) return json({ ok: false, error: "Enter your product link." }, 400);
    if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
    let target: URL;
    try { target = new URL(raw); } catch (_) { return json({ ok: false, error: "That does not look like a web address." }, 400); }

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await admin.from("radar_scans").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
    if ((count || 0) >= DAILY_LIMIT) return json({ ok: false, error: "You reached today's limit of " + DAILY_LIMIT + " scans. Please try again tomorrow." }, 429);
    await admin.from("radar_scans").insert({ user_id: user.id, url: target.toString().slice(0, 300) });

    const host = target.hostname.toLowerCase();
    const kind = host === "play.google.com" ? "play" : host === "apps.apple.com" ? "appstore" : "website";
    const { res, finalUrl, ms } = await get(target.toString());
    if (res.status >= 400) return json({ ok: false, error: "We could not open that page (it answered with error " + res.status + ")." }, 200);
    const type = res.headers.get("content-type") || "";
    if (!/html|xml/i.test(type)) return json({ ok: false, error: "That link is not a web page." }, 200);
    const html = await readText(res, MAX_BYTES);
    const facts = parse(html, finalUrl) as Record<string, unknown>;
    const origin = new URL(finalUrl).origin;
    const probe = async (p: string) => { try { const r = await get(origin + p, 4000); const t = r.res.status < 400 ? await readText(r.res, 4000) : ""; return { ok: r.res.status < 400, text: t }; } catch (_) { return { ok: false, text: "" }; } };
    const [robots, sitemap] = kind === "website" ? await Promise.all([probe("/robots.txt"), probe("/sitemap.xml")]) : [{ ok: true, text: "" }, { ok: true, text: "" }];
    facts.kind = kind; facts.finalUrl = finalUrl; facts.https = finalUrl.startsWith("https://"); facts.ms = ms; facts.status = res.status;
    facts.compressed = !!res.headers.get("content-encoding"); facts.hsts = !!res.headers.get("strict-transport-security");
    facts.hasRobotsTxt = robots.ok && /user-agent|sitemap|disallow/i.test(robots.text); facts.robotsBlocksAll = /disallow:\s*\/\s*$/im.test(robots.text);
    facts.hasSitemap = sitemap.ok && /<urlset|<sitemapindex|<\?xml/i.test(sitemap.text);
    return json({ ok: true, facts });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Something went wrong.";
    return json({ ok: false, error: /abort/i.test(msg) ? "The page took too long to answer." : msg }, 200);
  }
});
