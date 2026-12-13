const GH_OWNER = Deno.env.get("GH_OWNER") || "rahulvloger202-max";
const GH_REPO = Deno.env.get("GH_REPO") || "RK-Studio";
const GH_TOKEN = Deno.env.get("GH_TOKEN") || "";
const PROJECT_ID = Deno.env.get("FIREBASE_PROJECT_ID") || "rk-studio-dev";
const FB_API_KEY = Deno.env.get("FIREBASE_API_KEY") || "AIzaSyBD3c8of7HO8aE4Orvvf-9enR6aGULQygc";
const UPLOAD_TAG = "rk-uploads";

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-File-Name",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

async function sha256Hex(data: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function unwrap(v: any): any {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return Boolean(v.booleanValue);
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(unwrap);
  if ("mapValue" in v) return unwrapFields(v.mapValue.fields || {});
  return null;
}

function unwrapFields(fields: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields || {})) out[k] = unwrap(v);
  return out;
}

async function verifyAuth(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;

  if (token.startsWith("rk_pat_")) {
    const hash = await sha256Hex(new TextEncoder().encode(token));
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/tokens/${hash}`;
    const r = await fetch(url);
    if (!r.ok) return null;
    const doc = await r.json();
    const d = unwrapFields(doc.fields || {});
    if (d.revoked) return null;
    return { uid: d.ownerUid, type: "pat", scopes: d.scopes || [], label: d.label || "PAT" };
  }

  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FB_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken: token }),
  });
  if (!r.ok) return null;
  const data = await r.json();
  const u = data.users?.[0];
  if (!u) return null;
  return { uid: u.localId, email: u.email, type: "firebase", scopes: ["*"] };
}

async function getReleaseId(): Promise<number> {
  const headers = {
    Authorization: `Bearer ${GH_TOKEN}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "RK-Studio-Dev",
  };
  let r = await fetch(`https://api.github.com/repos/${GH_OWNER}/${GH_REPO}/releases/tags/${UPLOAD_TAG}`, { headers });
  if (r.ok) return (await r.json()).id;

  r = await fetch(`https://api.github.com/repos/${GH_OWNER}/${GH_REPO}/releases`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ tag_name: UPLOAD_TAG, name: "RK Studio Direct Uploads", body: "Hosted builds" }),
  });
  if (!r.ok) throw new Error("GitHub release bucket error: " + r.status);
  return (await r.json()).id;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  const path = url.pathname;

  if (path === "/" || path === "/health") {
    return json({ ok: true, service: "RK Studio Dev Edge API", storageReady: Boolean(GH_TOKEN) });
  }

  if (path === "/api/catalog" && req.method === "GET") {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/apps?pageSize=60`);
    const data = await r.json();
    const apps = (data.documents || [])
      .map((doc: any) => ({ id: doc.name.split("/").pop(), ...unwrapFields(doc.fields || {}) }))
      .filter((a: any) => a.status === "approved");
    return json({ ok: true, count: apps.length, apps });
  }

  if (path.startsWith("/api/app/") && req.method === "GET") {
    const id = encodeURIComponent(path.replace("/api/app/", ""));
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/apps/${id}`);
    if (!r.ok) return json({ ok: false, error: "App not found" }, 404);
    const doc = await r.json();
    return json({ ok: true, app: { id, ...unwrapFields(doc.fields || {}) } });
  }

  if (path === "/api/verify-token" && req.method === "POST") {
    const user = await verifyAuth(req);
    if (!user) return json({ ok: false, error: "Invalid or revoked token" }, 401);
    return json({ ok: true, user });
  }

  if (path === "/api/upload" && req.method === "POST") {
    if (!GH_TOKEN) return json({ ok: false, error: "GH_TOKEN server par set nahi hai" }, 500);
    const user = await verifyAuth(req);
    if (!user) return json({ ok: false, error: "Login ya valid rk_pat token zaroori hai" }, 401);

    const rawName = url.searchParams.get("filename") || req.headers.get("X-File-Name") || "release.apk";
    const safeName = `${Date.now()}_${rawName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (!bytes.byteLength) return json({ ok: false, error: "Empty file" }, 400);

    try {
      const sha256 = await sha256Hex(bytes);
      const relId = await getReleaseId();
      const up = await fetch(
        `https://uploads.github.com/repos/${GH_OWNER}/${GH_REPO}/releases/${relId}/assets?name=${encodeURIComponent(safeName)}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${GH_TOKEN}`,
            "Content-Type": "application/octet-stream",
            "User-Agent": "RK-Studio-Dev",
          },
          body: bytes,
        },
      );
      const asset = await up.json();
      if (!up.ok) return json({ ok: false, error: asset.message || "GitHub upload failed" }, 502);

      return json({
        ok: true,
        fileName: safeName,
        sizeBytes: bytes.byteLength,
        size: (bytes.byteLength / 1048576).toFixed(2) + " MB",
        sha256,
        downloadUrl: asset.browser_download_url,
        uploaderUid: user.uid,
      });
    } catch (e: any) {
      return json({ ok: false, error: e.message || "Upload error" }, 500);
    }
  }

  return json({ ok: false, error: "Route not found" }, 404);
});
