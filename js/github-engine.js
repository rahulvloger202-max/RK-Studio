window.RKGithub = (function () {
  "use strict";

  const LS_KEY = "rk_hub_gh_v2";
  const DEFAULT_OWNER = "rahulvloger202-max";
  const DEFAULT_REPO = "RK-Studio";
  const MAX_DIRECT_REPO_BYTES = 20 * 1024 * 1024;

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

  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      const r = new FileReader();
      r.onload = function () {
        const s = String(r.result || "");
        const idx = s.indexOf(",");
        resolve(idx >= 0 ? s.slice(idx + 1) : s);
      };
      r.onerror = function () { reject(new Error("File read error.")); };
      r.readAsDataURL(file);
    });
  }

  async function verifyAndConnect(token, repoName, branchName) {
    const cleanToken = String(token || "").trim();
    const cleanRepo = String(repoName || DEFAULT_REPO).trim().replace(/[^a-zA-Z0-9._-]/g, "-");
    const cleanBranch = String(branchName || "main").trim() || "main";
    if (!cleanToken) throw new Error("GitHub Personal Access Token daalo.");

    const uRes = await fetch("https://api.github.com/user", { headers: headers(cleanToken) });
    if (!uRes.ok) throw new Error("Invalid GitHub token (" + uRes.status + ").");
    const user = await uRes.json();
    const owner = String(user.login || "");
    if (owner.toLowerCase() !== DEFAULT_OWNER.toLowerCase()) {
      throw new Error("Access denied: Sirf official channel owner (@" + DEFAULT_OWNER + ") hi unlock kar sakta hai.");
    }

    const rRes = await fetch("https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(cleanRepo), {
      headers: headers(cleanToken)
    });
    if (!rRes.ok) throw new Error("Repo '" + owner + "/" + cleanRepo + "' access nahi hua (" + rRes.status + ").");
    const rInfo = await rRes.json();
    if (rInfo.permissions && rInfo.permissions.push === false) {
      throw new Error("Token mein repo write permission nahi hai.");
    }

    const cfg = { token: cleanToken, owner: owner, repo: cleanRepo, branch: rInfo.default_branch || cleanBranch, connected: true };
    saveConfig(cfg);
    return cfg;
  }

  async function upsertRepoFile(path, base64Content, commitMsg) {
    const cfg = loadConfig();
    if (!cfg.connected) throw new Error("Pehle Owner Studio unlock karo.");

    const url = "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/contents/" + path;
    let sha = "";
    const cur = await fetch(url + "?ref=" + encodeURIComponent(cfg.branch), { headers: headers(cfg.token) });
    if (cur.ok) {
      const data = await cur.json();
      sha = data.sha || "";
    }

    const body = { message: commitMsg || ("Update " + path), content: base64Content, branch: cfg.branch };
    if (sha) body.sha = sha;

    const put = await fetch(url, {
      method: "PUT",
      headers: Object.assign({ "Content-Type": "application/json" }, headers(cfg.token)),
      body: JSON.stringify(body)
    });
    if (!put.ok) {
      const err = await put.json().catch(function () { return {}; });
      throw new Error(err.message || ("GitHub write error (" + put.status + ")."));
    }
    const out = await put.json();
    return {
      downloadUrl: (out.content && out.content.download_url) || ("https://raw.githubusercontent.com/" + cfg.owner + "/" + cfg.repo + "/" + cfg.branch + "/" + path),
      sha: out.content ? out.content.sha : ""
    };
  }

  async function readCatalogFromGitHub() {
    const cfg = loadConfig();
    if (!cfg.connected) throw new Error("GitHub token connected nahi hai.");
    const url = "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/contents/data/catalog.json?ref=" + encodeURIComponent(cfg.branch);
    const res = await fetch(url, { headers: headers(cfg.token) });
    if (res.status === 404) return { updatedAt: new Date().toISOString(), apps: [] };
    if (!res.ok) throw new Error("Catalog read failed (" + res.status + ").");
    const json = await res.json();
    return JSON.parse(base64ToText(json.content || ""));
  }

  async function saveCatalogToGitHub(catalogObj, message) {
    const clean = Object.assign({}, catalogObj, { updatedAt: new Date().toISOString() });
    const b64 = textToBase64(JSON.stringify(clean, null, 2) + "\n");
    return upsertRepoFile("data/catalog.json", b64, message || "Update RK Studio Hub catalog.json");
  }

  async function uploadPackageFile(file, versionTag, onStatus) {
    const cfg = loadConfig();
    if (!cfg.connected) throw new Error("Upload ke liye Owner Studio unlock karo.");
    const safeTag = String(versionTag || "v1.0").trim().replace(/[^a-zA-Z0-9._-]/g, "-");
    const safeName = String(file.name || "tool.bin").replace(/[^a-zA-Z0-9._-]/g, "_");
    const sizeText = RKUI.formatBytes(file.size);

    if (file.size > MAX_DIRECT_REPO_BYTES) {
      return { useTermux: true, size: sizeText, command: 'bash rk-upload.sh "' + file.name + '" "' + safeTag + '"' };
    }
    if (onStatus) onStatus("Encoding " + safeName + " (" + sizeText + ")...");
    const b64 = await fileToBase64(file);
    const path = "uploads/" + safeTag + "/" + Date.now() + "_" + safeName;
    if (onStatus) onStatus("Uploading directly to GitHub...");
    const res = await upsertRepoFile(path, b64, "Upload " + safeName + " (" + safeTag + ")");
    return { useTermux: false, size: sizeText, downloadUrl: res.downloadUrl };
  }

  async function listUploadAssets() {
    const cfg = loadConfig();
    if (!cfg.connected) throw new Error("Owner mode locked hai.");
    const res = await fetch(
      "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/releases/tags/rk-uploads",
      { headers: headers(cfg.token) }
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
    const reposRes = await fetch("https://api.github.com/users/" + encodeURIComponent(owner) + "/repos?per_page=20&sort=updated", { headers: hdr });
    if (!reposRes.ok) throw new Error("GitHub repos error (" + reposRes.status + ")");
    const repos = await reposRes.json();
    const dedup = new Map();

    for (let i = 0; i < Math.min(repos.length, 10); i++) {
      const r = repos[i];
      if (!r || !r.name) continue;
      try {
        const relRes = await fetch("https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(r.name) + "/releases?per_page=10", { headers: hdr });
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
              sha256: "",
              downloadUrl: a.browser_download_url,
              githubRepo: owner + "/" + r.name,
              description: (r.description || (cleanName + " hosted on GitHub (" + owner + "/" + r.name + ").")).slice(0, 180),
              changelog: (rel.body || ("GitHub asset: " + fname)).trim().slice(0, 180),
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

  return {
    DEFAULT_OWNER: DEFAULT_OWNER,
    DEFAULT_REPO: DEFAULT_REPO,
    loadConfig: loadConfig,
    clearConfig: clearConfig,
    verifyAndConnect: verifyAndConnect,
    readCatalogFromGitHub: readCatalogFromGitHub,
    saveCatalogToGitHub: saveCatalogToGitHub,
    uploadPackageFile: uploadPackageFile,
    listUploadAssets: listUploadAssets,
    fetchAllOwnerReleases: fetchAllOwnerReleases
  };
})();