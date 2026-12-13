window.RKDevTokens = (function () {
  const LS_TOKENS = "rk_studio_dev_tokens_v1";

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
    } catch (e) { /* ignore */ }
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

  function createToken(user, label, scopes) {
    const rawSecret = "rk_pat_" + randomHex(20);
    const entry = {
      id: "tok_" + Date.now(),
      ownerUid: user.uid,
      label: String(label || "Studio CLI Token").trim().slice(0, 50),
      prefix: rawSecret.slice(0, 14) + "..." + rawSecret.slice(-4),
      scopes: scopes && scopes.length ? scopes : ["read:catalog", "publish:releases"],
      createdAt: Date.now()
    };
    const all = loadAll();
    all.unshift(entry);
    saveAll(all);
    return { entry: entry, secret: rawSecret };
  }

  function revokeToken(tokenId) {
    const next = loadAll().filter(function (t) { return t.id !== tokenId; });
    saveAll(next);
  }

  function openGenerateModal(user, onDone) {
    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<div class="field"><label>Token Name</label><input id="tokLabel" required placeholder="e.g. PrimX-IDE CI / Termux Deploy" /></div>' +
      '<div class="detail-block"><h4>Permissions (Scopes)</h4>' +
        '<div class="scope-grid">' +
          '<label class="scope-check"><input type="checkbox" value="read:catalog" checked /> <span>read:catalog (Apps &amp; Updates JSON)</span></label>' +
          '<label class="scope-check"><input type="checkbox" value="publish:releases" checked /> <span>publish:releases (Upload APKs / Tools)</span></label>' +
          '<label class="scope-check"><input type="checkbox" value="write:codebase" checked /> <span>write:codebase (Push Source Files)</span></label>' +
          '<label class="scope-check"><input type="checkbox" value="read:analytics" /> <span>read:analytics (Download Stats)</span></label>' +
        "</div>" +
      "</div>" +
      '<button type="submit" class="btn btn-primary btn-full">' + RKIcons.get("key") + "<span>Generate Personal Access Token</span></button>";

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      const label = form.querySelector("#tokLabel").value;
      const scopes = Array.from(form.querySelectorAll('input[type="checkbox"]:checked')).map(function (c) { return c.value; });
      const created = createToken(user, label, scopes);

      const reveal = document.createElement("div");
      reveal.className = "form-stack";
      reveal.innerHTML =
        '<div class="hint-box">Ye token abhi copy karke safe rakh lo — security ke liye dobara poora secret nahi dikhaya jayega.</div>' +
        '<div class="code-box">' + RKUI.escapeHtml(created.secret) + "</div>" +
        '<div class="action-row" style="margin-top:0;">' +
          '<button type="button" class="btn btn-primary btn-full" id="copyNewPatBtn">' + RKIcons.get("copy") + "<span>Copy Access Token</span></button>" +
        "</div>";

      RKUI.openModal({ title: "New RK Studio Dev Token Ready", content: reveal, small: true });
      reveal.querySelector("#copyNewPatBtn").addEventListener("click", function () {
        RKExtras.copyText(created.secret, "Token copied!");
      });
      if (typeof onDone === "function") onDone();
    });

    RKUI.openModal({ title: "Generate API / PAT Token", content: form, small: true });
  }

  function renderPanel(container, user, apps, onRefresh) {
    const myTokens = loadAll().filter(function (t) { return t.ownerUid === user.uid; });
    const workerBase = (window.RKEdge && RKEdge.getWorkerBase()) || "https://your-worker.workers.dev";
    const sampleApp = apps.find(function (a) { return a.authorUid === user.uid; }) || apps[0] || { id: "primx-ide-official" };
    const updateUrl = workerBase + "/api/update/" + encodeURIComponent(sampleApp.id) + ".json";
    const catalogUrl = workerBase + "/api/catalog";

    const curlSnippet =
      "# 1. Check latest version JSON (Auto-Update API)\n" +
      "curl -sL " + updateUrl + "\n\n" +
      "# 2. Upload APK / Tool via Edge API (Firebase ID Token)\n" +
      'curl -X POST "' + workerBase + '/api/upload" \\\n' +
      '  -H "Authorization: Bearer YOUR_ID_TOKEN" \\\n' +
      '  -H "X-RK-Filename: app-release.apk" \\\n' +
      '  -H "X-RK-Filetype: APK" \\\n' +
      '  -H "X-RK-Version: v1.0" \\\n' +
      '  --data-binary "@app-release.apk"';

    container.innerHTML =
      '<div class="hero-card">' +
        '<div class="row-between" style="margin-bottom:14px;">' +
          '<div><h3>Personal Access Tokens (PAT) &amp; Developer APIs</h3><p style="color:var(--text-muted);font-size:0.86rem;">GitHub PAT ki tarah apni RK Studio Dev API keys generate karein aur apps/tools mein live update &amp; upload API use karein.</p></div>' +
          '<button type="button" class="btn btn-primary" id="genTokBtn">' + RKIcons.get("key") + "<span>Generate New Token</span></button>" +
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
          : '<div class="hint-box">Abhi koi PAT token generate nahi hua hai. Upar "Generate New Token" dabakar 1 second mein banayein.</div>') +
      "</div>" +
      '<div class="hero-card">' +
        '<h3 style="margin-bottom:10px;">Live REST Endpoints &amp; Codebase API</h3>' +
        '<div class="detail-block" style="margin-bottom:12px;"><h4>Public Catalog &amp; Auto-Update Endpoints</h4>' +
          '<div class="code-box" style="margin-bottom:10px;">GET ' + RKUI.escapeHtml(catalogUrl) + "\nGET " + RKUI.escapeHtml(updateUrl) + "</div>" +
          '<div class="action-row" style="margin-top:0;">' +
            '<button type="button" class="btn btn-secondary" id="copyUpdateUrlBtn">' + RKIcons.get("copy") + "<span>Copy Update API</span></button>" +
            '<button type="button" class="btn btn-secondary" id="copyCurlBtn">' + RKIcons.get("terminal") + "<span>Copy cURL Upload Script</span></button>" +
          "</div>" +
        "</div>" +
        '<div class="detail-block"><h4>CLI / Automation Example</h4><div class="code-box">' + RKUI.escapeHtml(curlSnippet) + "</div></div>" +
      "</div>" +
      '<div class="hero-card">' +
        '<h3 style="margin-bottom:10px;">Free Cloud &amp; External API Keys Hub</h3>' +
        '<p style="color:var(--text-muted);font-size:0.86rem;margin-bottom:12px;">Apne free hosting, database, storage token, aur AI keys yahin se 1 tap mein generate kar sakte hain:</p>' +
        '<div class="action-row" style="margin-top:0;">' +
          '<a class="btn btn-secondary" href="https://github.com/settings/tokens/new?scopes=repo&description=RK-Studio-Dev" target="_blank" rel="noopener noreferrer">' + RKIcons.get("github") + "<span>Get GitHub PAT Token</span></a>" +
          '<a class="btn btn-secondary" href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer">' + RKIcons.get("cloud") + "<span>Firebase Free DB &amp; Auth</span></a>" +
          '<a class="btn btn-secondary" href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">' + RKIcons.get("rocket") + "<span>Cloudflare Workers &amp; Pages</span></a>" +
          '<a class="btn btn-secondary" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">' + RKIcons.get("key") + "<span>Free Gemini API Key</span></a>" +
          (user.isAdmin ? '<button type="button" class="btn btn-warn" id="openAdminCloudFromTok">' + RKIcons.get("shield") + "<span>Connect Live Backend</span></button>" : "") +
        "</div>" +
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
    container.querySelector("#copyUpdateUrlBtn").addEventListener("click", function () {
      RKExtras.copyText(updateUrl, "Auto-Update API URL copied!");
    });
    container.querySelector("#copyCurlBtn").addEventListener("click", function () {
      RKExtras.copyText(curlSnippet, "cURL script copied!");
    });
    const admCloudBtn = container.querySelector("#openAdminCloudFromTok");
    if (admCloudBtn) admCloudBtn.addEventListener("click", function () { RKCloudHub.open(onRefresh); });
  }

  return {
    renderPanel: renderPanel
  };
})();