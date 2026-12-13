window.RKCloudHub = (function () {
  const LS_AI_KEY = "rk_studio_gemini_key_v1";

  function getAiKey() {
    return localStorage.getItem(LS_AI_KEY) || "";
  }

  function saveAiKey(key) {
    const clean = String(key || "").trim();
    if (clean) localStorage.setItem(LS_AI_KEY, clean);
    else localStorage.removeItem(LS_AI_KEY);
  }

  function parseFirebaseSnippet(rawText) {
    const text = String(rawText || "");
    const keys = ["apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"];
    const out = {};
    keys.forEach(function (k) {
      const rx = new RegExp('["\']?' + k + '["\']?\\s*:\\s*["\']([^"\']+)["\']', "i");
      const m = text.match(rx);
      if (m && m[1]) out[k] = m[1].trim();
    });
    return out;
  }

  function buildConfigFileText(adminEmail, fb, edgeWorkerUrl) {
    return (
      "window.RK_CONFIG = {\n" +
      '  adminEmail: "' + String(adminEmail || "admin@rkstudio.dev").replace(/"/g, "") + '",\n' +
      '  edgeWorkerUrl: "' + String(edgeWorkerUrl || "").replace(/"/g, "") + '",\n\n' +
      "  firebase: {\n" +
      '    apiKey: "' + (fb.apiKey || "PASTE_YOUR_API_KEY") + '",\n' +
      '    authDomain: "' + (fb.authDomain || "PASTE_YOUR_AUTH_DOMAIN") + '",\n' +
      '    projectId: "' + (fb.projectId || "PASTE_YOUR_PROJECT_ID") + '",\n' +
      '    storageBucket: "' + (fb.storageBucket || "PASTE_YOUR_STORAGE_BUCKET") + '",\n' +
      '    messagingSenderId: "' + (fb.messagingSenderId || "PASTE_YOUR_SENDER_ID") + '",\n' +
      '    appId: "' + (fb.appId || "PASTE_YOUR_APP_ID") + '"\n' +
      "  }\n" +
      "};\n"
    );
  }

  function buildFirestoreRulesText(adminEmail) {
    const email = String(adminEmail || "YOUR_ADMIN_EMAIL").replace(/"/g, "");
    return (
      "rules_version = '2';\n" +
      "service cloud.firestore {\n" +
      "  match /databases/{database}/documents {\n" +
      "    function isAdmin() {\n" +
      '      return request.auth != null && request.auth.token.email == "' + email + '";\n' +
      "    }\n" +
      "    match /meta/settings {\n" +
      "      allow read: if true;\n" +
      "      allow write: if isAdmin();\n" +
      "    }\n" +
      "    match /apps/{appId} {\n" +
      '      allow read: if resource.data.status == "approved"\n' +
      "        || isAdmin()\n" +
      "        || (request.auth != null && request.auth.uid == resource.data.authorUid);\n" +
      "      allow create: if request.auth != null\n" +
      "        && request.resource.data.authorUid == request.auth.uid;\n" +
      "      allow update: if isAdmin()\n" +
      "        || (request.auth != null && request.auth.uid == resource.data.authorUid)\n" +
      "        || request.resource.data.diff(resource.data).affectedKeys()\n" +
      '            .hasOnly(["downloads", "stars", "comments", "issues", "reports"]);\n' +
      "      allow delete: if isAdmin()\n" +
      "        || (request.auth != null && request.auth.uid == resource.data.authorUid);\n" +
      "    }\n" +
      "  }\n" +
      "}\n"
    );
  }

  function downloadTextFile(filename, text) {
    const blob = new Blob([text], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  async function generateAiCopy(appName, category, fileType) {
    const key = getAiKey();
    if (!key) throw new Error("Pehle Admin Infrastructure mein free Gemini API key save karo.");
    const prompt =
      "Write a crisp 2-sentence app store description and a 1-sentence changelog for a developer tool named '" +
      appName + "' in category '" + category + "' (" + fileType + "). " +
      'Respond ONLY as JSON: {"description":"...","changelog":"..."}';

    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(key),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      }
    );
    if (!res.ok) throw new Error("Gemini API error (" + res.status + ").");
    const data = await res.json();
    const text = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0].text) || "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("AI response parse nahi hua.");
    return JSON.parse(jsonMatch[0]);
  }

  function open(onRefresh) {
    let activeTab = "edge";
    const wrap = document.createElement("div");
    wrap.className = "form-stack";

    function render() {
      const cfg = RKDB.getActiveConfig();
      const ghCfg = RKGithub.loadConfig();
      const aiKey = getAiKey();
      const isCloud = RKDB.isCloudMode();
      const edgeOk = RKEdge.isEnabled();

      wrap.innerHTML =
        '<div class="hub-tabs">' +
          '<button type="button" class="hub-tab ' + (activeTab === "edge" ? "active" : "") + '" data-tab="edge">' + RKIcons.get("lock") + "<span>Edge Proxy</span></button>" +
          '<button type="button" class="hub-tab ' + (activeTab === "firebase" ? "active" : "") + '" data-tab="firebase">' + RKIcons.get("cloud") + "<span>Firebase</span></button>" +
          '<button type="button" class="hub-tab ' + (activeTab === "keys" ? "active" : "") + '" data-tab="keys">' + RKIcons.get("key") + "<span>Free Stack</span></button>" +
        "</div>" +
        '<div id="hubTabBody" class="form-stack"></div>';

      wrap.querySelectorAll(".hub-tab").forEach(function (btn) {
        btn.addEventListener("click", function () {
          activeTab = btn.getAttribute("data-tab");
          render();
        });
      });

      const body = wrap.querySelector("#hubTabBody");

      if (activeTab === "edge") {
        body.innerHTML =
          '<div class="switch-bar">' +
            '<div><span class="status-dot ' + (edgeOk ? "online" : "offline") + '"></span><strong>' +
              (edgeOk ? "Invisible Edge Proxy Active" : "Edge Proxy Not Linked Yet") +
            "</strong>" +
            '<p style="color:var(--text-muted);font-size:0.84rem;margin-top:4px;">worker/worker.js ko free Cloudflare Workers par deploy karke uska URL yahan dalo. Users ko kabhi GitHub nahi dikhega aur 95 MB tak direct APK upload chalega.</p></div>' +
          "</div>" +
          '<div class="field"><label>Cloudflare Worker URL (Invisible API Gateway)</label>' +
            '<input type="url" id="hubEdgeUrl" value="' + RKUI.escapeHtml(cfg.edgeWorkerUrl || "") + '" placeholder="https://rk-studio-api.yourname.workers.dev" />' +
          "</div>" +
          '<div class="detail-block"><h4>Worker Secrets (Cloudflare Dashboard -&gt; Settings -&gt; Variables)</h4>' +
            '<div class="code-box">GH_TOKEN = your_github_pat_with_repo_scope\nGH_OWNER = rahulvloger202-max\nGH_REPO  = RK-Studio\nFIREBASE_PROJECT_ID = your_firebase_project_id</div>' +
          "</div>" +
          '<div class="action-row" style="margin-top:0;">' +
            '<button type="button" class="btn btn-primary" id="testSaveEdgeBtn">' + RKIcons.get("check") + "<span>Verify &amp; Save Edge URL</span></button>" +
            '<a class="btn btn-secondary" href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">' + RKIcons.get("link") + "<span>Open Cloudflare</span></a>" +
          "</div>";

        body.querySelector("#testSaveEdgeBtn").addEventListener("click", async function () {
          const url = body.querySelector("#hubEdgeUrl").value.trim();
          if (!url) {
            RKDB.saveLiveFirebaseConfig(cfg.adminEmail, cfg.firebase, "");
            RKUI.toast("Edge URL cleared.");
            render();
            return;
          }
          try {
            await RKEdge.checkHealth(url);
            RKDB.saveLiveFirebaseConfig(cfg.adminEmail, cfg.firebase, url);
            RKUI.toast("Invisible Edge Engine LIVE & Verified!", "success");
            if (typeof onRefresh === "function") await onRefresh();
            render();
          } catch (err) {
            RKDB.saveLiveFirebaseConfig(cfg.adminEmail, cfg.firebase, url);
            RKUI.toast("Saved locally (Health check note: " + err.message + ")");
            render();
          }
        });
      } else if (activeTab === "firebase") {
        const snippetSample = cfg.firebase && cfg.firebase.apiKey && cfg.firebase.apiKey !== "PASTE_YOUR_API_KEY"
          ? JSON.stringify(cfg.firebase, null, 2)
          : "";

        body.innerHTML =
          '<div class="switch-bar">' +
            '<div><span class="status-dot ' + (isCloud ? "online" : "offline") + '"></span><strong>' +
              (isCloud ? "Real Firebase Connected" : "Local Mode (Paste Config to Go Live)") +
            "</strong></div>" +
          "</div>" +
          '<div class="action-row" style="margin-top:0;">' +
            '<a class="btn btn-secondary" href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer">' + RKIcons.get("link") + "<span>Firebase Console</span></a>" +
            '<button type="button" class="btn btn-secondary" id="copyRulesBtn">' + RKIcons.get("copy") + "<span>Copy Firestore Rules</span></button>" +
          "</div>" +
          '<div class="field"><label>Admin Gmail</label>' +
            '<input type="email" id="hubAdminEmail" value="' + RKUI.escapeHtml(cfg.adminEmail || "") + '" placeholder="yourname@gmail.com" />' +
          "</div>" +
          '<div class="field"><label>Paste Firebase Web Config</label>' +
            '<textarea id="hubFbSnippet" style="min-height:120px;font-family:monospace;" placeholder=\'const firebaseConfig = { apiKey: "...", projectId: "..." };\'>' + RKUI.escapeHtml(snippetSample) + "</textarea>" +
          "</div>" +
          '<div class="action-row" style="margin-top:0;">' +
            '<button type="button" class="btn btn-primary" id="saveFbLiveBtn">' + RKIcons.get("rocket") + "<span>Connect Live</span></button>" +
            '<button type="button" class="btn btn-secondary" id="dlConfigFileBtn">' + RKIcons.get("download") + "<span>Export firebase-config.js</span></button>" +
            (ghCfg.connected ? '<button type="button" class="btn btn-success" id="pushFbToGhBtn">' + RKIcons.get("upload") + "<span>Push Config</span></button>" : "") +
            '<button type="button" class="btn btn-danger" id="resetFbBtn">Reset</button>' +
          "</div>";

        body.querySelector("#copyRulesBtn").addEventListener("click", async function () {
          const rules = buildFirestoreRulesText(body.querySelector("#hubAdminEmail").value.trim() || "YOUR_ADMIN_EMAIL");
          try {
            await navigator.clipboard.writeText(rules);
            RKUI.toast("Firestore Security Rules copied!", "success");
          } catch (e) {
            RKUI.openModal({ title: "Firestore Rules", content: '<pre class="code-box">' + RKUI.escapeHtml(rules) + "</pre>" });
          }
        });

        function extractCfg() {
          const email = body.querySelector("#hubAdminEmail").value.trim();
          const parsed = parseFirebaseSnippet(body.querySelector("#hubFbSnippet").value);
          if (!parsed.apiKey || !parsed.projectId) throw new Error("Config mein apiKey aur projectId hona chahiye.");
          return { adminEmail: email || "admin@rkstudio.dev", firebase: parsed, edgeWorkerUrl: cfg.edgeWorkerUrl || "" };
        }

        body.querySelector("#saveFbLiveBtn").addEventListener("click", function () {
          try {
            const d = extractCfg();
            RKDB.saveLiveFirebaseConfig(d.adminEmail, d.firebase, d.edgeWorkerUrl);
            RKUI.toast("Firebase Live saved! Reloading...", "success");
            setTimeout(function () { window.location.reload(); }, 800);
          } catch (err) {
            RKUI.toast(err.message, "danger");
          }
        });

        body.querySelector("#dlConfigFileBtn").addEventListener("click", function () {
          try {
            const d = extractCfg();
            downloadTextFile("firebase-config.js", buildConfigFileText(d.adminEmail, d.firebase, d.edgeWorkerUrl));
            RKUI.toast("firebase-config.js downloaded!", "success");
          } catch (err) {
            RKUI.toast(err.message, "danger");
          }
        });

        const pushBtn = body.querySelector("#pushFbToGhBtn");
        if (pushBtn) {
          pushBtn.addEventListener("click", async function () {
            try {
              const d = extractCfg();
              pushBtn.disabled = true;
              await RKGithub.pushFirebaseConfigToRepo(buildConfigFileText(d.adminEmail, d.firebase, d.edgeWorkerUrl));
              RKDB.saveLiveFirebaseConfig(d.adminEmail, d.firebase, d.edgeWorkerUrl);
              RKUI.toast("Live config pushed to repo!", "success");
              setTimeout(function () { window.location.reload(); }, 900);
            } catch (err) {
              pushBtn.disabled = false;
              RKUI.toast(err.message, "danger");
            }
          });
        }

        body.querySelector("#resetFbBtn").addEventListener("click", function () {
          RKDB.clearLiveFirebaseConfig();
          RKUI.toast("Overrides cleared.");
          setTimeout(function () { window.location.reload(); }, 700);
        });
      } else {
        body.innerHTML =
          '<div class="detail-block">' +
            "<h4>Admin Direct GitHub Fallback (Optional)</h4>" +
            '<div class="field" style="margin-bottom:10px;"><label>GitHub PAT (ghp_...)</label><input type="password" id="hubGhToken" value="' + RKUI.escapeHtml(ghCfg.token || "") + '" placeholder="Optional if Edge Proxy is active" /></div>' +
            '<div class="field" style="margin-bottom:10px;"><label>Repo Name</label><input type="text" id="hubGhRepo" value="' + RKUI.escapeHtml(ghCfg.repo || "RK-Studio") + '" /></div>' +
            '<div class="action-row" style="margin-top:0;">' +
              '<button type="button" class="btn btn-success" id="verifyGhBtn">Connect Repo</button>' +
              '<a class="btn btn-secondary" href="https://github.com/settings/tokens/new?scopes=repo&description=RK-Studio-Master" target="_blank" rel="noopener noreferrer">Get Token</a>' +
            "</div>" +
          "</div>" +
          '<div class="detail-block">' +
            "<h4>Free Gemini API Key (AI Auto-Write in Studio)</h4>" +
            '<div class="field" style="margin-bottom:10px;"><label>API Key</label><input type="password" id="hubAiKey" value="' + RKUI.escapeHtml(aiKey) + '" placeholder="AIzaSy..." /></div>' +
            '<div class="action-row" style="margin-top:0;">' +
              '<button type="button" class="btn btn-primary" id="saveAiKeyBtn">Save Key</button>' +
              '<a class="btn btn-secondary" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Get Free Key</a>' +
            "</div>" +
          "</div>";

        body.querySelector("#verifyGhBtn").addEventListener("click", async function () {
          try {
            const res = await RKGithub.verifyAndSetup(body.querySelector("#hubGhToken").value, body.querySelector("#hubGhRepo").value);
            RKUI.toast("Connected: " + res.owner + "/" + res.repo, "success");
            if (typeof onRefresh === "function") await onRefresh();
            render();
          } catch (err) {
            RKUI.toast(err.message, "danger");
          }
        });

        body.querySelector("#saveAiKeyBtn").addEventListener("click", function () {
          saveAiKey(body.querySelector("#hubAiKey").value);
          RKUI.toast("AI Key saved!", "success");
          render();
        });
      }
    }

    render();
    RKUI.openModal({ title: "RK Studio Dev — Admin & Cloud", content: wrap });
  }

  return { open: open, getAiKey: getAiKey, generateAiCopy: generateAiCopy };
})();