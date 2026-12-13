(function () {
  var guestPreview = false;
  var gateMode = "signin";

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ensureModalRoot() {
    var ov = document.getElementById("rkProModalOverlay");
    if (ov) return ov;
    ov = document.createElement("div");
    ov.id = "rkProModalOverlay";
    ov.innerHTML =
      '<div class="rk-pro-dialog" role="dialog" aria-modal="true">' +
        '<div class="rk-pro-handle"></div>' +
        '<div class="rk-pro-head">' +
          '<h3 id="rkProModalTitle">RK Studio Dev</h3>' +
          '<button type="button" class="rk-pro-close" id="rkProCloseBtn" aria-label="Close">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
          "</button>" +
        "</div>" +
        '<div class="rk-pro-body" id="rkProModalBody"></div>' +
      "</div>";
    document.body.appendChild(ov);
    ov.addEventListener("click", function (e) {
      if (e.target === ov) closeProModal();
    });
    ov.querySelector("#rkProCloseBtn").addEventListener("click", closeProModal);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeProModal();
    });
    return ov;
  }

  function openProModal(opts) {
    var ov = ensureModalRoot();
    var dlg = ov.querySelector(".rk-pro-dialog");
    var titleEl = ov.querySelector("#rkProModalTitle");
    var bodyEl = ov.querySelector("#rkProModalBody");

    dlg.classList.toggle("small", Boolean(opts && opts.small));
    titleEl.textContent = (opts && opts.title) || "RK Studio Dev";
    bodyEl.innerHTML = "";

    var content = opts && opts.content;
    if (typeof content === "string") {
      bodyEl.innerHTML = content;
    } else if (content instanceof Node) {
      bodyEl.appendChild(content);
    }

    requestAnimationFrame(function () {
      ov.classList.add("open");
    });
  }

  function closeProModal() {
    var ov = document.getElementById("rkProModalOverlay");
    if (ov) ov.classList.remove("open");
  }

  function proToast(msg, type) {
    var wrap = document.getElementById("rkProToastWrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "rkProToastWrap";
      document.body.appendChild(wrap);
    }
    var el = document.createElement("div");
    el.className = "rk-pro-toast " + (type || "info");
    el.textContent = String(msg || "");
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.opacity = "0";
      el.style.transform = "translateY(-8px)";
      el.style.transition = "all 0.2s ease";
      setTimeout(function () { el.remove(); }, 220);
    }, 3200);
  }

  function proConfirm(title, message, confirmLabel, isDanger) {
    return new Promise(function (resolve) {
      var box = document.createElement("div");
      box.className = "form-stack";
      box.innerHTML =
        '<p style="color:#cbd5e1;font-size:0.94rem;line-height:1.5;margin:0 0 16px;">' + esc(message) + "</p>" +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
          '<button type="button" class="btn btn-secondary" id="rkCfmNo">Cancel</button>' +
          '<button type="button" class="btn ' + (isDanger ? "btn-danger" : "btn-primary") + '" id="rkCfmYes">' + esc(confirmLabel || "Confirm") + "</button>" +
        "</div>";
      openProModal({ title: title || "Confirm Action", content: box, small: true });
      box.querySelector("#rkCfmNo").addEventListener("click", function () {
        closeProModal();
        resolve(false);
      });
      box.querySelector("#rkCfmYes").addEventListener("click", function () {
        closeProModal();
        resolve(true);
      });
    });
  }

  function openForgotPasswordModal(prefillEmail) {
    var box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="rk-sec-card">' +
        '<strong style="display:block;margin-bottom:6px;">Password Reset Link (Official Email)</strong>' +
        '<p style="color:#94a3b8;font-size:0.86rem;line-height:1.5;margin:0 0 12px;">Apna registered email daalein. Firebase turant aapke Gmail par password reset karne ka link bhej dega.</p>' +
        '<form id="rkResetForm" class="rk-gate-form">' +
          '<input type="email" id="rkResetEmail" required placeholder="you@gmail.com" value="' + esc(prefillEmail || "") + '" />' +
          '<button type="submit" class="btn btn-primary btn-full" id="rkResetSubmit">Send Reset Link</button>' +
        "</form>" +
        '<div id="rkResetStatus" style="margin-top:10px;font-size:0.84rem;font-weight:700;color:#4ade80;"></div>' +
      "</div>" +
      '<div class="rk-sec-card" style="margin-bottom:0;">' +
        '<strong style="display:block;margin-bottom:6px;">Email ya Account Yaad Nahi?</strong>' +
        '<p style="color:#94a3b8;font-size:0.84rem;line-height:1.5;margin:0;">Agar aapne Google se account banaya tha, toh pichli screen par <strong>Continue with Google</strong> dabakar apne phone ke Gmail se 1 tap mein wapas login kar sakte hain.</p>' +
      "</div>";

    openProModal({ title: "Account & Password Recovery", content: box, small: true });

    box.querySelector("#rkResetForm").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var em = box.querySelector("#rkResetEmail").value.trim();
      var btn = box.querySelector("#rkResetSubmit");
      var st = box.querySelector("#rkResetStatus");
      if (!em) return;
      btn.disabled = true;
      btn.textContent = "Sending link...";
      st.textContent = "";
      try {
        if (!window.firebase || !firebase.auth || !firebase.apps.length) {
          throw new Error("Auth ready nahi hai, 2 second baad try karein.");
        }
        await firebase.auth().sendPasswordResetEmail(em);
        st.style.color = "#4ade80";
        st.textContent = "Reset link bhej diya gaya hai! Apna Gmail Inbox aur Spam folder check karein.";
        proToast("Password reset email sent!", "success");
      } catch (err) {
        st.style.color = "#fca5a5";
        st.textContent = (err && err.message) || "Reset email nahi ja saka.";
        proToast(st.textContent, "danger");
      } finally {
        btn.disabled = false;
        btn.textContent = "Send Reset Link";
      }
    });
  }

  if (window.RKUI) {
    window.RKUI.openModal = openProModal;
    window.RKUI.closeModal = closeProModal;
    window.RKUI.toast = proToast;
    window.RKUI.confirmDialog = proConfirm;
  }

  window.RKProUI = {
    openModal: openProModal,
    closeModal: closeProModal,
    toast: proToast,
    confirm: proConfirm,
    openForgotPassword: openForgotPasswordModal
  };

  function isSignedIn() {
    if (window.RKDB && typeof RKDB.getUser === "function" && RKDB.getUser()) return true;
    if (window.firebase && firebase.auth && firebase.apps && firebase.apps.length && firebase.auth().currentUser) return true;
    return false;
  }

  function ensureGuestBar() {
    var bar = document.getElementById("rkGuestBar");
    if (bar) return bar;
    bar = document.createElement("div");
    bar.id = "rkGuestBar";
    bar.className = "rk-hidden";
    bar.innerHTML =
      '<span>Guest Preview — Downloads, Codebase &amp; Publish ke liye Sign In karein</span>' +
      '<button type="button" id="rkGuestSignInBtn">Sign In</button>';
    document.body.appendChild(bar);
    bar.querySelector("#rkGuestSignInBtn").addEventListener("click", function () {
      guestPreview = false;
      syncGateVisibility();
    });
    return bar;
  }

  function ensureAuthGate() {
    var gate = document.getElementById("rkAuthGate");
    if (gate) return gate;

    gate = document.createElement("section");
    gate.id = "rkAuthGate";
    gate.innerHTML =
      '<div class="rk-gate-shell">' +
        '<div class="rk-gate-brand">' +
          '<div class="rk-gate-logo-ring"><img src="assets/logo.png" alt="RK Studio Dev" onerror="this.style.display=\'none\'" /></div>' +
          '<span class="rk-gate-pill">RK STUDIO DEV • CLOUD HUB</span>' +
          '<h1>Build &amp; Ship Tools.</h1>' +
          '<p>Verified APKs, Termux Scripts, Source Codebases &amp; Developer APIs — apna free builder account banakar access karein.</p>' +
        "</div>" +
        '<div class="rk-gate-card">' +
          '<div class="rk-gate-tabs">' +
            '<button type="button" class="rk-gate-tab active" data-gmode="signin">Sign In</button>' +
            '<button type="button" class="rk-gate-tab" data-gmode="signup">Create Account</button>' +
          "</div>" +
          '<form class="rk-gate-form" id="rkGateForm">' +
            '<div class="rk-gate-field hidden" id="rkGateNameWrap">' +
              '<label>Developer Name</label>' +
              '<input type="text" id="rkGateName" placeholder="e.g. Rahul Kumar" autocomplete="name" />' +
            "</div>" +
            '<div class="rk-gate-field">' +
              '<label>Email Address</label>' +
              '<input type="email" id="rkGateEmail" required placeholder="you@gmail.com" autocomplete="email" />' +
            "</div>" +
            '<div class="rk-gate-field">' +
              '<label>Password</label>' +
              '<div class="rk-pass-wrap">' +
                '<input type="password" id="rkGatePass" required minlength="6" placeholder="Minimum 6 characters" autocomplete="current-password" />' +
                '<button type="button" class="rk-pass-eye" id="rkTogglePass" aria-label="Show Password">' +
                  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>' +
                "</button>" +
              "</div>" +
            "</div>" +
            '<div class="rk-forgot-row" id="rkForgotRow">' +
              '<button type="button" class="rk-link-btn" id="rkForgotBtn">Forgot Password / Recover Account?</button>' +
            "</div>" +
            '<button type="submit" class="btn btn-primary btn-full" id="rkGateSubmitBtn">Sign In to RK Studio Dev</button>' +
          "</form>" +
          '<div class="rk-gate-divider">or continue instantly</div>' +
          '<button type="button" class="rk-google-btn" id="rkGateGoogleBtn">' +
            '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.86-3c-1.07.72-2.44 1.15-3.42 1.15-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/></svg>' +
            '<span>Continue with Google</span>' +
          "</button>" +
        "</div>" +
        '<div class="rk-gate-foot">' +
          '<button type="button" class="rk-preview-link" id="rkGuestPreviewBtn">Preview Public Store (Read-Only)</button>' +
          '<div class="rk-gate-badges">' +
            '<span>SHA-256 Verified</span>' +
            '<span>Live Codebase</span>' +
            '<span>Dev API &amp; CLI</span>' +
          "</div>" +
        "</div>" +
      "</div>";

    document.body.appendChild(gate);

    var tabs = gate.querySelectorAll("[data-gmode]");
    var nameWrap = gate.querySelector("#rkGateNameWrap");
    var forgotRow = gate.querySelector("#rkForgotRow");
    var submitBtn = gate.querySelector("#rkGateSubmitBtn");
    var passInput = gate.querySelector("#rkGatePass");

    gate.querySelector("#rkTogglePass").addEventListener("click", function () {
      passInput.type = passInput.type === "password" ? "text" : "password";
    });

    gate.querySelector("#rkForgotBtn").addEventListener("click", function () {
      openForgotPasswordModal(gate.querySelector("#rkGateEmail").value.trim());
    });

    tabs.forEach(function (btn) {
      btn.addEventListener("click", function () {
        gateMode = btn.getAttribute("data-gmode");
        tabs.forEach(function (t) { t.classList.toggle("active", t === btn); });
        nameWrap.classList.toggle("hidden", gateMode !== "signup");
        forgotRow.classList.toggle("hidden", gateMode === "signup");
        submitBtn.textContent = gateMode === "signup" ? "Create Free Developer Account" : "Sign In to RK Studio Dev";
      });
    });

    gate.querySelector("#rkGateForm").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var email = gate.querySelector("#rkGateEmail").value.trim();
      var pass = passInput.value;
      var name = gate.querySelector("#rkGateName").value.trim();
      submitBtn.disabled = true;
      submitBtn.textContent = "Please wait...";
      try {
        if (!window.firebase || !firebase.auth || !firebase.apps.length) {
          throw new Error("Cloud Auth load ho raha hai, 2 second baad try karo.");
        }
        if (gateMode === "signup") {
          var cred = await firebase.auth().createUserWithEmailAndPassword(email, pass);
          if (name && cred.user && cred.user.updateProfile) {
            await cred.user.updateProfile({ displayName: name });
          }
          if (cred.user && cred.user.sendEmailVerification) {
            cred.user.sendEmailVerification().catch(function () {});
          }
          proToast("Account created! Verification email sent.", "success");
        } else {
          await firebase.auth().signInWithEmailAndPassword(email, pass);
          proToast("Signed in successfully!", "success");
        }
        guestPreview = false;
        syncGateVisibility();
      } catch (err) {
        proToast((err && err.message) || "Login failed.", "danger");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = gateMode === "signup" ? "Create Free Developer Account" : "Sign In to RK Studio Dev";
      }
    });

    gate.querySelector("#rkGateGoogleBtn").addEventListener("click", async function () {
      try {
        if (window.RKDB && typeof RKDB.signInWithGoogle === "function") {
          await RKDB.signInWithGoogle();
        } else if (window.firebase && firebase.auth) {
          var provider = new firebase.auth.GoogleAuthProvider();
          await firebase.auth().signInWithPopup(provider);
        }
        guestPreview = false;
        proToast("Google Sign-In successful!", "success");
        syncGateVisibility();
      } catch (err) {
        proToast((err && err.message) || "Google Sign-In cancelled.", "danger");
      }
    });

    gate.querySelector("#rkGuestPreviewBtn").addEventListener("click", function () {
      guestPreview = true;
      syncGateVisibility();
      proToast("Preview mode ON — Download ya Publish ke liye Sign In karein.", "warn");
    });

    return gate;
  }

  function syncGateVisibility() {
    var gate = ensureAuthGate();
    var guestBar = ensureGuestBar();
    var fab = document.getElementById("rkFabWrap");
    var loggedIn = isSignedIn();

    if (loggedIn) {
      gate.classList.add("rk-hidden");
      guestBar.classList.add("rk-hidden");
      document.body.classList.remove("rk-gate-locked");
      document.body.classList.remove("rk-guest-preview");
      if (fab) fab.classList.remove("rk-hidden");
    } else if (guestPreview) {
      gate.classList.add("rk-hidden");
      guestBar.classList.remove("rk-hidden");
      document.body.classList.remove("rk-gate-locked");
      document.body.classList.add("rk-guest-preview");
      if (fab) fab.classList.add("rk-hidden");
    } else {
      gate.classList.remove("rk-hidden");
      guestBar.classList.add("rk-hidden");
      document.body.classList.add("rk-gate-locked");
      document.body.classList.remove("rk-guest-preview");
      if (fab) fab.classList.add("rk-hidden");
    }
  }

  document.addEventListener("click", function (ev) {
    if (isSignedIn() || !guestPreview) return;
    var target = ev.target && ev.target.closest ? ev.target.closest("button, a") : null;
    if (!target) return;
    if (target.closest("#rkGuestBar") || target.closest("#rkAuthGate") || target.closest("#rkProModalOverlay")) return;

    var txt = (target.textContent || "").toLowerCase();
    var isLockedAction =
      Boolean(target.closest(".app-card")) ||
      /download|install|publish|new release|studio|token|api|sign in|login|save|star|codebase|admin/.test(txt);

    if (isLockedAction) {
      ev.preventDefault();
      ev.stopPropagation();
      guestPreview = false;
      syncGateVisibility();
      proToast("Download, Codebase aur Publish unlock karne ke liye Sign In karo.", "warn");
    }
  }, true);

  function boot() {
    ensureAuthGate();
    ensureGuestBar();
    syncGateVisibility();

    if (window.firebase && firebase.auth && firebase.apps && firebase.apps.length) {
      firebase.auth().onAuthStateChanged(function () {
        syncGateVisibility();
      });
    }
    setInterval(syncGateVisibility, 900);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    setTimeout(boot, 60);
  }
})();
