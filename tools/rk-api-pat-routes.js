/**
 * Drop-in Express Router for rk-studio-api.onrender.com
 * Enforces GitHub-style Fine-Grained PAT (rk_pat_...) + Scopes + Expiry
 *
 * Usage in your Render server.js:
 *   const registerPatRoutes = require("./rk-api-pat-routes");
 *   registerPatRoutes(app, admin); // admin = firebase-admin instance
 */
const crypto = require("crypto");

function sha256(str) {
  return crypto.createHash("sha256").update(String(str || "")).digest("hex");
}

function channelDocId(slug) {
  return String(slug || "").toLowerCase().trim().replace(/[^a-z0-9._-]+/g, "__");
}

module.exports = function registerPatRoutes(app, admin) {
  const db = admin.firestore();

  async function resolveAuth(req, res, next) {
    const hdr = String(req.headers.authorization || "");
    const tok = hdr.startsWith("Bearer ") ? hdr.slice(7).trim() : "";
    if (!tok) return res.status(401).json({ ok: false, error: "Missing Bearer token" });

    if (tok.startsWith("rk_pat_")) {
      try {
        const hash = sha256(tok);
        const snap = await db.collection("tokens").doc(hash).get();
        if (!snap.exists) return res.status(401).json({ ok: false, error: "Invalid or revoked PAT token" });
        const t = snap.data() || {};
        if (t.revoked) return res.status(401).json({ ok: false, error: "PAT token has been revoked" });
        if (t.expiresAt && Number(t.expiresAt) > 0 && Date.now() > Number(t.expiresAt)) {
          return res.status(401).json({ ok: false, error: "PAT token has expired" });
        }
        req.rkAuth = {
          kind: "pat",
          tokenHash: hash,
          uid: t.ownerUid,
          email: t.ownerEmail || "",
          name: t.ownerName || (t.ownerEmail ? t.ownerEmail.split("@")[0] : "Developer"),
          isAdmin: Boolean(t.isAdmin),
          label: t.label || "PAT",
          scopes: Array.isArray(t.scopes) ? t.scopes : [],
          expiresAt: Number(t.expiresAt || 0)
        };
        db.collection("tokens").doc(hash).update({ lastUsedAt: Date.now() }).catch(() => {});
        return next();
      } catch (e) {
        return res.status(500).json({ ok: false, error: e.message || "PAT verify error" });
      }
    }

    try {
      const dec = await admin.auth().verifyIdToken(tok);
      req.rkAuth = {
        kind: "firebase",
        uid: dec.uid,
        email: dec.email || "",
        name: dec.name || (dec.email ? dec.email.split("@")[0] : "Developer"),
        isAdmin: false,
        scopes: ["read:catalog", "upload:files", "publish:releases", "delete:apps", "manage:repos"]
      };
      return next();
    } catch (e) {
      return res.status(401).json({ ok: false, error: "Invalid auth token" });
    }
  }

  function requireScope(scope) {
    return function (req, res, next) {
      const a = req.rkAuth;
      if (!a) return res.status(401).json({ ok: false, error: "Unauthorized" });
      if (a.kind === "firebase" || a.scopes.includes(scope) || a.scopes.includes("admin:catalog")) {
        return next();
      }
      return res.status(403).json({
        ok: false,
        error: "Token missing required permission: " + scope,
        requiredScope: scope,
        grantedScopes: a.scopes
      });
    };
  }

  app.post("/api/v1/whoami", resolveAuth, (req, res) => {
    const a = req.rkAuth;
    res.json({
      ok: true, uid: a.uid, email: a.email, name: a.name,
      label: a.label || "", scopes: a.scopes, expiresAt: a.expiresAt || 0, isAdmin: a.isAdmin
    });
  });

  app.post("/api/v1/apps", resolveAuth, requireScope("publish:releases"), async (req, res) => {
    try {
      const b = req.body || {};
      const name = String(b.name || "").trim();
      const downloadUrl = String(b.downloadUrl || "").trim();
      if (!name || !downloadUrl) return res.status(400).json({ ok: false, error: "name and downloadUrl required" });
      const now = Date.now();
      const doc = {
        name,
        version: String(b.version || "v1.0").trim(),
        category: String(b.category || "APKs").trim(),
        fileType: String(b.fileType || "APK").toUpperCase(),
        size: String(b.size || "").trim(),
        iconUrl: String(b.iconUrl || ""),
        screenshots: Array.isArray(b.screenshots) ? b.screenshots.slice(0, 8) : [],
        sha256: String(b.sha256 || ""),
        downloadUrl,
        githubRepo: String(b.githubRepo || "").trim(),
        packageId: String(b.packageId || "").trim(),
        versionCode: Number(b.versionCode || 0),
        description: String(b.description || "").trim(),
        changelog: String(b.changelog || "").trim(),
        authorUid: req.rkAuth.uid,
        authorName: String(b.authorName || req.rkAuth.name || "Developer").trim(),
        authorEmail: req.rkAuth.email,
        status: req.rkAuth.isAdmin ? "approved" : "pending",
        featured: false,
        isOfficial: Boolean(req.rkAuth.isAdmin),
        downloads: 0,
        stars: 0,
        versions: [],
        createdAt: now,
        updatedAt: now
      };
      const ref = await db.collection("apps").add(doc);
      res.status(201).json({ ok: true, id: ref.id, status: doc.status, app: Object.assign({ id: ref.id }, doc) });
    } catch (e) {
      res.status(500).json({ ok: false, error: e.message });
    }
  });

  app.patch("/api/v1/apps/:id", resolveAuth, requireScope("publish:releases"), async (req, res) => {
    try {
      const ref = db.collection("apps").doc(req.params.id);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ ok: false, error: "App not found" });
      const cur = snap.data() || {};
      if (cur.authorUid !== req.rkAuth.uid && !req.rkAuth.isAdmin) {
        return res.status(403).json({ ok: false, error: "Not owner of this app" });
      }
      const b = req.body || {};
      const patch = { updatedAt: Date.now() };
      ["name", "version", "category", "fileType", "size", "iconUrl", "sha256", "downloadUrl", "githubRepo", "packageId", "description", "changelog", "authorName"].forEach((k) => {
        if (b[k] !== undefined) patch[k] = String(b[k]).trim();
      });
      if (b.versionCode !== undefined) patch.versionCode = Number(b.versionCode || 0);
      if (Array.isArray(b.screenshots)) patch.screenshots = b.screenshots.slice(0, 8);
      await ref.update(patch);
      res.json({ ok: true, id: req.params.id, updated: Object.keys(patch) });
    } catch (e) {
      res.status(500).json({ ok: false, error: e.message });
    }
  });

  app.delete("/api/v1/apps/:id", resolveAuth, requireScope("delete:apps"), async (req, res) => {
    try {
      const ref = db.collection("apps").doc(req.params.id);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ ok: false, error: "App not found" });
      const cur = snap.data() || {};
      if (cur.authorUid !== req.rkAuth.uid && !req.rkAuth.isAdmin) {
        return res.status(403).json({ ok: false, error: "Not owner of this app" });
      }
      await ref.delete();
      res.json({ ok: true, deletedId: req.params.id });
    } catch (e) {
      res.status(500).json({ ok: false, error: e.message });
    }
  });

  app.get("/api/v1/repos", resolveAuth, requireScope("read:catalog"), async (req, res) => {
    const snap = await db.collection("channels").limit(50).get();
    const repos = [];
    snap.forEach((d) => repos.push(Object.assign({ id: d.id }, d.data())));
    res.json({ ok: true, repos });
  });

  app.post("/api/v1/repos", resolveAuth, requireScope("manage:repos"), async (req, res) => {
    const slug = String((req.body && req.body.slug) || "").trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "");
    if (!slug.includes("/")) return res.status(400).json({ ok: false, error: "Invalid owner/repo" });
    const parts = slug.split("/");
    const docId = channelDocId(slug);
    await db.collection("channels").doc(docId).set({
      slug, owner: parts[0], name: parts[1],
      category: String((req.body && req.body.category) || "Open Source"),
      htmlUrl: "https://github.com/" + slug,
      addedByUid: req.rkAuth.uid, addedByName: req.rkAuth.name, updatedAt: Date.now()
    }, { merge: true });
    res.status(201).json({ ok: true, slug });
  });

  app.delete("/api/v1/repos/:slug", resolveAuth, requireScope("manage:repos"), async (req, res) => {
    const slug = decodeURIComponent(req.params.slug || "");
    await db.collection("channels").doc(channelDocId(slug)).delete();
    res.json({ ok: true, removed: slug });
  });

  return { resolveAuth, requireScope };
};
