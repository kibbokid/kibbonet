#!/usr/bin/env node
/* ==========================================================================
   kibbokid — content sync
   Pulls every release from Bandcamp and the latest videos from YouTube and
   writes data/discography.js + data/videos.js. No dependencies (Node 18+).

     node scripts/sync.mjs

   Runs daily via .github/workflows/sync.yml, so new releases/videos appear
   on the site without anyone touching the code.
   ========================================================================== */
import fs from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = (f) => path.join(ROOT, "data", f);
const UA = "Mozilla/5.0 (compatible; kibbokid-site-sync/1.0)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadGlobal(file, name) {
  const ctx = { window: {} };
  try { vm.runInNewContext(await fs.readFile(DATA(file), "utf8"), ctx); } catch { /* missing file */ }
  return ctx.window[name];
}

async function writeGlobal(file, name, header, value) {
  const body = `/* ${header} */\nwindow.${name} = ${JSON.stringify(value, null, 2)};\n`;
  const prev = await fs.readFile(DATA(file), "utf8").catch(() => "");
  if (prev === body) return console.log(`  ${file}: unchanged`);
  await fs.writeFile(DATA(file), body);
  console.log(`  ${file}: updated`);
}

// Errors on the other site's side (outages, rate limits, network blips) are
// marked temporary: they're retried, and if they persist they don't fail the job.
class TemporaryError extends Error {}

async function get(url, attempts = 4) {
  for (let i = 1; ; i++) {
    let err;
    try {
      const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,application/xml" }, redirect: "follow" });
      if (res.ok) {
        const text = await res.text();
        // A bot-check page ("Client Challenge", "Just a moment...") comes back as
        // 200 OK but isn't the real page, so treat it like an outage.
        const title = (text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim();
        if (!/^(?:client challenge|just a moment|attention required)/i.test(title)) return { text, url: res.url };
        err = new TemporaryError(`site served a bot-check page ("${title}") — ${url}`);
      } else if (res.status === 429 || res.status >= 500) {
        err = new TemporaryError(`${res.status} ${res.statusText} — ${url}`);
      } else {
        throw new Error(`${res.status} ${res.statusText} — ${url}`); // e.g. 404: a real problem
      }
    } catch (e) {
      if (!(e instanceof TypeError)) throw e; // TypeError = network failure
      err = new TemporaryError(`${e.cause?.code || e.message} — ${url}`);
    }
    if (i >= attempts) throw err;
    console.log(`  … ${err.message}; retrying in ${10 * i}s`);
    await sleep(10_000 * i);
  }
}

const decode = (s) => s
  .replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, "&");

/* ------------------------------ Bandcamp -------------------------------- */

function isoDuration(d) { // "P00H03M22S" -> "3:22"
  const m = /P(?:T)?(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?/.exec(d || "");
  if (!m) return null;
  const s = (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + Math.round(+m[3] || 0);
  return s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : null;
}

async function fetchRelease(url) {
  const { text } = await get(url);
  const ldRaw = text.match(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/);
  const propsRaw = text.match(/<meta\s+name="bc-page-properties"\s+content="([^"]+)"/);
  if (!ldRaw) throw new Error(`no release data on ${url}`);
  const ld = JSON.parse(ldRaw[1]);
  const props = propsRaw ? JSON.parse(decode(propsRaw[1])) : {};
  const isTrack = props.item_type === "t" || ld["@type"] === "MusicRecording";
  const image = Array.isArray(ld.image) ? ld.image[0] : ld.image;
  const tracks = (ld.track?.itemListElement || []).map((t) => ({
    title: t.item?.name, duration: isoDuration(t.item?.duration),
  }));
  if (isTrack && !tracks.length) tracks.push({ title: ld.name, duration: isoDuration(ld.duration) });
  const date = ld.datePublished ? new Date(ld.datePublished) : null;
  return {
    type: isTrack ? "track" : "album",
    id: props.item_id ?? null,
    title: ld.name,
    url,
    artist: ld.byArtist?.name || null,
    date: date && !isNaN(date) ? date.toISOString().slice(0, 10) : null,
    cover: image ? image.replace(/_\d+\.(jpg|png)$/, "_10.$1") : null, // _10 = 1200px
    tracks,
  };
}

async function syncBandcamp(cfg) {
  if (!cfg.bandcampUrl) return console.log("Bandcamp: no bandcampUrl set, skipping");
  const origin = new URL(cfg.bandcampUrl).origin;
  console.log(`Bandcamp: ${origin}/music`);
  const page = await get(`${origin}/music`);
  const urls = new Set();

  if (!/\/music\/?$/.test(new URL(page.url).pathname)) {
    urls.add(page.url.split("?")[0]); // single-release artists redirect straight to it
  } else {
    const grid = page.text.match(/<ol[^>]+id="music-grid"[\s\S]*?<\/ol>/)?.[0] || "";
    const addLinks = (html) => {
      for (const m of html.matchAll(/href="([^"]*\/(?:album|track)\/[^"?#]+)/g)) urls.add(new URL(decode(m[1]), origin).href);
    };
    addLinks(grid);
    const extra = page.text.match(/data-client-items="([^"]+)"/); // overflow items on big grids
    if (extra) for (const i of JSON.parse(decode(extra[1]))) if (i.page_url) urls.add(new URL(i.page_url, origin).href);
    if (!urls.size) addLinks(page.text); // layout changed? look anywhere on the page
  }

  // If a release page can't be read this time, keep the copy saved last time
  // so it never disappears from the site because of a one-off error.
  const previous = new Map(((await loadGlobal("discography.js", "KIBBO_DISCOGRAPHY")) || []).map((r) => [r.url, r]));

  if (!urls.size) {
    // Usually Bandcamp briefly serving a bot-check page. Log what we got,
    // then refresh the releases we already know about instead.
    const title = decode(page.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "(no title)").trim();
    console.log(`  … no releases listed on ${page.url} (page title: "${title}", ${page.text.length} bytes); refreshing known releases`);
    for (const url of previous.keys()) urls.add(url);
    if (!urls.size) throw new TemporaryError("found no releases on the /music page");
  }
  const releases = [];
  let fresh = 0, allTemporary = true;
  for (const url of urls) {
    try { releases.push(await fetchRelease(url)); fresh++; console.log(`  ✓ ${url}`); }
    catch (e) {
      if (!(e instanceof TemporaryError)) allTemporary = false;
      const old = previous.get(url);
      if (old) releases.push(old);
      console.warn(`  ✗ ${e.message}${old ? " (kept previous copy)" : ""}`);
    }
    await sleep(800); // be polite
  }
  if (!fresh) {
    const msg = "could not read any release pages";
    throw allTemporary ? new TemporaryError(msg) : new Error(msg);
  }
  releases.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  await writeGlobal("discography.js", "KIBBO_DISCOGRAPHY",
    "AUTO-GENERATED by scripts/sync.mjs from Bandcamp. Manual edits will be overwritten.", releases);
}

/* ------------------------------- YouTube -------------------------------- */

async function syncYouTube(cfg) {
  if (!cfg.youtubeChannelId) return console.log("YouTube: no youtubeChannelId set, skipping");
  console.log(`YouTube: channel ${cfg.youtubeChannelId}`);
  const { text } = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${cfg.youtubeChannelId}`);
  const tag = (s, t) => decode(s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] || "").trim();
  const fresh = [...text.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: tag(e, "yt:videoId"),
    title: tag(e, "title"),
    date: tag(e, "published").slice(0, 10),
    description: tag(e, "media:description").split("\n")[0].slice(0, 200),
  })).filter((v) => v.id && !/\/shorts\//.test(text.match(new RegExp(`href="[^"]*${v.id}`))?.[0] || ""));

  // The feed only holds the latest 15 uploads, so merge with what we already have.
  const byId = new Map(((await loadGlobal("videos.js", "KIBBO_VIDEOS")) || []).map((v) => [v.id, v]));
  for (const v of fresh) byId.set(v.id, { ...byId.get(v.id), ...v });
  const exclude = new Set(cfg.youtubeExclude || []);
  const videos = [...byId.values()].filter((v) => !exclude.has(v.id))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  await writeGlobal("videos.js", "KIBBO_VIDEOS",
    "AUTO-GENERATED by scripts/sync.mjs from your YouTube channel feed. Videos added by hand are kept.", videos);
}

/* -------------------------------------------------------------------------- */

const cfg = await loadGlobal("config.js", "KIBBO_CONFIG");
if (!cfg) { console.error("Could not read data/config.js"); process.exit(1); }
let failed = false;
for (const job of [syncBandcamp, syncYouTube]) {
  try { await job(cfg); }
  catch (e) {
    if (e instanceof TemporaryError) {
      // Shows as a yellow warning on GitHub; tomorrow's run will try again.
      console.log(`::warning::Temporary problem, existing data kept, will retry next run: ${e.message}`);
    } else {
      failed = true;
      console.error(`  ! ${e.message} (existing data kept)`);
    }
  }
}
process.exit(failed ? 1 : 0);
