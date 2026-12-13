(function () {
  var cachedApps = null;
  var cacheTime = 0;

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getAuthUser() {
    if (window.firebase && firebase.auth && firebase.apps && firebase.apps.length) {
      return firebase.auth().currentUser;
    }
    return null;
  }

  async function fetchLiveApps(force) {
    var now = Date.now();
    if (!force && cachedApps && (now - cacheTime) < 60000) return cachedApps;
    if (!window.firebase || !firebase.firestore || !firebase.apps.length) return [];
    var snap = await firebase.firestore().collection("apps").get();
    var list = [];
    snap.forEach(function (doc) {
      var d = doc.data() || {};
      d.id = doc.id;
      if (d.status === "approved") list.push(d);
    });
    cachedApps = list;
    cacheTime = now;
    return list;
  }

  function openAccountSecurityModal() {
    var u = getAuthUser();
    if (!u) {
      RKProUI.toast("Pehle Sign In karein.", "warn");
      return;
    }

    var providers = (u.providerData || []).map(function (p) { return p.providerId; });
    var isGoogleOnly = providers.indexOf("google.com") !== -1 && providers.indexOf("password") === -1;
    var created = (u.metadata && u.metadata.creationTime) ? new Date(u.metadata.creationTime).toLocaleDateString() : "Active";

    var wrap = document.createElement("div");
    wrap.className = "form-stack";
    wrap.innerHTML =
      '<div class="rk-sec-card">' +
        '<div class="rk-sec-row" style="margin-bottom:10px;">' +
          '<div><strong style="font-size:1.02rem;">' + esc(u.displayName || "RK Developer") + '</strong><div style="color:#94a3b8;font-size:0.84rem;">' + esc(u.email || "") + "</div></div>" +
          '<span class="rk-status-pill ' + (u.emailVerified ? "ok" : "warn") + '">' + (u.emailVerified ? "Verified" : "Unverified") + "</span>" +
        "</div>" +
        '<div style="color:#94a3b8;font-size:0.78rem;margin-bottom:12px;">Member Since: ' + esc(created) + " • Login: " + esc(isGoogleOnly ? "Google" : "Email & Password") + "</div>" +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
          '<button type="button" class="btn btn-secondary" id="rkCopyUidBtn" style="flex:1;">Copy Dev UID</button>' +
          (!u.emailVerified ? '<button type="button" class="btn btn-warn" id="rkVerifyEmBtn" style="flex:1;">Verify Email</button>' : "") +
        "</div>" +
      "</div>" +
      '<div class="rk-sec-card">' +
        '<strong style="display:block;margin-bottom:10px;">Update Developer Name</strong>' +
        '<form id="rkNameForm" style="display:flex;gap:8px;">' +
          '<input type="text" id="rkNewNameIn" required value="' + esc(u.displayName || "") + '" placeholder="Your developer name" />' +
          '<button type="submit" class="btn btn-primary" style="white-space:nowrap;">Save</button>' +
        "</form>" +
      "</div>" +
      '<div class="rk-sec-card">' +
        '<strong style="display:block;margin-bottom:6px;">Password &amp; Recovery</strong>' +
        '<p style="color:#94a3b8;font-size:0.84rem;margin:0 0 12px;">' +
          (isGoogleOnly
            ? "Aapka account Google se linked hai. Password change ya recovery aapke Google Account se control hoti hai."
            : "Password badalne ya reset karne ke liye apne registered email par official Firebase reset link bhejein.") +
        "</p>" +
        (!isGoogleOnly ? '<button type="button" class="btn btn-secondary btn-full" id="rkSendResetInApp">Send Password Reset Email</button>' : "") +
      "</div>" +
      '<button type="button" class="btn btn-danger btn-full" id="rkProSignOutBtn">Sign Out of Account</button>';

    RKProUI.openModal({ title: "Account & Security Center", content: wrap, small: true });

    wrap.querySelector("#rkCopyUidBtn").addEventListener("click", function () {
      if (navigator.clipboard) navigator.clipboard.writeText(u.uid);
      RKProUI.toast("Developer UID copied!", "success");
    });

    var verBtn = wrap.querySelector("#rkVerifyEmBtn");
    if (verBtn) {
      verBtn.addEventListener("click", async function () {
        verBtn.disabled = true;
        try {
          await u.sendEmailVerification();
          RKProUI.toast("Verification email bhej diya gaya hai! Gmail check karein.", "success");
        } catch (err) {
          RKProUI.toast((err && err.message) || "Failed to send email.", "danger");
        } finally {
          verBtn.disabled = false;
        }
      });
    }

    wrap.querySelector("#rkNameForm").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var nm = wrap.querySelector("#rkNewNameIn").value.trim();
      if (!nm) return;
      try {
        await u.updateProfile({ displayName: nm });
        RKProUI.toast("Profile name updated!", "success");
        setTimeout(function () { location.reload(); }, 600);
      } catch (err) {
        RKProUI.toast((err && err.message) || "Update failed.", "danger");
      }
    });

    var rstBtn = wrap.querySelector("#rkSendResetInApp");
    if (rstBtn) {
      rstBtn.addEventListener("click", async function () {
        rstBtn.disabled = true;
        try {
          await firebase.auth().sendPasswordResetEmail(u.email);
          RKProUI.toast("Password reset link Gmail par bhej diya gaya!", "success");
        } catch (err) {
          RKProUI.toast((err && err.message) || "Could not send reset link.", "danger");
        } finally {
          rstBtn.disabled = false;
        }
      });
    }

    wrap.querySelector("#rkProSignOutBtn").addEventListener("click", async function () {
      var ok = await RKProUI.confirm("Sign Out?", "Kya aap RK Studio Dev se logout karna chahte hain?", "Sign Out", true);
      if (!ok) return;
      await firebase.auth().signOut();
      RKProUI.toast("Signed out.", "info");
    });
  }

  function openQuickInspect(app) {
    var box = document.createElement("div");
    box.className = "form-stack";
    var dlUrl = String(app.downloadUrl || "");
    var sha = String(app.sha256 || "");
    box.innerHTML =
      '<div class="rk-sec-card">' +
        '<div class="rk-sec-row" style="margin-bottom:8px;">' +
          '<strong>' + esc(app.name) + '</strong>' +
          '<span class="rk-status-pill ok">' + esc(app.version || "v1.0") + " • " + esc(app.size || "Tool") + "</span>" +
        "</div>" +
        '<p style="color:#94a3b8;font-size:0.88rem;line-height:1.5;margin:0 0 10px;">' + esc(app.description || "No description.") + "</p>" +
        '<div style="color:#94a3b8;font-size:0.78rem;margin-bottom:12px;">By ' + esc(app.authorName || "Developer") + " • " + esc(app.downloads || 0) + " Installs</div>" +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          (dlUrl ? '<button type="button" class="btn btn-primary" id="rkQuickDlBtn" style="flex:1;">Download Release</button>' : "") +
          (sha ? '<button type="button" class="btn btn-secondary" id="rkQuickShaBtn">Copy SHA-256</button>' : "") +
        "</div>" +
      "</div>" +
      '<div id="rkQuickCodeSlot"></div>';

    RKProUI.openModal({ title: app.name || "Release", content: box });

    var dlBtn = box.querySelector("#rkQuickDlBtn");
    if (dlBtn) {
      dlBtn.addEventListener("click", function () {
        if (window.firebase && firebase.firestore && app.id) {
          firebase.firestore().collection("apps").doc(app.id).update({
            downloads: firebase.firestore.FieldValue.increment(1)
          }).catch(function () {});
        }
        window.open(dlUrl, "_blank", "noopener,noreferrer");
      });
    }

    var shaBtn = box.querySelector("#rkQuickShaBtn");
    if (shaBtn) {
      shaBtn.addEventListener("click", function () {
        if (navigator.clipboard) navigator.clipboard.writeText(sha);
        RKProUI.toast("SHA-256 hash copied!", "success");
      });
    }

    if (window.RKCodebase && typeof RKCodebase.renderViewer === "function") {
      RKCodebase.renderViewer(box.querySelector("#rkQuickCodeSlot"), app, false, {
        refresh: async function () { await fetchLiveApps(true); },
        openDetails: function () {}
      });
    }
  }

  async function openSpotlightSearch() {
    var box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<input type="search" id="rkSpotInput" placeholder="Search apps, packages, developers, or code files..." autocomplete="off" />' +
      '<div id="rkSpotResults" class="rk-search-list"><p style="color:#94a3b8;font-size:0.86rem;">Loading live releases...</p></div>';

    RKProUI.openModal({ title: "Instant Cloud Search", content: box });

    var input = box.querySelector("#rkSpotInput");
    var listEl = box.querySelector("#rkSpotResults");
    setTimeout(function () { input.focus(); }, 100);

    var apps = [];
    try {
      apps = await fetchLiveApps(false);
    } catch (e) {
      listEl.innerHTML = '<p style="color:#fca5a5;">Search load nahi ho saka.</p>';
      return;
    }

    function paint(q) {
      var term = String(q || "").trim().toLowerCase();
      var matches = apps.filter(function (a) {
        if (!term) return true;
        var cbNames = Array.isArray(a.codebase) ? a.codebase.map(function (f) { return f.name; }).join(" ") : "";
        var hay = [a.name, a.packageName, a.category, a.authorName, a.fileType, cbNames].join(" ").toLowerCase();
        return hay.indexOf(term) !== -1;
      }).slice(0, 15);

      if (!matches.length) {
        listEl.innerHTML = '<div class="rk-sec-card"><p style="margin:0;color:#94a3b8;">Koi matching app ya codebase file nahi mili.</p></div>';
        return;
      }

      listEl.innerHTML = "";
      matches.forEach(function (a) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rk-search-item";
        btn.innerHTML =
          '<div><strong style="display:block;">' + esc(a.name) + '</strong><span style="color:#94a3b8;font-size:0.78rem;">' + esc(a.category || "Tool") + " • " + esc(a.authorName || "Dev") + "</span></div>" +
          '<span class="rk-status-pill ok">' + esc(a.version || "v1.0") + "</span>";
        btn.addEventListener("click", function () { openQuickInspect(a); });
        listEl.appendChild(btn);
      });
    }

    input.addEventListener("input", function () { paint(input.value); });
    paint("");
  }

  function triggerQuickPublish() {
    var existing = document.querySelector("#studioPubBtn, #openPublishBtn, #publishAppBtn");
    if (existing) {
      existing.click();
      return;
    }
    if (window.RKStudioModals && typeof RKStudioModals.openPublishModal === "function") {
      RKStudioModals.openPublishModal({
        refresh: async function () {
          cachedApps = null;
          window.location.reload();
        },
        openDetails: function () {}
      });
    } else {
      RKProUI.toast("My Studio mein jaakar New Release dabao.", "info");
    }
  }

  function buildFab() {
    if (document.getElementById("rkFabWrap")) return;
    var wrap = document.createElement("div");
    wrap.id = "rkFabWrap";
    wrap.className = "rk-hidden";
    wrap.innerHTML =
      '<div class="rk-fab-menu">' +
        '<button type="button" class="rk-fab-item" id="rkFabPub">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>' +
          '<span>New Release</span>' +
        "</button>" +
        '<button type="button" class="rk-fab-item" id="rkFabSearch">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
          '<span>Cloud Search</span>' +
        "</button>" +
        '<button type="button" class="rk-fab-item" id="rkFabAccount">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>' +
          '<span>Account &amp; Security</span>' +
        "</button>" +
        '<button type="button" class="rk-fab-item" id="rkFabSync">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>' +
          '<span>Sync Cloud</span>' +
        "</button>" +
      "</div>" +
      '<button type="button" class="rk-fab-main" id="rkFabMainBtn" aria-label="Quick Actions">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
      "</button>";

    document.body.appendChild(wrap);

    function closeMenu() { wrap.classList.remove("open"); }
    wrap.querySelector("#rkFabMainBtn").addEventListener("click", function () {
      wrap.classList.toggle("open");
    });
    wrap.querySelector("#rkFabPub").addEventListener("click", function () { closeMenu(); triggerQuickPublish(); });
    wrap.querySelector("#rkFabSearch").addEventListener("click", function () { closeMenu(); openSpotlightSearch(); });
    wrap.querySelector("#rkFabAccount").addEventListener("click", function () { closeMenu(); openAccountSecurityModal(); });
    wrap.querySelector("#rkFabSync").addEventListener("click", function () {
      closeMenu();
      cachedApps = null;
      RKProUI.toast("Cloud sync ho raha hai...", "info");
      setTimeout(function () { window.location.reload(); }, 350);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildFab);
  } else {
    buildFab();
  }
})();
