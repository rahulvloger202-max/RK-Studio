window.RKExplore = (function () {
  "use strict";

  const CHANNELS_KEY = "rk_repo_channels_v1";
  const PRIMX_APT_CMD =
    'echo "deb [trusted=yes] https://github.com/rahulvloger202-max/primx-packages/releases/download/apt-arm64 ./" > "$PREFIX/etc/apt/sources.list" && apt-get update';

  const OFFICIAL_CHANNELS = [
    {
      slug: "rahulvloger202-max/RK-Studio",
      fullName: "rahulvloger202-max/RK-Studio",
      name: "RKStudio & PrimX-IDE",
      owner: "rahulvloger202-max",
      avatar: "builtin:primx",
      category: "IDEs",
      description: "Official PrimX-IDE APK releases, RKStudio Store catalog, and on-device Android tools.",
      stars: 0,
      forks: 0,
      language: "Java",
      branch: "main",
      htmlUrl: "https://github.com/rahulvloger202-max/RK-Studio",
      official: true
    },
    {
      slug: "rahulvloger202-max/primx-packages",
      fullName: "rahulvloger202-max/primx-packages",
      name: "PrimX Native APT & Bootstrap",
      owner: "rahulvloger202-max",
      avatar: "builtin:primx",
      category: "Termux",
      description: "100% Native com.primx arm64 Termux bootstrap (zero PRoot) and live apt-arm64 packages.",
      stars: 0,
      forks: 0,
      language: "Shell",
      branch: "main",
      htmlUrl: "https://github.com/rahulvloger202-max/primx-packages",
      official: true
    },
    {
      slug: "termux/termux-app",
      fullName: "termux/termux-app",
      name: "Termux Official",
      owner: "termux",
      avatar: "https://github.com/termux.png?size=160",
      category: "Termux",
      description: "Android terminal emulator and Linux environment app.",
      stars: 0,
      forks: 0,
      language: "Java",
      branch: "master",
      htmlUrl: "https://github.com/termux/termux-app",
      official: true
    },
    {
      slug: "Anuken/Mindustry",
      fullName: "Anuken/Mindustry",
      name: "Mindustry Game",
      owner: "Anuken",
      avatar: "https://github.com/Anuken.png?size=160",
      category: "Games",
      description: "Open-source sandbox tower-defense & factory automation game.",
      stars: 0,
      forks: 0,
      language: "Java",
      branch: "master",
      htmlUrl: "https://github.com/Anuken/Mindustry",
      official: true
    },
    {
      slug: "deadlyjack/Acode",
      fullName: "deadlyjack/Acode",
      name: "Acode Editor",
      owner: "deadlyjack",
      avatar: "https://github.com/deadlyjack.png?size=160",
      category: "IDEs",
      description: "Powerful open-source code editor for Android.",
      stars: 0,
      forks: 0,
      language: "JavaScript",
      branch: "main",
      htmlUrl: "https://github.com/deadlyjack/Acode",
      official: true
    },
    {
      slug: "RikkaApps/Shizuku",
      fullName: "RikkaApps/Shizuku",
      name: "Shizuku ADB",
      owner: "RikkaApps",
      avatar: "https://github.com/RikkaApps.png?size=160",
      category: "Tools",
      description: "Use system APIs directly via ADB wireless debugging without root.",
      stars: 0,
      forks: 0,
      language: "Kotlin",
      branch: "master",
      htmlUrl: "https://github.com/RikkaApps/Shizuku",
      official: true
    },
    {
      slug: "TeamNewPipe/NewPipe",
      fullName: "TeamNewPipe/NewPipe",
      name: "NewPipe",
      owner: "TeamNewPipe",
      avatar: "https://github.com/TeamNewPipe.png?size=160",
      category: "Open Source",
      description: "Lightweight privacy-first streaming frontend for Android.",
      stars: 0,
      forks: 0,
      language: "Java",
      branch: "dev",
      htmlUrl: "https://github.com/TeamNewPipe/NewPipe",
      official: true
    }
  ];

  const searchCache = new Map();
  const repoCache = new Map();
  const releaseCache = new Map();
  const releasesListCache = new Map();
  const readmeCache = new Map();

  let initialized = false;
  let loadedSearchOnce = false;
  let exploreMode = "channels";
  let currentQuery = "android apk open source";
  let customChannels = loadLocalChannels();
  let cloudChannels = [];
  let callbacks = {
    onQuickPublish: null,
    onStartDownload: null,
    onChannelsChange: null
  };

  function authHeaders() {
    const h = { Accept: "application/vnd.github+json" };
    try {
      const cfg = RKGithub.loadConfig();
      if (cfg && cfg.token) h.Authorization = "Bearer " + cfg.token;
    } catch (e) {}
    return h;
  }

  function canPublishToStore() {
    try {
      if (RKGithub.loadConfig().connected) return true;
      if (window.RKCloud && RKCloud.getUser()) return true;
    } catch (e) {}
    return false;
  }

  function parseRepoSlug(raw) {
    const clean = String(raw || "").trim()
      .replace(new RegExp("^https?://(www\\.)?github\\.com/", "i"), "")
      .replace(/\.git$/i, "")
      .replace(/^\/+/, "")
      .replace(/\/+$/, "");
    const parts = clean.split("/").filter(Boolean);
    if (parts.length < 2) return "";
    const owner = parts[0].replace(/[^A-Za-z0-9._-]/g, "");
    const repo = parts[1].replace(/[^A-Za-z0-9._-]/g, "");
    return owner && repo ? (owner + "/" + repo) : "";
  }

  function formatStars(n) {
    const num = Number(n || 0);
    if (num >= 1000) return (num / 1000).toFixed(num >= 10000 ? 0 : 1) + "k";
    return String(num);
  }

  function guessTypeAndCat(fileName, repoName, desc) {
    const low = String(fileName || "").toLowerCase();
    const hay = (fileName + " " + repoName + " " + desc).toLowerCase();
    if (low.endsWith(".apk")) {
      if (/game|mindustry|dungeon|unciv|rpg|arcade|racing|chess/.test(hay)) return { fileType: "APK", category: "Games" };
      if (/ide|editor|code|studio|primx/.test(hay)) return { fileType: "APK", category: "IDEs" };
      if (/termux/.test(hay)) return { fileType: "APK", category: "Termux" };
      return { fileType: "APK", category: "APKs" };
    }
    if (low.endsWith(".jar") || low.endsWith(".aar")) {
      return { fileType: "JAR", category: "Compilers" };
    }
    if (low.endsWith(".sh")) {
      return { fileType: "SCRIPT", category: /termux|primx/.test(hay) ? "Termux" : "Scripts" };
    }
    if (low.endsWith(".zip") || low.endsWith(".gz") || low.endsWith(".xz") || low.endsWith(".deb")) {
      return { fileType: low.endsWith(".deb") ? "DEB" : "ZIP", category: /termux|proot|primx|bootstrap|apt/.test(hay) ? "Termux" : "Tools" };
    }
    return { fileType: "BIN", category: "Open Source" };
  }

  function loadLocalChannels() {
    try {
      const raw = localStorage.getItem(CHANNELS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(function (c) { return c && c.slug; }) : [];
    } catch (e) {
      return [];
    }
  }

  function saveLocalChannels() {
    try { localStorage.setItem(CHANNELS_KEY, JSON.stringify(customChannels.slice(0, 40))); } catch (e) {}
  }

  function getChannels() {
    const seen = new Set();
    const merged = [];
    function pushItem(ch, isOfficial, isCustom) {
      const slug = parseRepoSlug(ch.slug || ch.fullName);
      if (!slug) return;
      const key = slug.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(Object.assign({
        slug: slug,
        fullName: slug,
        name: ch.name || slug.split("/")[1],
        owner: ch.owner || slug.split("/")[0],
        avatar: ch.avatar || "",
        category: ch.category || "Open Source",
        description: ch.description || "",
        stars: Number(ch.stars || 0),
        forks: Number(ch.forks || 0),
        language: ch.language || "",
        branch: ch.branch || "main",
        htmlUrl: ch.htmlUrl || ("https://github.com/" + slug),
        official: Boolean(isOfficial),
        custom: Boolean(isCustom)
      }, ch, { slug: slug, fullName: slug, official: Boolean(isOfficial), custom: Boolean(isCustom) }));
    }

    OFFICIAL_CHANNELS.forEach(function (c) { pushItem(c, true, false); });
    customChannels.forEach(function (c) { pushItem(c, false, true); });
    cloudChannels.forEach(function (c) { pushItem(c, false, false); });
    return merged;
  }

  function isChannelConnected(slug) {
    const key = parseRepoSlug(slug).toLowerCase();
    if (!key) return false;
    return getChannels().some(function (c) { return c.slug.toLowerCase() === key; });
  }

  function isOfficialChannel(slug) {
    const key = parseRepoSlug(slug).toLowerCase();
    return OFFICIAL_CHANNELS.some(function (c) { return c.slug.toLowerCase() === key; });
  }

  function notifyChannelsChanged() {
    renderChannels();
    if (typeof callbacks.onChannelsChange === "function") callbacks.onChannelsChange(getChannels());
  }

  async function syncCloudChannels() {
    if (!window.RKCloud || typeof RKCloud.fetchCloudChannels !== "function") return;
    try {
      const list = await RKCloud.fetchCloudChannels();
      if (Array.isArray(list)) {
        cloudChannels = list;
        notifyChannelsChanged();
      }
    } catch (e) {}
  }

  async function fetchRepoInfo(slugOrUrl) {
    const slug = parseRepoSlug(slugOrUrl);
    if (!slug) throw new Error("Enter valid owner/repo (e.g. termux/termux-app).");
    const key = slug.toLowerCase();
    if (repoCache.has(key)) return repoCache.get(key);

    const res = await fetch("https://api.github.com/repos/" + slug, { headers: authHeaders() });
    if (res.status === 404) throw new Error("Repository not found: " + slug);
    if (res.status === 403) throw new Error("GitHub API rate limit hit. Try again shortly.");
    if (!res.ok) throw new Error("GitHub repo error (" + res.status + ")");
    const it = await res.json();
    const meta = guessTypeAndCat("", it.name || "", it.description || "");
    const obj = {
      slug: String(it.full_name || slug),
      fullName: String(it.full_name || slug),
      name: String(it.name || slug.split("/")[1]),
      owner: String((it.owner && it.owner.login) || slug.split("/")[0]),
      avatar: String((it.owner && it.owner.avatar_url) || ""),
      description: String(it.description || ""),
      category: meta.category,
      stars: Number(it.stargazers_count || 0),
      forks: Number(it.forks_count || 0),
      language: String(it.language || ""),
      branch: String(it.default_branch || "main"),
      htmlUrl: String(it.html_url || ("https://github.com/" + slug)),
      updatedAt: String(it.pushed_at || it.updated_at || "")
    };
    repoCache.set(key, obj);
    return obj;
  }

  async function connectChannel(repoOrSlug) {
    let info = null;
    if (typeof repoOrSlug === "string") {
      info = await fetchRepoInfo(repoOrSlug);
    } else if (repoOrSlug && (repoOrSlug.fullName || repoOrSlug.slug)) {
      const slug = parseRepoSlug(repoOrSlug.fullName || repoOrSlug.slug);
      info = Object.assign({
        slug: slug,
        fullName: slug,
        name: repoOrSlug.name || slug.split("/")[1],
        owner: repoOrSlug.owner || slug.split("/")[0],
        avatar: repoOrSlug.avatar || "",
        description: repoOrSlug.description || "",
        category: repoOrSlug.category || "Open Source",
        stars: Number(repoOrSlug.stars || 0),
        forks: Number(repoOrSlug.forks || 0),
        language: repoOrSlug.language || "",
        branch: repoOrSlug.branch || "main",
        htmlUrl: repoOrSlug.htmlUrl || ("https://github.com/" + slug)
      }, repoOrSlug, { slug: slug, fullName: slug });
    }
    if (!info || !info.slug) throw new Error("Invalid repository.");

    if (!isOfficialChannel(info.slug)) {
      customChannels = customChannels.filter(function (c) { return c.slug.toLowerCase() !== info.slug.toLowerCase(); });
      customChannels.unshift(info);
      saveLocalChannels();
      if (window.RKCloud && RKCloud.getUser() && typeof RKCloud.saveCloudChannel === "function") {
        RKCloud.saveCloudChannel(info).catch(function () {});
      }
    }
    notifyChannelsChanged();
    return info;
  }

  function disconnectChannel(slug) {
    const key = parseRepoSlug(slug).toLowerCase();
    if (!key || isOfficialChannel(key)) return false;
    customChannels = customChannels.filter(function (c) { return c.slug.toLowerCase() !== key; });
    cloudChannels = cloudChannels.filter(function (c) { return String(c.slug || "").toLowerCase() !== key; });
    saveLocalChannels();
    if (window.RKCloud && RKCloud.getUser() && typeof RKCloud.deleteCloudChannel === "function") {
      RKCloud.deleteCloudChannel(key).catch(function () {});
    }
    notifyChannelsChanged();
    return true;
  }

  function triggerDownload(item) {
    if (typeof callbacks.onStartDownload === "function") {
      callbacks.onStartDownload(item);
    } else {
      RKDownloader.start(item);
    }
  }

  async function fetchRepoReleasesList(fullName) {
    const slug = parseRepoSlug(fullName);
    if (!slug) return [];
    const key = slug.toLowerCase();
    if (releasesListCache.has(key)) return releasesListCache.get(key);
    let list = [];
    try {
      const res = await fetch("https://api.github.com/repos/" + slug + "/releases?per_page=6", { headers: authHeaders() });
      if (res.ok) {
        const arr = await res.json();
        if (Array.isArray(arr)) list = arr;
      }
    } catch (e) {}
    releasesListCache.set(key, list);
    return list;
  }

  async function fetchRepoRelease(fullName) {
    const slug = parseRepoSlug(fullName);
    if (!slug) return null;
    const key = slug.toLowerCase();
    if (releaseCache.has(key)) return releaseCache.get(key);
    let rel = null;
    try {
      const r1 = await fetch("https://api.github.com/repos/" + slug + "/releases/latest", { headers: authHeaders() });
      if (r1.ok) rel = await r1.json();
    } catch (e) {}

    if (!rel || !Array.isArray(rel.assets) || !rel.assets.length) {
      const arr = await fetchRepoReleasesList(slug);
      const withAssets = arr.find(function (r) { return Array.isArray(r.assets) && r.assets.length > 0; });
      if (withAssets) rel = withAssets;
      else if (!rel && arr.length) rel = arr[0];
    }

    releaseCache.set(key, rel);
    return rel;
  }

  function sortAssets(assets) {
    return (Array.isArray(assets) ? assets : []).filter(function (a) {
      if (!a || !a.browser_download_url) return false;
      const n = String(a.name || "").toLowerCase();
      return !/\.(idsig|asc|sig|sha256|sha512|md5)$/i.test(n);
    }).sort(function (a, b) {
      function score(x) {
        const n = String(x.name || "").toLowerCase();
        if (/\.apk$/.test(n)) {
          if (/arm64|aarch64|universal/.test(n)) return 0;
          return 1;
        }
        if (/\.(zip|tar\.xz|tar\.gz|jar|aar)$/.test(n)) return 2;
        if (/\.deb$/.test(n)) return 3;
        return 4;
      }
      const sa = score(a);
      const sb = score(b);
      if (sa !== sb) return sa - sb;
      return (b.download_count || 0) - (a.download_count || 0);
    });
  }

  async function resolveDirectAsset(fullName) {
    const rel = await fetchRepoRelease(fullName);
    if (!rel) return null;
    const assets = sortAssets(rel.assets);
    if (!assets.length) return null;
    const best = assets[0];
    const meta = guessTypeAndCat(best.name, fullName, "");
    return {
      url: best.browser_download_url,
      name: best.name,
      size: RKUI.formatBytes(best.size || 0),
      tag: String(rel.tag_name || "latest"),
      fileType: meta.fileType
    };
  }

  function decodeBase64Utf8(b64) {
    try {
      const bin = atob(String(b64 || "").replace(/\s+/g, ""));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder("utf-8").decode(bytes);
    } catch (e) {
      return "";
    }
  }

  async function fetchRepoReadme(fullName) {
    const slug = parseRepoSlug(fullName);
    if (!slug) return "";
    const key = slug.toLowerCase();
    if (readmeCache.has(key)) return readmeCache.get(key);
    let md = "";
    try {
      const res = await fetch("https://api.github.com/repos/" + slug + "/readme", { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        if (data && data.content) md = decodeBase64Utf8(data.content);
      }
    } catch (e) {}
    readmeCache.set(key, md);
    return md;
  }

  function renderMarkdownHtml(md, repoFullName, branch) {
    const raw = String(md || "").trim();
    if (!raw) return "";
    const slug = parseRepoSlug(repoFullName);
    const br = encodeURIComponent(branch || "main");
    const lines = raw.replace(/\r\n/g, "\n").split("\n").slice(0, 180);
    const out = [];
    let inCode = false;
    let codeBuf = [];

    function resolveUrl(u, isImg) {
      const clean = String(u || "").trim();
      if (new RegExp("^https?://", "i").test(clean)) return clean;
      if (!slug || !clean || /^javascript:/i.test(clean)) return "";
      const relPath = clean.replace(/^\.?\//, "");
      return isImg
        ? ("https://raw.githubusercontent.com/" + slug + "/" + br + "/" + relPath)
        : ("https://github.com/" + slug + "/blob/" + br + "/" + relPath);
    }

    function inlineFmt(text) {
      let s = RKUI.escapeHtml(text);
      s = s.replace(/`([^`]+)`/g, '<code class="rm-code">$1</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_m, lbl, href) {
        const safe = resolveUrl(href.replace(/&amp;/g, "&"), false);
        if (!safe) return lbl;
        return '<a href="' + RKUI.escapeHtml(safe) + '" target="_blank" rel="noopener noreferrer">' + lbl + "</a>";
      });
      return s;
    }

    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (/^```/.test(ln.trim())) {
        if (inCode) {
          out.push('<div class="rm-code-wrap"><button type="button" class="rm-copy-btn">Copy</button><pre class="code-box">' + RKUI.escapeHtml(codeBuf.join("\n")) + "</pre></div>");
          codeBuf = [];
          inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeBuf.push(ln);
        continue;
      }
      const tr = ln.trim();
      if (!tr) continue;
      if (/^(-{3,}|\*{3,})$/.test(tr)) { out.push("<hr />"); continue; }
      const imgMatch = tr.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
      if (imgMatch) {
        const src = resolveUrl(imgMatch[2], true);
        if (src) out.push('<img class="rm-img" src="' + RKUI.escapeHtml(src) + '" alt="' + RKUI.escapeHtml(imgMatch[1] || "Preview") + '" loading="lazy" />');
        continue;
      }
      if (/^###\s+/.test(tr)) { out.push("<h4>" + inlineFmt(tr.replace(/^###\s+/, "")) + "</h4>"); continue; }
      if (/^##\s+/.test(tr)) { out.push("<h3>" + inlineFmt(tr.replace(/^##\s+/, "")) + "</h3>"); continue; }
      if (/^#\s+/.test(tr)) { out.push("<h2>" + inlineFmt(tr.replace(/^#\s+/, "")) + "</h2>"); continue; }
      if (/^[-*+]\s+/.test(tr)) { out.push('<div class="rm-li">&bull; ' + inlineFmt(tr.replace(/^[-*+]\s+/, "")) + "</div>"); continue; }
      out.push("<div>" + inlineFmt(tr) + "</div>");
    }
    if (inCode && codeBuf.length) {
      out.push('<div class="rm-code-wrap"><button type="button" class="rm-copy-btn">Copy</button><pre class="code-box">' + RKUI.escapeHtml(codeBuf.join("\n")) + "</pre></div>");
    }
    return out.join("");
  }

  function wireReadmeCopy(root) {
    if (!root) return;
    root.querySelectorAll(".rm-copy-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        const pre = b.parentElement && b.parentElement.querySelector("pre");
        if (pre) RKUI.copyText(pre.textContent || "", "Code copied");
      });
    });
  }

  function channelIconHtml(ch) {
    if (ch.avatar === "builtin:primx") return RKIcons.primxOfficialLogo();
    if (ch.avatar && new RegExp("^https?://", "i").test(ch.avatar)) {
      return '<img src="' + RKUI.escapeHtml(ch.avatar) + '" alt="' + RKUI.escapeHtml(ch.name) + '" loading="lazy" />';
    }
    return RKIcons.generateAppLogo(ch.name || ch.slug, ch.category || "Open Source");
  }

  async function openRepoModal(repoOrSlug) {
    let repo = typeof repoOrSlug === "string"
      ? { slug: parseRepoSlug(repoOrSlug), fullName: parseRepoSlug(repoOrSlug), name: parseRepoSlug(repoOrSlug).split("/")[1] || repoOrSlug, owner: parseRepoSlug(repoOrSlug).split("/")[0] || "", avatar: "", description: "", stars: 0, forks: 0, language: "", branch: "main", htmlUrl: "https://github.com/" + parseRepoSlug(repoOrSlug) }
      : Object.assign({}, repoOrSlug);
    repo.fullName = parseRepoSlug(repo.fullName || repo.slug);
    repo.slug = repo.fullName;
    if (!repo.fullName) { RKUI.toast("Invalid repository", "danger"); return; }

    const canPub = canPublishToStore();
    const isPrimxPkg = repo.fullName.toLowerCase() === "rahulvloger202-max/primx-packages";
    let connected = isChannelConnected(repo.fullName);
    const official = isOfficialChannel(repo.fullName);

    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="icon-preview-row">' +
        '<div class="icon-preview-box" id="ghModIco">' + channelIconHtml(repo) + "</div>" +
        '<div style="min-width:0;flex:1;">' +
          '<strong id="ghModName">' + RKUI.escapeHtml(repo.name) + "</strong>" +
          '<div class="card-sub mono">' + RKUI.escapeHtml(repo.fullName) + "</div>" +
          '<div class="gh-stat-row" id="ghModStats" style="margin-top:4px;">' +
            (repo.stars ? '<span class="gh-stat-pill">' + RKIcons.get("star") + "<span>" + RKUI.escapeHtml(formatStars(repo.stars)) + "</span></span>" : "") +
            (repo.language ? '<span class="gh-stat-pill">' + RKIcons.get("code") + "<span>" + RKUI.escapeHtml(repo.language) + "</span></span>" : "") +
          "</div>" +
        "</div>" +
        '<button type="button" class="fd-get-btn' + (connected ? " joined" : "") + '" id="ghModJoinBtn">' +
          RKIcons.get(connected ? "check" : "plus") + "<span>" + (official ? "Official" : (connected ? "Connected" : "Connect")) + "</span>" +
        "</button>" +
      "</div>" +
      '<p id="ghModDesc" style="color:var(--muted);font-size:0.85rem;font-weight:500;">' + RKUI.escapeHtml(repo.description || "Loading repository info...") + "</p>" +
      (isPrimxPkg
        ? '<div class="sub-card">' +
            '<strong>Native com.primx APT Repository (apt-arm64)</strong>' +
            '<div class="card-sub">Paste in PrimX-IDE Native terminal (pxp$) to install native packages:</div>' +
            '<pre class="code-box">' + RKUI.escapeHtml(PRIMX_APT_CMD) + "</pre>" +
            '<div class="card-actions"><button type="button" class="btn btn-primary btn-sm btn-grow" id="ghBrowsePxBtn">' + RKIcons.get("package") + '<span>Browse All Packages</span></button><button type="button" class="btn btn-secondary btn-sm" id="ghCpPrimxApt">' + RKIcons.get("terminal") + "<span>Copy APT Setup</span></button></div>" +
          "</div>"
        : "") +
      '<div id="ghRelBody" class="form-stack"><div class="card-sub">Loading release assets...</div></div>' +
      '<details class="ps-dev-more" id="ghReadmeDetails"><summary><span>README.md</span><span class="card-sub" id="ghReadmeHint">Tap to view</span></summary><div id="ghReadmeSlot" class="readme-box"><div class="card-sub">Loading README...</div></div></details>';

    RKUI.openModal({ title: repo.name, content: box });

    const primxBtn = box.querySelector("#ghCpPrimxApt");
    if (primxBtn) primxBtn.addEventListener("click", function () { RKUI.copyText(window.RKPrimxPkgs ? RKPrimxPkgs.buildAptSetupCmd() : PRIMX_APT_CMD, "PrimX APT setup copied"); });
    const browsePxBtn = box.querySelector("#ghBrowsePxBtn");
    if (browsePxBtn) browsePxBtn.addEventListener("click", function () { RKUI.closeModal(); const nav = document.querySelector('.fd-nav-btn[data-tab="explore"]'); if (nav) nav.click(); setMode("packages"); });

    const joinBtn = box.querySelector("#ghModJoinBtn");
    if (joinBtn) {
      joinBtn.addEventListener("click", async function () {
        if (official) { RKUI.toast("Official RKStudio channel", "ok"); return; }
        if (connected) {
          disconnectChannel(repo.fullName);
          connected = false;
          joinBtn.classList.remove("joined");
          joinBtn.innerHTML = RKIcons.get("plus") + "<span>Connect</span>";
          RKUI.toast("Channel disconnected", "warn");
        } else {
          await connectChannel(repo);
          connected = true;
          joinBtn.classList.add("joined");
          joinBtn.innerHTML = RKIcons.get("check") + "<span>Connected</span>";
          RKUI.toast("Channel connected!", "ok");
        }
      });
    }

    fetchRepoInfo(repo.fullName).then(function (live) {
      repo = Object.assign({}, repo, live);
      if (isOfficialChannel(repo.fullName) && repo.fullName.toLowerCase().indexOf("rahulvloger202-max/") === 0) {
        repo.avatar = "builtin:primx";
      }
      const icoEl = box.querySelector("#ghModIco");
      const descEl = box.querySelector("#ghModDesc");
      const statEl = box.querySelector("#ghModStats");
      if (icoEl) icoEl.innerHTML = channelIconHtml(repo);
      if (descEl && repo.description) descEl.textContent = repo.description;
      if (statEl) {
        statEl.innerHTML =
          '<span class="gh-stat-pill">' + RKIcons.get("star") + "<span>" + RKUI.escapeHtml(formatStars(repo.stars)) + "</span></span>" +
          (repo.forks ? '<span class="gh-stat-pill">' + RKIcons.get("repo") + "<span>" + RKUI.escapeHtml(formatStars(repo.forks)) + "</span></span>" : "") +
          (repo.language ? '<span class="gh-stat-pill">' + RKIcons.get("code") + "<span>" + RKUI.escapeHtml(repo.language) + "</span></span>" : "");
      }
    }).catch(function () {});

    let readmeLoaded = false;
    const rmDetails = box.querySelector("#ghReadmeDetails");
    if (rmDetails) {
      rmDetails.addEventListener("toggle", async function () {
        if (!rmDetails.open || readmeLoaded) return;
        readmeLoaded = true;
        const slot = box.querySelector("#ghReadmeSlot");
        const md = await fetchRepoReadme(repo.fullName);
        slot.innerHTML = md ? renderMarkdownHtml(md, repo.fullName, repo.branch) : '<div class="card-sub">No README.md found in this repository.</div>';
        wireReadmeCopy(slot);
      });
    }

    const relWrap = box.querySelector("#ghRelBody");
    const relsList = await fetchRepoReleasesList(repo.fullName);
    let rel = relsList.find(function (r) { return Array.isArray(r.assets) && r.assets.length > 0; }) || relsList[0] || await fetchRepoRelease(repo.fullName);
    const assets = rel ? sortAssets(rel.assets) : [];
    const tag = (rel && rel.tag_name) ? String(rel.tag_name) : (repo.branch || "main");
    const srcZipUrl = "https://github.com/" + repo.fullName + "/archive/refs/heads/" + encodeURIComponent(repo.branch || "main") + ".zip";

    if (assets.length) {
      relWrap.innerHTML =
        '<div class="det-sec-title">Release ' + RKUI.escapeHtml(tag) + " (" + assets.length + " files)</div>" +
        '<div class="ver-list">' +
          assets.slice(0, 24).map(function (a, idx) {
            const meta = guessTypeAndCat(a.name, repo.name, repo.description);
            return (
              '<div class="ver-row">' +
                '<div style="min-width:0;flex:1;">' +
                  '<strong class="mono" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + RKUI.escapeHtml(a.name) + "</strong>" +
                  '<div class="card-sub">' + RKUI.escapeHtml(meta.fileType + " • " + RKUI.formatBytes(a.size || 0)) + "</div>" +
                "</div>" +
                '<div class="fd-row-act">' +
                  '<button type="button" class="fd-get-btn" data-gh-dl="' + idx + '">' + RKIcons.get("download") + "<span>Get</span></button>" +
                  (canPub ? '<button type="button" class="fd-mini-ico" data-gh-pub="' + idx + '" title="Publish to RKStudio">' + RKIcons.get("upload") + "</button>" : "") +
                "</div>" +
              "</div>"
            );
          }).join("") +
        "</div>" +
        '<div class="card-actions">' +
          '<a class="btn btn-secondary btn-grow" href="' + RKUI.escapeHtml(repo.htmlUrl) + '" target="_blank" rel="noopener noreferrer">' + RKIcons.get("external") + "<span>GitHub</span></a>" +
          '<button type="button" class="btn btn-secondary" id="ghCpFirstCurl">' + RKIcons.get("terminal") + "<span>cURL</span></button>" +
        "</div>";

      relWrap.querySelectorAll("[data-gh-dl]").forEach(function (b) {
        b.addEventListener("click", function () {
          const a = assets[Number(b.getAttribute("data-gh-dl"))];
          if (!a) return;
          const meta = guessTypeAndCat(a.name, repo.name, repo.description);
          triggerDownload({
            name: repo.name,
            version: tag,
            url: a.browser_download_url,
            type: meta.fileType,
            sizeText: RKUI.formatBytes(a.size || 0)
          });
        });
      });

      relWrap.querySelectorAll("[data-gh-pub]").forEach(function (b) {
        b.addEventListener("click", function () {
          const a = assets[Number(b.getAttribute("data-gh-pub"))];
          if (!a || typeof callbacks.onQuickPublish !== "function") return;
          const meta = guessTypeAndCat(a.name, repo.name, repo.description);
          RKUI.closeModal();
          callbacks.onQuickPublish({
            name: repo.name,
            version: tag,
            category: meta.category,
            fileType: meta.fileType,
            size: RKUI.formatBytes(a.size || 0),
            iconUrl: repo.avatar || "",
            downloadUrl: a.browser_download_url,
            githubRepo: repo.fullName,
            description: repo.description || "",
            changelog: (rel && rel.body ? String(rel.body).trim().slice(0, 220) : ("Release " + tag))
          });
        });
      });

      const curlBtn = relWrap.querySelector("#ghCpFirstCurl");
      if (curlBtn && assets[0]) {
        curlBtn.addEventListener("click", function () {
          RKUI.copyText('curl -fSL -o "' + assets[0].name + '" "' + assets[0].browser_download_url + '"', "cURL copied");
        });
      }
    } else {
      relWrap.innerHTML =
        '<div class="card-sub">No binary release found. Download source ZIP or open repository on GitHub.</div>' +
        '<div class="card-actions">' +
          '<button type="button" class="btn btn-primary btn-grow" id="ghSrcZipBtn">' + RKIcons.get("download") + "<span>Source ZIP</span></button>" +
          '<a class="btn btn-secondary" href="' + RKUI.escapeHtml(repo.htmlUrl) + '" target="_blank" rel="noopener noreferrer">' + RKIcons.get("external") + "<span>GitHub</span></a>" +
        "</div>" +
        (canPub ? '<button type="button" class="btn btn-secondary btn-full" id="ghPubZipBtn">' + RKIcons.get("upload") + "<span>Publish Project to RKStudio</span></button>" : "");

      relWrap.querySelector("#ghSrcZipBtn").addEventListener("click", function () {
        triggerDownload({ name: repo.name + "-source", version: repo.branch || "main", url: srcZipUrl, type: "ZIP", sizeText: "GitHub ZIP" });
      });
      const pubZip = relWrap.querySelector("#ghPubZipBtn");
      if (pubZip) {
        pubZip.addEventListener("click", function () {
          if (typeof callbacks.onQuickPublish !== "function") return;
          RKUI.closeModal();
          callbacks.onQuickPublish({
            name: repo.name,
            version: repo.branch || "main",
            category: "Open Source",
            fileType: "ZIP",
            size: "",
            iconUrl: repo.avatar || "",
            downloadUrl: srcZipUrl,
            githubRepo: repo.fullName,
            description: repo.description || "",
            changelog: ""
          });
        });
      }
    }
  }

  function renderChannels() {
    const grid = document.getElementById("ghChannelsGrid");
    if (!grid) return;
    const list = getChannels();
    if (!list.length) {
      grid.innerHTML = '<div class="empty-box">No channels connected yet. Paste any owner/repo above.</div>';
      return;
    }

    grid.innerHTML = list.map(function (c, idx) {
      const badge = c.official
        ? '<span class="pill-badge ok">Official</span>'
        : '<span class="pill-badge cobalt">Connected</span>';
      const meta = [c.slug, c.category, c.language].filter(Boolean).join(" • ");
      return (
        '<article class="fd-row" data-ch-open="' + idx + '">' +
          '<div class="fd-app-ico">' + channelIconHtml(c) + "</div>" +
          '<div class="fd-row-body">' +
            '<div class="fd-row-title">' + RKUI.escapeHtml(c.name) + " " + badge + "</div>" +
            (c.description ? '<div class="fd-row-desc">' + RKUI.escapeHtml(c.description) + "</div>" : "") +
            '<div class="fd-row-meta mono">' + RKUI.escapeHtml(meta) + "</div>" +
          "</div>" +
          '<div class="fd-row-act">' +
            '<button type="button" class="fd-get-btn" data-ch-view="' + idx + '">' + RKIcons.get("repo") + "<span>Open</span></button>" +
            (!c.official ? '<button type="button" class="fd-mini-ico danger" data-ch-rm="' + RKUI.escapeHtml(c.slug) + '" title="Disconnect">' + RKIcons.get("trash") + "</button>" : "") +
          "</div>" +
        "</article>"
      );
    }).join("");

    grid.querySelectorAll("[data-ch-open]").forEach(function (row) {
      row.addEventListener("click", function () {
        const c = list[Number(row.getAttribute("data-ch-open"))];
        if (c) openRepoModal(c);
      });
    });
    grid.querySelectorAll("[data-ch-view]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const c = list[Number(btn.getAttribute("data-ch-view"))];
        if (c) openRepoModal(c);
      });
    });
    grid.querySelectorAll("[data-ch-rm]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        disconnectChannel(btn.getAttribute("data-ch-rm"));
        RKUI.toast("Channel removed", "warn");
      });
    });
  }

  function renderRepos(list) {
    const grid = document.getElementById("ghExploreGrid");
    if (!grid) return;
    if (!list || !list.length) {
      grid.innerHTML = '<div class="empty-box">No GitHub repositories found. Try another keyword.</div>';
      return;
    }

    grid.innerHTML = list.map(function (r, idx) {
      const ico = r.avatar
        ? '<img src="' + RKUI.escapeHtml(r.avatar) + '" alt="' + RKUI.escapeHtml(r.name) + '" loading="lazy" />'
        : RKIcons.generateAppLogo(r.name, "Tools");
      const joined = isChannelConnected(r.fullName);
      return (
        '<article class="fd-row" data-gh-idx="' + idx + '">' +
          '<div class="fd-app-ico">' + ico + "</div>" +
          '<div class="fd-row-body">' +
            '<div class="fd-row-title">' + RKUI.escapeHtml(r.name) + "</div>" +
            (r.description ? '<div class="fd-row-desc">' + RKUI.escapeHtml(r.description) + "</div>" : "") +
            '<div class="gh-meta-line">' +
              RKIcons.get("star") +
              "<span>" + RKUI.escapeHtml(formatStars(r.stars) + (r.language ? (" • " + r.language) : "") + " • " + r.owner) + "</span>" +
            "</div>" +
          "</div>" +
          '<div class="fd-row-act">' +
            '<button type="button" class="fd-mini-ico" data-gh-join="' + idx + '" title="' + (joined ? "Connected" : "Connect Channel") + '">' + RKIcons.get(joined ? "check" : "plus") + "</button>" +
            '<button type="button" class="fd-get-btn" data-gh-open="' + idx + '">' + RKIcons.get("download") + "<span>Get</span></button>" +
          "</div>" +
        "</article>"
      );
    }).join("");

    grid.querySelectorAll("[data-gh-idx]").forEach(function (row) {
      row.addEventListener("click", function () {
        const r = list[Number(row.getAttribute("data-gh-idx"))];
        if (r) openRepoModal(r);
      });
    });
    grid.querySelectorAll("[data-gh-open]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const r = list[Number(btn.getAttribute("data-gh-open"))];
        if (r) openRepoModal(r);
      });
    });
    grid.querySelectorAll("[data-gh-join]").forEach(function (btn) {
      btn.addEventListener("click", async function (ev) {
        ev.stopPropagation();
        const r = list[Number(btn.getAttribute("data-gh-join"))];
        if (!r) return;
        if (isChannelConnected(r.fullName)) {
          RKUI.toast("Already in Channels", "ok");
          return;
        }
        await connectChannel(r);
        btn.innerHTML = RKIcons.get("check");
        RKUI.toast("Connected " + r.name + " channel!", "ok");
      });
    });
  }

  function setMode(mode) {
    exploreMode = (mode === "github" || mode === "packages") ? mode : "channels";
    const chPane = document.getElementById("ghChannelsPane"), pxPane = document.getElementById("primxPkgsPane"), ghPane = document.getElementById("ghSearchPane");
    if (chPane) chPane.classList.toggle("hidden", exploreMode !== "channels");
    if (pxPane) pxPane.classList.toggle("hidden", exploreMode !== "packages");
    if (ghPane) ghPane.classList.toggle("hidden", exploreMode !== "github");
    document.querySelectorAll("#exploreModeTabs .seg-tab").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-exm") === exploreMode); });
    if (exploreMode === "packages" && window.RKPrimxPkgs) RKPrimxPkgs.ensureLoaded();
    if (exploreMode === "github" && !loadedSearchOnce) { loadedSearchOnce = true; search(currentQuery); }
  }

  async function search(query) {
    setMode("github");
    const q = String(query || "").trim() || "android apk open source";
    currentQuery = q;
    const grid = document.getElementById("ghExploreGrid");
    const input = document.getElementById("ghSearchIn");
    if (input && input.value.trim() !== q && q !== "android apk open source") {
      input.value = q;
    }

    if (searchCache.has(q)) {
      renderRepos(searchCache.get(q));
      return;
    }

    if (grid) grid.innerHTML = '<div class="empty-box">Searching GitHub...</div>';

    try {
      const url = "https://api.github.com/search/repositories?q=" + encodeURIComponent(q) + "&sort=stars&order=desc&per_page=14";
      const res = await fetch(url, { headers: authHeaders() });
      if (res.status === 403) {
        if (grid) grid.innerHTML = '<div class="empty-box">GitHub API rate limit hit. Wait 1 minute or unlock Studio for higher limits.</div>';
        return;
      }
      if (!res.ok) throw new Error("GitHub search failed (" + res.status + ")");
      const json = await res.json();
      const items = (Array.isArray(json.items) ? json.items : []).map(function (it) {
        return {
          slug: String(it.full_name || ""),
          name: String(it.name || "repo"),
          fullName: String(it.full_name || ""),
          owner: String((it.owner && it.owner.login) || ""),
          avatar: String((it.owner && it.owner.avatar_url) || ""),
          description: String(it.description || ""),
          stars: Number(it.stargazers_count || 0),
          forks: Number(it.forks_count || 0),
          language: String(it.language || ""),
          branch: String(it.default_branch || "main"),
          htmlUrl: String(it.html_url || "")
        };
      });
      searchCache.set(q, items);
      renderRepos(items);
    } catch (err) {
      if (grid) grid.innerHTML = '<div class="empty-box">' + RKUI.escapeHtml(err.message || "Network error") + "</div>";
    }
  }

  function ensureLoaded() {
    renderChannels();
    syncCloudChannels();
  }

  function wire(opts) {
    if (opts) {
      callbacks.onQuickPublish = opts.onQuickPublish || null;
      callbacks.onStartDownload = opts.onStartDownload || null;
      callbacks.onChannelsChange = opts.onChannelsChange || null;
    }
    if (initialized) return;
    initialized = true;

    document.querySelectorAll("#exploreModeTabs .seg-tab").forEach(function (b) {
      b.addEventListener("click", function () {
        setMode(b.getAttribute("data-exm"));
      });
    });

    const joinIn = document.getElementById("ghJoinRepoIn");
    const joinBtn = document.getElementById("ghJoinRepoBtn");
    async function handleJoin() {
      if (!joinIn) return;
      const slug = parseRepoSlug(joinIn.value);
      if (!slug) { RKUI.toast("Enter owner/repo (e.g. Anuken/Mindustry)", "warn"); return; }
      if (joinBtn) { joinBtn.disabled = true; joinBtn.textContent = "Connecting..."; }
      try {
        const info = await connectChannel(slug);
        joinIn.value = "";
        RKUI.toast("Connected " + info.name + "!", "ok");
        openRepoModal(info);
      } catch (err) {
        RKUI.toast(err.message || "Connect failed", "danger");
      } finally {
        if (joinBtn) { joinBtn.disabled = false; joinBtn.textContent = "Connect"; }
      }
    }
    if (joinBtn) joinBtn.addEventListener("click", handleJoin);
    if (joinIn) joinIn.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); handleJoin(); } });

    const input = document.getElementById("ghSearchIn");
    const btn = document.getElementById("ghSearchBtn");
    if (btn && input) {
      btn.addEventListener("click", function () { search(input.value); });
      input.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") {
          ev.preventDefault();
          search(input.value);
        }
      });
    }

    document.querySelectorAll("#ghTopicStrip .fd-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        document.querySelectorAll("#ghTopicStrip .fd-chip").forEach(function (c) { c.classList.remove("active"); });
        chip.classList.add("active");
        const topicQ = chip.getAttribute("data-ghq") || "android apk open source";
        if (input) input.value = "";
        search(topicQ);
      });
    });

    renderChannels();
    syncCloudChannels();
  }

  return {
    PRIMX_APT_CMD: PRIMX_APT_CMD,
    wire: wire,
    search: search,
    setMode: setMode,
    ensureLoaded: ensureLoaded,
    getChannels: getChannels,
    isChannelConnected: isChannelConnected,
    connectChannel: connectChannel,
    disconnectChannel: disconnectChannel,
    parseRepoSlug: parseRepoSlug,
    fetchRepoInfo: fetchRepoInfo,
    fetchRepoRelease: fetchRepoRelease,
    fetchRepoReadme: fetchRepoReadme,
    resolveDirectAsset: resolveDirectAsset,
    renderMarkdownHtml: renderMarkdownHtml,
    wireReadmeCopy: wireReadmeCopy,
    channelIconHtml: channelIconHtml,
    openRepoModal: openRepoModal
  };
})();