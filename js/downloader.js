window.RKDownloader = (function () {
  "use strict";

  const HIST_KEY = "rk_fdroid_dl_hist_v1";
  const MAX_STREAM_BYTES = 35 * 1024 * 1024;
  const active = new Map();
  let history = loadHistory();

  function loadHistory() {
    try {
      const raw = localStorage.getItem(HIST_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveHistory() {
    try { localStorage.setItem(HIST_KEY, JSON.stringify(history.slice(0, 40))); } catch (e) {}
  }

  function addToHistory(item, status, note) {
    history = history.filter(function (x) { return x.url !== item.url; });
    history.unshift({
      id: item.id,
      name: item.name,
      version: item.version || "",
      fileName: item.fileName,
      url: item.url,
      type: item.type || "FILE",
      sizeText: item.sizeText || "",
      sha256: item.sha256 || "",
      status: status,
      note: note || "",
      date: new Date().toISOString()
    });
    saveHistory();
  }

  function inferFileName(url, fallbackName, extHint) {
    try {
      const clean = String(url || "").split("?")[0].split("#")[0];
      const seg = clean.split("/").pop();
      if (seg && seg.indexOf(".") !== -1) return decodeURIComponent(seg);
    } catch (e) {}
    const safe = String(fallbackName || "rk-download").replace(/[^a-zA-Z0-9._-]+/g, "_");
    const ext = String(extHint || "bin").toLowerCase().replace(/^\./, "");
    return safe + "." + ext;
  }

  function triggerBlobSave(blob, fileName) {
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = fileName;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
      URL.revokeObjectURL(objUrl);
    }, 3000);
  }

  function triggerHiddenNative(url) {
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    iframe.setAttribute("aria-hidden", "true");
    iframe.src = url;
    document.body.appendChild(iframe);
    setTimeout(function () { iframe.remove(); }, 45000);
  }

  function updateBadges() {
    const count = active.size;
    const dot = document.getElementById("headerDlDot");
    const tabBadge = document.getElementById("tabCountDl");
    if (dot) {
      dot.textContent = String(count);
      dot.classList.toggle("hidden", count === 0);
    }
    if (tabBadge) {
      tabBadge.textContent = String(count || history.length);
      tabBadge.classList.toggle("hidden", count === 0 && history.length === 0);
    }
  }

  function render() {
    updateBadges();
    const activeWrap = document.getElementById("dlActiveWrap");
    const histWrap = document.getElementById("dlHistoryWrap");
    if (!activeWrap || !histWrap) return;

    const actArr = Array.from(active.values());
    if (actArr.length) {
      activeWrap.innerHTML = actArr.map(function (d) {
        const pct = d.total > 0 ? Math.min(100, Math.round((d.loaded / d.total) * 100)) : 0;
        const barCls = d.total > 0 ? "dl-prog-fill" : "dl-prog-fill indet";
        const barStyle = d.total > 0 ? (' style="width:' + pct + '%"') : "";
        const metaLeft = d.total > 0
          ? (RKUI.formatBytes(d.loaded) + " / " + RKUI.formatBytes(d.total) + " (" + pct + "%)")
          : (d.loaded > 0 ? (RKUI.formatBytes(d.loaded) + " downloaded...") : d.statusText);
        return (
          '<article class="dl-card active">' +
            '<div class="dl-head">' +
              '<div><strong>' + RKUI.escapeHtml(d.name) + '</strong> <span class="pill-badge cobalt">' + RKUI.escapeHtml(d.version || d.type) + "</span></div>" +
              '<button type="button" class="btn btn-danger btn-sm" data-dl-cancel="' + RKUI.escapeHtml(d.id) + '">Cancel</button>' +
            "</div>" +
            '<div class="dl-prog-track"><div class="' + barCls + '"' + barStyle + "></div></div>" +
            '<div class="dl-meta"><span>' + RKUI.escapeHtml(metaLeft) + "</span><span>" + RKUI.escapeHtml(d.fileName) + "</span></div>" +
          "</article>"
        );
      }).join("");

      activeWrap.querySelectorAll("[data-dl-cancel]").forEach(function (b) {
        b.addEventListener("click", function () { cancel(b.getAttribute("data-dl-cancel")); });
      });
    } else {
      activeWrap.innerHTML = "";
    }

    if (!history.length && !actArr.length) {
      histWrap.innerHTML = '<div class="empty-box">No downloads yet. Tap Download on any App, Tool, or Maven package to track it here.</div>';
      return;
    }

    histWrap.innerHTML = history.map(function (h, idx) {
      const okBadge = h.status === "completed" ? "ok" : (h.status === "native" ? "cobalt" : "orange");
      const label = h.status === "completed" ? "Saved" : (h.status === "native" ? "Background" : "Cancelled");
      return (
        '<article class="dl-card">' +
          '<div class="dl-head">' +
            '<div style="min-width:0;flex:1;">' +
              '<div class="badge-row" style="margin-top:0;margin-bottom:4px;">' +
                '<span class="pill-badge ' + okBadge + '">' + label + "</span>" +
                '<span class="pill-badge">' + RKUI.escapeHtml(h.type || "FILE") + "</span>" +
                (h.sizeText ? '<span class="pill-badge orange">' + RKUI.escapeHtml(h.sizeText) + "</span>" : "") +
              "</div>" +
              '<strong>' + RKUI.escapeHtml(h.name) + (h.version ? (" " + RKUI.escapeHtml(h.version)) : "") + "</strong>" +
              '<div class="card-sub">' + RKUI.escapeHtml(h.note || h.fileName) + " • " + RKUI.escapeHtml(RKUI.formatDate(h.date)) + "</div>" +
            "</div>" +
            '<div class="card-actions">' +
              '<button type="button" class="btn btn-primary btn-sm" data-dl-again="' + idx + '">' + RKIcons.get("download") + "<span>Again</span></button>" +
              '<button type="button" class="btn btn-secondary btn-sm" data-dl-curl="' + idx + '">' + RKIcons.get("terminal") + "</button>" +
            "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("");

    histWrap.querySelectorAll("[data-dl-again]").forEach(function (b) {
      b.addEventListener("click", function () {
        const h = history[Number(b.getAttribute("data-dl-again"))];
        if (h) start({ name: h.name, version: h.version, url: h.url, fileName: h.fileName, type: h.type, sizeText: h.sizeText, sha256: h.sha256 });
      });
    });

    histWrap.querySelectorAll("[data-dl-curl]").forEach(function (b) {
      b.addEventListener("click", function () {
        const h = history[Number(b.getAttribute("data-dl-curl"))];
        if (h) RKUI.copyText('curl -fSL -o "' + h.fileName + '" "' + h.url + '"', "Termux cURL copied");
      });
    });
  }

  function cancel(id) {
    const job = active.get(id);
    if (!job) return;
    if (job.controller) job.controller.abort();
    active.delete(id);
    addToHistory(job, "cancelled", "Cancelled by user");
    render();
    RKUI.toast("Download cancelled", "warn");
  }

  async function start(opts) {
    const cleanUrl = RKUI.safeUrl(opts && opts.url);
    if (!cleanUrl) {
      RKUI.toast("Valid download URL nahi mila", "danger");
      return;
    }

    const id = "dl_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    const fileName = opts.fileName || inferFileName(cleanUrl, opts.name, opts.type);
    const controller = new AbortController();
    const job = {
      id: id,
      name: opts.name || fileName,
      version: opts.version || "",
      url: cleanUrl,
      fileName: fileName,
      type: opts.type || "FILE",
      sizeText: opts.sizeText || "",
      sha256: opts.sha256 || "",
      loaded: 0,
      total: 0,
      statusText: "Connecting in background...",
      controller: controller
    };

    active.set(id, job);
    render();
    RKUI.toast("Downloading " + job.name + " in background...", "ok");

    try {
      const res = await fetch(cleanUrl, { mode: "cors", signal: controller.signal });
      if (!res.ok) throw new Error("HTTP " + res.status);

      const contentLen = Number(res.headers.get("content-length") || 0);
      if (contentLen > MAX_STREAM_BYTES) {
        controller.abort();
        active.delete(id);
        triggerHiddenNative(cleanUrl);
        addToHistory(job, "native", "Large file handed to Android Download Manager (check notification bar)");
        render();
        RKUI.toast("Background download started — check notification bar", "ok");
        return;
      }

      job.total = contentLen;
      if (res.body && res.body.getReader) {
        const reader = res.body.getReader();
        const chunks = [];
        let lastPaint = 0;
        while (true) {
          const step = await reader.read();
          if (step.done) break;
          chunks.push(step.value);
          job.loaded += step.value.byteLength;
          const now = Date.now();
          if (now - lastPaint > 120) {
            lastPaint = now;
            render();
          }
        }
        const blob = new Blob(chunks);
        job.sizeText = job.sizeText || RKUI.formatBytes(blob.size);
        active.delete(id);
        triggerBlobSave(blob, fileName);
        addToHistory(job, "completed", "Saved (" + RKUI.formatBytes(blob.size) + ")");
        render();
        RKUI.toast(job.name + " saved!", "ok");
      } else {
        const blob = await res.blob();
        job.sizeText = job.sizeText || RKUI.formatBytes(blob.size);
        active.delete(id);
        triggerBlobSave(blob, fileName);
        addToHistory(job, "completed", "Saved (" + RKUI.formatBytes(blob.size) + ")");
        render();
        RKUI.toast(job.name + " saved!", "ok");
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
      active.delete(id);
      triggerHiddenNative(cleanUrl);
      addToHistory(job, "native", "Started silently via phone downloader (no white tab)");
      render();
      RKUI.toast("Background download started — notification bar dekhein", "ok");
    }
  }

  function clearHistory() {
    history = [];
    saveHistory();
    render();
    RKUI.toast("Download history cleared", "warn");
  }

  function wire() {
    const clr = document.getElementById("dlClearHistBtn");
    if (clr) clr.addEventListener("click", clearHistory);
    render();
  }

  return { wire: wire, start: start, cancel: cancel, render: render, clearHistory: clearHistory };
})();