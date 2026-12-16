(function () {
  "use strict";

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
      sha256: "",
      downloadUrl: "https://github.com/rahulvloger202-max/RK-Studio/releases",
      githubRepo: "rahulvloger202-max/RK-Studio",
      description: "On-device Android Studio clone with Canvas code editor, ECJ/AAPT2/D8 APK builder, and PRoot terminal.",
      changelog: "Public v6.1 release hosted directly on GitHub Releases.",
      updatedAt: "2026-12-10T00:00:00Z",
      versions: []
    }
  ];

  const state = {
    tab: "store",
    category: "All",
    search: "",
    apps: [],
    catalogUpdatedAt: ""
  };

  function iconHtml(app) {
    if (app.iconUrl === "builtin:primx" || app.id === "primx-ide") return RKIcons.primxOfficialLogo();
    const safe = RKUI.safeIconSrc(app.iconUrl);
    if (safe) return '<img src="' + RKUI.escapeHtml(safe) + '" alt="' + RKUI.escapeHtml(app.name) + '" loading="lazy" />';
    return RKIcons.generateAppLogo(app.name, app.category);
  }

  function hydrateStaticIcons() {
    document.querySelectorAll("[data-ico]").forEach(function (el) {
      el.innerHTML = RKIcons.get(el.getAttribute("data-ico"));
    });
    document.getElementById("searchIconSlot").innerHTML = RKIcons.get("search");
    document.getElementById("clearSearchBtn").innerHTML = RKIcons.get("close");
    document.getElementById("fabMainBtn").innerHTML = RKIcons.get("plus");
    syncThemeIcon();
    syncOwnerPill();
  }

  function syncThemeIcon() {
    const isDark = (document.documentElement.getAttribute("data-theme") || "dark") === "dark";
    document.getElementById("themeToggleBtn").innerHTML = RKIcons.get(isDark ? "sun" : "moon");
  }

  function syncOwnerPill() {
    const cfg = RKGithub.loadConfig();
    const btn = document.getElementById("ownerLockBtn");
    btn.classList.toggle("unlocked", cfg.connected);
    document.getElementById("ownerLockIcon").innerHTML = RKIcons.get(cfg.connected ? "unlock" : "lock");
    document.getElementById("ownerLockLabel").textContent = cfg.connected ? ("@" + cfg.owner) : "Admin";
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

  function updateStats() {
    const mvn = RKMaven.getPackages();
    document.getElementById("statAppsCount").textContent = String(state.apps.length);
    document.getElementById("statMavenCount").textContent = String(mvn.length);
    document.getElementById("tabCountStore").textContent = String(state.apps.length);
    document.getElementById("tabCountMaven").textContent = String(mvn.length);
    document.getElementById("tabCountUpdates").textContent = String(state.apps.length + mvn.length);
    const latestTs = state.catalogUpdatedAt || RKMaven.getUpdatedAt();
    document.getElementById("statLastSync").textContent = latestTs ? RKUI.formatDate(latestTs) : "Live";
  }

  function renderStore() {
    const grid = document.getElementById("storeGrid");
    const isOwner = RKGithub.loadConfig().connected;
    const q = state.search.trim().toLowerCase();

    const list = state.apps.filter(function (a) {
      const catOk = state.category === "All" || String(a.category || "").toLowerCase() === state.category.toLowerCase();
      const hay = [a.name, a.version, a.category, a.fileType, a.description].join(" ").toLowerCase();
      return catOk && (!q || hay.indexOf(q) !== -1);
    });

    if (!list.length) {
      grid.innerHTML = '<div class="empty-box">No matching APKs or tools found.</div>';
      return;
    }

    grid.innerHTML = list.map(function (a) {
      const dl = RKUI.safeUrl(a.downloadUrl) || "#";
      return (
        '<article class="hub-card' + (a.featured ? " featured" : "") + '">' +
          '<div class="card-top">' +
            '<div class="card-icon">' + iconHtml(a) + "</div>" +
            '<div class="card-meta">' +
              '<div class="card-title">' + RKUI.escapeHtml(a.name) + "</div>" +
              '<div class="card-sub">' + RKUI.escapeHtml(a.category || "Tools") + " • " + RKUI.escapeHtml(RKUI.formatDate(a.updatedAt)) + "</div>" +
              '<div class="badge-row">' +
                '<span class="pill-badge cobalt">' + RKUI.escapeHtml(a.version || "v1.0") + "</span>" +
                '<span class="pill-badge ok">' + RKUI.escapeHtml(a.fileType || "APK") + "</span>" +
                '<span class="pill-badge orange">' + RKUI.escapeHtml(a.size || "GitHub") + "</span>" +
              "</div>" +
            "</div>" +
          "</div>" +
          '<p class="card-desc">' + RKUI.escapeHtml(a.description || "") + "</p>" +
          '<div class="card-actions">' +
            '<a class="btn btn-primary btn-grow" href="' + RKUI.escapeHtml(dl) + '" target="_blank" rel="noopener noreferrer">' + RKIcons.get("download") + "<span>Download</span></a>" +
            '<button type="button" class="btn btn-secondary" data-app-det="' + RKUI.escapeHtml(a.id) + '">' + RKIcons.get("info") + "<span>Details</span></button>" +
            (isOwner ? '<button type="button" class="btn btn-secondary" data-app-ed="' + RKUI.escapeHtml(a.id) + '">' + RKIcons.get("edit") + "</button>" : "") +
            (isOwner ? '<button type="button" class="btn btn-danger" data-app-del="' + RKUI.escapeHtml(a.id) + '">' + RKIcons.get("trash") + "</button>" : "") +
          "</div>" +
        "</article>"
      );
    }).join("");

    grid.querySelectorAll("[data-app-det]").forEach(function (b) {
      b.addEventListener("click", function () {
        const app = state.apps.find(function (x) { return x.id === b.getAttribute("data-app-det"); });
        if (app) openAppModal(app);
      });
    });
    grid.querySelectorAll("[data-app-ed]").forEach(function (b) {
      b.addEventListener("click", function () {
        const app = state.apps.find(function (x) { return x.id === b.getAttribute("data-app-ed"); });
        if (app) openPublishModal(app);
      });
    });
    grid.querySelectorAll("[data-app-del]").forEach(function (b) {
      b.addEventListener("click", function () { deleteApp(b.getAttribute("data-app-del")); });
    });
  }

  function renderUpdates() {
    const el = document.getElementById("updatesFeed");
    const q = state.search.trim().toLowerCase();
    const items = [];

    state.apps.forEach(function (a) {
      items.push({
        kind: a.fileType || "APK",
        name: a.name,
        sub: a.changelog || a.description || "",
        version: a.version || "v1.0",
        updatedAt: a.updatedAt || "",
        url: RKUI.safeUrl(a.downloadUrl) || "#"
      });
    });
    RKMaven.getPackages().forEach(function (p) {
      const u = RKMaven.buildUrls(p);
      items.push({
        kind: "MAVEN",
        name: p.name || p.artifact,
        sub: p.group + ":" + p.artifact,
        version: p.version,
        updatedAt: p.updatedAt || "",
        url: u.primary
      });
    });

    items.sort(function (a, b) { return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0); });
    const filtered = items.filter(function (it) {
      return !q || (it.name + " " + it.sub + " " + it.version + " " + it.kind).toLowerCase().indexOf(q) !== -1;
    });

    el.innerHTML = filtered.length ? filtered.map(function (it) {
      return (
        '<div class="update-row">' +
          '<div style="min-width:0;flex:1;">' +
            '<div class="badge-row" style="margin-top:0;margin-bottom:4px;">' +
              '<span class="pill-badge ' + (it.kind === "MAVEN" ? "ok" : "orange") + '">' + RKUI.escapeHtml(it.kind) + "</span>" +
              '<span class="pill-badge cobalt">' + RKUI.escapeHtml(it.version) + "</span>" +
              '<span style="font-size:0.75rem;color:var(--muted);font-weight:700;">' + RKUI.escapeHtml(RKUI.formatDate(it.updatedAt)) + "</span>" +
            "</div>" +
            '<strong>' + RKUI.escapeHtml(it.name) + '</strong>' +
            '<div class="card-sub">' + RKUI.escapeHtml(it.sub) + "</div>" +
          "</div>" +
          '<a class="btn btn-primary btn-sm" href="' + RKUI.escapeHtml(it.url) + '" target="_blank" rel="noopener noreferrer">' + RKIcons.get("download") + "<span>Get Latest</span></a>" +
        "</div>"
      );
    }).join("") : '<div class="empty-box">No updates match your search.</div>';
  }

  function openAppModal(app) {
    const dl = RKUI.safeUrl(app.downloadUrl) || "#";
    const fname = String(app.name || "tool").replace(/\s+/g, "_") + "." + String(app.fileType || "apk").toLowerCase();
    const curlCmd = 'curl -fSL -o "' + fname + '" "' + dl + '"';
    const versionsHtml = Array.isArray(app.versions) && app.versions.length
      ? '<div class="field"><label>Previous Versions</label>' + app.versions.map(function (v) {
          return '<div class="update-row"><div><strong>' + RKUI.escapeHtml(v.version) + '</strong><div class="card-sub">' + RKUI.escapeHtml(v.size || "") + " • " + RKUI.escapeHtml(RKUI.formatDate(v.updatedAt)) + '</div></div><a class="btn btn-secondary btn-sm" href="' + RKUI.escapeHtml(RKUI.safeUrl(v.downloadUrl) || "#") + '" target="_blank" rel="noopener noreferrer">Download</a></div>';
        }).join("") + "</div>"
      : "";

    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="badge-row">' +
        '<span class="pill-badge cobalt">' + RKUI.escapeHtml(app.version || "v1.0") + "</span>" +
        '<span class="pill-badge ok">' + RKUI.escapeHtml(app.fileType || "APK") + "</span>" +
        '<span class="pill-badge orange">' + RKUI.escapeHtml(app.size || "GitHub") + "</span>" +
      "</div>" +
      '<p style="color:var(--muted);font-weight:600;">' + RKUI.escapeHtml(app.description || "") + "</p>" +
      (app.changelog ? '<div class="field"><label>What\'s New</label><pre class="code-box">' + RKUI.escapeHtml(app.changelog) + "</pre></div>" : "") +
      (app.sha256 ? '<div class="field"><label>SHA-256 Checksum</label><pre class="code-box">' + RKUI.escapeHtml(app.sha256) + '</pre><button type="button" class="btn btn-secondary btn-sm" id="cpAppSha">' + RKIcons.get("copy") + "<span>Copy SHA-256</span></button></div>" : "") +
      '<div class="field"><label>Termux Direct Download</label><pre class="code-box">' + RKUI.escapeHtml(curlCmd) + '</pre><button type="button" class="btn btn-secondary btn-sm" id="cpAppCurl">' + RKIcons.get("terminal") + "<span>Copy cURL</span></button></div>" +
      versionsHtml +
      '<a class="btn btn-primary btn-full" href="' + RKUI.escapeHtml(dl) + '" target="_blank" rel="noopener noreferrer">' + RKIcons.get("download") + "<span>Direct Download (" + RKUI.escapeHtml(app.size || "GitHub") + ")</span></a>";

    const shaBtn = box.querySelector("#cpAppSha");
    if (shaBtn) shaBtn.addEventListener("click", function () { RKUI.copyText(app.sha256, "SHA-256 copied"); });
    box.querySelector("#cpAppCurl").addEventListener("click", function () { RKUI.copyText(curlCmd, "Termux cURL copied"); });
    RKUI.openModal({ title: app.name, content: box });
  }

  function openGithubKeyModal() {
    const cfg = RKGithub.loadConfig();
    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<p style="color:var(--muted);font-size:0.86rem;font-weight:600;">GitHub PAT sirf aapke phone ke localStorage mein save hota hai. Isse aap directly APKs, tools aur <code>data/catalog.json</code> live update kar sakte hain.</p>' +
      '<div class="field"><label>GitHub Personal Access Token (repo scope)</label><input type="password" id="ghPatIn" required value="' + RKUI.escapeHtml(cfg.token) + '" placeholder="ghp_..." /></div>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Repo Name</label><input type="text" id="ghRepoIn" required value="' + RKUI.escapeHtml(cfg.repo) + '" /></div>' +
        '<div class="field"><label>Branch</label><input type="text" id="ghBranchIn" required value="' + RKUI.escapeHtml(cfg.branch) + '" /></div>' +
      "</div>" +
      '<button type="submit" class="btn btn-primary btn-full" id="ghConnectBtn">Verify &amp; Unlock Owner Mode</button>' +
      (cfg.connected ? '<button type="button" class="btn btn-danger btn-full" id="ghClearBtn">Lock / Disconnect Key</button>' : "");

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const btn = form.querySelector("#ghConnectBtn");
      btn.disabled = true;
      btn.textContent = "Verifying...";
      try {
        const saved = await RKGithub.verifyAndConnect(form.querySelector("#ghPatIn").value, form.querySelector("#ghRepoIn").value, form.querySelector("#ghBranchIn").value);
        syncOwnerPill();
        renderStore();
        RKUI.closeModal();
        RKUI.toast("Owner Mode Unlocked (@" + saved.owner + ")", "ok");
      } catch (err) {
        RKUI.toast(err.message, "danger");
        btn.disabled = false;
        btn.textContent = "Verify & Unlock Owner Mode";
      }
    });

    const clr = form.querySelector("#ghClearBtn");
    if (clr) clr.addEventListener("click", function () {
      RKGithub.clearConfig();
      syncOwnerPill();
      renderStore();
      RKUI.closeModal();
      RKUI.toast("Owner Mode Locked", "warn");
    });

    RKUI.openModal({ title: "GitHub Owner Key", content: form, small: true });
  }

  function openPublishModal(editApp) {
    if (!RKGithub.loadConfig().connected) {
      RKUI.toast("Pehle GitHub Owner Key connect karo", "warn");
      openGithubKeyModal();
      return;
    }

    const a = editApp || {};
    let iconData = a.iconUrl || "";
    let sha256 = a.sha256 || "";

    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<div class="field"><label>1-Tap Import from GitHub Release (Optional)</label>' +
        '<div style="display:flex;gap:8px;"><input type="text" id="pubGhSlug" value="' + RKUI.escapeHtml(a.githubRepo || (RKGithub.DEFAULT_OWNER + "/" + RKGithub.DEFAULT_REPO)) + '" placeholder="owner/repo" />' +
        '<button type="button" class="btn btn-secondary" id="pubFetchRelBtn">Fetch</button></div></div>' +
      '<div class="field"><label>Upload Small Tool (&lt;=20 MB) or Auto-Hash APK</label>' +
        '<input type="file" id="pubFileIn" class="hidden" />' +
        '<button type="button" class="btn btn-ok btn-full" id="pubPickFileBtn">' + RKIcons.get("upload") + "<span>Select APK / Tool from Phone</span></button>" +
        '<div id="pubFileNote" class="code-box hidden"></div></div>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label>App / Tool Name</label><input type="text" id="pubName" required value="' + RKUI.escapeHtml(a.name || "") + '" placeholder="e.g. PrimX-IDE" /></div>' +
        '<div class="field"><label>Version</label><input type="text" id="pubVer" required value="' + RKUI.escapeHtml(a.version || "v1.0") + '" /></div>' +
      "</div>" +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Category</label><select id="pubCat">' + CATEGORIES.map(function (c) { return '<option value="' + c + '"' + (c === a.category ? " selected" : "") + ">" + c + "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label>File Type</label><select id="pubType">' + TYPES.map(function (t) { return '<option value="' + t + '"' + (t === a.fileType ? " selected" : "") + ">" + t + "</option>"; }).join("") + "</select></div>" +
      "</div>" +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Size</label><input type="text" id="pubSize" required value="' + RKUI.escapeHtml(a.size || "") + '" placeholder="e.g. 24 MB" /></div>' +
        '<div class="field"><label>Custom Icon (Optional)</label><input type="file" id="pubIconIn" accept="image/*" class="hidden" /><button type="button" class="btn btn-secondary btn-full" id="pubIconBtn">' + RKIcons.get("image") + "<span>Pick Icon</span></button></div>" +
      "</div>" +
      '<div class="field"><label>Direct Download URL (GitHub Release / CDN)</label><input type="url" id="pubUrl" required class="mono-in" value="' + RKUI.escapeHtml(a.downloadUrl || "") + '" placeholder="https://github.com/.../releases/download/..." /></div>' +
      '<div class="field"><label>Description</label><textarea id="pubDesc" required placeholder="Short features summary...">' + RKUI.escapeHtml(a.description || "") + "</textarea></div>" +
      '<div class="field"><label>Changelog</label><input type="text" id="pubLog" value="' + RKUI.escapeHtml(a.changelog || "") + '" placeholder="What changed in this release?" /></div>' +
      '<button type="submit" class="btn btn-primary btn-full" id="pubSaveBtn">' + (editApp ? "Update Live on GitHub" : "Publish Live to GitHub") + "</button>";

    const note = form.querySelector("#pubFileNote");
    form.querySelector("#pubFetchRelBtn").addEventListener("click", async function () {
      try {
        const rel = await RKGithub.fetchLatestRelease(form.querySelector("#pubGhSlug").value);
        if (!form.querySelector("#pubName").value.trim()) form.querySelector("#pubName").value = rel.name;
        form.querySelector("#pubVer").value = rel.version;
        form.querySelector("#pubSize").value = rel.size;
        form.querySelector("#pubType").value = rel.fileType;
        form.querySelector("#pubUrl").value = rel.downloadUrl;
        form.querySelector("#pubLog").value = rel.changelog.slice(0, 180);
        RKUI.toast("Fetched " + rel.version + " from GitHub", "ok");
      } catch (err) { RKUI.toast(err.message, "danger"); }
    });

    form.querySelector("#pubIconBtn").addEventListener("click", function () { form.querySelector("#pubIconIn").click(); });
    form.querySelector("#pubIconIn").addEventListener("change", async function (ev) {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      try { iconData = await RKUI.compressIconFile(f); RKUI.toast("Icon compressed (128px)", "ok"); }
      catch (err) { RKUI.toast(err.message, "danger"); }
    });

    form.querySelector("#pubPickFileBtn").addEventListener("click", function () { form.querySelector("#pubFileIn").click(); });
    form.querySelector("#pubFileIn").addEventListener("change", async function (ev) {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      if (!form.querySelector("#pubName").value.trim()) form.querySelector("#pubName").value = f.name.replace(/\.[^.]+$/, "");
      form.querySelector("#pubSize").value = RKUI.formatBytes(f.size);
      if (/\.apk$/i.test(f.name)) form.querySelector("#pubType").value = "APK";
      else if (/\.jar$/i.test(f.name)) form.querySelector("#pubType").value = "JAR";
      else if (/\.sh$/i.test(f.name)) form.querySelector("#pubType").value = "SCRIPT";
      else if (/\.zip$/i.test(f.name)) form.querySelector("#pubType").value = "ZIP";

      note.classList.remove("hidden");
      note.textContent = "Computing SHA-256...";
      sha256 = await RKUI.computeSha256(f);
      try {
        const res = await RKGithub.uploadPackageFile(f, form.querySelector("#pubVer").value, function (m) { note.textContent = m; });
        if (res.useTermux) {
          note.textContent = "File > 20 MB (" + res.size + "). Run in Termux for 2 GB GitHub Release upload:\n" + res.command;
          RKUI.copyText(res.command, "Termux upload command copied");
        } else {
          form.querySelector("#pubUrl").value = res.downloadUrl;
          note.textContent = "Uploaded to GitHub! SHA-256: " + sha256;
          RKUI.toast("File uploaded to GitHub!", "ok");
        }
      } catch (err) {
        note.textContent = "Upload error: " + err.message;
        RKUI.toast(err.message, "danger");
      }
    });

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const btn = form.querySelector("#pubSaveBtn");
      btn.disabled = true;
      btn.textContent = "Committing catalog.json...";
      try {
        const catalog = await RKGithub.readCatalogFromGitHub();
        const apps = Array.isArray(catalog.apps) ? catalog.apps : [];
        const name = form.querySelector("#pubName").value.trim();
        const id = a.id || (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString().slice(-4));
        const prevIdx = apps.findIndex(function (x) { return x.id === id; });
        const prev = prevIdx >= 0 ? apps[prevIdx] : null;
        const versions = prev && Array.isArray(prev.versions) ? prev.versions.slice(0, 8) : [];
        const newVer = form.querySelector("#pubVer").value.trim();
        if (prev && prev.version && prev.version !== newVer && prev.downloadUrl) {
          versions.unshift({ version: prev.version, size: prev.size, downloadUrl: prev.downloadUrl, updatedAt: prev.updatedAt });
        }

        const item = {
          id: id,
          name: name,
          version: newVer,
          category: form.querySelector("#pubCat").value,
          fileType: form.querySelector("#pubType").value,
          size: form.querySelector("#pubSize").value.trim(),
          featured: Boolean(prev && prev.featured),
          iconUrl: iconData,
          sha256: sha256,
          downloadUrl: form.querySelector("#pubUrl").value.trim(),
          githubRepo: form.querySelector("#pubGhSlug").value.trim(),
          description: form.querySelector("#pubDesc").value.trim(),
          changelog: form.querySelector("#pubLog").value.trim(),
          updatedAt: new Date().toISOString(),
          versions: versions
        };

        if (prevIdx >= 0) apps[prevIdx] = item;
        else apps.unshift(item);

        await RKGithub.saveCatalogToGitHub({ apps: apps }, (editApp ? "Update " : "Publish ") + name + " " + newVer);
        state.apps = apps;
        state.catalogUpdatedAt = item.updatedAt;
        renderStore();
        renderUpdates();
        updateStats();
        RKUI.closeModal();
        RKUI.toast(name + " live on GitHub!", "ok");
      } catch (err) {
        RKUI.toast(err.message, "danger");
        btn.disabled = false;
        btn.textContent = "Retry Save";
      }
    });

    RKUI.openModal({ title: editApp ? ("Edit " + a.name) : "Publish APK / Tool", content: form });
  }

  async function deleteApp(id) {
    const app = state.apps.find(function (x) { return x.id === id; });
    if (!app) return;
    const ok = await RKUI.confirmDialog("Delete " + app.name + "?", "Remove this entry from data/catalog.json on GitHub?", "Delete", true);
    if (!ok) return;
    try {
      const catalog = await RKGithub.readCatalogFromGitHub();
      const apps = (catalog.apps || []).filter(function (x) { return x.id !== id; });
      await RKGithub.saveCatalogToGitHub({ apps: apps }, "Remove " + app.name);
      state.apps = apps;
      renderStore();
      renderUpdates();
      updateStats();
      RKUI.toast("Deleted " + app.name, "warn");
    } catch (err) { RKUI.toast(err.message, "danger"); }
  }

  function openTermuxGuideModal() {
    const cmd = 'bash rk-upload.sh /sdcard/Download/PrimX-IDE.apk "PrimX-IDE" "v6.2" "IDEs"';
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<p style="color:var(--muted);font-weight:600;">GitHub Releases supports up to <strong>2 GB per APK/file</strong> completely free. Run this 1 command in Termux — it uploads to GitHub Releases, computes SHA-256, and auto-updates <code>data/catalog.json</code> so your website shows the new version immediately:</p>' +
      '<pre class="code-box">' + RKUI.escapeHtml(cmd) + "</pre>" +
      '<button type="button" class="btn btn-primary btn-full" id="cpTermuxCmd">' + RKIcons.get("copy") + "<span>Copy Termux Command</span></button>";
    box.querySelector("#cpTermuxCmd").addEventListener("click", function () { RKUI.copyText(cmd, "Command copied"); });
    RKUI.openModal({ title: "Unlimited 2GB GitHub Release Upload", content: box, small: true });
  }

  async function loadAll() {
    try {
      const res = await fetch("./data/catalog.json?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      state.apps = Array.isArray(data.apps) && data.apps.length ? data.apps : FALLBACK_APPS.slice();
      state.catalogUpdatedAt = data.updatedAt || "";
    } catch (e) {
      state.apps = FALLBACK_APPS.slice();
    }
    await RKMaven.load();
    renderStore();
    renderUpdates();
    updateStats();
  }

  function init() {
    RKUI.initTheme();
    hydrateStaticIcons();
    RKMaven.wire();

    document.getElementById("themeToggleBtn").addEventListener("click", function () { RKUI.toggleTheme(); syncThemeIcon(); });
    document.getElementById("ownerLockBtn").addEventListener("click", openGithubKeyModal);
    document.getElementById("brandHomeBtn").addEventListener("click", function () { switchTab("store"); });

    document.querySelectorAll(".nav-tab").forEach(function (b) {
      b.addEventListener("click", function () { switchTab(b.getAttribute("data-tab")); });
    });
    document.querySelectorAll("#storeCatStrip .chip").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("#storeCatStrip .chip").forEach(function (c) { c.classList.remove("active"); });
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
    document.getElementById("fabGithubBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); openGithubKeyModal(); });
    document.getElementById("fabMavenBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); switchTab("maven"); document.getElementById("mvnCoordInput").focus(); });
    document.getElementById("fabGuideBtn").addEventListener("click", function () { fabWrap.classList.remove("open"); openTermuxGuideModal(); });
    document.getElementById("updatesSyncBtn").addEventListener("click", function () { loadAll().then(function () { RKUI.toast("Feed refreshed", "ok"); }); });

    loadAll();
  }

  init();
})();