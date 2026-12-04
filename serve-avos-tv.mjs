#!/usr/bin/env node
/**
 * Local AVOS TV, PC-to-TV Remote, 4K OSINT Board, PC Media & REST/SSE Hub (Port 8095) — v1.8.0
 * - Serves AVOS TV UI (/), PC-to-TV Remote (/remote.html, /remote), and DLNA Panel (/dlna.html)
 * - /api/status          : Live PC CPU, RAM, Uptime, DLNA status, connected TVs
 * - /api/tv/status       : Live Samsung TV REST status (127.0.0.1) + connected AVOS TV clients + history
 * - /api/tv/play-youtube : Push YouTube video from PC to TV (TizenTube native account / AVOS player / DLNA)
 * - /api/tv/command      : Real-time PC-to-TV remote control (stop, tab, radio, republika, night, ambient, osint, slideshow, update)
 * - /api/osint/board     : 4K OSINT Live-Board (AVOS Panel + Berlin Flights, USGS Earthquakes, Live ISS, AI/Orchestrator/TradeGuard widget states)
 * - /api/avos/summary    : Live status of documented AVOS Panel REST APIs (127.0.0.1:8333) + catalog
 * - /api/avos/proxy      : Allowlisted GET proxy for documented public-safe AVOS REST endpoints
 * - /api/events          : Live SSE stream (PC stats every 5s + instant PC-to-TV remote commands)
 * - /api/youtube/search  : Fast native YouTube search for PC Remote & AVOS TV
 * - /api/news            : Fresh Tagesschau (DE) & RMF24 (PL) headlines
 * - /api/videos          : Lists local PC videos (C:\Users\<user>\Videos & Downloads) & streams via /local-video/:idx
 * - /api/photos          : Lists local PC photos (C:\Users\<user>\Pictures & Downloads) & serves via /local-photo/:idx
 * - /api/music           : Lists local PC music (C:\Users\<user>\Music & Downloads) & streams via /local-music/:idx
 * - /api/dlna/*          : DLNA Play/Pause/Resume/Stop/Wake/Volume/Status
 */
import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createAvosDb } from "./db.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = createAvosDb(__dirname);
const PORT = parseInt(process.env.AVOS_TV_PORT || "8095", 10);
const AVOS_PANEL = "http://127.0.0.1:8333";
const SAMSUNG_TV_API = ""; // Remote TV disabled (local-only mode)
const DLNA_SCRIPT = path.resolve(__dirname, "../../scripts/dlna-cast.mjs");
function resolveYtDlpBin() {
  if (process.env.YTDLP_BIN && fs.existsSync(process.env.YTDLP_BIN)) return process.env.YTDLP_BIN;
  const bundled = path.resolve(__dirname, "../../tools/yt-dlp.exe");
  if (fs.existsSync(bundled)) return bundled;
  const winget = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Packages", "yt-dlp.yt-dlp_Microsoft.Winget.Source_8wekyb3d8bbwe", "yt-dlp.exe");
  if (winget && fs.existsSync(winget)) return winget;
  return "yt-dlp";
}
const YTDLP_BIN = resolveYtDlpBin();
const ytStreamCache = new Map(); // videoId -> { url, ts }
const WP_CONFIG_FILE = path.join(__dirname, "wallpaper-config.json");
const RETRO_CONFIG_FILE = path.join(__dirname, "retro-config.json");
const FAVS_FILE = path.join(__dirname, "favorites.json");
const DEFAULT_ROMS_DIR = path.join(__dirname, "roms");

const DEFAULT_FAVORITES = [
  { id: "fav-republika", title: "TV Republika LIVE", type: "embed", target: "https://www.youtube.com/embed/live_stream?channel=UCc282c_TN8xIba_Z6GaDnQw&autoplay=1&rel=0", tag: "LIVE TV" },
  { id: "fav-rmf", title: "RMF FM (Polen)", type: "radio", target: "https://rs9-krk2.rmfstream.pl/rmf_fm", tag: "RADIO" },
  { id: "fav-lofi", title: "Lofi Beats 24/7", type: "tizentube", target: "jfKfPfyJRdk", tag: "YOUTUBE" },
  { id: "fav-35mm", title: "35mm.online (PL Filme)", type: "url", target: "https://35mm.online", tag: "KINO" },
];

function loadFavorites() {
  try {
    if (fs.existsSync(FAVS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(FAVS_FILE, "utf8"));
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {}
  return DEFAULT_FAVORITES.slice();
}

function saveFavorites(list) {
  const clean = Array.isArray(list) ? list.slice(0, 24) : DEFAULT_FAVORITES.slice();
  fs.writeFileSync(FAVS_FILE, JSON.stringify(clean, null, 2), "utf8");
  return clean;
}

const ytQueue = [];

const RETRO_CORES = [
  { id: "nes", name: "Nintendo NES", exts: [".nes", ".fds"], note: "Flüssig auf Tizen 5.5" },
  { id: "snes", name: "Super Nintendo (SNES)", exts: [".sfc", ".smc"], note: "Flüssig auf Tizen 5.5" },
  { id: "gb", name: "Game Boy / Color", exts: [".gb", ".gbc"], note: "Flüssig auf Tizen 5.5" },
  { id: "gba", name: "Game Boy Advance", exts: [".gba"], note: "Flüssig auf Tizen 5.5" },
  { id: "segaMD", name: "Sega Mega Drive / Genesis", exts: [".md", ".gen", ".smd"], note: "Flüssig auf Tizen 5.5" },
  { id: "segaMS", name: "Sega Master System", exts: [".sms"], note: "Flüssig auf Tizen 5.5" },
  { id: "segaGG", name: "Sega Game Gear", exts: [".gg"], note: "Flüssig auf Tizen 5.5" },
  { id: "atari2600", name: "Atari 2600", exts: [".a26"], note: "Flüssig auf Tizen 5.5" },
  { id: "n64", name: "Nintendo 64", exts: [".n64", ".z64", ".v64"], note: "WASM Core (anspruchsvoll)" },
  { id: "psx", name: "PlayStation 1 (PSX)", exts: [".chd", ".pbp", ".cue", ".iso"], note: "WASM Core (anspruchsvoll)" },
];

const ROM_EXT_MAP = new Map();
for (const c of RETRO_CORES) {
  for (const ext of c.exts) ROM_EXT_MAP.set(ext, c);
}

function loadRetroConfig() {
  try {
    if (fs.existsSync(RETRO_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(RETRO_CONFIG_FILE, "utf8"));
      return { folder: typeof parsed.folder === "string" ? parsed.folder.trim() : "" };
    }
  } catch {}
  return { folder: "" };
}

function saveRetroConfig(cfg) {
  const clean = { folder: typeof cfg.folder === "string" ? cfg.folder.trim() : "" };
  fs.writeFileSync(RETRO_CONFIG_FILE, JSON.stringify(clean, null, 2), "utf8");
  return clean;
}

function loadWallpaperConfig() {
  const defaults = { folder: "", intervalSec: 10 };
  try {
    if (fs.existsSync(WP_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(WP_CONFIG_FILE, "utf8"));
      return {
        folder: typeof parsed.folder === "string" ? parsed.folder.trim() : "",
        intervalSec: Math.max(3, Math.min(120, parseInt(parsed.intervalSec, 10) || 10)),
      };
    }
  } catch {}
  return defaults;
}

function saveWallpaperConfig(cfg) {
  const clean = {
    folder: typeof cfg.folder === "string" ? cfg.folder.trim() : "",
    intervalSec: Math.max(3, Math.min(120, parseInt(cfg.intervalSec, 10) || 10)),
  };
  fs.writeFileSync(WP_CONFIG_FILE, JSON.stringify(clean, null, 2), "utf8");
  return clean;
}

const PUBLIC_AVOS_PATHS = [
  "/api/site/status",
  "/api/osint/satellites/total",
  "/api/osint/earthquakes",
  "/api/osint/flights?scope=berlin",
  "/api/osint/map?scope=berlin",
  "/api/osint/capitals",
];

const PROTECTED_AVOS_CATALOG = [
  { method: "GET", path: "/api/orchestrator", type: "REST", auth: "2FA" },
  { method: "GET", path: "/api/orchestrator/stream", type: "SSE", auth: "2FA" },
  { method: "GET", path: "/api/capabilities/status", type: "REST", auth: "2FA" },
  { method: "GET", path: "/api/capabilities/stream", type: "SSE", auth: "2FA" },
  { method: "GET", path: "/api/services", type: "REST", auth: "2FA" },
  { method: "GET", path: "/api/nodes", type: "REST", auth: "2FA" },
  { method: "GET", path: "/api/voice/status", type: "REST", auth: "2FA" },
  { method: "GET", path: "/api/voice/stream", type: "SSE", auth: "2FA" },
  { method: "GET", path: "/api/costs", type: "REST", auth: "2FA" },
  { method: "GET", path: "/api/costs/stream", type: "SSE", auth: "2FA" },
  { method: "GET", path: "/api/security/status", type: "REST", auth: "2FA" },
  { method: "GET", path: "/api/search/status", type: "REST", auth: "2FA" },
  { method: "GET", path: "/api/tradeguard/status", type: "REST", auth: "2FA" },
  { method: "GET", path: "/api/steuer/status", type: "REST", auth: "2FA" },
];

let activeStreamProc = null;
let activeStreamTarget = "";
let cachedNews = { ts: 0, de: [], pl: [] };
let cachedRss = { ts: 0, items: [] };
let cachedOsint = { ts: 0, data: null };
let cachedVideos = [];
let cachedPhotos = [];
let cachedMusic = [];
let cachedRoms = [];
const sseClients = new Set();
const recentPlays = [];

const VIDEO_EXTS = new Set([".mp4", ".m4v", ".mkv", ".webm", ".mov"]);
const PHOTO_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".bmp"]);
const MUSIC_EXTS = new Set([".mp3", ".m4a", ".wav", ".ogg", ".flac", ".aac"]);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".svg": "image/svg+xml",
  ".xml": "application/xml; charset=utf-8",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".mkv": "video/x-matroska",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".aac": "audio/aac",
};

function extractYouTubeId(input) {
  const s = String(input || "").trim();
  if (!s) return "";
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/live\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/tv#?\/watch\?v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1]) return m[1];
  }
  return "";
}

function broadcastRemoteCommand(cmdObj) {
  const packet = `event: remote\ndata: ${JSON.stringify({ ...cmdObj, ts: Date.now() })}\n\n`;
  let delivered = 0;
  for (const client of sseClients) {
    try {
      client.res.write(packet);
      delivered++;
    } catch {
      sseClients.delete(client);
    }
  }
  return delivered;
}

function recordRecentPlay(entry) {
  const idx = recentPlays.findIndex((x) => x.videoId && x.videoId === entry.videoId);
  if (idx !== -1) recentPlays.splice(idx, 1);
  recentPlays.unshift({ ...entry, time: new Date().toLocaleTimeString("de-DE") });
  if (recentPlays.length > 12) recentPlays.length = 12;
  try { db.logPlay(entry.mode || "youtube", entry.videoId || "", entry.title || "", entry.watchUrl || ""); } catch {}
}

async function fetchSamsungTvInfo() {
  try {
    const r = await fetch(SAMSUNG_TV_API, { signal: AbortSignal.timeout(2000) });
    if (!r.ok) return { reachable: false };
    const j = await r.json();
    return {
      reachable: true,
      name: j.device?.name || j.name || "Samsung TV",
      model: j.device?.modelName || "GU50TU6979UXZG",
      powerState: j.device?.PowerState || "on",
      ip: j.device?.ip || "127.0.0.1",
    };
  } catch {
    return { reachable: false, powerState: "offline", ip: "127.0.0.1" };
  }
}

function scanCustomOrDefault(defaultFolderNames, extSet, maxItems = 48) {
  const cfg = loadWallpaperConfig();
  const home = os.homedir();
  const roots = [];
  if (cfg.folder && fs.existsSync(cfg.folder)) {
    roots.push({ dir: cfg.folder, label: path.basename(cfg.folder) || cfg.folder, maxDepth: 2 });
  } else {
    for (const f of defaultFolderNames) {
      roots.push({ dir: path.join(home, f), label: f, maxDepth: 1 });
    }
  }
  const found = [];
  function walkDir(dir, label, depth, maxDepth) {
    if (!fs.existsSync(dir) || found.length >= maxItems) return;
    try {
      for (const name of fs.readdirSync(dir)) {
        if (found.length >= maxItems) break;
        const full = path.join(dir, name);
        try {
          const st = fs.statSync(full);
          if (st.isDirectory() && depth < maxDepth && !name.startsWith(".")) {
            walkDir(full, `${label}/${name}`, depth + 1, maxDepth);
            continue;
          }
          if (!st.isFile() || st.size <= 0) continue;
          const ext = path.extname(name).toLowerCase();
          if (!extSet.has(ext)) continue;
          found.push({
            id: found.length,
            name,
            folder: label,
            sizeMB: Math.round((st.size / 1048576) * 100) / 100,
            path: full,
            mime: TYPES[ext] || "application/octet-stream",
            mtime: st.mtimeMs,
          });
        } catch {}
      }
    } catch {}
  }
  for (const r of roots) {
    walkDir(r.dir, r.label, 0, r.maxDepth);
  }
  found.sort((a, b) => b.mtime - a.mtime);
  found.forEach((it, idx) => { it.id = idx; });
  return found;
}

function scanLocalVideos() {
  cachedVideos = scanCustomOrDefault(["Videos", "Downloads"], VIDEO_EXTS, 36);
  return cachedVideos;
}

function scanLocalPhotos() {
  cachedPhotos = scanCustomOrDefault(["Pictures", "Downloads"], PHOTO_EXTS, 60);
  return cachedPhotos;
}

function scanLocalMusic() {
  cachedMusic = scanCustomOrDefault(["Music", "Downloads"], MUSIC_EXTS, 36);
  return cachedMusic;
}

function scanLocalRoms() {
  if (!fs.existsSync(DEFAULT_ROMS_DIR)) {
    try { fs.mkdirSync(DEFAULT_ROMS_DIR, { recursive: true }); } catch {}
  }
  const cfg = loadRetroConfig();
  const roots = [];
  if (cfg.folder && fs.existsSync(cfg.folder)) {
    roots.push({ dir: cfg.folder, label: path.basename(cfg.folder) || cfg.folder, maxDepth: 2 });
  } else {
    roots.push({ dir: DEFAULT_ROMS_DIR, label: "roms", maxDepth: 2 });
    const dlDir = path.join(os.homedir(), "Downloads");
    if (fs.existsSync(dlDir)) roots.push({ dir: dlDir, label: "Downloads", maxDepth: 1 });
  }
  const found = [];
  function walk(dir, label, depth, maxDepth) {
    if (!fs.existsSync(dir) || found.length >= 120) return;
    try {
      for (const name of fs.readdirSync(dir)) {
        if (found.length >= 120) break;
        const full = path.join(dir, name);
        try {
          const st = fs.statSync(full);
          if (st.isDirectory() && depth < maxDepth && !name.startsWith(".")) {
            walk(full, `${label}/${name}`, depth + 1, maxDepth);
            continue;
          }
          if (!st.isFile() || st.size <= 0) continue;
          const ext = path.extname(name).toLowerCase();
          const coreInfo = ROM_EXT_MAP.get(ext);
          if (!coreInfo) continue;
          found.push({
            id: found.length,
            name,
            title: name.replace(/\.[^.]+$/, ""),
            core: coreInfo.id,
            system: coreInfo.name,
            ext,
            folder: label,
            sizeKB: Math.max(1, Math.round(st.size / 1024)),
            path: full,
          });
        } catch {}
      }
    } catch {}
  }
  for (const r of roots) walk(r.dir, r.label, 0, r.maxDepth);
  found.sort((a, b) => a.title.localeCompare(b.title));
  found.forEach((it, idx) => { it.id = idx; });
  cachedRoms = found;
  return found;
}

async function fetchOsintBoard() {
  if (Date.now() - cachedOsint.ts < 25 * 1000 && cachedOsint.data) {
    return cachedOsint.data;
  }

  let panelStatus = null;
  let avosFlights = null;
  let avosQuakes = null;
  let avosSats = null;

  await Promise.all([
    fetch(AVOS_PANEL + "/api/site/status", { signal: AbortSignal.timeout(2000) }).then((r) => r.ok ? r.json() : null).then((d) => { panelStatus = d; }).catch(() => {}),
    fetch(AVOS_PANEL + "/api/osint/flights?scope=berlin", { signal: AbortSignal.timeout(2000) }).then((r) => r.ok ? r.json() : null).then((d) => { avosFlights = d; }).catch(() => {}),
    fetch(AVOS_PANEL + "/api/osint/earthquakes", { signal: AbortSignal.timeout(2000) }).then((r) => r.ok ? r.json() : null).then((d) => { avosQuakes = d; }).catch(() => {}),
    fetch(AVOS_PANEL + "/api/osint/satellites/total", { signal: AbortSignal.timeout(2000) }).then((r) => r.ok ? r.json() : null).then((d) => { avosSats = d; }).catch(() => {}),
  ]);

  // 1. Berlin Flights (AVOS Panel first; OpenSky public fallback if AVOS privacy gate denied)
  let flights = Array.isArray(avosFlights?.flights) ? avosFlights.flights : [];
  let flightsSource = "AVOS Panel (:8333)";
  if (!flights.length) {
    try {
      const r = await fetch("https://opensky-network.org/api/states/all?lamin=51.8&lomin=12.4&lamax=53.2&lomax=14.4", {
        headers: { "User-Agent": "AVOS-TV/1.8" },
        signal: AbortSignal.timeout(5000),
      });
      if (r.ok) {
        const j = await r.json();
        flights = (j.states || [])
          .filter((s) => s[5] != null && s[6] != null)
          .slice(0, 18)
          .map((s) => ({
            callsign: String(s[1] || s[0] || "FLIGHT").trim(),
            country: s[2] || "",
            lon: Number(s[5]),
            lat: Number(s[6]),
            altM: Math.round(Number(s[7] || s[13] || 0)),
            velKmh: Math.round(Number(s[9] || 0) * 3.6),
            heading: Math.round(Number(s[10] || 0)),
          }));
        flightsSource = "OpenSky Live (Berlin)";
      }
    } catch {}
  }

  // 2. Earthquakes (AVOS Panel first; USGS public 2.5+ day feed fallback)
  let earthquakes = Array.isArray(avosQuakes?.earthquakes) ? avosQuakes.earthquakes : [];
  let quakesSource = "AVOS Panel (:8333)";
  if (!earthquakes.length) {
    try {
      const r = await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson", {
        signal: AbortSignal.timeout(5000),
      });
      if (r.ok) {
        const j = await r.json();
        earthquakes = (j.features || []).slice(0, 12).map((f) => ({
          mag: Math.round(Number(f.properties?.mag || 0) * 10) / 10,
          place: f.properties?.place || "Unknown",
          time: f.properties?.time ? new Date(f.properties.time).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) : "",
          lon: f.geometry?.coordinates?.[0] ?? 0,
          lat: f.geometry?.coordinates?.[1] ?? 0,
          depthKm: Math.round(Number(f.geometry?.coordinates?.[2] || 0)),
        }));
        quakesSource = "USGS Global M2.5+";
      }
    } catch {}
  }

  // 3. Live ISS / Satellites
  let iss = null;
  try {
    const r = await fetch("https://api.wheretheiss.at/v1/satellites/25544", { signal: AbortSignal.timeout(4000) });
    if (r.ok) {
      const j = await r.json();
      iss = {
        lat: Math.round(Number(j.latitude || 0) * 100) / 100,
        lon: Math.round(Number(j.longitude || 0) * 100) / 100,
        altKm: Math.round(Number(j.altitude || 0)),
        velKmh: Math.round(Number(j.velocity || 0)),
        visibility: j.visibility || "",
      };
    }
  } catch {}

  // 4. Honest AI / Orchestrator / TradeGuard widget statuses (respecting 2FA gate — zero auth bypass!)
  async function probeProtectedWidget(label, ep) {
    try {
      const r = await fetch(AVOS_PANEL + ep, { signal: AbortSignal.timeout(1500) });
      if (r.ok) {
        const j = await r.json().catch(() => ({}));
        return { label, path: ep, state: "online", badge: "LIVE", detail: j.status || "Verbunden" };
      }
      if (r.status === 401 || r.status === 403) {
        return { label, path: ep, state: "2fa", badge: "2FA GESICHERT", detail: "Freischaltung am PC (:8333)" };
      }
      return { label, path: ep, state: "warn", badge: "HTTP " + r.status, detail: "Panel antwortet" };
    } catch {
      return { label, path: ep, state: "offline", badge: "OFFLINE", detail: "Panel nicht erreichbar" };
    }
  }

  const aiWidgets = await Promise.all([
    probeProtectedWidget("AVOS Orchestrator", "/api/orchestrator"),
    probeProtectedWidget("TradeGuard Engine", "/api/tradeguard/status"),
    probeProtectedWidget("KI Capabilities", "/api/capabilities/status"),
    probeProtectedWidget("AVOS Voice & Costs", "/api/costs"),
  ]);

  const data = {
    ok: true,
    updatedAt: new Date().toLocaleTimeString("de-DE"),
    panelOnline: Boolean(panelStatus && panelStatus.success),
    panelVersion: panelStatus?.data?.version || "offline",
    panelUptimeSec: Math.round(panelStatus?.data?.uptime_s || 0),
    avosPrivacyNote: avosFlights?.note || null,
    flights,
    flightsCount: flights.length,
    flightsSource,
    earthquakes,
    quakesCount: earthquakes.length,
    quakesSource,
    satellitesTotal: avosSats?.total || 0,
    iss,
    aiWidgets,
    pcStats: getSystemStats(),
  };

  cachedOsint = { ts: Date.now(), data };
  return data;
}

function decodeXmlEntities(str) {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function parseFeedXml(xml, feedMeta) {
  const items = [];
  const rssMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  const atomMatches = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  const blocks = rssMatches.length ? rssMatches : atomMatches;

  for (const raw of blocks.slice(0, 10)) {
    const tm = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const dm = raw.match(/<description[^>]*>([\s\S]*?)<\/description>/i) || raw.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i);
    const pm = raw.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || raw.match(/<updated[^>]*>([\s\S]*?)<\/updated>/i) || raw.match(/<published[^>]*>([\s\S]*?)<\/published>/i);
    const lm = raw.match(/<link[^>]*href=["']([^"']+)["']/i) || raw.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const title = tm ? decodeXmlEntities(tm[1]) : "";
    if (!title) continue;
    const summary = dm ? decodeXmlEntities(dm[1]).slice(0, 380) : "";
    const dateRaw = pm ? decodeXmlEntities(pm[1]) : "";
    const ts = dateRaw ? (Date.parse(dateRaw) || 0) : 0;
    const time = ts ? new Date(ts).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) : "";
    const link = lm ? decodeXmlEntities(lm[1]) : "";
    items.push({
      source: feedMeta.name,
      category: feedMeta.category,
      title,
      summary: summary || title,
      time,
      ts,
      link,
    });
  }
  return items;
}

async function fetchChronologicalRss(force = false) {
  if (!force && Date.now() - cachedRss.ts < 3 * 60 * 1000 && cachedRss.items.length) {
    return cachedRss.items;
  }
  const feeds = db.listFeeds().filter((f) => f.enabled);
  const all = [];
  await Promise.all(
    feeds.map(async (f) => {
      try {
        const r = await fetch(f.url, {
          headers: { "User-Agent": "AVOS-TV-RSS/2.2 (Ad-Free Chronological Reader)" },
          signal: AbortSignal.timeout(5500),
        });
        if (!r.ok) return;
        const xml = await r.text();
        all.push(...parseFeedXml(xml, f));
      } catch {}
    })
  );
  all.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  cachedRss = { ts: Date.now(), items: all.slice(0, 48) };
  return cachedRss.items;
}

async function fetchLiveNews() {
  if (Date.now() - cachedNews.ts < 5 * 60 * 1000 && (cachedNews.de.length || cachedNews.pl.length)) {
    return cachedNews;
  }
  const de = [];
  const pl = [];
  try {
    const r = await fetch("https://www.tagesschau.de/api2u/news/?regions=1", { signal: AbortSignal.timeout(5000) });
    if (r.ok) {
      const j = await r.json();
      for (const item of (j.news || []).slice(0, 6)) {
        if (item.title) de.push({ title: item.title, source: "Tagesschau", time: (item.date || "").slice(11, 16) });
      }
    }
  } catch {}
  try {
    const r = await fetch("https://www.rmf24.pl/feed", { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(5000) });
    if (r.ok) {
      const xml = await r.text();
      const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
      for (const raw of items.slice(0, 6)) {
        const tm = raw.match(/<title>([\s\S]*?)<\/title>/i);
        if (tm) pl.push({ title: decodeXmlEntities(tm[1]), source: "RMF24", time: "" });
      }
    }
  } catch {}
  cachedNews = { ts: Date.now(), de, pl };
  return cachedNews;
}

function resolveYouTubeMp4Url(videoId) {
  const id = extractYouTubeId(videoId);
  if (!id) return Promise.reject(new Error("Invalid videoId"));
  const cached = ytStreamCache.get(id);
  if (cached && Date.now() - cached.ts < 25 * 60 * 1000) {
    return Promise.resolve(cached.url);
  }
  return new Promise((resolve, reject) => {
    const exe = fs.existsSync(YTDLP_BIN) ? YTDLP_BIN : "yt-dlp";
    execFile(
      exe,
      [
        "--js-runtimes", `node:${process.execPath}`,
        "--no-warnings",
        "-f", "best[height<=1080][ext=mp4][acodec!=none][vcodec!=none]/18/best[acodec!=none][vcodec!=none]",
        "-g",
        "--no-playlist",
        `https://www.youtube.com/watch?v=${id}`,
      ],
      { timeout: 22000 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error((stderr || err.message || "yt-dlp failed").trim()));
        const url = String(stdout || "").trim().split(/\r?\n/).find((l) => l.startsWith("http"));
        if (!url) return reject(new Error("No direct stream URL resolved"));
        ytStreamCache.set(id, { url, ts: Date.now() });
        resolve(url);
      }
    );
  });
}

async function searchYouTube(query) {
  const url = "https://www.youtube.com/results?search_query=" + encodeURIComponent(query);
  const r = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36", "Accept-Language": "de-DE,de;q=0.9,pl;q=0.8,en;q=0.7" },
    signal: AbortSignal.timeout(8000),
  });
  const html = await r.text();
  const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/) || html.match(/ytInitialData"\s*\]\s*=\s*(\{[\s\S]*?\});/);
  if (!m) return [];
  const data = JSON.parse(m[1]);
  const videos = [];
  function walk(node) {
    if (!node || typeof node !== "object" || videos.length >= 9) return;
    if (node.videoRenderer && node.videoRenderer.videoId) {
      const v = node.videoRenderer;
      const title = (v.title?.runs || []).map((x) => x.text).join("") || v.title?.simpleText || "YouTube Video";
      const channel = (v.ownerText?.runs || []).map((x) => x.text).join("") || "";
      const duration = v.lengthText?.simpleText || (v.badges ? "LIVE" : "");
      if (!videos.some((x) => x.id === v.videoId)) {
        videos.push({
          id: v.videoId,
          title,
          channel,
          duration,
          thumb: `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`,
          watchUrl: `https://www.youtube.com/watch?v=${v.videoId}`,
          embedUrl: `https://www.youtube.com/embed/${v.videoId}?autoplay=1&rel=0`,
          streamUrl: `http://127.0.0.1:${PORT}/api/youtube/stream?id=${v.videoId}`,
        });
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
    } else {
      for (const val of Object.values(node)) walk(val);
    }
  }
  walk(data);
  return videos;
}

async function fetchAvosSummary() {
  const results = [];
  for (const ep of PUBLIC_AVOS_PATHS) {
    const t0 = Date.now();
    try {
      const r = await fetch(AVOS_PANEL + ep, { signal: AbortSignal.timeout(2500) });
      const txt = await r.text();
      results.push({ path: ep, status: r.status, ok: r.ok, ms: Date.now() - t0, preview: txt.slice(0, 140) });
    } catch (e) {
      results.push({ path: ep, status: 0, ok: false, ms: Date.now() - t0, preview: e.message });
    }
  }
  let panelStatus = null;
  try {
    const r = await fetch(AVOS_PANEL + "/api/site/status", { signal: AbortSignal.timeout(2000) });
    if (r.ok) panelStatus = await r.json();
  } catch {}
  return {
    panelOrigin: AVOS_PANEL,
    panelOnline: Boolean(panelStatus && panelStatus.success),
    panelVersion: panelStatus?.data?.version || "offline",
    panelUptimeSec: Math.round(panelStatus?.data?.uptime_s || 0),
    connectedTvs: sseClients.size,
    publicApis: results,
    protectedCatalog: PROTECTED_AVOS_CATALOG,
    websockets: [
      { name: "TizenBrew Local Service", url: "ws://127.0.0.1:8081", scope: "TV-lokal (Module & TizenTube)" },
      { name: "AVOS Hub Live SSE & PC Remote", url: `http://127.0.0.1:${PORT}/api/events`, scope: "Heimnetz Echtzeit-Steuerung" },
      { name: "Samsung SmartTV WS", url: "wss://127.0.0.1/api/v2/", scope: "TV Remote / Token Auth" },
      { name: "AVOS Orchestrator SSE", url: `${AVOS_PANEL}/api/orchestrator/stream`, scope: "2FA-geschuetzt" },
      { name: "AVOS Voice SSE", url: `${AVOS_PANEL}/api/voice/stream`, scope: "2FA-geschuetzt" },
    ],
  };
}

function getSystemStats() {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const cpus = os.cpus();
  return {
    host: os.hostname(),
    user: os.userInfo().username,
    cpuCores: cpus.length,
    memUsedGB: Math.round((usedMem / 1073741824) * 10) / 10,
    memTotalGB: Math.round((totalMem / 1073741824) * 10) / 10,
    memPct: Math.round((usedMem / totalMem) * 100),
    uptimeHours: Math.round((os.uptime() / 3600) * 10) / 10,
  };
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (c) => { raw += c; if (raw.length > 65536) req.destroy(); });
    req.on("end", () => {
      try { resolve(JSON.parse(raw || "{}")); } catch { resolve({}); }
    });
  });
}

function runDlnaCmd(args) {
  return new Promise((resolve) => {
    execFile(process.execPath, [DLNA_SCRIPT, ...args], { timeout: 15000 }, (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: (stdout || "").trim(), stderr: (stderr || "").trim(), error: err ? err.message : null });
    });
  });
}

function startDlnaStream(target) {
  return new Promise((resolve) => {
    if (activeStreamProc) { try { activeStreamProc.kill(); } catch {} activeStreamProc = null; }
    const child = spawn(process.execPath, [DLNA_SCRIPT, "play", target], { stdio: ["ignore", "pipe", "pipe"] });
    activeStreamProc = child;
    activeStreamTarget = target;
    let outBuf = ""; let errBuf = "";
    child.stdout.on("data", (d) => { outBuf += d.toString(); });
    child.stderr.on("data", (d) => { errBuf += d.toString(); });
    child.on("exit", () => { if (activeStreamProc === child) { activeStreamProc = null; activeStreamTarget = ""; } });
    setTimeout(() => {
      resolve({ ok: !errBuf.includes("DLNA Error"), stdout: outBuf.trim(), stderr: errBuf.trim(), target });
    }, 3500);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
  res.end(JSON.stringify(obj));
}

function streamFileWithRange(filePath, mime, req, res) {
  const stat = fs.statSync(filePath);
  const size = stat.size;
  const baseHeaders = { "Content-Type": mime, "Accept-Ranges": "bytes", "Access-Control-Allow-Origin": "*" };
  const range = req.headers.range;
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    const start = m && m[1] ? parseInt(m[1], 10) : 0;
    const end = m && m[2] ? Math.min(parseInt(m[2], 10), size - 1) : size - 1;
    res.writeHead(206, { ...baseHeaders, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { ...baseHeaders, "Content-Length": size });
    fs.createReadStream(filePath).pipe(res);
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

  const u = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const cleanUrl = u.pathname;

  if (cleanUrl === "/api/status") {
    sendJson(res, 200, {
      ok: true,
      app: "AVOS TV",
      version: "2.3.4",
      ...getSystemStats(),
      time: new Date().toLocaleString("de-DE"),
      connectedTvs: sseClients.size,
      favoritesCount: loadFavorites().length,
      queueLength: ytQueue.length,
      db: db.getStats(),
      dlnaReady: fs.existsSync(DLNA_SCRIPT),
      activeStream: activeStreamProc ? activeStreamTarget : null,
    });
    return;
  }

  if (cleanUrl === "/api/db/stats") {
    sendJson(res, 200, { ok: true, ...db.getStats(), resumesList: db.listResume(6) });
    return;
  }

  if (cleanUrl === "/api/rss/feeds") {
    if (req.method === "POST") {
      const body = await readJsonBody(req);
      try {
        let feeds;
        if (body.action === "delete" && body.id) {
          feeds = db.deleteFeed(body.id);
        } else {
          feeds = db.addFeed(body.name, body.url, body.category || "Custom");
        }
        cachedRss = { ts: 0, items: [] };
        broadcastRemoteCommand({ cmd: "rss-refresh" });
        sendJson(res, 200, { ok: true, feeds });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: e.message });
      }
      return;
    }
    sendJson(res, 200, { ok: true, feeds: db.listFeeds() });
    return;
  }

  if (cleanUrl === "/api/rss/items") {
    const cat = (u.searchParams.get("category") || "ALL").trim();
    const force = u.searchParams.get("refresh") === "1";
    const items = await fetchChronologicalRss(force);
    const filtered = cat === "ALL" ? items : items.filter((x) => x.category.toLowerCase() === cat.toLowerCase());
    sendJson(res, 200, { ok: true, category: cat, count: filtered.length, items: filtered.slice(0, 24) });
    return;
  }

  if (cleanUrl === "/api/resume") {
    if (req.method === "POST") {
      const body = await readJsonBody(req);
      db.saveResume(body.mediaKey, body.title, body.positionSec, body.durationSec);
      sendJson(res, 200, { ok: true });
      return;
    }
    const key = u.searchParams.get("key");
    if (key) {
      sendJson(res, 200, { ok: true, resume: db.getResume(key) });
    } else {
      sendJson(res, 200, { ok: true, resumes: db.listResume(12) });
    }
    return;
  }

  if (cleanUrl === "/api/backup/save" && req.method === "POST") {
    const resBk = db.createBackup({
      wallpaper: loadWallpaperConfig(),
      retro: loadRetroConfig(),
      favorites: loadFavorites(),
    });
    sendJson(res, 200, { ok: true, ...resBk });
    return;
  }

  if (cleanUrl === "/api/favorites") {
    if (req.method === "POST") {
      const body = await readJsonBody(req);
      const list = loadFavorites();
      if (body.action === "delete" && body.id) {
        const next = list.filter((x) => x.id !== body.id);
        saveFavorites(next);
        broadcastRemoteCommand({ cmd: "favorites-refresh" });
        sendJson(res, 200, { ok: true, favorites: next });
        return;
      }
      const title = String(body.title || "").trim();
      const rawTarget = String(body.target || "").trim();
      const type = String(body.type || "url").toLowerCase();
      if (!title || !rawTarget) { sendJson(res, 400, { ok: false, error: "Titel und Ziel erforderlich." }); return; }
      const target = type === "tizentube" ? (extractYouTubeId(rawTarget) || rawTarget) : rawTarget;
      const item = {
        id: "fav-" + Date.now(),
        title: title.slice(0, 48),
        type,
        target,
        tag: String(body.tag || type.toUpperCase()).slice(0, 14),
      };
      list.unshift(item);
      const saved = saveFavorites(list);
      broadcastRemoteCommand({ cmd: "favorites-refresh" });
      sendJson(res, 200, { ok: true, favorites: saved });
      return;
    }
    sendJson(res, 200, { ok: true, favorites: loadFavorites() });
    return;
  }

  if (cleanUrl === "/api/tv/queue") {
    if (req.method === "POST") {
      const body = await readJsonBody(req);
      if (body.action === "clear") {
        ytQueue.length = 0;
        sendJson(res, 200, { ok: true, queue: ytQueue });
        return;
      }
      if (body.action === "next") {
        const nextItem = ytQueue.shift();
        if (!nextItem) { sendJson(res, 200, { ok: false, note: "Warteschlange ist leer.", queue: ytQueue }); return; }
        const mode = body.mode || nextItem.mode || "tizentube";
        const delivered = broadcastRemoteCommand({
          cmd: mode === "tizentube" ? "play-tizentube" : "play-youtube",
          videoId: nextItem.videoId,
          title: nextItem.title,
          embedUrl: `https://www.youtube.com/embed/${nextItem.videoId}?autoplay=1&rel=0`,
          tvUrl: `https://www.youtube.com/tv#/watch?v=${nextItem.videoId}`,
        });
        recordRecentPlay({ videoId: nextItem.videoId, title: nextItem.title, watchUrl: nextItem.watchUrl, mode });
        sendJson(res, 200, { ok: delivered > 0, played: nextItem, delivered, queue: ytQueue });
        return;
      }
      const videoId = extractYouTubeId(body.videoId || body.url);
      if (!videoId) { sendJson(res, 400, { ok: false, error: "Ungültige YouTube-URL." }); return; }
      const entry = {
        id: "q-" + Date.now(),
        videoId,
        title: String(body.title || `YouTube (${videoId})`).slice(0, 80),
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        mode: body.mode || "tizentube",
      };
      ytQueue.push(entry);
      if (ytQueue.length > 30) ytQueue.shift();
      sendJson(res, 200, { ok: true, queue: ytQueue });
      return;
    }
    sendJson(res, 200, { ok: true, queue: ytQueue });
    return;
  }

  if (cleanUrl === "/api/retro/config") {
    if (req.method === "POST") {
      const body = await readJsonBody(req);
      const folder = typeof body.folder === "string" ? body.folder.trim() : "";
      if (folder && (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory())) {
        sendJson(res, 400, { ok: false, error: `ROM-Ordner nicht gefunden: ${folder}` });
        return;
      }
      const saved = saveRetroConfig({ folder });
      const roms = scanLocalRoms();
      broadcastRemoteCommand({ cmd: "retro-refresh" });
      sendJson(res, 200, {
        ok: true,
        ...saved,
        effectiveDir: saved.folder || DEFAULT_ROMS_DIR,
        romsCount: roms.length,
        cores: RETRO_CORES,
      });
      return;
    }
    const cfg = loadRetroConfig();
    const roms = scanLocalRoms();
    sendJson(res, 200, {
      ok: true,
      ...cfg,
      effectiveDir: cfg.folder || DEFAULT_ROMS_DIR,
      romsCount: roms.length,
      cores: RETRO_CORES,
    });
    return;
  }

  if (cleanUrl === "/api/retro/roms") {
    const cfg = loadRetroConfig();
    const roms = scanLocalRoms().map(({ id, name, title, core, system, ext, folder, sizeKB }) => ({
      id, name, title, core, system, ext, folder, sizeKB,
      launchUrl: `http://127.0.0.1:${PORT}/retro.html?id=${id}&core=${encodeURIComponent(core)}&name=${encodeURIComponent(title)}`,
    }));
    sendJson(res, 200, {
      ok: true,
      effectiveDir: cfg.folder || DEFAULT_ROMS_DIR,
      cores: RETRO_CORES,
      roms,
    });
    return;
  }

  if (cleanUrl.startsWith("/local-rom/")) {
    const id = parseInt(cleanUrl.replace("/local-rom/", ""), 10);
    if (!cachedRoms.length) scanLocalRoms();
    const item = cachedRoms.find((r) => r.id === id);
    if (!item || !fs.existsSync(item.path)) { res.writeHead(404); res.end("ROM not found"); return; }
    streamFileWithRange(item.path, "application/octet-stream", req, res);
    return;
  }

  if (cleanUrl === "/api/osint/board") {
    sendJson(res, 200, await fetchOsintBoard());
    return;
  }

  if (cleanUrl === "/api/wallpaper/config") {
    if (req.method === "POST") {
      const body = await readJsonBody(req);
      const folder = typeof body.folder === "string" ? body.folder.trim() : "";
      if (folder && (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory())) {
        sendJson(res, 400, { ok: false, error: `Ordner nicht gefunden: ${folder}` });
        return;
      }
      const saved = saveWallpaperConfig({ folder, intervalSec: body.intervalSec });
      const photos = scanLocalPhotos();
      const videos = scanLocalVideos();
      broadcastRemoteCommand({ cmd: "wallpaper-refresh", intervalSec: saved.intervalSec });
      sendJson(res, 200, {
        ok: true,
        ...saved,
        effectiveDir: saved.folder || path.join(os.homedir(), "Pictures"),
        photosCount: photos.length,
        videosCount: videos.length,
      });
      return;
    }
    const cfg = loadWallpaperConfig();
    const photos = scanLocalPhotos();
    const videos = scanLocalVideos();
    sendJson(res, 200, {
      ok: true,
      ...cfg,
      effectiveDir: cfg.folder || path.join(os.homedir(), "Pictures"),
      photosCount: photos.length,
      videosCount: videos.length,
    });
    return;
  }

  if (cleanUrl === "/api/tv/status") {
    const tv = await fetchSamsungTvInfo();
    sendJson(res, 200, {
      ok: true,
      tv,
      connectedTvs: sseClients.size,
      activeDlnaStream: activeStreamProc ? activeStreamTarget : null,
      recentPlays,
    });
    return;
  }

  if (cleanUrl === "/api/tv/play-youtube" && req.method === "POST") {
    const body = await readJsonBody(req);
    const rawUrl = (body.url || "").trim();
    const videoId = extractYouTubeId(body.videoId || rawUrl);
    const title = (body.title || (videoId ? `YouTube (${videoId})` : "YouTube Video")).trim();
    const mode = (body.mode || "tizentube").toLowerCase();

    if (!videoId && mode !== "dlna") {
      sendJson(res, 400, { ok: false, error: "Ungültiger YouTube-Link oder Video-ID." });
      return;
    }

    const watchUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : rawUrl;
    recordRecentPlay({ videoId, title, watchUrl, mode });

    if (mode === "dlna") {
      const dlnaRes = await startDlnaStream(watchUrl);
      sendJson(res, 200, { ok: dlnaRes.ok, mode: "dlna", videoId, title, delivered: 0, dlna: dlnaRes });
      return;
    }

    const delivered = broadcastRemoteCommand({
      cmd: mode === "tizentube" ? "play-tizentube" : "play-youtube",
      videoId,
      title,
      pip: mode === "pip",
      streamUrl: `http://127.0.0.1:${PORT}/api/youtube/stream?id=${videoId}`,
      embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`,
      tvUrl: `https://www.youtube.com/tv#/watch?v=${videoId}`,
    });

    if (delivered === 0 && body.fallbackDlna) {
      const dlnaRes = await startDlnaStream(watchUrl);
      sendJson(res, 200, { ok: dlnaRes.ok, mode: "dlna-fallback", videoId, title, delivered: 0, dlna: dlnaRes });
      return;
    }

    sendJson(res, 200, {
      ok: delivered > 0,
      mode,
      videoId,
      title,
      delivered,
      note: delivered > 0
        ? (mode === "tizentube"
            ? "An AVOS TV gesendet → startet direkt in TizenTube (mit deinem nativen YouTube-Konto)."
            : "An AVOS TV gesendet → startet sofort im Vollbild-Player.")
        : "Kein AVOS TV verbunden. Öffne AVOS TV auf dem Fernseher oder wähle den Modus 'DLNA DirectStream'.",
    });
    return;
  }

  if (cleanUrl === "/api/tv/command" && req.method === "POST") {
    const body = await readJsonBody(req);
    const cmd = String(body.cmd || "").trim();
    if (!cmd) { sendJson(res, 400, { ok: false, error: "Befehl fehlt." }); return; }
    const delivered = broadcastRemoteCommand({
      cmd,
      tab: body.tab || "",
      stream: body.stream || "",
      name: body.name || "",
      query: body.query || "",
      minutes: body.minutes || 0,
    });
    sendJson(res, 200, { ok: delivered > 0, cmd, delivered });
    return;
  }

  if (cleanUrl === "/api/avos/summary") {
    sendJson(res, 200, await fetchAvosSummary());
    return;
  }

  if (cleanUrl === "/api/avos/proxy") {
    const targetPath = u.searchParams.get("path") || "/api/site/status";
    if (!PUBLIC_AVOS_PATHS.includes(targetPath)) {
      sendJson(res, 403, { ok: false, error: "Endpoint is 2FA-protected or not in public read-only allowlist." });
      return;
    }
    try {
      const r = await fetch(AVOS_PANEL + targetPath, { signal: AbortSignal.timeout(4000) });
      const txt = await r.text();
      res.writeHead(r.status, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
      res.end(txt);
    } catch (e) {
      sendJson(res, 502, { ok: false, error: e.message });
    }
    return;
  }

  if (cleanUrl === "/api/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    });
    const client = { res, connectedAt: Date.now(), ip: req.socket.remoteAddress || "" };
    sseClients.add(client);
    res.write(`event: hello\ndata: ${JSON.stringify({ ok: true, version: "1.8.0", connectedTvs: sseClients.size })}\n\n`);
    const push = async () => {
      let panelOnline = false;
      try {
        const r = await fetch(AVOS_PANEL + "/api/site/status", { signal: AbortSignal.timeout(1500) });
        panelOnline = r.ok;
      } catch {}
      const payload = { ...getSystemStats(), panelOnline, connectedTvs: sseClients.size, time: new Date().toLocaleTimeString("de-DE") };
      try { res.write(`data: ${JSON.stringify(payload)}\n\n`); } catch { sseClients.delete(client); }
    };
    push();
    const timer = setInterval(push, 5000);
    req.on("close", () => {
      clearInterval(timer);
      sseClients.delete(client);
    });
    return;
  }

  if (cleanUrl === "/api/youtube/stream") {
    const id = extractYouTubeId(u.searchParams.get("id") || u.searchParams.get("url") || "");
    if (!id) { sendJson(res, 400, { ok: false, error: "Ungültige YouTube Video-ID." }); return; }
    const exe = fs.existsSync(YTDLP_BIN) ? YTDLP_BIN : "yt-dlp";
    const child = spawn(
      exe,
      [
        "--js-runtimes", `node:${process.execPath}`,
        "--no-warnings",
        "--no-part",
        "-f", "18/best[ext=mp4][acodec!=none][vcodec!=none]/best[acodec!=none][vcodec!=none]",
        "-o", "-",
        "--no-playlist",
        `https://www.youtube.com/watch?v=${id}`,
      ],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    let headersSent = false;
    let errText = "";
    child.stderr.on("data", (d) => { errText += d.toString(); });
    child.stdout.on("data", (chunk) => {
      if (!headersSent) {
        headersSent = true;
        res.writeHead(200, {
          "Content-Type": "video/mp4",
          "Cache-Control": "no-store",
          "Access-Control-Allow-Origin": "*",
        });
      }
      if (!res.destroyed) res.write(chunk);
    });
    child.on("close", () => {
      if (!headersSent) {
        sendJson(res, 502, { ok: false, error: errText.trim() || "yt-dlp stream failed" });
      } else if (!res.writableEnded) {
        res.end();
      }
    });
    req.on("close", () => {
      try { child.kill(); } catch {}
    });
    return;
  }

  if (cleanUrl === "/api/youtube/search") {
    const q = (u.searchParams.get("q") || "4k hdr demo").trim();
    try {
      const videos = await searchYouTube(q);
      sendJson(res, 200, { ok: true, query: q, videos });
    } catch (e) {
      sendJson(res, 502, { ok: false, query: q, videos: [], error: e.message });
    }
    return;
  }

  if (cleanUrl === "/api/news") {
    sendJson(res, 200, await fetchLiveNews());
    return;
  }

  if (cleanUrl === "/api/videos") {
    const vids = scanLocalVideos().map(({ id, name, folder, sizeMB, mime }) => ({
      id, name, folder, sizeMB, mime,
      streamUrl: `http://127.0.0.1:${PORT}/local-video/${id}`,
    }));
    sendJson(res, 200, { ok: true, userDir: os.homedir(), videos: vids });
    return;
  }

  if (cleanUrl === "/api/photos") {
    const cfg = loadWallpaperConfig();
    const photos = scanLocalPhotos().map(({ id, name, folder, sizeMB, mime }) => ({
      id, name, folder, sizeMB, mime,
      url: `http://127.0.0.1:${PORT}/local-photo/${id}`,
    }));
    sendJson(res, 200, { ok: true, userDir: cfg.folder || os.homedir(), intervalSec: cfg.intervalSec, photos });
    return;
  }

  if (cleanUrl === "/api/music") {
    const tracks = scanLocalMusic().map(({ id, name, folder, sizeMB, mime }) => ({
      id, name, folder, sizeMB, mime,
      streamUrl: `http://127.0.0.1:${PORT}/local-music/${id}`,
    }));
    sendJson(res, 200, { ok: true, userDir: os.homedir(), tracks });
    return;
  }

  if (cleanUrl.startsWith("/local-video/")) {
    const id = parseInt(cleanUrl.replace("/local-video/", ""), 10);
    if (!cachedVideos.length) scanLocalVideos();
    const item = cachedVideos.find((v) => v.id === id);
    if (!item || !fs.existsSync(item.path)) { res.writeHead(404); res.end("Video not found"); return; }
    streamFileWithRange(item.path, item.mime, req, res);
    return;
  }

  if (cleanUrl.startsWith("/local-photo/")) {
    const id = parseInt(cleanUrl.replace("/local-photo/", ""), 10);
    if (!cachedPhotos.length) scanLocalPhotos();
    const item = cachedPhotos.find((p) => p.id === id);
    if (!item || !fs.existsSync(item.path)) { res.writeHead(404); res.end("Photo not found"); return; }
    res.writeHead(200, { "Content-Type": item.mime, "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" });
    fs.createReadStream(item.path).pipe(res);
    return;
  }

  if (cleanUrl.startsWith("/local-music/")) {
    const id = parseInt(cleanUrl.replace("/local-music/", ""), 10);
    if (!cachedMusic.length) scanLocalMusic();
    const item = cachedMusic.find((m) => m.id === id);
    if (!item || !fs.existsSync(item.path)) { res.writeHead(404); res.end("Track not found"); return; }
    streamFileWithRange(item.path, item.mime, req, res);
    return;
  }

  if (cleanUrl === "/api/dlna/status") {
    sendJson(res, 200, await runDlnaCmd(["status"]));
    return;
  }

  if (cleanUrl === "/api/dlna/play" && req.method === "POST") {
    const body = await readJsonBody(req);
    const target = (body.target || "").trim();
    if (!target) { sendJson(res, 400, { ok: false, error: "Bitte Datei-Pfad oder URL eingeben." }); return; }
    const dlnaRes = await startDlnaStream(target);
    sendJson(res, 200, dlnaRes);
    return;
  }

  if (cleanUrl.startsWith("/api/dlna/") && req.method === "POST") {
    const action = cleanUrl.replace("/api/dlna/", "");
    if (!["pause", "resume", "stop", "wake", "volume"].includes(action)) {
      sendJson(res, 404, { ok: false, error: "Unknown DLNA action" });
      return;
    }
    const body = await readJsonBody(req);
    const args = action === "volume" ? ["volume", String(body.volume ?? 15)] : [action];
    if (action === "stop" && activeStreamProc) { try { activeStreamProc.kill(); } catch {} activeStreamProc = null; activeStreamTarget = ""; }
    sendJson(res, 200, await runDlnaCmd(args));
    return;
  }

  if (cleanUrl === "/download/avos-tv-remote.apk") {
    const apkPath = path.resolve(__dirname, "../avos-android/dist/AVOS-TV-Remote-v2.1.0.apk");
    if (!fs.existsSync(apkPath)) { sendJson(res, 404, { ok: false, error: "APK noch nicht gebaut." }); return; }
    const st = fs.statSync(apkPath);
    res.writeHead(200, {
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Disposition": 'attachment; filename="AVOS-TV-Remote-v2.1.0.apk"',
      "Content-Length": st.size,
      "Access-Control-Allow-Origin": "*",
    });
    fs.createReadStream(apkPath).pipe(res);
    return;
  }

  const mapped = cleanUrl === "/" ? "index.html" : (cleanUrl === "/remote" ? "remote.html" : (cleanUrl === "/retro" ? "retro.html" : cleanUrl.replace(/^\/+/, "")));
  const full = path.resolve(__dirname, mapped);
  if (!full.startsWith(__dirname) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404);
    res.end("Not Found");
    return;
  }
  const ext = path.extname(full).toLowerCase();
  res.writeHead(200, { "Content-Type": TYPES[ext] || "application/octet-stream" });
  fs.createReadStream(full).pipe(res);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`AVOS TV v2.2.0 Hub (SQLite DB, Chronological RSS, Resume, PC-Remote, OSINT, Wallpaper, Local Retro) laeuft auf http://127.0.0.1:${PORT}/`);
});
