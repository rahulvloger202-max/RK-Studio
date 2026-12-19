window.RKStudioPanel = (function () {
  "use strict";

  const CATEGORIES = ["Games", "IDEs", "APKs", "Compilers", "Termux", "Tools", "Scripts"];
  const TYPES = ["APK", "ZIP", "JAR", "SCRIPT", "BIN"];

  function autoDetectMeta(fileName, appName, desc) {
    const fn = String(fileName || "").toLowerCase();
    const hay = (fn + " " + String(appName || "") + " " + String(desc || "")).toLowerCase();
    let fileType = "BIN";
    if (/\.(apk|apks|xapk)$/.test(fn)) fileType = "APK";
    else if (/\.(jar|aar)$/.test(fn)) fileType = "JAR";
    else if (/\.(sh|py|js|bat)$/.test(fn)) fileType = "SCRIPT";
    else if (/\.(zip|tar|gz|xz|7z|rar)$/.test(fn)) fileType = "ZIP";
    else if (/\bapk\b/.test(hay)) fileType = "APK";

    let category = "Tools";
    if (/\b(game|games|racing|shooter|rpg|craft|dungeon|chess|puzzle|arcade|action|adventure|gta|wukong|mindustry|unciv)\b/.test(hay)) category = "Games";
    else if (/\b(ide|studio|editor|primx|acode|vscode|spck|code)\b/.test(hay)) category = "IDEs";
    else if (fileType === "JAR" || /\b(compiler|ecj|d8|r8|javac|clang|gcc|sdk|gradle|maven|apksig)\b/.test(hay)) category = "Compilers";
    else if (/\b(termux|proot|ubuntu|debian|alpine|linux|shell)\b/.test(hay)) category = "Termux";
    else if (fileType === "SCRIPT" || /\b(script|automation|helper)\b/.test(hay)) category = "Scripts";
    else if (fileType === "APK") category = "APKs";
    return { fileType: fileType, category: category };
  }

  function openForgotPasswordModal(prefill) {
    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<p class="card-sub">Enter your registered email to receive a Firebase password reset link.</p>' +
      '<div class="field"><label>Email</label><input type="email" id="fpEm" required value="' + RKUI.escapeHtml(prefill || "") + '" placeholder="you@gmail.com" /></div>' +
      '<button type="submit" class="btn btn-primary btn-full" id="fpSendBtn">Send Reset Link</button>';

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const btn = form.querySelector("#fpSendBtn");
      btn.disabled = true;
      btn.textContent = "Sending...";
      try {
        await RKCloud.sendPasswordReset(form.querySelector("#fpEm").value);
        RKUI.closeModal();
        RKUI.toast("Reset link sent to your Gmail", "ok");
      } catch (err) {
        RKUI.toast(err.message || "Reset failed", "danger");
        btn.disabled = false;
        btn.textContent = "Send Reset Link";
      }
    });
    RKUI.openModal({ title: "Reset Password", content: form, small: true });
  }

  function openAuthModal(ctx) {
    let mode = "signin";
    const wrap = document.createElement("div");
    wrap.className = "form-stack";
    wrap.innerHTML =
      '<div class="seg-tabs cols-2">' +
        '<button type="button" class="seg-tab active" data-am="signin">Sign In</button>' +
        '<button type="button" class="seg-tab" data-am="signup">Create Account</button>' +
      "</div>" +
      '<form id="rkAuthForm" class="form-stack">' +
        '<div class="field hidden" id="authNameField"><label>Developer Name</label><input type="text" id="authNameIn" placeholder="Your public name" autocomplete="name" /></div>' +
        '<div class="field"><label>Email</label><input type="email" id="authEmailIn" required placeholder="you@gmail.com" autocomplete="email" /></div>' +
        '<div class="field"><label>Password</label>' +
          '<div class="pass-wrap">' +
            '<input type="password" id="authPassIn" required minlength="6" placeholder="Min 6 characters" autocomplete="current-password" />' +
            '<button type="button" class="pass-eye" id="authEyeBtn" aria-label="Show">' + RKIcons.get("eye") + "</button>" +
          "</div>" +
        "</div>" +
        '<button type="button" class="link-btn" id="authForgotBtn">Forgot password?</button>' +
        '<button type="submit" class="btn btn-primary btn-full" id="authSubBtn">Sign In</button>' +
      "</form>" +
      '<button type="button" class="google-btn" id="authGoogleBtn">' + RKIcons.get("google") + "<span>Continue with Google</span></button>";

    const nameField = wrap.querySelector("#authNameField");
    const forgotBtn = wrap.querySelector("#authForgotBtn");
    const subBtn = wrap.querySelector("#authSubBtn");
    const passIn = wrap.querySelector("#authPassIn");

    wrap.querySelectorAll("[data-am]").forEach(function (b) {
      b.addEventListener("click", function () {
        mode = b.getAttribute("data-am");
        wrap.querySelectorAll("[data-am]").forEach(function (x) { x.classList.toggle("active", x === b); });
        nameField.classList.toggle("hidden", mode !== "signup");
        forgotBtn.classList.toggle("hidden", mode === "signup");
        subBtn.textContent = mode === "signup" ? "Create Account" : "Sign In";
      });
    });

    wrap.querySelector("#authEyeBtn").addEventListener("click", function () {
      passIn.type = passIn.type === "password" ? "text" : "password";
    });
    forgotBtn.addEventListener("click", function () {
      openForgotPasswordModal(wrap.querySelector("#authEmailIn").value.trim());
    });

    wrap.querySelector("#rkAuthForm").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      subBtn.disabled = true;
      subBtn.textContent = "Please wait...";
      try {
        const em = wrap.querySelector("#authEmailIn").value.trim();
        const pw = passIn.value;
        const nm = wrap.querySelector("#authNameIn").value.trim();
        if (mode === "signup") {
          await RKCloud.signUp(nm, em, pw);
          RKUI.toast("Account created!", "ok");
        } else {
          await RKCloud.signIn(em, pw);
          RKUI.toast("Signed in!", "ok");
        }
        RKUI.closeModal();
        ctx.refreshAll();
      } catch (err) {
        RKUI.toast(err.message || "Auth failed", "danger");
        subBtn.disabled = false;
        subBtn.textContent = mode === "signup" ? "Create Account" : "Sign In";
      }
    });

    wrap.querySelector("#authGoogleBtn").addEventListener("click", async function () {
      try {
        await RKCloud.signInWithGoogle();
        RKUI.closeModal();
        RKUI.toast("Signed in with Google", "ok");
        ctx.refreshAll();
      } catch (err) {
        RKUI.toast(err.message || "Google sign-in failed", "danger");
      }
    });

    RKUI.openModal({ title: "Developer Account", content: wrap, small: true });
  }

  function openDeveloperHub(ctx) {
    const user = RKCloud.getUser();
    if (!user) { openAuthModal(ctx); return; }

    let activeTab = "apps";
    const fp = ctx.openFullPage({ title: "Developer Studio", hideFooter: true });

    function paint() {
      const u = RKCloud.getUser();
      if (!u) { fp.close(); return; }
      const mine = ctx.getAllApps().filter(function (a) { return a.source === "cloud" && a.authorUid === u.uid; });
      const dlSum = mine.reduce(function (s, a) { return s + (a.downloads || 0); }, 0);
      const stSum = mine.reduce(function (s, a) { return s + (a.stars || 0); }, 0);

      fp.inner.innerHTML =
        '<div class="stat-mini-grid">' +
          '<div class="stat-mini"><strong>' + mine.length + "</strong><span>My Tools</span></div>" +
          '<div class="stat-mini"><strong>' + dlSum + "</strong><span>Installs</span></div>" +
          '<div class="stat-mini"><strong>' + stSum + "</strong><span>Stars</span></div>" +
        "</div>" +
        '<div class="seg-tabs">' +
          '<button type="button" class="seg-tab' + (activeTab === "apps" ? " active" : "") + '" data-dtab="apps">' + RKIcons.get("apps") + "<span>My Apps</span></button>" +
          '<button type="button" class="seg-tab' + (activeTab === "tokens" ? " active" : "") + '" data-dtab="tokens">' + RKIcons.get("key") + "<span>PAT Tokens</span></button>" +
          '<button type="button" class="seg-tab' + (activeTab === "account" ? " active" : "") + '" data-dtab="account">' + RKIcons.get("user") + "<span>Account</span></button>" +
        "</div>" +
        '<div id="devHubBody" class="form-stack"></div>';

      fp.inner.querySelectorAll("[data-dtab]").forEach(function (b) {
        b.addEventListener("click", function () {
          activeTab = b.getAttribute("data-dtab");
          paint();
        });
      });

      const body = fp.inner.querySelector("#devHubBody");
      if (activeTab === "apps") paintMyApps(body, mine, fp, ctx, paint);
      else if (activeTab === "tokens") paintTokens(body);
      else paintAccount(body, u, fp, ctx);
    }

    paint();
  }

  function paintMyApps(body, mine, fp, ctx, repaint) {
    body.innerHTML =
      '<button type="button" class="btn btn-primary btn-full btn-publish-ready" id="devNewPubBtn">' + RKIcons.get("upload") + "<span>Publish New APK / Tool</span></button>" +
      (mine.length ? mine.map(function (a) {
        const badge = a.status === "rejected"
          ? '<span class="pill-badge danger">Rejected</span>'
          : (a.status === "pending" ? '<span class="pill-badge orange">In Review</span>' : '<span class="pill-badge ok">Live</span>');
        const trkBadge = a.track === "beta" ? ' <span class="pill-badge cobalt">Beta</span>' : "";
        const meta = ctx.formatMetaLine([a.version, a.fileType, a.size, (a.downloads || 0) + " installs", a.stars ? (a.stars + "★") : ""]);
        return (
          '<div class="update-row">' +
            '<div class="fd-app-ico" style="width:42px;height:42px;">' + ctx.iconHtml(a) + "</div>" +
            '<div style="min-width:0;flex:1;">' +
              '<div class="fd-row-title">' + RKUI.escapeHtml(a.name) + " " + badge + trkBadge + "</div>" +
              '<div class="card-sub">' + RKUI.escapeHtml(meta || a.category) + "</div>" +
              (a.status === "rejected" && a.rejectReason ? '<div class="card-sub" style="color:var(--danger);font-weight:700;">Reason: ' + RKUI.escapeHtml(a.rejectReason) + "</div>" : "") +
            "</div>" +
            '<div class="fd-row-act">' +
              '<button type="button" class="fd-mini-ico" data-my-ed="' + RKUI.escapeHtml(a.id) + '" title="Edit / Push Update">' + RKIcons.get("edit") + "</button>" +
              '<button type="button" class="fd-mini-ico danger" data-my-del="' + RKUI.escapeHtml(a.id) + '" title="Delete">' + RKIcons.get("trash") + "</button>" +
            "</div>" +
          "</div>"
        );
      }).join("") : '<div class="empty-box">No uploaded tools yet. Tap Publish New APK / Tool above.</div>');

    body.querySelector("#devNewPubBtn").addEventListener("click", function () {
      fp.close();
      openPublishPage(ctx, null, false);
    });
    body.querySelectorAll("[data-my-ed]").forEach(function (b) {
      b.addEventListener("click", function () {
        const app = mine.find(function (x) { return x.id === b.getAttribute("data-my-ed"); });
        if (app) { fp.close(); openPublishPage(ctx, app, false); }
      });
    });
    body.querySelectorAll("[data-my-del]").forEach(function (b) {
      b.addEventListener("click", async function () {
        const ok = await ctx.deleteApp(b.getAttribute("data-my-del"));
        if (ok) repaint();
      });
    });
  }

  function paintTokens(body) {
    body.innerHTML =
      '<div class="sub-card">' +
        '<strong>Generate Cloud PAT Token</strong>' +
        '<p class="card-sub">Use in Termux / CI to upload APKs directly to RKStudio Cloud.</p>' +
        '<div class="field"><label>Token Name</label><input type="text" id="patLblIn" placeholder="e.g. Termux Upload" /></div>' +
        '<div class="scope-list">' +
          '<label class="scope-item"><input type="checkbox" value="read:catalog" checked /><span>read:catalog</span></label>' +
          '<label class="scope-item"><input type="checkbox" value="publish:releases" checked /><span>publish:releases</span></label>' +
        "</div>" +
        '<button type="button" class="btn btn-primary btn-full" id="patCreateBtn">' + RKIcons.get("key") + "<span>Generate Token</span></button>" +
        '<div id="patRevealBox" class="form-stack hidden"></div>' +
      "</div>" +
      '<div id="patListWrap" class="form-stack"><div class="card-sub">Loading tokens...</div></div>';

    async function loadList() {
      const listEl = body.querySelector("#patListWrap");
      try {
        const toks = await RKCloud.listCloudTokens();
        if (!toks.length) {
          listEl.innerHTML = '<div class="empty-box">No active tokens.</div>';
          return;
        }
        listEl.innerHTML = toks.map(function (t) {
          return (
            '<div class="update-row">' +
              '<div style="min-width:0;flex:1;"><strong>' + RKUI.escapeHtml(t.label) + '</strong><div class="card-sub mono">' + RKUI.escapeHtml(t.prefix) + "</div></div>" +
              '<button type="button" class="btn btn-danger btn-sm" data-pat-rev="' + RKUI.escapeHtml(t.id) + '">Revoke</button>' +
            "</div>"
          );
        }).join("");

        listEl.querySelectorAll("[data-pat-rev]").forEach(function (b) {
          b.addEventListener("click", async function () {
            b.disabled = true;
            try {
              await RKCloud.revokeCloudToken(b.getAttribute("data-pat-rev"));
              RKUI.toast("Token revoked", "warn");
              loadList();
            } catch (err) {
              RKUI.toast(err.message, "danger");
              b.disabled = false;
            }
          });
        });
      } catch (err) {
        listEl.innerHTML = '<div class="card-sub">' + RKUI.escapeHtml(err.message) + "</div>";
      }
    }

    body.querySelector("#patCreateBtn").addEventListener("click", async function () {
      const btn = body.querySelector("#patCreateBtn");
      const lbl = body.querySelector("#patLblIn").value.trim() || "Termux CLI";
      const scopes = Array.from(body.querySelectorAll('.scope-list input:checked')).map(function (c) { return c.value; });
      btn.disabled = true;
      try {
        const res = await RKCloud.createCloudToken(lbl, scopes);
        const rev = body.querySelector("#patRevealBox");
        rev.classList.remove("hidden");
        rev.innerHTML =
          '<div class="card-sub" style="color:var(--ok);">Copy now — shown only once:</div>' +
          '<pre class="code-box">' + RKUI.escapeHtml(res.secret) + "</pre>" +
          '<div class="card-actions">' +
            '<button type="button" class="btn btn-primary btn-sm btn-grow" id="patCpNew">' + RKIcons.get("copy") + "<span>Copy</span></button>" +
            '<button type="button" class="btn btn-secondary btn-sm" id="patVerNew">Verify Live</button>' +
          "</div>";
        rev.querySelector("#patCpNew").addEventListener("click", function () { RKUI.copyText(res.secret, "PAT copied"); });
        rev.querySelector("#patVerNew").addEventListener("click", async function () {
          try {
            await RKCloud.verifyPatOnServer(res.secret);
            RKUI.toast("Token verified on Master API", "ok");
          } catch (e) { RKUI.toast(e.message, "danger"); }
        });
        body.querySelector("#patLblIn").value = "";
        loadList();
      } catch (err) {
        RKUI.toast(err.message, "danger");
      } finally {
        btn.disabled = false;
      }
    });

    loadList();
  }

  function paintAccount(body, u, fp, ctx) {
    function draw() {
      const cur = RKCloud.getUser() || u;
      body.innerHTML =
        '<div class="acc-profile-hero">' +
          '<button type="button" class="acc-avatar-trigger" id="accAvatarBtn" aria-label="Change Avatar">' +
            ctx.avatarHtml(cur.name, cur.avatarUrl, 74) +
            '<span class="acc-avatar-badge">' + RKIcons.get("edit") + "</span>" +
          "</button>" +
          '<strong style="font-size:1.06rem;">' + RKUI.escapeHtml(cur.name) + "</strong>" +
          '<div class="card-sub">' + RKUI.escapeHtml(cur.email) + "</div>" +
          '<div class="badge-row" style="justify-content:center;">' +
            '<span class="pill-badge ' + (cur.emailVerified ? "ok" : "orange") + '">' + (cur.emailVerified ? "Verified" : "Unverified") + "</span>" +
            (cur.isAdmin ? '<span class="pill-badge cobalt">Admin</span>' : "") +
          "</div>" +
          '<div class="card-sub">Tap circular logo to upload photo, SVG, or Vector icon</div>' +
          (!cur.emailVerified ? '<button type="button" class="btn btn-secondary btn-sm" id="accVerBtn">Send Verification Email</button>' : "") +
        "</div>" +
        '<div class="sub-card">' +
          '<div class="field"><label>Update Developer Name</label><input type="text" id="accNameIn" value="' + RKUI.escapeHtml(cur.name) + '" /></div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="accSaveName">Save Name</button>' +
        "</div>" +
        (!cur.isGoogleOnly ? '<button type="button" class="btn btn-secondary btn-full" id="accResetPw">Send Password Reset Email</button>' : "") +
        '<button type="button" class="btn btn-danger btn-full" id="accSignOut">' + RKIcons.get("logout") + "<span>Sign Out</span></button>";

      function openAvatarPicker() {
        RKMedia.openIconStudio({
          title: "Profile Avatar Studio",
          onApply: async function (dataUrl) {
            try {
              await RKCloud.saveUserAvatar(dataUrl);
              ctx.syncAccountBtn();
              draw();
              RKUI.toast("Profile logo updated!", "ok");
            } catch (err) { RKUI.toast(err.message, "danger"); }
          }
        });
      }

      body.querySelector("#accAvatarBtn").addEventListener("click", function () {
        if (cur.avatarUrl) {
          ctx.openIconActionSheet("Profile Logo", openAvatarPicker, async function () {
            await RKCloud.saveUserAvatar("");
            ctx.syncAccountBtn();
            draw();
            RKUI.toast("Reset to letter logo", "warn");
          }, "Reset to Letter Logo");
        } else {
          openAvatarPicker();
        }
      });

      const verBtn = body.querySelector("#accVerBtn");
      if (verBtn) verBtn.addEventListener("click", async function () {
        try { await RKCloud.sendVerificationEmail(); RKUI.toast("Verification email sent", "ok"); }
        catch (err) { RKUI.toast(err.message, "danger"); }
      });

      body.querySelector("#accSaveName").addEventListener("click", async function () {
        try {
          await RKCloud.updateDisplayName(body.querySelector("#accNameIn").value);
          ctx.syncAccountBtn();
          draw();
          RKUI.toast("Name updated", "ok");
        } catch (err) { RKUI.toast(err.message, "danger"); }
      });

      const rstBtn = body.querySelector("#accResetPw");
      if (rstBtn) rstBtn.addEventListener("click", async function () {
        try { await RKCloud.sendPasswordReset(cur.email); RKUI.toast("Password reset link sent", "ok"); }
        catch (err) { RKUI.toast(err.message, "danger"); }
      });

      body.querySelector("#accSignOut").addEventListener("click", async function () {
        const ok = await ctx.confirmOverlay("Sign Out?", "Sign out from your developer account?", "Sign Out");
        if (!ok) return;
        await RKCloud.signOut();
        fp.close();
        ctx.refreshAll();
        RKUI.toast("Signed out", "warn");
      });
    }
    draw();
  }

  function openPublishPage(ctx, editApp, forceOwnerMode) {
    const ownerUnlocked = RKGithub.loadConfig().connected;
    const cloudUser = RKCloud.getUser();
    const a = editApp || {};
    const isEdit = Boolean(a.id);

    let target = "cloud";
    if (isEdit) target = a.source === "cloud" ? "cloud" : "github";
    else if (cloudUser) target = "cloud";
    else if (forceOwnerMode && ownerUnlocked) target = "github";
    else if (ownerUnlocked) target = "github";
    else { openAuthModal(ctx); return; }
    if (target === "cloud") RKCloud.warmUpMasterApi();

    if (target === "github" && !ownerUnlocked) { ctx.openOwnerUnlock(); return; }
    if (target === "cloud" && !cloudUser) { openAuthModal(ctx); return; }

    let iconData = a.iconUrl || "";
    let sha256 = a.sha256 || "";
    let selCat = a.category || "APKs";
    let selType = a.fileType || "APK";
    let selTrack = a.track || "production";
    let isFeatured = Boolean(a.featured);
    let screenshots = Array.isArray(a.screenshots) ? a.screenshots.slice() : [];
    let fileUploading = false;
    let ssUploading = false;
    let activeAbort = null;
    let lastTermuxCmd = "";

    const canPin = ownerUnlocked || Boolean(cloudUser && cloudUser.isAdmin);
    let manualCat = Boolean(isEdit && a.category);

    const fp = ctx.openFullPage({
      title: isEdit ? ("Edit " + a.name) : "Publish on RKStudio",
      primaryLabel: isEdit ? "Save Changes" : "Publish"
    });

    fp.inner.innerHTML =
      '<div class="fp-icon-stage">' +
        '<button type="button" class="fp-icon-box" id="pubIconBox" aria-label="App Icon"></button>' +
        '<span class="fp-icon-hint" id="pubIconHint">Tap to add icon (Photo / SVG / Vector)</span>' +
      "</div>" +
      '<div class="card-actions">' +
        '<input type="file" id="pubFileIn" class="hidden" />' +
        '<button type="button" class="btn btn-ok btn-grow" id="pubPickFileBtn">' + RKIcons.get("upload") + "<span>Select APK / Game / Tool (Any Size)</span></button>" +
        (ownerUnlocked ? '<button type="button" class="btn btn-secondary" id="pubBucketBtn"><span>rk-uploads</span></button>' : "") +
      "</div>" +
      '<div id="pubAutoMetaBadge" class="ps-auto-bar"></div>' +
      '<input type="hidden" id="pubSize" value="' + RKUI.escapeHtml(a.size || "") + '" />' +
      '<div id="pubProgWrap" class="up-prog-box hidden">' +
        '<div class="up-prog-meta"><span id="pubProgLabel">Starting...</span><span id="pubProgPct">0%</span></div>' +
        '<div class="up-prog-bar"><div class="up-prog-fill" id="pubProgFill"></div></div>' +
        '<div class="card-actions" id="pubProgAct"><button type="button" class="btn btn-danger btn-sm" id="pubCancelUpBtn">Cancel Upload</button></div>' +
      "</div>" +
      '<div id="pubFileNote" class="code-box hidden"></div>' +
      '<button type="button" class="btn btn-secondary btn-sm hidden" id="pubCopyCmdBtn">' + RKIcons.get("copy") + "<span>Copy 2GB Termux Command</span></button>" +
      '<div id="pubBucketList" class="updates-list hidden"></div>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label>App / Tool Name *</label><input type="text" id="pubName" value="' + RKUI.escapeHtml(a.name || "") + '" placeholder="e.g. PrimX-IDE" /></div>' +
        '<div class="field"><label>Version</label><input type="text" id="pubVer" value="' + RKUI.escapeHtml(a.version || "") + '" placeholder="v1.0" /></div>' +
      "</div>" +
      '<div class="field"><label>About — Ye kya kaam karta hai?</label><textarea id="pubDesc" placeholder="Apne app, game ya tool ke baare mein likho...">' + RKUI.escapeHtml(a.description || "") + "</textarea></div>" +
      '<div class="field">' +
        '<label>Screenshots (Unlimited)</label>' +
        '<input type="file" id="pubSsIn" accept="image/*" multiple class="hidden" />' +
        '<div class="card-actions"><button type="button" class="btn btn-secondary btn-sm" id="pubAddSsBtn">' + RKIcons.get("image") + "<span>Add Screenshots</span></button></div>" +
        '<div id="pubSsProg" class="up-prog-box hidden"><div class="up-prog-meta"><span id="pubSsLabel">Processing...</span><span id="pubSsPct">0%</span></div><div class="up-prog-bar"><div class="up-prog-fill" id="pubSsFill"></div></div></div>' +
        '<div id="pubSsStrip" class="ss-strip hidden"></div>' +
      "</div>" +
      '<div class="field"><label>Download URL * (file upload par khud bhar jayega)</label><input type="url" id="pubUrl" class="mono-in" value="' + RKUI.escapeHtml(a.downloadUrl || "") + '" placeholder="https://..." /></div>' +
      '<div class="field"><label>What\'s New (Optional)</label><input type="text" id="pubLog" value="' + RKUI.escapeHtml(a.changelog || "") + '" placeholder="New features or fixes" /></div>' +
      '<details class="ps-dev-more"><summary>Optional: Manual Category, Track & Repo</summary><div class="form-stack">' +
        '<div class="field"><label>Category (Auto-detected)</label><div class="pill-picker" id="pubCatPick">' +
          CATEGORIES.map(function (c) { return '<button type="button" class="pick-chip' + (c === selCat ? " active" : "") + '" data-v="' + c + '">' + c + "</button>"; }).join("") +
        "</div></div>" +
        '<div class="field"><label>File Type (Auto-detected)</label><div class="pill-picker" id="pubTypePick">' +
          TYPES.map(function (t) { return '<button type="button" class="pick-chip' + (t === selType ? " active" : "") + '" data-v="' + t + '">' + t + "</button>"; }).join("") +
        "</div></div>" +
        '<div class="field"><label>Release Track</label><div class="pill-picker" id="pubTrackPick">' +
          '<button type="button" class="pick-chip' + (selTrack === "production" ? " active" : "") + '" data-v="production">Production</button>' +
          '<button type="button" class="pick-chip' + (selTrack === "beta" ? " active" : "") + '" data-v="beta">Beta</button>' +
        "</div></div>" +
        (canPin
          ? '<button type="button" class="pick-chip' + (isFeatured ? " active" : "") + '" id="pubFeatBtn" style="height:38px;width:100%;">' + (isFeatured ? "Pinned on Top" : "Pin to Spotlight") + "</button>"
          : '<div class="field"><label>GitHub Repo (Optional)</label><input type="text" id="pubRepoIn" value="' + RKUI.escapeHtml(a.githubRepo || "") + '" placeholder="user/repo" /></div>') +
      "</div></details>";

    const root = fp.inner;
    const iconBox = root.querySelector("#pubIconBox");
    const iconHint = root.querySelector("#pubIconHint");
    const nameIn = root.querySelector("#pubName");
    const urlIn = root.querySelector("#pubUrl");
    const saveBtn = fp.primaryBtn;
    const progWrap = root.querySelector("#pubProgWrap");
    const progLabel = root.querySelector("#pubProgLabel");
    const progPct = root.querySelector("#pubProgPct");
    const progFill = root.querySelector("#pubProgFill");
    const progAct = root.querySelector("#pubProgAct");
    const note = root.querySelector("#pubFileNote");
    const copyCmdBtn = root.querySelector("#pubCopyCmdBtn");

    function syncReady() {
      const ok = !fileUploading && !ssUploading && nameIn.value.trim().length > 0 && ctx.isValidHttpUrl(urlIn.value);
      saveBtn.disabled = !ok;
      saveBtn.classList.toggle("btn-publish-ready", ok);
      saveBtn.classList.toggle("btn-publish-idle", !ok);
    }

    function paintIconBox() {
      if (iconData === "builtin:primx") {
        iconBox.classList.add("has-icon");
        iconBox.innerHTML = ctx.fitSvg(RKIcons.primxOfficialLogo());
        iconHint.textContent = "Tap icon to Edit or Delete";
      } else if (ctx.safeMediaUrl(iconData)) {
        iconBox.classList.add("has-icon");
        iconBox.innerHTML = '<img src="' + RKUI.escapeHtml(ctx.safeMediaUrl(iconData)) + '" alt="App Icon" />';
        iconHint.textContent = "Tap icon to Edit or Delete";
      } else {
        iconBox.classList.remove("has-icon");
        iconBox.innerHTML = '<span class="fp-icon-empty-ico">' + RKIcons.get("image") + "</span>";
        iconHint.textContent = "Tap to add icon (Real Image / SVG / Vector)";
      }
    }

    function openIconEditor() {
      RKMedia.openIconStudio({
        title: "Tool Icon Studio",
        onApply: function (dataUrl) { iconData = dataUrl; paintIconBox(); RKUI.toast("Icon applied", "ok"); }
      });
    }

    iconBox.addEventListener("click", function () {
      if (iconData === "builtin:primx" || ctx.safeMediaUrl(iconData)) {
        ctx.openIconActionSheet("Tool Icon", openIconEditor, function () {
          iconData = "";
          paintIconBox();
          RKUI.toast("Icon deleted", "warn");
        }, "Delete Icon");
      } else {
        openIconEditor();
      }
    });

    function paintSsStrip() {
      const strip = root.querySelector("#pubSsStrip");
      strip.classList.toggle("hidden", !screenshots.length);
      strip.innerHTML = screenshots.map(function (u, idx) {
        return '<div class="ss-edit-wrap"><img src="' + RKUI.escapeHtml(u) + '" alt="Shot" /><button type="button" class="ss-del-btn" data-rm-ss="' + idx + '">' + RKIcons.get("close") + "</button></div>";
      }).join("");
      strip.querySelectorAll("[data-rm-ss]").forEach(function (b) {
        b.addEventListener("click", function () { screenshots.splice(Number(b.getAttribute("data-rm-ss")), 1); paintSsStrip(); });
      });
    }

    function syncAutoBadge() {
      const sz = root.querySelector("#pubSize").value.trim() || "Auto Size";
      const box = root.querySelector("#pubAutoMetaBadge");
      if (box) {
        box.innerHTML =
          '<span>Auto:</span>' +
          '<span class="pill-badge cobalt">' + RKUI.escapeHtml(selType) + "</span>" +
          '<span class="pill-badge ok">' + RKUI.escapeHtml(selCat) + "</span>" +
          '<span class="pill-badge">' + RKUI.escapeHtml(sz) + "</span>";
      }
      root.querySelectorAll("#pubCatPick .pick-chip").forEach(function (c) { c.classList.toggle("active", c.getAttribute("data-v") === selCat); });
      root.querySelectorAll("#pubTypePick .pick-chip").forEach(function (c) { c.classList.toggle("active", c.getAttribute("data-v") === selType); });
    }

    function refreshAutoFromText() {
      if (!manualCat) {
        const det = autoDetectMeta(urlIn.value, nameIn.value, root.querySelector("#pubDesc").value);
        selCat = det.category;
        if (!root.querySelector("#pubSize").value.trim()) selType = det.fileType;
        syncAutoBadge();
      }
      syncReady();
    }

    nameIn.addEventListener("input", refreshAutoFromText);
    root.querySelector("#pubDesc").addEventListener("input", refreshAutoFromText);
    urlIn.addEventListener("input", refreshAutoFromText);

    root.querySelectorAll("#pubCatPick .pick-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        manualCat = true;
        selCat = b.getAttribute("data-v");
        syncAutoBadge();
      });
    });
    root.querySelectorAll("#pubTypePick .pick-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        selType = b.getAttribute("data-v");
        syncAutoBadge();
      });
    });
    root.querySelectorAll("#pubTrackPick .pick-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        selTrack = b.getAttribute("data-v");
        root.querySelectorAll("#pubTrackPick .pick-chip").forEach(function (c) { c.classList.toggle("active", c === b); });
      });
    });

    const featBtn = root.querySelector("#pubFeatBtn");
    if (featBtn) featBtn.addEventListener("click", function () {
      isFeatured = !isFeatured;
      featBtn.classList.toggle("active", isFeatured);
      featBtn.textContent = isFeatured ? "Pinned on Top" : "Pin to Top";
    });

    root.querySelector("#pubAddSsBtn").addEventListener("click", function () { root.querySelector("#pubSsIn").click(); });
    root.querySelector("#pubSsIn").addEventListener("change", async function (ev) {
      const files = Array.from(ev.target.files || []);
      ev.target.value = "";
      if (!files.length) return;
      ssUploading = true;
      syncReady();
      const sProg = root.querySelector("#pubSsProg");
      const sLbl = root.querySelector("#pubSsLabel");
      const sPct = root.querySelector("#pubSsPct");
      const sFill = root.querySelector("#pubSsFill");
      sProg.classList.remove("hidden");
      const slug = nameIn.value.trim() || a.id || "app";

      try {
        for (let i = 0; i < files.length; i++) {
          sLbl.textContent = "Processing screenshot " + (i + 1) + "/" + files.length + "...";
          const comp = await RKMedia.compressScreenshot(files[i]);
          if (ownerUnlocked) {
            const res = await RKGithub.uploadScreenshotFile(slug, comp.base64, comp.ext, function (pct) {
              const tp = Math.round(((i + pct / 100) / files.length) * 100);
              sLbl.textContent = "Uploading " + (i + 1) + "/" + files.length + " (" + comp.sizeText + ")";
              sPct.textContent = tp + "%";
              sFill.style.width = tp + "%";
            });
            screenshots.push(res.downloadUrl);
          } else {
            let hostedUrl = "";
            if (cloudUser) {
              try {
                const bin = atob(comp.base64);
                const arr = new Uint8Array(bin.length);
                for (let k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
                const ssFile = new File([arr], slug + "_ss_" + Date.now() + "." + comp.ext, { type: "image/" + (comp.ext === "jpg" ? "jpeg" : comp.ext) });
                const up = await RKCloud.uploadViaMasterApi(ssFile, function (p) {
                  const tp = Math.round(((i + (p.pct || 0) / 100) / files.length) * 100);
                  sLbl.textContent = "Hosting shot " + (i + 1) + "/" + files.length;
                  sPct.textContent = tp + "%";
                  sFill.style.width = tp + "%";
                });
                if (up && up.downloadUrl) hostedUrl = up.downloadUrl;
              } catch (e) {}
            }
            screenshots.push(hostedUrl || comp.previewUrl);
            const tp = Math.round(((i + 1) / files.length) * 100);
            sPct.textContent = tp + "%";
            sFill.style.width = tp + "%";
          }
          paintSsStrip();
        }
        sLbl.textContent = "Screenshots ready (" + screenshots.length + ")";
        sPct.textContent = "100%";
        sFill.style.width = "100%";
      } catch (err) {
        sLbl.textContent = err.message;
        RKUI.toast(err.message, "danger");
      } finally {
        ssUploading = false;
        syncReady();
      }
    });

    const bucketBtn = root.querySelector("#pubBucketBtn");
    const bucketList = root.querySelector("#pubBucketList");
    if (bucketBtn) {
      bucketBtn.addEventListener("click", async function () {
        bucketList.classList.remove("hidden");
        bucketList.innerHTML = '<div class="card-sub">Loading...</div>';
        try {
          const assets = await RKGithub.listUploadAssets();
          if (!assets.length) { bucketList.innerHTML = '<div class="card-sub">No files in rk-uploads.</div>'; return; }
          bucketList.innerHTML = assets.slice(0, 12).map(function (as, idx) {
            return '<div class="update-row"><div><strong class="mono">' + RKUI.escapeHtml(as.name) + '</strong><div class="card-sub">' + RKUI.escapeHtml(as.size) + '</div></div><button type="button" class="btn btn-primary btn-sm" data-pick-as="' + idx + '">Use</button></div>';
          }).join("");
          bucketList.querySelectorAll("[data-pick-as]").forEach(function (b) {
            b.addEventListener("click", function () {
              const as = assets[Number(b.getAttribute("data-pick-as"))];
              if (!nameIn.value.trim()) nameIn.value = as.name.replace(/^\d+_/, "").replace(/\.[^.]+$/, "");
              root.querySelector("#pubSize").value = as.size;
              urlIn.value = as.downloadUrl;
              bucketList.classList.add("hidden");
              syncReady();
            });
          });
        } catch (err) { bucketList.innerHTML = '<div class="card-sub">' + RKUI.escapeHtml(err.message) + "</div>"; }
      });
    }

    function cancelActiveUpload() {
      if (activeAbort && activeAbort.cancel) activeAbort.cancel();
      else if (activeAbort) activeAbort.aborted = true;
    }
    root.querySelector("#pubCancelUpBtn").addEventListener("click", cancelActiveUpload);
    fp.el.querySelector("#fpTopClose").addEventListener("click", cancelActiveUpload);
    if (fp.secondaryBtn) fp.secondaryBtn.addEventListener("click", cancelActiveUpload);
    copyCmdBtn.addEventListener("click", function () { if (lastTermuxCmd) RKUI.copyText(lastTermuxCmd, "Command copied"); });

    root.querySelector("#pubPickFileBtn").addEventListener("click", function () {
      if (fileUploading) { RKUI.toast("Upload running", "warn"); return; }
      root.querySelector("#pubFileIn").click();
    });

    root.querySelector("#pubFileIn").addEventListener("change", async function (ev) {
      const f = ev.target.files && ev.target.files[0];
      ev.target.value = "";
      if (!f) return;
      if (/\.idsig$/i.test(f.name || "")) { RKUI.toast("Signature (.idsig) nahi, asli .apk file chuno!", "danger"); return; }
      if (f.size < 16) { RKUI.toast("Empty file upload nahi ho sakti", "danger"); return; }
      if (/\.(apk|zip|jar|aar)$/i.test(f.name || "")) {
        try {
          const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
          const isZip = head[0] === 0x50 && head[1] === 0x4B && (head[2] === 0x03 || head[2] === 0x05 || head[2] === 0x07);
          if (!isZip) { RKUI.toast("Invalid APK/ZIP header — asli build file chuno!", "danger"); return; }
        } catch (e) {}
      }
      if (!nameIn.value.trim()) nameIn.value = f.name.replace(/\.[^.]+$/, "");
      root.querySelector("#pubSize").value = RKUI.formatBytes(f.size);
      const det = autoDetectMeta(f.name, nameIn.value, root.querySelector("#pubDesc").value);
      selType = det.fileType;
      if (!manualCat) selCat = det.category;
      syncAutoBadge();

      fileUploading = true;
      activeAbort = { aborted: false, cancel: null };
      syncReady();
      progWrap.classList.remove("hidden");
      progAct.classList.remove("hidden");
      note.classList.add("hidden");
      copyCmdBtn.classList.add("hidden");
      progLabel.textContent = "Starting upload (" + RKUI.formatBytes(f.size) + ")...";
      progPct.textContent = "3%";
      progFill.style.width = "3%";
      await new Promise(function (r) { setTimeout(r, 35); });

      try {
        const useCloudApi = (target === "cloud" && Boolean(cloudUser)) || (f.size > 50 * 1024 * 1024 && Boolean(cloudUser));
        if (useCloudApi) {
          const res = await RKCloud.uploadViaMasterApi(f, function (p) {
            progLabel.textContent = p.stage || "Uploading...";
            progPct.textContent = (p.pct || 0) + "%";
            progFill.style.width = (p.pct || 0) + "%";
          }, activeAbort);
          urlIn.value = res.downloadUrl;
          sha256 = res.sha256 || sha256;
          root.querySelector("#pubSize").value = res.size || root.querySelector("#pubSize").value;
          progAct.classList.add("hidden");
          progLabel.textContent = "Hosted (" + (res.size || RKUI.formatBytes(f.size)) + ") — tap Publish";
          progPct.textContent = "100%";
          progFill.style.width = "100%";
          RKUI.toast("Uploaded — ready to publish!", "ok");
        } else {
          if (f.size <= 50 * 1024 * 1024) sha256 = await RKUI.computeSha256(f);
          const res = await RKGithub.uploadPackageFile(f, root.querySelector("#pubVer").value || "v1.0", function (p) {
            progLabel.textContent = p.stage || "Uploading...";
            progPct.textContent = (p.pct || 0) + "%";
            progFill.style.width = (p.pct || 0) + "%";
          }, activeAbort);
          if (res.useTermux) {
            lastTermuxCmd = res.command;
            progWrap.classList.add("hidden");
            note.classList.remove("hidden");
            copyCmdBtn.classList.remove("hidden");
            note.textContent = "File > 50 MB (" + res.size + "). Run in Termux:\n" + res.command;
            RKUI.copyText(res.command, "Termux command copied");
          } else {
            urlIn.value = res.downloadUrl;
            progAct.classList.add("hidden");
            progLabel.textContent = "Uploaded (" + res.size + ") — tap Publish";
            progPct.textContent = "100%";
            progFill.style.width = "100%";
            RKUI.toast("Upload complete — tap Publish!", "ok");
          }
        }
      } catch (err) {
        if (err && err.name === "AbortError") {
          progWrap.classList.add("hidden");
          RKUI.toast("Upload cancelled", "warn");
        } else {
          progAct.classList.add("hidden");
          progLabel.textContent = err.message || "Upload failed";
          RKUI.toast(err.message || "Upload failed", "danger");
        }
      } finally {
        activeAbort = null;
        fileUploading = false;
        syncReady();
      }
    });

    saveBtn.addEventListener("click", async function () {
      if (saveBtn.disabled) return;
      saveBtn.disabled = true;
      saveBtn.innerHTML = "<span>Publishing...</span>";
      try {
        const name = nameIn.value.trim();
        const newVer = root.querySelector("#pubVer").value.trim();
        const newUrl = urlIn.value.trim();
        const repoIn = root.querySelector("#pubRepoIn");
        const repoVal = repoIn ? repoIn.value.trim() : (a.githubRepo || "");

        const prevVers = Array.isArray(a.versions) ? a.versions.slice() : [];
        if (isEdit && a.downloadUrl && (a.downloadUrl !== newUrl || (a.version && newVer && a.version !== newVer))) {
          if (!prevVers.some(function (v) { return v.downloadUrl === a.downloadUrl; })) {
            prevVers.unshift({ version: a.version || "Previous", downloadUrl: a.downloadUrl, size: a.size || "", sha256: a.sha256 || "", updatedAt: a.updatedAt || "" });
          }
        }

        const item = {
          name: name,
          version: newVer,
          category: selCat,
          fileType: selType,
          track: selTrack,
          resubmit: a.status === "rejected",
          size: root.querySelector("#pubSize").value.trim(),
          featured: isFeatured,
          isOfficial: target === "github",
          iconUrl: iconData,
          screenshots: screenshots,
          sha256: sha256,
          downloadUrl: newUrl,
          githubRepo: repoVal,
          description: root.querySelector("#pubDesc").value.trim(),
          changelog: root.querySelector("#pubLog").value.trim(),
          updatedAt: new Date().toISOString(),
          versions: prevVers.slice(0, 12)
        };

        if (target === "github") {
          const catalog = await RKGithub.readCatalogFromGitHub();
          const apps = Array.isArray(catalog.apps) ? catalog.apps : [];
          const id = a.id || (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString().slice(-4));
          item.id = id;
          if (isFeatured) apps.forEach(function (x) { x.featured = false; });
          const idx = apps.findIndex(function (x) { return x.id === id; });
          if (idx >= 0) apps[idx] = item; else apps.unshift(item);
          await RKGithub.saveCatalogToGitHub({ apps: apps }, (isEdit ? "Update " : "Publish ") + name);
        } else {
          await RKCloud.saveCloudApp(item, a.cloudId || "");
        }

        fp.close();
        await ctx.refreshAll();
        const isPending = target === "cloud" && !isEdit && !(cloudUser && cloudUser.isAdmin);
        RKUI.toast(isPending ? "Submitted for owner approval!" : ("Published " + name), "ok");
      } catch (err) {
        RKUI.toast(err.message || "Publish failed", "danger");
        saveBtn.innerHTML = RKIcons.get("upload") + "<span>" + (isEdit ? "Retry Save" : "Retry Publish") + "</span>";
        syncReady();
      }
    });

    paintIconBox();
    paintSsStrip();
    syncAutoBadge();
    syncReady();
  }

  return {
    openAuthModal: openAuthModal,
    openDeveloperHub: openDeveloperHub,
    openPublishPage: openPublishPage
  };
})();