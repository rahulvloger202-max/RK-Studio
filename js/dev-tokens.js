window.RK_MASTER_API = "https://rk-studio-api.onrender.com";

window.RKDevTokens = (function () {
  var API = window.RK_MASTER_API;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg, type) {
    if (window.RKProUI && RKProUI.toast) return RKProUI.toast(msg, type);
    if (window.RKUI && RKUI.toast) return RKUI.toast(msg, type);
  }

  function openModal(opts) {
    if (window.RKProUI && RKProUI.openModal) return RKProUI.openModal(opts);
    if (window.RKUI && RKUI.openModal) return RKUI.openModal(opts);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast(label || "Copied!", "success");
      }).catch(function () {
        toast("Copy manually.", "warn");
      });
    }
  }

  function randomHex(len) {
    var arr = new Uint8Array(len);
    if (window.crypto && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (var i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  async function sha256Full(text) {
    var buf = new TextEncoder().encode(String(text));
    var hash = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  async function loadCloudTokens(uid) {
    if (!window.firebase || !firebase.firestore || !firebase.apps.length) return [];
    var snap = await firebase.firestore().collection("tokens").where("ownerUid", "==", uid).get();
    var list = [];
    snap.forEach(function (doc) {
      var d = doc.data() || {};
      d.id = doc.id;
      list.push(d);
    });
    list.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    return list;
  }

  async function createCloudToken(user, label, scopes) {
    var rawSecret = "rk_pat_" + randomHex(20);
    var tokenHash = await sha256Full(rawSecret);
    var entry = {
      ownerUid: user.uid,
      ownerEmail: user.email || "",
      label: String(label || "Master CLI Token").trim().slice(0, 50),
      prefix: rawSecret.slice(0, 14) + "..." + rawSecret.slice(-4),
      scopes: scopes && scopes.length ? scopes : ["read:catalog", "publish:releases", "write:codebase"],
      revoked: false,
      createdAt: Date.now()
    };
    await firebase.firestore().collection("tokens").doc(tokenHash).set(entry);
    return { id: tokenHash, entry: entry, secret: rawSecret };
  }

  async function revokeCloudToken(tokenHash) {
    await firebase.firestore().collection("tokens").doc(tokenHash).delete();
  }

  function openGenerateModal(user, onDone) {
    var form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<div class="field"><label>Token Name</label><input id="tokLabel" required placeholder="e.g. PrimX-IDE / Termux Upload" /></div>' +
      '<div class="rk-sec-card">' +
        '<strong style="display:block;margin-bottom:10px;">Permissions (Server Enforced)</strong>' +
        '<div class="scope-grid">' +
          '<label class="scope-check"><input type="checkbox" value="read:catalog" checked /> <span>read:catalog (Apps &amp; Repos JSON)</span></label>' +
          '<label class="scope-check"><input type="checkbox" value="publish:releases" checked /> <span>publish:releases (Direct Server APK Upload)</span></label>' +
          '<label class="scope-check"><input type="checkbox" value="write:codebase" checked /> <span>write:codebase (Sync Repositories)</span></label>' +
        "</div>" +
      "</div>" +
      '<button type="submit" class="btn btn-primary btn-full" id="tokCreateSubmit">Generate Live Cloud Token</button>';

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var btn = form.querySelector("#tokCreateSubmit");
      var label = form.querySelector("#tokLabel").value;
      var scopes = Array.from(form.querySelectorAll('input[type="checkbox"]:checked')).map(function (c) { return c.value; });
      btn.disabled = true;
      btn.textContent = "Saving to Cloud...";
      try {
        var created = await createCloudToken(user, label, scopes);
        var reveal = document.createElement("div");
        reveal.className = "form-stack";
        reveal.innerHTML =
          '<div class="rk-sec-card">' +
            '<strong style="display:block;color:#4ade80;margin-bottom:6px;">Real Cloud Token Active!</strong>' +
            '<p style="color:#94a3b8;font-size:0.84rem;margin:0 0 10px;">Ise abhi copy kar lo — server par sirf iska SHA-256 hash save hua hai, dobara nahi dikhega.</p>' +
            '<div class="code-box" style="word-break:break-all;">' + esc(created.secret) + "</div>" +
          "</div>" +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
            '<button type="button" class="btn btn-primary" id="copyNewPatBtn">Copy Token</button>' +
            '<button type="button" class="btn btn-secondary" id="verifyNewPatBtn">Verify on Server</button>' +
          "</div>" +
          '<div id="patVerifyOut" class="code-box hidden" style="margin-top:10px;"></div>';

        openModal({ title: "Live Master PAT Created", content: reveal, small: true });
        reveal.querySelector("#copyNewPatBtn").addEventListener("click", function () {
          copyText(created.secret, "Cloud PAT copied!");
        });
        reveal.querySelector("#verifyNewPatBtn").addEventListener("click", async function () {
          var out = reveal.querySelector("#patVerifyOut");
          out.classList.remove("hidden");
          out.textContent = "Checking with Render Master Server (cold start me ~50s lag sakta hai)...";
          try {
            var r = await fetch(API + "/api/v1/whoami", {
              method: "POST",
              headers: { Authorization: "Bearer " + created.secret }
            });
            var d = await r.json();
            out.textContent = "HTTP " + r.status + "\n" + JSON.stringify(d, null, 2);
            toast(d.ok ? "Token Server Verified!" : "Verification failed", d.ok ? "success" : "danger");
          } catch (e) {
            out.textContent = "Error: " + e.message;
          }
        });
        if (typeof onDone === "function") onDone();
      } catch (err) {
        toast((err && err.message) || "Token create failed.", "danger");
        btn.disabled = false;
        btn.textContent = "Generate Live Cloud Token";
      }
    });

    openModal({ title: "Generate Cloud Access Token", content: form, small: true });
  }

  function renderPanel(container, user, apps, onRefresh) {
    var cliUpload =
      'curl -X POST "' + API + '/api/v1/upload?filename=app.apk" \\\n' +
      '  -H "Authorization: Bearer YOUR_RK_PAT_TOKEN" \\\n' +
      '  --data-binary @/sdcard/Download/app.apk';

    container.innerHTML =
      '<div class="hero-card">' +
        '<div class="row-between" style="margin-bottom:14px;">' +
          '<div><h3>Master API Server (Live on Render)</h3><p style="color:var(--text-muted);font-size:0.86rem;">Ek hi central server jo Direct APK Uploads, Real PAT Verification, Apps aur Repos API handle karta hai.</p></div>' +
        "</div>" +
        '<div class="code-box" style="margin-bottom:12px;">' +
          "GET  " + esc(API) + "/api/v1/health\n" +
          "GET  " + esc(API) + "/api/v1/apps\n" +
          "GET  " + esc(API) + "/api/v1/repos\n" +
          "POST " + esc(API) + "/api/v1/upload?filename=app.apk\n" +
          "POST " + esc(API) + "/api/v1/whoami" +
        "</div>" +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">' +
          '<button type="button" class="btn btn-primary" id="rkMasterHealthBtn">Check Server Status</button>' +
          '<button type="button" class="btn btn-secondary" id="rkOpenBrowserUpBtn">Upload APK from Phone</button>' +
          '<button type="button" class="btn btn-secondary" id="rkOpenReposFromApi">Open Repositories</button>' +
        "</div>" +
        '<div id="rkMasterApiOut" class="code-box hidden" style="max-height:200px;overflow:auto;"></div>' +
      "</div>" +
      '<div class="hero-card">' +
        '<div class="row-between" style="margin-bottom:14px;">' +
          '<div><h3>Cloud Personal Access Tokens (PAT)</h3><p style="color:var(--text-muted);font-size:0.86rem;">Firestore synced tokens — Revoke dabate hi server par access turant band ho jata hai.</p></div>' +
          '<button type="button" class="btn btn-primary" id="genTokBtn">Generate Cloud Token</button>' +
        "</div>" +
        '<div id="rkCloudTokList"><p style="color:#94a3b8;font-size:0.86rem;">Loading cloud tokens...</p></div>' +
      "</div>" +
      '<div class="hero-card">' +
        '<h3 style="margin-top:0;">Termux / PrimX-IDE Direct Push Command</h3>' +
        '<div class="code-box" style="margin-bottom:10px;">' + esc(cliUpload) + "</div>" +
        '<button type="button" class="btn btn-secondary" id="copyCurlUpBtn">Copy Push Command</button>' +
      "</div>";

    container.querySelector("#genTokBtn").addEventListener("click", function () {
      openGenerateModal(user, function () { loadAndPaintTokens(); });
    });

    container.querySelector("#copyCurlUpBtn").addEventListener("click", function () {
      copyText(cliUpload, "CLI upload command copied!");
    });

    container.querySelector("#rkOpenBrowserUpBtn").addEventListener("click", function () {
      if (window.RKMasterHub && RKMasterHub.openUploader) RKMasterHub.openUploader();
    });

    container.querySelector("#rkOpenReposFromApi").addEventListener("click", function () {
      if (window.RKMasterHub && RKMasterHub.openReposHub) RKMasterHub.openReposHub();
    });

    container.querySelector("#rkMasterHealthBtn").addEventListener("click", async function () {
      var out = container.querySelector("#rkMasterApiOut");
      out.classList.remove("hidden");
      out.textContent = "Contacting " + API + " (agar sleep tha toh ~50s lag sakta hai)...";
      try {
        var r = await fetch(API + "/api/v1/health");
        var d = await r.json();
        out.textContent = "HTTP " + r.status + " LIVE\n" + JSON.stringify(d, null, 2);
        toast(d.storageReady ? "Master Server & GitHub Storage Ready!" : "Server Live (GH_TOKEN check karein)", d.storageReady ? "success" : "warn");
      } catch (e) {
        out.textContent = "Error: " + e.message;
        toast("Server connect nahi hua.", "danger");
      }
    });

    async function loadAndPaintTokens() {
      var listEl = container.querySelector("#rkCloudTokList");
      try {
        var tokens = await loadCloudTokens(user.uid);
        if (!tokens.length) {
          listEl.innerHTML = '<div class="rk-sec-card" style="margin:0;"><p style="margin:0;color:#94a3b8;">Abhi koi Cloud Token nahi bana hai. Upar Generate Cloud Token dabao.</p></div>';
          return;
        }
        listEl.innerHTML = tokens.map(function (t) {
          return (
            '<div class="admin-row row-between" style="margin-bottom:10px;padding:14px;">' +
              "<div>" +
                "<strong>" + esc(t.label) + '</strong> <span class="rk-status-pill ok" style="margin-left:6px;">' + esc(t.prefix) + "</span>" +
                '<div style="color:#94a3b8;font-size:0.78rem;margin-top:6px;">Scopes: ' + esc((t.scopes || []).join(", ")) + "</div>" +
              "</div>" +
              '<button type="button" class="btn btn-danger" data-revtok="' + esc(t.id) + '">Revoke</button>' +
            "</div>"
          );
        }).join("");

        listEl.querySelectorAll("[data-revtok]").forEach(function (btn) {
          btn.addEventListener("click", async function () {
            btn.disabled = true;
            btn.textContent = "Revoking...";
            try {
              await revokeCloudToken(btn.getAttribute("data-revtok"));
              toast("Cloud token permanently revoked!", "success");
              loadAndPaintTokens();
            } catch (e) {
              toast("Revoke failed: " + e.message, "danger");
              btn.disabled = false;
              btn.textContent = "Revoke";
            }
          });
        });
      } catch (err) {
        listEl.innerHTML = '<p style="color:#fca5a5;">Tokens load error: ' + esc(err.message) + "</p>";
      }
    }

    loadAndPaintTokens();
  }

  return { renderPanel: renderPanel };
})();
