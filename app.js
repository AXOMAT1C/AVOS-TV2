(function () {
  "use strict";

  const BOOT_T0 = (window.performance && performance.now) ? performance.now() : Date.now();
  const APP_VERSION = "2.3.4";
  const HOST_BASE = (typeof location !== "undefined" && location.origin && location.origin.startsWith("http")) ? location.origin : "http://127.0.0.1:8095";

  function escHtml(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function fetchJson(url, timeoutMs) {
    const ms = timeoutMs || 5500;
    return Promise.race([
      fetch(url, { cache: "no-store" }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }),
      new Promise(function (_, rej) {
        setTimeout(function () { rej(new Error("timeout")); }, ms);
      })
    ]);
  }
  const LANG_ORDER = ["de", "pl", "en"];
  const CITIES = {
    Berlin: { lat: 52.52, lon: 13.405 },
    "München": { lat: 48.1351, lon: 11.582 },
    Hamburg: { lat: 53.5511, lon: 9.9937 },
    Warschau: { lat: 52.2297, lon: 21.0122 }
  };

  const I18N = {
    de: {
      days: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"],
      months: ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"],
      nav_overview: "Überblick", nav_youtube: "YouTube", nav_media: "TV & Radio", nav_plkino: "Polskie Kino", nav_pcnews: "PC & News", nav_apis: "APIs & WS", nav_system: "System",
      kpi_weather: "LIVE-WETTER", kpi_host: "AVOS HOST PC", kpi_ip: "FESTE TV-IP", kpi_ip_sub: "FRITZ!Box Priorisierung aktiv", kpi_radio: "WEBRADIO",
      radio_idle: "Bereit", checking: "Prüfe Verbindung…", sec_quick: "Schnellzugriff",
      chip_full: "Vollbild", chip_free: "Frei", chip_de_ok: "In DE aktiv",
      tile_yt_native_t: "YouTube direkt in AVOS", tile_yt_native_d: "Videos direkt in AVOS suchen & im Vollbild abspielen oder TizenTube werbefrei starten.",
      tile_rep_desc: "Startet den offiziellen TV Republika Livestream direkt im Vollbild-Player (Zurück = Beenden).",
      tag_plkino: "FILME · PL", tile_plkino_title: "Polskie Kino & Mediatheken", tile_plkino_desc: "35mm.online, Ninateka, TVP VOD, Player.pl, Polsat Box Go und Megogo PL.",
      tile_pcnews_title: "PC-Videos, Monitor & News", tile_pcnews_desc: "Tagesschau & RMF24 Schlagzeilen, lokale PC-Videos und PC-Auslastung.",
      tile_media_title: "Live-TV, Mediatheken & Radio", tile_media_desc: "TV Republika, ARD, ZDF, RMF FM, Deutschlandfunk & Lofi Webradio.",
      tile_apis_title: "AVOS REST-APIs & WebSockets", tile_apis_desc: "Eigener Live-Reiter für alle AVOS Panel REST-APIs, OSINT-Endpunkte, SSE & WebSockets.",
      yt_btn_search: "🔍 YouTube suchen", yt_btn_tt: "▶ TizenTube (werbefrei)",
      sec_media: "Live-TV (Vollbild), Mediatheken & Webradio",
      m_ard_desc: "Live-TV, Filme und Dokumentationen der ARD.", m_zdf_desc: "ZDF Live-Streams, Nachrichten, Serien und Filme.",
      r_rmf_desc: "Polens meistgehörtes Radio – mit OK direkt starten oder pausieren.",
      r_dlf_desc: "Nachrichten, Kultur & Hintergrund live direkt im AVOS-Player.",
      r_lofi_desc: "Entspannte Ambient- & Downtempo-Beats ohne Werbung.",
      sec_plkino: "Polskie Kino & Polnische Film-Mediatheken (Offiziell & Legal)",
      tag_free_arch: "KOSTENLOS · ARCHIV", tag_free_fina: "KOSTENLOS · FINA",
      pk_35mm: "Offizielles polnisches Filmarchiv (WFDiF): hunderte restaurierte polnische Filme kostenlos.",
      pk_nina: "Offizielle kostenlose polnische Mediathek für Filme, Dokus & Kultur (FINA).",
      pk_tvp: "Polnische Filme, Serien und Produktionen des öffentlich-rechtlichen TVP.",
      pk_player: "Große polnische Film- und Serien-Mediathek (TVN / Discovery).",
      pk_polsat: "Polnische Spielfilme, Serien-Mediathek und Live-Kanäle.",
      pk_megogo: "Polnische Filme, Serien und TV-Pakete – offiziell auch aus Deutschland nutzbar.",
      sec_pcnews: "Live-Nachrichten (DE & PL), PC-Monitor & Lokale Videos",
      news_title: "Aktuelle Schlagzeilen (Tagesschau & RMF24)", pc_title: "AVOS Host PC & Lokale Videos",
      btn_refresh: "↻ Aktualisieren", btn_dlna_stop: "⏹ DLNA Stopp", vid_loading: "Suche lokale PC-Videos…",
      vid_empty: "Keine Videos im PC-Ordner Videos/Downloads gefunden (oder PC-Server aus).",
      sec_apis: "AVOS REST-APIs (Port 8333 / 8095) & Live WebSockets / SSE",
      btn_api_refresh: "↻ APIs prüfen", ws_head: "Live WebSockets & Echtzeit-Streams (SSE)",
      sec_system: "System, Sprache, Design, Wetter-Stadt & Update",
      sys_lang_title: "Sprache / Język / Language", sys_theme_title: "AVOS Design & Nachtmodus", sys_city_title: "Wetter-Standort",
      btn_night: "☾ Nachtmodus", sys_info: "Gerät, Update & Steuerung", sys_ui: "Oberfläche", sys_model: "TV-Modell", sys_res: "Auflösung", sys_env: "Laufzeit", sys_silent: "Silent Update",
      btn_update: "↻ Silent Update", btn_ambient: "Ambient", btn_search_go: "In AVOS suchen",
      footer_brand: "AVOS V3.2 Minimal Dark · Verbunden denken. Kontrolliert handeln.",
      footer_hint: "0: Bild-in-Bild · Rot: Republika · Gelb: YouTube · Blau: Nacht",
      modal_close: "Schließen (Zurück)", player_exit_hint: "0 = Bild-in-Bild · Zurück = Beenden", ambient_hint: "Beliebige Taste zum Beenden",
      search_title: "YouTube in AVOS suchen", search_body: "Suchbegriff eingeben – Ergebnisse erscheinen direkt als Kacheln in AVOS:",
      silent_on: "Auto: AN", silent_off: "Auto: AUS", silent_active: "Aktiv · Keine Störung", silent_disabled: "Pausiert (Manuell)",
      silent_checking: "Prüfe still im Hintergrund…", silent_uptodate: "Aktuell (v{ver})",
      silent_preloading: "Lade v{ver} still vor…", silent_queued: "v{ver} bereit · Wartet auf Leerlauf",
      silent_applying: "Wechsle nahtlos auf v{ver}…", silent_offline: "Offline · Prüfe später erneut",
      host_online: "Online", host_standalone: "Standalone (PC aus)", radio_playing: "Läuft"
    },
    pl: {
      days: ["Ndz", "Pon", "Wt", "Śr", "Czw", "Pt", "Sob"],
      months: ["Sty", "Lut", "Mar", "Kwi", "Maj", "Cze", "Lip", "Sie", "Wrz", "Paź", "Lis", "Gru"],
      nav_overview: "Przegląd", nav_youtube: "YouTube", nav_media: "TV i Radio", nav_plkino: "Polskie Kino", nav_pcnews: "PC i News", nav_apis: "APIs i WS", nav_system: "System",
      kpi_weather: "POGODA LIVE", kpi_host: "KOMPUTER AVOS", kpi_ip: "STAŁE IP TV", kpi_ip_sub: "Priorytet FRITZ!Box aktywny", kpi_radio: "RADIO LIVE",
      radio_idle: "Gotowe", checking: "Sprawdzanie…", sec_quick: "Szybki dostęp",
      chip_full: "Pełny ekran", chip_free: "Darmowe", chip_de_ok: "Działa w DE",
      tile_yt_native_t: "YouTube bezpośrednio w AVOS", tile_yt_native_d: "Szukaj i oglądaj YouTube na pełnym ekranie w AVOS lub uruchom TizenTube bez reklam.",
      tile_rep_desc: "Uruchamia oficjalny stream TV Republika na pełnym ekranie (Powrót = Zamknij).",
      tag_plkino: "FILMY · PL", tile_plkino_title: "Polskie Kino i Mediateki", tile_plkino_desc: "35mm.online, Ninateka, TVP VOD, Player.pl, Polsat Box Go oraz Megogo PL.",
      tile_pcnews_title: "Filmy z PC, Monitor i Newsy", tile_pcnews_desc: "Wiadomości RMF24 i Tagesschau, lokalne filmy z komputera oraz status PC.",
      tile_media_title: "TV na żywo, Mediateki i Radio", tile_media_desc: "TV Republika, ARD, ZDF, RMF FM, Deutschlandfunk oraz radio Ambient.",
      tile_apis_title: "AVOS REST-APIs i WebSockets", tile_apis_desc: "Osobna zakładka dla wszystkich REST-API AVOS, OSINT, SSE i WebSocketów.",
      yt_btn_search: "🔍 Szukaj na YouTube", yt_btn_tt: "▶ TizenTube (bez reklam)",
      sec_media: "TV na żywo (Pełny ekran), Mediateki i Radio",
      m_ard_desc: "Telewizja na żywo, filmy i dokumenty ARD.", m_zdf_desc: "Transmisje ZDF, wiadomości, seriale i filmy.",
      r_rmf_desc: "Najpopularniejsze radio w Polsce – naciśnij OK aby włączyć lub zatrzymać.",
      r_dlf_desc: "Niemieckie radio informacyjne i kulturalne na żywo w AVOS.",
      r_lofi_desc: "Relaksująca muzyka Ambient i Lofi bez reklam.",
      sec_plkino: "Polskie Kino i Polskie Mediateki Filmowe (Oficjalne i Legalne)",
      tag_free_arch: "DARMOWE · ARCHIWUM", tag_free_fina: "DARMOWE · FINA",
      pk_35mm: "Oficjalne polskie archiwum filmowe (WFDiF): setki odnowionych polskich filmów za darmo.",
      pk_nina: "Oficjalna darmowa biblioteka filmów, dokumentów i kultury (FINA).",
      pk_tvp: "Polskie filmy, seriale i produkcje Telewizji Polskiej (TVP).",
      pk_player: "Bogata polska biblioteka filmów i seriali (TVN / Discovery).",
      pk_polsat: "Polskie filmy fabularne, seriale VOD i kanały na żywo.",
      pk_megogo: "Polskie filmy, seriale i pakiety TV – legalnie dostępne w Niemczech.",
      sec_pcnews: "Wiadomości na żywo (PL i DE), Monitor PC i Lokalne Filmy",
      news_title: "Najnowsze wiadomości (RMF24 & Tagesschau)", pc_title: "Komputer AVOS i Lokalne Filmy",
      btn_refresh: "↻ Odśwież", btn_dlna_stop: "⏹ Zatrzymaj DLNA", vid_loading: "Szukam filmów na komputerze…",
      vid_empty: "Brak filmów w folderze Wideo/Pobrane na PC (lub serwer PC jest wyłączony).",
      sec_apis: "AVOS REST-APIs (Port 8333 / 8095) i WebSockets / SSE na żywo",
      btn_api_refresh: "↻ Sprawdź API", ws_head: "WebSockets i Strumienie na żywo (SSE)",
      sec_system: "System, Język, Wygląd, Miasto Pogody i Aktualizacja",
      sys_lang_title: "Sprache / Język / Language", sys_theme_title: "Styl AVOS i Tryb Nocny", sys_city_title: "Miasto dla pogody",
      btn_night: "☾ Tryb nocny", sys_info: "Urządzenie, Aktualizacja i Pilot", sys_ui: "Interfejs", sys_model: "Model TV", sys_res: "Rozdzielczość", sys_env: "Środowisko", sys_silent: "Silent Update",
      btn_update: "↻ Silent Update", btn_ambient: "Ambient", btn_search_go: "Szukaj w AVOS",
      footer_brand: "AVOS V3.2 Minimal Dark · Połączone myślenie. Kontrolowane działanie.",
      footer_hint: "Czerw.: TV Republika · Ziel.: Kino · Żółty: YouTube · Nieb.: Noc",
      modal_close: "Zamknij (Powrót)", player_exit_hint: "Powrót = Zamknij", ambient_hint: "Naciśnij dowolny przycisk aby wyjść",
      search_title: "Szukaj YouTube w AVOS", search_body: "Wpisz hasło – wyniki pojawią się jako kafelki w AVOS:",
      silent_on: "Auto: WŁ", silent_off: "Auto: WYŁ", silent_active: "Aktywne · Bez przerw", silent_disabled: "Wstrzymane (Ręczne)",
      silent_checking: "Sprawdzanie w tle…", silent_uptodate: "Aktualne (v{ver})",
      silent_preloading: "Pobieranie v{ver} w tle…", silent_queued: "v{ver} gotowe · Czeka na koniec",
      silent_applying: "Przełączam na v{ver}…", silent_offline: "Offline · Ponowię później",
      host_online: "Online", host_standalone: "Tryb lokalny (PC wyłączony)", radio_playing: "Gra"
    },
    en: {
      days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      nav_overview: "Overview", nav_youtube: "YouTube", nav_media: "TV & Radio", nav_plkino: "Polish Cinema", nav_pcnews: "PC & News", nav_apis: "APIs & WS", nav_system: "System",
      kpi_weather: "LIVE WEATHER", kpi_host: "AVOS HOST PC", kpi_ip: "STATIC TV IP", kpi_ip_sub: "FRITZ!Box priority active", kpi_radio: "WEBRADIO",
      radio_idle: "Ready", checking: "Checking…", sec_quick: "Quick Access",
      chip_full: "Fullscreen", chip_free: "Free", chip_de_ok: "EU / DE Ready",
      tile_yt_native_t: "YouTube directly in AVOS", tile_yt_native_d: "Search & watch YouTube fullscreen inside AVOS or launch ad-free TizenTube.",
      tile_rep_desc: "Launches the official TV Republika live stream fullscreen inside AVOS (Back = Exit).",
      tag_plkino: "MOVIES · PL", tile_plkino_title: "Polish Cinema & Libraries", tile_plkino_desc: "35mm.online, Ninateka, TVP VOD, Player.pl, Polsat Box Go, and Megogo PL.",
      tile_pcnews_title: "PC Videos, Monitor & News", tile_pcnews_desc: "Tagesschau & RMF24 headlines, direct PC video playback, and live host stats.",
      tile_media_title: "Live TV, Libraries & Radio", tile_media_desc: "TV Republika, ARD, ZDF, RMF FM, Deutschlandfunk & Ambient Webradio.",
      tile_apis_title: "AVOS REST APIs & WebSockets", tile_apis_desc: "Dedicated live tab for all AVOS Panel REST APIs, OSINT endpoints, SSE & WebSockets.",
      yt_btn_search: "🔍 Search YouTube", yt_btn_tt: "▶ TizenTube (Ad-Free)",
      sec_media: "Live TV (Fullscreen), Media Libraries & Webradio",
      m_ard_desc: "ARD live TV, movies, and documentaries.", m_zdf_desc: "ZDF live streams, news, series, and movies.",
      r_rmf_desc: "Poland's most popular radio station — press OK to play or pause.",
      r_dlf_desc: "German news & culture live stream directly in AVOS.",
      r_lofi_desc: "Ad-free Ambient & Downtempo beats.",
      sec_plkino: "Polish Cinema & Legal Movie Libraries",
      tag_free_arch: "FREE · ARCHIVE", tag_free_fina: "FREE · FINA",
      pk_35mm: "Official Polish film archive (WFDiF): hundreds of restored Polish films free.",
      pk_nina: "Official free Polish cultural library for movies & documentaries (FINA).",
      pk_tvp: "Polish movies, series, and shows from public broadcaster TVP.",
      pk_player: "Major Polish movie and series VOD library (TVN / Discovery).",
      pk_polsat: "Polish feature films, VOD series, and live channels.",
      pk_megogo: "Polish movies, series, and TV packages — available across Germany.",
      sec_pcnews: "Live News (DE & PL), PC Monitor & Local Videos",
      news_title: "Latest Headlines (Tagesschau & RMF24)", pc_title: "AVOS Host PC & Local Videos",
      btn_refresh: "↻ Refresh", btn_dlna_stop: "⏹ Stop DLNA", vid_loading: "Scanning local PC videos…",
      vid_empty: "No videos found in PC Videos/Downloads folder (or PC host offline).",
      sec_apis: "AVOS REST APIs (Port 8333 / 8095) & Live WebSockets / SSE",
      btn_api_refresh: "↻ Check APIs", ws_head: "Live WebSockets & Real-time Streams (SSE)",
      sec_system: "System, Language, Theme, Weather City & Update",
      sys_lang_title: "Sprache / Język / Language", sys_theme_title: "AVOS Theme & Night Mode", sys_city_title: "Weather Location",
      btn_night: "☾ Night Mode", sys_info: "Device, Update & Controls", sys_ui: "Interface", sys_model: "TV Model", sys_res: "Resolution", sys_env: "Runtime", sys_silent: "Silent Update",
      btn_update: "↻ Silent Update", btn_ambient: "Ambient", btn_search_go: "Search in AVOS",
      footer_brand: "AVOS V3.2 Minimal Dark · Connected thinking. Controlled action.",
      footer_hint: "Red: TV Republika · Green: PL Cinema · Yellow: YouTube · Blue: Night",
      modal_close: "Close (Back)", player_exit_hint: "Back = Exit", ambient_hint: "Press any key to exit",
      search_title: "Search YouTube inside AVOS", search_body: "Enter query — results load directly as tiles inside AVOS:",
      silent_on: "Auto: ON", silent_off: "Auto: OFF", silent_active: "Active · Zero Disruption", silent_disabled: "Paused (Manual)",
      silent_checking: "Checking silently in background…", silent_uptodate: "Up to date (v{ver})",
      silent_preloading: "Pre-staging v{ver} silently…", silent_queued: "v{ver} ready · Waiting for idle",
      silent_applying: "Switching seamlessly to v{ver}…", silent_offline: "Offline · Will retry silently",
      host_online: "Online", host_standalone: "Standalone (PC offline)", radio_playing: "Playing"
    }
  };

  function getSaved(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch (_) { return fallback; }
  }
  function saveVal(key, val) {
    try { localStorage.setItem(key, val); } catch (_) {}
  }

  let currentLang = getSaved("avos_tv_lang", (navigator.language || "de").slice(0, 2).toLowerCase());
  if (!I18N[currentLang]) currentLang = "de";
  let currentCity = getSaved("avos_tv_city", "Berlin");
  if (!CITIES[currentCity]) currentCity = "Berlin";
  let currentTheme = getSaved("avos_tv_theme", "default");
  let nightMode = getSaved("avos_tv_night", "0") === "1";
  let silentAutoUpdate = getSaved("avos_tv_silent_auto", "1") !== "0";

  let activeTab = "overview";
  let currentFocus = null;
  let modalOpen = false;
  let playerOpen = false;
  let pipOpen = false;
  let ytLaunchInPip = false;
  const PIP_CORNERS = ["", "pip-tr", "pip-bl", "pip-tl"];
  let pipCornerIdx = 0;
  let ambientOpen = false;
  let osintOpen = false;
  let wallpaperOpen = false;
  let retroOpen = false;
  let arcadeOpen = false;
  let favsOpen = false;
  let arcadeGame = "";
  let arcadeTimer = null;
  let arcadeState = null;
  let wpLastFrame = 0;
  let sleepEndTs = 0;
  let sleepInterval = null;
  const SLEEP_STEPS = [0, 15, 30, 60, 90];
  let cachedFavorites = [];
  let currentRssCat = "ALL";
  let cachedRssItems = [];
  let lastResumeSentSec = 0;
  let activeVideoKey = "";
  let bootMs = 0;
  let sseLive = false;
  let osintTimer = null;
  let pcMediaMode = "videos";
  let cachedPcPhotos = [];
  let cachedPcVideos = [];
  const WP_SCENES = ["aurora", "matrix", "starfield", "synthwave", "photos", "video"];
  const WP_LABELS = {
    aurora: "AVOS AURORA",
    matrix: "CYBER MATRIX",
    starfield: "DEEP SPACE STARFIELD",
    synthwave: "NEON SYNTHWAVE GRID",
    photos: "4K PC-FOTOS (KEN BURNS)",
    video: "PC VIDEO-LOOP WALLPAPER"
  };
  let wpSceneIdx = 0;
  let wpRaf = null;
  let wpPhotoTimer = null;
  let wpPhotoIdx = 0;
  let wpVideoIdx = 0;
  let wpPhotoToggle = false;
  let wpPaused = false;
  let wpHudVisible = true;
  let wpTick = 0;
  let wpMatrixDrops = [];
  let wpStars = [];
  let savedBgWallpaper = getSaved("avos_tv_bg_wp", "aurora");
  let bgWpRaf = null;
  let bgWpLastFrame = 0;
  let bgWpDrops = [];
  let bgWpStars = [];
  let bgWpTick = 0;
  let lastKeyEnterTs = 0;
  let overlayOpenedAt = 0;
  let previousFocus = null;
  let activeRadioUrl = "";
  let latestWeatherText = "-- °C";
  let ytLoadedOnce = false;
  let sseConn = null;
  let stagedUpdate = null;
  let silentCheckInFlight = false;
  let lastUserActivity = Date.now();

  function t(key) {
    return (I18N[currentLang] && I18N[currentLang][key]) || I18N.de[key] || key;
  }

  function applyTheme(theme) {
    currentTheme = theme;
    saveVal("avos_tv_theme", theme);
    document.body.classList.remove("theme-ice", "theme-mono");
    if (theme === "ice") document.body.classList.add("theme-ice");
    if (theme === "mono") document.body.classList.add("theme-mono");
  }

  function applyNight(on) {
    nightMode = on;
    saveVal("avos_tv_night", on ? "1" : "0");
    document.body.classList.toggle("night-mode", on);
  }

  function applyLanguage(lang) {
    if (!I18N[lang]) return;
    currentLang = lang;
    saveVal("avos_tv_lang", lang);
    document.documentElement.lang = lang;
    const toggleBtn = document.getElementById("lang-toggle");
    if (toggleBtn) toggleBtn.textContent = lang.toUpperCase();
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.dataset.i18n);
    });
    refreshSilentUpdateUi();
    updateClock();
  }

  try {
    if (window.tizen && tizen.tvinputdevice) {
      ["ColorF0Red", "ColorF1Green", "ColorF2Yellow", "ColorF3Blue", "MediaPlay", "MediaPause", "MediaStop"].forEach(function (k) {
        try { tizen.tvinputdevice.registerKey(k); } catch (_) {}
      });
    }
  } catch (_) {}

  let lastDateKey = "";
  let lastSecStr = "";
  let clockMainEl = null, clockMsEl = null, ambMainEl = null, ambMsEl = null, wpTimeEl = null;

  function initClockRefs() {
    clockMainEl = document.getElementById("clock-main");
    clockMsEl = document.getElementById("clock-ms");
    ambMainEl = document.getElementById("ambient-main");
    ambMsEl = document.getElementById("ambient-ms");
    wpTimeEl = document.getElementById("wp-hud-time");
  }

  function updateClock() {
    if (playerOpen) return;
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const s = now.getSeconds();
    const msNum = now.getMilliseconds();
    const msStr = msNum < 10 ? ".00" + msNum : (msNum < 100 ? ".0" + msNum : "." + msNum);
    const secStr = (h < 10 ? "0" + h : "" + h) + ":" + (m < 10 ? "0" + m : "" + m) + ":" + (s < 10 ? "0" + s : "" + s);

    if (secStr !== lastSecStr) {
      lastSecStr = secStr;
      if (clockMainEl) clockMainEl.textContent = secStr;
      if (ambientOpen && ambMainEl) ambMainEl.textContent = secStr;
    }
    if (clockMsEl) clockMsEl.textContent = msStr;
    if (ambientOpen && ambMsEl) ambMsEl.textContent = msStr;
    if (wallpaperOpen && wpHudVisible && wpTimeEl) wpTimeEl.textContent = secStr + msStr;

    const dKey = currentLang + "|" + now.getDate() + "|" + h + "|" + m;
    if (dKey !== lastDateKey) {
      lastDateKey = dKey;
      const dict = I18N[currentLang] || I18N.de;
      const dateStr = dict.days[now.getDay()] + ", " + now.getDate() + ". " + dict.months[now.getMonth()] + " " + now.getFullYear();
      document.getElementById("clock-date").textContent = dateStr;
      document.getElementById("ambient-date").textContent = dateStr;
      const wpMeta = document.getElementById("wp-hud-meta");
      if (wpMeta) wpMeta.textContent = dateStr + " · " + latestWeatherText;
    }
  }

  function startSmoothClockLoop() {
    initClockRefs();
    function tick() {
      updateClock();
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function weatherLabel(code) {
    if (code === 0) return currentLang === "pl" ? "Bezchmurnie" : currentLang === "en" ? "Clear" : "Klar";
    if (code <= 3) return currentLang === "pl" ? "Pochmurno" : currentLang === "en" ? "Cloudy" : "Bewölkt";
    if (code <= 48) return currentLang === "pl" ? "Mgła" : currentLang === "en" ? "Fog" : "Nebel";
    if (code <= 67) return currentLang === "pl" ? "Deszcz" : currentLang === "en" ? "Rain" : "Regen";
    if (code <= 77) return currentLang === "pl" ? "Śnieg" : currentLang === "en" ? "Snow" : "Schnee";
    return currentLang === "pl" ? "Opady" : currentLang === "en" ? "Showers" : "Schauer";
  }

  function loadWeather() {
    try {
      const cached = JSON.parse(localStorage.getItem("avos_cache_weather") || "null");
      if (cached && cached.city === currentCity && cached.now) {
        latestWeatherText = cached.amb;
        document.getElementById("weather-now").textContent = cached.now;
        document.getElementById("weather-sub").innerHTML = cached.sub;
        document.getElementById("ambient-weather").textContent = cached.amb;
      }
    } catch (_) {}

    const c = CITIES[currentCity] || CITIES.Berlin;
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + c.lat + "&longitude=" + c.lon +
      "&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FBerlin&forecast_days=3";
    fetch(url)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        const temp = Math.round(d.current.temperature_2m);
        const cond = weatherLabel(d.current.weather_code);
        const min0 = Math.round(d.daily.temperature_2m_min[0]);
        const max0 = Math.round(d.daily.temperature_2m_max[0]);
        latestWeatherText = currentCity + " · " + temp + " °C · " + cond;
        const nowTxt = temp + " °C · " + currentCity;
        const subHtml = '<span class="dot ok"></span>' + cond + " · " + min0 + "° / " + max0 + "°";
        document.getElementById("weather-now").textContent = nowTxt;
        document.getElementById("weather-sub").innerHTML = subHtml;
        document.getElementById("ambient-weather").textContent = latestWeatherText;
        try { localStorage.setItem("avos_cache_weather", JSON.stringify({ city: currentCity, now: nowTxt, sub: subHtml, amb: latestWeatherText })); } catch (_) {}
      })
      .catch(function () {
        document.getElementById("weather-sub").innerHTML = '<span class="dot warn"></span>' + currentCity;
      });
  }

  function loadYouTube(query) {
    const q = (query || "4k hdr nature documentary").trim();
    const st = document.getElementById("yt-status");
    const grid = document.getElementById("yt-grid");
    if (st) st.textContent = "Suche YouTube: \"" + q + "\" …";
    fetch(HOST_BASE + "/api/youtube/search?q=" + encodeURIComponent(q), { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        ytLoadedOnce = true;
        const vids = (d.videos || []).slice(0, 6);
        if (st) st.textContent = "YouTube · \"" + q + "\" (" + vids.length + " Videos — OK = Vollbild in AVOS)";
        if (!grid) return;
        grid.innerHTML = "";
        vids.forEach(function (v, i) {
          const btn = document.createElement("button");
          btn.className = "yt-card focusable";
          btn.dataset.row = String(2 + Math.floor(i / 3));
          btn.dataset.col = String(i % 3);
          btn.dataset.action = "play-yt-stream";
          btn.dataset.videoId = v.id;
          btn.dataset.stream = v.streamUrl || (HOST_BASE + "/api/youtube/stream?id=" + encodeURIComponent(v.id));
          btn.dataset.embed = v.embedUrl;
          btn.dataset.title = v.title;
          btn.innerHTML =
            '<div class="yt-thumb-wrap"><img class="yt-thumb" src="' + escHtml(v.thumb) + '" alt="">' +
            (v.duration ? '<span class="yt-dur">' + escHtml(v.duration) + "</span>" : "") +
            '</div><div class="yt-title">' + escHtml(v.title) + '</div><div class="yt-chan">' + escHtml(v.channel || "YouTube") + "</div>";
          grid.appendChild(btn);
        });
      })
      .catch(function () {
        if (st) st.textContent = "AVOS PC-Hub (lokal:8095) offline — nutze TizenTube oder starte den PC-Hub.";
      });
  }

  function launchTizenTube(videoId) {
    const st = document.getElementById("yt-status");
    const vid = videoId ? String(videoId).trim() : "";
    const fallbackUrl = vid ? ("https://www.youtube.com/tv#/watch?v=" + encodeURIComponent(vid)) : "https://www.youtube.com/tv";
    if (st) st.textContent = vid ? "Starte Video nativ in TizenTube (YouTube-Konto)…" : "Starte TizenTube (natives YouTube-Konto)…";
    try {
      const ws = new WebSocket("ws://127.0.0.1:8081");
      let handled = false;
      ws.onopen = function () {
        ws.send(JSON.stringify({ type: 1, payload: false })); // Events.GetModules
      };
      ws.onmessage = function (ev) {
        try {
          const msg = JSON.parse(ev.data);
          if (Array.isArray(msg.payload)) {
            const tt = msg.payload.find(function (m) {
              return (m.appName || "").toLowerCase().indexOf("tizentube") !== -1 || (m.fullName || "").toLowerCase().indexOf("tizentube") !== -1;
            });
            if (tt) {
              handled = true;
              const launchPayload = Object.assign({}, tt);
              if (vid) {
                const base = (tt.appPath || "https://www.youtube.com/tv").split("#")[0];
                launchPayload.appPath = base + "#/watch?v=" + encodeURIComponent(vid);
              }
              ws.send(JSON.stringify({ type: 2, payload: launchPayload })); // Events.LaunchModule
              ws.close();
              window.location.href = launchPayload.appPath || fallbackUrl;
            } else {
              handled = true;
              ws.close();
              window.location.href = fallbackUrl;
            }
          }
        } catch (_) {}
      };
      ws.onerror = function () {
        if (!handled) window.location.href = fallbackUrl;
      };
      setTimeout(function () {
        if (!handled) {
          try { ws.close(); } catch (_) {}
          window.location.href = fallbackUrl;
        }
      }, 2200);
    } catch (_) {
      window.location.href = fallbackUrl;
    }
  }

  function handlePcRemoteCommand(d) {
    if (!d || !d.cmd) return;
    lastUserActivity = Date.now();
    if (d.cmd === "play-tizentube") {
      launchTizenTube(d.videoId || "");
    } else if (d.cmd === "tizentube-home") {
      launchTizenTube("");
    } else if (d.cmd === "play-youtube" && (d.streamUrl || d.embedUrl)) {
      if (ambientOpen) closeAmbient();
      if (modalOpen) closeModal();
      if (d.streamUrl) openFullscreenVideo(d.streamUrl, d.title || "YouTube (Werbefrei)", Boolean(d.pip));
      else openFullscreenEmbed(d.embedUrl, d.title || "YouTube (PC Remote)", Boolean(d.pip));
    } else if (d.cmd === "pip-toggle") {
      togglePipMode();
    } else if (d.cmd === "pip-corner") {
      cyclePipCorner();
    } else if (d.cmd === "stop") {
      if (playerOpen || pipOpen) closeFullscreenPlayer();
      if (ambientOpen) closeAmbient();
      if (osintOpen) closeOsintBoard();
      if (wallpaperOpen) closeWallpaperEngine();
      if (arcadeOpen) closeArcade();
      if (retroOpen) closeRetroHub();
      const audio = document.getElementById("radio-audio");
      if (activeRadioUrl && audio && !audio.paused) {
        toggleRadio(activeRadioUrl, "", null);
      }
    } else if (d.cmd === "tab" && d.tab && document.getElementById("tab-" + d.tab)) {
      if (playerOpen) closeFullscreenPlayer();
      if (ambientOpen) closeAmbient();
      if (osintOpen) closeOsintBoard();
      if (wallpaperOpen) closeWallpaperEngine();
      if (arcadeOpen) closeArcade();
      if (retroOpen) closeRetroHub();
      switchTab(d.tab, true);
    } else if (d.cmd === "republika") {
      if (ambientOpen) closeAmbient();
      if (osintOpen) closeOsintBoard();
      if (wallpaperOpen) closeWallpaperEngine();
      if (arcadeOpen) closeArcade();
      if (retroOpen) closeRetroHub();
      openFullscreenEmbed("https://www.youtube.com/embed/live_stream?channel=UCc282c_TN8xIba_Z6GaDnQw&autoplay=1&rel=0", "TV Republika — LIVE");
    } else if (d.cmd === "radio" && d.stream) {
      toggleRadio(d.stream, d.name || "Webradio", null);
    } else if (d.cmd === "night") {
      applyNight(!nightMode);
    } else if (d.cmd === "ambient") {
      if (ambientOpen) closeAmbient(); else openAmbient();
    } else if (d.cmd === "osint") {
      if (osintOpen) closeOsintBoard(); else openOsintBoard();
    } else if (d.cmd === "slideshow") {
      openWallpaperEngine("photos", 0);
    } else if (d.cmd === "wallpaper") {
      openWallpaperEngine(d.query || "aurora", 0);
    } else if (d.cmd === "wallpaper-refresh") {
      loadPcMediaList(pcMediaMode);
      if (wallpaperOpen && (WP_SCENES[wpSceneIdx] === "photos" || WP_SCENES[wpSceneIdx] === "video")) {
        setWallpaperScene(WP_SCENES[wpSceneIdx], 0);
      }
    } else if (d.cmd === "retro") {
      openRetroHub();
    } else if (d.cmd === "retro-refresh") {
      if (retroOpen) loadRetroRoms();
    } else if (d.cmd === "favorites-refresh") {
      loadFavorites();
    } else if (d.cmd === "rss-refresh") {
      loadRssItems(currentRssCat, true);
    } else if (d.cmd === "sleep-timer") {
      setSleepTimer(parseInt(d.minutes, 10) || 0);
    } else if (d.cmd === "arcade") {
      startArcade(d.query || "tetris");
    } else if (d.cmd === "play-rom" && d.stream) {
      if (ambientOpen) closeAmbient();
      if (wallpaperOpen) closeWallpaperEngine();
      if (arcadeOpen) closeArcade();
      openFullscreenEmbed(d.stream, "🎮 " + (d.name || "Retro ROM"));
    } else if (d.cmd === "play-video" && d.stream) {
      if (ambientOpen) closeAmbient();
      if (wallpaperOpen) closeWallpaperEngine();
      if (osintOpen) closeOsintBoard();
      openFullscreenVideo(d.stream, d.name || "PC Media Player");
    } else if (d.cmd === "silent-update") {
      checkSilentUpdate(true);
    }
  }

  function connectAvosSse() {
    if (sseConn || !window.EventSource) return;
    const sseBadge = document.getElementById("ws-sse-badge");
    try {
      sseConn = new EventSource(HOST_BASE + "/api/events");
      sseConn.onopen = function () {
        sseLive = true;
        updatePerfTelemetry();
        if (sseBadge) { sseBadge.className = "api-badge ok"; sseBadge.textContent = "STREAMING"; }
      };
      sseConn.addEventListener("remote", function (ev) {
        try { handlePcRemoteCommand(JSON.parse(ev.data)); } catch (_) {}
      });
      sseConn.onmessage = function (ev) {
        const consEl = document.getElementById("api-console");
        try {
          const d = JSON.parse(ev.data);
          if (consEl && !consEl.dataset.pinned) {
            consEl.dataset.hasLive = "1";
            consEl.textContent =
              "[SSE LIVE " + d.time + " · PC-Remote aktiv]\n" +
              "AVOS Panel (:8333): " + (d.panelOnline ? "ONLINE" : "OFFLINE") + "\n" +
              "Host: " + d.host + " (" + d.cpuCores + " Cores) · TVs: " + (d.connectedTvs || 1) + "\n" +
              "RAM: " + d.memUsedGB + " / " + d.memTotalGB + " GB (" + d.memPct + "%) · Uptime: " + d.uptimeHours + "h";
          }
        } catch (_) {}
      };
      sseConn.onerror = function () {
        sseLive = false;
        updatePerfTelemetry();
        if (sseBadge) { sseBadge.className = "api-badge err"; sseBadge.textContent = "RECONNECT"; }
        try { sseConn.close(); } catch (_) {}
        sseConn = null;
        setTimeout(connectAvosSse, 8000);
      };
    } catch (_) {}
  }

  function loadAvosApis() {
    const restList = document.getElementById("api-rest-list");
    const head = document.getElementById("api-panel-head");
    const cons = document.getElementById("api-console");
    fetch(HOST_BASE + "/api/avos/summary", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (head) {
          head.textContent = "AVOS REST-APIs (" + (d.panelOnline ? "v" + d.panelVersion + " · Online" : "Offline") + ")";
        }
        if (restList) {
          restList.innerHTML = "";
          (d.publicApis || []).slice(0, 5).forEach(function (api) {
            const row = document.createElement("div");
            row.className = "api-row";
            row.innerHTML = "<span>GET " + api.path + '</span><span class="api-badge ' + (api.ok ? "ok" : "err") + '">' + (api.ok ? "200 · " + api.ms + "ms" : "OFF") + "</span>";
            restList.appendChild(row);
          });
          (d.protectedCatalog || []).slice(0, 4).forEach(function (api) {
            const row = document.createElement("div");
            row.className = "api-row";
            row.innerHTML = "<span>" + api.method + " " + api.path + '</span><span class="api-badge lock">' + api.type + " · 2FA</span>";
            restList.appendChild(row);
          });
        }
        if (cons && !cons.dataset.hasLive) {
          cons.textContent = "AVOS Panel: " + (d.panelOnline ? "ONLINE (v" + d.panelVersion + ", Uptime " + d.panelUptimeSec + "s)" : "OFFLINE") +
            "\nPublic REST: " + (d.publicApis || []).length + " | Protected REST/SSE (2FA): " + (d.protectedCatalog || []).length;
        }
      })
      .catch(function () {
        if (restList) restList.innerHTML = '<div class="api-row"><span>AVOS Hub (lokal:8095)</span><span class="api-badge err">OFFLINE</span></div>';
      });

    // Probe TizenBrew local WebSocket directly from TV
    const tbBadge = document.getElementById("ws-tb-badge");
    try {
      const ws = new WebSocket("ws://127.0.0.1:8081");
      ws.onopen = function () {
        if (tbBadge) { tbBadge.className = "api-badge ok"; tbBadge.textContent = "CONNECTED"; }
        ws.close();
      };
      ws.onerror = function () {
        if (tbBadge) { tbBadge.className = "api-badge err"; tbBadge.textContent = "LOCAL ONLY"; }
      };
    } catch (_) {}

    // Live SSE Stream & PC-to-TV Remote Channel
    connectAvosSse();
    // Live SQLite DB Stats Badge
    const dbBadge = document.getElementById("db-live-badge");
    fetchJson(HOST_BASE + "/api/db/stats", 3500)
      .then(function (db) {
        if (dbBadge) {
          dbBadge.className = "api-badge ok";
          dbBadge.textContent = db.feeds + " RSS · " + db.resumes + " RES · " + db.sizeKB + "KB";
        }
      })
      .catch(function () {
        if (dbBadge) { dbBadge.className = "api-badge err"; dbBadge.textContent = "OFFLINE"; }
      });
  }

  function inspectApi(apiPath) {
    const cons = document.getElementById("api-console");
    if (!cons) return;
    cons.dataset.pinned = "1";
    cons.textContent = "GET " + apiPath + " …";
    fetch(HOST_BASE + "/api/avos/proxy?path=" + encodeURIComponent(apiPath), { cache: "no-store" })
      .then(function (r) { return r.text(); })
      .then(function (txt) {
        try { cons.textContent = JSON.stringify(JSON.parse(txt), null, 2); }
        catch (_) { cons.textContent = txt.slice(0, 600); }
        setTimeout(function () { delete cons.dataset.pinned; }, 12000);
      })
      .catch(function (e) { cons.textContent = "ERR: " + e.message; });
  }

  function loadHostAndMedia() {
    const sub = document.getElementById("host-status-sub");
    const started = performance.now();
    fetch(HOST_BASE + "/api/status", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        const ms = Math.round(performance.now() - started);
        if (sub) sub.innerHTML = '<span class="dot ok"></span>' + t("host_online") + " · " + ms + " ms · RAM " + d.memPct + "%";
        const hostEl = document.getElementById("pc-host");
        const statsEl = document.getElementById("pc-stats");
        if (hostEl) hostEl.textContent = (d.host || "PC") + " (lokal)";
        if (statsEl) statsEl.textContent = d.memUsedGB + " / " + d.memTotalGB + " GB (" + d.memPct + "%) · " + d.uptimeHours + "h";
      })
      .catch(function () {
        if (sub) sub.innerHTML = '<span class="dot warn"></span>' + t("host_standalone");
      });

    loadRssItems(currentRssCat, false);
    loadPcMediaList(pcMediaMode);
  }

  function switchRssCategory(cat) {
    currentRssCat = cat || "ALL";
    ["ALL", "DE", "PL", "Tech"].forEach(function (c) {
      const btn = document.getElementById("rss-" + c.toLowerCase());
      if (btn) btn.classList.toggle("active", c === currentRssCat);
    });
    loadRssItems(currentRssCat, false);
  }

  function loadRssItems(cat, force) {
    const url = HOST_BASE + "/api/rss/items?category=" + encodeURIComponent(cat || "ALL") + (force ? "&refresh=1" : "");
    fetchJson(url, 5500)
      .then(function (d) {
        if (Array.isArray(d.items) && d.items.length) {
          cachedRssItems = d.items.slice(0, 6);
          renderNews(cachedRssItems);
          return;
        }
        throw new Error("empty");
      })
      .catch(function () {
        fetchJson("https://www.tagesschau.de/api2u/news/?regions=1", 4500)
          .then(function (j) {
            cachedRssItems = (j.news || []).slice(0, 5).map(function (n) {
              return { source: "Tagesschau", category: "DE", time: "", title: n.title, summary: n.firstSentence || n.title };
            });
            renderNews(cachedRssItems);
          })
          .catch(function () {});
      });
  }

  function switchPcMediaMode(mode) {
    pcMediaMode = mode || "videos";
    ["videos", "photos", "music"].forEach(function (m) {
      const btn = document.getElementById("mm-" + m);
      if (btn) btn.classList.toggle("active", m === pcMediaMode);
    });
    loadPcMediaList(pcMediaMode);
  }

  function loadPcMediaList(mode) {
    const vidEl = document.getElementById("video-list");
    if (!vidEl) return;
    if (mode === "photos") {
      fetch(HOST_BASE + "/api/photos", { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          cachedPcPhotos = d.photos || [];
          if (!cachedPcPhotos.length) {
            vidEl.innerHTML = '<div class="news-item"><div class="news-title">Keine Bilder in C:\\Users\\lokik\\Pictures gefunden.</div></div>';
            return;
          }
          vidEl.innerHTML = "";
          const startBtn = document.createElement("button");
          startBtn.className = "video-item focusable";
          startBtn.dataset.row = "2";
          startBtn.dataset.col = "0";
          startBtn.dataset.action = "open-wallpaper";
          startBtn.dataset.scene = "photos";
          startBtn.innerHTML = '<span>🖼 4K Ken-Burns Diashow starten (' + cachedPcPhotos.length + ' Bilder)</span><span class="mono" style="color:#00D6EF">WALLPAPER</span>';
          vidEl.appendChild(startBtn);
          cachedPcPhotos.slice(0, 4).forEach(function (p, idx) {
            const btn = document.createElement("button");
            btn.className = "video-item focusable";
            btn.dataset.row = String(3 + idx);
            btn.dataset.col = "0";
            btn.dataset.action = "open-wallpaper-photo";
            btn.dataset.idx = String(idx);
            btn.innerHTML = '<span>🖼 ' + p.name + '</span><span class="mono" style="color:#9EA3AD">' + p.folder + "</span>";
            vidEl.appendChild(btn);
          });
        })
        .catch(function () {
          vidEl.innerHTML = '<div class="news-item"><div class="news-title">PC-Hub offline.</div></div>';
        });
      return;
    }
    if (mode === "music") {
      fetch(HOST_BASE + "/api/music", { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          const tracks = d.tracks || [];
          if (!tracks.length) {
            vidEl.innerHTML = '<div class="news-item"><div class="news-title">Keine Musik in C:\\Users\\lokik\\Music gefunden.</div></div>';
            return;
          }
          vidEl.innerHTML = "";
          tracks.slice(0, 5).forEach(function (tr, idx) {
            const btn = document.createElement("button");
            btn.className = "video-item focusable";
            btn.dataset.row = String(2 + idx);
            btn.dataset.col = "0";
            btn.dataset.action = "toggle-radio";
            btn.dataset.stream = tr.streamUrl;
            btn.dataset.name = tr.name;
            btn.innerHTML = '<span>🎵 ' + tr.name + '</span><span class="mono" style="color:#9EA3AD">' + tr.sizeMB + " MB</span>";
            vidEl.appendChild(btn);
          });
        })
        .catch(function () {
          vidEl.innerHTML = '<div class="news-item"><div class="news-title">PC-Hub offline.</div></div>';
        });
      return;
    }

    fetch(HOST_BASE + "/api/videos", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        const vids = d.videos || [];
        cachedPcVideos = vids;
        if (!vids.length) {
          vidEl.innerHTML = '<div class="news-item"><div class="news-title">' + t("vid_empty") + "</div></div>";
          return;
        }
        vidEl.innerHTML = "";
        vids.slice(0, 5).forEach(function (v, idx) {
          const btn = document.createElement("button");
          btn.className = "video-item focusable";
          btn.dataset.row = String(2 + idx);
          btn.dataset.col = "0";
          btn.dataset.action = "play-video";
          btn.dataset.url = v.streamUrl;
          btn.dataset.title = v.name;
          btn.innerHTML = '<span>▶ ' + v.name + '</span><span class="mono" style="color:#9EA3AD">' + v.sizeMB + " MB</span>";
          vidEl.appendChild(btn);
        });
      })
      .catch(function () {
        vidEl.innerHTML = '<div class="news-item"><div class="news-title">' + t("vid_empty") + "</div></div>";
      });
  }

  function renderNews(items) {
    const el = document.getElementById("news-list");
    if (!el || !items.length) return;
    try { localStorage.setItem("avos_cache_news", JSON.stringify(items)); } catch (_) {}
    el.innerHTML = "";
    items.slice(0, 5).forEach(function (it, idx) {
      const btn = document.createElement("button");
      btn.className = "video-item focusable";
      btn.style.flexDirection = "column";
      btn.style.alignItems = "flex-start";
      btn.dataset.row = String(2 + idx);
      btn.dataset.col = "0";
      btn.dataset.action = "read-rss";
      btn.dataset.rssIdx = String(idx);
      const meta = escHtml((it.source || "RSS") + (it.time ? " · " + it.time : "") + (it.category ? " · " + it.category : ""));
      btn.innerHTML = '<div class="news-meta">' + meta + '</div><div class="news-title" style="text-align:left;">' + escHtml(it.title) + "</div>";
      el.appendChild(btn);
    });
  }

  function toggleRadio(url, name, btnEl) {
    const audio = document.getElementById("radio-audio");
    const kpiVal = document.getElementById("radio-kpi-val");
    const kpiSub = document.getElementById("radio-kpi-sub");
    document.querySelectorAll(".tile.playing").forEach(function (el) { el.classList.remove("playing"); });

    if (activeRadioUrl === url && !audio.paused) {
      audio.pause();
      audio.src = "";
      activeRadioUrl = "";
      if (kpiVal) kpiVal.textContent = t("radio_idle");
      if (kpiSub) kpiSub.innerHTML = '<span class="dot ok"></span>RMF FM · DLF · Lofi';
      return;
    }

    activeRadioUrl = url;
    audio.src = url;
    audio.play().catch(function () {});
    if (btnEl) btnEl.classList.add("playing");
    if (kpiVal) kpiVal.textContent = name;
    if (kpiSub) kpiSub.innerHTML = '<span class="avos-eq"><i></i><i></i><i></i></span>' + t("radio_playing") + " · Live Audio";
  }

  let playerVideoMode = false;
  let playerOsdTimer = null;
  let currentVideoIdx = 0;

  function fmtSec(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
  }

  function showPlayerOsd() {
    if (!playerVideoMode) return;
    const osd = document.getElementById("player-osd");
    const vid = document.getElementById("player-video");
    const st = document.getElementById("player-osd-state");
    const tm = document.getElementById("player-osd-time");
    const fill = document.getElementById("player-prog-fill");
    if (!osd || !vid) return;
    osd.hidden = false;
    if (st) st.textContent = vid.paused ? "⏸ PAUSIERT" : "▶ WIEDERGABE (PC-STREAM)";
    const dur = isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 0;
    const cur = vid.currentTime || 0;
    if (tm) tm.textContent = fmtSec(cur) + " / " + fmtSec(dur);
    if (fill) fill.style.width = dur > 0 ? Math.min(100, Math.round((cur / dur) * 100)) + "%" : "0%";
    if (playerOsdTimer) clearTimeout(playerOsdTimer);
    if (!vid.paused) {
      playerOsdTimer = setTimeout(function () { osd.hidden = true; }, 4500);
    }
  }

  function updatePipUi() {
    const overlay = document.getElementById("player-overlay");
    const frame = document.getElementById("player-frame");
    const pipPill = document.getElementById("pip-pill");
    const toggleBtn = document.getElementById("pip-toggle-btn");
    const cornerBtn = document.getElementById("pip-corner-btn");
    const closeBtn = document.getElementById("pip-close-btn");
    const hint = document.getElementById("player-hint-txt");
    if (overlay) {
      overlay.classList.toggle("pip-mode", pipOpen);
      overlay.classList.remove("pip-tr", "pip-bl", "pip-tl");
      if (pipOpen) {
        const c = PIP_CORNERS[pipCornerIdx] || "";
        if (c) overlay.classList.add(c);
        overlay.style.width = "540px";
        overlay.style.height = "304px";
        overlay.style.top = (c === "pip-tr" || c === "pip-tl") ? "108px" : "auto";
        overlay.style.bottom = (c === "pip-tr" || c === "pip-tl") ? "auto" : "58px";
        overlay.style.left = (c === "pip-bl" || c === "pip-tl") ? "36px" : "auto";
        overlay.style.right = (c === "pip-bl" || c === "pip-tl") ? "auto" : "36px";
      } else {
        overlay.style.width = "";
        overlay.style.height = "";
        overlay.style.top = "";
        overlay.style.bottom = "";
        overlay.style.left = "";
        overlay.style.right = "";
      }
    }
    if (frame) {
      frame.style.pointerEvents = pipOpen ? "none" : "auto";
      frame.tabIndex = pipOpen ? -1 : 0;
    }
    if (pipPill) pipPill.hidden = !pipOpen;
    if (toggleBtn) toggleBtn.textContent = pipOpen ? "⛶ Vollbild (0)" : "⧉ PiP (0)";
    if (cornerBtn) cornerBtn.hidden = !pipOpen;
    if (closeBtn) closeBtn.hidden = !pipOpen;
    if (hint) hint.hidden = pipOpen;
  }

  function enterPipMode() {
    if (!playerOpen && !pipOpen) return;
    playerOpen = false;
    pipOpen = true;
    const osd = document.getElementById("player-osd");
    if (osd) osd.hidden = true;
    updatePipUi();
    setFocus(previousFocus || document.querySelector('.nav-tab[data-tab="' + activeTab + '"]'));
  }

  function exitPipToFullscreen() {
    if (!pipOpen) return;
    pipOpen = false;
    playerOpen = true;
    updatePipUi();
    if (playerVideoMode) showPlayerOsd();
  }

  function togglePipMode() {
    if (playerOpen) enterPipMode();
    else if (pipOpen) exitPipToFullscreen();
  }

  function cyclePipCorner() {
    if (!pipOpen) return;
    pipCornerIdx = (pipCornerIdx + 1) % PIP_CORNERS.length;
    updatePipUi();
  }

  function toggleYtPipLaunch() {
    ytLaunchInPip = !ytLaunchInPip;
    const btn = document.getElementById("yt-pip-toggle");
    if (btn) {
      btn.textContent = ytLaunchInPip ? "⧉ PiP-Start: AN" : "⧉ PiP-Start: AUS";
      btn.classList.toggle("btn-primary", ytLaunchInPip);
      btn.classList.toggle("btn-secondary", !ytLaunchInPip);
    }
  }

  function openFullscreenEmbed(embedUrl, title, startInPip) {
    previousFocus = currentFocus;
    const wantPip = Boolean(startInPip);
    playerOpen = !wantPip;
    pipOpen = wantPip;
    playerVideoMode = false;
    const overlay = document.getElementById("player-overlay");
    const frame = document.getElementById("player-frame");
    const vid = document.getElementById("player-video");
    const osd = document.getElementById("player-osd");
    document.getElementById("player-title").textContent = title || "Live Stream";
    if (osd) osd.hidden = true;
    vid.pause(); vid.src = ""; vid.hidden = true;
    frame.src = embedUrl; frame.hidden = false;
    overlay.hidden = false;
    updatePipUi();
    if (wantPip) {
      setTimeout(function () { setFocus(currentFocus || document.querySelector('.nav-tab[data-tab="' + activeTab + '"]')); }, 150);
    }
  }

  function saveVideoResume(key, title, pos, dur) {
    if (!key || !pos || pos < 5) return;
    fetch(HOST_BASE + "/api/resume", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mediaKey: key, title: title || "Video", positionSec: pos, durationSec: dur || 0 })
    }).catch(function () {});
  }

  function openFullscreenVideo(videoUrl, title, startInPip) {
    previousFocus = currentFocus;
    const wantPip = Boolean(startInPip);
    playerOpen = !wantPip;
    pipOpen = wantPip;
    playerVideoMode = true;
    activeVideoKey = title || videoUrl;
    lastResumeSentSec = 0;
    const idx = cachedPcVideos.findIndex(function (v) { return v.streamUrl === videoUrl; });
    if (idx !== -1) currentVideoIdx = idx;
    const overlay = document.getElementById("player-overlay");
    const frame = document.getElementById("player-frame");
    const vid = document.getElementById("player-video");
    document.getElementById("player-title").textContent = title || "AVOS 4K Media Player";
    frame.src = ""; frame.hidden = true;
    vid.src = videoUrl; vid.hidden = false;
    overlay.hidden = false;
    updatePipUi();
    // Restore last playback position from SQLite (for PC videos)
    if (videoUrl.indexOf("/local-video/") !== -1) {
      fetchJson(HOST_BASE + "/api/resume?key=" + encodeURIComponent(activeVideoKey), 2500)
        .then(function (d) {
          if (d.resume && d.resume.position_sec > 8) {
            const seekPos = d.resume.position_sec;
            vid.onloadedmetadata = function () {
              if (!isFinite(vid.duration) || seekPos < vid.duration - 15) {
                vid.currentTime = seekPos;
                showPlayerOsd();
              }
              vid.onloadedmetadata = null;
            };
          }
        })
        .catch(function () {});
    }
    vid.ontimeupdate = function () {
      const cur = vid.currentTime || 0;
      const dur = isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 0;
      if (videoUrl.indexOf("/local-video/") !== -1 && Math.abs(cur - lastResumeSentSec) >= 6) {
        lastResumeSentSec = cur;
        saveVideoResume(activeVideoKey, title, cur, dur);
      }
      const osd = document.getElementById("player-osd");
      if (osd && !osd.hidden) {
        const tm = document.getElementById("player-osd-time");
        const fill = document.getElementById("player-prog-fill");
        if (tm) tm.textContent = fmtSec(cur) + " / " + fmtSec(dur);
        if (fill) fill.style.width = dur > 0 ? Math.min(100, Math.round((cur / dur) * 100)) + "%" : "0%";
      }
    };
    vid.play().catch(function () {});
    if (!wantPip) showPlayerOsd();
  }

  function closeFullscreenPlayer() {
    const vid = document.getElementById("player-video");
    if (playerVideoMode && vid && activeVideoKey && vid.currentTime > 5) {
      saveVideoResume(activeVideoKey, document.getElementById("player-title").textContent, vid.currentTime, vid.duration || 0);
    }
    playerOpen = false;
    pipOpen = false;
    playerVideoMode = false;
    activeVideoKey = "";
    if (playerOsdTimer) { clearTimeout(playerOsdTimer); playerOsdTimer = null; }
    const overlay = document.getElementById("player-overlay");
    const frame = document.getElementById("player-frame");
    const osd = document.getElementById("player-osd");
    if (osd) osd.hidden = true;
    updatePipUi();
    frame.src = ""; frame.hidden = true;
    vid.ontimeupdate = null;
    vid.onloadedmetadata = null;
    vid.pause(); vid.src = ""; vid.hidden = true;
    overlay.hidden = true;
    setFocus(previousFocus || document.querySelector('.nav-tab[data-tab="' + activeTab + '"]'));
  }

  function openAmbient() {
    previousFocus = currentFocus;
    ambientOpen = true;
    overlayOpenedAt = Date.now();
    updateClock();
    document.getElementById("ambient-weather").textContent = latestWeatherText;
    document.getElementById("ambient-overlay").hidden = false;
  }

  function closeAmbient() {
    ambientOpen = false;
    document.getElementById("ambient-overlay").hidden = true;
    setFocus(previousFocus || document.querySelector('.nav-tab[data-tab="' + activeTab + '"]'));
  }

  /* ===== 4K OSINT LIVE-BOARD & AI STATUS WIDGETS ===== */
  function drawOsintRadar(flights, quakes) {
    const canvas = document.getElementById("osint-radar");
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.min(w, h) * 0.44;

    ctx.fillStyle = "#050609";
    ctx.fillRect(0, 0, w, h);

    // Radar range rings
    ctx.strokeStyle = "rgba(0, 214, 239, 0.2)";
    ctx.lineWidth = 1;
    [0.25, 0.5, 0.75, 1].forEach(function (f) {
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * f, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy);
    ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR);
    ctx.stroke();

    // Berlin center marker (52.52 N, 13.405 E)
    ctx.fillStyle = "#00D6EF";
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "600 13px Consolas, monospace";
    ctx.fillText("BERLIN (52.52°N 13.40°E)", cx + 10, cy - 8);

    // Plot flights inside Berlin box (lat 51.8..53.2, lon 12.4..14.4)
    (flights || []).forEach(function (fl) {
      if (typeof fl.lat !== "number" || typeof fl.lon !== "number") return;
      const nx = (fl.lon - 13.4) / 1.0;
      const ny = -(fl.lat - 52.5) / 0.7;
      const x = cx + nx * maxR;
      const y = cy + ny * maxR;
      if (x < 16 || x > w - 16 || y < 16 || y > h - 16) return;
      ctx.fillStyle = "#4ADE80";
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(74, 222, 128, 0.45)";
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#F5F7FA";
      ctx.font = "600 12px Consolas, monospace";
      ctx.fillText((fl.callsign || "FLT") + (fl.altM ? " " + Math.round(fl.altM / 100) * 100 + "m" : ""), x + 10, y + 4);
    });

    // Footer legend
    ctx.fillStyle = "#9EA3AD";
    ctx.font = "12px Consolas, monospace";
    ctx.fillText("LIVE FLIGHTS: " + (flights ? flights.length : 0) + "  |  GLOBAL QUAKES M2.5+: " + (quakes ? quakes.length : 0), 18, h - 16);
  }

  function loadOsintBoard() {
    fetch(HOST_BASE + "/api/osint/board", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        const meta = document.getElementById("osint-meta");
        if (meta) meta.textContent = "Update " + (d.updatedAt || "--");

        const kf = document.getElementById("osint-kpi-flights");
        const kfs = document.getElementById("osint-kpi-flights-src");
        if (kf) kf.textContent = String(d.flightsCount || 0);
        if (kfs) kfs.innerHTML = '<span class="dot ok"></span>' + (d.flightsSource || "Berlin");

        const kq = document.getElementById("osint-kpi-quakes");
        const kqs = document.getElementById("osint-kpi-quakes-src");
        if (kq) kq.textContent = String(d.quakesCount || 0);
        if (kqs) kqs.innerHTML = '<span class="dot warn"></span>' + (d.quakesSource || "Global");

        const ki = document.getElementById("osint-kpi-iss");
        const kis = document.getElementById("osint-kpi-iss-sub");
        if (d.iss) {
          if (ki) ki.textContent = d.iss.lat + "°, " + d.iss.lon + "°";
          if (kis) kis.innerHTML = '<span class="dot ok"></span>' + d.iss.altKm + " km · " + d.iss.velKmh + " km/h";
        } else if (ki) {
          ki.textContent = "Sat: " + (d.satellitesTotal || 0);
        }

        const kp = document.getElementById("osint-kpi-panel");
        const kps = document.getElementById("osint-kpi-panel-sub");
        if (kp) kp.textContent = d.panelOnline ? ("v" + d.panelVersion) : "OFFLINE";
        if (kps) kps.innerHTML = '<span class="dot ' + (d.panelOnline ? "ok" : "err") + '"></span>Uptime ' + Math.round((d.panelUptimeSec || 0) / 60) + " min";

        const aiBox = document.getElementById("osint-ai-widgets");
        if (aiBox && Array.isArray(d.aiWidgets)) {
          aiBox.innerHTML = "";
          d.aiWidgets.forEach(function (w) {
            const card = document.createElement("div");
            card.className = "ai-widget";
            const bClass = w.state === "online" ? "ok" : (w.state === "2fa" ? "lock" : "err");
            card.innerHTML =
              '<div class="ai-widget-head"><span>' + w.label + '</span><span class="api-badge ' + bClass + '">' + w.badge + "</span></div>" +
              '<div class="ai-widget-sub">' + w.path + " · " + w.detail + "</div>";
            aiBox.appendChild(card);
          });
        }

        const feed = document.getElementById("osint-feed");
        if (feed) {
          feed.innerHTML = "";
          (d.flights || []).slice(0, 4).forEach(function (fl) {
            const row = document.createElement("div");
            row.className = "api-row";
            row.innerHTML = "<span>✈ " + (fl.callsign || "FLIGHT") + " (" + (fl.country || "EU") + ')</span><span class="api-badge ok">' + (fl.altM || 0) + "m · " + (fl.velKmh || 0) + " km/h</span>";
            feed.appendChild(row);
          });
          (d.earthquakes || []).slice(0, 4).forEach(function (q) {
            const row = document.createElement("div");
            row.className = "api-row";
            row.innerHTML = "<span>🌋 M" + q.mag + " · " + String(q.place || "").slice(0, 34) + '</span><span class="api-badge lock">' + (q.time || "") + "</span>";
            feed.appendChild(row);
          });
          if (!feed.children.length) {
            feed.innerHTML = '<div class="api-row"><span>Keine Live-Einträge empfangen</span><span class="api-badge lock">IDLE</span></div>';
          }
        }

        drawOsintRadar(d.flights || [], d.earthquakes || []);
      })
      .catch(function () {});
  }

  function openOsintBoard() {
    previousFocus = currentFocus;
    osintOpen = true;
    overlayOpenedAt = Date.now();
    document.getElementById("osint-overlay").hidden = false;
    loadOsintBoard();
    if (osintTimer) clearInterval(osintTimer);
    osintTimer = setInterval(loadOsintBoard, 30000);
  }

  function closeOsintBoard() {
    osintOpen = false;
    if (osintTimer) { clearInterval(osintTimer); osintTimer = null; }
    document.getElementById("osint-overlay").hidden = true;
    setFocus(previousFocus || document.querySelector('.nav-tab[data-tab="' + activeTab + '"]'));
  }

  /* ===== AVOS WALLPAPER ENGINE (ANIMATED SCENES + 4K PC PHOTOS + VIDEO LOOP) ===== */
  function stopWallpaperMedia() {
    if (wpRaf) { cancelAnimationFrame(wpRaf); wpRaf = null; }
    if (wpPhotoTimer) { clearInterval(wpPhotoTimer); wpPhotoTimer = null; }
    const vid = document.getElementById("wp-video");
    if (vid) { vid.pause(); vid.src = ""; vid.hidden = true; }
    const pa = document.getElementById("wp-photo-a");
    const pb = document.getElementById("wp-photo-b");
    if (pa) { pa.classList.remove("visible"); pa.style.backgroundImage = ""; }
    if (pb) { pb.classList.remove("visible"); pb.style.backgroundImage = ""; }
  }

  function showNextWallpaperPhoto() {
    if (!cachedPcPhotos.length) return;
    const item = cachedPcPhotos[wpPhotoIdx % cachedPcPhotos.length];
    wpPhotoIdx = (wpPhotoIdx + 1) % cachedPcPhotos.length;
    const pa = document.getElementById("wp-photo-a");
    const pb = document.getElementById("wp-photo-b");
    const showEl = wpPhotoToggle ? pb : pa;
    const hideEl = wpPhotoToggle ? pa : pb;
    wpPhotoToggle = !wpPhotoToggle;
    if (showEl) {
      showEl.classList.remove("visible");
      showEl.style.backgroundImage = 'url("' + item.url + '")';
      void showEl.offsetWidth;
      showEl.classList.add("visible");
    }
    if (hideEl) hideEl.classList.remove("visible");
    const sc = document.getElementById("wp-hud-scene");
    if (sc) sc.textContent = "4K FOTO-WALLPAPER (" + wpPhotoIdx + "/" + cachedPcPhotos.length + ") · " + item.name;
  }

  function startWallpaperVideo(startIdx) {
    const vid = document.getElementById("wp-video");
    const sc = document.getElementById("wp-hud-scene");
    fetch(HOST_BASE + "/api/videos", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        cachedPcVideos = d.videos || [];
        if (!cachedPcVideos.length) {
          if (sc) sc.textContent = "VIDEO-WALLPAPER · Kein Video im Ordner gefunden (◄/► Szene wechseln)";
          return;
        }
        wpVideoIdx = (startIdx || 0) % cachedPcVideos.length;
        const item = cachedPcVideos[wpVideoIdx];
        if (vid) {
          vid.hidden = false;
          vid.muted = true;
          vid.loop = true;
          vid.src = item.streamUrl;
          vid.play().catch(function () {});
        }
        if (sc) sc.textContent = "VIDEO-WALLPAPER (" + (wpVideoIdx + 1) + "/" + cachedPcVideos.length + ") · " + item.name;
      })
      .catch(function () {});
  }

  function initWpParticles(w, h) {
    wpMatrixDrops = [];
    const cols = Math.floor(w / 22);
    for (let i = 0; i < cols; i++) wpMatrixDrops.push(Math.random() * (h / 22));
    wpStars = [];
    for (let s = 0; s < 160; s++) {
      wpStars.push({ x: (Math.random() - 0.5) * w, y: (Math.random() - 0.5) * h, z: Math.random() * w + 1 });
    }
  }

  function wpRenderFrame(ts) {
    if (!wallpaperOpen) return;
    wpRaf = requestAnimationFrame(wpRenderFrame);
    if (wpPaused) return;
    const now = ts || Date.now();
    if (now - wpLastFrame < 32) return; // 30fps TV-optimized pacing (~50% lower CPU on Tizen 5.5)
    wpLastFrame = now;
    const canvas = document.getElementById("wp-canvas");
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const scene = WP_SCENES[wpSceneIdx];
    wpTick += 0.016;

    if (scene === "aurora") {
      ctx.fillStyle = "#050508";
      ctx.fillRect(0, 0, w, h);
      const colors = ["rgba(0,214,239,0.22)", "rgba(21,157,255,0.20)", "rgba(130,127,242,0.19)", "rgba(189,64,233,0.16)"];
      for (let b = 0; b < 4; b++) {
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 28) {
          const y = h * (0.34 + b * 0.1) + Math.sin(x * 0.004 + wpTick * (0.9 + b * 0.25) + b * 1.6) * 75 + Math.cos(x * 0.008 - wpTick * 0.6) * 35;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = colors[b];
        ctx.fill();
      }
      ctx.fillStyle = "rgba(245,247,250,0.45)";
      for (let p = 0; p < 36; p++) {
        const px = ((p * 97 + wpTick * 18) % w);
        const py = ((p * 53 + Math.sin(wpTick + p) * 28 + h) % h);
        ctx.fillRect(px, py, 2.2, 2.2);
      }
    } else if (scene === "matrix") {
      ctx.fillStyle = "rgba(5, 5, 8, 0.11)";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#00D6EF";
      ctx.font = "600 18px Consolas, monospace";
      const chars = "AVOS0179XZ#<>+";
      for (let i = 0; i < wpMatrixDrops.length; i++) {
        const ch = chars.charAt(Math.floor(Math.random() * chars.length));
        ctx.fillStyle = (i % 5 === 0) ? "#BD40E9" : "#00D6EF";
        ctx.fillText(ch, i * 22, wpMatrixDrops[i] * 22);
        if (wpMatrixDrops[i] * 22 > h && Math.random() > 0.96) wpMatrixDrops[i] = 0;
        wpMatrixDrops[i] += 0.65;
      }
    } else if (scene === "starfield") {
      ctx.fillStyle = "rgba(4, 5, 10, 0.32)";
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      for (let s = 0; s < wpStars.length; s++) {
        const st = wpStars[s];
        st.z -= 6.5;
        if (st.z <= 1) {
          st.x = (Math.random() - 0.5) * w;
          st.y = (Math.random() - 0.5) * h;
          st.z = w;
        }
        const sx = cx + (st.x / st.z) * w * 0.5;
        const sy = cy + (st.y / st.z) * h * 0.5;
        const r = Math.max(0.8, (1 - st.z / w) * 3.8);
        ctx.fillStyle = (s % 4 === 0) ? "#00D6EF" : "#F5F7FA";
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (scene === "synthwave") {
      ctx.fillStyle = "#070512";
      ctx.fillRect(0, 0, w, h);
      const horizon = h * 0.54;
      const grad = ctx.createRadialGradient(w / 2, horizon - 30, 15, w / 2, horizon - 30, 175);
      grad.addColorStop(0, "#00D6EF");
      grad.addColorStop(0.5, "#827FF2");
      grad.addColorStop(1, "rgba(189,64,233,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(w / 2, horizon - 20, 175, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#050508";
      ctx.fillRect(0, horizon, w, h - horizon);
      ctx.strokeStyle = "rgba(0, 214, 239, 0.45)";
      ctx.lineWidth = 1.5;
      for (let gx = -12; gx <= 12; gx++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + gx * 36, horizon);
        ctx.lineTo(w / 2 + gx * 220, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < 12; gy++) {
        const prog = ((gy + (wpTick * 2.4) % 1) / 12);
        const y = horizon + prog * prog * (h - horizon);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }
  }

  function setWallpaperScene(sceneName, photoStartIdx) {
    const idx = WP_SCENES.indexOf(sceneName);
    wpSceneIdx = idx !== -1 ? idx : 0;
    const activeScene = WP_SCENES[wpSceneIdx];
    stopWallpaperMedia();
    wpPaused = false;

    const canvas = document.getElementById("wp-canvas");
    const sc = document.getElementById("wp-hud-scene");
    if (sc) sc.textContent = "AVOS WALLPAPER ENGINE · " + (WP_LABELS[activeScene] || activeScene.toUpperCase());

    if (activeScene === "photos") {
      if (canvas) canvas.hidden = true;
      fetch(HOST_BASE + "/api/photos", { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          cachedPcPhotos = d.photos || [];
          const intervalMs = Math.max(4000, (d.intervalSec || 10) * 1000);
          if (!cachedPcPhotos.length) {
            if (sc) sc.textContent = "Keine Bilder im Ordner (" + (d.userDir || "Pictures") + ") — ◄/► Szene wechseln";
            return;
          }
          wpPhotoIdx = (photoStartIdx || 0) % cachedPcPhotos.length;
          showNextWallpaperPhoto();
          wpPhotoTimer = setInterval(function () { if (!wpPaused) showNextWallpaperPhoto(); }, intervalMs);
        })
        .catch(function () {
          if (sc) sc.textContent = "PC-Hub offline — ◄/► animierte Szene wählen";
        });
    } else if (activeScene === "video") {
      if (canvas) canvas.hidden = true;
      startWallpaperVideo(0);
    } else {
      if (canvas) {
        canvas.hidden = false;
        initWpParticles(canvas.width, canvas.height);
      }
      wpRenderFrame();
    }
  }

  function applyPersistentBgWallpaper(sceneName) {
    savedBgWallpaper = sceneName || "aurora";
    saveVal("avos_tv_bg_wp", savedBgWallpaper);
    if (bgWpRaf) { cancelAnimationFrame(bgWpRaf); bgWpRaf = null; }
    const bgCanvas = document.getElementById("bg-wp-canvas");
    const bgPhoto = document.getElementById("bg-wp-photo");
    if (bgCanvas) bgCanvas.hidden = true;
    if (bgPhoto) { bgPhoto.hidden = true; bgPhoto.style.backgroundImage = ""; }

    if (savedBgWallpaper === "aurora") return; // Default crisp CSS aurora orbs

    if (savedBgWallpaper === "photos") {
      if (cachedPcPhotos.length && bgPhoto) {
        const chosen = cachedPcPhotos[Math.max(0, (wpPhotoIdx - 1 + cachedPcPhotos.length) % cachedPcPhotos.length)];
        bgPhoto.style.backgroundImage = 'url("' + chosen.url + '")';
        bgPhoto.hidden = false;
      } else {
        fetchJson(HOST_BASE + "/api/photos", 3500).then(function (d) {
          if (d.photos && d.photos.length && bgPhoto) {
            cachedPcPhotos = d.photos;
            bgPhoto.style.backgroundImage = 'url("' + d.photos[0].url + '")';
            bgPhoto.hidden = false;
          }
        }).catch(function () {});
      }
      return;
    }

    if (bgCanvas && (savedBgWallpaper === "matrix" || savedBgWallpaper === "starfield" || savedBgWallpaper === "synthwave")) {
      bgCanvas.hidden = false;
      bgWpDrops = [];
      const cols = Math.floor(bgCanvas.width / 24);
      for (let i = 0; i < cols; i++) bgWpDrops.push(Math.random() * (bgCanvas.height / 24));
      bgWpStars = [];
      for (let s = 0; s < 90; s++) {
        bgWpStars.push({ x: (Math.random() - 0.5) * bgCanvas.width, y: (Math.random() - 0.5) * bgCanvas.height, z: Math.random() * bgCanvas.width + 1 });
      }
      function drawBgFrame(ts) {
        if (savedBgWallpaper !== "matrix" && savedBgWallpaper !== "starfield" && savedBgWallpaper !== "synthwave") return;
        bgWpRaf = requestAnimationFrame(drawBgFrame);
        if (playerOpen || wallpaperOpen) return;
        const now = ts || Date.now();
        if (now - bgWpLastFrame < 50) return; // 20fps low-CPU live backdrop
        bgWpLastFrame = now;
        const ctx = bgCanvas.getContext("2d");
        const w = bgCanvas.width, h = bgCanvas.height;
        bgWpTick += 0.02;
        if (savedBgWallpaper === "matrix") {
          ctx.fillStyle = "rgba(5, 5, 8, 0.14)";
          ctx.fillRect(0, 0, w, h);
          ctx.font = "600 16px Consolas, monospace";
          const chars = "AVOS0179XZ#<>+";
          for (let i = 0; i < bgWpDrops.length; i++) {
            ctx.fillStyle = (i % 5 === 0) ? "#BD40E9" : "#00D6EF";
            ctx.fillText(chars.charAt(Math.floor(Math.random() * chars.length)), i * 24, bgWpDrops[i] * 24);
            if (bgWpDrops[i] * 24 > h && Math.random() > 0.96) bgWpDrops[i] = 0;
            bgWpDrops[i] += 0.6;
          }
        } else if (savedBgWallpaper === "starfield") {
          ctx.fillStyle = "rgba(4, 5, 10, 0.35)";
          ctx.fillRect(0, 0, w, h);
          const cx = w / 2, cy = h / 2;
          for (let s = 0; s < bgWpStars.length; s++) {
            const st = bgWpStars[s];
            st.z -= 4.5;
            if (st.z <= 1) { st.x = (Math.random() - 0.5) * w; st.y = (Math.random() - 0.5) * h; st.z = w; }
            const sx = cx + (st.x / st.z) * w * 0.5;
            const sy = cy + (st.y / st.z) * h * 0.5;
            ctx.fillStyle = (s % 4 === 0) ? "#00D6EF" : "#F5F7FA";
            ctx.fillRect(sx, sy, 2.2, 2.2);
          }
        } else if (savedBgWallpaper === "synthwave") {
          ctx.fillStyle = "#070512";
          ctx.fillRect(0, 0, w, h);
          const horizon = h * 0.56;
          ctx.strokeStyle = "rgba(0, 214, 239, 0.42)";
          ctx.lineWidth = 1.2;
          for (let gx = -10; gx <= 10; gx++) {
            ctx.beginPath(); ctx.moveTo(w / 2 + gx * 32, horizon); ctx.lineTo(w / 2 + gx * 190, h); ctx.stroke();
          }
          for (let gy = 0; gy < 10; gy++) {
            const prog = ((gy + (bgWpTick * 1.8) % 1) / 10);
            const y = horizon + prog * prog * (h - horizon);
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
          }
        }
      }
      drawBgFrame();
    }
  }

  function openWallpaperEngine(sceneName, photoStartIdx) {
    previousFocus = currentFocus;
    if (ambientOpen) closeAmbient();
    if (osintOpen) closeOsintBoard();
    wallpaperOpen = true;
    overlayOpenedAt = Date.now();
    updateClock();
    document.getElementById("wp-hud").hidden = !wpHudVisible;
    document.getElementById("wallpaper-overlay").hidden = false;
    setWallpaperScene(sceneName || savedBgWallpaper || "aurora", photoStartIdx || 0);
  }

  function closeWallpaperEngine() {
    wallpaperOpen = false;
    stopWallpaperMedia();
    document.getElementById("wallpaper-overlay").hidden = true;
    setFocus(previousFocus || document.querySelector('.nav-tab[data-tab="' + activeTab + '"]'));
  }

  /* ===== AVOS RETRO GAMING HUB (MULTI-CORE EMULATORJS + BUILT-IN ARCADE) ===== */
  function loadRetroRoms() {
    const coresEl = document.getElementById("retro-cores");
    const listEl = document.getElementById("retro-rom-list");
    const dirEl = document.getElementById("retro-dir-hint");
    const headEl = document.getElementById("retro-roms-head");

    fetch(HOST_BASE + "/api/retro/roms", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        const cores = d.cores || [];
        const roms = d.roms || [];
        if (dirEl) dirEl.textContent = "ROM-Ordner: " + (d.effectiveDir || "roms") + " (änderbar in remote.html)";
        if (headEl) headEl.textContent = "Deine lokalen ROMs (" + roms.length + " gefunden)";

        if (coresEl) {
          coresEl.innerHTML = "";
          cores.forEach(function (c) {
            const cnt = roms.filter(function (x) { return x.core === c.id; }).length;
            const chip = document.createElement("div");
            chip.className = "retro-core-chip";
            chip.innerHTML = "<span>" + c.name + '</span><span class="api-badge ' + (cnt > 0 ? "ok" : "lock") + '">' + (cnt > 0 ? cnt + " ROM" : c.id.toUpperCase()) + "</span>";
            coresEl.appendChild(chip);
          });
        }

        if (listEl) {
          listEl.innerHTML = "";
          if (!roms.length) {
            listEl.innerHTML =
              '<div class="news-item"><div class="news-meta">KEINE ROM-DATEIEN IM ORDNER</div>' +
              '<div class="news-title">Lege deine eigenen .nes / .sfc / .gba / .gb / .md / .n64 / .chd Dateien in deinen ROM-Ordner (einstellbar unter http://localhost:8095/remote.html) – oder starte oben direkt AVOS Tetris, Snake oder Breakout!</div></div>';
            return;
          }
          roms.slice(0, 8).forEach(function (rom, idx) {
            const btn = document.createElement("button");
            btn.className = "video-item focusable";
            btn.dataset.row = String(1 + idx);
            btn.dataset.col = "0";
            btn.dataset.action = "play-embed";
            btn.dataset.embed = rom.launchUrl;
            btn.dataset.title = "🎮 " + rom.title + " (" + rom.core.toUpperCase() + ")";
            btn.innerHTML = "<span>🎮 [" + rom.core.toUpperCase() + "] " + rom.title + '</span><span class="mono" style="color:#9EA3AD">' + rom.sizeKB + " KB</span>";
            listEl.appendChild(btn);
          });
        }
      })
      .catch(function () {
        if (listEl) listEl.innerHTML = '<div class="news-item"><div class="news-title">AVOS PC-Hub offline — AVOS Tetris, Snake &amp; Breakout oben laufen trotzdem sofort!</div></div>';
      });
  }

  function openRetroHub() {
    previousFocus = currentFocus;
    if (ambientOpen) closeAmbient();
    if (osintOpen) closeOsintBoard();
    if (wallpaperOpen) closeWallpaperEngine();
    retroOpen = true;
    document.getElementById("retro-overlay").hidden = false;
    loadRetroRoms();
    const firstBtn = document.querySelector("#retro-overlay .focusable");
    if (firstBtn) setFocus(firstBtn);
  }

  function closeRetroHub() {
    retroOpen = false;
    document.getElementById("retro-overlay").hidden = true;
    setFocus(previousFocus || document.querySelector('.nav-tab[data-tab="' + activeTab + '"]'));
  }

  /* ===== BUILT-IN AVOS ARCADE (NEON TETRIS, CYBER SNAKE, AVOS BREAKOUT) ===== */
  function updateArcadeScore(score) {
    const key = "avos_hi_" + arcadeGame;
    const prev = parseInt(getSaved(key, "0"), 10) || 0;
    const hi = Math.max(prev, score);
    if (hi > prev) saveVal(key, String(hi));
    const el = document.getElementById("arcade-score");
    if (el) el.textContent = "Score: " + score + " · Best: " + hi;
  }

  function startArcade(game) {
    if (arcadeTimer) { clearInterval(arcadeTimer); arcadeTimer = null; }
    arcadeGame = game || "tetris";
    arcadeOpen = true;
    document.getElementById("arcade-overlay").hidden = false;
    const titleEl = document.getElementById("arcade-title");
    const hintEl = document.getElementById("arcade-hint");
    const canvas = document.getElementById("arcade-canvas");
    const ctx = canvas.getContext("2d");

    if (arcadeGame === "snake") {
      if (titleEl) titleEl.textContent = "🐍 AVOS Cyber-Snake";
      if (hintEl) hintEl.textContent = "◄/►/▲/▼ Steuern · OK Neustart · Zurück Beenden";
      const cols = 30, rows = 23, sz = 24;
      const st = {
        snake: [{ x: 12, y: 11 }, { x: 11, y: 11 }, { x: 10, y: 11 }],
        dir: { x: 1, y: 0 }, nextDir: { x: 1, y: 0 },
        food: { x: 20, y: 11 }, score: 0, over: false
      };
      arcadeState = st;
      updateArcadeScore(0);
      arcadeTimer = setInterval(function () {
        if (!st.over) {
          st.dir = st.nextDir;
          const head = { x: (st.snake[0].x + st.dir.x + cols) % cols, y: (st.snake[0].y + st.dir.y + rows) % rows };
          if (st.snake.some(function (s) { return s.x === head.x && s.y === head.y; })) {
            st.over = true;
          } else {
            st.snake.unshift(head);
            if (head.x === st.food.x && head.y === st.food.y) {
              st.score += 10;
              updateArcadeScore(st.score);
              st.food = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
            } else {
              st.snake.pop();
            }
          }
        }
        ctx.fillStyle = "#08090D"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#BD40E9";
        ctx.fillRect(st.food.x * sz + 22, st.food.y * sz + 14, sz - 4, sz - 4);
        st.snake.forEach(function (s, i) {
          ctx.fillStyle = i === 0 ? "#00D6EF" : "#159DFF";
          ctx.fillRect(s.x * sz + 21, s.y * sz + 13, sz - 2, sz - 2);
        });
        if (st.over) {
          ctx.fillStyle = "#F5F7FA"; ctx.font = "700 32px Segoe UI, sans-serif";
          ctx.fillText("GAME OVER · OK = NEUSTART", 170, 290);
        }
      }, 115);
    } else if (arcadeGame === "breakout") {
      if (titleEl) titleEl.textContent = "🏓 AVOS Neon-Breakout";
      if (hintEl) hintEl.textContent = "◄/► Schläger bewegen · OK Neustart · Zurück Beenden";
      const bricks = [];
      const bColors = ["#BD40E9", "#827FF2", "#159DFF", "#00D6EF", "#4ADE80"];
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 10; c++) {
          bricks.push({ x: 30 + c * 70, y: 46 + r * 28, w: 62, h: 20, alive: true, color: bColors[r] });
        }
      }
      const st = { px: 320, pw: 120, bx: 380, by: 460, vx: 4.6, vy: -5.0, score: 0, over: false };
      arcadeState = st;
      updateArcadeScore(0);
      arcadeTimer = setInterval(function () {
        if (!st.over) {
          st.bx += st.vx; st.by += st.vy;
          if (st.bx < 10 || st.bx > canvas.width - 10) st.vx = -st.vx;
          if (st.by < 10) st.vy = -st.vy;
          if (st.by > 522 && st.by < 540 && st.bx >= st.px && st.bx <= st.px + st.pw) {
            st.vy = -Math.abs(st.vy);
            st.vx = ((st.bx - (st.px + st.pw / 2)) / (st.pw / 2)) * 6.5;
          }
          bricks.forEach(function (b) {
            if (b.alive && st.bx > b.x && st.bx < b.x + b.w && st.by > b.y && st.by < b.y + b.h) {
              b.alive = false; st.vy = -st.vy; st.score += 20; updateArcadeScore(st.score);
            }
          });
          if (st.by > canvas.height) st.over = true;
        }
        ctx.fillStyle = "#08090D"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        bricks.forEach(function (b) { if (b.alive) { ctx.fillStyle = b.color; ctx.fillRect(b.x, b.y, b.w, b.h); } });
        ctx.fillStyle = "#00D6EF"; ctx.fillRect(st.px, 530, st.pw, 14);
        ctx.fillStyle = "#F5F7FA"; ctx.beginPath(); ctx.arc(st.bx, st.by, 8, 0, Math.PI * 2); ctx.fill();
        if (st.over) {
          ctx.fillStyle = "#F5F7FA"; ctx.font = "700 32px Segoe UI, sans-serif";
          ctx.fillText("GAME OVER · OK = NEUSTART", 170, 320);
        }
      }, 22);
    } else {
      if (titleEl) titleEl.textContent = "🧱 AVOS Neon-Tetris";
      if (hintEl) hintEl.textContent = "◄/► Bewegen · ▲ Drehen · ▼ Fallen · OK Neustart · Zurück Beenden";
      const cols = 10, rows = 20, sz = 27, ox = 245, oy = 18;
      const shapes = [
        { m: [[1,1,1,1]], c: "#00D6EF" },
        { m: [[1,1],[1,1]], c: "#FACC15" },
        { m: [[0,1,0],[1,1,1]], c: "#BD40E9" },
        { m: [[1,0,0],[1,1,1]], c: "#159DFF" },
        { m: [[0,0,1],[1,1,1]], c: "#4ADE80" },
        { m: [[0,1,1],[1,1,0]], c: "#FB7185" },
        { m: [[1,1,0],[0,1,1]], c: "#827FF2" }
      ];
      const board = [];
      for (let r = 0; r < rows; r++) board.push(new Array(cols).fill(null));
      function spawn() {
        const s = shapes[Math.floor(Math.random() * shapes.length)];
        return { m: s.m.map(function (row) { return row.slice(); }), c: s.c, x: 3, y: 0 };
      }
      function collides(p, dx, dy, mat) {
        const m = mat || p.m;
        for (let r = 0; r < m.length; r++) {
          for (let c = 0; c < m[r].length; c++) {
            if (!m[r][c]) continue;
            const nx = p.x + c + dx, ny = p.y + r + dy;
            if (nx < 0 || nx >= cols || ny >= rows) return true;
            if (ny >= 0 && board[ny][nx]) return true;
          }
        }
        return false;
      }
      const st = { board: board, cur: spawn(), score: 0, over: false, collides: collides, spawn: spawn };
      arcadeState = st;
      updateArcadeScore(0);
      function drawTetris() {
        ctx.fillStyle = "#08090D"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = "#26272C"; ctx.strokeRect(ox - 2, oy - 2, cols * sz + 4, rows * sz + 4);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (board[r][c]) {
              ctx.fillStyle = board[r][c];
              ctx.fillRect(ox + c * sz + 1, oy + r * sz + 1, sz - 2, sz - 2);
            }
          }
        }
        if (!st.over) {
          ctx.fillStyle = st.cur.c;
          st.cur.m.forEach(function (row, r) {
            row.forEach(function (v, c) {
              if (v) ctx.fillRect(ox + (st.cur.x + c) * sz + 1, oy + (st.cur.y + r) * sz + 1, sz - 2, sz - 2);
            });
          });
        } else {
          ctx.fillStyle = "#F5F7FA"; ctx.font = "700 28px Segoe UI, sans-serif";
          ctx.fillText("GAME OVER · OK = NEUSTART", 190, 290);
        }
      }
      st.draw = drawTetris;
      drawTetris();
      arcadeTimer = setInterval(function () {
        if (st.over) return;
        if (!collides(st.cur, 0, 1)) {
          st.cur.y++;
        } else {
          st.cur.m.forEach(function (row, r) {
            row.forEach(function (v, c) {
              if (v && st.cur.y + r >= 0) board[st.cur.y + r][st.cur.x + c] = st.cur.c;
            });
          });
          for (let r = rows - 1; r >= 0; r--) {
            if (board[r].every(function (cell) { return cell !== null; })) {
              board.splice(r, 1);
              board.unshift(new Array(cols).fill(null));
              st.score += 100;
              updateArcadeScore(st.score);
              r++;
            }
          }
          st.cur = spawn();
          if (collides(st.cur, 0, 0)) st.over = true;
        }
        drawTetris();
      }, 420);
    }
  }

  function closeArcade() {
    arcadeOpen = false;
    if (arcadeTimer) { clearInterval(arcadeTimer); arcadeTimer = null; }
    document.getElementById("arcade-overlay").hidden = true;
    if (retroOpen) {
      const firstBtn = document.querySelector("#retro-overlay .focusable");
      if (firstBtn) setFocus(firstBtn);
    }
  }

  /* ===== AVOS v2.0.0: SLEEP TIMER, SYNCHRONIZED FAVORITES & TELEMETRY ===== */
  function updatePerfTelemetry() {
    const el = document.getElementById("sys-perf");
    if (!el) return;
    el.textContent = "Boot " + bootMs + "ms · Cache OK · SSE " + (sseLive ? "Live" : "Idle");
  }

  function refreshSleepUi() {
    const pill = document.getElementById("sleep-pill");
    const btn = document.getElementById("sleep-btn");
    if (!sleepEndTs) {
      if (pill) pill.hidden = true;
      if (btn) btn.textContent = "⏱ Sleep: Aus";
      return;
    }
    const remMin = Math.max(1, Math.ceil((sleepEndTs - Date.now()) / 60000));
    if (pill) { pill.hidden = false; pill.textContent = "⏱ " + remMin + "m"; }
    if (btn) btn.textContent = "⏱ Sleep: " + remMin + "m";
  }

  function setSleepTimer(minutes) {
    if (sleepInterval) { clearInterval(sleepInterval); sleepInterval = null; }
    if (!minutes || minutes <= 0) {
      sleepEndTs = 0;
      refreshSleepUi();
      return;
    }
    sleepEndTs = Date.now() + minutes * 60000;
    refreshSleepUi();
    sleepInterval = setInterval(function () {
      if (!sleepEndTs) return;
      if (Date.now() >= sleepEndTs) {
        sleepEndTs = 0;
        clearInterval(sleepInterval);
        sleepInterval = null;
        refreshSleepUi();
        // Cleanly stop all media & enter quiet dark night mode
        if (playerOpen) closeFullscreenPlayer();
        if (wallpaperOpen) closeWallpaperEngine();
        if (osintOpen) closeOsintBoard();
        if (arcadeOpen) closeArcade();
        if (retroOpen) closeRetroHub();
        if (favsOpen) closeFavorites();
        const audio = document.getElementById("radio-audio");
        if (activeRadioUrl && audio && !audio.paused) toggleRadio(activeRadioUrl, "", null);
        applyNight(true);
        openAmbient();
      } else {
        refreshSleepUi();
      }
    }, 15000);
  }

  function cycleSleepTimer() {
    const remMin = sleepEndTs ? Math.ceil((sleepEndTs - Date.now()) / 60000) : 0;
    let next = SLEEP_STEPS[1];
    for (let i = 0; i < SLEEP_STEPS.length; i++) {
      if (SLEEP_STEPS[i] > remMin + 1) { next = SLEEP_STEPS[i]; break; }
      if (i === SLEEP_STEPS.length - 1) next = 0;
    }
    setSleepTimer(next);
  }

  function renderFavoritesGrid(list) {
    const grid = document.getElementById("favs-grid");
    if (!grid) return;
    grid.innerHTML = "";
    (list || []).slice(0, 9).forEach(function (fav, idx) {
      const btn = document.createElement("button");
      btn.className = "tile focusable";
      btn.dataset.row = String(Math.floor(idx / 3));
      btn.dataset.col = String(idx % 3);
      btn.dataset.action = "run-favorite";
      btn.dataset.favIdx = String(idx);
      btn.innerHTML =
        '<div class="tile-head"><span class="tile-tag">★ ' + escHtml(fav.tag || fav.type || "FAV") + '</span><span class="status-chip ok"><span class="dot ok"></span>Sync</span></div>' +
        '<div class="tile-title">' + escHtml(fav.title) + '</div>' +
        '<div class="tile-desc mono">' + escHtml(String(fav.target || "").slice(0, 56)) + "</div>";
      grid.appendChild(btn);
    });
  }

  function loadFavorites() {
    try {
      const c = JSON.parse(localStorage.getItem("avos_cache_favs") || "null");
      if (Array.isArray(c) && c.length) {
        cachedFavorites = c;
        if (favsOpen) renderFavoritesGrid(cachedFavorites);
      }
    } catch (_) {}
    fetchJson(HOST_BASE + "/api/favorites", 4000)
      .then(function (d) {
        if (Array.isArray(d.favorites)) {
          cachedFavorites = d.favorites;
          try { localStorage.setItem("avos_cache_favs", JSON.stringify(cachedFavorites)); } catch (_) {}
          if (favsOpen) renderFavoritesGrid(cachedFavorites);
        }
      })
      .catch(function () {});
  }

  function openFavorites() {
    previousFocus = currentFocus;
    favsOpen = true;
    document.getElementById("favs-overlay").hidden = false;
    renderFavoritesGrid(cachedFavorites);
    loadFavorites();
    const first = document.querySelector("#favs-overlay .focusable");
    if (first) setFocus(first);
  }

  function closeFavorites() {
    favsOpen = false;
    document.getElementById("favs-overlay").hidden = true;
    setFocus(previousFocus || document.querySelector('.nav-tab[data-tab="' + activeTab + '"]'));
  }

  function runFavorite(idx) {
    const fav = cachedFavorites[idx];
    if (!fav) return;
    closeFavorites();
    if (fav.type === "tizentube") launchTizenTube(fav.target);
    else if (fav.type === "radio") toggleRadio(fav.target, fav.title, null);
    else if (fav.type === "embed") openFullscreenEmbed(fav.target, fav.title);
    else if (fav.target) window.location.href = fav.target;
  }

  function openModal(title, body, isSearch) {
    previousFocus = currentFocus;
    modalOpen = true;
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-body").textContent = body;
    const inp = document.getElementById("search-input");
    const go = document.getElementById("search-go");
    inp.hidden = !isSearch;
    go.hidden = !isSearch;
    document.getElementById("avos-modal").hidden = false;
    if (isSearch) {
      inp.value = "";
      setTimeout(function () { inp.focus(); }, 60);
      setFocus(go);
    } else {
      setFocus(document.getElementById("modal-close"));
    }
  }

  function closeModal() {
    modalOpen = false;
    document.getElementById("avos-modal").hidden = true;
    setFocus(previousFocus || document.querySelector('.nav-tab[data-tab="' + activeTab + '"]'));
  }

  function compareSemver(a, b) {
    const pa = String(a || "0.0.0").split(".").map(function (n) { return parseInt(n, 10) || 0; });
    const pb = String(b || "0.0.0").split(".").map(function (n) { return parseInt(n, 10) || 0; });
    for (let i = 0; i < 3; i++) {
      if ((pa[i] || 0) > (pb[i] || 0)) return 1;
      if ((pa[i] || 0) < (pb[i] || 0)) return -1;
    }
    return 0;
  }

  function isMediaBusy() {
    if (playerOpen || pipOpen || osintOpen || wallpaperOpen || retroOpen || arcadeOpen) return true;
    const audio = document.getElementById("radio-audio");
    if (activeRadioUrl && audio && !audio.paused) return true;
    return false;
  }

  function isUserBusy() {
    if (isMediaBusy()) return true;
    if (modalOpen) return true;
    if (Date.now() - lastUserActivity < 15000) return true;
    return false;
  }

  function buildTargetUpdateUrl(sha, ts) {
    if (sha && window.location.href.indexOf("127.0.0.1:8081/module/") !== -1) {
      return "http://127.0.0.1:8081/module/" + encodeURIComponent("gh/AXOMAT1C/avos-tv@" + sha) + "/index.html";
    }
    return window.location.href.split("?")[0] + "?v=" + (sha || ts);
  }

  function refreshSilentUpdateUi(statusOverride) {
    const pill = document.getElementById("version-pill");
    const st = document.getElementById("sys-update-status");
    const autoBtn = document.getElementById("silent-auto-btn");
    if (autoBtn) autoBtn.textContent = silentAutoUpdate ? t("silent_on") : t("silent_off");

    if (pill) {
      pill.classList.remove("update-ready", "update-syncing");
      if (stagedUpdate) {
        pill.classList.add("update-ready");
        pill.textContent = "v" + APP_VERSION + " · ↑ v" + stagedUpdate.version;
      } else if (silentCheckInFlight) {
        pill.classList.add("update-syncing");
        pill.textContent = "v" + APP_VERSION + " · ↻";
      } else {
        pill.textContent = "v" + APP_VERSION;
      }
    }

    if (st) {
      if (statusOverride) {
        st.textContent = statusOverride;
      } else if (stagedUpdate) {
        st.textContent = t("silent_queued").replace("{ver}", stagedUpdate.version);
      } else {
        st.textContent = silentAutoUpdate ? t("silent_active") : t("silent_disabled");
      }
    }
  }

  function applyStagedUpdateNow() {
    if (!stagedUpdate || isMediaBusy()) return;
    const target = stagedUpdate;
    refreshSilentUpdateUi(t("silent_applying").replace("{ver}", target.version));
    saveVal("avos_resume_tab", activeTab);
    saveVal("avos_last_sha", target.sha || "");
    setTimeout(function () {
      window.location.replace(target.targetUrl);
    }, 250);
  }

  function maybeApplyStagedUpdate() {
    if (!stagedUpdate || !silentAutoUpdate) return;
    if (isUserBusy()) return;
    applyStagedUpdateNow();
  }

  function checkSilentUpdate(isManual) {
    if (silentCheckInFlight) return;

    // If user manually clicks update while a newer version is already pre-staged:
    if (isManual && stagedUpdate) {
      if (!isMediaBusy()) {
        applyStagedUpdateNow();
      } else {
        refreshSilentUpdateUi(t("silent_queued").replace("{ver}", stagedUpdate.version));
      }
      return;
    }

    silentCheckInFlight = true;
    refreshSilentUpdateUi(t("silent_checking"));
    const ts = Date.now();

    Promise.all([
      fetch("https://api.github.com/repos/AXOMAT1C/avos-tv/commits/main?t=" + ts, { cache: "no-store" }).then(function (r) { return r.json(); }),
      fetch("https://raw.githubusercontent.com/AXOMAT1C/avos-tv/main/package.json?t=" + ts, { cache: "no-store" }).then(function (r) { return r.json(); })
    ])
      .then(function (res) {
        const commit = res[0] || {};
        const pkg = res[1] || {};
        const sha = commit.sha ? commit.sha.slice(0, 7) : "";
        const remoteVer = pkg.version || APP_VERSION;
        const isNewerVer = compareSemver(remoteVer, APP_VERSION) > 0;
        const alreadyOnSha = sha && window.location.href.indexOf(sha) !== -1;
        const shouldStage = isNewerVer || (isManual && sha && !alreadyOnSha && getSaved("avos_last_sha", "") !== sha);

        if (!shouldStage) {
          silentCheckInFlight = false;
          if (sha) saveVal("avos_last_sha", sha);
          refreshSilentUpdateUi(t("silent_uptodate").replace("{ver}", APP_VERSION) + (sha ? " · " + sha : ""));
          return;
        }

        // Silently purge CDN and pre-download the exact new bundle into browser/TizenBrew cache
        refreshSilentUpdateUi(t("silent_preloading").replace("{ver}", remoteVer));
        ["package.json", "index.html"].forEach(function (f) {
          fetch("https://purge.jsdelivr.net/gh/AXOMAT1C/avos-tv/" + f, { cache: "no-store" }).catch(function () {});
          fetch("https://purge.jsdelivr.net/gh/AXOMAT1C/avos-tv@main/" + f, { cache: "no-store" }).catch(function () {});
        });

        const targetUrl = buildTargetUpdateUrl(sha, ts);
        return fetch(targetUrl, { cache: "reload" })
          .then(function (r) { return r.text(); })
          .catch(function () { return ""; })
          .then(function () {
            silentCheckInFlight = false;
            stagedUpdate = { version: remoteVer, sha: sha, targetUrl: targetUrl, preloadedAt: Date.now() };
            refreshSilentUpdateUi(t("silent_queued").replace("{ver}", remoteVer));
            // Only apply immediately if user explicitly clicked AND no stream/radio is running
            if (isManual && !isMediaBusy()) {
              applyStagedUpdateNow();
            }
          });
      })
      .catch(function () {
        silentCheckInFlight = false;
        refreshSilentUpdateUi(t("silent_offline"));
      });
  }

  function toggleSilentAutoUpdate() {
    silentAutoUpdate = !silentAutoUpdate;
    saveVal("avos_tv_silent_auto", silentAutoUpdate ? "1" : "0");
    refreshSilentUpdateUi();
    if (silentAutoUpdate && !stagedUpdate) {
      checkSilentUpdate(false);
    }
  }

  function populateSystemInfo() {
    document.getElementById("sys-res").textContent = window.innerWidth + " × " + window.innerHeight;
    let env = "WebView / Browser";
    if (window.tizen) {
      env = "Samsung Tizen Native";
      try {
        tizen.systeminfo.getPropertyValue("BUILD", function (b) {
          if (b && b.model) document.getElementById("sys-model").textContent = b.model + " (Tizen)";
        });
      } catch (_) {}
    }
    document.getElementById("sys-env").textContent = env;
  }

  function getFocusableInActiveView() {
    if (modalOpen) {
      return Array.from(document.querySelectorAll("#avos-modal .focusable:not([hidden])"));
    }
    if (favsOpen) {
      return Array.from(document.querySelectorAll("#favs-overlay .focusable"));
    }
    if (retroOpen) {
      return Array.from(document.querySelectorAll("#retro-overlay .focusable"));
    }
    const navTabs = Array.from(document.querySelectorAll(".avos-nav .focusable"));
    const panelItems = Array.from(document.querySelectorAll("#tab-" + activeTab + " .focusable"));
    return navTabs.concat(panelItems);
  }

  function setFocus(el) {
    if (!el) return;
    if (currentFocus) currentFocus.classList.remove("focused");
    currentFocus = el;
    currentFocus.classList.add("focused");
    try { currentFocus.focus(); } catch (_) {}
  }

  function switchTab(tabName, focusPanelFirst) {
    activeTab = tabName;
    document.querySelectorAll(".nav-tab[data-tab]").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach(function (panel) {
      const isActive = panel.id === "tab-" + tabName;
      panel.classList.toggle("active", isActive);
      if (isActive) {
        panel.style.animation = "none";
        void panel.offsetWidth;
        panel.style.animation = "";
      }
    });
    if (tabName === "youtube" && !ytLoadedOnce) loadYouTube("4k hdr nature documentary");
    if (tabName === "apis") loadAvosApis();
    if (focusPanelFirst) {
      const firstTile = document.querySelector("#tab-" + tabName + " .focusable");
      if (firstTile) { setFocus(firstTile); return; }
    }
    const activeNav = document.querySelector('.nav-tab[data-tab="' + tabName + '"]');
    if (activeNav) setFocus(activeNav);
  }

  function triggerElement(el) {
    if (!el) return;
    if (el.dataset.tab) { switchTab(el.dataset.tab, false); return; }
    const action = el.dataset.action;
    if (action === "switch-tab") switchTab(el.dataset.target, true);
    else if (action === "open-url") window.location.href = el.dataset.url;
    else if (action === "play-embed") openFullscreenEmbed(el.dataset.embed, el.dataset.title, ytLaunchInPip);
    else if (action === "play-yt-stream") {
      const sUrl = el.dataset.stream || (HOST_BASE + "/api/youtube/stream?id=" + encodeURIComponent(el.dataset.videoId || ""));
      openFullscreenVideo(sUrl, "▶ " + (el.dataset.title || "YouTube (Werbefrei)"), ytLaunchInPip);
    }
    else if (action === "toggle-pip") togglePipMode();
    else if (action === "cycle-pip-corner") cyclePipCorner();
    else if (action === "close-pip") closeFullscreenPlayer();
    else if (action === "toggle-yt-pip") toggleYtPipLaunch();
    else if (action === "play-video") openFullscreenVideo(el.dataset.url, el.dataset.title, ytLaunchInPip);
    else if (action === "toggle-radio") toggleRadio(el.dataset.stream, el.dataset.name, el);
    else if (action === "open-ambient") openAmbient();
    else if (action === "open-osint") openOsintBoard();
    else if (action === "open-wallpaper") openWallpaperEngine(el.dataset.scene || "aurora", 0);
    else if (action === "open-wallpaper-photo") openWallpaperEngine("photos", parseInt(el.dataset.idx || "0", 10));
    else if (action === "open-retro") openRetroHub();
    else if (action === "close-retro") closeRetroHub();
    else if (action === "refresh-roms") loadRetroRoms();
    else if (action === "start-arcade") startArcade(el.dataset.game || "tetris");
    else if (action === "open-favs") openFavorites();
    else if (action === "run-favorite") runFavorite(parseInt(el.dataset.favIdx || "0", 10));
    else if (action === "cycle-sleep") cycleSleepTimer();
    else if (action === "rss-cat") switchRssCategory(el.dataset.cat || "ALL");
    else if (action === "read-rss") {
      const item = cachedRssItems[parseInt(el.dataset.rssIdx || "0", 10)];
      if (item) openModal((item.source || "RSS") + (item.time ? " · " + item.time : ""), item.title + "\n\n" + (item.summary || ""), false);
    }
    else if (action === "pc-media-mode") switchPcMediaMode(el.dataset.mode || "videos");
    else if (action === "open-yt-search") openModal(t("search_title"), t("search_body"), true);
    else if (action === "run-yt-search") {
      const q = document.getElementById("search-input").value.trim();
      closeModal();
      if (q) { switchTab("youtube", true); loadYouTube(q); }
    }
    else if (action === "yt-preset") loadYouTube(el.dataset.query);
    else if (action === "launch-tizentube") {
      if (ytLaunchInPip) {
        const firstCard = document.querySelector("#yt-grid .yt-card");
        const st = document.getElementById("yt-status");
        if (firstCard && firstCard.dataset.stream) {
          if (st) st.textContent = "⧉ PiP-Modus aktiv: Starte werbefreien YouTube-Stream im Eck-Fenster…";
          openFullscreenVideo(firstCard.dataset.stream, "▶ " + (firstCard.dataset.title || "YouTube PiP"), true);
        } else {
          if (st) st.textContent = "⧉ PiP-Modus aktiv: Starte 4K Demo-Stream werbefrei im Eck-Fenster…";
          openFullscreenVideo(HOST_BASE + "/api/youtube/stream?id=LXb3EKWsInQ", "▶ 4K Nature HDR — PiP", true);
        }
      } else {
        launchTizenTube();
      }
    }
    else if (action === "refresh-apis") loadAvosApis();
    else if (action === "inspect-api") inspectApi(el.dataset.path);
    else if (action === "cycle-lang") applyLanguage(LANG_ORDER[(LANG_ORDER.indexOf(currentLang) + 1) % LANG_ORDER.length]);
    else if (action === "set-lang" && el.dataset.lang) applyLanguage(el.dataset.lang);
    else if (action === "set-theme" && el.dataset.theme) applyTheme(el.dataset.theme);
    else if (action === "toggle-night") applyNight(!nightMode);
    else if (action === "set-city" && el.dataset.city) { currentCity = el.dataset.city; saveVal("avos_tv_city", currentCity); loadWeather(); }
    else if (action === "refresh-pcnews") loadHostAndMedia();
    else if (action === "stop-dlna") fetch(HOST_BASE + "/api/dlna/stop", { method: "POST", body: "{}" }).catch(function () {});
    else if (action === "check-update") checkSilentUpdate(true);
    else if (action === "toggle-silent-update") toggleSilentAutoUpdate();
    else if (action === "close-modal") closeModal();
  }

  function moveFocus(direction) {
    const items = getFocusableInActiveView();
    if (!items.length) return;
    if (modalOpen) {
      const idx = items.indexOf(currentFocus);
      const next = direction === "right" || direction === "down" ? (idx + 1) % items.length : (idx - 1 + items.length) % items.length;
      setFocus(items[next]);
      return;
    }
    if (!currentFocus || items.indexOf(currentFocus) === -1) { setFocus(items[0]); return; }
    const row = parseInt(currentFocus.dataset.row || "0", 10);
    const col = parseInt(currentFocus.dataset.col || "0", 10);

    if (direction === "left" || direction === "right") {
      const sameRow = items.filter(function (el) { return parseInt(el.dataset.row || "0", 10) === row; });
      const idx = sameRow.indexOf(currentFocus);
      const nextIdx = direction === "right" ? idx + 1 : idx - 1;
      if (nextIdx >= 0 && nextIdx < sameRow.length) setFocus(sameRow[nextIdx]);
      return;
    }
    const targetRow = direction === "down" ? row + 1 : row - 1;
    const rowItems = items.filter(function (el) { return parseInt(el.dataset.row || "0", 10) === targetRow; });
    if (rowItems.length) {
      setFocus(rowItems[Math.min(col, rowItems.length - 1)]);
    } else {
      const nextStep = direction === "down" ? 1 : -1;
      for (let r = targetRow + nextStep; r >= 0 && r <= 12; r += nextStep) {
        const alt = items.filter(function (el) { return parseInt(el.dataset.row || "0", 10) === r; });
        if (alt.length) { setFocus(alt[Math.min(col, alt.length - 1)]); break; }
      }
    }
  }

  document.addEventListener("keydown", function (e) {
    lastUserActivity = Date.now();
    const code = e.keyCode || e.which;
    if (arcadeOpen && arcadeState) {
      e.preventDefault();
      if (code === 10009 || code === 27 || code === 8 || e.key === "Escape") { closeArcade(); return; }
      if ((code === 13 || e.key === "Enter") && arcadeState.over) { startArcade(arcadeGame); return; }
      if (arcadeGame === "snake") {
        if ((code === 37 || e.key === "ArrowLeft") && arcadeState.dir.x !== 1) arcadeState.nextDir = { x: -1, y: 0 };
        else if ((code === 39 || e.key === "ArrowRight") && arcadeState.dir.x !== -1) arcadeState.nextDir = { x: 1, y: 0 };
        else if ((code === 38 || e.key === "ArrowUp") && arcadeState.dir.y !== 1) arcadeState.nextDir = { x: 0, y: -1 };
        else if ((code === 40 || e.key === "ArrowDown") && arcadeState.dir.y !== -1) arcadeState.nextDir = { x: 0, y: 1 };
      } else if (arcadeGame === "breakout") {
        if (code === 37 || e.key === "ArrowLeft") arcadeState.px = Math.max(8, arcadeState.px - 44);
        else if (code === 39 || e.key === "ArrowRight") arcadeState.px = Math.min(760 - arcadeState.pw - 8, arcadeState.px + 44);
      } else if (arcadeGame === "tetris" && !arcadeState.over) {
        if ((code === 37 || e.key === "ArrowLeft") && !arcadeState.collides(arcadeState.cur, -1, 0)) arcadeState.cur.x--;
        else if ((code === 39 || e.key === "ArrowRight") && !arcadeState.collides(arcadeState.cur, 1, 0)) arcadeState.cur.x++;
        else if ((code === 40 || e.key === "ArrowDown") && !arcadeState.collides(arcadeState.cur, 0, 1)) arcadeState.cur.y++;
        else if (code === 38 || e.key === "ArrowUp") {
          const m = arcadeState.cur.m;
          const rot = m[0].map(function (_, i) { return m.map(function (row) { return row[i]; }).reverse(); });
          if (!arcadeState.collides(arcadeState.cur, 0, 0, rot)) arcadeState.cur.m = rot;
        }
        if (arcadeState.draw) arcadeState.draw();
      }
      return;
    }
    if (wallpaperOpen) {
      e.preventDefault();
      if (code === 10009 || code === 27 || code === 8 || e.key === "Escape") { closeWallpaperEngine(); return; }
      if (code === 39 || e.key === "ArrowRight") { setWallpaperScene(WP_SCENES[(wpSceneIdx + 1) % WP_SCENES.length], 0); return; }
      if (code === 37 || e.key === "ArrowLeft") { setWallpaperScene(WP_SCENES[(wpSceneIdx - 1 + WP_SCENES.length) % WP_SCENES.length], 0); return; }
      if (code === 38 || code === 40 || e.key === "ArrowUp" || e.key === "ArrowDown") {
        wpHudVisible = !wpHudVisible;
        document.getElementById("wp-hud").hidden = !wpHudVisible;
        return;
      }
      if (code === 13 || code === 65376 || e.key === "Enter") {
        lastKeyEnterTs = Date.now();
        const chosenScene = WP_SCENES[wpSceneIdx] || "aurora";
        applyPersistentBgWallpaper(chosenScene);
        const sc = document.getElementById("wp-hud-scene");
        if (sc) sc.textContent = "✓ ALS AVOS-HINTERGRUND GESETZT: " + (WP_LABELS[chosenScene] || chosenScene.toUpperCase());
        setTimeout(function () { if (wallpaperOpen) closeWallpaperEngine(); }, 750);
      }
      return;
    }
    if (osintOpen) {
      e.preventDefault();
      if (code === 10009 || code === 27 || code === 8 || e.key === "Escape") { closeOsintBoard(); return; }
      if (code === 13 || e.key === "Enter") { loadOsintBoard(); return; }
      return;
    }
    if (ambientOpen) { e.preventDefault(); closeAmbient(); return; }
    if (playerOpen) {
      if (code === 48 || code === 80 || code === 404) {
        e.preventDefault();
        enterPipMode();
        return;
      }
      if (code === 10009 || code === 27 || code === 8 || code === 413 || e.key === "Escape") {
        e.preventDefault();
        closeFullscreenPlayer();
        return;
      }
      if (playerVideoMode) {
        const vid = document.getElementById("player-video");
        if (code === 13 || code === 32 || code === 415 || code === 19 || code === 10252 || e.key === "Enter") {
          e.preventDefault();
          if (vid.paused) vid.play().catch(function () {}); else vid.pause();
          showPlayerOsd();
        } else if (code === 37 || code === 412 || e.key === "ArrowLeft") {
          e.preventDefault();
          vid.currentTime = Math.max(0, (vid.currentTime || 0) - 15);
          showPlayerOsd();
        } else if (code === 39 || code === 417 || e.key === "ArrowRight") {
          e.preventDefault();
          vid.currentTime = Math.min(vid.duration || 99999, (vid.currentTime || 0) + 15);
          showPlayerOsd();
        } else if ((code === 38 || code === 40 || e.key === "ArrowUp" || e.key === "ArrowDown") && cachedPcVideos.length > 1) {
          e.preventDefault();
          currentVideoIdx = (currentVideoIdx + (code === 40 || e.key === "ArrowDown" ? 1 : -1) + cachedPcVideos.length) % cachedPcVideos.length;
          const nextV = cachedPcVideos[currentVideoIdx];
          if (nextV) openFullscreenVideo(nextV.streamUrl, nextV.name);
        }
      }
      return;
    }
    if (document.activeElement && document.activeElement.id === "search-input") {
      if (code === 13) { e.preventDefault(); triggerElement(document.getElementById("search-go")); }
      else if (code === 10009 || code === 27) { e.preventDefault(); closeModal(); }
      return;
    }
    if (code === 37 || e.key === "ArrowLeft") { e.preventDefault(); moveFocus("left"); }
    else if (code === 39 || e.key === "ArrowRight") { e.preventDefault(); moveFocus("right"); }
    else if (code === 38 || e.key === "ArrowUp") { e.preventDefault(); moveFocus("up"); }
    else if (code === 40 || e.key === "ArrowDown") { e.preventDefault(); moveFocus("down"); }
    else if (code === 13 || code === 65376 || e.key === "Enter") {
      e.preventDefault();
      lastKeyEnterTs = Date.now();
      triggerElement(currentFocus);
    }
    else if (code === 10009 || code === 27 || code === 8 || e.key === "Escape") {
      e.preventDefault();
      if (modalOpen) closeModal();
      else if (favsOpen) closeFavorites();
      else if (retroOpen) closeRetroHub();
      else if (activeTab !== "overview") switchTab("overview", false);
      else if (pipOpen) closeFullscreenPlayer();
      else if (window.tizen && tizen.application) {
        try { tizen.application.getCurrentApplication().exit(); } catch (_) {}
      }
    }
    else if (code === 48 || code === 80) {
      if (pipOpen) { e.preventDefault(); exitPipToFullscreen(); }
    }
    else if (code === 56) {
      if (favsOpen) closeFavorites(); else openFavorites();
    }
    else if (code === 57) {
      if (pipOpen) { e.preventDefault(); cyclePipCorner(); }
    }
    else if (code === 49) switchTab("overview", false);
    else if (code === 50) switchTab("youtube", false);
    else if (code === 51) switchTab("media", false);
    else if (code === 52) switchTab("plkino", false);
    else if (code === 53) switchTab("pcnews", false);
    else if (code === 54) switchTab("apis", false);
    else if (code === 55) switchTab("system", false);
    else if (code === 403) openFullscreenEmbed("https://www.youtube.com/embed/live_stream?channel=UCc282c_TN8xIba_Z6GaDnQw&autoplay=1&rel=0", "TV Republika — LIVE");
    else if (code === 404) switchTab("plkino", true);
    else if (code === 405) switchTab("youtube", true);
    else if (code === 406) applyNight(!nightMode);
  });

  document.addEventListener("click", function (e) {
    lastUserActivity = Date.now();
    // Ignore Samsung Tizen Chromium 69 synthetic click fired right after Enter keydown!
    if (Date.now() - lastKeyEnterTs < 380) return;
    const pipAct = e.target.closest("[data-action='toggle-pip'],[data-action='cycle-pip-corner'],[data-action='close-pip']");
    if (pipAct) { triggerElement(pipAct); return; }
    if (wallpaperOpen) { if (Date.now() - overlayOpenedAt > 400) closeWallpaperEngine(); return; }
    if (osintOpen) { if (Date.now() - overlayOpenedAt > 400) closeOsintBoard(); return; }
    if (ambientOpen) { if (Date.now() - overlayOpenedAt > 400) closeAmbient(); return; }
    const target = e.target.closest(".focusable");
    if (target) { setFocus(target); triggerElement(target); }
  });

  applyTheme(currentTheme);
  applyNight(nightMode);
  applyLanguage(currentLang);
  applyPersistentBgWallpaper(savedBgWallpaper);
  startSmoothClockLoop();
  populateSystemInfo();
  const resumeTab = getSaved("avos_resume_tab", "");
  if (resumeTab) saveVal("avos_resume_tab", "");
  switchTab(resumeTab && document.getElementById("tab-" + resumeTab) ? resumeTab : "overview", true);
  try {
    const cachedNews = JSON.parse(localStorage.getItem("avos_cache_news") || "null");
    if (Array.isArray(cachedNews) && cachedNews.length) renderNews(cachedNews);
  } catch (_) {}
  loadWeather();
  loadHostAndMedia();
  loadFavorites();
  connectAvosSse();
  bootMs = Math.max(1, Math.round(((window.performance && performance.now) ? performance.now() : Date.now()) - BOOT_T0));
  updatePerfTelemetry();
  setInterval(function () { if (!isMediaBusy()) loadWeather(); }, 15 * 60 * 1000);
  setInterval(function () { if (!isMediaBusy()) loadHostAndMedia(); }, 30 * 1000);
  // Silent Update Engine: background pre-staging every 5 min, zero-disruption idle swap check every 5s
  setTimeout(function () { if (silentAutoUpdate) checkSilentUpdate(false); }, 20000);
  setInterval(function () { if (silentAutoUpdate) checkSilentUpdate(false); }, 5 * 60 * 1000);
  setInterval(maybeApplyStagedUpdate, 5000);
})();
