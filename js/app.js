(function () {
  const CATEGORIES = ["All", "IDEs", "Compilers", "Terminals", "Apps", "Tools", "Scripts", "Web", "Games"];
  const NAV_ITEMS = [
    { id: "explore", label: "Explore", icon: "compass" },
    { id: "trending", label: "Trending", icon: "flame" },
    { id: "studio", label: "My Studio", icon: "layers" },
    { id: "saved", label: "Saved", icon: "bookmark" }
  ];

  const state = {
    apps: [],
    loading: true,
    navTab: "explore",
    studioTab: "releases",
    category: "All",
    search: "",
    sort: "featured",
    devFilter: null
  };

  let deferredInstallPrompt = null;

  function getCallbacks() {
    return {
      refresh: refreshApps,
      download: triggerDownload,
      openAuth: openAuthModal,
      openDetails: openDetailsById
    };
  }

  function updateStaticChrome() {
    const logoSlot = document.getElementById("brandLogoSlot");
    if (logoSlot && !logoSlot.dataset.ready) {
      logoSlot.dataset.ready = "1";
      const img = document.createElement("img");
      img.src = "assets/logo.png";
      img.alt = "RK Studio Dev";
      img.onerror = function () { logoSlot.innerHTML = RKIcons.get("brand"); };
      logoSlot.innerHTML = "";
      logoSlot.appendChild(img);
    }

    document.getElementById("guideTopBtn").innerHTML = RKIcons.get("book");
    document.getElementById("searchToggleBtn").innerHTML = RKIcons.get("search");
    document.getElementById("searchIconSlot").innerHTML = RKIcons.get("search");
    document.getElementById("clearSearchBtn").innerHTML = RKIcons.get("close");

    const ytBtn = document.getElementById("ytChannelBtn");
    if (ytBtn) ytBtn.innerHTML = RKIcons.get("youtube") + "<span>YouTube Channel</span>";
    const pwaBtn = document.getElementById("pwaInstallBtn");
    if (pwaBtn) pwaBtn.innerHTML = RKIcons.get("download") + "<span>Install Hub App</span>";

    const user = RKDB.getUser();
    const authBtn = document.getElementById("authActionBtn");
    authBtn.innerHTML = RKIcons.get("user") + "<span>" + RKUI.escapeHtml(user ? user.name : "Sign In") + "</span>";
  }

  function renderNavBars() {
    const bNav = document.getElementById("bottomNav");
    const dNav = document.getElementById("desktopNav");
    bNav.innerHTML = "";
    dNav.innerHTML = "";

    NAV_ITEMS.forEach(function (it) {
      const mBtn = document.createElement("button");
      mBtn.type = "button";
      mBtn.className = "bnav-btn" + (state.navTab === it.id ? " active" : "");
      mBtn.innerHTML = RKIcons.get(it.icon) + "<span>" + it.label + "</span>";
      mBtn.addEventListener("click", function () { switchTab(it.id); });
      bNav.appendChild(mBtn);

      const tBtn = document.createElement("button");
      tBtn.type = "button";
      tBtn.className = "dnav-btn" + (state.navTab === it.id ? " active" : "");
      tBtn.innerHTML = RKIcons.get(it.icon) + "<span>" + it.label + "</span>";
      tBtn.addEventListener("click", function () { switchTab(it.id); });
      dNav.appendChild(tBtn);
    });
  }

  function switchTab(tabId) {
    state.navTab = tabId;
    state.devFilter = null;
    renderNavBars();
    renderActiveView();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderCategories() {
    const strip = document.getElementById("categoryStrip");
    strip.innerHTML = "";
    CATEGORIES.forEach(function (cat) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip" + (state.category === cat ? " active" : "");
      btn.textContent = cat;
      btn.addEventListener("click", function () {
        state.category = cat;
        renderCategories();
        renderActiveView();
      });
      strip.appendChild(btn);
    });
  }

  function renderStats() {
    const approved = state.apps.filter(function (a) { return a.status === "approved"; });
    const downloads = approved.reduce(function (s, a) { return s + (a.downloads || 0); }, 0);
    const devs = new Set(approved.map(function (a) { return a.authorUid || a.authorName; }));

    document.getElementById("statApps").textContent = String(approved.length);
    document.getElementById("statDownloads").textContent = String(downloads);
    document.getElementById("statDevs").textContent = String(devs.size);
  }

  function renderSpotlight() {
    const slot = document.getElementById("spotlightSection");
    const show = state.navTab === "explore" && state.category === "All" && !state.search.trim() && !state.devFilter;
    const featured = state.apps.find(function (a) { return a.status === "approved" && a.featured; });

    if (!show || !featured) {
      slot.classList.add("hidden");
      slot.innerHTML = "";
      return;
    }

    slot.classList.remove("hidden");
    slot.innerHTML =
      '<div class="spotlight-card">' +
        '<div class="spotlight-inner">' +
          '<div class="spotlight-left">' +
            '<div class="spotlight-icon">' + RKStudioModals.renderIconHtml(featured) + "</div>" +
            "<div>" +
              '<span class="spotlight-kicker">FEATURED SPOTLIGHT</span>' +
              '<div class="app-title-row">' +
                '<h2 class="app-title">' + RKUI.escapeHtml(featured.name) + "</h2>" +
                '<span class="badge badge-official">' + RKIcons.get("check") + "Official</span>" +
                '<span class="badge badge-version">' + RKUI.escapeHtml(featured.version) + "</span>" +
              "</div>" +
              '<p style="color:var(--text-muted);font-size:0.9rem;margin-top:4px;max-width:560px;">' + RKUI.escapeHtml(featured.description) + "</p>" +
            "</div>" +
          "</div>" +
          '<div class="action-row" style="margin-top:0;">' +
            '<button type="button" class="btn btn-primary" id="spotInstallBtn">' + RKIcons.get("download") + "<span>Install (" + RKUI.escapeHtml(featured.size) + ")</span></button>" +
            '<button type="button" class="btn btn-secondary" id="spotDetailsBtn">' + RKIcons.get("info") + "<span>Details</span></button>" +
          "</div>" +
        "</div>" +
      "</div>";

    slot.querySelector("#spotInstallBtn").addEventListener("click", function () { triggerDownload(featured, featured.downloadUrl); });
    slot.querySelector("#spotDetailsBtn").addEventListener("click", function () { openDetailsById(featured.id); });
  }

  function renderFABs() {
    const root = document.getElementById("fabRoot");
    root.innerHTML = "";
    const user = RKDB.getUser();
    const theme = document.documentElement.getAttribute("data-theme") || "dark";

    root.appendChild(RKUI.createCircularFAB({
      id: "fabTheme",
      label: "Switch Theme",
      icon: theme === "dark" ? "sun" : "moon",
      variant: "secondary",
      onClick: function () { RKUI.toggleTheme(); renderFABs(); }
    }));

    if (user && user.isAdmin) {
      const pendingCount = state.apps.filter(function (a) {
        return a.status === "pending" || (a.reports && a.reports.length > 0);
      }).length;
      root.appendChild(RKUI.createCircularFAB({
        id: "fabAdmin",
        label: "Admin Control",
        icon: "shield",
        variant: "warn",
        badgeCount: pendingCount,
        onClick: openAdminModal
      }));
    }

    root.appendChild(RKUI.createCircularFAB({
      id: "fabPublish",
      label: "Publish App or Tool",
      icon: "plus",
      onClick: function () {
        if (!RKDB.getUser()) {
          RKUI.toast("Publish karne ke liye Sign In karo.");
          openAuthModal();
          return;
        }
        RKStudioModals.openPublishModal(getCallbacks());
      }
    }));
  }

  function getFilteredApps() {
    const user = RKDB.getUser();
    const q = state.search.trim().toLowerCase();

    const list = state.apps.filter(function (app) {
      const isOwner = user && app.authorUid === user.uid;
      if (app.status !== "approved" && !isOwner) return false;
      if (state.navTab === "saved" && !RKDB.isBookmarked(app.id)) return false;
      if (state.navTab === "explore" && state.category !== "All" && app.category !== state.category) return false;
      if (state.devFilter && app.authorName !== state.devFilter) return false;
      if (q) {
        const hay = [app.name, app.packageName, app.category, app.fileType, app.authorName, app.description].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    const effectiveSort = state.navTab === "trending" ? "downloads" : state.sort;
    list.sort(function (a, b) {
      if (effectiveSort === "downloads") return ((b.downloads || 0) + (b.stars || 0) * 3) - ((a.downloads || 0) + (a.stars || 0) * 3);
      if (effectiveSort === "stars") return (b.stars || 0) - (a.stars || 0);
      if (effectiveSort === "newest") return (b.createdAt || 0) - (a.createdAt || 0);
      if (Boolean(b.featured) !== Boolean(a.featured)) return b.featured ? 1 : -1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    return list;
  }

  function buildAppCard(app) {
    const starred = RKDB.hasStarred(app.id);
    const card = document.createElement("article");
    card.className = "app-card" + (app.featured ? " featured-card" : "");

    const badges = [];
    if (app.isOfficial) badges.push('<span class="badge badge-official">' + RKIcons.get("check") + "Official</span>");
    if (app.featured) badges.push('<span class="badge badge-featured">Featured</span>');
    if (app.status === "pending") badges.push('<span class="badge badge-pending">Pending</span>');

    card.innerHTML =
      '<div class="app-card-head">' +
        '<div class="app-icon-box">' + RKStudioModals.renderIconHtml(app) + "</div>" +
        '<div class="app-meta">' +
          '<div class="app-title-row">' +
            '<h3 class="app-title">' + RKUI.escapeHtml(app.name) + "</h3>" +
            badges.join("") +
          "</div>" +
          '<button type="button" class="app-dev-btn">by ' + RKUI.escapeHtml(app.authorName) + "</button>" +
        "</div>" +
      "</div>" +
      '<p class="app-desc">' + RKUI.escapeHtml(app.description) + "</p>" +
      '<div class="app-specs">' +
        '<span class="spec-pill">' + RKUI.escapeHtml(app.version) + "</span>" +
        '<span class="spec-pill">' + RKUI.escapeHtml(app.fileType) + " • " + RKUI.escapeHtml(app.size) + "</span>" +
        '<span class="spec-pill">' + RKIcons.get("download") + "<span>" + (app.downloads || 0) + "</span></span>" +
        '<span class="spec-pill">' + RKIcons.get("starFill") + "<span>" + (app.stars || 0) + "</span></span>" +
      "</div>" +
      '<div class="app-actions">' +
        '<button type="button" class="btn btn-primary" data-action="download">' + RKIcons.get("download") + "<span>Install</span></button>" +
        '<button type="button" class="btn btn-secondary" data-action="star" aria-label="Star">' + RKIcons.get(starred ? "starFill" : "star") + "</button>" +
        '<button type="button" class="btn btn-secondary" data-action="details">' + RKIcons.get("info") + "<span>Details</span></button>" +
      "</div>";

    card.querySelector(".app-dev-btn").addEventListener("click", function () {
      state.navTab = "explore";
      state.devFilter = app.authorName;
      renderNavBars();
      renderActiveView();
    });
    card.querySelector('[data-action="download"]').addEventListener("click", function () { triggerDownload(app, app.downloadUrl); });
    card.querySelector('[data-action="star"]').addEventListener("click", async function () {
      await RKDB.toggleStar(app.id);
      await refreshApps();
    });
    card.querySelector('[data-action="details"]').addEventListener("click", function () { openDetailsById(app.id); });
    return card;
  }

  function renderGrid() {
    const grid = document.getElementById("appsGrid");
    if (state.loading) {
      grid.innerHTML = '<div class="skeleton-card"></div><div class="skeleton-card"></div><div class="skeleton-card"></div>';
      return;
    }

    const list = getFilteredApps();
    const devBanner = document.getElementById("devFilterBanner");

    if (state.devFilter) {
      const devApps = state.apps.filter(function (a) { return a.authorName === state.devFilter && a.status === "approved"; });
      const dlSum = devApps.reduce(function (s, a) { return s + (a.downloads || 0); }, 0);
      const stSum = devApps.reduce(function (s, a) { return s + (a.stars || 0); }, 0);
      devBanner.classList.remove("hidden");
      document.getElementById("devAvatarSlot").textContent = state.devFilter.slice(0, 2).toUpperCase();
      document.getElementById("devFilterName").textContent = state.devFilter;
      document.getElementById("devFilterStats").textContent = devApps.length + " Releases • " + dlSum + " Installs • " + stSum + " Stars";
      document.getElementById("feedHeading").textContent = "Published by " + state.devFilter;
    } else {
      devBanner.classList.add("hidden");
      if (state.navTab === "trending") document.getElementById("feedHeading").textContent = "Trending Releases";
      else if (state.navTab === "saved") document.getElementById("feedHeading").textContent = "Saved Library";
      else document.getElementById("feedHeading").textContent = state.category === "All" ? "Explore Releases" : state.category;
    }

    document.getElementById("resultCount").textContent = String(list.length);
    grid.innerHTML = "";

    if (!list.length) {
      grid.innerHTML =
        '<div class="empty-state">' +
          "<h3>" + (state.navTab === "saved" ? "No saved apps yet" : "No releases found") + "</h3>" +
          "<p>" + (state.navTab === "saved" ? "Open any app Details and tap Save to keep it here." : "Be the first developer to publish in this section.") + "</p>" +
          '<button type="button" class="btn btn-primary" id="emptyActBtn">' + RKIcons.get("plus") + "<span>Publish Release</span></button>" +
        "</div>";
      grid.querySelector("#emptyActBtn").addEventListener("click", function () {
        if (!RKDB.getUser()) openAuthModal();
        else RKStudioModals.openPublishModal(getCallbacks());
      });
      return;
    }

    list.forEach(function (app) { grid.appendChild(buildAppCard(app)); });
  }

  function renderMyStudio() {
    const box = document.getElementById("myStudioSection");
    const user = RKDB.getUser();

    if (!user) {
      const demos = RKDB.getDemoAccounts();
      box.innerHTML =
        '<div class="empty-state">' +
          "<h3>Your RK Studio Dev Workspace</h3>" +
          "<p>Sign in once — API Keys, PAT Token Generator, Codebase, aur Multi-User Publishing yahin milega.</p>" +
          '<div class="action-row" style="justify-content:center;">' +
            '<button type="button" class="btn btn-primary" id="studioLoginBtn">' + RKIcons.get("user") + "<span>Sign In / Create Account</span></button>" +
          "</div>" +
          (!RKDB.isCloudMode()
            ? '<div class="detail-block" style="margin-top:20px;text-align:left;"><h4>1-Tap Test Community Accounts (Dekho Users Kaise Dekhenge)</h4><div class="action-row">' +
                demos.map(function (d) {
                  return '<button type="button" class="btn ' + (d.isAdmin ? "btn-warn" : "btn-secondary") + '" data-demo-uid="' + RKUI.escapeHtml(d.uid) + '">' + RKUI.escapeHtml(d.name) + "</button>";
                }).join("") +
              "</div></div>"
            : "") +
        "</div>";
      box.querySelector("#studioLoginBtn").addEventListener("click", openAuthModal);
      box.querySelectorAll("[data-demo-uid]").forEach(function (b) {
        b.addEventListener("click", async function () {
          await RKDB.demoSignIn(b.getAttribute("data-demo-uid"));
          RKUI.toast("Switched to " + b.textContent, "success");
          await refreshApps();
        });
      });
      return;
    }

    const mine = state.apps.filter(function (a) { return a.authorUid === user.uid; });
    const totalDl = mine.reduce(function (s, a) { return s + (a.downloads || 0); }, 0);
    const totalStars = mine.reduce(function (s, a) { return s + (a.stars || 0); }, 0);

    box.innerHTML =
      '<div class="hero-card">' +
        '<div class="row-between" style="margin-bottom:14px;">' +
          "<div><h2>" + RKUI.escapeHtml(user.name) + '</h2><p style="color:var(--text-muted);font-size:0.86rem;">' + RKUI.escapeHtml(user.email) + "</p></div>" +
          '<div class="action-row" style="margin-top:0;">' +
            '<button type="button" class="btn btn-primary" id="studioPubBtn">' + RKIcons.get("plus") + "<span>New Release</span></button>" +
            (user.isAdmin ? '<button type="button" class="btn btn-warn" id="studioAdminBtn">' + RKIcons.get("shield") + "<span>Admin &amp; Cloud</span></button>" : "") +
          "</div>" +
        "</div>" +
        '<div class="stats-grid" style="margin-bottom:16px;">' +
          '<div class="stat-box"><span class="stat-value">' + mine.length + '</span><span class="stat-label">MY APPS</span></div>' +
          '<div class="stat-box"><span class="stat-value">' + totalDl + '</span><span class="stat-label">INSTALLS</span></div>' +
          '<div class="stat-box"><span class="stat-value">' + totalStars + '</span><span class="stat-label">STARS</span></div>' +
        "</div>" +
        '<div class="hub-tabs">' +
          '<button type="button" class="hub-tab ' + (state.studioTab === "releases" ? "active" : "") + '" data-stab="releases">' + RKIcons.get("layers") + "<span>My Releases</span></button>" +
          '<button type="button" class="hub-tab ' + (state.studioTab === "tokens" ? "active" : "") + '" data-stab="tokens">' + RKIcons.get("key") + "<span>API &amp; Tokens</span></button>" +
          '<button type="button" class="hub-tab ' + (state.studioTab === "community" ? "active" : "") + '" data-stab="community">' + RKIcons.get("users") + "<span>Builders</span></button>" +
        "</div>" +
      "</div>" +
      '<div id="studioTabContent"></div>';

    box.querySelector("#studioPubBtn").addEventListener("click", function () {
      RKStudioModals.openPublishModal(getCallbacks());
    });
    const admBtn = box.querySelector("#studioAdminBtn");
    if (admBtn) admBtn.addEventListener("click", openAdminModal);

    box.querySelectorAll("[data-stab]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.studioTab = b.getAttribute("data-stab");
        renderMyStudio();
      });
    });

    const content = box.querySelector("#studioTabContent");
    if (state.studioTab === "tokens") {
      RKDevTokens.renderPanel(content, user, state.apps, renderMyStudio);
    } else if (state.studioTab === "community") {
      renderBuildersDirectory(content, user);
    } else {
      content.innerHTML =
        '<div class="section-head"><h2>My Published Releases</h2><span class="result-count">' + mine.length + "</span></div>" +
        '<div class="apps-grid" id="myAppsGrid"></div>';
      const myGrid = content.querySelector("#myAppsGrid");
      if (!mine.length) {
        myGrid.innerHTML = '<div class="empty-state"><h3>No releases yet</h3><p>Tap New Release to publish your first APK, script, or tool.</p></div>';
      } else {
        mine.forEach(function (a) { myGrid.appendChild(buildAppCard(a)); });
      }
    }
  }

  function renderBuildersDirectory(container, currentUser) {
    const byDev = {};
    state.apps.forEach(function (a) {
      if (a.status !== "approved") return;
      const key = a.authorName || "Developer";
      if (!byDev[key]) byDev[key] = { name: key, uid: a.authorUid, apps: 0, downloads: 0, stars: 0, official: false };
      byDev[key].apps++;
      byDev[key].downloads += (a.downloads || 0);
      byDev[key].stars += (a.stars || 0);
      if (a.isOfficial) byDev[key].official = true;
    });
    const builders = Object.values(byDev);
    const demos = RKDB.getDemoAccounts();

    container.innerHTML =
      (!RKDB.isCloudMode()
        ? '<div class="hero-card">' +
            '<h3 style="margin-bottom:8px;">Switch Demo Account (Multi-User Test)</h3>' +
            '<p style="color:var(--text-muted);font-size:0.86rem;margin-bottom:12px;">Kisi bhi account mein 1 tap mein switch karke dekho ki doosre developers ko site aur unke khud ke apps kaise dikhte hain:</p>' +
            '<div class="action-row" style="margin-top:0;">' +
              demos.map(function (d) {
                const active = currentUser && currentUser.uid === d.uid;
                return '<button type="button" class="btn ' + (active ? "btn-primary" : "btn-secondary") + '" data-swdemo="' + RKUI.escapeHtml(d.uid) + '">' + RKUI.escapeHtml(d.name) + (active ? " (Active)" : "") + "</button>";
              }).join("") +
            "</div>" +
          "</div>"
        : "") +
      '<div class="section-head"><h2>Active Builders on RK Studio Dev</h2><span class="result-count">' + builders.length + "</span></div>" +
      '<div class="apps-grid">' +
        builders.map(function (b) {
          return (
            '<div class="app-card">' +
              '<div class="app-card-head">' +
                '<div class="dev-avatar">' + RKUI.escapeHtml(b.name.slice(0, 2).toUpperCase()) + "</div>" +
                '<div class="app-meta">' +
                  '<div class="app-title-row"><h3 class="app-title">' + RKUI.escapeHtml(b.name) + "</h3>" + (b.official ? '<span class="badge badge-official">Official</span>' : "") + "</div>" +
                  '<p style="color:var(--text-muted);font-size:0.84rem;margin-top:4px;">' + b.apps + " Releases • " + b.downloads + " Installs • " + b.stars + " Stars</p>" +
                "</div>" +
              "</div>" +
              '<div class="action-row" style="margin-top:0;">' +
                '<button type="button" class="btn btn-primary btn-full" data-viewdev="' + RKUI.escapeHtml(b.name) + '">View Public Profile &amp; Codebases</button>' +
              "</div>" +
            "</div>"
          );
        }).join("") +
      "</div>";

    container.querySelectorAll("[data-swdemo]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        await RKDB.demoSignIn(btn.getAttribute("data-swdemo"));
        RKUI.toast("Account switched!", "success");
        await refreshApps();
      });
    });

    container.querySelectorAll("[data-viewdev]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.navTab = "explore";
        state.devFilter = btn.getAttribute("data-viewdev");
        renderNavBars();
        renderActiveView();
      });
    });
  }

  function renderActiveView() {
    const hero = document.getElementById("heroSection");
    const feed = document.getElementById("storeFeedSection");
    const studio = document.getElementById("myStudioSection");

    if (state.navTab === "studio") {
      hero.classList.add("hidden");
      feed.classList.add("hidden");
      document.getElementById("spotlightSection").classList.add("hidden");
      document.getElementById("devFilterBanner").classList.add("hidden");
      studio.classList.remove("hidden");
      renderMyStudio();
    } else {
      studio.classList.add("hidden");
      feed.classList.remove("hidden");
      hero.classList.toggle("hidden", state.navTab !== "explore");
      renderSpotlight();
      renderGrid();
    }
  }

  function openDetailsById(appId) {
    const app = state.apps.find(function (a) { return a.id === appId; });
    if (app) RKStudioModals.openDetailsModal(app, getCallbacks());
  }

  async function triggerDownload(app, url) {
    const clean = RKUI.safeUrl(url);
    if (!clean) { RKUI.toast("Invalid download URL.", "danger"); return; }
    window.open(clean, "_blank", "noopener,noreferrer");
    RKUI.toast("Downloading " + app.name + "...", "success");
    try {
      await RKDB.incrementDownload(app.id);
      await refreshApps();
    } catch (e) { /* ignore */ }
  }

  function openAuthModal() {
    const user = RKDB.getUser();
    if (user) {
      const wrap = document.createElement("div");
      wrap.className = "form-stack";
      wrap.innerHTML =
        '<div class="detail-block"><h4>Account</h4><p><strong>' + RKUI.escapeHtml(user.name) + "</strong> (" + RKUI.escapeHtml(user.email) + ")</p></div>" +
        '<div class="action-row" style="margin-top:0;">' +
          '<button type="button" class="btn btn-primary" id="goStudioBtn">Open My Studio</button>' +
          (user.isAdmin ? '<button type="button" class="btn btn-warn" id="openAdminProfBtn">Admin &amp; Cloud</button>' : "") +
          '<button type="button" class="btn btn-danger" id="signOutBtn">Sign Out</button>' +
        "</div>";
      RKUI.openModal({ title: "Developer Account", content: wrap, small: true });

      wrap.querySelector("#goStudioBtn").addEventListener("click", function () {
        RKUI.closeModal();
        switchTab("studio");
      });
      const adm = wrap.querySelector("#openAdminProfBtn");
      if (adm) adm.addEventListener("click", openAdminModal);
      wrap.querySelector("#signOutBtn").addEventListener("click", async function () {
        await RKDB.signOut();
        RKUI.closeModal();
        RKUI.toast("Signed out.");
        await refreshApps();
      });
      return;
    }

    let registerMode = false;
    const wrap = document.createElement("div");
    wrap.className = "form-stack";

    function renderForm() {
      wrap.innerHTML =
        '<form id="authForm" class="form-stack">' +
          (registerMode ? '<div class="field"><label>Developer Name</label><input type="text" id="authName" required placeholder="Your public name" /></div>' : "") +
          '<div class="field"><label>Email</label><input type="email" id="authEmail" required placeholder="you@example.com" /></div>' +
          '<div class="field"><label>Password</label><input type="password" id="authPass" required minlength="6" placeholder="Min 6 characters" /></div>' +
          '<button type="submit" class="btn btn-primary btn-full">' + (registerMode ? "Create Free Account" : "Sign In") + "</button>" +
        "</form>" +
        (RKDB.isCloudMode()
          ? '<button type="button" class="btn btn-secondary btn-full" id="googleAuthBtn">Continue with Google</button>'
          : '<div class="detail-block"><h4>1-Tap Demo Community Accounts</h4><div class="action-row" style="margin-top:0;">' +
              RKDB.getDemoAccounts().map(function (d) {
                return '<button type="button" class="btn ' + (d.isAdmin ? "btn-warn" : "btn-secondary") + '" data-quickdemo="' + RKUI.escapeHtml(d.uid) + '">' + RKUI.escapeHtml(d.name) + "</button>";
              }).join("") +
            "</div></div>") +
        '<button type="button" class="btn btn-secondary btn-full" id="toggleAuthBtn">' +
          (registerMode ? "Already have an account? Sign In" : "New builder? Create Free Account") +
        "</button>";

      wrap.querySelector("#authForm").addEventListener("submit", async function (ev) {
        ev.preventDefault();
        try {
          const nameEl = wrap.querySelector("#authName");
          await RKDB.signIn(wrap.querySelector("#authEmail").value, wrap.querySelector("#authPass").value, registerMode, nameEl ? nameEl.value : "");
          RKUI.closeModal();
          RKUI.toast("Welcome to RK Studio Dev!", "success");
          await refreshApps();
        } catch (err) { RKUI.toast(err.message || "Auth failed.", "danger"); }
      });

      wrap.querySelector("#toggleAuthBtn").addEventListener("click", function () { registerMode = !registerMode; renderForm(); });

      const gBtn = wrap.querySelector("#googleAuthBtn");
      if (gBtn) gBtn.addEventListener("click", async function () {
        try { await RKDB.signInWithGoogle(); RKUI.closeModal(); RKUI.toast("Signed in!", "success"); await refreshApps(); }
        catch (err) { RKUI.toast(err.message, "danger"); }
      });

      wrap.querySelectorAll("[data-quickdemo]").forEach(function (btn) {
        btn.addEventListener("click", async function () {
          await RKDB.demoSignIn(btn.getAttribute("data-quickdemo"));
          RKUI.closeModal();
          RKUI.toast("Signed in as " + btn.textContent, "success");
          await refreshApps();
        });
      });
    }

    renderForm();
    RKUI.openModal({ title: "RK Studio Dev Account", content: wrap, small: true });
  }

  function openAdminModal() {
    const user = RKDB.getUser();
    if (!user || !user.isAdmin) { RKUI.toast("Admin only.", "danger"); return; }

    const reqApproval = RKDB.getSettings().requireApproval;
    const pending = state.apps.filter(function (a) { return a.status === "pending"; });
    const reported = state.apps.filter(function (a) { return a.reports && a.reports.length > 0; });
    const live = state.apps.filter(function (a) { return a.status === "approved"; });

    const wrap = document.createElement("div");
    wrap.className = "form-stack";
    wrap.innerHTML =
      '<div class="action-row" style="margin-top:0;">' +
        '<button type="button" class="btn btn-primary btn-full" id="openInfraBtn">' + RKIcons.get("cloud") + "<span>Cloud, Firebase &amp; Invisible Edge Engine Setup</span></button>" +
      "</div>" +
      '<div class="detail-block"><h4>Catalog Backup &amp; Cloud Migration</h4>' +
        '<div class="action-row" style="margin-top:0;">' +
          '<button type="button" class="btn btn-secondary" id="admExportBtn">' + RKIcons.get("database") + "<span>Export JSON Backup</span></button>" +
          '<input type="file" id="admImportFile" accept="application/json" class="hidden" />' +
          '<button type="button" class="btn btn-secondary" id="admImportBtn">' + RKIcons.get("upload") + "<span>Restore / Push Backup</span></button>" +
        "</div>" +
      "</div>" +
      '<div class="switch-bar">' +
        '<div><strong>Moderation Queue</strong><p style="color:var(--text-muted);font-size:0.82rem;">Approve new community uploads before going live.</p></div>' +
        '<button type="button" class="btn ' + (reqApproval ? "btn-success" : "btn-secondary") + '" id="toggleAppBtn">' + (reqApproval ? "ON" : "OFF") + "</button>" +
      "</div>" +
      '<div class="detail-block"><h4>Pending Queue (' + pending.length + ")</h4>" +
        (pending.length ? pending.map(function (a) {
          const sid = RKUI.escapeHtml(a.id);
          return '<div class="admin-row"><strong>' + RKUI.escapeHtml(a.name) + " (" + RKUI.escapeHtml(a.version) + ")</strong> — " + RKUI.escapeHtml(a.authorName) +
            '<div class="action-row"><button type="button" class="btn btn-success" data-adm="approve" data-id="' + sid + '">Approve</button><button type="button" class="btn btn-danger" data-adm="delete" data-id="' + sid + '">Reject</button></div></div>';
        }).join("") : '<p style="color:var(--text-muted);">No pending uploads.</p>') +
      "</div>" +
      '<div class="detail-block"><h4>Reports (' + reported.length + ")</h4>" +
        (reported.length ? reported.map(function (a) {
          const sid = RKUI.escapeHtml(a.id);
          return '<div class="admin-row"><strong>' + RKUI.escapeHtml(a.name) + "</strong>: " + RKUI.escapeHtml(a.reports[0].reason) +
            '<div class="action-row"><button type="button" class="btn btn-secondary" data-adm="clearReports" data-id="' + sid + '">Dismiss</button><button type="button" class="btn btn-danger" data-adm="delete" data-id="' + sid + '">Delete</button></div></div>';
        }).join("") : '<p style="color:var(--text-muted);">No active reports.</p>') +
      "</div>" +
      '<div class="detail-block"><h4>Live Releases (' + live.length + ")</h4>" +
        live.map(function (a) {
          const sid = RKUI.escapeHtml(a.id);
          return '<div class="admin-row row-between"><strong>' + RKUI.escapeHtml(a.name) + '</strong><div class="action-row" style="margin-top:0;">' +
            '<button type="button" class="btn ' + (a.featured ? "btn-warn" : "btn-secondary") + '" data-adm="feature" data-id="' + sid + '">' + (a.featured ? "Unfeature" : "Feature") + "</button>" +
            '<button type="button" class="btn ' + (a.isOfficial ? "btn-primary" : "btn-secondary") + '" data-adm="official" data-id="' + sid + '">Official</button>' +
            '<button type="button" class="btn btn-danger" data-adm="delete" data-id="' + sid + '">Del</button></div></div>';
        }).join("") +
      "</div>";

    RKUI.openModal({ title: "RK Studio Dev Admin Control", content: wrap });

    wrap.querySelector("#openInfraBtn").addEventListener("click", function () { RKCloudHub.open(refreshApps); });
    wrap.querySelector("#admExportBtn").addEventListener("click", function () { RKExtras.exportCatalogJson(state.apps); });

    const impInput = wrap.querySelector("#admImportFile");
    wrap.querySelector("#admImportBtn").addEventListener("click", function () { impInput.click(); });
    impInput.addEventListener("change", async function () {
      const f = impInput.files && impInput.files[0];
      if (!f) return;
      try {
        const list = await RKExtras.parseBackupFile(f);
        const count = await RKDB.importBackupApps(list);
        RKUI.toast(count + " releases restored!", "success");
        await refreshApps();
        openAdminModal();
      } catch (err) { RKUI.toast(err.message, "danger"); }
    });

    wrap.querySelector("#toggleAppBtn").addEventListener("click", async function () {
      await RKDB.setRequireApproval(!reqApproval);
      RKUI.toast("Queue setting updated.", "success");
      openAdminModal();
    });

    wrap.querySelectorAll("[data-adm]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        const act = btn.getAttribute("data-adm");
        const id = btn.getAttribute("data-id");
        const target = state.apps.find(function (x) { return x.id === id; });
        if (!target) return;
        try {
          if (act === "approve") await RKDB.moderateApp(id, { status: "approved" });
          else if (act === "feature") await RKDB.moderateApp(id, { featured: !target.featured });
          else if (act === "official") await RKDB.moderateApp(id, { isOfficial: !target.isOfficial });
          else if (act === "clearReports") await RKDB.moderateApp(id, { reports: [] });
          else if (act === "delete") await RKDB.deleteApp(id);
          await refreshApps();
          openAdminModal();
        } catch (err) { RKUI.toast(err.message, "danger"); }
      });
    });
  }

  async function refreshApps() {
    state.apps = await RKDB.getApps();
    state.loading = false;
    updateStaticChrome();
    renderStats();
    renderFABs();
    renderActiveView();
  }

  function bindEvents() {
    document.getElementById("brandHomeBtn").addEventListener("click", function () {
      state.navTab = "explore";
      state.category = "All";
      state.devFilter = null;
      state.search = "";
      document.getElementById("searchInput").value = "";
      document.getElementById("clearSearchBtn").classList.add("hidden");
      renderNavBars();
      renderCategories();
      renderActiveView();
    });

    document.getElementById("authActionBtn").addEventListener("click", openAuthModal);
    document.getElementById("guideTopBtn").addEventListener("click", RKStudioModals.openInstallGuide);

    document.getElementById("footerAboutBtn").addEventListener("click", function () { RKExtras.openPolicyModal("about"); });
    document.getElementById("footerSafetyBtn").addEventListener("click", function () { RKExtras.openPolicyModal("safety"); });
    document.getElementById("footerRulesBtn").addEventListener("click", function () { RKExtras.openPolicyModal("rules"); });

    const drawer = document.getElementById("searchDrawer");
    const searchInput = document.getElementById("searchInput");
    const clearBtn = document.getElementById("clearSearchBtn");

    document.getElementById("searchToggleBtn").addEventListener("click", function () {
      drawer.classList.toggle("hidden");
      if (!drawer.classList.contains("hidden")) searchInput.focus();
    });

    searchInput.addEventListener("input", function () {
      state.search = searchInput.value;
      clearBtn.classList.toggle("hidden", !state.search);
      if (state.navTab === "studio") {
        state.navTab = "explore";
        renderNavBars();
      }
      renderActiveView();
    });

    clearBtn.addEventListener("click", function () {
      state.search = "";
      searchInput.value = "";
      clearBtn.classList.add("hidden");
      renderActiveView();
    });

    document.getElementById("sortSelect").addEventListener("change", function (ev) {
      state.sort = ev.target.value;
      renderGrid();
    });

    document.getElementById("clearDevFilterBtn").addEventListener("click", function () {
      state.devFilter = null;
      renderActiveView();
    });

    document.getElementById("shareDevBtn").addEventListener("click", function () {
      if (!state.devFilter) return;
      RKExtras.copyText(RKExtras.getDevShareUrl(state.devFilter), "Developer profile link copied!");
    });
  }

  async function boot() {
    RKUI.initTheme();
    bindEvents();
    renderNavBars();
    renderCategories();
    renderGrid();

    RKDB.onAuthChange(function () {
      updateStaticChrome();
      renderFABs();
      renderActiveView();
    });

    await RKDB.init();
    await refreshApps();
    RKDB.syncOfficialReleaseFromGitHub().then(function (updated) {
      if (updated) refreshApps();
    });

    if ("serviceWorker" in navigator && /^https?:$/i.test(window.location.protocol)) {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    }

    window.addEventListener("beforeinstallprompt", function (ev) {
      ev.preventDefault();
      deferredInstallPrompt = ev;
      const pwaBtn = document.getElementById("pwaInstallBtn");
      if (pwaBtn) pwaBtn.classList.remove("hidden");
    });

    const pwaBtn = document.getElementById("pwaInstallBtn");
    if (pwaBtn) {
      pwaBtn.addEventListener("click", async function () {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        pwaBtn.classList.add("hidden");
      });
    }

    const params = new URLSearchParams(window.location.search);
    const sharedDev = params.get("dev");
    if (sharedDev) {
      state.devFilter = sharedDev;
      renderActiveView();
    }
    const sharedId = params.get("app");
    if (sharedId) openDetailsById(sharedId);
  }

  document.addEventListener("DOMContentLoaded", boot);
})();