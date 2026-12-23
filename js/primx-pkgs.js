window.RKPrimxPkgs = (function () {
  "use strict";

  const CACHE_KEY = "rk_primx_pkgs_v1";
  const SRC_REPO = "rahulvloger202-max/primx-packages";
  const PAGE_SIZE = 30;
  const CATS = ["All", "Compilers", "Languages", "Networking", "Media", "Editors", "Security", "Archives", "System", "CLI Tools", "Libraries"];
  const FEATURED = ["clang", "git", "python", "nodejs-lts", "npm", "ffmpeg", "cmake", "openssh", "tmux", "gh", "aria2", "sqlite", "ripgrep", "zstd", "nmap", "htop"];
  const state = { packages: [], shards: ["apt-arm64"], updatedAt: "", category: "All", search: "", limit: PAGE_SIZE, loading: false, loaded: false };
  let callbacks = { onUpdate: null, onStartDownload: null };

  function loadCache() {
    try {
      const d = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (d && Array.isArray(d.packages) && d.packages.length) {
        state.packages = d.packages;
        state.shards = Array.isArray(d.shards) && d.shards.length ? d.shards : ["apt-arm64"];
        state.updatedAt = d.updatedAt || "";
        state.loaded = true;
      }
    } catch (e) {}
  }

  function saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ updatedAt: state.updatedAt, shards: state.shards, packages: state.packages })); } catch (e) {}
  }

  function buildAptSetupCmd() {
    const lines = (state.shards.length ? state.shards : ["apt-arm64"]).map(function (sh) {
      return "deb [trusted=yes] https://github.com/" + SRC_REPO + "/releases/download/" + sh + " ./";
    });
    return 'printf "' + lines.join("\\n") + '\\n" > "$PREFIX/etc/apt/sources.list" && apt-get update';
  }

  function triggerDownload(pkg) {
    const item = { name: pkg.n, version: pkg.v || "arm64", url: pkg.u, type: "DEB", sizeText: RKUI.formatBytes(pkg.s || 0) };
    if (typeof callbacks.onStartDownload === "function") callbacks.onStartDownload(item);
    else RKDownloader.start(item);
  }

  function guessCatFallback(name) {
    const n = String(name || "").toLowerCase();
    if (n.indexOf("lib") === 0 && !/llvm|clang/.test(n)) return "Libraries";
    if (/clang|llvm|lld|cmake|ninja|make|aapt|apksigner|apktool|binutils/.test(n)) return "Compilers";
    if (/python|node|npm|ruby|perl|php|lua|golang|java/.test(n)) return "Languages";
    if (/curl|wget|aria2|ssh|nmap|socat|dns|rsync|rclone/.test(n)) return "Networking";
    if (/ffmpeg|mpv|sox|webp|flac|opus|image/.test(n)) return "Media";
    if (/vim|nano|micro|emacs|bat|less/.test(n)) return "Editors";
    if (/openssl|gpg|age|argon2|gdb|strace/.test(n)) return "Security";
    if (/zip|tar|gzip|xz|zstd|7zip|brotli|lz4/.test(n)) return "Archives";
    if (/bash|zsh|tmux|htop|coreutils|dpkg|apt|termux|file|tree/.test(n)) return "System";
    return "CLI Tools";
  }

  async function fetchFallbackFromReleases() {
    const res = await fetch("https://api.github.com/repos/" + SRC_REPO + "/releases?per_page=15", { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) throw new Error("Release sync HTTP " + res.status);
    const rels = await res.json();
    const shards = (Array.isArray(rels) ? rels : []).filter(function (r) { return /^apt-arm64(-\d+)?$/.test(String(r.tag_name || "")); });
    const map = new Map(), tags = [];
    shards.forEach(function (r) {
      tags.push(r.tag_name);
      (Array.isArray(r.assets) ? r.assets : []).forEach(function (a) {
        const fn = String(a.name || "");
        if (!/\.deb$/i.test(fn) || /-static_/i.test(fn) || !a.browser_download_url) return;
        const parts = fn.slice(0, -4).split("_"), n = parts[0];
        if (!n || map.has(n)) return;
        map.set(n, { n: n, v: parts[1] || "", a: parts[2] || "aarch64", s: Number(a.size || 0), c: guessCatFallback(n), sh: r.tag_name, d: "Native com.primx package (" + r.tag_name + ")", dep: "", u: a.browser_download_url });
      });
    });
    return { updatedAt: new Date().toISOString(), shards: tags.length ? tags : ["apt-arm64"], packages: Array.from(map.values()).sort(function (a, b) { return a.n.localeCompare(b.n); }) };
  }

  async function sync(forceToast) {
    if (state.loading) return;
    state.loading = true;
    renderHeader();
    try {
      let data = null;
      const r1 = await fetch("./data/primx-catalog.json?t=" + Date.now(), { cache: "no-store" });
      if (r1.ok) {
        const j = await r1.json();
        if (Array.isArray(j.packages) && j.packages.length) data = j;
      }
      if (!data) data = await fetchFallbackFromReleases();
      if (data && Array.isArray(data.packages) && data.packages.length) {
        state.packages = data.packages;
        state.shards = Array.isArray(data.shards) && data.shards.length ? data.shards : ["apt-arm64"];
        state.updatedAt = data.updatedAt || "";
        state.loaded = true;
        saveCache();
        if (forceToast) RKUI.toast("Synced " + state.packages.length + " native packages", "ok");
      }
    } catch (err) {
      if (forceToast) RKUI.toast(err.message || "Sync failed", "danger");
    } finally {
      state.loading = false;
      render();
      if (typeof callbacks.onUpdate === "function") callbacks.onUpdate(getSummary());
    }
  }

  function getSummary() {
    const byName = new Map();
    state.packages.forEach(function (p) { byName.set(p.n, p); });
    const top = [];
    FEATURED.forEach(function (k) { if (byName.has(k)) top.push(byName.get(k)); });
    for (let i = 0; i < state.packages.length && top.length < 10; i++) {
      if (top.indexOf(state.packages[i]) === -1) top.push(state.packages[i]);
    }
    return { total: state.packages.length, shards: state.shards.slice(), updatedAt: state.updatedAt, featured: top };
  }

  function iconCat(cat) {
    const c = String(cat || "").toLowerCase();
    if (c === "compilers") return "Compilers";
    if (c === "languages") return "IDEs";
    if (c === "networking") return "Networking";
    if (c === "system") return "Termux";
    if (c === "editors" || c === "cli tools") return "Scripts";
    return "Tools";
  }

  function openPackageModal(pkg) {
    const aptCmd = "apt-get update && apt-get install -y " + pkg.n;
    const fname = (pkg.u || "").split("/").pop() || (pkg.n + ".deb");
    const curlCmd = 'curl -fSL -o "' + fname + '" "' + pkg.u + '" && dpkg -i "' + fname + '"';
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="icon-preview-row"><div class="icon-preview-box">' + RKIcons.generateAppLogo(pkg.n, iconCat(pkg.c)) + '</div><div style="min-width:0;flex:1;"><strong>' + RKUI.escapeHtml(pkg.n) + '</strong><div class="card-sub mono">' + RKUI.escapeHtml((pkg.v || "latest") + " • " + (pkg.a || "aarch64") + " • " + RKUI.formatBytes(pkg.s || 0)) + '</div><div class="badge-row"><span class="pill-badge ok">' + RKUI.escapeHtml(pkg.sh || "apt-arm64") + '</span><span class="pill-badge cobalt">' + RKUI.escapeHtml(pkg.c || "CLI Tools") + '</span></div></div></div>' +
      '<p style="color:var(--text);font-size:0.86rem;">' + RKUI.escapeHtml(pkg.d || ("Native com.primx Debian package for " + pkg.n + ".")) + "</p>" +
      (pkg.dep ? '<div class="field"><label>Dependencies</label><div class="card-sub mono">' + RKUI.escapeHtml(pkg.dep) + "</div></div>" : "") +
      '<div class="card-actions"><button type="button" class="btn btn-primary btn-grow" id="pxModDlBtn">' + RKIcons.get("download") + "<span>Direct Download .DEB (" + RKUI.escapeHtml(RKUI.formatBytes(pkg.s || 0)) + ")</span></button></div>" +
      '<div class="field"><label>Install in PrimX Native Terminal (pxp$)</label><pre class="code-box">' + RKUI.escapeHtml(aptCmd) + '</pre><button type="button" class="btn btn-secondary btn-sm" id="pxCpAptBtn">' + RKIcons.get("terminal") + "<span>Copy apt install</span></button></div>" +
      '<div class="field"><label>Direct cURL + Offline dpkg Install</label><pre class="code-box">' + RKUI.escapeHtml(curlCmd) + '</pre><button type="button" class="btn btn-secondary btn-sm" id="pxCpCurlBtn">' + RKIcons.get("copy") + "<span>Copy cURL Command</span></button></div>";
    box.querySelector("#pxModDlBtn").addEventListener("click", function () { triggerDownload(pkg); });
    box.querySelector("#pxCpAptBtn").addEventListener("click", function () { RKUI.copyText(aptCmd, "apt command copied"); });
    box.querySelector("#pxCpCurlBtn").addEventListener("click", function () { RKUI.copyText(curlCmd, "cURL + dpkg copied"); });
    RKUI.openModal({ title: pkg.n, content: box });
  }

  function renderHeader() {
    const stat = document.getElementById("pxPkgStats");
    if (!stat) return;
    if (state.loading && !state.packages.length) { stat.textContent = "Syncing live packages from primx-packages..."; return; }
    stat.textContent = state.packages.length + " native .deb packages • " + state.shards.length + " shard(s)" + (state.updatedAt ? (" • Updated " + RKUI.formatDate(state.updatedAt)) : "");
  }

  function render() {
    renderHeader();
    const grid = document.getElementById("primxPkgsGrid");
    if (!grid) return;
    const q = state.search.trim().toLowerCase();
    const filtered = state.packages.filter(function (p) {
      if (state.category !== "All" && p.c !== state.category) return false;
      return !q || (p.n + " " + p.d + " " + p.c + " " + p.v).toLowerCase().indexOf(q) !== -1;
    });
    if (!filtered.length) {
      grid.innerHTML = '<div class="empty-box">' + (state.loading ? "Loading native com.primx packages..." : "No matching packages found.") + "</div>";
      return;
    }
    const slice = filtered.slice(0, state.limit);
    grid.innerHTML = slice.map(function (p, idx) {
      const meta = [p.v, RKUI.formatBytes(p.s || 0), p.c, p.sh].filter(Boolean).join(" • ");
      return '<article class="fd-row" data-px-idx="' + idx + '"><div class="fd-app-ico">' + RKIcons.generateAppLogo(p.n, iconCat(p.c)) + '</div><div class="fd-row-body"><div class="fd-row-title">' + RKUI.escapeHtml(p.n) + "</div>" + (p.d ? '<div class="fd-row-desc">' + RKUI.escapeHtml(p.d) + "</div>" : "") + '<div class="fd-row-meta mono">' + RKUI.escapeHtml(meta) + '</div></div><div class="fd-row-act"><button type="button" class="fd-get-btn" data-px-dl="' + idx + '">' + RKIcons.get("download") + "<span>Get</span></button></div></article>";
    }).join("") + (filtered.length > slice.length ? '<div style="padding:12px 0;"><button type="button" class="btn btn-secondary btn-full" id="pxLoadMoreBtn">Load More (' + (filtered.length - slice.length) + " remaining)</button></div>" : "");

    grid.querySelectorAll("[data-px-idx]").forEach(function (row) {
      row.addEventListener("click", function () { const p = slice[Number(row.getAttribute("data-px-idx"))]; if (p) openPackageModal(p); });
    });
    grid.querySelectorAll("[data-px-dl]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) { ev.stopPropagation(); const p = slice[Number(btn.getAttribute("data-px-dl"))]; if (p) triggerDownload(p); });
    });
    const more = grid.querySelector("#pxLoadMoreBtn");
    if (more) more.addEventListener("click", function () { state.limit += PAGE_SIZE; render(); });
  }

  function wire(opts) {
    if (opts) { callbacks.onUpdate = opts.onUpdate || null; callbacks.onStartDownload = opts.onStartDownload || null; }
    loadCache();
    const strip = document.getElementById("pxCatStrip");
    if (strip) {
      strip.innerHTML = CATS.map(function (c) { return '<button type="button" class="fd-chip' + (c === state.category ? " active" : "") + '" data-pxc="' + c + '">' + c + "</button>"; }).join("");
      strip.querySelectorAll("[data-pxc]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.category = b.getAttribute("data-pxc") || "All"; state.limit = PAGE_SIZE;
          strip.querySelectorAll("[data-pxc]").forEach(function (x) { x.classList.toggle("active", x === b); });
          render();
        });
      });
    }
    const searchIn = document.getElementById("pxPkgSearchIn");
    if (searchIn) searchIn.addEventListener("input", function () { state.search = searchIn.value; state.limit = PAGE_SIZE; render(); });
    const syncBtn = document.getElementById("pxPkgSyncBtn");
    if (syncBtn) syncBtn.addEventListener("click", function () { sync(true); });
    const aptBtn = document.getElementById("pxPkgAptAllBtn");
    if (aptBtn) aptBtn.addEventListener("click", function () { RKUI.copyText(buildAptSetupCmd(), "Multi-shard APT setup copied"); });
    render();
    sync(false);
  }

  return {
    wire: wire, sync: sync, ensureLoaded: function () { if (!state.loaded && !state.loading) sync(false); render(); },
    getSummary: getSummary, openPackageModal: openPackageModal, buildAptSetupCmd: buildAptSetupCmd,
    setSearch: function (q) { state.search = String(q || ""); state.limit = PAGE_SIZE; const inp = document.getElementById("pxPkgSearchIn"); if (inp && inp.value !== state.search) inp.value = state.search; render(); }
  };
})();
