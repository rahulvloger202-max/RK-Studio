window.RKGithub = (function () {
  "use strict";

  const LS_KEY = "rk_hub_gh_v2";
  const DEFAULT_OWNER = "rahulvloger202-max";
  const DEFAULT_REPO = "RK-Studio";
  const MAX_DIRECT_REPO_BYTES = 50 * 1024 * 1024;

  function loadConfig() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        token: parsed.token || "",
        owner: parsed.owner || DEFAULT_OWNER,
        repo: parsed.repo || DEFAULT_REPO,
        branch: parsed.branch || "main",
        connected: Boolean(parsed.token && parsed.owner && parsed.repo)
      };
    } catch (e) {
      return { token: "", owner: DEFAULT_OWNER, repo: DEFAULT_REPO, branch: "main", connected: false };
    }
  }

  function saveConfig(cfg) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(cfg)); } catch (e) {}
  }

  function clearConfig() {
    try { localStorage.removeItem(LS_KEY); } catch (e) {}
  }

  function headers(token) {
    const h = { Accept: "application/vnd.github+json" };
    if (token) h.Authorization = "Bearer " + token;
    return h;
  }

  function textToBase64(text) {
    const bytes = new TextEncoder().encode(String(text || ""));
    let bin = "";
    for (let i = 0; i < bytes.length; i += 8192) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    }
    return btoa(bin);
  }

  function base64ToText(b64) {
    const bin = atob(String(b64 || "").replace(/\s/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }

  function fileToBase64(file, onReadPct) {
    return new Promise(function (resolve, reject) {
      const r = new FileReader();
      r.onprogress = function (ev) {
        if (ev.lengthComputable && onReadPct) onReadPct(Math.round((ev.loaded / ev.total) * 100));
      };
      r.onload = function () {
        const s = String(r.result || "");
        const idx = s.indexOf(",");
        resolve(idx >= 0 ? s.slice(idx + 1) : s);
      };
      r.onerror = function () { reject(new Error("File read failed.")); };
      r.readAsDataURL(file);
    });
  }

  function putJsonWithProgress(url, token, bodyObj, onProgress, abortCtrl) {
    return new Promise(function (resolve, reject) {
      if (abortCtrl && abortCtrl.aborted) {
        const ab = new Error("Upload cancelled");
        ab.name = "AbortError";
        reject(ab);
        return;
      }
      const xhr = new XMLHttpRequest();
      const startedAt = Date.now();
      xhr.open("PUT", url, true);
      xhr.setRequestHeader("Accept", "application/vnd.github+json");
      xhr.setRequestHeader("Authorization", "Bearer " + token);
      xhr.setRequestHeader("Content-Type", "application/json");

      if (abortCtrl) {
        abortCtrl.cancel = function () {
          abortCtrl.aborted = true;
          try { xhr.abort(); } catch (e) {}
        };
      }
      if (xhr.upload && typeof onProgress === "function") {
        xhr.upload.onprogress = function (ev) {
          if (ev.lengthComputable && ev.total > 0) {
            const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
            onProgress(pct, ev.loaded, ev.total, startedAt);
          }
        };
      }
      xhr.onload = function () {
        let data = {};
        try { data = JSON.parse(xhr.responseText || "{}"); } catch (e) {}
        resolve({ status: xhr.status, data: data });
      };
      xhr.onabort = function () {
        const ab = new Error("Upload cancelled");
        ab.name = "AbortError";
        reject(ab);
      };
      xhr.onerror = function () { reject(new Error("Network error during upload.")); };

      const payload =
        '{"message":' + JSON.stringify(bodyObj.message || "") +
        ',"branch":' + JSON.stringify(bodyObj.branch || "main") +
        (bodyObj.sha ? ',"sha":' + JSON.stringify(bodyObj.sha) : "") +
        ',"content":"' + String(bodyObj.content || "") + '"}';
      xhr.send(payload);
    });
  }

  async function fetchFreshSha(cfg, path) {
    const url = "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/contents/" + path + "?ref=" + encodeURIComponent(cfg.branch) + "&_t=" + Date.now();
    const cur = await fetch(url, { headers: headers(cfg.token), cache: "no-store" });
    if (!cur.ok) return "";
    const data = await cur.json().catch(function () { return {}; });
    return data.sha || "";
  }

  async function verifyAndConnect(token, repoName, branchName) {
    const cleanToken = String(token || "").trim();
    const cleanRepo = String(repoName || DEFAULT_REPO).trim().replace(/[^a-zA-Z0-9._-]/g, "-");
    const cleanBranch = String(branchName || "main").trim() || "main";
    if (!cleanToken) throw new Error("Enter GitHub Personal Access Token.");

    const uRes = await fetch("https://api.github.com/user?_t=" + Date.now(), { headers: headers(cleanToken), cache: "no-store" });
    if (!uRes.ok) throw new Error("Invalid GitHub token (" + uRes.status + ").");
    const user = await uRes.json();
    const owner = String(user.login || "");
    if (owner.toLowerCase() !== DEFAULT_OWNER.toLowerCase()) {
      throw new Error("Only @" + DEFAULT_OWNER + " can unlock Studio.");
    }

    const rRes = await fetch("https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(cleanRepo) + "?_t=" + Date.now(), {
      headers: headers(cleanToken),
      cache: "no-store"
    });
    if (!rRes.ok) throw new Error("Repo access failed (" + rRes.status + ").");
    const rInfo = await rRes.json();
    if (rInfo.permissions && rInfo.permissions.push === false) {
      throw new Error("Token missing repo write permission.");
    }

    const cfg = { token: cleanToken, owner: owner, repo: cleanRepo, branch: rInfo.default_branch || cleanBranch, connected: true };
    saveConfig(cfg);
    return cfg;
  }

  async function upsertRepoFile(path, base64Content, commitMsg, onProgress, abortCtrl) {
    const cfg = loadConfig();
    if (!cfg.connected) throw new Error("Unlock Studio first.");
    const putUrl = "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/contents/" + path;

    for (let attempt = 0; attempt < 3; attempt++) {
      if (abortCtrl && abortCtrl.aborted) {
        const ab = new Error("Upload cancelled");
        ab.name = "AbortError";
        throw ab;
      }
      const sha = await fetchFreshSha(cfg, path);
      const body = { message: commitMsg || ("Update " + path), content: base64Content, branch: cfg.branch };
      if (sha) body.sha = sha;

      const res = await putJsonWithProgress(putUrl, cfg.token, body, onProgress, abortCtrl);
      if (res.status >= 200 && res.status < 300) {
        if (typeof onProgress === "function") onProgress(100, 1, 1, Date.now());
        const out = res.data || {};
        return {
          downloadUrl: (out.content && out.content.download_url) || ("https://raw.githubusercontent.com/" + cfg.owner + "/" + cfg.repo + "/" + cfg.branch + "/" + path),
          sha: out.content ? out.content.sha : ""
        };
      }
      if (res.status === 409 && attempt < 2) {
        await new Promise(function (r) { setTimeout(r, 380); });
        continue;
      }
      throw new Error((res.data && res.data.message) || ("GitHub write error (" + res.status + ")."));
    }
    throw new Error("GitHub conflict retry failed. Try again.");
  }

  async function readCatalogFromGitHub() {
    const cfg = loadConfig();
    if (!cfg.connected) throw new Error("Studio locked.");
    const url = "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/contents/data/catalog.json?ref=" + encodeURIComponent(cfg.branch) + "&_t=" + Date.now();
    const res = await fetch(url, { headers: headers(cfg.token), cache: "no-store" });
    if (res.status === 404) return { updatedAt: new Date().toISOString(), site: null, apps: [] };
    if (!res.ok) throw new Error("Catalog read failed (" + res.status + ").");
    const json = await res.json();
    const parsed = JSON.parse(base64ToText(json.content || ""));
    return {
      updatedAt: parsed.updatedAt || "",
      site: parsed.site || null,
      apps: Array.isArray(parsed.apps) ? parsed.apps : []
    };
  }

  async function saveCatalogToGitHub(catalogObj, message) {
    const clean = {
      updatedAt: new Date().toISOString(),
      site: catalogObj.site || undefined,
      apps: Array.isArray(catalogObj.apps) ? catalogObj.apps : []
    };
    const b64 = textToBase64(JSON.stringify(clean, null, 2) + "\n");
    return upsertRepoFile("data/catalog.json", b64, message || "Update data/catalog.json");
  }

  async function uploadPackageFile(file, versionTag, onProgress, abortCtrl) {
    const cfg = loadConfig();
    if (!cfg.connected) throw new Error("Unlock Studio first.");
    const safeTag = String(versionTag || "v1.0").trim().replace(/[^a-zA-Z0-9._-]/g, "-") || "v1.0";
    const safeName = String(file.name || "tool.bin").replace(/[^a-zA-Z0-9._-]/g, "_");
    const sizeText = RKUI.formatBytes(file.size);
    const termuxCmd = 'bash /sdcard/RK-Studio/rk-upload.sh "' + file.name + '" "' + safeName.replace(/\.[^.]+$/, "") + '" "' + safeTag + '" "APKs"';

    if (file.size > MAX_DIRECT_REPO_BYTES) {
      return { useTermux: true, size: sizeText, command: termuxCmd };
    }
    if (onProgress) onProgress({ stage: "Reading " + sizeText + "...", pct: 6 });
    const b64 = await fileToBase64(file, function (p) {
      if (onProgress) onProgress({ stage: "Preparing file (" + p + "%)...", pct: Math.max(6, Math.round(p * 0.14)) });
    });
    if (abortCtrl && abortCtrl.aborted) {
      const ab = new Error("Upload cancelled");
      ab.name = "AbortError";
      throw ab;
    }
    if (onProgress) onProgress({ stage: "Connecting to GitHub...", pct: 15 });
    const path = "uploads/" + safeTag + "/" + Date.now() + "_" + safeName;
    const res = await upsertRepoFile(path, b64, "Upload " + safeName + " (" + safeTag + ")", function (pct, loaded, total, startedAt) {
      const ratio = total > 0 ? Math.min(1, loaded / total) : (pct / 100);
      const realDone = Math.round(file.size * ratio);
      const secs = Math.max(0.25, (Date.now() - (startedAt || Date.now())) / 1000);
      const speed = RKUI.formatBytes(realDone / secs) + "/s";
      const uiPct = pct >= 100 ? 100 : Math.min(99, 15 + Math.round(pct * 0.84));
      if (onProgress) {
        onProgress({
          stage: pct >= 100 ? ("Uploaded (" + sizeText + ")") : (RKUI.formatBytes(realDone) + " / " + sizeText + " • " + speed),
          pct: uiPct
        });
      }
    }, abortCtrl);
    return { useTermux: false, size: sizeText, downloadUrl: res.downloadUrl };
  }

  async function uploadScreenshotFile(appKey, base64, ext, onProgress) {
    const safeKey = String(appKey || "app").toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 32) || "app";
    const fname = Date.now() + "_" + Math.random().toString(36).slice(2, 6) + "." + (ext || "webp");
    const path = "uploads/screens/" + safeKey + "/" + fname;
    return upsertRepoFile(path, base64, "Add screenshot " + fname, onProgress);
  }

  async function listUploadAssets() {
    const cfg = loadConfig();
    if (!cfg.connected) throw new Error("Studio locked.");
    const res = await fetch(
      "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/releases/tags/rk-uploads?_t=" + Date.now(),
      { headers: headers(cfg.token), cache: "no-store" }
    );
    if (res.status === 404) return [];
    if (!res.ok) throw new Error("rk-uploads read failed (" + res.status + ").");
    const rel = await res.json();
    return (Array.isArray(rel.assets) ? rel.assets : []).map(function (a) {
      return { name: a.name || "file", size: RKUI.formatBytes(a.size), downloadUrl: a.browser_download_url || "", updatedAt: a.updated_at || "" };
    });
  }

  function guessAssetMeta(fileName, repoName) {
    const low = String(fileName || "").toLowerCase();
    if (low.endsWith(".apk")) return { fileType: "APK", category: /ide|primx|code|editor/i.test(fileName + " " + repoName) ? "IDEs" : "APKs" };
    if (low.endsWith(".jar")) return { fileType: "JAR", category: "Compilers" };
    if (low.endsWith(".sh")) return { fileType: "SCRIPT", category: "Scripts" };
    if (low.endsWith(".zip") || low.endsWith(".xz") || low.endsWith(".gz")) {
      return { fileType: "ZIP", category: /termux|proot|toolchain/i.test(fileName) ? "Termux" : "Tools" };
    }
    return { fileType: "BIN", category: "Tools" };
  }

  async function fetchAllOwnerReleases() {
    const cfg = loadConfig();
    const hdr = headers(cfg.token || "");
    const owner = cfg.owner || DEFAULT_OWNER;
    const reposRes = await fetch("https://api.github.com/users/" + encodeURIComponent(owner) + "/repos?per_page=20&sort=updated&_t=" + Date.now(), { headers: hdr, cache: "no-store" });
    if (!reposRes.ok) throw new Error("GitHub repos error (" + reposRes.status + ")");
    const repos = await reposRes.json();
    const dedup = new Map();

    for (let i = 0; i < Math.min(repos.length, 10); i++) {
      const r = repos[i];
      if (!r || !r.name) continue;
      try {
        const relRes = await fetch("https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(r.name) + "/releases?per_page=10&_t=" + Date.now(), { headers: hdr, cache: "no-store" });
        if (!relRes.ok) continue;
        const rels = await relRes.json();
        if (!Array.isArray(rels)) continue;
        rels.forEach(function (rel) {
          const tag = String(rel.tag_name || "v1.0").trim();
          (Array.isArray(rel.assets) ? rel.assets : []).forEach(function (a) {
            const fname = String(a.name || "");
            const bytes = Number(a.size || 0);
            if (!a.browser_download_url || (bytes < 512 && !/\.sh$/i.test(fname))) return;
            const cleanName = fname.replace(/^\d+_/, "").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || r.name;
            const meta = guessAssetMeta(fname, r.name);
            const isPrimx = /primx/i.test(cleanName + " " + r.name);
            const id = ("gh-" + r.name + "-" + cleanName).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
            const item = {
              id: id,
              name: isPrimx && meta.fileType === "APK" ? "PrimX-IDE" : cleanName,
              version: /^rk-up/i.test(tag) ? "Release" : tag,
              category: meta.category,
              fileType: meta.fileType,
              size: RKUI.formatBytes(bytes),
              featured: isPrimx,
              iconUrl: isPrimx ? "builtin:primx" : "",
              screenshots: [],
              sha256: "",
              downloadUrl: a.browser_download_url,
              githubRepo: owner + "/" + r.name,
              description: (r.description || (cleanName + " hosted on GitHub.")).slice(0, 180),
              changelog: (rel.body || ("Asset: " + fname)).trim().slice(0, 180),
              updatedAt: a.updated_at || rel.published_at || new Date().toISOString(),
              versions: []
            };
            const prev = dedup.get(id);
            if (!prev || (Date.parse(item.updatedAt) || 0) > (Date.parse(prev.updatedAt) || 0)) dedup.set(id, item);
          });
        });
      } catch (e) {}
    }
    return Array.from(dedup.values());
  }

  function buildSubmissionIssueUrl(payload) {
    const clean = {
      name: String(payload.name || "").trim(),
      version: String(payload.version || "").trim(),
      category: String(payload.category || "APKs").trim(),
      fileType: String(payload.fileType || "APK").trim(),
      size: String(payload.size || "").trim(),
      downloadUrl: String(payload.downloadUrl || "").trim(),
      iconUrl: String(payload.iconUrl || "").trim(),
      githubRepo: String(payload.githubRepo || "").trim(),
      description: String(payload.description || "").trim()
    };
    const title = "[RK-SUBMIT] " + clean.name + (clean.version ? (" " + clean.version) : "");
    const body =
      "### RKStudio Community Submission\n\n" +
      "- **Name:** " + clean.name + "\n" +
      "- **Category:** " + clean.category + " (" + clean.fileType + ")\n" +
      "- **Download URL:** " + clean.downloadUrl + "\n\n" +
      "```rkstudio\n" +
      JSON.stringify(clean, null, 2) + "\n" +
      "```\n";
    return "https://github.com/" + DEFAULT_OWNER + "/" + DEFAULT_REPO + "/issues/new?title=" +
      encodeURIComponent(title) + "&body=" + encodeURIComponent(body);
  }

  function parseSubmissionBody(issue) {
    const body = String((issue && issue.body) || "");
    const m = body.match(/```rkstudio\s*([\s\S]*?)```/i) || body.match(/```json\s*([\s\S]*?)```/i);
    if (m && m[1]) {
      try {
        const obj = JSON.parse(m[1].trim());
        if (obj && obj.name && obj.downloadUrl) return obj;
      } catch (e) {}
    }
    const urlMatch = body.match(/https?:\/\/[^\s)>"']+/i);
    const titleName = String((issue && issue.title) || "").replace(/^[RK-SUBMIT]\s*/i, "").trim();
    if (!titleName || !urlMatch) return null;
    return {
      name: titleName,
      version: "",
      category: "APKs",
      fileType: /\.apk$/i.test(urlMatch[0]) ? "APK" : "ZIP",
      size: "",
      downloadUrl: urlMatch[0],
      iconUrl: "",
      githubRepo: "",
      description: body.replace(/[#*`]/g, "").trim().slice(0, 180)
    };
  }

  async function fetchPendingSubmissions() {
    const cfg = loadConfig();
    if (!cfg.connected) throw new Error("Studio locked.");
    const url = "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) +
      "/issues?state=open&per_page=30&_t=" + Date.now();
    const res = await fetch(url, { headers: headers(cfg.token), cache: "no-store" });
    if (!res.ok) throw new Error("Submissions load failed (" + res.status + ").");
    const list = await res.json();
    if (!Array.isArray(list)) return [];

    const out = [];
    list.forEach(function (it) {
      if (!it || it.pull_request) return;
      const isSub = /^[RK-SUBMIT]/i.test(String(it.title || "")) || String(it.body || "").indexOf("```rkstudio") !== -1;
      if (!isSub) return;
      const app = parseSubmissionBody(it);
      if (!app) return;
      out.push({
        number: it.number,
        author: (it.user && it.user.login) || "community",
        createdAt: it.created_at || "",
        htmlUrl: it.html_url || "",
        app: app
      });
    });
    return out;
  }

  async function closeSubmissionIssue(issueNumber, commentText) {
    const cfg = loadConfig();
    if (!cfg.connected) throw new Error("Studio locked.");
    const base = "[https://api.github.com/repos/](https://api.github.com/repos/)" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/issues/" + encodeURIComponent(issueNumber);
    if (commentText) {
      await fetch(base + "/comments", {
        method: "POST",
        headers: Object.assign({ "Content-Type": "application/json" }, headers(cfg.token)),
        body: JSON.stringify({ body: commentText })
      }).catch(function () {});
    }
    const res = await fetch(base, {
      method: "PATCH",
      headers: Object.assign({ "Content-Type": "application/json" }, headers(cfg.token)),
      body: JSON.stringify({ state: "closed" })
    });
    if (!res.ok) throw new Error("Could not close submission #" + issueNumber);
    return true;
  }

  return {
    DEFAULT_OWNER: DEFAULT_OWNER,
    DEFAULT_REPO: DEFAULT_REPO,
    loadConfig: loadConfig,
    clearConfig: clearConfig,
    verifyAndConnect: verifyAndConnect,
    readCatalogFromGitHub: readCatalogFromGitHub,
    saveCatalogToGitHub: saveCatalogToGitHub,
    uploadPackageFile: uploadPackageFile,
    uploadScreenshotFile: uploadScreenshotFile,
    listUploadAssets: listUploadAssets,
    fetchAllOwnerReleases: fetchAllOwnerReleases,
    buildSubmissionIssueUrl: buildSubmissionIssueUrl,
    fetchPendingSubmissions: fetchPendingSubmissions,
    closeSubmissionIssue: closeSubmissionIssue
  };
})();