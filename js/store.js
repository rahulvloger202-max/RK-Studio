(function () {
  "use strict";

  const APP_CACHE_KEY = "rk_apps_cache_v3";
  const GH_SYNC_TS_KEY = "rk_gh_sync_ts_v3";
  const CATEGORIES = ["IDEs", "APKs", "Compilers", "Termux", "Tools", "Scripts"];
  const TYPES = ["APK", "ZIP", "JAR", "SCRIPT", "BIN"];

  const CORE_APPS = [
    {
      id: "primx-ide",
      name: "PrimX-IDE",
      version: "v6.1",
      category: "IDEs",
      fileType: "APK",
      size: "31.3 MB",
      featured: true,
      iconUrl: "builtin:primx",
      sha256: "",
      downloadUrl: "https://github.com/rahulvloger202-max/RK-Studio/releases",
      githubRepo: "rahulvloger202-max/RK-Studio",
      description: "On-device Android Studio clone with Canvas code editor, ECJ/AAPT2/D8 APK builder, and PRoot terminal.",
      changelog: "Public v6.1 release.",
      updatedAt: "2026-12-10T00:00:00Z",
      versions: []
    },
    {
      id: "rk-upload-cli",
      name: "RK Upload CLI",
      version: "v2.0",
      category: "Scripts",
      fileType: "SCRIPT",
      size: "4 KB",
      featured: false,
      iconUrl: "",
      sha256: "",
      downloadUrl: "https://raw.githubusercontent.com/rahulvloger202-max/RK-Studio/main/rk-upload.sh",
      githubRepo: "",
      description: "Termux script to upload APKs up to 2 GB to GitHub Releases and sync catalog.json.",
      changelog: "Automatic catalog sync + SHA-256 checksum.",
      updatedAt: "2026-12-16T00:00:00Z",
      versions: []
    }
  ];

  function loadCachedApps() {
    try {
      const raw = localStorage.getItem(APP_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.apps) && parsed.apps.length) return parsed;
      }
    } catch (e) {}
    return { updatedAt: "2026-12-16T00:00:00Z", apps: CORE_APPS.slice() };
  }

  function saveCachedApps(apps, updatedAt) {
    try { localStorage.setItem(APP_CACHE_KEY, JSON.stringify({ updatedAt: updatedAt || "", apps: apps })); } catch (e) {}
  }

  const initial = loadCachedApps();
  const state = {
    tab: "store",
    category: "All",
    search: "",
    apps: initial.apps,
    catalogUpdatedAt: initial.updatedAt,
    brandTapCount: 0,
    brandTapTimer: 0
  };

  function mergeApps(baseList, extraList) {
    const map = new Map();
    (baseList || []).forEach(function (a) {
      if (a && a.id) map.set(a.id, Object.assign({}, a));
    });
    (extraList || []).forEach(function (a) {
      if (!a || !a.downloadUrl) return;
      let matchKey = "";
      map.forEach(function (val, key) {
        if (val.downloadUrl === a.downloadUrl || (val.name && a.name && val.name.toLowerCase() === a.name.toLowerCase() && val.fileType === a.fileType)) {
          matchKey = key;
        }
      });
      if (matchKey) {
        const prev = map.get(matchKey);
        if (!prev.downloadUrl || /\/releases\/?$/i.test(prev.downloadUrl)) {
          map.set(matchKey, Object.assign({}, prev, {
            downloadUrl: a.downloadUrl,
            size: a.size || prev.size,
            version: a.version && a.version !== "Release" ? a.version : prev.version,
            updatedAt: a.updatedAt || prev.updatedAt
          }));
        }
      } else {
        map.set(a.id, Object.assign({}, a));
      }
    });
    return Array.from(map.values()).sort(function (x, y) {
      if (Boolean(x.featured) !== Boolean(y.featured)) return x.featured ? -1 : 1;
      return (Date.parse(y.updatedAt) || 0) - (Date.parse(x.updatedAt) || 0);
    });
  }

  function iconHtml(app) {
    if (app.iconUrl === "builtin:primx" || app.id === "primx-ide") return RKIcons.primxOfficialLogo();
    const safe = RKUI.safeIconSrc(app.iconUrl);
    if (safe) return '<img src="' + RKUI.escapeHtml(safe) + '" alt="' + RKUI.escapeHtml(app.name) + '" loading="lazy" />';
    return RKIcons.generateAppLogo(app.name, app.category);
  }

  function hydrateIcons() {
    document.querySelectorAll("[data-ico]").forEach(function (el) {
      el.innerHTML = RKIcons.get(el.getAttribute("data-ico"));
    });
    document.getElementById("searchIconSlot").innerHTML = RKIcons.get("search");
    document.getElementById("clearSearchBtn").innerHTML = RKIcons.get("close");
    document.getElementById("fabMainBtn").innerHTML = RKIcons.get("plus");
    syncThemeIcon();
    syncOwnerUi();
  }

  function syncThemeIcon() {
    const isDark = (document.documentElement.getAttribute("data-theme") || "dark") === "dark";
    document.getElementById("themeToggleBtn").innerHTML = RKIcons.get(isDark ? "sun" : "moon");
  }

  function syncOwnerUi() {
    const unlocked = RKGithub.loadConfig().connected;
    document.querySelectorAll(".owner-only").forEach(function (el) { el.classList.toggle("hidden", !unlocked); });
    const pill = document.getElementById("ownerModePill");
    if (pill) pill.classList.toggle("hidden", !unlocked);
  }

  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll(".tab-panel").forEach(function (p) { p.classList.remove("active"); });
    const target = document.getElementById("panel-" + tab);
    if (target) target.classList.add("active");
    document.querySelectorAll(".nav-tab").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function wireStoreActions(root) {
    root.querySelectorAll("[data-app-det]").forEach(function (el) {
      el.addEventListener("click", function () {
        const app = state.apps.find(function (x) { return x.id === el.getAttribute("data-app-det"); });
        if (app) openAppModal(app);
      });
    });
    root.querySelectorAll("[data-app-dl]").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const app = state.apps.find(function (x) { return x.id === b.getAttribute("data-app-dl"); });
        if (app) RKDownloader.start({ name: app.name, version: app.version, url: app.downloadUrl, type: app.fileType || "APK", sizeText: app.size, sha256: app.sha256 });
      });
    });
    root.querySelectorAll("[data-app-ed]").forEach(function (b) {
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const app = state.apps.find(function (x) { return x.id === b.getAttribute("data-app-ed"); });
        if (app) openPublishModal(app);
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
      grid.innerHTML = '<div class="empty-box">No apps or tools found.</div>';
      return;
    }

    let rows = list;
    if (state.category === "All" && !q) {
      const hero = list.find(function (x) { return x.featured; }) || list[0];
      rows = list.filter(function (x) { return x.id !== hero.id; });
      heroSlot.innerHTML =
        '<article class="fd-hero" data-app-det="' + RKUI.escapeHtml(hero.id) + '">' +
          '<div class="fd-hero-top">' +
            '<div class="fd-hero-ico">' + iconHtml(hero) + "</div>" +
            '<div class="fd-hero-info">' +
              '<div class="fd-hero-title">' + RKUI.escapeHtml(hero.name) + "</div>" +
              '<div class="fd-hero-meta">' + RKUI.escapeHtml(hero.category || "Tools") + " • " + RKUI.escapeHtml(hero.version || "v1.0") + " • " + RKUI.escapeHtml(hero.size || "GitHub") + "</div>" +
            "</div>" +
          "</div>" +
          '<p class="fd-hero-desc">' + RKUI.escapeHtml(hero.description || "") + "</p>" +
          '<div class="fd-hero-foot">' +
            '<button type="button" class="fd-get-btn solid" data-app-dl="' + RKUI.escapeHtml(hero.id) + '">Install</button>' +
            (isOwner ? '<button type="button" class="fd-mini-ico" data-app-ed="' + RKUI.escapeHtml(hero.id) + '">' + RKIcons.get("edit") + "</button>" : "") +
            (isOwner ? '<button type="button" class="fd-mini-ico danger" data-app-del="' + RKUI.escapeHtml(hero.id) + '">' + RKIcons.get("trash") + "</button>" : "") +
          "</div>" +
        "</article>";
      wireStoreActions(heroSlot);
    } else {
      heroSlot.innerHTML = "";
    }

    grid.innerHTML = rows.map(function (a) {
      return (
        '<article class="fd-row" data-app-det="' + RKUI.escapeHtml(a.id) + '">' +
          '<div class="fd-app-ico">' + iconHtml(a) + "</div>" +
          '<div class="fd-row-body">' +
            '<div class="fd-row-title">' + RKUI.escapeHtml(a.name) + "</div>" +
            '<div class="fd-row-desc">' + RKUI.escapeHtml(a.description || "") + "</div>" +
            '<div class="fd-row-meta">' + RKUI.escapeHtml(a.version || "v1.0") + " • " + RKUI.escapeHtml(a.fileType || "APK") + " • " + RKUI.escapeHtml(a.size || "GitHub") + "</div>" +
          "</div>" +
          '<div class="fd-row-act">' +
            '<button type="button" class="fd-get-btn" data-app-dl="' + RKUI.escapeHtml(a.id) + '">Get</button>' +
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
      items.push({ kind: a.fileType || "APK", name: a.name, sub: a.changelog || a.description || "", version: a.version || "v1.0", updatedAt: a.updatedAt || "", url: a.downloadUrl || "", sizeText: a.size || "", icon: iconHtml(a) });
    });
    RKMaven.getPackages().forEach(function (p) {
      const u = RKMaven.buildUrls(p);
      items.push({ kind: "MAVEN", name: p.name || p.artifact, sub: p.group + ":" + p.artifact, version: p.version, updatedAt: p.updatedAt || "", url: u.primary, sizeText: "." + u.primaryExt, icon: RKIcons.generateAppLogo(p.name || p.artifact, p.category) });
    });

    items.sort(function (a, b) { return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0); });
    const filtered = items.filter(function (it) {
      return !q || (it.name + " " + it.sub + " " + it.version + " " + it.kind).toLowerCase().indexOf(q) !== -1;
    });

    el.innerHTML = filtered.length ? filtered.map(function (it, idx) {
      return (
        '<article class="fd-row">' +
          '<div class="fd-app-ico">' + it.icon + "</div>" +
          '<div class="fd-row-body">' +
            '<div class="fd-row-title">' + RKUI.escapeHtml(it.name) + "</div>" +
            '<div class="fd-row-desc">' + RKUI.escapeHtml(it.sub) + "</div>" +
            '<div class="fd-row-meta">' + RKUI.escapeHtml(it.version) + " • " + RKUI.escapeHtml(it.kind) + " • " + RKUI.escapeHtml(RKUI.formatDate(it.updatedAt)) + "</div>" +
          "</div>" +
          '<div class="fd-row-act"><button type="button" class="fd-get-btn" data-upd-dl="' + idx + '">Get</button></div>' +
        "</article>"
      );
    }).join("") : '<div class="empty-box">No releases match your search.</div>';

    el.querySelectorAll("[data-upd-dl]").forEach(function (b) {
      b.addEventListener("click", function () {
        const it = filtered[Number(b.getAttribute("data-upd-dl"))];
        if (it) RKDownloader.start({ name: it.name, version: it.version, url: it.url, type: it.kind, sizeText: it.sizeText });
      });
    });
  }

  function openAppModal(app) {
    const dl = RKUI.safeUrl(app.downloadUrl) || "";
    const fname = String(app.name || "tool").replace(/\s+/g, "_") + "." + String(app.fileType || "apk").toLowerCase();
    const curlCmd = 'curl -fSL -o "' + fname + '" "' + dl + '"';
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="fd-hero-meta">' + RKUI.escapeHtml(app.version || "v1.0") + " • " + RKUI.escapeHtml(app.fileType || "APK") + " • " + RKUI.escapeHtml(app.size || "GitHub") + "</div>" +
      '<p style="color:var(--muted);font-weight:600;">' + RKUI.escapeHtml(app.description || "") + "</p>" +
      (app.changelog ? '<div class="field"><label>Changes</label><pre class="code-box">' + RKUI.escapeHtml(app.changelog) + "</pre></div>" : "") +
      (app.sha256 ? '<div class="field"><label>SHA-256</label><pre class="code-box">' + RKUI.escapeHtml(app.sha256) + '</pre><button type="button" class="btn btn-secondary btn-sm" id="cpAppSha">' + RKIcons.get("copy") + "<span>Copy SHA-256</span></button></div>" : "") +
      '<div class="field"><label>Termux cURL</label><pre class="code-box">' + RKUI.escapeHtml(curlCmd) + '</pre><button type="button" class="btn btn-secondary btn-sm" id="cpAppCurl">' + RKIcons.get("terminal") + "<span>Copy cURL</span></button></div>" +
      '<button type="button" class="btn btn-primary btn-full" id="detDlBtn">' + RKIcons.get("download") + "<span>Download (" + RKUI.escapeHtml(app.size || "GitHub") + ")</span></button>";

    box.querySelector("#detDlBtn").addEventListener("click", function () {
      RKDownloader.start({ name: app.name, version: app.version, url: dl, type: app.fileType || "APK", sizeText: app.size, sha256: app.sha256 });
    });
    const shaBtn = box.querySelector("#cpAppSha");
    if (shaBtn) shaBtn.addEventListener("click", function () { RKUI.copyText(app.sha256, "SHA-256 copied"); });
    box.querySelector("#cpAppCurl").addEventListener("click", function () { RKUI.copyText(curlCmd, "cURL copied"); });
    RKUI.openModal({ title: app.name, content: box });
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

  function openPublishModal(editApp) {
    if (!RKGithub.loadConfig().connected) { openOwnerUnlockModal(); return; }
    const a = editApp || {};
    let iconData = a.iconUrl || "";
    let sha256 = a.sha256 || "";
    let selCat = a.category || "APKs";
    let selType = a.fileType || "APK";

    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<div class="card-actions">' +
        '<input type="file" id="pubFileIn" class="hidden" />' +
        '<button type="button" class="btn btn-ok btn-grow" id="pubPickFileBtn">' + RKIcons.get("upload") + "<span>Upload (&lt;=20 MB)</span></button>" +
        '<button type="button" class="btn btn-secondary" id="pubBucketBtn"><span>rk-uploads</span></button>' +
      "</div>" +
      '<div id="pubFileNote" class="code-box hidden"></div>' +
      '<div id="pubBucketList" class="updates-list hidden"></div>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Name</label><input type="text" id="pubName" required value="' + RKUI.escapeHtml(a.name || "") + '" placeholder="PrimX-IDE" /></div>' +
        '<div class="field"><label>Version</label><input type="text" id="pubVer" required value="' + RKUI.escapeHtml(a.version || "v1.0") + '" /></div>' +
      "</div>" +
      '<div class="field"><label>Category</label><div class="pill-picker" id="pubCatPick">' +
        CATEGORIES.map(function (c) { return '<button type="button" class="pick-chip' + (c === selCat ? " active" : "") + '" data-v="' + c + '">' + c + "</button>"; }).join("") +
      "</div></div>" +
      '<div class="field"><label>Type</label><div class="pill-picker" id="pubTypePick">' +
        TYPES.map(function (t) { return '<button type="button" class="pick-chip' + (t === selType ? " active" : "") + '" data-v="' + t + '">' + t + "</button>"; }).join("") +
      "</div></div>" +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Size</label><input type="text" id="pubSize" required value="' + RKUI.escapeHtml(a.size || "") + '" placeholder="24 MB" /></div>' +
        '<div class="field"><label>Icon</label><input type="file" id="pubIconIn" accept="image/*" class="hidden" /><button type="button" class="btn btn-secondary btn-full" id="pubIconBtn">' + RKIcons.get("image") + "<span>Icon</span></button></div>" +
      "</div>" +
      '<div class="field"><label>Direct URL</label><input type="url" id="pubUrl" required class="mono-in" value="' + RKUI.escapeHtml(a.downloadUrl || "") + '" placeholder="https://github.com/..." /></div>' +
      '<div class="field"><label>Description</label><textarea id="pubDesc" required>' + RKUI.escapeHtml(a.description || "") + "</textarea></div>" +
      '<div class="field"><label>Changes</label><input type="text" id="pubLog" value="' + RKUI.escapeHtml(a.changelog || "") + '" /></div>' +
      '<button type="submit" class="btn btn-primary btn-full" id="pubSaveBtn">' + (editApp ? "Save Changes" : "Publish") + "</button>";

    function setPick(selId, val) {
      form.querySelectorAll("#" + selId + " .pick-chip").forEach(function (c) { c.classList.toggle("active", c.getAttribute("data-v") === val); });
    }
    form.querySelectorAll("#pubCatPick .pick-chip").forEach(function (b) {
      b.addEventListener("click", function () { selCat = b.getAttribute("data-v"); setPick("pubCatPick", selCat); });
    });
    form.querySelectorAll("#pubTypePick .pick-chip").forEach(function (b) {
      b.addEventListener("click", function () { selType = b.getAttribute("data-v"); setPick("pubTypePick", selType); });
    });

    const note = form.querySelector("#pubFileNote");
    const bucketList = form.querySelector("#pubBucketList");

    form.querySelector("#pubBucketBtn").addEventListener("click", async function () {
      bucketList.classList.remove("hidden");
      bucketList.innerHTML = '<div class="card-sub">Loading...</div>';
      try {
        const assets = await RKGithub.listUploadAssets();
        if (!assets.length) { bucketList.innerHTML = '<div class="card-sub">Empty</div>'; return; }
        bucketList.innerHTML = assets.slice(0, 12).map(function (as, idx) {
          return '<div class="update-row"><div><strong class="mono">' + RKUI.escapeHtml(as.name) + '</strong><div class="card-sub">' + RKUI.escapeHtml(as.size) + '</div></div><button type="button" class="btn btn-primary btn-sm" data-pick-as="' + idx + '">Use</button></div>';
        }).join("");
        bucketList.querySelectorAll("[data-pick-as]").forEach(function (b) {
          b.addEventListener("click", function () {
            const as = assets[Number(b.getAttribute("data-pick-as"))];
            if (!form.querySelector("#pubName").value.trim()) form.querySelector("#pubName").value = as.name.replace(/^\d+_/, "").replace(/\.[^.]+$/, "");
            form.querySelector("#pubSize").value = as.size;
            form.querySelector("#pubUrl").value = as.downloadUrl;
            bucketList.classList.add("hidden");
            RKUI.toast("Selected " + as.name, "ok");
          });
        });
      } catch (err) { bucketList.innerHTML = '<div class="card-sub">' + RKUI.escapeHtml(err.message) + "</div>"; }
    });

    form.querySelector("#pubIconBtn").addEventListener("click", function () { form.querySelector("#pubIconIn").click(); });
    form.querySelector("#pubIconIn").addEventListener("change", async function (ev) {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      try { iconData = await RKUI.compressIconFile(f); RKUI.toast("Icon ready", "ok"); }
      catch (err) { RKUI.toast(err.message, "danger"); }
    });

    form.querySelector("#pubPickFileBtn").addEventListener("click", function () { form.querySelector("#pubFileIn").click(); });
    form.querySelector("#pubFileIn").addEventListener("change", async function (ev) {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      if (!form.querySelector("#pubName").value.trim()) form.querySelector("#pubName").value = f.name.replace(/\.[^.]+$/, "");
      form.querySelector("#pubSize").value = RKUI.formatBytes(f.size);
      if (/\.apk$/i.test(f.name)) selType = "APK";
      else if (/\.jar$/i.test(f.name)) selType = "JAR";
      else if (/\.sh$/i.test(f.name)) selType = "SCRIPT";
      else if (/\.zip$/i.test(f.name)) selType = "ZIP";
      setPick("pubTypePick", selType);

      note.classList.remove("hidden");
      note.textContent = "Computing SHA-256...";
      sha256 = await RKUI.computeSha256(f);
      try {
        const res = await RKGithub.uploadPackageFile(f, form.querySelector("#pubVer").value, function (m) { note.textContent = m; });
        if (res.useTermux) {
          note.textContent = "Run in Termux:\n" + res.command;
          RKUI.copyText(res.command, "Termux command copied");
        } else {
          form.querySelector("#pubUrl").value = res.downloadUrl;
          note.textContent = "Uploaded. SHA-256: " + sha256;
          RKUI.toast("Uploaded", "ok");
        }
      } catch (err) { note.textContent = err.message; RKUI.toast(err.message, "danger"); }
    });

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const btn = form.querySelector("#pubSaveBtn");
      btn.disabled = true;
      btn.textContent = "Saving...";
      try {
        const catalog = await RKGithub.readCatalogFromGitHub();
        const apps = Array.isArray(catalog.apps) ? catalog.apps : [];
        const name = form.querySelector("#pubName").value.trim();
        const id = a.id || (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString().slice(-4));
        const prevIdx = apps.findIndex(function (x) { return x.id === id; });
        const prev = prevIdx >= 0 ? apps[prevIdx] : null;
        const item = {
          id: id, name: name, version: form.querySelector("#pubVer").value.trim(),
          category: selCat, fileType: selType, size: form.querySelector("#pubSize").value.trim(),
          featured: Boolean(prev && prev.featured), iconUrl: iconData, sha256: sha256,
          downloadUrl: form.querySelector("#pubUrl").value.trim(),
          githubRepo: prev ? (prev.githubRepo || "") : "",
          description: form.querySelector("#pubDesc").value.trim(),
          changelog: form.querySelector("#pubLog").value.trim(),
          updatedAt: new Date().toISOString(), versions: prev && Array.isArray(prev.versions) ? prev.versions : []
        };
        if (prevIdx >= 0) apps[prevIdx] = item;
        else apps.unshift(item);

        await RKGithub.saveCatalogToGitHub({ apps: apps }, (editApp ? "Update " : "Publish ") + name);
        state.apps = apps;
        state.catalogUpdatedAt = item.updatedAt;
        saveCachedApps(state.apps, state.catalogUpdatedAt);
        renderStore();
        renderUpdates();
        RKUI.closeModal();
        RKUI.toast("Saved " + name, "ok");
      } catch (err) {
        RKUI.toast(err.message, "danger");
        btn.disabled = false;
        btn.textContent = "Retry";
      }
    });
    RKUI.openModal({ title: editApp ? ("Edit " + a.name) : "Publish", content: form });
  }

  async function deleteApp(id) {
    const app = state.apps.find(function (x) { return x.id === id; });
    if (!app) return;
    const ok = await RKUI.confirmDialog("Delete " + app.name + "?", "Remove this entry from catalog?", "Delete", true);
    if (!ok) return;
    try {
      const catalog = await RKGithub.readCatalogFromGitHub();
      const apps = (catalog.apps || []).filter(function (x) { return x.id !== id; });
      await RKGithub.saveCatalogToGitHub({ apps: apps }, "Remove " + app.name);
      state.apps = apps;
      saveCachedApps(state.apps, new Date().toISOString());
      renderStore();
      renderUpdates();
      RKUI.toast("Deleted " + app.name, "warn");
    } catch (err) { RKUI.toast(err.message, "danger"); }
  }

  async function syncAllGitHubIntoCatalog(saveToRepo) {
    try {
      const ghApps = await RKGithub.fetchAllOwnerReleases();
      if (!ghApps.length) {
        if (saveToRepo) RKUI.toast("No new GitHub assets found", "warn");
        return;
      }
      state.apps = mergeApps(state.apps, ghApps);
      state.catalogUpdatedAt = new Date().toISOString();
      saveCachedApps(state.apps, state.catalogUpdatedAt);
      renderStore();
      renderUpdates();
      try { localStorage.setItem(GH_SYNC_TS_KEY, String(Date.now())); } catch (e) {}

      if (saveToRepo && RKGithub.loadConfig().connected) {
        await RKGithub.saveCatalogToGitHub({ apps: state.apps }, "Sync GitHub APKs");
        RKUI.toast("Synced " + state.apps.length + " items", "ok");
      } else if (saveToRepo) {
        RKUI.toast("Loaded " + ghApps.length + " assets", "ok");
      }
    } catch (err) {
      if (saveToRepo) RKUI.toast(err.message, "danger");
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
    RKUI.openModal({ title: "Termux 2GB Upload", content: box, small: true });
  }

  async function syncBackground(forceGh) {
    try {
      const res = await fetch("./data/catalog.json");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.apps) && data.apps.length) {
          state.apps = mergeApps(data.apps, state.apps);
          state.catalogUpdatedAt = data.updatedAt || state.catalogUpdatedAt;
          saveCachedApps(state.apps, state.catalogUpdatedAt);
          renderStore();
          renderUpdates();
        }
      }
    } catch (e) {}

    RKMaven.syncRemote(function () { renderUpdates(); });

    const lastGh = Number(localStorage.getItem(GH_SYNC_TS_KEY) || 0);
    if (forceGh || (Date.now() - lastGh > 1800000)) {
      syncAllGitHubIntoCatalog(false);
    }
  }

  function init() {
    RKUI.initTheme();
    hydrateIcons();
    RKDownloader.wire();
    RKMaven.wire();

    renderStore();
    renderUpdates();

    document.getElementById("themeToggleBtn").addEventListener("click", function () { RKUI.toggleTheme(); syncThemeIcon(); });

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

    document.querySelectorAll(".nav-tab").forEach(function (b) {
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

    const searchIn = document.getElementById("globalSearch");
    const clrBtn = document.getElementById("clearSearchBtn");
    searchIn.addEventListener("input", function () {
      state.search = searchIn.value;
      clrBtn.classList.toggle("hidden", !state.search);
      renderStore();
      RKMaven.setSearch(state.search);
      renderUpdates();
    });
    clrBtn.addEventListener("click", function () {
      searchIn.value = "";
      state.search = "";
      clrBtn.classList.add("hidden");
      renderStore();
      RKMaven.setSearch("");
      renderUpdates();
    });

    const fabWrap = document.getElementById("fabWrap");
    document.getElementById("fabMainBtn").addEventListener("click", function () { fabWrap.classList.toggle("open"); });
    document.getElementById("fabPublishBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); openPublishModal(null); });
    document.getElementById("fabSyncGhBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); RKUI.toast("Syncing GitHub...", "ok"); syncAllGitHubIntoCatalog(true); });
    document.getElementById("fabGuideBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); openTermuxGuideModal(); });
    document.getElementById("fabLockBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); RKGithub.clearConfig(); syncOwnerUi(); renderStore(); RKUI.toast("Studio locked", "warn"); });
    document.getElementById("updatesSyncBtn").addEventListener("click", function () { RKUI.toast("Refreshing...", "ok"); syncBackground(true); });

    syncBackground(false);
  }

  init();
})();