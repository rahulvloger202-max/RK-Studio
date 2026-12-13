window.RKGithub = (function () {
  const LS_GH = "rk_studio_github_v1";
  const MAX_DIRECT_BYTES = 24 * 1024 * 1024;

  function loadConfig() {
    try {
      const raw = localStorage.getItem(LS_GH);
      return raw ? JSON.parse(raw) : { token: "", owner: "", repo: "RK-Studio", avatar: "", connected: false };
    } catch (e) {
      return { token: "", owner: "", repo: "RK-Studio", avatar: "", connected: false };
    }
  }

  function saveConfig(cfg) {
    try {
      localStorage.setItem(LS_GH, JSON.stringify(cfg));
    } catch (e) {
      // Ignore storage errors
    }
  }

  function clearConfig() {
    localStorage.removeItem(LS_GH);
  }

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (!n) return "Unknown";
    if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + " KB";
    return (n / (1024 * 1024)).toFixed(1) + " MB";
  }

  function ghHeaders(token) {
    const h = {
      Accept: "application/vnd.github+json"
    };
    if (token) h.Authorization = "Bearer " + token;
    return h;
  }

  async function verifyAndSetup(token, repoName) {
    const cleanToken = String(token || "").trim();
    const cleanRepo = String(repoName || "RK-Studio").trim().replace(/[^a-zA-Z0-9._-]/g, "-");
    if (!cleanToken) throw new Error("GitHub token enter karo.");

    const userRes = await fetch("https://api.github.com/user", {
      headers: ghHeaders(cleanToken)
    });
    if (!userRes.ok) {
      throw new Error("Invalid GitHub token ya network error (" + userRes.status + ").");
    }
    const user = await userRes.json();
    const owner = user.login;

    const repoRes = await fetch("https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(cleanRepo), {
      headers: ghHeaders(cleanToken)
    });

    let repoCreated = false;
    if (repoRes.status === 404) {
      const createRes = await fetch("https://api.github.com/user/repos", {
        method: "POST",
        headers: Object.assign({ "Content-Type": "application/json" }, ghHeaders(cleanToken)),
        body: JSON.stringify({
          name: cleanRepo,
          description: "RK-Studio Public App & Tool Releases Hub",
          private: false,
          auto_init: true
        })
      });
      if (!createRes.ok) {
        const errBody = await createRes.json().catch(function () { return {}; });
        throw new Error(errBody.message || "Repo create nahi ho paya. Token mein 'repo' permission check karo.");
      }
      repoCreated = true;
    } else if (!repoRes.ok) {
      throw new Error("Repo access error (" + repoRes.status + ").");
    }

    const saved = {
      token: cleanToken,
      owner: owner,
      repo: cleanRepo,
      avatar: user.avatar_url || "",
      connected: true
    };
    saveConfig(saved);
    return Object.assign({ repoCreated: repoCreated }, saved);
  }

  async function fetchLatestRelease(repoSlug) {
    const clean = String(repoSlug || "").trim()
      .replace(/^https?:\/\/github\.com\//i, "")
      .replace(/\.git$/i, "")
      .replace(/\/+$/, "");
    const parts = clean.split("/").filter(Boolean);
    if (parts.length < 2) throw new Error("Format aisa likho: username/repo");

    const owner = parts[0];
    const repo = parts[1];
    const cfg = loadConfig();
    const headers = ghHeaders(cfg.token || "");

    let res = await fetch("https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo) + "/releases/latest", { headers: headers });
    if (res.status === 404) {
      const listRes = await fetch("https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo) + "/releases?per_page=1", { headers: headers });
      if (!listRes.ok) throw new Error("Is repo par koi public release nahi mili.");
      const arr = await listRes.json();
      if (!arr || !arr.length) throw new Error("Is repo par koi release available nahi hai.");
      return parseReleaseData(arr[0], owner, repo);
    }
    if (!res.ok) throw new Error("GitHub API error (" + res.status + ").");
    const rel = await res.json();
    return parseReleaseData(rel, owner, repo);
  }

  function parseReleaseData(rel, owner, repo) {
    const assets = Array.isArray(rel.assets) ? rel.assets : [];
    const apk = assets.find(function (a) { return /\.apk$/i.test(a.name || ""); }) || assets[0] || null;
    const fileName = apk ? apk.name : "";
    let fileType = "ZIP";
    if (/\.apk$/i.test(fileName)) fileType = "APK";
    else if (/\.sh$/i.test(fileName)) fileType = "SCRIPT";
    else if (/\.jar$/i.test(fileName)) fileType = "JAR";
    else if (apk && !/\.zip$/i.test(fileName)) fileType = "BIN";

    return {
      repoSlug: owner + "/" + repo,
      name: rel.name || repo,
      version: rel.tag_name || "v1.0",
      size: apk ? formatBytes(apk.size) : "Unknown",
      fileType: fileType,
      downloadUrl: apk ? apk.browser_download_url : rel.html_url,
      changelog: (rel.body || "").trim() || ("GitHub Release " + (rel.tag_name || "")),
      releasePageUrl: rel.html_url
    };
  }

  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        const result = String(reader.result || "");
        const idx = result.indexOf(",");
        resolve(idx >= 0 ? result.slice(idx + 1) : result);
      };
      reader.onerror = function () {
        reject(new Error("File read nahi ho payi."));
      };
      reader.readAsDataURL(file);
    });
  }

  function textToBase64(text) {
    const bytes = new TextEncoder().encode(String(text || ""));
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  async function upsertRepoFile(path, base64Content, commitMsg) {
    const cfg = loadConfig();
    if (!cfg.connected || !cfg.token || !cfg.owner || !cfg.repo) {
      throw new Error("Pehle Cloud & Keys Hub mein apna GitHub Token connect karo.");
    }

    const endpoint = "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/contents/" + path;
    let existingSha = null;

    const checkRes = await fetch(endpoint, { headers: ghHeaders(cfg.token) });
    if (checkRes.ok) {
      const info = await checkRes.json();
      if (info && info.sha) existingSha = info.sha;
    }

    const payload = {
      message: commitMsg || ("RK-Studio upload: " + path),
      content: base64Content
    };
    if (existingSha) payload.sha = existingSha;

    const putRes = await fetch(endpoint, {
      method: "PUT",
      headers: Object.assign({ "Content-Type": "application/json" }, ghHeaders(cfg.token)),
      body: JSON.stringify(payload)
    });

    if (!putRes.ok) {
      const errData = await putRes.json().catch(function () { return {}; });
      throw new Error(errData.message || "GitHub upload fail hua (" + putRes.status + ").");
    }

    const out = await putRes.json();
    const downloadUrl = (out.content && out.content.download_url)
      ? out.content.download_url
      : ("https://raw.githubusercontent.com/" + cfg.owner + "/" + cfg.repo + "/main/" + path);
    return { downloadUrl: downloadUrl, htmlUrl: out.content ? out.content.html_url : "" };
  }

  async function uploadReleaseFile(file, versionTag, onStatus) {
    const cfg = loadConfig();
    if (!cfg.connected || !cfg.token) {
      throw new Error("Direct upload ke liye Cloud & Keys Hub mein GitHub Token connect karo.");
    }

    const safeTag = String(versionTag || "v1.0").trim().replace(/[^a-zA-Z0-9._-]/g, "-");
    const safeName = String(file.name || "package.bin").replace(/[^a-zA-Z0-9._-]/g, "_");
    const sizeText = formatBytes(file.size);

    if (file.size > MAX_DIRECT_BYTES) {
      if (onStatus) onStatus("Large file (" + sizeText + ") — GitHub Release tag create ho raha hai...");
      const relRes = await fetch("https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + "/releases", {
        method: "POST",
        headers: Object.assign({ "Content-Type": "application/json" }, ghHeaders(cfg.token)),
        body: JSON.stringify({
          tag_name: safeTag + "-" + Date.now().toString().slice(-4),
          name: safeName + " (" + safeTag + ")",
          body: "Created via RK-Studio Developer Hub",
          draft: false
        })
      });
      if (!relRes.ok) {
        const e = await relRes.json().catch(function () { return {}; });
        throw new Error(e.message || "GitHub Release create nahi ho paya.");
      }
      const relData = await relRes.json();
      return {
        largeFile: true,
        size: sizeText,
        releaseEditUrl: relData.html_url ? relData.html_url.replace("/releases/tag/", "/releases/edit/") : "",
        releaseUrl: relData.html_url || ""
      };
    }

    if (onStatus) onStatus("File encode ho rahi hai (" + sizeText + ")...");
    const b64 = await fileToBase64(file);
    const repoPath = "uploads/" + safeTag + "/" + Date.now() + "_" + safeName;

    if (onStatus) onStatus("GitHub repo par direct upload chal raha hai...");
    const uploaded = await upsertRepoFile(repoPath, b64, "Upload " + safeName + " (" + safeTag + ") via RK-Studio");
    return {
      largeFile: false,
      size: sizeText,
      downloadUrl: uploaded.downloadUrl
    };
  }

  async function pushFirebaseConfigToRepo(configJsText) {
    const b64 = textToBase64(configJsText);
    return upsertRepoFile("js/firebase-config.js", b64, "Update live Firebase config from RK-Studio Cloud Hub");
  }

  return {
    loadConfig: loadConfig,
    clearConfig: clearConfig,
    formatBytes: formatBytes,
    verifyAndSetup: verifyAndSetup,
    fetchLatestRelease: fetchLatestRelease,
    uploadReleaseFile: uploadReleaseFile,
    pushFirebaseConfigToRepo: pushFirebaseConfigToRepo
  };
})();