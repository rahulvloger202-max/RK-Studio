(function () {
  "use strict";

  const CACHE_KEY = "rk_hub_apps_v8";
  const FALLBACK_APPS = [
    {
      id: "primx-ide", source: "github", name: "PrimX-IDE", version: "v6.1", category: "IDEs",
      fileType: "APK", size: "30.04 MB", featured: true, isOfficial: true, status: "approved",
      iconUrl: "builtin:primx", screenshots: [], sha256: "", authorName: "Royan Alk",
      downloads: 1240, stars: 98,
      downloadUrl: "https://github.com/rahulvloger202-max/RK-Studio/releases/download/v6.1/app-release-6.1.apk",
      githubRepo: "rahulvloger202-max/RK-Studio",
      description: "On-device Android Studio clone with Canvas editor, offline ECJ/AAPT2/D8 APK builder, 100% Native com.primx Termux & APT terminal, and AI Copilot.",
      changelog: "Public v6.1 release with native com.primx terminal support.", updatedAt: "2026-12-21T15:30:00Z", versions: []
    },
    {
      id: "primx-native-packages", source: "github", name: "PrimX Native Termux & APT", version: "v1-native-arm64", category: "Termux",
      fileType: "ZIP", size: "aarch64", featured: false, isOfficial: true, status: "approved",
      iconUrl: "builtin:primx", screenshots: [], sha256: "", authorName: "Royan Alk",
      downloads: 420, stars: 64,
      downloadUrl: "https://github.com/rahulvloger202-max/primx-packages/releases/tag/v1-native-arm64",
      githubRepo: "rahulvloger202-max/primx-packages",
      description: "100% Native com.primx arm64 Termux bootstrap (zero PRoot) and live apt-arm64 package repository.",
      changelog: "Auto-synced 24/7 native com.primx APT repository (452+ packages across apt-arm64 shards).", updatedAt: "2026-12-21T15:30:00Z", versions: []
    }
  ];

  const SHOWCASE_APPS = [
    { id: "sc-mindustry", source: "showcase", name: "Mindustry", version: "v146", category: "Games", fileType: "APK", size: "64.2 MB", status: "approved", isOfficial: false, iconUrl: "https://github.com/Anuken.png?size=160", authorName: "Anuken Studio", downloads: 8420, stars: 412, githubRepo: "Anuken/Mindustry", downloadUrl: "https://github.com/Anuken/Mindustry/releases/latest", description: "Open-source sandbox tower-defense & factory automation game for Android.", updatedAt: "2026-12-15T00:00:00Z", screenshots: [], versions: [] },
    { id: "sc-shattered-pd", source: "showcase", name: "Shattered Pixel Dungeon", version: "v2.5", category: "Games", fileType: "APK", size: "18.6 MB", status: "approved", isOfficial: false, iconUrl: "https://github.com/00-Evan.png?size=160", authorName: "Evan Pixel Dev", downloads: 6150, stars: 340, githubRepo: "00-Evan/shattered-pixel-dungeon", downloadUrl: "https://github.com/00-Evan/shattered-pixel-dungeon/releases/latest", description: "Classic roguelike dungeon crawler RPG with pixel art and offline gameplay.", updatedAt: "2026-12-14T00:00:00Z", screenshots: [], versions: [] },
    { id: "sc-unciv", source: "showcase", name: "Unciv Strategy", version: "v4.14", category: "Games", fileType: "APK", size: "24.8 MB", status: "approved", isOfficial: false, iconUrl: "https://github.com/yairm210.png?size=160", authorName: "Yairm210 Games", downloads: 5290, stars: 285, githubRepo: "yairm210/Unciv", downloadUrl: "https://github.com/yairm210/Unciv/releases/latest", description: "Lightweight open-source civilization building strategy game with mod support.", updatedAt: "2026-12-13T00:00:00Z", screenshots: [], versions: [] },
    { id: "sc-termux", source: "showcase", name: "Termux Terminal", version: "v0.118", category: "Termux", fileType: "APK", size: "96.4 MB", status: "approved", isOfficial: false, iconUrl: "https://github.com/termux.png?size=160", authorName: "Termux Dev Team", downloads: 9850, stars: 520, githubRepo: "termux/termux-app", downloadUrl: "https://github.com/termux/termux-app/releases/latest", description: "Full Linux terminal emulator and package environment for Android developers.", updatedAt: "2026-12-16T00:00:00Z", screenshots: [], versions: [] },
    { id: "sc-acode", source: "showcase", name: "Acode Code Editor", version: "v1.10", category: "IDEs", fileType: "APK", size: "21.5 MB", status: "approved", isOfficial: false, iconUrl: "https://github.com/deadlyjack.png?size=160", authorName: "Foxdebug Labs", downloads: 4310, stars: 215, githubRepo: "deadlyjack/Acode", downloadUrl: "https://github.com/deadlyjack/Acode/releases/latest", description: "Fast lightweight HTML, CSS, JavaScript, and web code editor for Android.", updatedAt: "2026-12-12T00:00:00Z", screenshots: [], versions: [] },
    { id: "sc-newpipe", source: "showcase", name: "NewPipe Media", version: "v0.27", category: "APKs", fileType: "APK", size: "11.2 MB", status: "approved", isOfficial: false, iconUrl: "https://github.com/TeamNewPipe.png?size=160", authorName: "TeamNewPipe", downloads: 7640, stars: 390, githubRepo: "TeamNewPipe/NewPipe", downloadUrl: "https://github.com/TeamNewPipe/NewPipe/releases/latest", description: "Lightweight privacy-friendly media streaming client with background playback.", updatedAt: "2026-12-14T00:00:00Z", screenshots: [], versions: [] },
    { id: "sc-vlc", source: "showcase", name: "VLC for Android", version: "v3.6", category: "APKs", fileType: "APK", size: "38.5 MB", status: "approved", isOfficial: false, iconUrl: "https://github.com/videolan.png?size=160", authorName: "VideoLAN", downloads: 9120, stars: 488, githubRepo: "videolan/vlc-android", downloadUrl: "https://github.com/videolan/vlc-android/releases", description: "Free open-source multimedia player supporting all video and audio formats.", updatedAt: "2026-12-15T00:00:00Z", screenshots: [], versions: [] },
    { id: "sc-material-files", source: "showcase", name: "Material Files", version: "v1.7", category: "Tools", fileType: "APK", size: "6.8 MB", status: "approved", isOfficial: false, iconUrl: "https://github.com/zhanghai.png?size=160", authorName: "ZhangHai Dev", downloads: 3890, stars: 194, githubRepo: "zhanghai/MaterialFiles", downloadUrl: "https://github.com/zhanghai/MaterialFiles/releases/latest", description: "Clean Material Design open-source file manager with root, FTP, and ZIP support.", updatedAt: "2026-12-11T00:00:00Z", screenshots: [], versions: [] },
    { id: "sc-shizuku", source: "showcase", name: "Shizuku ADB Bridge", version: "v13.5", category: "Tools", fileType: "APK", size: "3.9 MB", status: "approved", isOfficial: false, iconUrl: "https://github.com/RikkaApps.png?size=160", authorName: "RikkaApps", downloads: 5120, stars: 276, githubRepo: "RikkaApps/Shizuku", downloadUrl: "https://github.com/RikkaApps/Shizuku/releases/latest", description: "Use system APIs directly via ADB wireless debugging without root access.", updatedAt: "2026-12-10T00:00:00Z", screenshots: [], versions: [] },
    { id: "sc-ankidroid", source: "showcase", name: "AnkiDroid Flashcards", version: "v2.19", category: "APKs", fileType: "APK", size: "19.4 MB", status: "approved", isOfficial: false, iconUrl: "https://github.com/ankidroid.png?size=160", authorName: "AnkiDroid Open", downloads: 3450, stars: 180, githubRepo: "ankidroid/Anki-Android", downloadUrl: "https://github.com/ankidroid/Anki-Android/releases/latest", description: "Spaced-repetition study flashcards app for coding, languages, and exams.", updatedAt: "2026-12-09T00:00:00Z", screenshots: [], versions: [] },
    { id: "sc-droidify", source: "showcase", name: "Droid-ify Store", version: "v0.6", category: "APKs", fileType: "APK", size: "14.1 MB", status: "approved", isOfficial: false, iconUrl: "https://github.com/Droid-ify.png?size=160", authorName: "Iamlooker Dev", downloads: 2980, stars: 162, githubRepo: "Droid-ify/client", downloadUrl: "https://github.com/Droid-ify/client/releases/latest", description: "Fast Material You client for browsing and installing open-source Android APKs.", updatedAt: "2026-12-08T00:00:00Z", screenshots: [], versions: [] }
  ];

  let deepLinkHandled = false;

  function safeMediaUrl(src) {
    const s = String(src || "").trim();
    if (!s) return "";
    if (/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
    if (/^(https?:\/\/|\.\/)/i.test(s)) return s;
    return "";
  }

  function isValidHttpUrl(val) {
    return /^https?:\/\/[^\s]+$/i.test(String(val || "").trim());
  }

  function fitSvg(svgHtml) {
    return String(svgHtml || "").replace("<svg", '<svg class="fp-icon-real"');
  }

  function formatMetaLine(parts) {
    return parts.filter(function (p) { return Boolean(String(p || "").trim()); }).join(" • ");
  }

  const DELETED_KEY = "rk_hub_del_guard_v1";
  const AVATAR_GRADS = [
    "linear-gradient(135deg,#2563eb,#7c3aed)",
    "linear-gradient(135deg,#059669,#0d9488)",
    "linear-gradient(135deg,#ea580c,#db2777)",
    "linear-gradient(135deg,#4f46e5,#06b6d4)",
    "linear-gradient(135deg,#e11d48,#f97316)",
    "linear-gradient(135deg,#7c3aed,#ec4899)"
  ];

  function avatarHtml(name, avatarUrl, sizePx) {
    const sz = Number(sizePx || 36);
    const safe = safeMediaUrl(avatarUrl);
    const label = String(name || "U").trim();
    const letter = (label[0] || "U").toUpperCase();
    let hash = 0;
    for (let i = 0; i < label.length; i++) hash = ((hash << 5) - hash) + label.charCodeAt(i);
    const grad = AVATAR_GRADS[Math.abs(hash) % AVATAR_GRADS.length];
    const fs = Math.max(12, Math.round(sz * 0.44));
    if (safe) {
      return '<span class="rk-avatar" style="width:' + sz + "px;height:" + sz + "px;background:" + grad + ';"><img src="' + RKUI.escapeHtml(safe) + '" alt="' + RKUI.escapeHtml(label) + '" /></span>';
    }
    return '<span class="rk-avatar" style="width:' + sz + "px;height:" + sz + "px;font-size:" + fs + "px;background:" + grad + ';">' + RKUI.escapeHtml(letter) + "</span>";
  }

  function loadDeletedGuard() {
    try {
      const map = JSON.parse(localStorage.getItem(DELETED_KEY) || "{}");
      const now = Date.now();
      const fresh = {};
      Object.keys(map).forEach(function (k) { if (now - map[k] < 180000) fresh[k] = map[k]; });
      return fresh;
    } catch (e) { return {}; }
  }

  function markDeletedLocal(id, dlUrl) {
    const map = loadDeletedGuard();
    const now = Date.now();
    if (id) map[id] = now;
    if (dlUrl) map[dlUrl] = now;
    try { localStorage.setItem(DELETED_KEY, JSON.stringify(map)); } catch (e) {}
  }

  function filterDeletedGuard(list) {
    const map = loadDeletedGuard();
    return (Array.isArray(list) ? list : []).filter(function (a) {
      return a && !map[a.id] && (!a.downloadUrl || !map[a.downloadUrl]);
    });
  }

  function loadCachedApps() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return filterDeletedGuard(parsed);
      }
    } catch (e) {}
    return FALLBACK_APPS.slice();
  }

  function saveCachedApps(list) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(Array.isArray(list) ? list : [])); } catch (e) {}
  }

  const state = {
    tab: "store",
    category: "All",
    sort: "latest",
    search: "",
    ghApps: loadCachedApps(),
    cloudApps: [],
    apps: [],
    brandTapCount: 0,
    brandTapTimer: 0
  };

  function rebuildMergedApps() {
    const byUrl = new Set();
    const merged = [];
    const ownerOn = isOwnerActive();
    const u = RKCloud.getUser();

    state.ghApps.forEach(function (a) {
      const item = Object.assign({ source: "github", status: "approved", isOfficial: true }, a);
      merged.push(item);
      if (item.downloadUrl) byUrl.add(item.downloadUrl);
    });

    state.cloudApps.forEach(function (c) {
      if (c.downloadUrl && byUrl.has(c.downloadUrl)) return;
      const isMine = u && c.authorUid === u.uid;
      if (c.status !== "approved" && !ownerOn && !isMine) return;
      merged.push(c);
      if (c.downloadUrl) byUrl.add(c.downloadUrl);
    });

    filterDeletedGuard(SHOWCASE_APPS).forEach(function (s) {
      if (s.downloadUrl && byUrl.has(s.downloadUrl)) return;
      if (merged.some(function (m) { return m.id === s.id; })) return;
      merged.push(Object.assign({}, s));
    });

    state.apps = merged;
    syncModBadge();
  }

  function getAppShareUrl(appId) {
    const u = new URL(location.href);
    u.search = "";
    u.hash = "";
    u.searchParams.set("app", appId);
    return u.toString();
  }

  function setUrlAppParam(appId) {
    try {
      const u = new URL(location.href);
      if (appId) u.searchParams.set("app", appId);
      else u.searchParams.delete("app");
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    } catch (e) {}
  }

  function iconHtml(app) {
    if (app.iconUrl === "builtin:primx") return RKIcons.primxOfficialLogo();
    const safe = safeMediaUrl(app.iconUrl);
    if (safe) return '<img src="' + RKUI.escapeHtml(safe) + '" alt="' + RKUI.escapeHtml(app.name) + '" loading="lazy" />';
    return RKIcons.generateAppLogo(app.name, app.category);
  }

  async function startDownload(item) {
    const url = String((item && item.url) || "").trim();
    if (!isValidHttpUrl(url)) { RKUI.toast("Invalid download URL", "danger"); return; }
    if (item && item.cloudId) RKCloud.incrementDownload(item.cloudId);
    const cleanPath = url.split("?")[0];
    const hasFileExt = new RegExp("\\.(apk|zip|jar|aar|pom|sh|tar|gz|xz|deb|bin)$", "i").test(cleanPath);
    const isGhPage = !hasFileExt && new RegExp("github\\.com/[^/]+/[^/]+/(releases(/latest|/tag/[^/]+)?/?$|tree/|blob/)", "i").test(cleanPath);

    if (isGhPage) {
      const slug = RKExplore.parseRepoSlug((item && item.githubRepo) || url);
      if (slug) {
        RKUI.toast("Finding latest file...", "ok");
        const direct = await RKExplore.resolveDirectAsset(slug);
        if (direct && direct.url) {
          RKDownloader.start(Object.assign({}, item, {
            url: direct.url,
            version: direct.tag || item.version,
            type: direct.fileType || item.type || "APK",
            sizeText: direct.size || item.sizeText
          }));
          return;
        }
      }
      window.open(url, "_blank", "noopener,noreferrer");
      RKUI.toast("Opening release page...", "ok");
      return;
    }
    RKDownloader.start(item);
  }

  async function shareApp(app) {
    const link = getAppShareUrl(app.id);
    const title = app.name + (app.version ? (" " + app.version) : "") + " — RKStudio";
    if (navigator.share) {
      try { await navigator.share({ title: title, text: app.description || title, url: link }); return; } catch (e) {}
    }
    RKUI.copyText(link, "Share link copied");
  }

  function confirmOverlay(title, message, confirmLabel) {
    return new Promise(function (resolve) {
      const ov = document.createElement("div");
      ov.className = "rk-sub-overlay";
      ov.innerHTML =
        '<div class="fp-sheet-card">' +
          '<div class="fp-sheet-title">' + RKUI.escapeHtml(title) + "</div>" +
          '<p style="text-align:center;color:var(--muted);font-size:0.84rem;font-weight:600;">' + RKUI.escapeHtml(message) + "</p>" +
          '<button type="button" class="btn btn-danger btn-full" id="cfYes">' + RKIcons.get("trash") + "<span>" + RKUI.escapeHtml(confirmLabel || "Confirm") + "</span></button>" +
          '<button type="button" class="btn btn-secondary btn-full" id="cfNo">' + RKIcons.get("close") + "<span>Cancel</span></button>" +
        "</div>";
      function done(val) { ov.remove(); resolve(val); }
      ov.querySelector("#cfYes").addEventListener("click", function () { done(true); });
      ov.querySelector("#cfNo").addEventListener("click", function () { done(false); });
      ov.addEventListener("click", function (ev) { if (ev.target === ov) done(false); });
      document.body.appendChild(ov);
    });
  }

  function openIconActionSheet(title, onEdit, onDelete, deleteText) {
    const ov = document.createElement("div");
    ov.className = "rk-sub-overlay";
    ov.innerHTML =
      '<div class="fp-sheet-card">' +
        '<div class="fp-sheet-title">' + RKUI.escapeHtml(title) + "</div>" +
        '<button type="button" class="btn btn-primary btn-full" id="actEditIc">' + RKIcons.get("edit") + "<span>Edit Icon</span></button>" +
        '<button type="button" class="btn btn-danger btn-full" id="actDelIc">' + RKIcons.get("trash") + "<span>" + RKUI.escapeHtml(deleteText || "Delete Icon") + "</span></button>" +
        '<button type="button" class="btn btn-secondary btn-full" id="actCanIc">' + RKIcons.get("close") + "<span>Cancel</span></button>" +
      "</div>";
    ov.querySelector("#actEditIc").addEventListener("click", function () { ov.remove(); if (onEdit) onEdit(); });
    ov.querySelector("#actDelIc").addEventListener("click", function () { ov.remove(); if (onDelete) onDelete(); });
    ov.querySelector("#actCanIc").addEventListener("click", function () { ov.remove(); });
    ov.addEventListener("click", function (ev) { if (ev.target === ov) ov.remove(); });
    document.body.appendChild(ov);
  }

  function openFullPage(opts) {
    const page = document.createElement("div");
    page.className = "rk-fullpage";
    page.innerHTML =
      '<div class="fp-head">' +
        "<h3>" + RKUI.escapeHtml(opts.title || "") + "</h3>" +
        '<button type="button" class="icon-btn" id="fpTopClose" aria-label="Close">' + RKIcons.get("close") + "</button>" +
      "</div>" +
      '<div class="fp-body"><div class="fp-inner" id="fpInner"></div></div>' +
      (opts.hideFooter ? "" : (
        '<div class="fp-foot">' +
          '<button type="button" class="btn btn-secondary" id="fpCancelBtn">' + RKIcons.get(opts.secondaryIcon || "close") + "<span>" + RKUI.escapeHtml(opts.secondaryLabel || "Cancel") + "</span></button>" +
          '<button type="button" class="btn ' + (opts.primaryReady ? "btn-publish-ready" : "btn-publish-idle") + '" id="fpPrimaryBtn"' + (opts.primaryReady ? "" : " disabled") + ">" + RKIcons.get(opts.primaryIcon || "upload") + "<span>" + RKUI.escapeHtml(opts.primaryLabel || "Publish") + "</span></button>" +
        "</div>"
      ));
    document.body.appendChild(page);
    document.body.style.overflow = "hidden";

    function close() {
      page.remove();
      if (!document.querySelector(".rk-fullpage")) document.body.style.overflow = "";
      if (typeof opts.onClose === "function") opts.onClose();
    }
    page.querySelector("#fpTopClose").addEventListener("click", close);
    const secBtn = page.querySelector("#fpCancelBtn");
    if (secBtn && !opts.customSecondary) secBtn.addEventListener("click", close);
    return { el: page, inner: page.querySelector("#fpInner"), secondaryBtn: secBtn, primaryBtn: page.querySelector("#fpPrimaryBtn"), close: close };
  }

  function syncAccountBtn() {
    const btn = document.getElementById("accountBtn");
    if (!btn) return;
    const u = RKCloud.getUser();
    btn.classList.toggle("signed", Boolean(u));
    btn.classList.toggle("avatar-only", Boolean(u));
    if (u) {
      btn.title = u.name + " • Developer Studio";
      btn.innerHTML = avatarHtml(u.name, u.avatarUrl, 36);
    } else {
      btn.title = "Developer Sign In";
      btn.innerHTML = RKIcons.get("user") + "<span>Sign In</span>";
    }
  }

  function syncThemeBtn() {
    const tb = document.getElementById("themeToggleBtn");
    if (!tb) return;
    const cur = document.documentElement.getAttribute("data-theme") || "dark";
    tb.innerHTML = RKIcons.get(cur === "dark" ? "sun" : "moon");
  }

  function syncModBadge() {
    const badge = document.getElementById("fabModBadge");
    if (!badge) return;
    const pending = state.cloudApps.filter(function (a) { return a.status === "pending"; }).length;
    badge.textContent = String(pending);
    badge.classList.toggle("hidden", pending <= 0);
  }

  function isAdminUser() {
    const u = RKCloud.getUser();
    return Boolean(u && u.isAdmin);
  }

  function isOwnerActive() {
    return RKGithub.loadConfig().connected || isAdminUser();
  }

  function syncOwnerUi() {
    const unlocked = isOwnerActive();
    document.querySelectorAll(".owner-only").forEach(function (el) { el.classList.toggle("hidden", !unlocked); });
    const pill = document.getElementById("ownerModePill");
    if (pill) pill.classList.toggle("hidden", !unlocked);
    syncModBadge();
  }

  function hydrateIcons() {
    document.querySelectorAll("[data-ico]").forEach(function (el) { el.innerHTML = RKIcons.get(el.getAttribute("data-ico")); });
    document.getElementById("searchToggleBtn").innerHTML = RKIcons.get("search");
    document.getElementById("searchIconSlot").innerHTML = RKIcons.get("search");
    document.getElementById("closeSearchBtn").innerHTML = RKIcons.get("close");
    document.getElementById("fabMainBtn").innerHTML = RKIcons.get("plus");
    syncThemeBtn();
    syncAccountBtn();
    syncOwnerUi();
  }

  function switchTab(tab) {
    if (window.RKOmniSearch) RKOmniSearch.close();
    state.tab = tab;
    document.querySelectorAll(".tab-panel").forEach(function (p) { p.classList.remove("active"); });
    const target = document.getElementById("panel-" + tab);
    if (target) target.classList.add("active");
    document.querySelectorAll(".fd-nav-btn").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-tab") === tab); });
    if (tab === "explore") RKExplore.ensureLoaded();
    if (tab === "downloads") RKDownloader.markSeen();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function wireStoreActions(root) {
    root.querySelectorAll("[data-app-det]").forEach(function (el) {
      el.addEventListener("click", function () {
        const app = state.apps.find(function (x) { return x.id === el.getAttribute("data-app-det"); });
        if (app) openAppPage(app);
      });
    });
    root.querySelectorAll("[data-app-dl]").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const app = state.apps.find(function (x) { return x.id === b.getAttribute("data-app-dl"); });
        if (app) startDownload({ name: app.name, version: app.version, url: app.downloadUrl, type: app.fileType || "APK", sizeText: app.size, sha256: app.sha256, cloudId: app.cloudId, githubRepo: app.githubRepo });
      });
    });
    root.querySelectorAll("[data-app-ed]").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const app = state.apps.find(function (x) { return x.id === b.getAttribute("data-app-ed"); });
        if (app) RKStudioPanel.openPublishPage(getCtx(), app, app.source === "github");
      });
    });
    root.querySelectorAll("[data-app-del]").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        deleteApp(b.getAttribute("data-app-del"));
      });
    });
  }

  function renderStore() {
    const heroSlot = document.getElementById("featuredSlot");
    const grid = document.getElementById("storeGrid");
    const isOwner = isOwnerActive();
    const q = state.search.trim().toLowerCase();

    const list = state.apps.filter(function (a) {
      if (a.status !== "approved") return false;
      const selLow = state.category.toLowerCase();
      const catOk = state.category === "All" ||
        String(a.category || "").toLowerCase() === selLow ||
        (selLow === "open source" && Boolean(a.githubRepo));
      const hay = [a.name, a.version, a.category, a.fileType, a.description, a.authorName, a.githubRepo].join(" ").toLowerCase();
      return catOk && (!q || hay.indexOf(q) !== -1);
    }).sort(function (a, b) {
      if (state.sort === "popular") return (b.downloads || 0) - (a.downloads || 0);
      if (state.sort === "stars") return (b.stars || 0) - (a.stars || 0);
      return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0);
    });

    if (!list.length) {
      const packs = window.RKPrimxPkgs && RKPrimxPkgs.getStarterPacks ? RKPrimxPkgs.getStarterPacks() : [];
      const pulseHtml = '<div class="rk-pulse-bar">' +
        '<button type="button" class="rk-pulse-item" data-pl="apps"><strong>' + list.length + '</strong><span>Apps</span></button>' +
        '<button type="button" class="rk-pulse-item" data-pl="pkgs"><strong><i class="rk-pulse-dot"></i>' + (pxSum.total || "450") + '+</strong><span>Native .DEB</span></button>' +
        '<button type="button" class="rk-pulse-item" data-pl="maven"><strong>' + RKMaven.getPackages().length + '</strong><span>Maven</span></button>' +
        '<button type="button" class="rk-pulse-item" data-pl="channels"><strong>' + RKExplore.getChannels().length + '</strong><span>Channels</span></button></div>';
      heroSlot.innerHTML =
        pulseHtml + "";
      grid.innerHTML = '<div class="empty-box">No matching apps or games found.</div>';
      return;
    }

    function shelfCards(items) {
      return items.map(function (c) {
        return '<article class="ps-card" data-app-det="' + RKUI.escapeHtml(c.id) + '">' +
          '<div class="ps-card-ico">' + iconHtml(c) + "</div>" +
          '<div class="ps-card-name">' + RKUI.escapeHtml(c.name) + "</div>" +
          '<div class="ps-card-dev">' + RKUI.escapeHtml(c.authorName || c.category) + "</div>" +
          '<div class="ps-card-sub">' + RKUI.escapeHtml(formatMetaLine([c.size || c.fileType, c.stars ? (c.stars + "★") : ""])) + "</div>" +
        "</article>";
      }).join("");
    }

    let rows = list;
    if (state.category === "All" && !q) {
      const hero = list.find(function (x) { return x.featured; }) || list[0];
      rows = list.filter(function (x) { return x.id !== hero.id; });
      const games = rows.filter(function (x) { return String(x.category).toLowerCase() === "games"; });
      const appsList = rows.filter(function (x) { return String(x.category).toLowerCase() !== "games"; });
      const channels = RKExplore.getChannels().slice(0, 10);
      const pxSum = window.RKPrimxPkgs ? RKPrimxPkgs.getSummary() : { total: 0, featured: [] };
      const mvnPkgs = RKMaven.getPackages().slice(0, 10);
      const meta = formatMetaLine([hero.category, hero.version, hero.size, hero.downloads ? (hero.downloads + "+ installs") : ""]);

      heroSlot.innerHTML =
        '<article class="fd-hero" data-app-det="' + RKUI.escapeHtml(hero.id) + '">' +
          '<div class="fd-hero-top">' +
            '<div class="fd-hero-ico">' + iconHtml(hero) + "</div>" +
            '<div class="fd-hero-info">' +
              '<div class="fd-hero-title">' + RKUI.escapeHtml(hero.name) + (hero.isOfficial ? ' <span class="pill-badge ok">Verified</span>' : "") + "</div>" +
              (meta ? '<div class="fd-hero-meta">' + RKUI.escapeHtml(meta) + "</div>" : "") +
            "</div>" +
          "</div>" +
          (hero.description ? '<p class="fd-hero-desc">' + RKUI.escapeHtml(hero.description) + "</p>" : "") +
          '<div class="fd-hero-foot">' +
            '<button type="button" class="fd-get-btn solid" data-app-dl="' + RKUI.escapeHtml(hero.id) + '">' + RKIcons.get("download") + "<span>Install</span></button>" +
            (isOwner ? '<button type="button" class="fd-mini-ico" data-app-ed="' + RKUI.escapeHtml(hero.id) + '">' + RKIcons.get("edit") + "</button>" : "") +
            (isOwner ? '<button type="button" class="fd-mini-ico danger" data-app-del="' + RKUI.escapeHtml(hero.id) + '">' + RKIcons.get("trash") + "</button>" : "") +
          "</div>" +
        "</article>" +
        (channels.length
          ? '<div class="ps-sec-title"><span>Connected Repo Channels</span><button type="button" class="fd-ghost-btn" id="psAllChBtn">Connect +</button></div>' +
            '<div class="ps-shelf">' + channels.map(function (ch, ci) {
              return '<article class="ch-card" data-home-ch="' + ci + '">' +
                '<div class="ch-card-top">' +
                  '<div class="ch-card-ico">' + RKExplore.channelIconHtml(ch) + "</div>" +
                  '<div style="min-width:0;flex:1;">' +
                    '<div class="ch-card-name">' + RKUI.escapeHtml(ch.name) + "</div>" +
                    '<div class="ch-card-slug">' + RKUI.escapeHtml(ch.slug) + "</div>" +
                  "</div>" +
                "</div>" +
                '<div class="ch-card-desc">' + RKUI.escapeHtml(ch.description || "GitHub release & open-source channel") + "</div>" +
                '<div class="ch-card-foot">' +
                  '<span class="pill-badge ' + (ch.official ? "ok" : "cobalt") + '">' + (ch.official ? "Official" : "Connected") + "</span>" +
                  '<span class="card-sub">' + RKUI.escapeHtml(ch.category || "Repo") + "</span>" +
                "</div>" +
              "</article>";
            }).join("") + "</div>"
          : "") +
        (pxSum.featured.length ? '<div class="ps-sec-title"><span>PrimX Native Packages (' + pxSum.total + '+)</span><button type="button" class="fd-ghost-btn" id="psAllPxBtn">Browse All</button></div><div class="ps-shelf">' + pxSum.featured.map(function (p, pi) { return '<article class="ps-card" data-ps-px="' + pi + '"><div class="ps-card-ico">' + RKIcons.generateAppLogo(p.n, p.c === "Compilers" ? "Compilers" : "Termux") + '</div><div class="ps-card-name">' + RKUI.escapeHtml(p.n) + '</div><div class="ps-card-dev">' + RKUI.escapeHtml(p.c || "Termux") + '</div><div class="ps-card-sub">' + RKUI.escapeHtml(RKUI.formatBytes(p.s || 0)) + "</div></article>"; }).join("") + "</div>" : "") +
        (packs.length ? '<div class="ps-sec-title"><span>Developer Starter Packs</span><span class="card-sub">1-tap bundles</span></div><div class="ps-shelf">' + packs.map(function (pk, pki) {
          return '<article class="rk-pack-card" data-ps-pack="' + pki + '"><div class="rk-pack-head"><div class="rk-pack-ico">' + RKIcons.generateAppLogo(pk.name, pk.cat) + '</div><div style="min-width:0;flex:1;"><div class="ch-card-name">' + RKUI.escapeHtml(pk.name) + '</div><div class="card-sub">' + pk.readyCount + '/' + pk.pkgs.length + ' live</div></div></div><div class="ch-card-desc">' + RKUI.escapeHtml(pk.desc) + '</div><div class="rk-pack-pills">' + pk.pkgs.slice(0, 4).map(function (n) { return '<span class="rk-pack-pill">' + RKUI.escapeHtml(n) + '</span>'; }).join("") + '</div></article>';
        }).join("") + "</div>" : "") +
        (games.length ? '<div class="ps-sec-title"><span>Top Games</span><span class="card-sub">' + games.length + ' games</span></div><div class="ps-shelf">' + shelfCards(games) + "</div>" : "") +
        (appsList.length ? '<div class="ps-sec-title"><span>Apps &amp; Dev Tools</span><span class="card-sub">' + appsList.length + ' apps</span></div><div class="ps-shelf">' + shelfCards(appsList.slice(0, 12)) + "</div>" : "") +
        (mvnPkgs.length
          ? '<div class="ps-sec-title"><span>Maven Libraries</span><button type="button" class="fd-ghost-btn" id="psAllMavenBtn">See All</button></div>' +
            '<div class="ps-shelf">' + mvnPkgs.map(function (p) {
              return '<article class="ps-card" data-ps-mvn="' + RKUI.escapeHtml(p.id) + '">' +
                '<div class="ps-card-ico">' + RKIcons.generateAppLogo(p.name || p.artifact, p.category) + "</div>" +
                '<div class="ps-card-name">' + RKUI.escapeHtml(p.name || p.artifact) + "</div>" +
                '<div class="ps-card-dev">' + RKUI.escapeHtml(p.category || "Maven") + "</div>" +
                '<div class="ps-card-sub">' + RKUI.escapeHtml(p.version) + "</div>" +
              "</article>";
            }).join("") + "</div>"
          : "") +
        '<div class="ps-gh-banner" id="psOpenGhBtn">' +
          '<div style="min-width:0;flex:1;"><div class="fd-row-title">Connect GitHub Repos &amp; Open-Source APKs</div><div class="card-sub">Join channels, browse live releases, and install directly</div></div>' +
          '<span class="fd-get-btn">Channels</span>' +
        "</div>" +
        '<div class="ps-sec-title"><span>Top Charts</span></div>';

      wireStoreActions(heroSlot);
      const chAll = heroSlot.querySelector("#psAllChBtn");
      if (chAll) chAll.addEventListener("click", function () { switchTab("explore"); RKExplore.setMode("channels"); });
      heroSlot.querySelectorAll("[data-home-ch]").forEach(function (card) {
        card.addEventListener("click", function () {
          const ch = channels[Number(card.getAttribute("data-home-ch"))];
          if (ch) RKExplore.openRepoModal(ch);
        });
      });
      const pxAll = heroSlot.querySelector("#psAllPxBtn"); if (pxAll) pxAll.addEventListener("click", function () { switchTab("explore"); RKExplore.setMode("packages"); }); heroSlot.querySelectorAll("[data-ps-px]").forEach(function (card) { card.addEventListener("click", function () { const pkg = pxSum.featured[Number(card.getAttribute("data-ps-px"))]; if (pkg && window.RKPrimxPkgs) RKPrimxPkgs.openPackageModal(pkg); }); });
      heroSlot.querySelectorAll("[data-pl]").forEach(function (b) {
        b.addEventListener("click", function () {
          const t = b.getAttribute("data-pl");
          if (t === "pkgs") { switchTab("explore"); RKExplore.setMode("packages"); }
          else if (t === "maven") switchTab("maven");
          else if (t === "channels") { switchTab("explore"); RKExplore.setMode("channels"); }
          else { const g = document.getElementById("storeGrid"); if (g) g.scrollIntoView({ behavior: "smooth" }); }
        });
      });
      heroSlot.querySelectorAll("[data-ps-pack]").forEach(function (card) {
        card.addEventListener("click", function () {
          const pk = packs[Number(card.getAttribute("data-ps-pack"))];
          if (pk && window.RKPrimxPkgs) RKPrimxPkgs.openStarterPackModal(pk);
        });
      });
      const mvnAll = heroSlot.querySelector("#psAllMavenBtn");
      if (mvnAll) mvnAll.addEventListener("click", function () { switchTab("maven"); });
      const ghBan = heroSlot.querySelector("#psOpenGhBtn");
      if (ghBan) ghBan.addEventListener("click", function () { switchTab("explore"); RKExplore.setMode("github"); });
      heroSlot.querySelectorAll("[data-ps-mvn]").forEach(function (card) {
        card.addEventListener("click", function () {
          const pkg = RKMaven.getPackages().find(function (x) { return x.id === card.getAttribute("data-ps-mvn"); });
          if (pkg) RKMaven.openPackageModal(pkg);
        });
      });
    } else {
      heroSlot.innerHTML = "";
    }

    const showRank = state.sort !== "latest" || (state.category === "All" && !q);
    grid.innerHTML = rows.map(function (a, idx) {
      const meta = formatMetaLine([a.size || a.fileType, a.stars ? (a.stars + "★") : "", a.downloads ? (a.downloads + "+") : "", a.authorName || ""]);
      return (
        '<article class="fd-row" data-app-det="' + RKUI.escapeHtml(a.id) + '">' +
          (showRank ? '<span class="ps-rank">' + (idx + 1) + "</span>" : "") +
          '<div class="fd-app-ico">' + iconHtml(a) + "</div>" +
          '<div class="fd-row-body">' +
            '<div class="fd-row-title">' + RKUI.escapeHtml(a.name) + "</div>" +
            (a.description ? '<div class="fd-row-desc">' + RKUI.escapeHtml(a.description) + "</div>" : "") +
            (meta ? '<div class="fd-row-meta">' + RKUI.escapeHtml(meta) + "</div>" : "") +
          "</div>" +
          '<div class="fd-row-act">' +
            '<button type="button" class="fd-get-btn" data-app-dl="' + RKUI.escapeHtml(a.id) + '">' + RKIcons.get("download") + "<span>Install</span></button>" +
            (isOwner ? '<button type="button" class="fd-mini-ico" data-app-ed="' + RKUI.escapeHtml(a.id) + '">' + RKIcons.get("edit") + "</button>" : "") +
            (isOwner ? '<button type="button" class="fd-mini-ico danger" data-app-del="' + RKUI.escapeHtml(a.id) + '">' + RKIcons.get("trash") + "</button>" : "") +
          "</div>" +
        "</article>"
      );
    }).join("");
    wireStoreActions(grid);
  }

  function renderUpdates() {
    const el = document.getElementById("updatesFeed");
    const q = state.search.trim().toLowerCase();
    const items = [];

    state.apps.filter(function (a) { return a.status === "approved"; }).forEach(function (a) {
      items.push({ appId: a.id, cloudId: a.cloudId, kind: a.fileType || "APK", name: a.name, sub: a.changelog || a.description || "", version: a.version || "", updatedAt: a.updatedAt || "", url: a.downloadUrl || "", sizeText: a.size || "", icon: iconHtml(a) });
    });
    RKMaven.getPackages().forEach(function (p) {
      const u = RKMaven.buildUrls(p);
      items.push({ appId: "", kind: "MAVEN", name: p.name || p.artifact, sub: p.group + ":" + p.artifact, version: p.version, updatedAt: p.updatedAt || "", url: u.primary, sizeText: "." + u.primaryExt, icon: RKIcons.generateAppLogo(p.name || p.artifact, p.category) });
    });

    items.sort(function (a, b) { return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0); });
    const filtered = items.filter(function (it) { return !q || (it.name + " " + it.sub + " " + it.version + " " + it.kind).toLowerCase().indexOf(q) !== -1; });

    el.innerHTML = filtered.length ? filtered.map(function (it, idx) {
      const meta = formatMetaLine([it.version, it.kind, RKUI.formatDate(it.updatedAt)]);
      return (
        '<article class="fd-row"' + (it.appId ? (' data-upd-open="' + RKUI.escapeHtml(it.appId) + '"') : "") + ">" +
          '<div class="fd-app-ico">' + it.icon + "</div>" +
          '<div class="fd-row-body">' +
            '<div class="fd-row-title">' + RKUI.escapeHtml(it.name) + "</div>" +
            (it.sub ? '<div class="fd-row-desc">' + RKUI.escapeHtml(it.sub) + "</div>" : "") +
            '<div class="fd-row-meta">' + RKUI.escapeHtml(meta) + "</div>" +
          "</div>" +
          '<div class="fd-row-act"><button type="button" class="fd-get-btn" data-upd-dl="' + idx + '">' + RKIcons.get("download") + "<span>Get</span></button></div>" +
        "</article>"
      );
    }).join("") : '<div class="empty-box">No items match your search.</div>';

    el.querySelectorAll("[data-upd-open]").forEach(function (row) {
      row.addEventListener("click", function () {
        const app = state.apps.find(function (x) { return x.id === row.getAttribute("data-upd-open"); });
        if (app) openAppPage(app);
      });
    });
    el.querySelectorAll("[data-upd-dl]").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const it = filtered[Number(b.getAttribute("data-upd-dl"))];
        if (it) startDownload({ name: it.name, version: it.version, url: it.url, type: it.kind, sizeText: it.sizeText, cloudId: it.cloudId });
      });
    });
  }

  function openAppPage(app) {
    const dl = RKUI.safeUrl(app.downloadUrl) || app.downloadUrl || "";
    const shots = (Array.isArray(app.screenshots) ? app.screenshots : []).map(safeMediaUrl).filter(Boolean);
    const versions = Array.isArray(app.versions) ? app.versions.filter(function (v) { return v && v.downloadUrl; }) : [];
    const isOwner = isOwnerActive();
    const u = RKCloud.getUser();
    const canEdit = isOwner || Boolean(u && app.source === "cloud" && u.uid === app.authorUid);
    const repoSlug = RKExplore.parseRepoSlug(app.githubRepo || "");
    const isPrimxPkg = repoSlug.toLowerCase() === "rahulvloger202-max/primx-packages";
    let chJoined = repoSlug ? RKExplore.isChannelConnected(repoSlug) : false;
    let starred = RKCloud.hasStarred(app.id);

    setUrlAppParam(app.id);

    const fp = openFullPage({
      title: app.name,
      secondaryIcon: "share",
      secondaryLabel: "Share",
      customSecondary: true,
      primaryIcon: "download",
      primaryLabel: "Install" + (app.size ? (" (" + app.size + ")") : ""),
      primaryReady: true,
      onClose: function () { setUrlAppParam(""); }
    });

    fp.inner.innerHTML =
      '<div class="det-head-card">' +
        '<div class="det-app-ico">' + iconHtml(app) + "</div>" +
        '<div style="min-width:0;flex:1;">' +
          '<div class="det-title">' + RKUI.escapeHtml(app.name) + "</div>" +
          '<div class="card-sub" style="margin-top:2px;">' +
            (app.authorName
              ? '<button type="button" class="author-pill" id="detAuthorBtn">' + avatarHtml(app.authorName, "", 18) + "<span>" + RKUI.escapeHtml(app.authorName) + "</span></button>"
              : '<span class="pill-badge ok">Official Verified</span>') +
            " • " + RKUI.escapeHtml(app.category || "App") +
          "</div>" +
        "</div>" +
        '<div class="fd-row-act">' +
          '<button type="button" class="fd-mini-ico" id="detStarBtn" title="Star">' + RKIcons.get(starred ? "starFill" : "star") + "</button>" +
          (canEdit ? '<button type="button" class="fd-mini-ico" id="detEditBtn" title="Edit">' + RKIcons.get("edit") + "</button>" : "") +
        "</div>" +
      "</div>" +
      '<div class="ps-stats">' +
        '<div class="ps-stat"><strong id="detRateStat">' + (app.stars ? (app.stars + " ★") : "New") + '</strong><span>Rating</span></div>' +
        '<div class="ps-stat"><strong>' + RKUI.escapeHtml(app.size || "Auto") + '</strong><span>Size</span></div>' +
        '<div class="ps-stat"><strong>' + RKUI.escapeHtml((app.downloads || 0) + "+") + '</strong><span>Installs</span></div>' +
        '<div class="ps-stat"><strong>' + RKUI.escapeHtml(app.fileType || "APK") + '</strong><span>' + RKUI.escapeHtml(app.version || "Latest") + "</span></div>" +
      "</div>" +
      (shots.length
        ? '<div class="ss-strip">' + shots.map(function (s, i) {
            return '<button type="button" class="ss-thumb-btn" data-ss-idx="' + i + '"><img src="' + RKUI.escapeHtml(s) + '" alt="Screenshot ' + (i + 1) + '" loading="lazy" /></button>';
          }).join("") + "</div>"
        : "") +
      (app.description ? '<div class="det-sec-title">About this app</div><p style="color:var(--text);font-size:0.9rem;line-height:1.5;">' + RKUI.escapeHtml(app.description) + "</p>" : "") +
      (app.changelog ? '<div class="det-sec-title">What\'s new</div><p style="color:var(--muted);font-size:0.84rem;line-height:1.45;">' + RKUI.escapeHtml(app.changelog) + "</p>" : "") +
      (isPrimxPkg
        ? '<div class="det-sec-title">PrimX Native APT Setup (com.primx)</div>' +
          '<div class="sub-card">' +
            '<div class="card-sub">Run inside PrimX-IDE Native Terminal (pxp$) to enable apt-arm64:</div>' +
            '<pre class="code-box">' + RKUI.escapeHtml(RKExplore.PRIMX_APT_CMD) + "</pre>" +
            '<div class="card-actions"><button type="button" class="btn btn-primary btn-sm btn-grow" id="detBrowsePxBtn">' + RKIcons.get("package") + '<span>Browse All Packages</span></button><button type="button" class="btn btn-secondary btn-sm" id="detCpPrimxApt">' + RKIcons.get("terminal") + "<span>Copy APT Setup</span></button></div>" +
          "</div>"
        : "") +
      (repoSlug
        ? '<div class="det-sec-title">Connected GitHub Repository</div>' +
          '<div class="gh-repo-card">' +
            '<div class="dl-head">' +
              '<div style="min-width:0;flex:1;"><strong class="mono">' + RKUI.escapeHtml(repoSlug) + '</strong><div class="gh-stat-row" id="detGhStats" style="margin-top:4px;"><span class="gh-stat-pill">' + RKIcons.get("repo") + "<span>Loading stats...</span></span></div></div>" +
              '<button type="button" class="fd-get-btn' + (chJoined ? " joined" : "") + '" id="detChJoinBtn">' + RKIcons.get(chJoined ? "check" : "plus") + "<span>" + (chJoined ? "Connected" : "Connect") + "</span></button>" +
            "</div>" +
            '<div class="card-actions">' +
              '<button type="button" class="btn btn-primary btn-sm btn-grow" id="detOpenChBtn">' + RKIcons.get("package") + "<span>Releases &amp; Files</span></button>" +
              '<a class="btn btn-secondary btn-sm" href="https://github.com/' + RKUI.escapeHtml(repoSlug) + '" target="_blank" rel="noopener noreferrer">' + RKIcons.get("external") + "<span>GitHub</span></a>" +
            "</div>" +
          "</div>" +
          '<details class="ps-dev-more" id="detReadmeWrap"><summary><span>Live README.md</span><span class="card-sub">Tap to read</span></summary><div id="detReadmeSlot" class="readme-box"><div class="card-sub">Loading README.md...</div></div></details>'
        : "") +
      '<div class="det-sec-title">Data safety</div>' +
      '<div class="ps-safety">' +
        '<div class="ps-safe-row">' + RKIcons.get("check") + "<span>" + (app.isOfficial ? "Verified Official RKStudio Release" : "Open-Source / Reviewed Developer Build") + "</span></div>" +
        '<div class="ps-safe-row">' + RKIcons.get("check") + "<span>Direct HTTPS install • Updated " + RKUI.formatDate(app.updatedAt) + "</span></div>" +
      "</div>" +
      (versions.length
        ? '<div class="det-sec-title">Previous Versions (' + versions.length + ')</div><div class="ver-list">' + versions.map(function (v, idx) {
            return '<div class="ver-row"><div style="min-width:0;flex:1;"><strong>' + RKUI.escapeHtml(v.version || "Older") + '</strong><div class="card-sub">' + RKUI.escapeHtml(formatMetaLine([v.size, v.updatedAt ? RKUI.formatDate(v.updatedAt) : ""])) + '</div></div><button type="button" class="fd-get-btn" data-old-ver="' + idx + '">' + RKIcons.get("download") + "<span>Install</span></button></div>";
          }).join("") + "</div>"
        : "") +
      (app.cloudId
        ? '<div class="det-sec-title">Ratings & Reviews</div>' +
          '<div id="revSummaryBox" class="hidden"></div>' +
          '<div class="sub-card" id="revFormBox">' +
            '<div class="star-picker" id="revStarPick">' + [1,2,3,4,5].map(function (n) { return '<button type="button" class="star-pick-btn on" data-st="' + n + '">' + RKIcons.get("starFill") + "</button>"; }).join("") + "</div>" +
            '<textarea id="revTxtIn" placeholder="Write a review..." style="min-height:52px;padding:9px 11px;border-radius:10px;border:1px solid var(--line);background:var(--bg);"></textarea>' +
            '<button type="button" class="btn btn-primary btn-sm" id="revPostBtn">' + RKIcons.get("message") + "<span>Post Review</span></button>" +
          "</div>" +
          '<div id="revListWrap" class="form-stack"></div>'
        : "") +
      '<div class="card-actions" style="justify-content:flex-end;margin-top:4px;"><button type="button" class="link-btn" id="repAppBtn">Flag as inappropriate / broken</button></div>';

    fp.secondaryBtn.addEventListener("click", function () { shareApp(app); });
    fp.primaryBtn.addEventListener("click", function () {
      startDownload({ name: app.name, version: app.version, url: dl, type: app.fileType || "APK", sizeText: app.size, sha256: app.sha256, cloudId: app.cloudId, githubRepo: app.githubRepo });
    });

    const primxAptBtn = fp.inner.querySelector("#detCpPrimxApt");
    if (primxAptBtn) primxAptBtn.addEventListener("click", function () { RKUI.copyText(window.RKPrimxPkgs ? RKPrimxPkgs.buildAptSetupCmd() : RKExplore.PRIMX_APT_CMD, "PrimX APT setup copied"); });
    const detBrowsePx = fp.inner.querySelector("#detBrowsePxBtn"); if (detBrowsePx) detBrowsePx.addEventListener("click", function () { fp.close(); switchTab("explore"); RKExplore.setMode("packages"); });

    if (repoSlug) {
      let liveBranch = "main";
      RKExplore.fetchRepoInfo(repoSlug).then(function (info) {
        liveBranch = info.branch || "main";
        const st = fp.inner.querySelector("#detGhStats");
        if (st) {
          st.innerHTML =
            '<span class="gh-stat-pill">' + RKIcons.get("star") + "<span>" + RKUI.escapeHtml(String(info.stars || 0)) + "</span></span>" +
            '<span class="gh-stat-pill">' + RKIcons.get("repo") + "<span>" + RKUI.escapeHtml(String(info.forks || 0)) + "</span></span>" +
            (info.language ? '<span class="gh-stat-pill">' + RKIcons.get("code") + "<span>" + RKUI.escapeHtml(info.language) + "</span></span>" : "");
        }
      }).catch(function () {});

      const chBtn = fp.inner.querySelector("#detChJoinBtn");
      if (chBtn) {
        chBtn.addEventListener("click", async function () {
          if (chJoined) {
            if (RKExplore.disconnectChannel(repoSlug)) {
              chJoined = false;
              chBtn.classList.remove("joined");
              chBtn.innerHTML = RKIcons.get("plus") + "<span>Connect</span>";
              RKUI.toast("Channel removed", "warn");
            } else {
              RKUI.toast("Official channel stays connected", "ok");
            }
          } else {
            chBtn.disabled = true;
            try {
              await RKExplore.connectChannel(repoSlug);
              chJoined = true;
              chBtn.classList.add("joined");
              chBtn.innerHTML = RKIcons.get("check") + "<span>Connected</span>";
              RKUI.toast("Connected channel!", "ok");
            } catch (err) { RKUI.toast(err.message || "Connect failed", "danger"); }
            finally { chBtn.disabled = false; }
          }
        });
      }

      const openChBtn = fp.inner.querySelector("#detOpenChBtn");
      if (openChBtn) openChBtn.addEventListener("click", function () { RKExplore.openRepoModal(repoSlug); });

      let rmLoaded = false;
      const rmWrap = fp.inner.querySelector("#detReadmeWrap");
      if (rmWrap) {
        rmWrap.addEventListener("toggle", async function () {
          if (!rmWrap.open || rmLoaded) return;
          rmLoaded = true;
          const slot = fp.inner.querySelector("#detReadmeSlot");
          const md = await RKExplore.fetchRepoReadme(repoSlug);
          slot.innerHTML = md ? RKExplore.renderMarkdownHtml(md, repoSlug, liveBranch) : '<div class="card-sub">No README.md found.</div>';
          if (RKExplore.wireReadmeCopy) RKExplore.wireReadmeCopy(slot);
        });
      }
    }

    const starBtn = fp.inner.querySelector("#detStarBtn");
    starBtn.addEventListener("click", async function () {
      starred = await RKCloud.toggleStar(app);
      starBtn.innerHTML = RKIcons.get(starred ? "starFill" : "star");
      RKUI.toast(starred ? "Starred!" : "Star removed", "ok");
    });

    fp.inner.querySelectorAll("[data-ss-idx]").forEach(function (b) {
      b.addEventListener("click", function () { RKMedia.openLightbox(shots, Number(b.getAttribute("data-ss-idx"))); });
    });
    fp.inner.querySelectorAll("[data-old-ver]").forEach(function (b) {
      b.addEventListener("click", function () {
        const v = versions[Number(b.getAttribute("data-old-ver"))];
        if (v) startDownload({ name: app.name, version: v.version, url: v.downloadUrl, type: app.fileType || "APK", sizeText: v.size });
      });
    });
    const edBtn = fp.inner.querySelector("#detEditBtn");
    if (edBtn) edBtn.addEventListener("click", function () { fp.close(); RKStudioPanel.openPublishPage(getCtx(), app, app.source === "github"); });
    const repBtn = fp.inner.querySelector("#repAppBtn");
    if (repBtn) repBtn.addEventListener("click", function () { openReportModal(app); });
    const authBtn = fp.inner.querySelector("#detAuthorBtn");
    if (authBtn) authBtn.addEventListener("click", function () { openAuthorProfile(app.authorName, app.authorUid); });

    if (app.cloudId) {
      let pickedRating = 5;
      const revList = fp.inner.querySelector("#revListWrap");
      fp.inner.querySelectorAll("#revStarPick .star-pick-btn").forEach(function (b) {
        b.addEventListener("click", function () {
          pickedRating = Number(b.getAttribute("data-st") || 5);
          fp.inner.querySelectorAll("#revStarPick .star-pick-btn").forEach(function (x) {
            x.classList.toggle("on", Number(x.getAttribute("data-st")) <= pickedRating);
          });
        });
      });
      async function paintReviews() {
        const list = await RKCloud.fetchAppReviews(app.cloudId);
        const sumBox = fp.inner.querySelector("#revSummaryBox");
        const rateStat = fp.inner.querySelector("#detRateStat");
        if (list.length && sumBox) {
          const counts = [0, 0, 0, 0, 0, 0];
          let sum = 0;
          list.forEach(function (r) { const k = Math.max(1, Math.min(5, Number(r.rating || 5))); counts[k] += 1; sum += k; });
          const avg = (sum / list.length).toFixed(1);
          if (rateStat) rateStat.textContent = avg + " ★";
          sumBox.className = "ps-rate-card";
          sumBox.innerHTML =
            '<div class="ps-rate-big"><strong>' + avg + '</strong><div class="rev-stars">' + "★".repeat(Math.round(Number(avg))) + '</div><div class="card-sub">' + list.length + ' review(s)</div></div>' +
            '<div class="ps-rate-bars">' + [5,4,3,2,1].map(function (n) {
              return '<div class="ps-bar-row"><span>' + n + '</span><div class="ps-bar-track"><div class="ps-bar-fill" style="width:' + Math.round((counts[n] / list.length) * 100) + '%"></div></div></div>';
            }).join("") + "</div>";
        } else if (sumBox) { sumBox.className = "hidden"; }
        revList.innerHTML = list.length ? list.map(function (r) {
          return '<div class="rev-card"><div class="rev-top"><div style="display:flex;align-items:center;gap:8px;">' +
            avatarHtml(r.authorName, r.avatarUrl, 24) + "<strong>" + RKUI.escapeHtml(r.authorName) + '</strong></div><span class="rev-stars">' + "★".repeat(r.rating || 5) + '</span></div><div style="font-size:0.84rem;">' + RKUI.escapeHtml(r.text) + "</div></div>";
        }).join("") : '<div class="card-sub">No reviews yet.</div>';
      }
      fp.inner.querySelector("#revPostBtn").addEventListener("click", async function () {
        const btn = fp.inner.querySelector("#revPostBtn");
        const inp = fp.inner.querySelector("#revTxtIn");
        if (!RKCloud.getUser()) { RKStudioPanel.openAuthModal(getCtx()); return; }
        btn.disabled = true;
        try { await RKCloud.postAppReview(app.cloudId, pickedRating, inp.value); inp.value = ""; RKUI.toast("Review posted!", "ok"); paintReviews(); }
        catch (err) { RKUI.toast(err.message, "danger"); }
        finally { btn.disabled = false; }
      });
      paintReviews();
    }
  }

  function openReportModal(app) {
    if (!RKCloud.getUser()) { RKStudioPanel.openAuthModal(getCtx()); return; }
    let reason = "Broken Link";
    const wrap = document.createElement("div");
    wrap.className = "form-stack";
    wrap.innerHTML =
      '<div class="pill-picker" id="repReasons">' +
        ["Broken Link", "Install Error", "Bug / Crash", "Fake / Spam"].map(function (r, i) {
          return '<button type="button" class="pick-chip' + (i === 0 ? " active" : "") + '" data-rr="' + r + '">' + r + "</button>";
        }).join("") +
      "</div>" +
      '<div class="field"><label>Details (Optional)</label><textarea id="repDetIn" placeholder="Kya problem aa rahi hai?"></textarea></div>' +
      '<button type="button" class="btn btn-danger btn-full" id="repSubBtn">' + RKIcons.get("flag") + "<span>Submit Report</span></button>";
    wrap.querySelectorAll("[data-rr]").forEach(function (b) {
      b.addEventListener("click", function () {
        reason = b.getAttribute("data-rr");
        wrap.querySelectorAll("[data-rr]").forEach(function (x) { x.classList.toggle("active", x === b); });
      });
    });
    wrap.querySelector("#repSubBtn").addEventListener("click", async function () {
      const btn = wrap.querySelector("#repSubBtn");
      btn.disabled = true;
      try {
        await RKCloud.submitAppReport(app, reason, wrap.querySelector("#repDetIn").value);
        RKUI.closeModal();
        RKUI.toast("Report sent to owner", "ok");
      } catch (err) { RKUI.toast(err.message, "danger"); btn.disabled = false; }
    });
    RKUI.openModal({ title: "Report " + app.name, content: wrap, small: true });
  }

  function openAuthorProfile(authorName, authorUid) {
    const tools = state.apps.filter(function (a) {
      return a.status === "approved" && ((authorUid && a.authorUid === authorUid) || a.authorName === authorName);
    });
    const devUrl = new URL(location.href);
    devUrl.search = ""; devUrl.hash = ""; devUrl.searchParams.set("dev", authorName);
    const wrap = document.createElement("div");
    wrap.className = "form-stack";
    wrap.innerHTML =
      '<div class="acc-profile-hero">' + avatarHtml(authorName, "", 60) + "<strong>" + RKUI.escapeHtml(authorName) + '</strong><div class="card-sub">' + tools.length + ' published tool(s)</div><button type="button" class="btn btn-secondary btn-sm" id="cpDevLink">' + RKIcons.get("share") + "<span>Share Profile</span></button></div>" +
      (tools.length ? tools.map(function (a) {
        return '<div class="update-row"><div class="fd-app-ico" style="width:40px;height:40px;">' + iconHtml(a) + '</div><div style="min-width:0;flex:1;"><strong>' + RKUI.escapeHtml(a.name) + '</strong><div class="card-sub">' + RKUI.escapeHtml(formatMetaLine([a.version, a.fileType, a.size])) + '</div></div><button type="button" class="fd-get-btn" data-au-open="' + RKUI.escapeHtml(a.id) + '">Open</button></div>';
      }).join("") : '<div class="empty-box">No published tools yet.</div>');
    RKUI.openModal({ title: "Developer Profile", content: wrap, small: true });
    wrap.querySelector("#cpDevLink").addEventListener("click", function () { RKUI.copyText(devUrl.toString(), "Profile link copied"); });
    wrap.querySelectorAll("[data-au-open]").forEach(function (b) {
      b.addEventListener("click", function () {
        const target = tools.find(function (x) { return x.id === b.getAttribute("data-au-open"); });
        RKUI.closeModal();
        if (target) openAppPage(target);
      });
    });
  }

  function tryOpenDeepLink() {
    if (deepLinkHandled) return;
    const qs = new URLSearchParams(location.search);
    const appId = qs.get("app");
    if (appId) {
      const found = state.apps.find(function (x) { return x.id === appId; });
      if (found) { deepLinkHandled = true; openAppPage(found); }
      return;
    }
    const dev = qs.get("dev");
    if (dev && state.apps.length) {
      deepLinkHandled = true;
      openAuthorProfile(dev, "");
    }
  }

  function openOwnerUnlockModal() {
    const u = RKCloud.getUser();
    const isAdmin = Boolean(u && u.isAdmin);
    const wrap = document.createElement("div");
    wrap.className = "form-stack";
    wrap.innerHTML = isAdmin
      ? '<div class="acc-profile-hero">' +
          avatarHtml(u.name, u.avatarUrl, 56) +
          '<strong>' + RKUI.escapeHtml(u.name) + ' <span class="pill-badge cobalt">Owner</span></strong>' +
          '<div class="card-sub">' + RKUI.escapeHtml(u.email) + "</div>" +
          '<button type="button" class="btn btn-danger btn-sm" id="ownSignOutBtn">Lock & Sign Out</button>' +
        "</div>"
      : '<form id="ownEmailForm" class="form-stack">' +
          '<div class="field"><label>Owner Email</label><input type="email" id="ownEmIn" required value="' + RKUI.escapeHtml((window.RK_CONFIG && window.RK_CONFIG.adminEmail) || "") + '" placeholder="owner@gmail.com" /></div>' +
          '<div class="field"><label>Owner Password</label><input type="password" id="ownPwIn" required minlength="6" placeholder="Password" /></div>' +
          '<button type="submit" class="btn btn-primary btn-full" id="ownLoginBtn">Unlock Owner Mode</button>' +
        "</form>";

    const emForm = wrap.querySelector("#ownEmailForm");
    if (emForm) {
      emForm.addEventListener("submit", async function (ev) {
        ev.preventDefault();
        const btn = wrap.querySelector("#ownLoginBtn");
        btn.disabled = true;
        btn.textContent = "Verifying...";
        try {
          const logged = await RKCloud.signIn(wrap.querySelector("#ownEmIn").value.trim(), wrap.querySelector("#ownPwIn").value);
          if (!logged || !logged.isAdmin) { await RKCloud.signOut(); throw new Error("Ye email Owner account nahi hai."); }
          syncAccountBtn();
          syncOwnerUi();
          await syncAll();
          RKUI.closeModal();
          RKUI.toast("Owner Mode unlocked!", "ok");
        } catch (err) {
          RKUI.toast(err.message || "Login failed", "danger");
          btn.disabled = false;
          btn.textContent = "Unlock Owner Mode";
        }
      });
    }
    const outBtn = wrap.querySelector("#ownSignOutBtn");
    if (outBtn) outBtn.addEventListener("click", async function () { await RKCloud.signOut(); lockOwnerMode(); RKUI.closeModal(); });
    RKUI.openModal({ title: "Owner Login", content: wrap, small: true });
  }

  function lockOwnerMode() {
    RKGithub.clearConfig();
    syncOwnerUi();
    rebuildMergedApps();
    renderStore();
    renderUpdates();
    RKUI.toast("Owner Mode locked", "warn");
  }

  async function openModerationPage() {
    if (!isOwnerActive()) { openOwnerUnlockModal(); return; }
    const fp = openFullPage({ title: "Pending & Queue", hideFooter: true });

    async function paint() {
      const u = RKCloud.getUser();
      if (!u || !u.isAdmin) {
        fp.inner.innerHTML =
          '<div class="sub-card">' +
            '<strong>Admin Sign-In Required for Cloud Queue</strong>' +
            '<p class="card-sub">Sign in with your admin Gmail (' + RKUI.escapeHtml((window.RK_CONFIG && window.RK_CONFIG.adminEmail) || "admin") + ') to approve or reject community developer uploads.</p>' +
            '<button type="button" class="btn btn-primary btn-full" id="modSignBtn">Sign In as Admin</button>' +
          "</div>";
        fp.inner.querySelector("#modSignBtn").addEventListener("click", function () { fp.close(); RKStudioPanel.openAuthModal(getCtx()); });
        return;
      }

      fp.inner.innerHTML = '<div class="empty-box">Loading queue...</div>';
      state.cloudApps = await RKCloud.fetchCloudApps(true);
      const reports = await RKCloud.fetchAppReports();
      rebuildMergedApps();
      const pending = state.cloudApps.filter(function (a) { return a.status === "pending"; });
      const titleEl = fp.el.querySelector(".fp-head h3");
      if (titleEl) titleEl.textContent = "Queue (" + pending.length + ") • Reports (" + reports.length + ")";

      const repHtml = reports.length ? ('<div class="det-sec-title">User Reports (' + reports.length + ')</div>' + reports.map(function (r) {
        return '<div class="sub-card"><div class="dl-head"><strong>' + RKUI.escapeHtml(r.appName) + '</strong><span class="pill-badge orange">' + RKUI.escapeHtml(r.reason) + '</span></div>' +
          (r.details ? '<div class="card-sub">' + RKUI.escapeHtml(r.details) + "</div>" : "") +
          '<div class="dl-head"><span class="card-sub">By ' + RKUI.escapeHtml(r.reporterName || "User") + '</span><button type="button" class="btn btn-secondary btn-sm" data-rep-res="' + RKUI.escapeHtml(r.id) + '">Resolve</button></div></div>';
      }).join("")) : "";

      if (!pending.length) {
        fp.inner.innerHTML = (repHtml || "") + '<div class="empty-box">No pending community uploads.</div>';
        fp.inner.querySelectorAll("[data-rep-res]").forEach(function (b) {
          b.addEventListener("click", async function () {
            await RKCloud.resolveAppReport(b.getAttribute("data-rep-res"));
            RKUI.toast("Report resolved", "ok");
            paint();
          });
        });
        return;
      }

      fp.inner.innerHTML = (repHtml || "") + '<div class="det-sec-title">Pending Apps (' + pending.length + ')</div>' + pending.map(function (a, idx) {
        const meta = formatMetaLine([a.category, a.version, a.fileType, a.size, "by " + a.authorName]);
        return (
          '<div class="sub-card">' +
            '<div class="fd-row-title">' + RKUI.escapeHtml(a.name) + "</div>" +
            '<div class="card-sub">' + RKUI.escapeHtml(meta) + "</div>" +
            '<div class="code-box">' + RKUI.escapeHtml(a.downloadUrl) + "</div>" +
            (a.description ? '<p class="card-sub">' + RKUI.escapeHtml(a.description) + "</p>" : "") +
            '<div class="card-actions">' +
              '<button type="button" class="btn btn-ok btn-sm btn-grow" data-mod-ok="' + idx + '">' + RKIcons.get("check") + "<span>Approve</span></button>" +
              '<button type="button" class="btn btn-danger btn-sm" data-mod-no="' + idx + '">' + RKIcons.get("trash") + "<span>Reject</span></button>" +
            "</div>" +
          "</div>"
        );
      }).join("");

      fp.inner.querySelectorAll("[data-rep-res]").forEach(function (b) {
        b.addEventListener("click", async function () {
          await RKCloud.resolveAppReport(b.getAttribute("data-rep-res"));
          RKUI.toast("Report resolved", "ok");
          paint();
        });
      });
      fp.inner.querySelectorAll("[data-mod-ok]").forEach(function (b) {
        b.addEventListener("click", async function () {
          const item = pending[Number(b.getAttribute("data-mod-ok"))];
          b.disabled = true;
          try {
            await RKCloud.moderateCloudApp(item.cloudId, { status: "approved" });
            RKUI.toast("Approved " + item.name, "ok");
            await syncAll();
            paint();
          } catch (err) { RKUI.toast(err.message, "danger"); b.disabled = false; }
        });
      });
      fp.inner.querySelectorAll("[data-mod-no]").forEach(function (b) {
        b.addEventListener("click", function () {
          const item = pending[Number(b.getAttribute("data-mod-no"))];
          if (!item) return;
          let picked = "Broken Download Link";
          const wrap = document.createElement("div");
          wrap.className = "form-stack";
          wrap.innerHTML =
            '<div class="pill-picker">' +
              ["Broken Download Link", "Invalid / Corrupt APK", "Missing Details", "Spam / Duplicate"].map(function (r, i) {
                return '<button type="button" class="pick-chip' + (i === 0 ? " active" : "") + '" data-rj="' + r + '">' + r + "</button>";
              }).join("") +
            "</div>" +
            '<div class="field"><label>Custom Note (Optional)</label><input type="text" id="rjNoteIn" placeholder="Developer ko kya fix karna hai?" /></div>' +
            '<button type="button" class="btn btn-danger btn-full" id="rjSendBtn">Reject & Notify Developer</button>' +
            '<button type="button" class="btn btn-secondary btn-full" id="rjDelBtn">Delete Permanently</button>';
          wrap.querySelectorAll("[data-rj]").forEach(function (x) {
            x.addEventListener("click", function () {
              picked = x.getAttribute("data-rj");
              wrap.querySelectorAll("[data-rj]").forEach(function (y) { y.classList.toggle("active", y === x); });
            });
          });
          wrap.querySelector("#rjSendBtn").addEventListener("click", async function () {
            const extra = wrap.querySelector("#rjNoteIn").value.trim();
            try {
              await RKCloud.moderateCloudApp(item.cloudId, { status: "rejected", rejectReason: extra ? (picked + " — " + extra) : picked });
              RKUI.closeModal();
              RKUI.toast("Rejected with reason", "warn");
              await syncAll();
              paint();
            } catch (err) { RKUI.toast(err.message, "danger"); }
          });
          wrap.querySelector("#rjDelBtn").addEventListener("click", async function () {
            try {
              await RKCloud.deleteCloudApp(item.cloudId);
              RKUI.closeModal();
              RKUI.toast("Deleted " + item.name, "warn");
              await syncAll();
              paint();
            } catch (err) { RKUI.toast(err.message, "danger"); }
          });
          RKUI.openModal({ title: "Reject " + item.name, content: wrap, small: true });
        });
      });
    }

    paint();
  }

  function openManagePublishedPage() {
    if (!isOwnerActive()) { openOwnerUnlockModal(); return; }
    const fp = openFullPage({ title: "Manage All (" + state.apps.length + ")", hideFooter: true });

    function paint() {
      const headTitle = fp.el.querySelector(".fp-head h3");
      if (headTitle) headTitle.textContent = "Manage All (" + state.apps.length + ")";
      if (!state.apps.length) {
        fp.inner.innerHTML = '<div class="empty-box">No published tools yet.</div>';
        return;
      }
      fp.inner.innerHTML =
        '<button type="button" class="btn btn-primary btn-full" id="mgAddNew">' + RKIcons.get("upload") + "<span>Publish Official Tool</span></button>" +
        state.apps.map(function (a) {
          const meta = formatMetaLine([a.version, a.fileType, a.size, a.source === "cloud" ? ("Cloud • " + a.status) : "Official"]);
          return (
            '<div class="update-row">' +
              '<div class="fd-app-ico" style="width:42px;height:42px;">' + iconHtml(a) + "</div>" +
              '<div style="min-width:0;flex:1;">' +
                '<div class="fd-row-title">' + RKUI.escapeHtml(a.name) + (a.featured ? ' <span class="pill-badge cobalt">Top</span>' : "") + "</div>" +
                '<div class="card-sub">' + RKUI.escapeHtml(meta) + "</div>" +
              "</div>" +
              '<div class="fd-row-act">' +
                '<button type="button" class="fd-mini-ico" data-mg-sh="' + RKUI.escapeHtml(a.id) + '">' + RKIcons.get("share") + "</button>" +
                '<button type="button" class="fd-mini-ico" data-mg-ed="' + RKUI.escapeHtml(a.id) + '">' + RKIcons.get("edit") + "</button>" +
                '<button type="button" class="fd-mini-ico danger" data-mg-del="' + RKUI.escapeHtml(a.id) + '">' + RKIcons.get("trash") + "</button>" +
              "</div>" +
            "</div>"
          );
        }).join("");

      fp.inner.querySelector("#mgAddNew").addEventListener("click", function () { fp.close(); RKStudioPanel.openPublishPage(getCtx(), null, true); });
      fp.inner.querySelectorAll("[data-mg-sh]").forEach(function (b) {
        b.addEventListener("click", function () { const app = state.apps.find(function (x) { return x.id === b.getAttribute("data-mg-sh"); }); if (app) shareApp(app); });
      });
      fp.inner.querySelectorAll("[data-mg-ed]").forEach(function (b) {
        b.addEventListener("click", function () { const app = state.apps.find(function (x) { return x.id === b.getAttribute("data-mg-ed"); }); if (app) { fp.close(); RKStudioPanel.openPublishPage(getCtx(), app, app.source === "github"); } });
      });
      fp.inner.querySelectorAll("[data-mg-del]").forEach(function (b) {
        b.addEventListener("click", async function () { if (await deleteApp(b.getAttribute("data-mg-del"))) paint(); });
      });
    }

    paint();
  }

  async function openImportGitHubModal() {
    if (!RKGithub.loadConfig().connected) { openOwnerUnlockModal(); return; }
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML = '<div class="card-sub">Scanning your GitHub releases...</div>';
    RKUI.openModal({ title: "Import from GitHub", content: box });

    try {
      const assets = await RKGithub.fetchAllOwnerReleases();
      if (!assets.length) { box.innerHTML = '<div class="empty-box">No release files found.</div>'; return; }
      box.innerHTML = assets.map(function (it, i) {
        const exists = state.apps.some(function (a) { return a.downloadUrl === it.downloadUrl || a.id === it.id; });
        return '<div class="update-row"><div style="min-width:0;flex:1;"><strong>' + RKUI.escapeHtml(it.name) + '</strong><div class="card-sub">' + RKUI.escapeHtml(formatMetaLine([it.version, it.fileType, it.size])) + "</div></div>" +
          (exists ? '<span class="pill-badge ok">Live</span>' : '<button type="button" class="btn btn-primary btn-sm" data-imp-idx="' + i + '">Publish</button>') + "</div>";
      }).join("");

      box.querySelectorAll("[data-imp-idx]").forEach(function (b) {
        b.addEventListener("click", async function () {
          const picked = assets[Number(b.getAttribute("data-imp-idx"))];
          b.disabled = true;
          b.textContent = "Adding...";
          try {
            const catalog = await RKGithub.readCatalogFromGitHub();
            const apps = Array.isArray(catalog.apps) ? catalog.apps : [];
            if (!apps.some(function (x) { return x.id === picked.id; })) apps.unshift(picked);
            await RKGithub.saveCatalogToGitHub({ apps: apps }, "Publish " + picked.name);
            await syncAll();
            b.textContent = "Live";
            RKUI.toast("Published " + picked.name, "ok");
          } catch (err) { b.disabled = false; b.textContent = "Retry"; RKUI.toast(err.message, "danger"); }
        });
      });
    } catch (err) { box.innerHTML = '<div class="empty-box">' + RKUI.escapeHtml(err.message) + "</div>"; }
  }

  function openApiAndTermuxModal() {
    const cmd = 'bash /sdcard/RK-Studio/rk-upload.sh /sdcard/Download/app.apk';
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="sub-card">' +
        '<strong>Render Master API</strong>' +
        '<div class="card-sub mono">' + RKUI.escapeHtml(RKCloud.MASTER_API) + "</div>" +
        '<button type="button" class="btn btn-primary btn-sm" id="chkApiBtn">Check Server Health</button>' +
        '<pre id="apiHealthOut" class="code-box hidden"></pre>' +
      "</div>" +
      '<div class="sub-card">' +
        '<strong>PrimX Native APT Repo (apt-arm64)</strong>' +
        '<pre class="code-box">' + RKUI.escapeHtml(RKExplore.PRIMX_APT_CMD) + "</pre>" +
        '<button type="button" class="btn btn-secondary btn-sm" id="cpPrimxAptModal">' + RKIcons.get("terminal") + "<span>Copy APT Setup</span></button>" +
      "</div>" +
      '<div class="sub-card">' +
        '<strong>Termux Upload Script</strong>' +
        '<pre class="code-box">' + RKUI.escapeHtml(cmd) + "</pre>" +
        '<button type="button" class="btn btn-secondary btn-sm" id="cpTermuxCmd">' + RKIcons.get("copy") + "<span>Copy Command</span></button>" +
      "</div>";

    box.querySelector("#cpPrimxAptModal").addEventListener("click", function () { RKUI.copyText(RKExplore.PRIMX_APT_CMD, "PrimX APT setup copied"); });
    box.querySelector("#cpTermuxCmd").addEventListener("click", function () { RKUI.copyText(cmd, "Command copied"); });
    box.querySelector("#chkApiBtn").addEventListener("click", async function () {
      const out = box.querySelector("#apiHealthOut");
      out.classList.remove("hidden");
      out.textContent = "Checking (cold start may take ~40s)...";
      try {
        const res = await RKCloud.checkMasterHealth();
        out.textContent = JSON.stringify(res, null, 2);
        RKUI.toast("Master API online (" + res.latencyMs + "ms)", "ok");
      } catch (err) {
        out.textContent = err.message;
        RKUI.toast(err.message, "danger");
      }
    });
    RKUI.openModal({ title: "API & Termux", content: box, small: true });
  }

  async function deleteApp(id) {
    const app = state.apps.find(function (x) { return x.id === id; });
    if (!app) return false;
    const ok = await confirmOverlay("Delete " + app.name + "?", "Remove permanently?", "Delete");
    if (!ok) return false;
    try {
      if (app.source === "showcase") {
        markDeletedLocal(id, app.downloadUrl);
      } else if (app.source === "cloud" && app.cloudId) {
        await RKCloud.deleteCloudApp(app.cloudId);
        state.cloudApps = state.cloudApps.filter(function (x) { return x.cloudId !== app.cloudId; });
      } else {
        if (!RKGithub.loadConfig().connected) {
          markDeletedLocal(id, app.downloadUrl);
          state.ghApps = state.ghApps.filter(function (x) { return x.id !== id; });
          saveCachedApps(state.ghApps);
        } else {
          const catalog = await RKGithub.readCatalogFromGitHub();
          const apps = (Array.isArray(catalog.apps) ? catalog.apps : []).filter(function (x) {
            return x.id !== id && (!app.downloadUrl || x.downloadUrl !== app.downloadUrl);
          });
          await RKGithub.saveCatalogToGitHub({ apps: apps }, "Delete " + app.name);
          markDeletedLocal(id, app.downloadUrl);
          state.ghApps = apps;
          saveCachedApps(apps);
        }
      }
      rebuildMergedApps();
      renderStore();
      renderUpdates();
      RKUI.toast("Removed " + app.name, "warn");
      return true;
    } catch (err) { RKUI.toast(err.message, "danger"); return false; }
  }

  async function syncAll() {
    let loadedGh = false;
    if (RKGithub.loadConfig().connected) {
      try {
        const live = await RKGithub.readCatalogFromGitHub();
        if (Array.isArray(live.apps)) {
          state.ghApps = filterDeletedGuard(live.apps);
          saveCachedApps(state.ghApps);
          loadedGh = true;
        }
      } catch (e) {}
    }
    if (!loadedGh) {
      try {
        const res = await fetch("./data/catalog.json?t=" + Date.now(), { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.apps)) {
            state.ghApps = filterDeletedGuard(data.apps);
            saveCachedApps(state.ghApps);
          }
        }
      } catch (e) {}
    }

    try {
      const includeAll = RKGithub.loadConfig().connected || Boolean(RKCloud.getUser() && RKCloud.getUser().isAdmin);
      state.cloudApps = await RKCloud.fetchCloudApps(includeAll);
    } catch (e) {}

    rebuildMergedApps();
    syncAccountBtn();
    renderStore();
    renderUpdates();
    tryOpenDeepLink();
    RKMaven.syncRemote(function () { renderUpdates(); });
    if (window.RKPrimxPkgs) RKPrimxPkgs.sync(false);
  }

  function getCtx() {
    return {
      openFullPage: openFullPage,
      confirmOverlay: confirmOverlay,
      openIconActionSheet: openIconActionSheet,
      iconHtml: iconHtml,
      avatarHtml: avatarHtml,
      fitSvg: fitSvg,
      safeMediaUrl: safeMediaUrl,
      isValidHttpUrl: isValidHttpUrl,
      formatMetaLine: formatMetaLine,
      getAllApps: function () { return state.apps.slice(); },
      refreshAll: syncAll,
      deleteApp: deleteApp,
      syncAccountBtn: syncAccountBtn,
      openOwnerUnlock: openOwnerUnlockModal
    };
  }

  function init() {
    RKUI.initTheme();
    RKCloud.init();
    RKCloud.onAuthChange(function () {
      syncAccountBtn();
      syncOwnerUi();
      syncAll();
    });

    hydrateIcons();
    RKDownloader.wire();
    RKMaven.wire();
    RKExplore.wire({
      onStartDownload: startDownload,
      onQuickPublish: function (prefill) { RKStudioPanel.openPublishPage(getCtx(), prefill, RKGithub.loadConfig().connected); },
      onChannelsChange: function () { renderStore(); }
    });
    if (window.RKPrimxPkgs) RKPrimxPkgs.wire({ onStartDownload: startDownload, onUpdate: function () { renderStore(); } });
    if (window.RKOmniSearch) RKOmniSearch.wire({ getApps: function () { return state.apps.slice(); }, openApp: openAppPage, startDownload: startDownload, switchTab: switchTab, iconHtml: iconHtml });

    rebuildMergedApps();
    renderStore();
    renderUpdates();
    tryOpenDeepLink();

    document.getElementById("accountBtn").addEventListener("click", function () {
      if (RKCloud.getUser()) RKStudioPanel.openDeveloperHub(getCtx());
      else RKStudioPanel.openAuthModal(getCtx());
    });
    const themeBtn = document.getElementById("themeToggleBtn");
    if (themeBtn) themeBtn.addEventListener("click", function () { RKUI.toggleTheme(); syncThemeBtn(); });
    document.querySelectorAll("#storeSortStrip .pick-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("#storeSortStrip .pick-chip").forEach(function (c) { c.classList.remove("active"); });
        b.classList.add("active");
        state.sort = b.getAttribute("data-sort") || "latest";
        renderStore();
      });
    });

    const drawer = document.getElementById("searchDrawer");
    const searchIn = document.getElementById("globalSearch");
    document.getElementById("searchToggleBtn").addEventListener("click", function () {
      const isHidden = drawer.classList.toggle("hidden");
      if (!isHidden) searchIn.focus();
    });
    document.getElementById("closeSearchBtn").addEventListener("click", function () {
      searchIn.value = "";
      state.search = "";
      drawer.classList.add("hidden");
      renderStore();
      RKMaven.setSearch(""); if (window.RKPrimxPkgs) RKPrimxPkgs.setSearch(""); if (window.RKOmniSearch) RKOmniSearch.close();
      renderUpdates();
    });
    searchIn.addEventListener("input", function () {
      state.search = searchIn.value;
      renderStore();
      RKMaven.setSearch(state.search); if (window.RKPrimxPkgs) RKPrimxPkgs.setSearch(state.search); if (window.RKOmniSearch) RKOmniSearch.query(state.search);
      renderUpdates();
    });
    searchIn.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter") return;
      const val = searchIn.value.trim();
      if (!val) return;
      if (val.indexOf(":") !== -1) {
        ev.preventDefault();
        switchTab("maven");
        const box = document.getElementById("mvnResolverBox");
        const coordIn = document.getElementById("mvnCoordInput");
        const findBtn = document.getElementById("mvnSearchBtn");
        if (box) box.classList.remove("hidden");
        if (coordIn) coordIn.value = val;
        if (findBtn) findBtn.click();
      } else if (state.tab === "explore") {
        ev.preventDefault();
        RKExplore.search(val);
      }
    });

    document.getElementById("brandHomeBtn").addEventListener("click", function () {
      state.brandTapCount += 1;
      clearTimeout(state.brandTapTimer);
      if (state.brandTapCount >= 5) {
        state.brandTapCount = 0;
        openOwnerUnlockModal();
        return;
      }
      state.brandTapTimer = setTimeout(function () { state.brandTapCount = 0; }, 1600);
      switchTab("store");
    });

    if (location.hash === "#studio") openOwnerUnlockModal();

    document.querySelectorAll(".fd-nav-btn").forEach(function (b) {
      b.addEventListener("click", function () { switchTab(b.getAttribute("data-tab")); });
    });

    document.querySelectorAll("#storeCatStrip .fd-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("#storeCatStrip .fd-chip").forEach(function (c) { c.classList.remove("active"); });
        b.classList.add("active");
        state.category = b.getAttribute("data-cat") || "All";
        renderStore();
      });
    });

    const fabWrap = document.getElementById("fabWrap");
    if (fabWrap) {
      const bind = function (id, fn) {
        const el = document.getElementById(id);
        if (el) el.addEventListener("click", fn);
      };
      bind("fabMainBtn", function () { fabWrap.classList.toggle("open"); });
      bind("fabPublishBtn", function () { fabWrap.classList.remove("open"); RKStudioPanel.openPublishPage(getCtx(), null, false); });
      bind("fabModBtn", function () { fabWrap.classList.remove("open"); openModerationPage(); });
      bind("fabManageBtn", function () { fabWrap.classList.remove("open"); openManagePublishedPage(); });
      bind("fabSyncGhBtn", function () { fabWrap.classList.remove("open"); openImportGitHubModal(); });
      bind("fabApiBtn", function () { fabWrap.classList.remove("open"); openApiAndTermuxModal(); });
      bind("fabLockBtn", function () { fabWrap.classList.remove("open"); lockOwnerMode(); });
    }
    const updSync = document.getElementById("updatesSyncBtn");
    if (updSync) updSync.addEventListener("click", function () { RKUI.toast("Refreshing...", "ok"); syncAll(); });

    RKCloud.warmUpMasterApi();
    syncAll();
  }

  init();
})();