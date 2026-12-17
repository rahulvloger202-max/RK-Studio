(function () {
  "use strict";

  const CACHE_KEY = "rk_hub_state_v7";
  const DEFAULT_SITE_NAME = "RKStudio";
  const DEFAULT_LOGO_SRC = "./assets/rkstudio-logo.jpg";
  const CATEGORIES = ["IDEs", "APKs", "Compilers", "Termux", "Tools", "Scripts"];
  const TYPES = ["APK", "ZIP", "JAR", "SCRIPT", "BIN"];

  const FALLBACK_APPS = [
    {
      id: "primx-ide",
      name: "PrimX-IDE",
      version: "v6.1",
      category: "IDEs",
      fileType: "APK",
      size: "31.3 MB",
      featured: true,
      iconUrl: "builtin:primx",
      screenshots: [],
      sha256: "",
      downloadUrl: "https://github.com/rahulvloger202-max/RK-Studio/releases",
      githubRepo: "rahulvloger202-max/RK-Studio",
      description: "On-device Android Studio clone with Canvas editor, ECJ/AAPT2/D8 builder, and PRoot terminal.",
      changelog: "Public v6.1 release.",
      updatedAt: "2026-12-10T00:00:00Z",
      versions: []
    }
  ];

  let defaultLogoHtml = "";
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

  function loadCachedState() {
    try {
      ["rk_apps_cache_v3", "rk_apps_cache_v4", "rk_hub_state_v5", "rk_hub_state_v6", "rk_gh_sync_ts_v3"].forEach(function (k) {
        localStorage.removeItem(k);
      });
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.apps)) {
          return { site: parsed.site || null, apps: parsed.apps };
        }
      }
    } catch (e) {}
    return { site: null, apps: FALLBACK_APPS.slice() };
  }

  function saveCachedState() {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ site: state.site, apps: state.apps }));
    } catch (e) {}
  }

  const cached = loadCachedState();
  const state = {
    tab: "store",
    category: "All",
    search: "",
    site: cached.site,
    apps: cached.apps,
    pendingCount: 0,
    brandTapCount: 0,
    brandTapTimer: 0
  };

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

  function applySiteBranding() {
    const logoSlot = document.getElementById("brandLogoSlot");
    const nameSlot = document.getElementById("brandNameSlot");
    const siteName = (state.site && state.site.name) ? String(state.site.name).trim() : DEFAULT_SITE_NAME;
    const safeLogo = state.site ? safeMediaUrl(state.site.logoUrl) : "";

    if (nameSlot) nameSlot.textContent = siteName;
    document.title = siteName;

    if (logoSlot) {
      if (safeLogo) {
        logoSlot.innerHTML = '<img src="' + RKUI.escapeHtml(safeLogo) + '" alt="' + RKUI.escapeHtml(siteName) + '" />';
      } else if (defaultLogoHtml) {
        logoSlot.innerHTML = defaultLogoHtml;
      }
    }
    const fav = document.querySelector('link[rel="icon"]');
    if (fav) fav.href = safeLogo || DEFAULT_LOGO_SRC;
  }

  function iconHtml(app) {
    if (app.iconUrl === "builtin:primx") return RKIcons.primxOfficialLogo();
    const safe = safeMediaUrl(app.iconUrl);
    if (safe) return '<img src="' + RKUI.escapeHtml(safe) + '" alt="' + RKUI.escapeHtml(app.name) + '" loading="lazy" />';
    return RKIcons.generateAppLogo(app.name, app.category);
  }

  function startDownload(item) {
    const url = String((item && item.url) || "").trim();
    if (!isValidHttpUrl(url)) {
      RKUI.toast("Invalid download URL", "danger");
      return;
    }
    const isPage = /github\.com\/[^/]+\/[^/]+\/(releases\/?$|tree\/|blob\/)/i.test(url) &&
      !/\.(apk|zip|jar|aar|pom|sh|tar|gz|xz|bin)$/i.test(url.split("?")[0]);
    if (isPage) {
      window.open(url, "_blank", "noopener,noreferrer");
      RKUI.toast("Opening release page...", "ok");
      return;
    }
    RKDownloader.start(item);
  }

  async function shareApp(app) {
    const link = getAppShareUrl(app.id);
    const title = app.name + (app.version ? (" " + app.version) : "") + " — " + DEFAULT_SITE_NAME;
    if (navigator.share) {
      try {
        await navigator.share({ title: title, text: app.description || title, url: link });
        return;
      } catch (e) {}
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
          '<button type="button" class="btn btn-danger btn-full" id="cfYes">' + RKIcons.get("trash") + "<span>" + RKUI.escapeHtml(confirmLabel || "Delete") + "</span></button>" +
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
    const secIcon = opts.secondaryIcon || "close";
    const secLabel = opts.secondaryLabel || "Cancel";
    const priIcon = opts.primaryIcon || "upload";
    const priLabel = opts.primaryLabel || "Publish";
    const priReady = Boolean(opts.primaryReady);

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
          '<button type="button" class="btn btn-secondary" id="fpCancelBtn">' + RKIcons.get(secIcon) + "<span>" + RKUI.escapeHtml(secLabel) + "</span></button>" +
          '<button type="button" class="btn ' + (priReady ? "btn-publish-ready" : "btn-publish-idle") + '" id="fpPrimaryBtn"' + (priReady ? "" : " disabled") + ">" + RKIcons.get(priIcon) + "<span>" + RKUI.escapeHtml(priLabel) + "</span></button>" +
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

    return {
      el: page,
      inner: page.querySelector("#fpInner"),
      secondaryBtn: secBtn,
      primaryBtn: page.querySelector("#fpPrimaryBtn"),
      close: close
    };
  }

  function hydrateIcons() {
    document.querySelectorAll("[data-ico]").forEach(function (el) {
      el.innerHTML = RKIcons.get(el.getAttribute("data-ico"));
    });
    document.getElementById("publicSubmitBtn").innerHTML = RKIcons.get("upload");
    document.getElementById("searchToggleBtn").innerHTML = RKIcons.get("search");
    document.getElementById("searchIconSlot").innerHTML = RKIcons.get("search");
    document.getElementById("closeSearchBtn").innerHTML = RKIcons.get("close");
    document.getElementById("fabMainBtn").innerHTML = RKIcons.get("plus");
    syncOwnerUi();
  }

  function syncInboxBadge() {
    const b = document.getElementById("fabInboxBadge");
    if (!b) return;
    b.textContent = String(state.pendingCount);
    b.classList.toggle("hidden", state.pendingCount <= 0);
  }

  async function refreshInboxCount() {
    if (!RKGithub.loadConfig().connected) {
      state.pendingCount = 0;
      syncInboxBadge();
      return;
    }
    try {
      const list = await RKGithub.fetchPendingSubmissions();
      state.pendingCount = list.length;
      syncInboxBadge();
    } catch (e) {}
  }

  function syncOwnerUi() {
    const unlocked = RKGithub.loadConfig().connected;
    document.querySelectorAll(".owner-only").forEach(function (el) { el.classList.toggle("hidden", !unlocked); });
    const pill = document.getElementById("ownerModePill");
    if (pill) pill.classList.toggle("hidden", !unlocked);
    if (unlocked) refreshInboxCount();
  }

  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll(".tab-panel").forEach(function (p) { p.classList.remove("active"); });
    const target = document.getElementById("panel-" + tab);
    if (target) target.classList.add("active");
    document.querySelectorAll(".fd-nav-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });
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
        if (app) startDownload({ name: app.name, version: app.version, url: app.downloadUrl, type: app.fileType || "APK", sizeText: app.size, sha256: app.sha256 });
      });
    });
    root.querySelectorAll("[data-app-ed]").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const app = state.apps.find(function (x) { return x.id === b.getAttribute("data-app-ed"); });
        if (app) openPublishPage(app);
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
    const isOwner = RKGithub.loadConfig().connected;
    const q = state.search.trim().toLowerCase();

    const list = state.apps.filter(function (a) {
      const catOk = state.category === "All" || String(a.category || "").toLowerCase() === state.category.toLowerCase();
      const hay = [a.name, a.version, a.category, a.fileType, a.description].join(" ").toLowerCase();
      return catOk && (!q || hay.indexOf(q) !== -1);
    });

    if (!list.length) {
      heroSlot.innerHTML = "";
      grid.innerHTML = '<div class="empty-box">No published apps or tools yet.</div>';
      return;
    }

    let rows = list;
    if (state.category === "All" && !q) {
      const hero = list.find(function (x) { return x.featured; }) || list[0];
      rows = list.filter(function (x) { return x.id !== hero.id; });
      const meta = formatMetaLine([hero.category, hero.version, hero.size]);
      heroSlot.innerHTML =
        '<article class="fd-hero" data-app-det="' + RKUI.escapeHtml(hero.id) + '">' +
          '<div class="fd-hero-top">' +
            '<div class="fd-hero-ico">' + iconHtml(hero) + "</div>" +
            '<div class="fd-hero-info">' +
              '<div class="fd-hero-title">' + RKUI.escapeHtml(hero.name) + "</div>" +
              (meta ? '<div class="fd-hero-meta">' + RKUI.escapeHtml(meta) + "</div>" : "") +
            "</div>" +
          "</div>" +
          (hero.description ? '<p class="fd-hero-desc">' + RKUI.escapeHtml(hero.description) + "</p>" : "") +
          '<div class="fd-hero-foot">' +
            '<button type="button" class="fd-get-btn solid" data-app-dl="' + RKUI.escapeHtml(hero.id) + '">' + RKIcons.get("download") + "<span>Install</span></button>" +
            (isOwner ? '<button type="button" class="fd-mini-ico" data-app-ed="' + RKUI.escapeHtml(hero.id) + '">' + RKIcons.get("edit") + "</button>" : "") +
            (isOwner ? '<button type="button" class="fd-mini-ico danger" data-app-del="' + RKUI.escapeHtml(hero.id) + '">' + RKIcons.get("trash") + "</button>" : "") +
          "</div>" +
        "</article>";
      wireStoreActions(heroSlot);
    } else {
      heroSlot.innerHTML = "";
    }

    grid.innerHTML = rows.map(function (a) {
      const meta = formatMetaLine([a.version, a.fileType, a.size]);
      return (
        '<article class="fd-row" data-app-det="' + RKUI.escapeHtml(a.id) + '">' +
          '<div class="fd-app-ico">' + iconHtml(a) + "</div>" +
          '<div class="fd-row-body">' +
            '<div class="fd-row-title">' + RKUI.escapeHtml(a.name) + "</div>" +
            (a.description ? '<div class="fd-row-desc">' + RKUI.escapeHtml(a.description) + "</div>" : "") +
            (meta ? '<div class="fd-row-meta">' + RKUI.escapeHtml(meta) + "</div>" : "") +
          "</div>" +
          '<div class="fd-row-act">' +
            '<button type="button" class="fd-get-btn" data-app-dl="' + RKUI.escapeHtml(a.id) + '">' + RKIcons.get("download") + "<span>Get</span></button>" +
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

    state.apps.forEach(function (a) {
      items.push({ appId: a.id, kind: a.fileType || "APK", name: a.name, sub: a.changelog || a.description || "", version: a.version || "", updatedAt: a.updatedAt || "", url: a.downloadUrl || "", sizeText: a.size || "", icon: iconHtml(a) });
    });
    RKMaven.getPackages().forEach(function (p) {
      const u = RKMaven.buildUrls(p);
      items.push({ appId: "", kind: "MAVEN", name: p.name || p.artifact, sub: p.group + ":" + p.artifact, version: p.version, updatedAt: p.updatedAt || "", url: u.primary, sizeText: "." + u.primaryExt, icon: RKIcons.generateAppLogo(p.name || p.artifact, p.category) });
    });

    items.sort(function (a, b) { return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0); });
    const filtered = items.filter(function (it) {
      return !q || (it.name + " " + it.sub + " " + it.version + " " + it.kind).toLowerCase().indexOf(q) !== -1;
    });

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
        if (it) startDownload({ name: it.name, version: it.version, url: it.url, type: it.kind, sizeText: it.sizeText });
      });
    });
  }

  function openAppPage(app) {
    const dl = RKUI.safeUrl(app.downloadUrl) || app.downloadUrl || "";
    const shots = (Array.isArray(app.screenshots) ? app.screenshots : []).map(safeMediaUrl).filter(Boolean);
    const versions = Array.isArray(app.versions) ? app.versions.filter(function (v) { return v && v.downloadUrl; }) : [];
    const fname = String(app.name || "tool").replace(/\s+/g, "_") + "." + String(app.fileType || "apk").toLowerCase();
    const curlCmd = 'curl -fSL -o "' + fname + '" "' + dl + '"';
    const meta = formatMetaLine([app.category, app.version, app.fileType, app.size]);
    const isOwner = RKGithub.loadConfig().connected;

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
          (meta ? '<div class="det-sub">' + RKUI.escapeHtml(meta) + "</div>" : "") +
          (app.updatedAt ? '<div class="card-sub">Updated ' + RKUI.escapeHtml(RKUI.formatDate(app.updatedAt)) + "</div>" : "") +
        "</div>" +
        (isOwner ? '<button type="button" class="fd-mini-ico" id="detEditBtn" title="Edit">' + RKIcons.get("edit") + "</button>" : "") +
      "</div>" +
      (shots.length
        ? '<div class="ss-strip">' + shots.map(function (u, i) {
            return '<button type="button" class="ss-thumb-btn" data-ss-idx="' + i + '"><img src="' + RKUI.escapeHtml(u) + '" alt="Screenshot ' + (i + 1) + '" loading="lazy" /></button>';
          }).join("") + "</div>"
        : "") +
      (app.description ? '<div class="det-sec-title">About</div><p style="color:var(--text);font-size:0.9rem;line-height:1.5;">' + RKUI.escapeHtml(app.description) + "</p>" : "") +
      (app.changelog ? '<div class="field"><label>What\'s New</label><pre class="code-box">' + RKUI.escapeHtml(app.changelog) + "</pre></div>" : "") +
      (versions.length
        ? '<div class="det-sec-title">Previous Versions (' + versions.length + ')</div>' +
          '<div class="ver-list">' + versions.map(function (v, idx) {
            const vMeta = formatMetaLine([v.size, v.updatedAt ? RKUI.formatDate(v.updatedAt) : ""]);
            return (
              '<div class="ver-row">' +
                '<div style="min-width:0;flex:1;"><strong>' + RKUI.escapeHtml(v.version || "Older Build") + "</strong>" +
                  (vMeta ? '<div class="card-sub">' + RKUI.escapeHtml(vMeta) + "</div>" : "") +
                "</div>" +
                '<button type="button" class="fd-get-btn" data-old-ver="' + idx + '">' + RKIcons.get("download") + "<span>Get</span></button>" +
              "</div>"
            );
          }).join("") + "</div>"
        : "") +
      (app.githubRepo
        ? '<div class="card-actions"><a class="btn btn-secondary btn-sm" href="https://github.com/' + RKUI.escapeHtml(app.githubRepo.replace(/^https?:\/\/github\.com\//i, "")) + '" target="_blank" rel="noopener noreferrer">' + RKIcons.get("globe") + "<span>Source Repository</span></a></div>"
        : "") +
      (app.sha256 ? '<div class="field"><label>SHA-256</label><pre class="code-box">' + RKUI.escapeHtml(app.sha256) + '</pre><button type="button" class="btn btn-secondary btn-sm" id="cpAppSha">' + RKIcons.get("copy") + "<span>Copy SHA-256</span></button></div>" : "") +
      '<div class="field"><label>Termux cURL</label><pre class="code-box">' + RKUI.escapeHtml(curlCmd) + '</pre><button type="button" class="btn btn-secondary btn-sm" id="cpAppCurl">' + RKIcons.get("terminal") + "<span>Copy cURL</span></button></div>";

    fp.secondaryBtn.addEventListener("click", function () { shareApp(app); });
    fp.primaryBtn.addEventListener("click", function () {
      startDownload({ name: app.name, version: app.version, url: dl, type: app.fileType || "APK", sizeText: app.size, sha256: app.sha256 });
    });

    fp.inner.querySelectorAll("[data-ss-idx]").forEach(function (b) {
      b.addEventListener("click", function () { RKMedia.openLightbox(shots, Number(b.getAttribute("data-ss-idx"))); });
    });
    fp.inner.querySelectorAll("[data-old-ver]").forEach(function (b) {
      b.addEventListener("click", function () {
        const v = versions[Number(b.getAttribute("data-old-ver"))];
        if (v) startDownload({ name: app.name, version: v.version, url: v.downloadUrl, type: app.fileType || "APK", sizeText: v.size, sha256: v.sha256 });
      });
    });
    const edBtn = fp.inner.querySelector("#detEditBtn");
    if (edBtn) edBtn.addEventListener("click", function () { fp.close(); openPublishPage(app); });
    const shaBtn = fp.inner.querySelector("#cpAppSha");
    if (shaBtn) shaBtn.addEventListener("click", function () { RKUI.copyText(app.sha256, "SHA-256 copied"); });
    fp.inner.querySelector("#cpAppCurl").addEventListener("click", function () { RKUI.copyText(curlCmd, "cURL copied"); });
  }

  function tryOpenDeepLink() {
    if (deepLinkHandled) return;
    const appId = new URLSearchParams(location.search).get("app");
    if (!appId) return;
    const found = state.apps.find(function (x) { return x.id === appId; });
    if (found) {
      deepLinkHandled = true;
      openAppPage(found);
    }
  }

  function openOwnerUnlockModal() {
    const cfg = RKGithub.loadConfig();
    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<div class="field"><label>Owner GitHub Token</label><input type="password" id="ghPatIn" required value="' + RKUI.escapeHtml(cfg.token) + '" placeholder="ghp_..." /></div>' +
      '<button type="submit" class="btn btn-primary btn-full" id="ghConnectBtn">Unlock</button>' +
      (cfg.connected ? '<button type="button" class="btn btn-danger btn-full" id="ghClearBtn">Lock</button>' : "");

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const btn = form.querySelector("#ghConnectBtn");
      btn.disabled = true;
      btn.textContent = "Checking...";
      try {
        await RKGithub.verifyAndConnect(form.querySelector("#ghPatIn").value, RKGithub.DEFAULT_REPO, "main");
        syncOwnerUi();
        renderStore();
        RKUI.closeModal();
        RKUI.toast("Studio unlocked", "ok");
      } catch (err) {
        RKUI.toast(err.message, "danger");
        btn.disabled = false;
        btn.textContent = "Unlock";
      }
    });
    const clr = form.querySelector("#ghClearBtn");
    if (clr) clr.addEventListener("click", function () {
      RKGithub.clearConfig();
      syncOwnerUi();
      renderStore();
      RKUI.closeModal();
      RKUI.toast("Studio locked", "warn");
    });
    RKUI.openModal({ title: "Studio Access", content: form, small: true });
  }

  function openSubmitToolPage() {
    let selCat = "APKs";
    let selType = "APK";

    const fp = openFullPage({
      title: "Submit Tool to " + DEFAULT_SITE_NAME,
      primaryIcon: "upload",
      primaryLabel: "Submit Request"
    });

    fp.inner.innerHTML =
      '<p class="card-sub">Submit your Android APK, compiler, or Termux tool. Once approved by the RKStudio owner, it appears live in the store.</p>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label>App / Tool Name *</label><input type="text" id="subName" placeholder="My Tool" /></div>' +
        '<div class="field"><label>Version (Optional)</label><input type="text" id="subVer" placeholder="v1.0" /></div>' +
      "</div>" +
      '<div class="field"><label>Direct APK / Release URL *</label><input type="url" id="subUrl" class="mono-in" placeholder="https://github.com/user/repo/releases/..." /></div>' +
      '<div class="field"><label>Category</label><div class="pill-picker" id="subCatPick">' +
        CATEGORIES.map(function (c) { return '<button type="button" class="pick-chip' + (c === selCat ? " active" : "") + '" data-v="' + c + '">' + c + "</button>"; }).join("") +
      "</div></div>" +
      '<div class="field"><label>File Type</label><div class="pill-picker" id="subTypePick">' +
        TYPES.map(function (t) { return '<button type="button" class="pick-chip' + (t === selType ? " active" : "") + '" data-v="' + t + '">' + t + "</button>"; }).join("") +
      "</div></div>" +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Size (Optional)</label><input type="text" id="subSize" placeholder="12 MB" /></div>' +
        '<div class="field"><label>GitHub Repo (Optional)</label><input type="text" id="subRepo" placeholder="user/repo" /></div>' +
      "</div>" +
      '<div class="field"><label>Description (Optional)</label><textarea id="subDesc" placeholder="What does this tool do?"></textarea></div>';

    const root = fp.inner;
    const nameIn = root.querySelector("#subName");
    const urlIn = root.querySelector("#subUrl");

    function syncReady() {
      const ok = nameIn.value.trim().length > 0 && isValidHttpUrl(urlIn.value);
      fp.primaryBtn.disabled = !ok;
      fp.primaryBtn.classList.toggle("btn-publish-ready", ok);
      fp.primaryBtn.classList.toggle("btn-publish-idle", !ok);
    }

    root.querySelectorAll("#subCatPick .pick-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        selCat = b.getAttribute("data-v");
        root.querySelectorAll("#subCatPick .pick-chip").forEach(function (c) { c.classList.toggle("active", c === b); });
      });
    });
    root.querySelectorAll("#subTypePick .pick-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        selType = b.getAttribute("data-v");
        root.querySelectorAll("#subTypePick .pick-chip").forEach(function (c) { c.classList.toggle("active", c === b); });
      });
    });

    nameIn.addEventListener("input", syncReady);
    urlIn.addEventListener("input", syncReady);

    fp.primaryBtn.addEventListener("click", function () {
      if (fp.primaryBtn.disabled) return;
      const url = RKGithub.buildSubmissionIssueUrl({
        name: nameIn.value,
        version: root.querySelector("#subVer").value,
        category: selCat,
        fileType: selType,
        size: root.querySelector("#subSize").value,
        downloadUrl: urlIn.value,
        githubRepo: root.querySelector("#subRepo").value,
        description: root.querySelector("#subDesc").value
      });
      window.open(url, "_blank", "noopener,noreferrer");
      RKUI.toast("Tap 'Create' on GitHub to finish submission", "ok");
      fp.close();
    });
  }

  async function openSubmissionsInboxPage() {
    if (!RKGithub.loadConfig().connected) { openOwnerUnlockModal(); return; }
    const fp = openFullPage({ title: "Community Submissions", hideFooter: true });
    fp.inner.innerHTML = '<div class="empty-box">Loading pending submissions...</div>';

    async function loadAndPaint() {
      try {
        const subs = await RKGithub.fetchPendingSubmissions();
        state.pendingCount = subs.length;
        syncInboxBadge();
        const titleEl = fp.el.querySelector(".fp-head h3");
        if (titleEl) titleEl.textContent = "Submissions (" + subs.length + ")";

        if (!subs.length) {
          fp.inner.innerHTML = '<div class="empty-box">No pending community submissions.</div>';
          return;
        }

        fp.inner.innerHTML = subs.map(function (s, idx) {
          const a = s.app;
          const meta = formatMetaLine([a.category, a.version, a.fileType, a.size, "by @" + s.author]);
          return (
            '<div class="sub-card">' +
              '<div class="fd-row-title">' + RKUI.escapeHtml(a.name) + "</div>" +
              '<div class="card-sub">' + RKUI.escapeHtml(meta) + "</div>" +
              '<div class="code-box">' + RKUI.escapeHtml(a.downloadUrl) + "</div>" +
              (a.description ? '<p class="card-sub">' + RKUI.escapeHtml(a.description) + "</p>" : "") +
              '<div class="card-actions">' +
                '<button type="button" class="btn btn-ok btn-sm btn-grow" data-sub-ok="' + idx + '">' + RKIcons.get("check") + "<span>Approve</span></button>" +
                '<button type="button" class="btn btn-secondary btn-sm" data-sub-ed="' + idx + '">' + RKIcons.get("edit") + "<span>Edit</span></button>" +
                '<button type="button" class="btn btn-danger btn-sm" data-sub-no="' + idx + '">' + RKIcons.get("close") + "<span>Reject</span></button>" +
              "</div>" +
            "</div>"
          );
        }).join("");

        fp.inner.querySelectorAll("[data-sub-ok]").forEach(function (b) {
          b.addEventListener("click", async function () {
            const sub = subs[Number(b.getAttribute("data-sub-ok"))];
            if (!sub) return;
            b.disabled = true;
            b.textContent = "Publishing...";
            try {
              const catalog = await RKGithub.readCatalogFromGitHub();
              const apps = Array.isArray(catalog.apps) ? catalog.apps : [];
              const a = sub.app;
              const id = a.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString().slice(-4);
              const item = {
                id: id,
                name: a.name,
                version: a.version || "v1.0",
                category: a.category || "APKs",
                fileType: a.fileType || "APK",
                size: a.size || "",
                featured: false,
                iconUrl: a.iconUrl || "",
                screenshots: [],
                sha256: "",
                downloadUrl: a.downloadUrl,
                githubRepo: a.githubRepo || "",
                description: a.description || "",
                changelog: "Community submission by @" + sub.author,
                updatedAt: new Date().toISOString(),
                versions: []
              };
              apps.unshift(item);
              await RKGithub.saveCatalogToGitHub({ site: catalog.site || state.site, apps: apps }, "Approve submission: " + a.name);
              await RKGithub.closeSubmissionIssue(sub.number, "Approved and published on " + DEFAULT_SITE_NAME + ": " + getAppShareUrl(id));
              state.apps = apps;
              saveCachedState();
              renderStore();
              renderUpdates();
              RKUI.toast("Approved & published " + a.name, "ok");
              loadAndPaint();
            } catch (err) {
              b.disabled = false;
              b.textContent = "Retry";
              RKUI.toast(err.message, "danger");
            }
          });
        });

        fp.inner.querySelectorAll("[data-sub-ed]").forEach(function (b) {
          b.addEventListener("click", function () {
            const sub = subs[Number(b.getAttribute("data-sub-ed"))];
            if (!sub) return;
            fp.close();
            openPublishPage(Object.assign({}, sub.app, { _issueNumber: sub.number }));
          });
        });

        fp.inner.querySelectorAll("[data-sub-no]").forEach(function (b) {
          b.addEventListener("click", async function () {
            const sub = subs[Number(b.getAttribute("data-sub-no"))];
            if (!sub) return;
            const yes = await confirmOverlay("Reject " + sub.app.name + "?", "Close this submission without publishing?", "Reject");
            if (!yes) return;
            try {
              await RKGithub.closeSubmissionIssue(sub.number, "Submission closed by reviewer.");
              RKUI.toast("Rejected " + sub.app.name, "warn");
              loadAndPaint();
            } catch (err) { RKUI.toast(err.message, "danger"); }
          });
        });
      } catch (err) {
        fp.inner.innerHTML = '<div class="empty-box">' + RKUI.escapeHtml(err.message) + "</div>";
      }
    }

    loadAndPaint();
  }

  function openSiteBrandingPage() {
    if (!RKGithub.loadConfig().connected) { openOwnerUnlockModal(); return; }
    let logoVal = (state.site && state.site.logoUrl) || "";
    const curName = (state.site && state.site.name) || DEFAULT_SITE_NAME;

    const fp = openFullPage({ title: "Site Branding", primaryLabel: "Save Branding" });
    fp.inner.innerHTML =
      '<div class="fp-icon-stage">' +
        '<button type="button" class="fp-icon-box" id="sbIconBox" aria-label="Website Icon"></button>' +
        '<span class="fp-icon-hint" id="sbIconHint">Tap box to add website icon</span>' +
      "</div>" +
      '<div class="field"><label>Website Name</label><input type="text" id="sbNameIn" value="' + RKUI.escapeHtml(curName) + '" placeholder="RKStudio" /></div>' +
      '<p class="card-sub" style="text-align:center;">Supports square image crop, SVG code, and Android Vector XML.</p>';

    const iconBox = fp.inner.querySelector("#sbIconBox");
    const iconHint = fp.inner.querySelector("#sbIconHint");
    const nameIn = fp.inner.querySelector("#sbNameIn");

    function paintBox() {
      const safe = safeMediaUrl(logoVal);
      if (safe) {
        iconBox.classList.add("has-icon");
        iconBox.innerHTML = '<img src="' + RKUI.escapeHtml(safe) + '" alt="Website Logo" />';
        iconHint.textContent = "Tap icon to Edit or Delete";
      } else {
        iconBox.classList.remove("has-icon");
        iconBox.innerHTML = '<span class="fp-icon-empty-ico">' + RKIcons.get("image") + "</span>";
        iconHint.textContent = "Tap to set custom logo (empty = default Lion)";
      }
    }

    function syncReady() {
      const ok = nameIn.value.trim().length > 0;
      fp.primaryBtn.disabled = !ok;
      fp.primaryBtn.classList.toggle("btn-publish-ready", ok);
      fp.primaryBtn.classList.toggle("btn-publish-idle", !ok);
    }

    function openPicker() {
      RKMedia.openIconStudio({
        title: "Website Icon",
        onApply: function (dataUrl) { logoVal = dataUrl; paintBox(); syncReady(); RKUI.toast("Logo ready — tap Save", "ok"); }
      });
    }

    iconBox.addEventListener("click", function () {
      if (safeMediaUrl(logoVal)) {
        openIconActionSheet("Website Logo", openPicker, function () {
          logoVal = "";
          paintBox();
          RKUI.toast("Custom logo removed", "warn");
        }, "Delete (Use Default)");
      } else {
        openPicker();
      }
    });

    nameIn.addEventListener("input", syncReady);

    fp.primaryBtn.addEventListener("click", async function () {
      if (fp.primaryBtn.disabled) return;
      fp.primaryBtn.disabled = true;
      fp.primaryBtn.innerHTML = "<span>Saving...</span>";
      try {
        const catalog = await RKGithub.readCatalogFromGitHub();
        const nextSite = { name: nameIn.value.trim() || DEFAULT_SITE_NAME, logoUrl: logoVal };
        await RKGithub.saveCatalogToGitHub({ site: nextSite, apps: catalog.apps }, "Update site branding");
        state.site = nextSite;
        applySiteBranding();
        saveCachedState();
        fp.close();
        RKUI.toast("Website logo & name saved", "ok");
      } catch (err) {
        RKUI.toast(err.message, "danger");
        fp.primaryBtn.innerHTML = RKIcons.get("upload") + "<span>Retry Save</span>";
        syncReady();
      }
    });

    paintBox();
    syncReady();
  }

  function openManagePublishedPage() {
    if (!RKGithub.loadConfig().connected) { openOwnerUnlockModal(); return; }
    const fp = openFullPage({ title: "Published (" + state.apps.length + ")", hideFooter: true });

    function paint() {
      const headTitle = fp.el.querySelector(".fp-head h3");
      if (headTitle) headTitle.textContent = "Published (" + state.apps.length + ")";
      if (!state.apps.length) {
        fp.inner.innerHTML = '<div class="empty-box">No published apps or tools yet.</div><button type="button" class="btn btn-primary btn-full" id="mgAddNew">' + RKIcons.get("upload") + "<span>Publish New Tool</span></button>";
        fp.inner.querySelector("#mgAddNew").addEventListener("click", function () { fp.close(); openPublishPage(null); });
        return;
      }

      fp.inner.innerHTML =
        '<button type="button" class="btn btn-primary btn-full" id="mgAddNew">' + RKIcons.get("upload") + "<span>Publish New Tool</span></button>" +
        state.apps.map(function (a) {
          const meta = formatMetaLine([a.version, a.fileType, a.size, (a.versions && a.versions.length) ? ((a.versions.length + 1) + " vers") : ""]);
          return (
            '<div class="update-row">' +
              '<div class="fd-app-ico" style="width:44px;height:44px;">' + iconHtml(a) + "</div>" +
              '<div style="min-width:0;flex:1;">' +
                '<div class="fd-row-title">' + RKUI.escapeHtml(a.name) + (a.featured ? ' <span class="pill-badge cobalt">Top</span>' : "") + "</div>" +
                '<div class="card-sub">' + RKUI.escapeHtml(meta || a.category || "Published") + "</div>" +
              "</div>" +
              '<div class="fd-row-act">' +
                '<button type="button" class="fd-mini-ico" data-mg-sh="' + RKUI.escapeHtml(a.id) + '" title="Share">' + RKIcons.get("share") + "</button>" +
                '<button type="button" class="fd-mini-ico" data-mg-ed="' + RKUI.escapeHtml(a.id) + '" title="Edit">' + RKIcons.get("edit") + "</button>" +
                '<button type="button" class="fd-mini-ico danger" data-mg-del="' + RKUI.escapeHtml(a.id) + '" title="Delete">' + RKIcons.get("trash") + "</button>" +
              "</div>" +
            "</div>"
          );
        }).join("");

      fp.inner.querySelector("#mgAddNew").addEventListener("click", function () { fp.close(); openPublishPage(null); });
      fp.inner.querySelectorAll("[data-mg-sh]").forEach(function (b) {
        b.addEventListener("click", function () {
          const app = state.apps.find(function (x) { return x.id === b.getAttribute("data-mg-sh"); });
          if (app) shareApp(app);
        });
      });
      fp.inner.querySelectorAll("[data-mg-ed]").forEach(function (b) {
        b.addEventListener("click", function () {
          const app = state.apps.find(function (x) { return x.id === b.getAttribute("data-mg-ed"); });
          if (app) { fp.close(); openPublishPage(app); }
        });
      });
      fp.inner.querySelectorAll("[data-mg-del]").forEach(function (b) {
        b.addEventListener("click", async function () {
          const ok = await deleteApp(b.getAttribute("data-mg-del"));
          if (ok) paint();
        });
      });
    }

    paint();
  }

  function openPublishPage(editApp) {
    if (!RKGithub.loadConfig().connected) { openOwnerUnlockModal(); return; }
    const a = editApp || {};
    const isEdit = Boolean(a.id);
    const linkedIssue = a._issueNumber || 0;
    let iconData = a.iconUrl || "";
    let sha256 = a.sha256 || "";
    let selCat = a.category || "APKs";
    let selType = a.fileType || "APK";
    let isFeatured = Boolean(a.featured);
    let screenshots = Array.isArray(a.screenshots) ? a.screenshots.slice() : [];
    let fileUploading = false;
    let ssUploading = false;

    const fp = openFullPage({
      title: isEdit ? ("Edit " + a.name) : "Publish Tool",
      primaryLabel: isEdit ? "Save Changes" : "Publish"
    });

    fp.inner.innerHTML =
      '<div class="fp-icon-stage">' +
        '<button type="button" class="fp-icon-box" id="pubIconBox" aria-label="App Icon"></button>' +
        '<span class="fp-icon-hint" id="pubIconHint">Tap to add icon (Crop / SVG / Vector)</span>' +
      "</div>" +
      '<div class="card-actions">' +
        '<input type="file" id="pubFileIn" class="hidden" />' +
        '<button type="button" class="btn btn-ok btn-grow" id="pubPickFileBtn">' + RKIcons.get("upload") + "<span>Upload APK / Tool (&lt;=50 MB)</span></button>" +
        '<button type="button" class="btn btn-secondary" id="pubBucketBtn"><span>rk-uploads</span></button>' +
      "</div>" +
      '<div id="pubProgWrap" class="up-prog-box hidden">' +
        '<div class="up-prog-meta"><span id="pubProgLabel">Starting...</span><span id="pubProgPct">0%</span></div>' +
        '<div class="up-prog-bar"><div class="up-prog-fill" id="pubProgFill"></div></div>' +
        '<div class="card-actions" id="pubProgAct"><button type="button" class="btn btn-danger btn-sm" id="pubCancelUpBtn">Cancel Upload</button></div>' +
      "</div>" +
      '<div id="pubFileNote" class="code-box hidden"></div>' +
      '<button type="button" class="btn btn-secondary btn-sm hidden" id="pubCopyCmdBtn">' + RKIcons.get("copy") + "<span>Copy Termux Command</span></button>" +
      '<div id="pubBucketList" class="updates-list hidden"></div>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Name *</label><input type="text" id="pubName" value="' + RKUI.escapeHtml(a.name || "") + '" placeholder="App or Tool Name" /></div>' +
        '<div class="field"><label>Version (Optional)</label><input type="text" id="pubVer" value="' + RKUI.escapeHtml(a.version || "") + '" placeholder="v1.0" /></div>' +
      "</div>" +
      '<div class="field"><label>Download URL * (auto-fills on upload)</label><input type="url" id="pubUrl" class="mono-in" value="' + RKUI.escapeHtml(a.downloadUrl || "") + '" placeholder="https://github.com/..." /></div>' +
      '<div class="field"><label>Category</label><div class="pill-picker" id="pubCatPick">' +
        CATEGORIES.map(function (c) { return '<button type="button" class="pick-chip' + (c === selCat ? " active" : "") + '" data-v="' + c + '">' + c + "</button>"; }).join("") +
      "</div></div>" +
      '<div class="field"><label>File Type</label><div class="pill-picker" id="pubTypePick">' +
        TYPES.map(function (t) { return '<button type="button" class="pick-chip' + (t === selType ? " active" : "") + '" data-v="' + t + '">' + t + "</button>"; }).join("") +
      "</div></div>" +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Size (Optional)</label><input type="text" id="pubSize" value="' + RKUI.escapeHtml(a.size || "") + '" placeholder="Auto" /></div>' +
        '<div class="field"><label>Spotlight</label><button type="button" class="pick-chip' + (isFeatured ? " active" : "") + '" id="pubFeatBtn" style="height:40px;width:100%;">' + (isFeatured ? "Pinned on Top" : "Pin to Top (Optional)") + "</button></div>" +
      "</div>" +
      '<div class="field">' +
        '<label>Screenshots (Optional • Unlimited)</label>' +
        '<input type="file" id="pubSsIn" accept="image/*" multiple class="hidden" />' +
        '<div class="card-actions"><button type="button" class="btn btn-secondary btn-sm" id="pubAddSsBtn">' + RKIcons.get("image") + "<span>Add Screenshots</span></button></div>" +
        '<div id="pubSsProg" class="up-prog-box hidden"><div class="up-prog-meta"><span id="pubSsLabel">Uploading...</span><span id="pubSsPct">0%</span></div><div class="up-prog-bar"><div class="up-prog-fill" id="pubSsFill"></div></div></div>' +
        '<div id="pubSsStrip" class="ss-strip hidden"></div>' +
      "</div>" +
      '<div class="field"><label>Description (Optional)</label><textarea id="pubDesc" placeholder="Optional details...">' + RKUI.escapeHtml(a.description || "") + "</textarea></div>" +
      '<div class="field"><label>Changes (Optional)</label><input type="text" id="pubLog" value="' + RKUI.escapeHtml(a.changelog || "") + '" placeholder="Optional release notes" /></div>';

    const root = fp.inner;
    const iconBox = root.querySelector("#pubIconBox");
    const iconHint = root.querySelector("#pubIconHint");
    const nameIn = root.querySelector("#pubName");
    const urlIn = root.querySelector("#pubUrl");
    const saveBtn = fp.primaryBtn;
    const progWrap = root.querySelector("#pubProgWrap");
    const progLabel = root.querySelector("#pubProgLabel");
    const progPct = root.querySelector("#pubProgPct");
    const progFill = root.querySelector("#pubProgFill");
    const note = root.querySelector("#pubFileNote");
    const bucketList = root.querySelector("#pubBucketList");

    function syncPublishReady() {
      const ok = !fileUploading && !ssUploading && nameIn.value.trim().length > 0 && isValidHttpUrl(urlIn.value);
      saveBtn.disabled = !ok;
      saveBtn.classList.toggle("btn-publish-ready", ok);
      saveBtn.classList.toggle("btn-publish-idle", !ok);
    }

    function hasRealIcon() {
      return iconData === "builtin:primx" || Boolean(safeMediaUrl(iconData));
    }

    function paintIconBox() {
      if (iconData === "builtin:primx") {
        iconBox.classList.add("has-icon");
        iconBox.innerHTML = fitSvg(RKIcons.primxOfficialLogo());
        iconHint.textContent = "Tap icon to Edit or Delete";
      } else if (safeMediaUrl(iconData)) {
        iconBox.classList.add("has-icon");
        iconBox.innerHTML = '<img src="' + RKUI.escapeHtml(safeMediaUrl(iconData)) + '" alt="App Icon" />';
        iconHint.textContent = "Tap icon to Edit or Delete";
      } else {
        iconBox.classList.remove("has-icon");
        iconBox.innerHTML = '<span class="fp-icon-empty-ico">' + RKIcons.get("image") + "</span>";
        iconHint.textContent = "Tap to add icon (Crop / SVG / Vector)";
      }
    }

    function openIconEditor() {
      RKMedia.openIconStudio({
        title: "Tool Icon Studio",
        onApply: function (dataUrl) {
          iconData = dataUrl;
          paintIconBox();
          RKUI.toast("Icon applied", "ok");
        }
      });
    }

    iconBox.addEventListener("click", function () {
      if (hasRealIcon()) {
        openIconActionSheet("Tool Icon", openIconEditor, function () {
          iconData = "";
          paintIconBox();
          RKUI.toast("Icon deleted", "warn");
        }, "Delete Icon");
      } else {
        openIconEditor();
      }
    });

    function paintSsStrip() {
      const strip = root.querySelector("#pubSsStrip");
      strip.classList.toggle("hidden", !screenshots.length);
      strip.innerHTML = screenshots.map(function (u, idx) {
        return '<div class="ss-edit-wrap"><img src="' + RKUI.escapeHtml(u) + '" alt="Shot ' + (idx + 1) + '" /><button type="button" class="ss-del-btn" data-rm-ss="' + idx + '" aria-label="Remove"><span style="display:grid;place-items:center;width:12px;height:12px;">' + RKIcons.get("close") + "</span></button></div>";
      }).join("");
      strip.querySelectorAll("[data-rm-ss]").forEach(function (b) {
        b.addEventListener("click", function () {
          screenshots.splice(Number(b.getAttribute("data-rm-ss")), 1);
          paintSsStrip();
        });
      });
    }

    function setPick(selId, val) {
      root.querySelectorAll("#" + selId + " .pick-chip").forEach(function (c) { c.classList.toggle("active", c.getAttribute("data-v") === val); });
    }

    nameIn.addEventListener("input", syncPublishReady);
    urlIn.addEventListener("input", syncPublishReady);

    root.querySelectorAll("#pubCatPick .pick-chip").forEach(function (b) {
      b.addEventListener("click", function () { selCat = b.getAttribute("data-v"); setPick("pubCatPick", selCat); });
    });
    root.querySelectorAll("#pubTypePick .pick-chip").forEach(function (b) {
      b.addEventListener("click", function () { selType = b.getAttribute("data-v"); setPick("pubTypePick", selType); });
    });

    const featBtn = root.querySelector("#pubFeatBtn");
    featBtn.addEventListener("click", function () {
      isFeatured = !isFeatured;
      featBtn.classList.toggle("active", isFeatured);
      featBtn.textContent = isFeatured ? "Pinned on Top" : "Pin to Top (Optional)";
    });

    root.querySelector("#pubAddSsBtn").addEventListener("click", function () { root.querySelector("#pubSsIn").click(); });
    root.querySelector("#pubSsIn").addEventListener("change", async function (ev) {
      const files = Array.from(ev.target.files || []);
      ev.target.value = "";
      if (!files.length) return;
      ssUploading = true;
      syncPublishReady();
      const sProg = root.querySelector("#pubSsProg");
      const sLbl = root.querySelector("#pubSsLabel");
      const sPct = root.querySelector("#pubSsPct");
      const sFill = root.querySelector("#pubSsFill");
      sProg.classList.remove("hidden");
      const appSlug = (nameIn.value.trim() || a.id || "app");

      try {
        for (let i = 0; i < files.length; i++) {
          sLbl.textContent = "Compressing " + (i + 1) + "/" + files.length + "...";
          const comp = await RKMedia.compressScreenshot(files[i]);
          const res = await RKGithub.uploadScreenshotFile(appSlug, comp.base64, comp.ext, function (pct) {
            const totalPct = Math.round(((i + pct / 100) / files.length) * 100);
            sLbl.textContent = "Uploading image " + (i + 1) + "/" + files.length + " (" + comp.sizeText + ")";
            sPct.textContent = totalPct + "%";
            sFill.style.width = totalPct + "%";
          });
          screenshots.push(res.downloadUrl);
          paintSsStrip();
        }
        sLbl.textContent = "Uploaded " + files.length + " screenshot(s)";
        sPct.textContent = "100%";
        sFill.style.width = "100%";
        RKUI.toast("Screenshots uploaded", "ok");
      } catch (err) {
        sLbl.textContent = err.message;
        RKUI.toast(err.message, "danger");
      } finally {
        ssUploading = false;
        syncPublishReady();
      }
    });

    root.querySelector("#pubBucketBtn").addEventListener("click", async function () {
      bucketList.classList.remove("hidden");
      bucketList.innerHTML = '<div class="card-sub">Loading...</div>';
      try {
        const assets = await RKGithub.listUploadAssets();
        if (!assets.length) { bucketList.innerHTML = '<div class="card-sub">No files in rk-uploads.</div>'; return; }
        bucketList.innerHTML = assets.slice(0, 12).map(function (as, idx) {
          return '<div class="update-row"><div><strong class="mono">' + RKUI.escapeHtml(as.name) + '</strong><div class="card-sub">' + RKUI.escapeHtml(as.size) + '</div></div><button type="button" class="btn btn-primary btn-sm" data-pick-as="' + idx + '">Use</button></div>';
        }).join("");
        bucketList.querySelectorAll("[data-pick-as]").forEach(function (b) {
          b.addEventListener("click", function () {
            const as = assets[Number(b.getAttribute("data-pick-as"))];
            if (!nameIn.value.trim()) nameIn.value = as.name.replace(/^\d+_/, "").replace(/\.[^.]+$/, "");
            root.querySelector("#pubSize").value = as.size;
            urlIn.value = as.downloadUrl;
            bucketList.classList.add("hidden");
            syncPublishReady();
            RKUI.toast("Selected " + as.name, "ok");
          });
        });
      } catch (err) { bucketList.innerHTML = '<div class="card-sub">' + RKUI.escapeHtml(err.message) + "</div>"; }
    });

    let activeAbort = null;
    let lastTermuxCmd = "";
    const progAct = root.querySelector("#pubProgAct");
    const cancelUpBtn = root.querySelector("#pubCancelUpBtn");
    const copyCmdBtn = root.querySelector("#pubCopyCmdBtn");

    cancelUpBtn.addEventListener("click", function () {
      if (activeAbort && typeof activeAbort.cancel === "function") activeAbort.cancel();
      else if (activeAbort) activeAbort.aborted = true;
    });
    copyCmdBtn.addEventListener("click", function () {
      if (lastTermuxCmd) RKUI.copyText(lastTermuxCmd, "Termux command copied");
    });
    fp.el.querySelector("#fpTopClose").addEventListener("click", function () {
      if (activeAbort && activeAbort.cancel) activeAbort.cancel();
    });
    if (fp.secondaryBtn) {
      fp.secondaryBtn.addEventListener("click", function () {
        if (activeAbort && activeAbort.cancel) activeAbort.cancel();
      });
    }

    root.querySelector("#pubPickFileBtn").addEventListener("click", function () {
      if (fileUploading) { RKUI.toast("Upload already running", "warn"); return; }
      root.querySelector("#pubFileIn").click();
    });
    root.querySelector("#pubFileIn").addEventListener("change", async function (ev) {
      const f = ev.target.files && ev.target.files[0];
      ev.target.value = "";
      if (!f) return;
      if (!nameIn.value.trim()) nameIn.value = f.name.replace(/\.[^.]+$/, "");
      root.querySelector("#pubSize").value = RKUI.formatBytes(f.size);
      if (/\.apk$/i.test(f.name)) selType = "APK";
      else if (/\.jar$/i.test(f.name)) selType = "JAR";
      else if (/\.sh$/i.test(f.name)) selType = "SCRIPT";
      else if (/\.zip$/i.test(f.name)) selType = "ZIP";
      setPick("pubTypePick", selType);

      fileUploading = true;
      activeAbort = { aborted: false, cancel: null };
      syncPublishReady();
      progWrap.classList.remove("hidden");
      progAct.classList.remove("hidden");
      note.classList.add("hidden");
      copyCmdBtn.classList.add("hidden");
      progLabel.textContent = "Starting upload (" + RKUI.formatBytes(f.size) + ")...";
      progPct.textContent = "2%";
      progFill.style.width = "2%";

      await new Promise(function (r) { setTimeout(r, 40); });

      try {
        if (f.size <= 50 * 1024 * 1024) {
          progLabel.textContent = "Hashing SHA-256...";
          progPct.textContent = "4%";
          progFill.style.width = "4%";
          sha256 = await RKUI.computeSha256(f);
        }
        const res = await RKGithub.uploadPackageFile(f, root.querySelector("#pubVer").value || "v1.0", function (p) {
          progLabel.textContent = p.stage || "Uploading...";
          progPct.textContent = (p.pct || 0) + "%";
          progFill.style.width = (p.pct || 0) + "%";
        }, activeAbort);
        if (res.useTermux) {
          lastTermuxCmd = res.command;
          progWrap.classList.add("hidden");
          note.classList.remove("hidden");
          copyCmdBtn.classList.remove("hidden");
          note.textContent = "File > 50 MB (" + res.size + "). Run in Termux:\n" + res.command;
          RKUI.copyText(res.command, "Termux command copied");
        } else {
          urlIn.value = res.downloadUrl;
          progAct.classList.add("hidden");
          progLabel.textContent = "Uploaded (" + res.size + ") — tap Publish";
          progPct.textContent = "100%";
          progFill.style.width = "100%";
          RKUI.toast("Upload complete — tap Publish!", "ok");
        }
      } catch (err) {
        if (err && err.name === "AbortError") {
          progWrap.classList.add("hidden");
          RKUI.toast("Upload cancelled", "warn");
        } else {
          progAct.classList.add("hidden");
          progLabel.textContent = err.message || "Upload failed";
          RKUI.toast(err.message || "Upload failed", "danger");
        }
      } finally {
        activeAbort = null;
        fileUploading = false;
        syncPublishReady();
      }
    });

    saveBtn.addEventListener("click", async function () {
      if (saveBtn.disabled) return;
      saveBtn.disabled = true;
      saveBtn.innerHTML = "<span>Publishing...</span>";
      try {
        const catalog = await RKGithub.readCatalogFromGitHub();
        const apps = Array.isArray(catalog.apps) ? catalog.apps : [];
        const name = nameIn.value.trim();
        const newVer = root.querySelector("#pubVer").value.trim();
        const newUrl = urlIn.value.trim();
        const id = a.id || (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString().slice(-4));
        const prevIdx = apps.findIndex(function (x) { return x.id === id; });
        const prev = prevIdx >= 0 ? apps[prevIdx] : null;
        if (isFeatured) apps.forEach(function (x) { x.featured = false; });

        const historyVers = prev && Array.isArray(prev.versions) ? prev.versions.slice() : [];
        if (prev && prev.downloadUrl && (prev.downloadUrl !== newUrl || (prev.version && newVer && prev.version !== newVer))) {
          const already = historyVers.some(function (v) { return v.downloadUrl === prev.downloadUrl; });
          if (!already) {
            historyVers.unshift({
              version: prev.version || "Previous",
              downloadUrl: prev.downloadUrl,
              size: prev.size || "",
              sha256: prev.sha256 || "",
              updatedAt: prev.updatedAt || ""
            });
          }
        }

        const item = {
          id: id,
          name: name,
          version: newVer,
          category: selCat,
          fileType: selType,
          size: root.querySelector("#pubSize").value.trim(),
          featured: isFeatured,
          iconUrl: iconData,
          screenshots: screenshots,
          sha256: sha256,
          downloadUrl: newUrl,
          githubRepo: prev ? (prev.githubRepo || a.githubRepo || "") : (a.githubRepo || ""),
          description: root.querySelector("#pubDesc").value.trim(),
          changelog: root.querySelector("#pubLog").value.trim(),
          updatedAt: new Date().toISOString(),
          versions: historyVers.slice(0, 12)
        };
        if (prevIdx >= 0) apps[prevIdx] = item;
        else apps.unshift(item);

        await RKGithub.saveCatalogToGitHub({ site: catalog.site || state.site, apps: apps }, (isEdit ? "Update " : "Publish ") + name);
        if (linkedIssue) {
          await RKGithub.closeSubmissionIssue(linkedIssue, "Published on " + DEFAULT_SITE_NAME + ": " + getAppShareUrl(id)).catch(function () {});
          refreshInboxCount();
        }
        state.apps = apps;
        saveCachedState();
        renderStore();
        renderUpdates();
        fp.close();
        RKUI.toast("Published " + name, "ok");
      } catch (err) {
        RKUI.toast(err.message, "danger");
        saveBtn.innerHTML = RKIcons.get("upload") + "<span>" + (isEdit ? "Retry Save" : "Retry Publish") + "</span>";
        syncPublishReady();
      }
    });

    paintIconBox();
    paintSsStrip();
    syncPublishReady();
  }

  async function openImportGitHubModal() {
    if (!RKGithub.loadConfig().connected) { openOwnerUnlockModal(); return; }
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML = '<div class="card-sub">Scanning your GitHub releases...</div>';
    RKUI.openModal({ title: "Import from GitHub", content: box });

    try {
      const assets = await RKGithub.fetchAllOwnerReleases();
      if (!assets.length) { box.innerHTML = '<div class="empty-box">No release files found on your GitHub.</div>'; return; }
      box.innerHTML = assets.map(function (it, i) {
        const exists = state.apps.some(function (a) { return a.downloadUrl === it.downloadUrl || a.id === it.id; });
        return (
          '<div class="update-row">' +
            '<div style="min-width:0;flex:1;"><strong>' + RKUI.escapeHtml(it.name) + '</strong><div class="card-sub">' + RKUI.escapeHtml(formatMetaLine([it.version, it.fileType, it.size])) + "</div></div>" +
            (exists ? '<span class="pill-badge ok">Published</span>' : '<button type="button" class="btn btn-primary btn-sm" data-imp-idx="' + i + '">Publish</button>') +
          "</div>"
        );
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
            await RKGithub.saveCatalogToGitHub({ site: catalog.site || state.site, apps: apps }, "Publish " + picked.name);
            state.apps = apps;
            saveCachedState();
            renderStore();
            renderUpdates();
            b.textContent = "Published";
            RKUI.toast("Published " + picked.name, "ok");
          } catch (err) {
            b.disabled = false;
            b.textContent = "Retry";
            RKUI.toast(err.message, "danger");
          }
        });
      });
    } catch (err) { box.innerHTML = '<div class="empty-box">' + RKUI.escapeHtml(err.message) + "</div>"; }
  }

  async function deleteApp(id) {
    const app = state.apps.find(function (x) { return x.id === id; });
    if (!app) return false;
    const ok = await confirmOverlay("Delete " + app.name + "?", "Remove permanently from catalog?", "Delete");
    if (!ok) return false;
    try {
      const catalog = await RKGithub.readCatalogFromGitHub();
      const apps = (Array.isArray(catalog.apps) ? catalog.apps : []).filter(function (x) {
        return x.id !== id && x.downloadUrl !== app.downloadUrl;
      });
      await RKGithub.saveCatalogToGitHub({ site: catalog.site || state.site, apps: apps }, "Delete " + app.name);
      state.apps = apps;
      saveCachedState();
      renderStore();
      renderUpdates();
      RKUI.toast("Deleted " + app.name, "warn");
      return true;
    } catch (err) {
      RKUI.toast(err.message, "danger");
      return false;
    }
  }

  function openTermuxGuideModal() {
    const cmd = 'bash /sdcard/RK-Studio/rk-upload.sh /sdcard/Download/app.apk "PrimX-IDE" "v6.2" "IDEs"';
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<pre class="code-box">' + RKUI.escapeHtml(cmd) + "</pre>" +
      '<button type="button" class="btn btn-primary btn-full" id="cpTermuxCmd">' + RKIcons.get("copy") + "<span>Copy Command</span></button>";
    box.querySelector("#cpTermuxCmd").addEventListener("click", function () { RKUI.copyText(cmd, "Copied"); });
    RKUI.openModal({ title: "Termux Upload", content: box, small: true });
  }

  async function syncCatalog() {
    try {
      const res = await fetch("./data/catalog.json?t=" + Date.now(), { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && data.site) state.site = data.site;
        if (Array.isArray(data.apps)) state.apps = data.apps;
        applySiteBranding();
        saveCachedState();
        renderStore();
        renderUpdates();
        tryOpenDeepLink();
      }
    } catch (e) {}
    RKMaven.syncRemote(function () { renderUpdates(); });
  }

  function init() {
    document.documentElement.removeAttribute("data-theme");
    const logoEl = document.getElementById("brandLogoSlot");
    if (logoEl) defaultLogoHtml = logoEl.innerHTML;

    applySiteBranding();
    hydrateIcons();
    RKDownloader.wire();
    RKMaven.wire();
    RKExplore.wire({
      onStartDownload: startDownload,
      onQuickPublish: function (prefill) { openPublishPage(prefill); }
    });

    renderStore();
    renderUpdates();
    tryOpenDeepLink();

    document.getElementById("publicSubmitBtn").addEventListener("click", openSubmitToolPage);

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
      RKMaven.setSearch("");
      renderUpdates();
    });
    searchIn.addEventListener("input", function () {
      state.search = searchIn.value;
      renderStore();
      RKMaven.setSearch(state.search);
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
    document.getElementById("fabMainBtn").addEventListener("click", function () { fabWrap.classList.toggle("open"); });
    document.getElementById("fabPublishBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); openPublishPage(null); });
    document.getElementById("fabInboxBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); openSubmissionsInboxPage(); });
    document.getElementById("fabManageBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); openManagePublishedPage(); });
    document.getElementById("fabBrandBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); openSiteBrandingPage(); });
    document.getElementById("fabSyncGhBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); openImportGitHubModal(); });
    document.getElementById("fabGuideBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); openTermuxGuideModal(); });
    document.getElementById("fabLockBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); RKGithub.clearConfig(); syncOwnerUi(); renderStore(); RKUI.toast("Studio locked", "warn"); });
    document.getElementById("updatesSyncBtn").addEventListener("click", function () { RKUI.toast("Refreshing...", "ok"); syncCatalog(); });

    syncCatalog();
  }

  init();
})();