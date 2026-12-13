window.RKEdge = (function () {
  const CHUNK_SIZE = 20 * 1024 * 1024;

  function getWorkerBase() {
    const cfg = window.RKDB ? RKDB.getActiveConfig() : (window.RK_CONFIG || {});
    return String((cfg && cfg.edgeWorkerUrl) || "").trim().replace(/\/+$/, "");
  }

  function isEnabled() {
    return /^https?:\/\/.+/i.test(getWorkerBase());
  }

  async function initSpace() {
    if (!isEnabled() || !window.RKDB) return false;
    try {
      const token = await RKDB.getIdToken();
      if (!token) return false;
      const res = await fetch(getWorkerBase() + "/api/space/init", {
        method: "POST",
        headers: { Authorization: "Bearer " + token }
      });
      return res.ok;
    } catch (e) {
      return false;
    }
  }

  async function checkHealth(customUrl) {
    const base = String(customUrl || getWorkerBase()).trim().replace(/\/+$/, "");
    if (!/^https?:\/\/.+/i.test(base)) throw new Error("Valid Edge Worker URL enter karo.");
    const res = await fetch(base + "/api/health");
    if (!res.ok) throw new Error("Edge Engine respond nahi kar raha (" + res.status + ").");
    return await res.json();
  }

  function sendChunkXhr(endpoint, token, headers, blob, onPct) {
    return new Promise(function (resolve, reject) {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", endpoint, true);
      xhr.setRequestHeader("Authorization", "Bearer " + token);
      Object.keys(headers).forEach(function (k) { xhr.setRequestHeader(k, headers[k]); });

      xhr.upload.onprogress = function (ev) {
        if (ev.lengthComputable && typeof onPct === "function") {
          onPct(ev.loaded / ev.total);
        }
      };

      xhr.onload = function () {
        try {
          const data = JSON.parse(xhr.responseText || "{}");
          if (xhr.status >= 200 && xhr.status < 300 && data.ok) resolve(data);
          else reject(new Error(data.error || "Upload failed (" + xhr.status + ")"));
        } catch (e) {
          reject(new Error("Invalid server response (" + xhr.status + ")"));
        }
      };
      xhr.onerror = function () { reject(new Error("Network error during upload.")); };
      xhr.send(blob);
    });
  }

  async function uploadFile(file, meta, onProgress) {
    if (!isEnabled()) throw new Error("Invisible Edge Engine configured nahi hai.");
    const token = await RKDB.getIdToken();
    if (!token) throw new Error("Cloud account se Sign In karo direct upload ke liye.");

    const base = getWorkerBase();
    const commonHeaders = {
      "X-RK-Filename": encodeURIComponent(file.name || "package.bin"),
      "X-RK-Filetype": (meta && meta.fileType) || "BIN",
      "X-RK-Version": (meta && meta.version) || "v1.0",
      "X-RK-AppName": encodeURIComponent((meta && meta.appName) || "App")
    };

    if (file.size <= CHUNK_SIZE) {
      return sendChunkXhr(base + "/api/upload", token, commonHeaders, file, function (ratio) {
        if (typeof onProgress === "function") onProgress(Math.min(99, Math.round(ratio * 100)), "Uploading...");
      });
    }

    // Auto multi-part chunked upload for large files (20 MB per chunk)
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    const uploadId = "u" + Date.now().toString(36);
    const partIds = [];

    for (let i = 0; i < totalChunks; i++) {
      const start = i * CHUNK_SIZE;
      const end = Math.min(file.size, start + CHUNK_SIZE);
      const slice = file.slice(start, end);
      const res = await sendChunkXhr(
        base + "/api/upload-chunk",
        token,
        Object.assign({}, commonHeaders, {
          "X-RK-UploadId": uploadId,
          "X-RK-ChunkIndex": String(i),
          "X-RK-ChunkTotal": String(totalChunks)
        }),
        slice,
        function (ratio) {
          const pct = Math.min(98, Math.round(((i + ratio) / totalChunks) * 100));
          if (typeof onProgress === "function") {
            onProgress(pct, "Uploading part " + (i + 1) + " / " + totalChunks + " (" + pct + "%)");
          }
        }
      );
      partIds.push(res.assetId);
    }

    if (typeof onProgress === "function") onProgress(99, "Finalizing large package...");
    const finRes = await fetch(base + "/api/upload-finalize", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        filename: file.name || "package.apk",
        totalSize: file.size,
        sha256: (meta && meta.sha256) || "",
        partIds: partIds
      })
    });
    const finData = await finRes.json();
    if (!finRes.ok || !finData.ok) throw new Error(finData.error || "Finalize failed.");
    if (typeof onProgress === "function") onProgress(100, "Large package ready!");
    return finData;
  }

  function getUpdateApiUrl(appId) {
    const base = getWorkerBase();
    return base ? (base + "/api/update/" + encodeURIComponent(appId) + ".json") : "";
  }

  function getCliInstallCommand(app) {
    const base = getWorkerBase();
    if (base && app && app.id) return "curl -fsSL " + base + "/run/" + encodeURIComponent(app.id) + " | bash";
    const dl = RKUI.safeUrl(app && app.downloadUrl);
    return dl ? 'curl -fsSL "' + dl + '" | bash' : "";
  }

  return {
    getWorkerBase: getWorkerBase,
    isEnabled: isEnabled,
    initSpace: initSpace,
    checkHealth: checkHealth,
    uploadFile: uploadFile,
    getUpdateApiUrl: getUpdateApiUrl,
    getCliInstallCommand: getCliInstallCommand
  };
})();