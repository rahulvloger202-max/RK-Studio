window.RKMaven = (function () {
  "use strict";

  const REPOS = {
    central: { label: "Maven Central", base: "https://repo1.maven.org/maven2" },
    google: { label: "Google Maven", base: "https://dl.google.com/dl/android/maven2" },
    jitpack: { label: "JitPack", base: "https://jitpack.io" }
  };

  const FALLBACK_PACKAGES = [
    { id: "androidx-core", name: "AndroidX Core", group: "androidx.core", artifact: "core", version: "1.15.0", repo: "google", packaging: "aar", category: "AndroidX", description: "Backward-compatible Android core APIs and Jetpack utilities.", updatedAt: "2026-12-01T00:00:00Z" },
    { id: "androidx-appcompat", name: "AndroidX AppCompat", group: "androidx.appcompat", artifact: "appcompat", version: "1.7.0", repo: "google", packaging: "aar", category: "AndroidX", description: "ActionBar, AppCompatActivity, and theme compatibility library.", updatedAt: "2026-12-01T00:00:00Z" },
    { id: "material-android", name: "Material Components", group: "com.google.android.material", artifact: "material", version: "1.12.0", repo: "google", packaging: "aar", category: "Kotlin", description: "Material Design 3 views, dialogs, FABs, and themes for Android.", updatedAt: "2026-12-01T00:00:00Z" },
    { id: "ecj-compiler", name: "Eclipse ECJ Compiler", group: "org.eclipse.jdt", artifact: "ecj", version: "3.39.0", repo: "central", packaging: "jar", category: "Compilers", description: "Standalone Java compiler JAR used by on-device Android IDEs.", updatedAt: "2026-12-01T00:00:00Z" },
    { id: "apksig", name: "Android ApkSig", group: "com.android.tools.build", artifact: "apksig", version: "8.7.3", repo: "google", packaging: "jar", category: "Compilers", description: "Official Android APK v1/v2/v3/v4 signing and verification library.", updatedAt: "2026-12-01T00:00:00Z" },
    { id: "okhttp", name: "OkHttp 3", group: "com.squareup.okhttp3", artifact: "okhttp", version: "4.12.0", repo: "central", packaging: "jar", category: "Networking", description: "Fast HTTP & HTTP/2 client for Android and Java.", updatedAt: "2026-12-01T00:00:00Z" },
    { id: "gson", name: "Google Gson", group: "com.google.code.gson", artifact: "gson", version: "2.11.0", repo: "central", packaging: "jar", category: "Utils", description: "Lightweight Java serialization and JSON parsing library.", updatedAt: "2026-12-01T00:00:00Z" }
  ];

  const state = { packages: [], updatedAt: "", category: "All", search: "" };

  function buildUrls(pkg, forcedExt) {
    const repoInfo = REPOS[pkg.repo] || REPOS.central;
    const gPath = String(pkg.group || "").trim().replace(/\./g, "/");
    const a = String(pkg.artifact || "").trim();
    const v = String(pkg.version || "").trim();
    const ext = forcedExt || pkg.packaging || "jar";
    const prefix = repoInfo.base + "/" + gPath + "/" + a + "/" + v + "/" + a + "-" + v;
    return {
      repoLabel: repoInfo.label,
      primaryExt: ext,
      primary: prefix + "." + ext,
      jar: prefix + ".jar",
      aar: prefix + ".aar",
      pom: prefix + ".pom",
      sources: prefix + "-sources.jar",
      gradle: 'implementation "' + pkg.group + ":" + a + ":" + v + '"',
      xml: "<dependency>\n  <groupId>" + pkg.group + "</groupId>\n  <artifactId>" + a + "</artifactId>\n  <version>" + v + "</version>\n</dependency>"
    };
  }

  async function load() {
    try {
      const res = await fetch("./data/maven-catalog.json?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      state.packages = Array.isArray(data.packages) && data.packages.length ? data.packages : FALLBACK_PACKAGES.slice();
      state.updatedAt = data.updatedAt || "";
    } catch (e) {
      state.packages = FALLBACK_PACKAGES.slice();
      state.updatedAt = "";
    }
    render();
    return state.packages;
  }

  function openPackageModal(pkg) {
    const u = buildUrls(pkg);
    const curlCmd = 'curl -fSL -O "' + u.primary + '"';
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="badge-row">' +
        '<span class="pill-badge cobalt">' + RKUI.escapeHtml(pkg.version) + "</span>" +
        '<span class="pill-badge ok">' + RKUI.escapeHtml(u.repoLabel) + "</span>" +
        '<span class="pill-badge orange">.' + RKUI.escapeHtml(u.primaryExt) + "</span>" +
      "</div>" +
      '<p style="color:var(--muted);font-weight:600;">' + RKUI.escapeHtml(pkg.description || (pkg.group + ":" + pkg.artifact)) + "</p>" +
      '<div class="card-actions">' +
        '<button type="button" class="btn btn-primary btn-grow" id="mvnDlPri">' + RKIcons.get("download") + "<span>Download ." + RKUI.escapeHtml(u.primaryExt.toUpperCase()) + "</span></button>" +
        '<button type="button" class="btn btn-secondary" id="mvnDlPom"><span>.POM</span></button>' +
        '<button type="button" class="btn btn-secondary" id="mvnDlSrc"><span>Sources</span></button>' +
      "</div>" +
      '<div class="field"><label>Gradle Dependency</label><pre class="code-box">' + RKUI.escapeHtml(u.gradle) + "</pre>" +
        '<button type="button" class="btn btn-secondary btn-sm" id="cpMvnGradle">' + RKIcons.get("copy") + "<span>Copy Gradle</span></button></div>" +
      '<div class="field"><label>Termux Direct Download</label><pre class="code-box">' + RKUI.escapeHtml(curlCmd) + "</pre>" +
        '<button type="button" class="btn btn-secondary btn-sm" id="cpMvnCurl">' + RKIcons.get("terminal") + "<span>Copy Termux cURL</span></button></div>" +
      '<div class="field"><label>Maven XML</label><pre class="code-box">' + RKUI.escapeHtml(u.xml) + "</pre></div>";

    box.querySelector("#mvnDlPri").addEventListener("click", function () {
      RKDownloader.start({ name: pkg.name || pkg.artifact, version: pkg.version, url: u.primary, type: u.primaryExt.toUpperCase() });
    });
    box.querySelector("#mvnDlPom").addEventListener("click", function () {
      RKDownloader.start({ name: (pkg.name || pkg.artifact) + " POM", version: pkg.version, url: u.pom, type: "POM" });
    });
    box.querySelector("#mvnDlSrc").addEventListener("click", function () {
      RKDownloader.start({ name: (pkg.name || pkg.artifact) + " Sources", version: pkg.version, url: u.sources, type: "JAR" });
    });
    box.querySelector("#cpMvnGradle").addEventListener("click", function () { RKUI.copyText(u.gradle, "Gradle copied"); });
    box.querySelector("#cpMvnCurl").addEventListener("click", function () { RKUI.copyText(curlCmd, "Termux cURL copied"); });
    RKUI.openModal({ title: pkg.name || pkg.artifact, content: box });
  }

  function render() {
    const grid = document.getElementById("mavenGrid");
    if (!grid) return;
    const q = state.search.trim().toLowerCase();
    const list = state.packages.filter(function (p) {
      const catOk = state.category === "All" || String(p.category || "").toLowerCase() === state.category.toLowerCase();
      const hay = [p.name, p.group, p.artifact, p.version, p.category, p.description].join(" ").toLowerCase();
      return catOk && (!q || hay.indexOf(q) !== -1);
    });

    if (!list.length) {
      grid.innerHTML = '<div class="empty-box">No curated Maven packages match. Use the Direct Resolver above for any groupId:artifactId.</div>';
      return;
    }

    grid.innerHTML = list.map(function (p) {
      const u = buildUrls(p);
      return (
        '<article class="hub-card">' +
          '<div class="card-top">' +
            '<div class="card-icon">' + RKIcons.generateAppLogo(p.name || p.artifact, p.category) + "</div>" +
            '<div class="card-meta">' +
              '<div class="card-title">' + RKUI.escapeHtml(p.name || p.artifact) + "</div>" +
              '<div class="card-sub mono">' + RKUI.escapeHtml(p.group + ":" + p.artifact) + "</div>" +
              '<div class="badge-row">' +
                '<span class="pill-badge cobalt">' + RKUI.escapeHtml(p.version) + "</span>" +
                '<span class="pill-badge ok">' + RKUI.escapeHtml((REPOS[p.repo] || REPOS.central).label) + "</span>" +
                '<span class="pill-badge orange">.' + RKUI.escapeHtml(p.packaging || "jar") + "</span>" +
              "</div>" +
            "</div>" +
          "</div>" +
          '<p class="card-desc">' + RKUI.escapeHtml(p.description || "") + "</p>" +
          '<div class="card-actions">' +
            '<button type="button" class="btn btn-primary btn-grow" data-mvn-dl="' + RKUI.escapeHtml(p.id) + '">' + RKIcons.get("download") + "<span>." + RKUI.escapeHtml((p.packaging || "jar").toUpperCase()) + "</span></button>" +
            '<button type="button" class="btn btn-secondary" data-mvn-cp="' + RKUI.escapeHtml(p.id) + '">' + RKIcons.get("copy") + "<span>Gradle</span></button>" +
            '<button type="button" class="btn btn-secondary" data-mvn-det="' + RKUI.escapeHtml(p.id) + '">' + RKIcons.get("info") + "</button>" +
          "</div>" +
        "</article>"
      );
    }).join("");

    grid.querySelectorAll("[data-mvn-dl]").forEach(function (b) {
      b.addEventListener("click", function () {
        const pkg = state.packages.find(function (x) { return x.id === b.getAttribute("data-mvn-dl"); });
        if (!pkg) return;
        const u = buildUrls(pkg);
        RKDownloader.start({ name: pkg.name || pkg.artifact, version: pkg.version, url: u.primary, type: u.primaryExt.toUpperCase() });
      });
    });

    grid.querySelectorAll("[data-mvn-cp]").forEach(function (b) {
      b.addEventListener("click", function () {
        const pkg = state.packages.find(function (x) { return x.id === b.getAttribute("data-mvn-cp"); });
        if (pkg) RKUI.copyText(buildUrls(pkg).gradle, "Gradle line copied");
      });
    });

    grid.querySelectorAll("[data-mvn-det]").forEach(function (b) {
      b.addEventListener("click", function () {
        const pkg = state.packages.find(function (x) { return x.id === b.getAttribute("data-mvn-det"); });
        if (pkg) openPackageModal(pkg);
      });
    });
  }

  async function resolveInput() {
    const raw = (document.getElementById("mvnCoordInput").value || "").trim();
    const repo = document.getElementById("mvnRepoSelect").value || "central";
    const ext = document.getElementById("mvnExtSelect").value || "jar";
    const out = document.getElementById("mvnResolverResult");
    if (!raw) { RKUI.toast("Enter groupId:artifactId or keyword", "warn"); return; }

    out.classList.remove("hidden");
    const parts = raw.split(":").map(function (s) { return s.trim(); }).filter(Boolean);
    if (parts.length >= 3) {
      const pkg = { name: parts[1], group: parts[0], artifact: parts[1], version: parts[2], repo: repo, packaging: ext };
      const u = buildUrls(pkg, ext);
      out.innerHTML =
        '<div class="badge-row"><span class="pill-badge ok">Direct Link Ready</span><span class="pill-badge cobalt">' + RKUI.escapeHtml(parts[0] + ":" + parts[1] + ":" + parts[2]) + "</span></div>" +
        '<pre class="code-box">' + RKUI.escapeHtml(u.primary) + "</pre>" +
        '<div class="card-actions">' +
          '<a class="btn btn-primary" href="' + RKUI.escapeHtml(u.primary) + '" target="_blank" rel="noopener noreferrer">' + RKIcons.get("download") + "<span>Download ." + RKUI.escapeHtml(ext.toUpperCase()) + "</span></a>" +
          '<a class="btn btn-secondary" href="' + RKUI.escapeHtml(u.pom) + '" target="_blank" rel="noopener noreferrer">.POM</a>' +
          '<button type="button" class="btn btn-secondary" id="resCpGrad">Copy Gradle</button>' +
        "</div>";
      out.querySelector("#resCpGrad").addEventListener("click", function () { RKUI.copyText(u.gradle, "Gradle copied"); });
      return;
    }

    out.innerHTML = '<div style="color:var(--muted);font-weight:700;">Checking latest version on Maven Central...</div>';
    const localHit = state.packages.find(function (p) {
      return (p.group + ":" + p.artifact).toLowerCase() === raw.toLowerCase();
    });
    if (localHit) {
      const u = buildUrls(localHit, ext);
      out.innerHTML =
        '<div class="badge-row"><span class="pill-badge ok">Matched Catalog</span><span class="pill-badge cobalt">' + RKUI.escapeHtml(localHit.version) + "</span></div>" +
        '<pre class="code-box">' + RKUI.escapeHtml(u.primary) + "</pre>" +
        '<div class="card-actions"><a class="btn btn-primary" href="' + RKUI.escapeHtml(u.primary) + '" target="_blank" rel="noopener noreferrer">' + RKIcons.get("download") + "<span>Download Latest</span></a></div>";
      return;
    }

    try {
      const q = parts.length === 2 ? ('g:"' + parts[0] + '" AND a:"' + parts[1] + '"') : raw;
      const res = await fetch("https://search.maven.org/solrsearch/select?q=" + encodeURIComponent(q) + "&rows=6&wt=json");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const docs = (data.response && data.response.docs) || [];
      if (!docs.length) {
        out.innerHTML = '<div style="color:var(--muted);font-weight:700;">No Maven Central match. For Google Maven or JitPack, enter full <code>group:artifact:version</code>.</div>';
        return;
      }
      out.innerHTML = docs.map(function (d) {
        const pkg = { group: d.g, artifact: d.a, version: d.latestVersion || d.v, repo: "central", packaging: d.p || ext };
        const u = buildUrls(pkg);
        return (
          '<div class="update-row">' +
            '<div><strong class="mono">' + RKUI.escapeHtml(d.g + ":" + d.a) + '</strong><div class="card-sub">Latest: ' + RKUI.escapeHtml(pkg.version) + " • ." + RKUI.escapeHtml(pkg.packaging) + "</div></div>" +
            '<div class="card-actions">' +
              '<a class="btn btn-primary btn-sm" href="' + RKUI.escapeHtml(u.primary) + '" target="_blank" rel="noopener noreferrer">Download</a>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-res-g="' + RKUI.escapeHtml(u.gradle) + '">Gradle</button>' +
            "</div>" +
          "</div>"
        );
      }).join("");
      out.querySelectorAll("[data-res-g]").forEach(function (b) {
        b.addEventListener("click", function () { RKUI.copyText(b.getAttribute("data-res-g"), "Gradle copied"); });
      });
    } catch (err) {
      out.innerHTML = '<div style="color:var(--muted);font-weight:700;">Live search blocked by network/CORS. Enter full <code>groupId:artifactId:version</code> (example: <code>com.squareup.okhttp3:okhttp:4.12.0</code>) to build instant direct CDN links.</div>';
    }
  }

  function wire() {
    document.querySelectorAll("#mvnCatStrip .chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll("#mvnCatStrip .chip").forEach(function (c) { c.classList.remove("active"); });
        btn.classList.add("active");
        state.category = btn.getAttribute("data-mcat") || "All";
        render();
      });
    });
    const searchBtn = document.getElementById("mvnSearchBtn");
    const coordIn = document.getElementById("mvnCoordInput");
    if (searchBtn) searchBtn.addEventListener("click", resolveInput);
    if (coordIn) coordIn.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); resolveInput(); } });
  }

  return {
    wire: wire,
    load: load,
    render: render,
    buildUrls: buildUrls,
    openPackageModal: openPackageModal,
    setSearch: function (q) { state.search = String(q || ""); render(); },
    getPackages: function () { return state.packages.slice(); },
    getUpdatedAt: function () { return state.updatedAt; }
  };
})();