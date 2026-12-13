window.RKDevTokens = (function () {
  const LS_TOKENS = "rk_studio_dev_tokens_v2";

  function loadAll() {
    try {
      const raw = localStorage.getItem(LS_TOKENS);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveAll(list) {
    try {
      localStorage.setItem(LS_TOKENS, JSON.stringify(list));
    } catch (e) {}
  }

  function randomHex(len) {
    const arr = new Uint8Array(len);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  async function sha256Text(text) {
    if (!window.crypto || !crypto.subtle) return "";
    const buf = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  async function createToken(user, label, scopes) {
    const rawSecret = "rk_pat_" + randomHex(20);
    const digest = await sha256Text(rawSecret);
    const entry = {
      id: "tok_" + Date.now(),
      ownerUid: user.uid,
      label: String(label || "Studio CLI Token").trim().slice(0, 50),
      prefix: rawSecret.slice(0, 14) + "..." + rawSecret.slice(-4),
      sha256: digest.slice(0, 16),
      scopes: scopes && scopes.length ? scopes : ["read:catalog", "publish:releases"],
      createdAt: Date.now()
    };
    const all = loadAll();
    all.unshift(entry);
    saveAll(all);
    return { entry: entry, secret: rawSecret };
  }

  function revokeToken(tokenId) {
    saveAll(loadAll().filter(function (t) { return t.id !== tokenId; }));
  }

  function getLiveEndpoints(apps, user) {
    const cfg = window.RK_CONFIG || {};
    const projectId = cfg.projectId || (cfg.firebase && cfg.firebase.projectId) || "rk-studio-dev";
    const base = "https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(projectId) + "/databases/(default)/documents";
    const sampleApp = (apps || []).find(function (a) { return user && a.authorUid === user.uid; }) || (apps && apps[0]) || { id: "YOUR_APP_ID" };
    return {
      catalogUrl: base + "/apps?pageSize=50",
      appUrl: base + "/apps/" + encodeURIComponent(sampleApp.id),
      sampleId: sampleApp.id
    };
  }

  function openGenerateModal(user, onDone) {
    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<div class="field"><label>Token Name</label><input id="tokLabel" required placeholder="e.g. PrimX-IDE / Termux Uploader" /></div>' +
      '<div class="detail-block"><h4>Permissions (Scopes)</h4>' +
        '<div class="scope-grid">' +
          '<label class="scope-check"><input type="checkbox" value="read:catalog" checked /> <span>read:catalog (Public Apps JSON)</span></label>' +
          '<label class="scope-check"><input type="checkbox" value="publish:releases" checked /> <span>publish:releases (Push APKs &amp; Builds)</span></label>' +
          '<label class="scope-check"><input type="checkbox" value="write:codebase" checked /> <span>write:codebase (Sync Source Files)</span></label>' +
        "</div>" +
      "</div>" +
      '<button type="submit" class="btn btn-primary btn-full">' + RKIcons.get("key") + "<span>Generate Access Token</span></button>";

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const label = form.querySelector("#tokLabel").value;
      const scopes = Array.from(form.querySelectorAll('input[type="checkbox"]:checked')).map(function (c) { return c.value; });
      const created = await createToken(user, label, scopes);

      const reveal = document.createElement("div");
      reveal.className = "form-stack";
      reveal.innerHTML =
        '<div class="hint-box">Ye token abhi copy karke safe rakh lo. Dobara poora secret nahi dikhaya jayega.</div>' +
        '<div class="code-box">' + RKUI.escapeHtml(created.secret) + "</div>" +
        '<button type="button" class="btn btn-primary btn-full" id="copyNewPatBtn">' + RKIcons.get("copy") + "<span>Copy Access Token</span></button>";

      RKUI.openModal({ title: "New RK Studio Dev Token", content: reveal, small: true });
      reveal.querySelector("#copyNewPatBtn").addEventListener("click", function () {
        RKExtras.copyText(created.secret, "Token copied!");
      });
      if (typeof onDone === "function") onDone();
    });

    RKUI.openModal({ title: "Generate Developer Token", content: form, small: true });
  }

  function renderPanel(container, user, apps, onRefresh) {
    const myTokens = loadAll().filter(function (t) { return t.ownerUid === user.uid; });
    const ep = getLiveEndpoints(apps, user);

    const jsSnippet =
      "// Live Auto-Update Checker (Works without Cloudflare)\n" +
      'fetch("' + ep.appUrl + '")\n' +
      "  .then(r => r.json())\n" +
      "  .then(doc => console.log(doc.fields.version.stringValue, doc.fields.downloadUrl.stringValue));";

    const termuxCmd = "bash /sdcard/RK-Studio/rk-upload.sh /sdcard/Download/app.apk";

    container.innerHTML =
      '<div class="hero-card">' +
        '<div class="row-between" style="margin-bottom:14px;">' +
          '<div><h3>Live Cloud REST API (No Cloudflare Needed)</h3><p style="color:var(--text-muted);font-size:0.86rem;">Tumhara live Firestore JSON API abhi chalu hai — seedha Test button dabakar live response dekho.</p></div>' +
          '<button type="button" class="btn btn-primary" id="testLiveApiBtn">' + RKIcons.get("rocket") + "<span>Test Live API</span></button>" +
        "</div>" +
        '<div class="code-box" style="margin-bottom:10px;">GET ' + RKUI.escapeHtml(ep.catalogUrl) + "\nGET " + RKUI.escapeHtml(ep.appUrl) + "</div>" +
        '<div class="action-row" style="margin-top:0;margin-bottom:12px;">' +
          '<button type="button" class="btn btn-secondary" id="copyCatApiBtn">' + RKIcons.get("copy") + "<span>Copy Catalog API</span></button>" +
          '<button type="button" class="btn btn-secondary" id="copyJsApiBtn">' + RKIcons.get("terminal") + "<span>Copy Update Code</span></button>" +
        "</div>" +
        '<div id="liveApiPreview" class="code-box hidden" style="max-height:200px;overflow:auto;"></div>' +
      "</div>" +
      '<div class="hero-card">' +
        '<div class="row-between" style="margin-bottom:12px;">' +
          '<div><h3>Direct Large APK Upload (Termux CLI)</h3><p style="color:var(--text-muted);font-size:0.86rem;">Bina Cloudflare ke phone se badi APK/ZIP (typically 2 GB tak) GitHub Releases par upload karo aur direct link pao:</p></div>' +
        "</div>" +
        '<div class="code-box" style="margin-bottom:10px;">' + RKUI.escapeHtml(termuxCmd) + "</div>" +
        '<button type="button" class="btn btn-secondary" id="copyUploadCliBtn">' + RKIcons.get("copy") + "<span>Copy Upload Command</span></button>" +
      "</div>" +
      '<div class="hero-card">' +
        '<div class="row-between" style="margin-bottom:14px;">' +
          '<div><h3>Personal Access Tokens (PAT)</h3><p style="color:var(--text-muted);font-size:0.86rem;">Apne CLI aur developer integrations ke liye SHA-256 fingerprinted tokens manage karein.</p></div>' +
          '<button type="button" class="btn btn-primary" id="genTokBtn">' + RKIcons.get("key") + "<span>Generate Token</span></button>" +
        "</div>" +
        (myTokens.length
          ? myTokens.map(function (t) {
              return (
                '<div class="admin-row row-between">' +
                  "<div>" +
                    "<strong>" + RKUI.escapeHtml(t.label) + '</strong> <span class="badge badge-version">' + RKUI.escapeHtml(t.prefix) + "</span>" +
                    '<div class="app-specs" style="margin-top:6px;">' +
                      t.scopes.map(function (s) { return '<span class="spec-pill">' + RKUI.escapeHtml(s) + "</span>"; }).join("") +
                    "</div>" +
                  "</div>" +
                  '<button type="button" class="btn btn-danger" data-revtok="' + RKUI.escapeHtml(t.id) + '">Revoke</button>' +
                "</div>"
              );
            }).join("")
          : '<div class="hint-box">Abhi koi token nahi bana hai. Upar Generate Token dabao.</div>') +
      "</div>";

    container.querySelector("#genTokBtn").addEventListener("click", function () {
      openGenerateModal(user, onRefresh);
    });
    container.querySelectorAll("[data-revtok]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        revokeToken(btn.getAttribute("data-revtok"));
        RKUI.toast("Token revoked.", "danger");
        if (typeof onRefresh === "function") onRefresh();
      });
    });
    container.querySelector("#copyCatApiBtn").addEventListener("click", function () {
      RKExtras.copyText(ep.catalogUrl, "Live Catalog API copied!");
    });
    container.querySelector("#copyJsApiBtn").addEventListener("click", function () {
      RKExtras.copyText(jsSnippet, "Auto-Update JS code copied!");
    });
    container.querySelector("#copyUploadCliBtn").addEventListener("click", function () {
      RKExtras.copyText(termuxCmd, "Termux upload command copied!");
    });
    container.querySelector("#testLiveApiBtn").addEventListener("click", async function () {
      const out = container.querySelector("#liveApiPreview");
      out.classList.remove("hidden");
      out.textContent = "Fetching live data from Google Firestore API...";
      try {
        const res = await fetch(ep.catalogUrl);
        const data = await res.json();
        const count = Array.isArray(data.documents) ? data.documents.length : 0;
        out.textContent = "HTTP " + res.status + " OK | Live Apps in Cloud: " + count + "\n\n" + JSON.stringify(data, null, 2).slice(0, 1500);
        RKUI.toast("Live API working (" + count + " apps)!", "success");
      } catch (e) {
        out.textContent = "Error: " + e.message;
        RKUI.toast("API check failed.", "danger");
      }
    });
  }

  return { renderPanel: renderPanel };
})();
