window.RKPrimxPkgs = (function () {
  "use strict";

  const CACHE_KEY = "rk_primx_pkgs_v1";
  const CART_KEY = "rk_primx_cart_v1";
  const SRC_REPO = "rahulvloger202-max/primx-packages";
  const PAGE_SIZE = 30;
  const CATS = ["All", "Compilers", "Languages", "Networking", "Media", "Editors", "Security", "Archives", "System", "CLI Tools", "Libraries"];
  const FEATURED = ["clang", "git", "python", "nodejs-lts", "npm", "ffmpeg", "cmake", "openssh", "tmux", "gh", "aria2", "sqlite", "ripgrep", "zstd", "nmap", "htop"];
  const STARTER_PACKS = [
    { id: "android-dev", name: "Android Dev Kit", cat: "Compilers", desc: "Build, sign, inspect APKs & sync GitHub directly on phone.", pkgs: ["git", "gh", "curl", "unzip", "zip", "sqlite", "aapt", "apksigner", "apktool"] },
    { id: "cpp-suite", name: "C / C++ Compiler Suite", cat: "Compilers", desc: "Full native arm64 Clang toolchain, CMake & build tools.", pkgs: ["clang", "cmake", "ninja", "make", "pkg-config", "binutils", "file"] },
    { id: "web-script", name: "Web & Scripting Pack", cat: "IDEs", desc: "Node.js, NPM, Python & JSON/DB tools for APIs and scripts.", pkgs: ["nodejs-lts", "npm", "python", "jq", "sqlite", "curl", "git"] },
    { id: "linux-pro", name: "Linux Power Tools", cat: "Termux", desc: "Modern terminal workflow: tmux, SSH, fast search & monitor.", pkgs: ["tmux", "openssh", "ripgrep", "fd", "fzf", "bat", "htop", "zstd"] },
    { id: "media-net", name: "Media & Network Kit", cat: "Networking", desc: "FFmpeg video/audio processing, fast downloads & net diagnostics.", pkgs: ["ffmpeg", "aria2", "nmap", "socat", "dnsutils", "rclone"] }
  ];

  const state = { packages: [], shards: ["apt-arm64"], updatedAt: "", category: "All", search: "", limit: PAGE_SIZE, loading: false, loaded: false };
  let cart = loadCart();
  let callbacks = { onUpdate: null, onStartDownload: null };

  function loadCart() {
    try {
      const a = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      return new Set(Array.isArray(a) ? a.filter(Boolean) : []);
    } catch (e) { return new Set(); }
  }

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(Array.from(cart))); } catch (e) {}
  }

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

  function iconCat(cat) {
    const c = String(cat || "").toLowerCase();
    if (c === "compilers") return "Compilers";
    if (c === "languages") return "IDEs";
    if (c === "networking") return "Networking";
    if (c === "system") return "Termux";
    if (c === "editors" || c === "cli tools") return "Scripts";
    return "Tools";
  }

  function skeletonHtml() {
    return '<div class="rk-skel-list">' + [1, 2, 3, 4, 5].map(function () {
      return '<div class="rk-skel-row"><div class="rk-skel rk-skel-ico"></div><div class="rk-skel-lines"><div class="rk-skel rk-skel-l1"></div><div class="rk-skel rk-skel-l2"></div></div></div>';
    }).join("") + '</div>';
  }

  function toggleCart(name) {
    if (!name) return false;
    let added = false;
    if (cart.has(name)) cart.delete(name);
    else { cart.add(name); added = true; }
    saveCart();
    renderCartBar();
    render();
    return added;
  }

  function cartCommand() {
    const list = Array.from(cart);
    return list.length ? ("apt-get update && apt-get install -y " + list.join(" ")) : "";
  }

  function renderCartBar() {
    const bar = document.getElementById("pxCartBar");
    if (!bar) return;
    const list = Array.from(cart);
    bar.classList.toggle("hidden", !list.length);
    if (!list.length) return;
    bar.innerHTML =
      '<div class="px-cart-info"><strong>APT Bundle (' + list.length + ' selected)</strong><span class="mono">' + RKUI.escapeHtml(list.join(", ")) + '</span></div>' +
      '<div class="px-cart-acts">' +
        '<button type="button" class="px-cart-btn" id="pxCartCopyBtn">' + RKIcons.get("terminal") + '<span>Copy apt</span></button>' +
        '<button type="button" class="px-cart-clr" id="pxCartClrBtn" aria-label="Clear">' + RKIcons.get("close") + '</button>' +
      '</div>';
    bar.querySelector("#pxCartCopyBtn").addEventListener("click", function () {
      RKUI.copyText(cartCommand(), "Copied apt install (" + list.length + " pkgs)");
    });
    bar.querySelector("#pxCartClrBtn").addEventListener("click", function () {
      cart.clear(); saveCart(); renderCartBar(); render();
      RKUI.toast("APT bundle cleared", "warn");
    });
  }

  function openStarterPackModal(pack) {
    if (!pack) return;
    const byName = new Map();
    state.packages.forEach(function (p) { byName.set(p.n, p); });
    const livePkgs = pack.pkgs.filter(function (n) { return byName.has(n); });
    const cmdPkgs = livePkgs.length ? livePkgs : pack.pkgs;
    const cmd = "apt-get update && apt-get install -y " + cmdPkgs.join(" ");

    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="icon-preview-row"><div class="icon-preview-box">' + RKIcons.generateAppLogo(pack.name, pack.cat) + '</div>' +
        '<div style="min-width:0;flex:1;"><strong>' + RKUI.escapeHtml(pack.name) + '</strong>' +
        '<div class="card-sub">' + RKUI.escapeHtml(livePkgs.length + ' / ' + pack.pkgs.length + ' ready in live repo') + '</div></div></div>' +
      '<p style="font-size:0.86rem;color:var(--text);">' + RKUI.escapeHtml(pack.desc) + '</p>' +
      '<div class="ver-list">' + pack.pkgs.map(function (n) {
        const hit = byName.get(n);
        return '<div class="ver-row"><div style="min-width:0;flex:1;"><strong class="mono">' + RKUI.escapeHtml(n) + '</strong>' +
          '<div class="card-sub">' + (hit ? RKUI.escapeHtml((hit.v || "arm64") + " • " + RKUI.formatBytes(hit.s || 0)) : "Queued in 24/7 factory") + '</div></div>' +
          (hit ? '<button type="button" class="fd-get-btn" data-sp-dl="' + RKUI.escapeHtml(n) + '">' + RKIcons.get("download") + '<span>.DEB</span></button>' : '<span class="pill-badge orange">Building</span>') + '</div>';
      }).join("") + '</div>' +
      '<div class="field"><label>1-Line Install in PrimX Terminal (pxp$)</label><pre class="code-box">' + RKUI.escapeHtml(cmd) + '</pre></div>' +
      '<div class="card-actions">' +
        '<button type="button" class="btn btn-primary btn-grow" id="spCpCmd">' + RKIcons.get("terminal") + '<span>Copy Install Cmd</span></button>' +
        '<button type="button" class="btn btn-secondary" id="spAddCart">' + RKIcons.get("plus") + '<span>Add to Cart</span></button>' +
      '</div>';

    box.querySelector("#spCpCmd").addEventListener("click", function () { RKUI.copyText(cmd, "Pack command copied"); });
    box.querySelector("#spAddCart").addEventListener("click", function () {
      cmdPkgs.forEach(function (n) { cart.add(n); });
      saveCart(); renderCartBar(); render();
      RKUI.closeModal();
      RKUI.toast("Added " + cmdPkgs.length + " packages to APT bundle", "ok");
    });
    box.querySelectorAll("[data-sp-dl]").forEach(function (b) {
      b.addEventListener("click", function () { const hit = byName.get(b.getAttribute("data-sp-dl")); if (hit) triggerDownload(hit); });
    });
    RKUI.openModal({ title: pack.name, content: box });
  }

  async function sync(forceToast) {
    if (state.loading) return;
    state.loading = true;
    renderHeader();
    if (!state.packages.length) {
      const g = document.getElementById("primxPkgsGrid");
      if (g) g.innerHTML = skeletonHtml();
    }
    try {
      const r1 = await fetch("./data/primx-catalog.json?t=" + Date.now(), { cache: "no-store" });
      if (r1.ok) {
        const j = await r1.json();
        if (Array.isArray(j.packages) && j.packages.length) {
          state.packages = j.packages;
          state.shards = Array.isArray(j.shards) && j.shards.length ? j.shards : ["apt-arm64"];
          state.updatedAt = j.updatedAt || "";
          state.loaded = true;
          saveCache();
          if (forceToast) RKUI.toast("Synced " + state.packages.length + " native packages", "ok");
        }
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

  function getStarterPacks() {
    const byName = new Set(state.packages.map(function (p) { return p.n; }));
    return STARTER_PACKS.map(function (pk) {
      const readyCount = pk.pkgs.filter(function (n) { return byName.has(n); }).length;
      return Object.assign({}, pk, { readyCount: readyCount });
    });
  }

  function searchLocal(q, limit) {
    const low = String(q || "").trim().toLowerCase();
    if (!low) return [];
    const exact = [], rest = [];
    for (let i = 0; i < state.packages.length; i++) {
      const p = state.packages[i];
      const n = p.n.toLowerCase();
      if (n === low || n.indexOf(low) === 0) exact.push(p);
      else if ((n + " " + p.d + " " + p.c).toLowerCase().indexOf(low) !== -1) rest.push(p);
    }
    return exact.concat(rest).slice(0, limit || 10);
  }

  function openPackageModal(pkg) {
    const aptCmd = "apt-get update && apt-get install -y " + pkg.n;
    const fname = (pkg.u || "").split("/").pop() || (pkg.n + ".deb");
    const curlCmd = 'curl -fSL -o "' + fname + '" "' + pkg.u + '" && dpkg -i "' + fname + '"';
    let inCart = cart.has(pkg.n);
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="icon-preview-row"><div class="icon-preview-box">' + RKIcons.generateAppLogo(pkg.n, iconCat(pkg.c)) + '</div><div style="min-width:0;flex:1;"><strong>' + RKUI.escapeHtml(pkg.n) + '</strong><div class="card-sub mono">' + RKUI.escapeHtml((pkg.v || "latest") + " • " + (pkg.a || "aarch64") + " • " + RKUI.formatBytes(pkg.s || 0)) + '</div><div class="badge-row"><span class="pill-badge ok">' + RKUI.escapeHtml(pkg.sh || "apt-arm64") + '</span><span class="pill-badge cobalt">' + RKUI.escapeHtml(pkg.c || "CLI Tools") + '</span></div></div></div>' +
      '<p style="color:var(--text);font-size:0.86rem;">' + RKUI.escapeHtml(pkg.d || ("Native com.primx Debian package for " + pkg.n + ".")) + "</p>" +
      (pkg.dep ? '<div class="field"><label>Dependencies</label><div class="card-sub mono">' + RKUI.escapeHtml(pkg.dep) + "</div></div>" : "") +
      '<div class="card-actions">' +
        '<button type="button" class="btn btn-primary btn-grow" id="pxModDlBtn">' + RKIcons.get("download") + "<span>Direct .DEB (" + RKUI.escapeHtml(RKUI.formatBytes(pkg.s || 0)) + ")</span></button>" +
        '<button type="button" class="btn btn-secondary" id="pxModCartBtn">' + RKIcons.get(inCart ? "check" : "plus") + "<span>" + (inCart ? "In Cart" : "Bundle") + "</span></button>" +
      '</div>' +
      '<div class="field"><label>Install in PrimX Native Terminal (pxp$)</label><pre class="code-box">' + RKUI.escapeHtml(aptCmd) + '</pre><button type="button" class="btn btn-secondary btn-sm" id="pxCpAptBtn">' + RKIcons.get("terminal") + "<span>Copy apt install</span></button></div>" +
      '<div class="field"><label>Direct cURL + Offline dpkg Install</label><pre class="code-box">' + RKUI.escapeHtml(curlCmd) + '</pre><button type="button" class="btn btn-secondary btn-sm" id="pxCpCurlBtn">' + RKIcons.get("copy") + "<span>Copy cURL</span></button></div>";
    box.querySelector("#pxModDlBtn").addEventListener("click", function () { triggerDownload(pkg); });
    const cBtn = box.querySelector("#pxModCartBtn");
    cBtn.addEventListener("click", function () {
      inCart = toggleCart(pkg.n);
      cBtn.innerHTML = RKIcons.get(inCart ? "check" : "plus") + "<span>" + (inCart ? "In Cart" : "Bundle") + "</span>";
    });
    box.querySelector("#pxCpAptBtn").addEventListener("click", function () { RKUI.copyText(aptCmd, "apt command copied"); });
    box.querySelector("#pxCpCurlBtn").addEventListener("click", function () { RKUI.copyText(curlCmd, "cURL + dpkg copied"); });
    RKUI.openModal({ title: pkg.n, content: box });
  }

  function renderHeader() {
    const stat = document.getElementById("pxPkgStats");
    if (!stat) return;
    if (state.loading && !state.packages.length) { stat.textContent = "Syncing live packages..."; return; }
    stat.textContent = state.packages.length + " native .deb • " + state.shards.length + " shard(s)" + (state.updatedAt ? (" • " + RKUI.formatDate(state.updatedAt)) : "");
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
      grid.innerHTML = state.loading ? skeletonHtml() : '<div class="empty-box">No matching packages found.</div>';
      return;
    }
    const slice = filtered.slice(0, state.limit);
    grid.innerHTML = slice.map(function (p, idx) {
      const picked = cart.has(p.n);
      const meta = [p.v, RKUI.formatBytes(p.s || 0), p.c, p.sh].filter(Boolean).join(" • ");
      return '<article class="fd-row" data-px-idx="' + idx + '">' +
        '<div class="fd-app-ico">' + RKIcons.generateAppLogo(p.n, iconCat(p.c)) + '</div>' +
        '<div class="fd-row-body"><div class="fd-row-title">' + RKUI.escapeHtml(p.n) + '</div>' +
        (p.d ? '<div class="fd-row-desc">' + RKUI.escapeHtml(p.d) + '</div>' : '') +
        '<div class="fd-row-meta mono">' + RKUI.escapeHtml(meta) + '</div></div>' +
        '<div class="fd-row-act">' +
          '<button type="button" class="fd-mini-ico' + (picked ? ' picked' : '') + '" data-px-cart="' + idx + '" title="Add to APT bundle">' + RKIcons.get(picked ? "check" : "plus") + '</button>' +
          '<button type="button" class="fd-get-btn" data-px-dl="' + idx + '">' + RKIcons.get("download") + '<span>Get</span></button>' +
        '</div></article>';
    }).join("") + (filtered.length > slice.length ? '<div style="padding:12px 0;"><button type="button" class="btn btn-secondary btn-full" id="pxLoadMoreBtn">Load More (' + (filtered.length - slice.length) + ' remaining)</button></div>' : '');

    grid.querySelectorAll("[data-px-idx]").forEach(function (row) {
      row.addEventListener("click", function () { const p = slice[Number(row.getAttribute("data-px-idx"))]; if (p) openPackageModal(p); });
    });
    grid.querySelectorAll("[data-px-dl]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) { ev.stopPropagation(); const p = slice[Number(btn.getAttribute("data-px-dl"))]; if (p) triggerDownload(p); });
    });
    grid.querySelectorAll("[data-px-cart]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) { ev.stopPropagation(); const p = slice[Number(btn.getAttribute("data-px-cart"))]; if (p) toggleCart(p.n); });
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
    renderCartBar();
    sync(false);
  }

  return {
    wire: wire, sync: sync, download: triggerDownload, toggleCart: toggleCart,
    ensureLoaded: function () { if (!state.loaded && !state.loading) sync(false); render(); renderCartBar(); },
    getSummary: getSummary, getStarterPacks: getStarterPacks, searchLocal: searchLocal,
    openPackageModal: openPackageModal, openStarterPackModal: openStarterPackModal,
    buildAptSetupCmd: buildAptSetupCmd,
    setSearch: function (q) { state.search = String(q || ""); state.limit = PAGE_SIZE; const inp = document.getElementById("pxPkgSearchIn"); if (inp && inp.value !== state.search) inp.value = state.search; render(); }
  };
})();
