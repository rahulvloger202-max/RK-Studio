window.RKExplore = (function () {
  "use strict";

  const searchCache = new Map();
  const releaseCache = new Map();
  let initialized = false;
  let loadedOnce = false;
  let currentQuery = "android apk open source";
  let callbacks = {
    onQuickPublish: null,
    onStartDownload: null
  };

  function authHeaders() {
    const h = { Accept: "application/vnd.github+json" };
    try {
      const cfg = RKGithub.loadConfig();
      if (cfg && cfg.token) h.Authorization = "Bearer " + cfg.token;
    } catch (e) {}
    return h;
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
      return { fileType: "APK", category: /ide|editor|code|studio/.test(hay) ? "IDEs" : "APKs" };
    }
    if (low.endsWith(".jar") || low.endsWith(".aar")) {
      return { fileType: "JAR", category: "Compilers" };
    }
    if (low.endsWith(".sh")) {
      return { fileType: "SCRIPT", category: /termux/.test(hay) ? "Termux" : "Scripts" };
    }
    if (low.endsWith(".zip") || low.endsWith(".gz") || low.endsWith(".xz")) {
      return { fileType: "ZIP", category: /termux|proot/.test(hay) ? "Termux" : "Tools" };
    }
    return { fileType: "BIN", category: "Tools" };
  }

  function triggerDownload(item) {
    if (typeof callbacks.onStartDownload === "function") {
      callbacks.onStartDownload(item);
    } else {
      RKDownloader.start(item);
    }
  }

  async function fetchRepoRelease(fullName) {
    if (releaseCache.has(fullName)) return releaseCache.get(fullName);
    let rel = null;
    try {
      const r1 = await fetch("https://api.github.com/repos/" + fullName + "/releases/latest", { headers: authHeaders() });
      if (r1.ok) rel = await r1.json();
    } catch (e) {}

    if (!rel) {
      try {
        const r2 = await fetch("https://api.github.com/repos/" + fullName + "/releases?per_page=3", { headers: authHeaders() });
        if (r2.ok) {
          const arr = await r2.json();
          if (Array.isArray(arr) && arr.length) rel = arr[0];
        }
      } catch (e) {}
    }

    releaseCache.set(fullName, rel);
    return rel;
  }

  function sortAssets(assets) {
    return (Array.isArray(assets) ? assets : []).slice().sort(function (a, b) {
      const aApk = /\.apk$/i.test(a.name || "") ? 0 : 1;
      const bApk = /\.apk$/i.test(b.name || "") ? 0 : 1;
      if (aApk !== bApk) return aApk - bApk;
      return (b.download_count || 0) - (a.download_count || 0);
    });
  }

  async function openRepoModal(repo) {
    const isOwner = Boolean(RKGithub.loadConfig().connected);
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="icon-preview-row">' +
        '<div class="icon-preview-box">' +
          (repo.avatar ? '<img src="' + RKUI.escapeHtml(repo.avatar) + '" alt="' + RKUI.escapeHtml(repo.name) + '" />' : RKIcons.generateAppLogo(repo.name, "Tools")) +
        "</div>" +
        '<div style="min-width:0;flex:1;">' +
          '<strong>' + RKUI.escapeHtml(repo.name) + "</strong>" +
          '<div class="card-sub mono">' + RKUI.escapeHtml(repo.fullName) + "</div>" +
          '<div class="gh-meta-line">' + RKIcons.get("star") + "<span>" + RKUI.escapeHtml(formatStars(repo.stars)) + (repo.language ? (" • " + repo.language) : "") + "</span></div>" +
        "</div>" +
      "</div>" +
      (repo.description ? '<p style="color:var(--muted);font-size:0.86rem;font-weight:500;">' + RKUI.escapeHtml(repo.description) + "</p>" : "") +
      '<div id="ghRelBody" class="form-stack"><div class="card-sub">Checking latest release assets...</div></div>';

    RKUI.openModal({ title: repo.name, content: box });

    const relWrap = box.querySelector("#ghRelBody");
    const rel = await fetchRepoRelease(repo.fullName);
    const assets = rel ? sortAssets(rel.assets).filter(function (a) { return Boolean(a && a.browser_download_url); }) : [];
    const tag = (rel && rel.tag_name) ? String(rel.tag_name) : "main";
    const srcZipUrl = "https://github.com/" + repo.fullName + "/archive/refs/heads/" + encodeURIComponent(repo.branch || "main") + ".zip";

    if (assets.length) {
      relWrap.innerHTML =
        '<div class="det-sec-title">Release ' + RKUI.escapeHtml(tag) + " (" + assets.length + " files)</div>" +
        '<div class="ver-list">' +
          assets.slice(0, 14).map(function (a, idx) {
            const meta = guessTypeAndCat(a.name, repo.name, repo.description);
            return (
              '<div class="ver-row">' +
                '<div style="min-width:0;flex:1;">' +
                  '<strong class="mono" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + RKUI.escapeHtml(a.name) + "</strong>" +
                  '<div class="card-sub">' + RKUI.escapeHtml(meta.fileType + " • " + RKUI.formatBytes(a.size || 0)) + "</div>" +
                "</div>" +
                '<div class="fd-row-act">' +
                  '<button type="button" class="fd-get-btn" data-gh-dl="' + idx + '">' + RKIcons.get("download") + "<span>Get</span></button>" +
                  (isOwner ? '<button type="button" class="fd-mini-ico" data-gh-pub="' + idx + '" title="Publish to RKStudio">' + RKIcons.get("upload") + "</button>" : "") +
                "</div>" +
              "</div>"
            );
          }).join("") +
        "</div>" +
        '<div class="card-actions">' +
          '<a class="btn btn-secondary btn-grow" href="' + RKUI.escapeHtml(repo.htmlUrl) + '" target="_blank" rel="noopener noreferrer">Open on GitHub</a>' +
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
        '<div class="card-sub">No compiled APK/binary release found. You can download the source ZIP or open the repository.</div>' +
        '<div class="card-actions">' +
          '<button type="button" class="btn btn-primary btn-grow" id="ghSrcZipBtn">' + RKIcons.get("download") + "<span>Source ZIP</span></button>" +
          '<a class="btn btn-secondary" href="' + RKUI.escapeHtml(repo.htmlUrl) + '" target="_blank" rel="noopener noreferrer">GitHub</a>' +
        "</div>" +
        (isOwner ? '<button type="button" class="btn btn-secondary btn-full" id="ghPubZipBtn">' + RKIcons.get("upload") + "<span>Publish Source ZIP to RKStudio</span></button>" : "");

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
            category: "Tools",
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
  }

  async function search(query) {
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
          name: String(it.name || "repo"),
          fullName: String(it.full_name || ""),
          owner: String((it.owner && it.owner.login) || ""),
          avatar: String((it.owner && it.owner.avatar_url) || ""),
          description: String(it.description || ""),
          stars: Number(it.stargazers_count || 0),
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
    if (!loadedOnce) {
      loadedOnce = true;
      search(currentQuery);
    }
  }

  function wire(opts) {
    if (opts) {
      callbacks.onQuickPublish = opts.onQuickPublish || null;
      callbacks.onStartDownload = opts.onStartDownload || null;
    }
    if (initialized) return;
    initialized = true;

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
  }

  return {
    wire: wire,
    search: search,
    ensureLoaded: ensureLoaded
  };
})();