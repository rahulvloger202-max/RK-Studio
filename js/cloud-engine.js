window.RKCloud = (function () {
  "use strict";

  const CFG = window.RK_CONFIG || {};
  const MASTER_API = String(CFG.masterApi || "https://rk-studio-api.onrender.com").replace(/\/+$/, "");
  const ADMIN_EMAILS = (Array.isArray(CFG.adminEmails) && CFG.adminEmails.length
    ? CFG.adminEmails
    : [CFG.adminEmail || "r45774092@gmail.com"])
    .map(function (e) { return String(e || "").toLowerCase().trim(); })
    .filter(Boolean);
  const MAX_CLOUD_BYTES = 2 * 1024 * 1024 * 1024;
  const STARS_KEY = "rk_stars_v2";
  const AVATAR_KEY = "rk_user_avatar_v1";
  let userAvatarCache = {};
  try { userAvatarCache = JSON.parse(localStorage.getItem(AVATAR_KEY) || "{}"); } catch (e) {}

  let ready = false;
  let auth = null;
  let db = null;
  let currentUser = null;
  let listeners = [];
  let sdkPromise = null;

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      const el = document.createElement("script");
      el.src = src;
      el.async = true;
      el.onload = function () { resolve(true); };
      el.onerror = function () { reject(new Error("SDK load failed")); };
      document.head.appendChild(el);
    });
  }

  function ensureSdk() {
    if (ready) return Promise.resolve(true);
    if (typeof firebase !== "undefined" && firebase.auth && firebase.firestore) {
      return Promise.resolve(init());
    }
    if (sdkPromise) return sdkPromise;
    if (navigator.onLine === false) return Promise.resolve(false);
    const base = "https://www.gstatic.com/firebasejs/10.12.2/";
    function ensureOne(src, check) {
      if (check()) return Promise.resolve(true);
      return loadScript(src);
    }
    sdkPromise = ensureOne(base + "firebase-app-compat.js", function () { return typeof firebase !== "undefined"; })
      .then(function () {
        return Promise.all([
          ensureOne(base + "firebase-auth-compat.js", function () { return typeof firebase !== "undefined" && Boolean(firebase.auth); }),
          ensureOne(base + "firebase-firestore-compat.js", function () { return typeof firebase !== "undefined" && Boolean(firebase.firestore); })
        ]);
      })
      .then(function () {
        const ok = init();
        if (!ok) sdkPromise = null;
        return ok;
      })
      .catch(function () { sdkPromise = null; return false; });
    return sdkPromise;
  }

  function isAdminEmail(email) {
    return Boolean(email && ADMIN_EMAILS.indexOf(String(email).toLowerCase().trim()) !== -1);
  }

  function mapUser(fbUser) {
    if (!fbUser) return null;
    const providers = (fbUser.providerData || []).map(function (p) { return p.providerId; });
    return {
      uid: fbUser.uid,
      email: fbUser.email || "",
      name: fbUser.displayName || (fbUser.email ? fbUser.email.split("@")[0] : "Developer"),
      emailVerified: Boolean(fbUser.emailVerified),
      avatarUrl: String(userAvatarCache[fbUser.uid] || fbUser.photoURL || ""),
      isGoogleOnly: providers.indexOf("google.com") !== -1 && providers.indexOf("password") === -1,
      isAdmin: isAdminEmail(fbUser.email)
    };
  }

  async function hydrateUserProfile(fbUser) {
    if (!fbUser || !db) return;
    try {
      const snap = await db.collection("users").doc(fbUser.uid).get();
      if (snap.exists) {
        const d = snap.data() || {};
        if (typeof d.avatarUrl === "string") {
          userAvatarCache[fbUser.uid] = d.avatarUrl;
          try { localStorage.setItem(AVATAR_KEY, JSON.stringify(userAvatarCache)); } catch (e) {}
          if (currentUser && currentUser.uid === fbUser.uid) {
            currentUser.avatarUrl = d.avatarUrl || fbUser.photoURL || "";
            notify();
          }
        }
      }
    } catch (e) {}
  }

  async function saveUserAvatar(avatarDataUrl) {
    if (!isReady() || !auth.currentUser) throw new Error("Sign in first.");
    const uid = auth.currentUser.uid;
    const clean = String(avatarDataUrl || "").trim();
    userAvatarCache[uid] = clean;
    try { localStorage.setItem(AVATAR_KEY, JSON.stringify(userAvatarCache)); } catch (e) {}
    if (currentUser && currentUser.uid === uid) {
      currentUser.avatarUrl = clean || auth.currentUser.photoURL || "";
      notify();
    }
    try {
      await db.collection("users").doc(uid).set({
        avatarUrl: clean,
        name: currentUser ? currentUser.name : "",
        updatedAt: Date.now()
      }, { merge: true });
    } catch (e) {}
    return clean;
  }

  async function fetchAppReviews(cloudId) {
    if (!isReady() || !cloudId) return [];
    try {
      const snap = await db.collection("apps").doc(cloudId).collection("reviews").orderBy("createdAt", "desc").limit(20).get();
      const out = [];
      snap.forEach(function (doc) { out.push(Object.assign({ id: doc.id }, doc.data())); });
      return out;
    } catch (e) { return []; }
  }

  async function postAppReview(cloudId, rating, text) {
    if (!isReady() || !currentUser) throw new Error("Sign in to post a review.");
    const clean = String(text || "").trim().slice(0, 400);
    if (!clean) throw new Error("Write a short review first.");
    const entry = {
      uid: currentUser.uid,
      authorName: currentUser.name,
      avatarUrl: currentUser.avatarUrl || "",
      rating: Math.max(1, Math.min(5, Number(rating || 5))),
      text: clean,
      createdAt: Date.now()
    };
    await db.collection("apps").doc(cloudId).collection("reviews").add(entry);
    return entry;
  }

  function notify() {
    listeners.forEach(function (fn) {
      try { fn(currentUser); } catch (e) {}
    });
  }

  function init() {
    if (ready) return true;
    const fbCfg = CFG.firebase;
    if (!fbCfg || !fbCfg.apiKey || typeof firebase === "undefined") return false;
    try {
      if (!firebase.apps.length) firebase.initializeApp(fbCfg);
      auth = firebase.auth();
      db = firebase.firestore();
      ready = true;
      auth.onAuthStateChanged(function (fbUser) {
        currentUser = mapUser(fbUser);
        notify();
        if (fbUser) hydrateUserProfile(fbUser);
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  function onAuthChange(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  function isReady() {
    return ready || init();
  }

  function getUser() {
    return currentUser;
  }

  async function getIdToken() {
    if (!isReady() || !auth || !auth.currentUser) return "";
    return await auth.currentUser.getIdToken();
  }

  async function signIn(email, password) {
    if (!isReady()) await ensureSdk();
    if (!isReady()) throw new Error("Cloud auth is still loading. Check internet and retry.");
    const cred = await auth.signInWithEmailAndPassword(String(email || "").trim(), String(password || ""));
    currentUser = mapUser(cred.user);
    notify();
    return currentUser;
  }

  async function signUp(name, email, password) {
    if (!isReady()) await ensureSdk();
    if (!isReady()) throw new Error("Cloud auth is still loading. Check internet and retry.");
    const cred = await auth.createUserWithEmailAndPassword(String(email || "").trim(), String(password || ""));
    if (name && cred.user && cred.user.updateProfile) {
      await cred.user.updateProfile({ displayName: String(name).trim() });
    }
    if (cred.user && cred.user.sendEmailVerification) {
      cred.user.sendEmailVerification().catch(function () {});
    }
    currentUser = mapUser(auth.currentUser || cred.user);
    notify();
    return currentUser;
  }

  async function signInWithGoogle() {
    if (!isReady()) await ensureSdk();
    if (!isReady()) throw new Error("Cloud auth is still loading.");
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
      const res = await auth.signInWithPopup(provider);
      currentUser = mapUser(res.user);
      notify();
      return currentUser;
    } catch (err) {
      const code = err && err.code ? String(err.code) : "";
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        await auth.signInWithRedirect(provider);
        return null;
      }
      throw err;
    }
  }

  async function sendPasswordReset(email) {
    if (!isReady()) await ensureSdk();
    if (!isReady()) throw new Error("Cloud auth is unavailable.");
    const clean = String(email || "").trim();
    if (!clean) throw new Error("Enter your email address.");
    await auth.sendPasswordResetEmail(clean);
  }

  async function updateDisplayName(newName) {
    if (!isReady() || !auth.currentUser) throw new Error("Sign in first.");
    const clean = String(newName || "").trim();
    if (!clean) throw new Error("Enter a valid name.");
    await auth.currentUser.updateProfile({ displayName: clean });
    currentUser = mapUser(auth.currentUser);
    notify();
    return currentUser;
  }

  async function sendVerificationEmail() {
    if (!isReady() || !auth.currentUser) throw new Error("Sign in first.");
    await auth.currentUser.sendEmailVerification();
  }

  async function signOut() {
    if (isReady() && auth) await auth.signOut();
    currentUser = null;
    notify();
  }

  function normalizeCloudApp(docId, data) {
    const d = data || {};
    const ts = typeof d.updatedAt === "number" ? new Date(d.updatedAt).toISOString()
      : (typeof d.createdAt === "number" ? new Date(d.createdAt).toISOString() : String(d.updatedAt || ""));
    return {
      id: "cloud-" + docId,
      cloudId: docId,
      source: "cloud",
      name: String(d.name || "Untitled"),
      version: String(d.version || "v1.0"),
      category: String(d.category || "Tools"),
      fileType: String(d.fileType || "APK").toUpperCase(),
      size: String(d.size || ""),
      featured: Boolean(d.featured),
      isOfficial: Boolean(d.isOfficial),
      status: String(d.status || "approved"),
      iconUrl: String(d.iconUrl || ""),
      screenshots: Array.isArray(d.screenshots) ? d.screenshots : [],
      sha256: String(d.sha256 || ""),
      downloadUrl: String(d.downloadUrl || ""),
      githubRepo: String(d.githubRepo || ""),
      packageId: String(d.packageId || ""),
      versionCode: Number(d.versionCode || 0),
      description: String(d.description || ""),
      changelog: String(d.changelog || ""),
      authorUid: String(d.authorUid || ""),
      authorName: String(d.authorName || "Developer"),
      track: String(d.track || "production"),
      rejectReason: String(d.rejectReason || ""),
      downloads: Number(d.downloads || 0),
      stars: Number(d.stars || 0),
      updatedAt: ts,
      versions: Array.isArray(d.versions) ? d.versions : []
    };
  }

  async function fetchCloudApps(includeAllForAdmin) {
    if (!isReady() && !(await ensureSdk())) return [];
    const list = [];
    const seen = new Set();

    function collect(snap) {
      snap.forEach(function (doc) {
        if (seen.has(doc.id)) return;
        seen.add(doc.id);
        list.push(normalizeCloudApp(doc.id, doc.data()));
      });
    }

    try {
      if (includeAllForAdmin && currentUser && currentUser.isAdmin) {
        collect(await db.collection("apps").get());
      } else {
        collect(await db.collection("apps").where("status", "==", "approved").get());
        if (currentUser) {
          try {
            collect(await db.collection("apps").where("authorUid", "==", currentUser.uid).get());
          } catch (e) {}
        }
      }
    } catch (e) {
      try {
        const res = await fetch(MASTER_API + "/api/v1/apps");
        if (res.ok) {
          const json = await res.json();
          (Array.isArray(json.apps) ? json.apps : []).forEach(function (a) {
            if (a && a.id && !seen.has(a.id)) {
              seen.add(a.id);
              list.push(normalizeCloudApp(a.id, a));
            }
          });
        }
      } catch (e2) {}
    }

    list.sort(function (a, b) { return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0); });
    return list;
  }

  async function saveCloudApp(item, existingCloudId) {
    if (!isReady() || !currentUser) throw new Error("Sign in to publish.");
    const now = Date.now();
    const record = {
      name: String(item.name || "").trim(),
      version: String(item.version || "v1.0").trim(),
      category: String(item.category || "APKs"),
      fileType: String(item.fileType || "APK").toUpperCase(),
      size: String(item.size || "").trim(),
      iconUrl: String(item.iconUrl || ""),
      screenshots: Array.isArray(item.screenshots) ? item.screenshots : [],
      sha256: String(item.sha256 || ""),
      downloadUrl: String(item.downloadUrl || "").trim(),
      githubRepo: String(item.githubRepo || "").trim(),
      packageId: String(item.packageId || "").trim(),
      versionCode: Number(item.versionCode || 0),
      description: String(item.description || "").trim(),
      changelog: String(item.changelog || "").trim(),
      track: String(item.track || "production"),
      versions: Array.isArray(item.versions) ? item.versions.slice(0, 12) : [],
      updatedAt: now
    };

    if (item.authorName) record.authorName = String(item.authorName).trim();
    if (existingCloudId) {
      if (currentUser.isAdmin) {
        if (item.featured !== undefined) record.featured = Boolean(item.featured);
        if (item.isOfficial !== undefined) record.isOfficial = Boolean(item.isOfficial);
        if (item.status) record.status = item.status;
        if (item.rejectReason !== undefined) record.rejectReason = String(item.rejectReason || "");
      } else if (item.resubmit) {
        record.status = "pending";
        record.rejectReason = "";
      }
      await db.collection("apps").doc(existingCloudId).update(record);
      return existingCloudId;
    }

    record.authorUid = currentUser.uid;
    record.authorName = String(item.authorName || currentUser.name || "Developer").trim();
    record.authorEmail = currentUser.email;
    record.status = currentUser.isAdmin ? "approved" : "pending";
    record.featured = Boolean(currentUser.isAdmin && item.featured);
    record.isOfficial = Boolean(currentUser.isAdmin);
    record.downloads = 0;
    record.stars = 0;
    record.createdAt = now;
    const ref = await db.collection("apps").add(record);
    return ref.id;
  }

  async function moderateCloudApp(cloudId, patch) {
    if (!isReady() || !currentUser || !currentUser.isAdmin) throw new Error("Sign in with admin account to moderate.");
    await db.collection("apps").doc(cloudId).update(patch);
  }

  async function deleteCloudApp(cloudId) {
    if (!isReady() || !currentUser) throw new Error("Sign in required.");
    await db.collection("apps").doc(cloudId).delete();
  }

  function incrementDownload(cloudId) {
    if (!isReady() || !cloudId) return;
    db.collection("apps").doc(cloudId).update({
      downloads: firebase.firestore.FieldValue.increment(1)
    }).catch(function () {});
  }

  function hasStarred(appId) {
    try { return Boolean(JSON.parse(localStorage.getItem(STARS_KEY) || "{}")[appId]); }
    catch (e) { return false; }
  }

  async function toggleStar(app) {
    let map = {};
    try { map = JSON.parse(localStorage.getItem(STARS_KEY) || "{}"); } catch (e) {}
    const was = Boolean(map[app.id]);
    if (was) delete map[app.id]; else map[app.id] = true;
    try { localStorage.setItem(STARS_KEY, JSON.stringify(map)); } catch (e) {}

    if (app.cloudId && isReady()) {
      await db.collection("apps").doc(app.cloudId).update({
        stars: firebase.firestore.FieldValue.increment(was ? -1 : 1)
      }).catch(function () {});
    }
    return !was;
  }

  async function uploadViaMasterApi(file, onProgress, abortCtrl) {
    if (!file) throw new Error("Select a file first.");
    if (/\.idsig$/i.test(file.name || "")) throw new Error("Signature (.idsig) file nahi, asli .apk chuno.");
    if (file.size < 16) throw new Error("Empty ya corrupt file upload nahi ho sakti.");
    if (file.size > MAX_CLOUD_BYTES) throw new Error("File exceeds 2 GB limit.");
    const token = await getIdToken();
    if (!token) throw new Error("Sign in first to upload.");

    return new Promise(function (resolve, reject) {
      const xhr = new XMLHttpRequest();
      const startedAt = Date.now();
      xhr.open("POST", MASTER_API + "/api/v1/upload?filename=" + encodeURIComponent(file.name), true);
      xhr.setRequestHeader("Authorization", "Bearer " + token);
      xhr.setRequestHeader("Content-Type", "application/octet-stream");

      if (abortCtrl) {
        abortCtrl.cancel = function () {
          abortCtrl.aborted = true;
          try { xhr.abort(); } catch (e) {}
        };
      }
      if (xhr.upload && typeof onProgress === "function") {
        xhr.upload.onprogress = function (ev) {
          if (ev.lengthComputable && ev.total > 0) {
            const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
            const secs = Math.max(0.25, (Date.now() - startedAt) / 1000);
            const speed = RKUI.formatBytes(ev.loaded / secs) + "/s";
            onProgress({
              pct: pct,
              stage: pct < 99 ? (RKUI.formatBytes(ev.loaded) + " / " + RKUI.formatBytes(ev.total) + " • " + speed) : "Finalizing on RK Cloud..."
            });
          }
        };
      }
      xhr.onload = function () {
        let data = {};
        try { data = JSON.parse(xhr.responseText || "{}"); } catch (e) {}
        if (xhr.status >= 200 && xhr.status < 300 && data.ok) {
          if (onProgress) onProgress({ pct: 100, stage: "Hosted (" + data.size + ")" });
          resolve(data);
        } else {
          reject(new Error(data.error || ("Server error (" + xhr.status + ")")));
        }
      };
      xhr.onabort = function () {
        const ab = new Error("Upload cancelled");
        ab.name = "AbortError";
        reject(ab);
      };
      xhr.onerror = function () {
        reject(new Error("Render server is waking up or unreachable. Retry in 15s."));
      };
      xhr.send(file);
    });
  }

  let lastWarmPing = 0;
  function warmUpMasterApi() {
    if (navigator.onLine === false) return;
    const now = Date.now();
    if (now - lastWarmPing < 240000) return;
    lastWarmPing = now;
    fetch(MASTER_API + "/api/v1/health", { mode: "cors", cache: "no-store" }).catch(function () {});
  }

  async function checkMasterHealth() {
    const t0 = Date.now();
    const res = await fetch(MASTER_API + "/api/v1/health");
    const ms = Date.now() - t0;
    const data = await res.json().catch(function () { return {}; });
    if (!res.ok || !data.ok) throw new Error("API status " + res.status);
    return Object.assign({ latencyMs: ms }, data);
  }

  async function submitAppReport(app, reason, details) {
    if (!isReady() || !currentUser) throw new Error("Sign in to report an issue.");
    const entry = {
      appId: String(app.id || ""),
      cloudId: String(app.cloudId || ""),
      appName: String(app.name || "App"),
      reason: String(reason || "Broken Link"),
      details: String(details || "").trim().slice(0, 400),
      reporterUid: currentUser.uid,
      reporterName: currentUser.name,
      createdAt: Date.now()
    };
    await db.collection("reports").add(entry);
    return entry;
  }

  async function fetchAppReports() {
    if (!isReady() || !currentUser || !currentUser.isAdmin) return [];
    try {
      const snap = await db.collection("reports").orderBy("createdAt", "desc").limit(30).get();
      const out = [];
      snap.forEach(function (doc) { out.push(Object.assign({ id: doc.id }, doc.data())); });
      return out;
    } catch (e) { return []; }
  }

  async function resolveAppReport(reportId) {
    if (!isReady() || !currentUser || !currentUser.isAdmin) throw new Error("Admin required.");
    await db.collection("reports").doc(reportId).delete();
  }

  function randomHex(len) {
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    return Array.from(arr).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  async function sha256Hex(str) {
    const buf = new TextEncoder().encode(String(str));
    const hash = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  async function listCloudTokens() {
    if (!isReady() || !currentUser) return [];
    const snap = await db.collection("tokens").where("ownerUid", "==", currentUser.uid).get();
    const list = [];
    snap.forEach(function (doc) {
      list.push(Object.assign({ id: doc.id }, doc.data()));
    });
    list.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    return list;
  }

  const ALLOWED_SCOPES = ["read:catalog", "upload:files", "publish:releases", "delete:apps", "manage:repos", "admin:catalog"];

  async function createCloudToken(label, scopes, expiresInDays) {
    if (!isReady() || !currentUser) throw new Error("Sign in first.");
    const raw = "rk_pat_" + randomHex(20);
    const hash = await sha256Hex(raw);
    const cleanScopes = (Array.isArray(scopes) ? scopes : []).filter(function (sc) {
      if (ALLOWED_SCOPES.indexOf(sc) === -1) return false;
      if (sc === "admin:catalog" && !currentUser.isAdmin) return false;
      return true;
    });
    if (!cleanScopes.length) throw new Error("Select at least one permission scope.");
    const days = Math.max(0, Number(expiresInDays || 0));
    const now = Date.now();
    const entry = {
      ownerUid: currentUser.uid, ownerName: currentUser.name, ownerEmail: currentUser.email,
      isAdmin: Boolean(currentUser.isAdmin),
      label: String(label || "Termux / App PAT").trim().slice(0, 50),
      prefix: raw.slice(0, 14) + "..." + raw.slice(-4),
      scopes: cleanScopes, revoked: false, createdAt: now,
      expiresAt: days > 0 ? (now + days * 86400000) : 0, lastUsedAt: 0
    };
    await db.collection("tokens").doc(hash).set(entry);
    return { id: hash, secret: raw, entry: entry };
  }

  async function revokeCloudToken(hashId) {
    if (!isReady() || !currentUser) throw new Error("Sign in required.");
    await db.collection("tokens").doc(hashId).delete();
  }

  async function verifyPatOnServer(secret) {
    const res = await fetch(MASTER_API + "/api/v1/whoami", {
      method: "POST",
      headers: { Authorization: "Bearer " + String(secret || "").trim() }
    });
    const data = await res.json().catch(function () { return {}; });
    if (!res.ok || !data.ok) throw new Error(data.error || ("HTTP " + res.status));
    return data;
  }

  function channelDocId(slug) {
    return String(slug || "").toLowerCase().trim().replace(/[^a-z0-9._-]+/g, "__");
  }

  async function fetchCloudChannels() {
    if (!isReady() || !db) return [];
    try {
      const snap = await db.collection("channels").limit(40).get();
      const out = [];
      snap.forEach(function (doc) {
        const d = doc.data() || {};
        if (d.slug) out.push(Object.assign({ id: doc.id }, d));
      });
      out.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
      return out;
    } catch (e) {
      return [];
    }
  }

  async function saveCloudChannel(ch) {
    if (!isReady() || !db || !currentUser || !ch || !ch.slug) return false;
    try {
      const docId = channelDocId(ch.slug);
      await db.collection("channels").doc(docId).set({
        slug: String(ch.slug).trim(),
        name: String(ch.name || ch.slug.split("/")[1] || ch.slug).trim(),
        owner: String(ch.owner || ch.slug.split("/")[0] || "").trim(),
        avatar: String(ch.avatar || ""),
        description: String(ch.description || "").slice(0, 240),
        category: String(ch.category || "Open Source"),
        stars: Number(ch.stars || 0),
        forks: Number(ch.forks || 0),
        language: String(ch.language || ""),
        branch: String(ch.branch || "main"),
        htmlUrl: String(ch.htmlUrl || ("https://github.com/" + ch.slug)),
        addedByUid: currentUser.uid,
        addedByName: currentUser.name,
        updatedAt: Date.now()
      }, { merge: true });
      return true;
    } catch (e) {
      return false;
    }
  }

  async function deleteCloudChannel(slug) {
    if (!isReady() || !db || !currentUser || !slug) return false;
    try {
      await db.collection("channels").doc(channelDocId(slug)).delete();
      return true;
    } catch (e) {
      return false;
    }
  }

  return {
    MASTER_API: MASTER_API,
    MAX_CLOUD_BYTES: MAX_CLOUD_BYTES,
    init: init,
    ensureSdk: ensureSdk,
    isReady: isReady,
    onAuthChange: onAuthChange,
    getUser: getUser,
    getIdToken: getIdToken,
    signIn: signIn,
    signUp: signUp,
    signInWithGoogle: signInWithGoogle,
    sendPasswordReset: sendPasswordReset,
    updateDisplayName: updateDisplayName,
    sendVerificationEmail: sendVerificationEmail,
    signOut: signOut,
    fetchCloudApps: fetchCloudApps,
    saveCloudApp: saveCloudApp,
    moderateCloudApp: moderateCloudApp,
    deleteCloudApp: deleteCloudApp,
    incrementDownload: incrementDownload,
    hasStarred: hasStarred,
    toggleStar: toggleStar,
    uploadViaMasterApi: uploadViaMasterApi,
    checkMasterHealth: checkMasterHealth,
    listCloudTokens: listCloudTokens,
    createCloudToken: createCloudToken,
    revokeCloudToken: revokeCloudToken,
    warmUpMasterApi: warmUpMasterApi,
    verifyPatOnServer: verifyPatOnServer,
    saveUserAvatar: saveUserAvatar,
    fetchAppReviews: fetchAppReviews,
    postAppReview: postAppReview,
    submitAppReport: submitAppReport,
    fetchAppReports: fetchAppReports,
    resolveAppReport: resolveAppReport,
    fetchCloudChannels: fetchCloudChannels,
    saveCloudChannel: saveCloudChannel,
    deleteCloudChannel: deleteCloudChannel
  };
})();