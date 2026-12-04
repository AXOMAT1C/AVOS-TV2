/**
 * Local SQLite Database Manager for AVOS TV v2.2.0 (native Node 24 node:sqlite)
 * Stores: rss_feeds, playback_resume, history, favorites + timestamped JSON backups.
 */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export function createAvosDb(baseDir) {
  const dbPath = path.join(baseDir, "avos-tv.db");
  const backupDir = path.join(baseDir, "backups");
  fs.mkdirSync(backupDir, { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS rss_feeds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL DEFAULT 'DE',
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS playback_resume (
      media_key TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      position_sec REAL NOT NULL DEFAULT 0,
      duration_sec REAL NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS play_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      media_id TEXT NOT NULL,
      title TEXT NOT NULL,
      target TEXT NOT NULL,
      played_at INTEGER NOT NULL
    );
  `);

  // Seed default clean, chronological, ad-free RSS feeds on first run
  const countRow = db.prepare("SELECT COUNT(*) AS cnt FROM rss_feeds").get();
  if (!countRow || countRow.cnt === 0) {
    const ins = db.prepare("INSERT OR IGNORE INTO rss_feeds (name, url, category, enabled, created_at) VALUES (?, ?, ?, 1, ?)");
    const now = Date.now();
    const defaults = [
      ["Tagesschau", "https://www.tagesschau.de/infoservices/alle-meldungen-100~rss2.xml", "DE"],
      ["Heise Online", "https://www.heise.de/rss/heise-atom.xml", "Tech"],
      ["RMF24 (Polen)", "https://www.rmf24.pl/feed", "PL"],
      ["Polsat News", "https://www.polsatnews.pl/rss/wszystkie.xml", "PL"],
      ["Deutschlandfunk", "https://www.deutschlandfunk.de/nachrichten-100.rss", "DE"],
    ];
    for (const [name, url, category] of defaults) {
      ins.run(name, url, category, now);
    }
  }

  return {
    dbPath,
    backupDir,
    listFeeds() {
      return db.prepare("SELECT id, name, url, category, enabled FROM rss_feeds ORDER BY id ASC").all();
    },
    addFeed(name, url, category = "Custom") {
      const cleanName = String(name || "").trim().slice(0, 48);
      const cleanUrl = String(url || "").trim();
      const cleanCat = String(category || "Custom").trim().slice(0, 16);
      if (!cleanName || !/^https?:\/\//i.test(cleanUrl)) {
        throw new Error("Bitte gültigen Namen und http(s):// RSS-Link angeben.");
      }
      db.prepare("INSERT OR REPLACE INTO rss_feeds (name, url, category, enabled, created_at) VALUES (?, ?, ?, 1, ?)")
        .run(cleanName, cleanUrl, cleanCat, Date.now());
      return this.listFeeds();
    },
    deleteFeed(id) {
      db.prepare("DELETE FROM rss_feeds WHERE id = ?").run(Number(id));
      return this.listFeeds();
    },
    saveResume(mediaKey, title, positionSec, durationSec) {
      if (!mediaKey) return;
      db.prepare(`
        INSERT INTO playback_resume (media_key, title, position_sec, duration_sec, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(media_key) DO UPDATE SET
          title = excluded.title,
          position_sec = excluded.position_sec,
          duration_sec = excluded.duration_sec,
          updated_at = excluded.updated_at
      `).run(String(mediaKey), String(title || "Media"), Number(positionSec) || 0, Number(durationSec) || 0, Date.now());
    },
    getResume(mediaKey) {
      if (!mediaKey) return null;
      return db.prepare("SELECT media_key, title, position_sec, duration_sec, updated_at FROM playback_resume WHERE media_key = ?").get(String(mediaKey)) || null;
    },
    listResume(limit = 10) {
      return db.prepare("SELECT media_key, title, position_sec, duration_sec, updated_at FROM playback_resume WHERE position_sec > 5 ORDER BY updated_at DESC LIMIT ?").all(limit);
    },
    logPlay(kind, mediaId, title, target) {
      db.prepare("INSERT INTO play_history (kind, media_id, title, target, played_at) VALUES (?, ?, ?, ?, ?)")
        .run(String(kind || "media"), String(mediaId || ""), String(title || ""), String(target || ""), Date.now());
    },
    getStats() {
      const feeds = db.prepare("SELECT COUNT(*) AS c FROM rss_feeds WHERE enabled = 1").get().c;
      const resumes = db.prepare("SELECT COUNT(*) AS c FROM playback_resume WHERE position_sec > 5").get().c;
      const history = db.prepare("SELECT COUNT(*) AS c FROM play_history").get().c;
      const sizeKB = fs.existsSync(dbPath) ? Math.max(1, Math.round(fs.statSync(dbPath).size / 1024)) : 0;
      return { engine: "SQLite (node:sqlite)", dbFile: path.basename(dbPath), sizeKB, feeds, resumes, history };
    },
    createBackup(extraConfigs = {}) {
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const outPath = path.join(backupDir, `avos-tv-backup-${stamp}.json`);
      const payload = {
        exportedAt: new Date().toISOString(),
        version: "2.2.0",
        feeds: this.listFeeds(),
        resumes: this.listResume(50),
        history: db.prepare("SELECT kind, media_id, title, target, played_at FROM play_history ORDER BY played_at DESC LIMIT 50").all(),
        ...extraConfigs,
      };
      fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), "utf8");
      return { file: path.basename(outPath), fullPath: outPath, bytes: fs.statSync(outPath).size };
    },
  };
}
