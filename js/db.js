window.RKDB = (function () {
  const LS_APPS = "rk_studio_apps_v3";
  const LS_USER = "rk_studio_user_v1";
  const LS_SETTINGS = "rk_studio_settings_v1";
  const LS_STARS = "rk_studio_stars_v1";
  const LS_BOOKMARKS = "rk_studio_bookmarks_v1";
  const LS_FB_OVERRIDE = "rk_studio_firebase_override_v1";

  let cloudMode = false;
  let auth = null;
  let db = null;
  let currentUser = null;
  let settings = { requireApproval: true };
  let authListeners = [];

  const DEMO_ACCOUNTS = [
    { uid: "rk-official-admin", email: "admin@rkstudio.dev", name: "Rahul Kumar (RK Studio Dev)", role: "Founder & Admin", isAdmin: true },
    { uid: "bot-aarav-dev", email: "aarav@builders.rk", name: "Aarav Dev", role: "Android & APK Tools", isAdmin: false },
    { uid: "bot-priya-codes", email: "priya@builders.rk", name: "Priya Codes", role: "Termux & Automation", isAdmin: false },
    { uid: "bot-vikram-js", email: "vikram@builders.rk", name: "Vikram JS", role: "Web Utilities & UI", isAdmin: false }
  ];

  const SEED_APPS = [
    {
      id: "primx-ide-official",
      name: "PrimX-IDE",
      packageName: "com.primx",
      minPlatform: "Android 7.0+",
      category: "IDEs",
      fileType: "APK",
      version: "v6.1",
      size: "29.9 MB",
      downloadUrl: "https://github.com/rahulvloger202-max/RK-Studio/releases",
      githubRepo: "rahulvloger202-max/RK-Studio",
      webPreviewUrl: "",
      sha256: "",
      iconUrl: "builtin:primx",
      screenshots: [],
      description: "Full on-device Android IDE built for mobile developers. Compile APKs directly on your phone with Java, XML, AndroidX, C/C++, Python, integrated terminal, and AI code tools.",
      changelog: "Release v6.1 with improved mobile compiler pipeline, faster diagnostics, and UI polish.",
      authorUid: "rk-official-admin",
      authorName: "Rahul Kumar (RK Studio Dev)",
      authorEmail: "admin@rkstudio.dev",
      status: "approved",
      featured: true,
      isOfficial: true,
      downloads: 482,
      stars: 136,
      createdAt: Date.now() - 86400000,
      versions: [
        {
          version: "v6.1",
          size: "29.9 MB",
          sha256: "",
          downloadUrl: "https://github.com/rahulvloger202-max/RK-Studio/releases",
          changelog: "Official RK Studio Dev release for PrimX-IDE v6.1.",
          date: Date.now() - 86400000
        }
      ],
      codebase: [
        {
          name: "README.md",
          lang: "Markdown",
          content: "# PrimX-IDE v6.1\n\nOn-device Android IDE by RK Studio Dev (Rahul Kumar).\n\n## Features\n- Compile real Android APKs on phone\n- Java, XML, AndroidX, C/C++, Python support\n- Built-in Termux-style terminal & AI patcher\n\n## Auto-Update Endpoint\nGET /api/update/primx-ide-official.json",
          updatedAt: Date.now() - 86400000
        },
        {
          name: "UpdateChecker.java",
          lang: "Java",
          content: "public class UpdateChecker {\n    public static final String ENDPOINT = \"https://your-worker.workers.dev/api/update/primx-ide-official.json\";\n    public static boolean isNewer(String current, String latest) {\n        return latest != null && !latest.equals(current);\n    }\n}",
          updatedAt: Date.now() - 86400000
        }
      ],
      comments: [
        { id: "c_seed_1", author: "Aarav Dev", text: "Phone par bina PC ke APK build karna bahut fast ho gaya hai!", date: Date.now() - 50000000 },
        { id: "c_seed_2", author: "Priya Codes", text: "PrimX Patch system se edits apply karna super clean hai.", date: Date.now() - 32000000 }
      ],
      issues: [
        { id: "iss_seed_1", kind: "Idea", author: "Vikram JS", text: "Add one-tap export directly to RK Studio Dev Hub from build menu.", status: "Open", date: Date.now() - 22000000 }
      ],
      reports: []
    },
    {
      id: "termux-autobuild-kit",
      name: "Termux Auto-Build Kit",
      packageName: "termux.autobuild.sh",
      minPlatform: "Termux / Linux",
      category: "Scripts",
      fileType: "SCRIPT",
      version: "v2.4",
      size: "18 KB",
      downloadUrl: "https://raw.githubusercontent.com/rahulvloger202-max/RK-Studio/main/index.html",
      webPreviewUrl: "",
      sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      iconUrl: "",
      screenshots: [],
      description: "One-command Termux setup script that installs Git, Node.js, Python, OpenJDK, and quick APK signing shortcuts in under 2 minutes.",
      changelog: "Added automatic storage permission check and fast Indian mirror selection.",
      authorUid: "bot-priya-codes",
      authorName: "Priya Codes",
      authorEmail: "priya@builders.rk",
      status: "approved",
      featured: false,
      isOfficial: false,
      downloads: 219,
      stars: 64,
      createdAt: Date.now() - 172800000,
      versions: [
        { version: "v2.4", size: "18 KB", sha256: "", downloadUrl: "https://raw.githubusercontent.com/rahulvloger202-max/RK-Studio/main/index.html", changelog: "Faster Termux mirror setup.", date: Date.now() - 172800000 }
      ],
      codebase: [
        {
          name: "install.sh",
          lang: "Bash",
          content: "#!/usr/bin/env bash\nset -e\necho \"[RK Studio Dev] Setting up Termux Dev Environment...\"\npkg update -y && pkg install -y git nodejs python openjdk-17\necho \"Setup complete!\"",
          updatedAt: Date.now() - 172800000
        }
      ],
      comments: [
        { id: "c_seed_3", author: "Rahul Kumar (RK Studio Dev)", text: "Clean script! Beginners ke liye kaafi helpful hai.", date: Date.now() - 90000000 }
      ],
      issues: [],
      reports: []
    },
    {
      id: "apk-signer-inspector",
      name: "APK Signer & Inspector",
      packageName: "dev.aarav.apksigner",
      minPlatform: "Android 8.0+",
      category: "Tools",
      fileType: "APK",
      version: "v1.8",
      size: "6.4 MB",
      downloadUrl: "https://github.com/rahulvloger202-max/RK-Studio/releases",
      webPreviewUrl: "",
      sha256: "8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4",
      iconUrl: "",
      screenshots: [],
      description: "Inspect AndroidManifest permissions, verify v2/v3 APK signatures, check SHA-256 hashes, and re-sign debug builds offline on Android.",
      changelog: "Added Android 14+ v3.1 signature scheme viewer.",
      authorUid: "bot-aarav-dev",
      authorName: "Aarav Dev",
      authorEmail: "aarav@builders.rk",
      status: "approved",
      featured: false,
      isOfficial: false,
      downloads: 314,
      stars: 89,
      createdAt: Date.now() - 259200000,
      versions: [
        { version: "v1.8", size: "6.4 MB", sha256: "", downloadUrl: "https://github.com/rahulvloger202-max/RK-Studio/releases", changelog: "v3.1 signature inspector added.", date: Date.now() - 259200000 }
      ],
      codebase: [
        {
          name: "ManifestParser.java",
          lang: "Java",
          content: "public class ManifestParser {\n    public static String summary(String pkg, int minSdk) {\n        return \"Package: \" + pkg + \" | minSdk: \" + minSdk;\n    }\n}",
          updatedAt: Date.now() - 259200000
        }
      ],
      comments: [],
      issues: [
        { id: "iss_seed_2", kind: "Bug", author: "Priya Codes", text: "Split APKS bundles support next version mein add kar do.", status: "Open", date: Date.now() - 120000000 }
      ],
      reports: []
    },
    {
      id: "regex-json-studio",
      name: "JSON & Regex Web Studio",
      packageName: "web.vikram.jsonstudio",
      minPlatform: "Any Browser",
      category: "Web",
      fileType: "WEB",
      version: "v3.0",
      size: "140 KB",
      downloadUrl: "https://jsonlint.com/",
      webPreviewUrl: "https://example.com/",
      sha256: "",
      iconUrl: "",
      screenshots: [],
      description: "Lightweight browser tool for formatting JSON API responses, testing regular expressions live, and generating clean data models without ads.",
      changelog: "Added dark theme and instant sandbox launch.",
      authorUid: "bot-vikram-js",
      authorName: "Vikram JS",
      authorEmail: "vikram@builders.rk",
      status: "approved",
      featured: false,
      isOfficial: false,
      downloads: 175,
      stars: 52,
      createdAt: Date.now() - 345600000,
      versions: [
        { version: "v3.0", size: "140 KB", sha256: "", downloadUrl: "https://jsonlint.com/", changelog: "Sandbox mode ready.", date: Date.now() - 345600000 }
      ],
      codebase: [
        {
          name: "formatter.js",
          lang: "JavaScript",
          content: "export function prettyJson(raw) {\n  return JSON.stringify(JSON.parse(raw), null, 2);\n}",
          updatedAt: Date.now() - 345600000
        }
      ],
      comments: [],
      issues: [],
      reports: []
    }
  ];

  function readLocal(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeLocal(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // Ignore quota errors
    }
  }

  function getActiveConfig() {
    const base = window.RK_CONFIG || { adminEmail: "admin@rkstudio.dev", edgeWorkerUrl: "", firebase: {} };
    const override = readLocal(LS_FB_OVERRIDE, null);
    if (override) {
      return {
        adminEmail: override.adminEmail || base.adminEmail,
        edgeWorkerUrl: override.edgeWorkerUrl !== undefined ? override.edgeWorkerUrl : (base.edgeWorkerUrl || ""),
        firebase: (override.firebase && override.firebase.apiKey) ? override.firebase : (base.firebase || {})
      };
    }
    return base;
  }

  function saveLiveFirebaseConfig(adminEmail, firebaseObj, edgeWorkerUrl) {
    const prev = getActiveConfig();
    writeLocal(LS_FB_OVERRIDE, {
      adminEmail: String(adminEmail || prev.adminEmail || "admin@rkstudio.dev").trim(),
      edgeWorkerUrl: edgeWorkerUrl !== undefined ? String(edgeWorkerUrl || "").trim() : (prev.edgeWorkerUrl || ""),
      firebase: firebaseObj || prev.firebase || {}
    });
  }

  function clearLiveFirebaseConfig() {
    localStorage.removeItem(LS_FB_OVERRIDE);
  }

  function isAdminEmail(email) {
    const cfg = getActiveConfig();
    const admin = String((cfg && cfg.adminEmail) || "").toLowerCase().trim();
    return Boolean(admin && email && String(email).toLowerCase().trim() === admin);
  }

  function convertDirectLink(rawUrl) {
    const url = String(rawUrl || "").trim();
    if (!/^https?:\/\//i.test(url)) return "";

    const gdFile = url.match(/drive\.google\.com\/file\/d\/([^\/?#]+)/i);
    if (gdFile && gdFile[1]) return "https://drive.google.com/uc?export=download&id=" + gdFile[1];

    const gdOpen = url.match(/drive\.google\.com\/(?:open|uc)\?.*id=([^&#]+)/i);
    if (gdOpen && gdOpen[1]) return "https://drive.google.com/uc?export=download&id=" + gdOpen[1];

    if (/dropbox\.com\//i.test(url)) {
      if (/[?&]dl=0/i.test(url)) return url.replace(/([?&])dl=0/i, "$1dl=1");
      if (!/[?&]dl=1/i.test(url)) return url + (url.indexOf("?") >= 0 ? "&dl=1" : "?dl=1");
      return url;
    }

    const ghBlob = url.match(/^https?:\/\/github\.com\/([^\/]+)\/([^\/]+)\/blob\/(.+)$/i);
    if (ghBlob) return "https://raw.githubusercontent.com/" + ghBlob[1] + "/" + ghBlob[2] + "/" + ghBlob[3];

    return url;
  }

  function hasStarred(appId) {
    return Boolean(readLocal(LS_STARS, {})[appId]);
  }

  function isBookmarked(appId) {
    return Boolean(readLocal(LS_BOOKMARKS, {})[appId]);
  }

  function toggleBookmark(appId) {
    const map = readLocal(LS_BOOKMARKS, {});
    const next = !map[appId];
    if (next) map[appId] = true;
    else delete map[appId];
    writeLocal(LS_BOOKMARKS, map);
    return next;
  }

  function notifyAuth() {
    authListeners.forEach(function (fn) { fn(currentUser); });
  }

  function onAuthChange(fn) {
    authListeners.push(fn);
  }

  async function getIdToken() {
    if (cloudMode && auth && auth.currentUser) {
      return await auth.currentUser.getIdToken();
    }
    return "";
  }

  async function init() {
    const active = getActiveConfig();
    const cfg = active && active.firebase;
    const hasKeys = Boolean(
      cfg &&
      cfg.apiKey &&
      cfg.apiKey !== "PASTE_YOUR_API_KEY" &&
      cfg.projectId &&
      cfg.projectId !== "PASTE_YOUR_PROJECT_ID" &&
      typeof firebase !== "undefined"
    );

    if (hasKeys) {
      try {
        if (!firebase.apps.length) firebase.initializeApp(cfg);
        auth = firebase.auth();
        db = firebase.firestore();
        cloudMode = true;
        await loadSettings();

        return new Promise(function (resolve) {
          let resolved = false;
          auth.onAuthStateChanged(function (fbUser) {
            if (fbUser) {
              currentUser = {
                uid: fbUser.uid,
                email: fbUser.email || "",
                name: fbUser.displayName || (fbUser.email ? fbUser.email.split("@")[0] : "Developer"),
                isAdmin: isAdminEmail(fbUser.email)
              };
              if (window.RKEdge && RKEdge.isEnabled()) {
                RKEdge.initSpace();
              }
            } else {
              currentUser = null;
            }
            notifyAuth();
            if (!resolved) {
              resolved = true;
              resolve();
            }
          });
        });
      } catch (err) {
        cloudMode = false;
      }
    }

    if (!readLocal(LS_APPS, null)) {
      writeLocal(LS_APPS, SEED_APPS);
    }
    settings = readLocal(LS_SETTINGS, { requireApproval: true });
    currentUser = readLocal(LS_USER, null);
    notifyAuth();
  }

  async function loadSettings() {
    if (!cloudMode) {
      settings = readLocal(LS_SETTINGS, { requireApproval: true });
      return settings;
    }
    try {
      const snap = await db.collection("meta").doc("settings").get();
      if (snap.exists && typeof snap.data().requireApproval === "boolean") {
        settings.requireApproval = snap.data().requireApproval;
      }
    } catch (e) {
      settings.requireApproval = true;
    }
    return settings;
  }

  async function setRequireApproval(val) {
    settings.requireApproval = Boolean(val);
    if (!cloudMode) {
      writeLocal(LS_SETTINGS, settings);
      return;
    }
    await db.collection("meta").doc("settings").set({ requireApproval: settings.requireApproval }, { merge: true });
  }

  async function signIn(email, password, isRegister, displayName) {
    if (!cloudMode) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (!cleanEmail) throw new Error("Email address enter karo.");
      currentUser = {
        uid: "local_" + cleanEmail.replace(/[^a-z0-9]/g, "_"),
        email: cleanEmail,
        name: String(displayName || "").trim() || cleanEmail.split("@")[0],
        isAdmin: isAdminEmail(cleanEmail)
      };
      writeLocal(LS_USER, currentUser);
      notifyAuth();
      return currentUser;
    }

    if (isRegister) {
      const cred = await auth.createUserWithEmailAndPassword(email, password);
      if (displayName && cred.user) {
        await cred.user.updateProfile({ displayName: displayName.trim() });
      }
      return cred.user;
    }
    const cred = await auth.signInWithEmailAndPassword(email, password);
    return cred.user;
  }

  async function signInWithGoogle() {
    if (!cloudMode) return demoSignIn(false);
    const provider = new firebase.auth.GoogleAuthProvider();
    const res = await auth.signInWithPopup(provider);
    return res.user;
  }

  function getDemoAccounts() {
    const active = getActiveConfig();
    const adminEmail = (active && active.adminEmail) || "admin@rkstudio.dev";
    return DEMO_ACCOUNTS.map(function (a) {
      return a.isAdmin ? Object.assign({}, a, { email: adminEmail }) : a;
    });
  }

  async function demoSignIn(asAdminOrUid) {
    const list = getDemoAccounts();
    let pick = null;
    if (typeof asAdminOrUid === "string") {
      pick = list.find(function (a) { return a.uid === asAdminOrUid; });
    } else {
      pick = asAdminOrUid ? list[0] : list[1];
    }
    currentUser = Object.assign({}, pick || list[0]);
    writeLocal(LS_USER, currentUser);
    notifyAuth();
    return currentUser;
  }

  async function signOut() {
    if (cloudMode && auth) {
      await auth.signOut();
      return;
    }
    currentUser = null;
    localStorage.removeItem(LS_USER);
    notifyAuth();
  }

  async function getApps() {
    if (!cloudMode) return readLocal(LS_APPS, SEED_APPS);
    const snap = await db.collection("apps").orderBy("createdAt", "desc").get();
    const list = [];
    snap.forEach(function (doc) {
      list.push(Object.assign({ id: doc.id }, doc.data()));
    });
    return list;
  }

  async function submitApp(data) {
    if (!currentUser) throw new Error("Publish karne ke liye Sign In karo.");
    const directUrl = convertDirectLink(data.downloadUrl);
    if (!directUrl) throw new Error("Valid file ya download URL enter karo.");

    const now = Date.now();
    const autoApprove = currentUser.isAdmin || !settings.requireApproval;
    const cleanShots = Array.isArray(data.screenshots)
      ? data.screenshots.map(RKUI.safeIconSrc).filter(Boolean).slice(0, 4)
      : [];

    const record = {
      name: String(data.name || "").trim(),
      packageName: String(data.packageName || "").trim(),
      minPlatform: String(data.minPlatform || "Android 7.0+").trim(),
      category: data.category || "Tools",
      fileType: data.fileType || "APK",
      version: String(data.version || "v1.0").trim(),
      size: String(data.size || "Unknown").trim(),
      downloadUrl: directUrl,
      webPreviewUrl: RKUI.safeUrl(data.webPreviewUrl),
      sha256: String(data.sha256 || "").trim().slice(0, 64),
      iconUrl: RKUI.safeIconSrc(data.iconUrl),
      screenshots: cleanShots,
      description: String(data.description || "").trim(),
      changelog: String(data.changelog || "Initial release.").trim(),
      authorUid: currentUser.uid,
      authorName: currentUser.name,
      authorEmail: currentUser.email,
      status: autoApprove ? "approved" : "pending",
      featured: false,
      isOfficial: currentUser.isAdmin,
      downloads: 0,
      stars: 0,
      createdAt: now,
      versions: [
        {
          version: String(data.version || "v1.0").trim(),
          size: String(data.size || "Unknown").trim(),
          sha256: String(data.sha256 || "").trim().slice(0, 64),
          downloadUrl: directUrl,
          changelog: String(data.changelog || "Initial release.").trim(),
          date: now
        }
      ],
      codebase: Array.isArray(data.codebase) ? data.codebase.slice(0, 12) : [],
      comments: [],
      issues: [],
      reports: []
    };

    if (!cloudMode) {
      record.id = "app_" + now + "_" + Math.random().toString(36).slice(2, 6);
      const apps = readLocal(LS_APPS, SEED_APPS);
      apps.unshift(record);
      writeLocal(LS_APPS, apps);
      return record;
    }

    const ref = await db.collection("apps").add(record);
    record.id = ref.id;
    return record;
  }

  async function addVersion(appId, vData) {
    if (!currentUser) throw new Error("Sign in required.");
    const directUrl = convertDirectLink(vData.downloadUrl);
    if (!directUrl) throw new Error("Valid download link required.");

    const entry = {
      version: String(vData.version || "").trim(),
      size: String(vData.size || "Unknown").trim(),
      sha256: String(vData.sha256 || "").trim().slice(0, 64),
      downloadUrl: directUrl,
      changelog: String(vData.changelog || "Updates and bug fixes.").trim(),
      date: Date.now()
    };

    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === appId; });
      if (!item) throw new Error("App not found.");
      item.version = entry.version;
      item.size = entry.size;
      item.sha256 = entry.sha256 || item.sha256 || "";
      item.downloadUrl = entry.downloadUrl;
      item.changelog = entry.changelog;
      item.versions = [entry].concat(item.versions || []);
      writeLocal(LS_APPS, apps);
      return item;
    }

    const ref = db.collection("apps").doc(appId);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("App not found.");
    const prev = snap.data();
    const versions = [entry].concat(prev.versions || []);
    await ref.update({
      version: entry.version,
      size: entry.size,
      sha256: entry.sha256 || prev.sha256 || "",
      downloadUrl: entry.downloadUrl,
      changelog: entry.changelog,
      versions: versions
    });
    return Object.assign({ id: appId }, prev, { version: entry.version, size: entry.size, versions: versions });
  }

  async function incrementDownload(appId) {
    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === appId; });
      if (item) {
        item.downloads = (item.downloads || 0) + 1;
        writeLocal(LS_APPS, apps);
      }
      return;
    }
    await db.collection("apps").doc(appId).update({
      downloads: firebase.firestore.FieldValue.increment(1)
    });
  }

  async function toggleStar(appId) {
    const map = readLocal(LS_STARS, {});
    const already = Boolean(map[appId]);
    const delta = already ? -1 : 1;
    if (already) delete map[appId];
    else map[appId] = true;
    writeLocal(LS_STARS, map);

    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === appId; });
      if (item) {
        item.stars = Math.max(0, (item.stars || 0) + delta);
        writeLocal(LS_APPS, apps);
      }
      return { starred: !already };
    }

    await db.collection("apps").doc(appId).update({
      stars: firebase.firestore.FieldValue.increment(delta)
    });
    return { starred: !already };
  }

  async function addComment(appId, text) {
    if (!currentUser) throw new Error("Comment ke liye Sign In karo.");
    const clean = String(text || "").trim();
    if (!clean) throw new Error("Comment likho pehle.");
    const comment = { id: "c_" + Date.now(), author: currentUser.name, text: clean.slice(0, 400), date: Date.now() };

    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === appId; });
      if (item) {
        item.comments = [comment].concat(item.comments || []);
        writeLocal(LS_APPS, apps);
      }
      return comment;
    }
    await db.collection("apps").doc(appId).update({
      comments: firebase.firestore.FieldValue.arrayUnion(comment)
    });
    return comment;
  }

  async function addIssue(appId, kind, text) {
    if (!currentUser) throw new Error("Bug ya Idea submit karne ke liye Sign In karo.");
    const clean = String(text || "").trim();
    if (!clean) throw new Error("Details likho pehle.");
    const issue = {
      id: "iss_" + Date.now(),
      kind: kind === "Idea" ? "Idea" : "Bug",
      author: currentUser.name,
      text: clean.slice(0, 320),
      status: "Open",
      date: Date.now()
    };

    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === appId; });
      if (item) {
        item.issues = [issue].concat(item.issues || []);
        writeLocal(LS_APPS, apps);
      }
      return issue;
    }
    await db.collection("apps").doc(appId).update({
      issues: firebase.firestore.FieldValue.arrayUnion(issue)
    });
    return issue;
  }

  async function toggleIssueStatus(appId, issueId) {
    if (!currentUser) throw new Error("Sign in required.");
    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === appId; });
      if (!item || !item.issues) return;
      item.issues.forEach(function (iss) {
        if (iss.id === issueId) iss.status = iss.status === "Fixed" ? "Open" : "Fixed";
      });
      writeLocal(LS_APPS, apps);
      return;
    }
    const ref = db.collection("apps").doc(appId);
    const snap = await ref.get();
    if (!snap.exists) return;
    const issues = (snap.data().issues || []).map(function (iss) {
      if (iss.id === issueId) return Object.assign({}, iss, { status: iss.status === "Fixed" ? "Open" : "Fixed" });
      return iss;
    });
    await ref.update({ issues: issues });
  }

  async function reportApp(appId, reason) {
    const clean = String(reason || "").trim();
    if (!clean) throw new Error("Reason select karo.");
    const report = {
      id: "r_" + Date.now(),
      reporter: currentUser ? currentUser.name : "Guest",
      reason: clean.slice(0, 260),
      date: Date.now()
    };
    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === appId; });
      if (item) {
        item.reports = [report].concat(item.reports || []);
        writeLocal(LS_APPS, apps);
      }
      return;
    }
    await db.collection("apps").doc(appId).update({
      reports: firebase.firestore.FieldValue.arrayUnion(report)
    });
  }

  async function moderateApp(appId, updates) {
    if (!currentUser || !currentUser.isAdmin) throw new Error("Admin access required.");
    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === appId; });
      if (item) {
        Object.assign(item, updates);
        writeLocal(LS_APPS, apps);
      }
      return;
    }
    await db.collection("apps").doc(appId).update(updates);
  }

  async function updateApp(appId, updates) {
    if (!currentUser) throw new Error("Sign in required.");
    const cleanShots = Array.isArray(updates.screenshots)
      ? updates.screenshots.map(RKUI.safeIconSrc).filter(Boolean).slice(0, 4)
      : undefined;

    const patch = {
      name: String(updates.name || "").trim(),
      packageName: String(updates.packageName || "").trim(),
      minPlatform: String(updates.minPlatform || "Android 7.0+").trim(),
      category: updates.category || "Tools",
      fileType: updates.fileType || "APK",
      webPreviewUrl: RKUI.safeUrl(updates.webPreviewUrl),
      description: String(updates.description || "").trim()
    };
    if (updates.iconUrl !== undefined) patch.iconUrl = RKUI.safeIconSrc(updates.iconUrl);
    if (cleanShots !== undefined) patch.screenshots = cleanShots;

    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === appId; });
      if (!item) throw new Error("App not found.");
      if (!currentUser.isAdmin && item.authorUid !== currentUser.uid) throw new Error("Permission denied.");
      Object.assign(item, patch);
      writeLocal(LS_APPS, apps);
      return item;
    }

    await db.collection("apps").doc(appId).update(patch);
    return Object.assign({ id: appId }, patch);
  }

  async function importBackupApps(list) {
    if (!currentUser || !currentUser.isAdmin) throw new Error("Admin access required.");
    if (!Array.isArray(list) || !list.length) throw new Error("Backup file empty ya invalid hai.");

    if (!cloudMode) {
      const existing = readLocal(LS_APPS, SEED_APPS);
      const byId = {};
      existing.forEach(function (a) { byId[a.id] = a; });
      list.forEach(function (item) {
        if (item && item.name && item.downloadUrl) {
          const id = item.id || ("imp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5));
          byId[id] = Object.assign({ status: "approved", versions: [], comments: [], issues: [], reports: [] }, item, { id: id });
        }
      });
      writeLocal(LS_APPS, Object.values(byId));
      return Object.keys(byId).length;
    }

    let count = 0;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (!item || !item.name || !item.downloadUrl) continue;
      const copy = Object.assign({}, item);
      const docId = copy.id;
      delete copy.id;
      if (docId) await db.collection("apps").doc(String(docId)).set(copy, { merge: true });
      else await db.collection("apps").add(copy);
      count++;
    }
    return count;
  }

  async function addCodeFile(appId, fileObj) {
    if (!currentUser) throw new Error("Sign in required.");
    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === appId; });
      if (!item) throw new Error("App not found.");
      const list = Array.isArray(item.codebase) ? item.codebase.filter(function (f) { return f.name !== fileObj.name; }) : [];
      list.unshift(fileObj);
      item.codebase = list.slice(0, 12);
      writeLocal(LS_APPS, apps);
      return item.codebase;
    }
    const ref = db.collection("apps").doc(appId);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("App not found.");
    const prev = Array.isArray(snap.data().codebase) ? snap.data().codebase : [];
    const next = [fileObj].concat(prev.filter(function (f) { return f.name !== fileObj.name; })).slice(0, 12);
    await ref.update({ codebase: next });
    return next;
  }

  async function deleteCodeFile(appId, fileName) {
    if (!currentUser) throw new Error("Sign in required.");
    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === appId; });
      if (!item) return;
      item.codebase = (item.codebase || []).filter(function (f) { return f.name !== fileName; });
      writeLocal(LS_APPS, apps);
      return;
    }
    const ref = db.collection("apps").doc(appId);
    const snap = await ref.get();
    if (!snap.exists) return;
    const next = (snap.data().codebase || []).filter(function (f) { return f.name !== fileName; });
    await ref.update({ codebase: next });
  }

  async function deleteApp(appId) {
    if (!currentUser) throw new Error("Sign in required.");
    if (!cloudMode) {
      const apps = readLocal(LS_APPS, SEED_APPS).filter(function (a) { return a.id !== appId; });
      writeLocal(LS_APPS, apps);
      return;
    }
    await db.collection("apps").doc(appId).delete();
  }

  async function syncOfficialReleaseFromGitHub() {
    if (cloudMode || typeof RKGithub === "undefined") return false;
    try {
      const apps = readLocal(LS_APPS, SEED_APPS);
      const item = apps.find(function (a) { return a.id === "primx-ide-official"; });
      if (!item) return false;
      const live = await RKGithub.fetchLatestRelease(item.githubRepo || "rahulvloger202-max/RK-Studio");
      let changed = false;
      if (item.iconUrl !== "builtin:primx") {
        item.iconUrl = "builtin:primx";
        changed = true;
      }
      if (live.downloadUrl && item.downloadUrl !== live.downloadUrl) {
        item.version = live.version || item.version;
        item.size = live.size || item.size;
        item.downloadUrl = live.downloadUrl;
        item.changelog = live.changelog || item.changelog;
        if (item.versions && item.versions.length) {
          item.versions[0].version = item.version;
          item.versions[0].size = item.size;
          item.versions[0].downloadUrl = item.downloadUrl;
          item.versions[0].changelog = item.changelog;
        }
        changed = true;
      }
      if (changed) writeLocal(LS_APPS, apps);
      return changed;
    } catch (e) {
      return false;
    }
  }

  return {
    init: init,
    getActiveConfig: getActiveConfig,
    saveLiveFirebaseConfig: saveLiveFirebaseConfig,
    clearLiveFirebaseConfig: clearLiveFirebaseConfig,
    syncOfficialReleaseFromGitHub: syncOfficialReleaseFromGitHub,
    isCloudMode: function () { return cloudMode; },
    getUser: function () { return currentUser; },
    getIdToken: getIdToken,
    getSettings: function () { return settings; },
    setRequireApproval: setRequireApproval,
    onAuthChange: onAuthChange,
    convertDirectLink: convertDirectLink,
    signIn: signIn,
    signInWithGoogle: signInWithGoogle,
    getDemoAccounts: getDemoAccounts,
    demoSignIn: demoSignIn,
    signOut: signOut,
    getApps: getApps,
    submitApp: submitApp,
    addVersion: addVersion,
    incrementDownload: incrementDownload,
    toggleStar: toggleStar,
    hasStarred: hasStarred,
    isBookmarked: isBookmarked,
    toggleBookmark: toggleBookmark,
    addComment: addComment,
    addIssue: addIssue,
    toggleIssueStatus: toggleIssueStatus,
    reportApp: reportApp,
    moderateApp: moderateApp,
    updateApp: updateApp,
    addCodeFile: addCodeFile,
    deleteCodeFile: deleteCodeFile,
    importBackupApps: importBackupApps,
    deleteApp: deleteApp
  };
})();