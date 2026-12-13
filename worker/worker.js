const JWK_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const MAX_SINGLE_BYTES = 95 * 1024 * 1024;
let cachedJwks = null;
let cachedJwksExp = 0;

function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-RK-Filename, X-RK-Filetype, X-RK-Version, X-RK-AppName, X-RK-UploadId, X-RK-ChunkIndex, X-RK-ChunkTotal, X-RK-TotalSize"
  };
}

function jsonResp(data, status, env) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders(env))
  });
}

function b64UrlToUint8(str) {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function getGoogleJwks() {
  const now = Date.now();
  if (cachedJwks && now < cachedJwksExp) return cachedJwks;
  const res = await fetch(JWK_URL);
  if (!res.ok) throw new Error("Unable to fetch Firebase public keys");
  const data = await res.json();
  cachedJwks = data.keys || [];
  cachedJwksExp = now + 3600 * 1000;
  return cachedJwks;
}

async function verifyFirebaseToken(request, env) {
  const authHeader = request.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) throw new Error("Missing auth token");
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid token format");

  const header = JSON.parse(new TextDecoder().decode(b64UrlToUint8(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(b64UrlToUint8(parts[1])));
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.aud !== env.FIREBASE_PROJECT_ID) throw new Error("Token audience mismatch");
  if (payload.iss !== "https://securetoken.google.com/" + env.FIREBASE_PROJECT_ID) throw new Error("Invalid token issuer");
  if (!payload.exp || payload.exp < nowSec) throw new Error("Token expired");
  if (!payload.sub) throw new Error("Missing user subject");

  const jwks = await getGoogleJwks();
  const jwk = jwks.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("Signing key not found");

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    b64UrlToUint8(parts[2]),
    new TextEncoder().encode(parts[0] + "." + parts[1])
  );
  if (!valid) throw new Error("Invalid token signature");
  return { uid: payload.sub, email: payload.email || "" };
}

function ghHeaders(env, extra) {
  return Object.assign(
    {
      Authorization: "Bearer " + env.GH_TOKEN,
      Accept: "application/vnd.github+json",
      "User-Agent": "RK-Studio-Dev-Edge/3.0"
    },
    extra || {}
  );
}

async function ensureDeveloperRelease(env, uid) {
  const tag = "dev-" + String(uid).replace(/[^a-zA-Z0-9]/g, "").slice(0, 12).toLowerCase();
  const base = "https://api.github.com/repos/" + encodeURIComponent(env.GH_OWNER) + "/" + encodeURIComponent(env.GH_REPO);

  const getRes = await fetch(base + "/releases/tags/" + encodeURIComponent(tag), { headers: ghHeaders(env) });
  if (getRes.ok) return await getRes.json();

  const createRes = await fetch(base + "/releases", {
    method: "POST",
    headers: ghHeaders(env, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      tag_name: tag,
      name: "RK Studio Dev Bucket (" + tag + ")",
      body: "Managed automatically by RK Studio Dev Edge Engine.",
      draft: false,
      prerelease: false
    })
  });
  if (!createRes.ok) throw new Error("Storage bucket init failed: " + (await createRes.text()));
  return await createRes.json();
}

async function uploadReleaseAsset(env, releaseId, assetName, buffer, contentType) {
  const endpoint =
    "https://uploads.github.com/repos/" +
    encodeURIComponent(env.GH_OWNER) +
    "/" +
    encodeURIComponent(env.GH_REPO) +
    "/releases/" +
    releaseId +
    "/assets?name=" +
    encodeURIComponent(assetName);

  const res = await fetch(endpoint, {
    method: "POST",
    headers: ghHeaders(env, { "Content-Type": contentType || "application/octet-stream" }),
    body: buffer
  });
  if (!res.ok) throw new Error("Storage rejected asset (" + res.status + "): " + (await res.text()));
  return await res.json();
}

async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function unwrapFirestoreFields(fields) {
  const out = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    if ("stringValue" in v) out[k] = v.stringValue;
    else if ("integerValue" in v) out[k] = Number(v.integerValue);
    else if ("doubleValue" in v) out[k] = Number(v.doubleValue);
    else if ("booleanValue" in v) out[k] = Boolean(v.booleanValue);
  }
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    try {
      if (url.pathname === "/api/health") {
        return jsonResp({ ok: true, service: "RK Studio Dev Edge Engine", version: "3.0", chunkedUpload: true }, 200, env);
      }

      if (url.pathname === "/api/space/init" && request.method === "POST") {
        const user = await verifyFirebaseToken(request, env);
        const rel = await ensureDeveloperRelease(env, user.uid);
        return jsonResp({ ok: true, bucket: rel.tag_name }, 200, env);
      }

      // Single-shot upload for files <= 95 MB
      if (url.pathname === "/api/upload" && request.method === "POST") {
        const user = await verifyFirebaseToken(request, env);
        const rawName = decodeURIComponent(request.headers.get("X-RK-Filename") || "package.bin");
        const fileType = (request.headers.get("X-RK-Filetype") || "BIN").toUpperCase();
        const version = (request.headers.get("X-RK-Version") || "v1.0").replace(/[^a-zA-Z0-9._-]/g, "");
        const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 90) || "release.bin";

        const buffer = await request.arrayBuffer();
        if (!buffer.byteLength) return jsonResp({ error: "Empty file upload" }, 400, env);
        if (buffer.byteLength > MAX_SINGLE_BYTES) return jsonResp({ error: "Use chunked upload for files over 95 MB" }, 413, env);

        if (fileType === "APK" || fileType === "ZIP" || fileType === "JAR") {
          const head = new Uint8Array(buffer.slice(0, 2));
          if (head[0] !== 0x50 || head[1] !== 0x4b) {
            return jsonResp({ error: "Invalid archive/APK signature (security check failed)" }, 400, env);
          }
        }

        const hash = await sha256Hex(buffer);
        const rel = await ensureDeveloperRelease(env, user.uid);
        const asset = await uploadReleaseAsset(env, rel.id, Date.now() + "_" + version + "_" + safeName, buffer);
        const whiteLabelUrl = url.origin + "/dl/" + asset.id + "/" + encodeURIComponent(safeName);
        return jsonResp({
          ok: true,
          assetId: asset.id,
          filename: safeName,
          sizeBytes: buffer.byteLength,
          sizeText: formatSize(buffer.byteLength),
          sha256: hash,
          downloadUrl: whiteLabelUrl
        }, 200, env);
      }

      // Multi-part chunked upload for large APKs & tools (> 25 MB, e.g. 100 MB - 500 MB+)
      if (url.pathname === "/api/upload-chunk" && request.method === "POST") {
        const user = await verifyFirebaseToken(request, env);
        const uploadId = (request.headers.get("X-RK-UploadId") || String(Date.now())).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
        const chunkIndex = Number(request.headers.get("X-RK-ChunkIndex") || "0");
        const chunkTotal = Number(request.headers.get("X-RK-ChunkTotal") || "1");
        const fileType = (request.headers.get("X-RK-Filetype") || "BIN").toUpperCase();
        const rawName = decodeURIComponent(request.headers.get("X-RK-Filename") || "package.bin");
        const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 90) || "release.bin";

        const buffer = await request.arrayBuffer();
        if (!buffer.byteLength) return jsonResp({ error: "Empty chunk" }, 400, env);
        if (chunkIndex === 0 && (fileType === "APK" || fileType === "ZIP" || fileType === "JAR")) {
          const head = new Uint8Array(buffer.slice(0, 2));
          if (head[0] !== 0x50 || head[1] !== 0x4b) {
            return jsonResp({ error: "Invalid archive/APK header on chunk 0" }, 400, env);
          }
        }

        const rel = await ensureDeveloperRelease(env, user.uid);
        const partName = "chunk_" + uploadId + "_p" + String(chunkIndex).padStart(4, "0") + ".bin";
        const asset = await uploadReleaseAsset(env, rel.id, partName, buffer);
        return jsonResp({
          ok: true,
          chunkIndex: chunkIndex,
          chunkTotal: chunkTotal,
          assetId: asset.id,
          filename: safeName
        }, 200, env);
      }

      // Finalize chunked upload into a single white-label streaming manifest URL
      if (url.pathname === "/api/upload-finalize" && request.method === "POST") {
        const user = await verifyFirebaseToken(request, env);
        const body = await request.json();
        const safeName = String(body.filename || "package.apk").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 90);
        const partIds = Array.isArray(body.partIds) ? body.partIds.map(Number).filter((n) => Number.isFinite(n) && n > 0) : [];
        const totalSize = Number(body.totalSize || 0);
        if (!partIds.length) return jsonResp({ error: "No chunk IDs provided" }, 400, env);

        const rel = await ensureDeveloperRelease(env, user.uid);
        const manifestJson = JSON.stringify({
          filename: safeName,
          totalSize: totalSize,
          sha256: String(body.sha256 || ""),
          partIds: partIds
        });
        const manifestBuf = new TextEncoder().encode(manifestJson);
        const mAsset = await uploadReleaseAsset(env, rel.id, "manifest_" + Date.now() + ".json", manifestBuf, "application/json");
        const downloadUrl = url.origin + "/dl-chunked/" + mAsset.id + "/" + encodeURIComponent(safeName);
        return jsonResp({
          ok: true,
          manifestId: mAsset.id,
          sizeText: formatSize(totalSize),
          sha256: String(body.sha256 || ""),
          downloadUrl: downloadUrl
        }, 200, env);
      }

      // White-label single asset download gateway
      if (url.pathname.startsWith("/dl/") && request.method === "GET") {
        const segs = url.pathname.split("/").filter(Boolean);
        const assetId = segs[1];
        const fileName = decodeURIComponent(segs[2] || "rk-studio-package.apk").replace(/[^a-zA-Z0-9._-]/g, "_");
        if (!assetId || !/^\d+$/.test(assetId)) return new Response("Invalid download link", { status: 400 });

        const assetApi =
          "https://api.github.com/repos/" +
          encodeURIComponent(env.GH_OWNER) + "/" + encodeURIComponent(env.GH_REPO) +
          "/releases/assets/" + assetId;
        const upstream = await fetch(assetApi, {
          headers: ghHeaders(env, { Accept: "application/octet-stream" }),
          redirect: "follow"
        });
        if (!upstream.ok) return new Response("Package not found", { status: 404 });

        const mime = /\.apk$/i.test(fileName) ? "application/vnd.android.package-archive" : "application/octet-stream";
        const respHeaders = new Headers();
        respHeaders.set("Content-Type", mime);
        respHeaders.set("Content-Disposition", 'attachment; filename="' + fileName + '"');
        const len = upstream.headers.get("Content-Length");
        if (len) respHeaders.set("Content-Length", len);
        respHeaders.set("Cache-Control", "public, max-age=86400");
        return new Response(upstream.body, { status: 200, headers: respHeaders });
      }

      // White-label stitched multi-chunk download gateway
      if (url.pathname.startsWith("/dl-chunked/") && request.method === "GET") {
        const segs = url.pathname.split("/").filter(Boolean);
        const manifestId = segs[1];
        if (!manifestId || !/^\d+$/.test(manifestId)) return new Response("Invalid manifest link", { status: 400 });

        const baseAssetApi =
          "https://api.github.com/repos/" +
          encodeURIComponent(env.GH_OWNER) + "/" + encodeURIComponent(env.GH_REPO) +
          "/releases/assets/";
        const mRes = await fetch(baseAssetApi + manifestId, {
          headers: ghHeaders(env, { Accept: "application/octet-stream" }),
          redirect: "follow"
        });
        if (!mRes.ok) return new Response("Manifest not found", { status: 404 });
        const manifest = await mRes.json();
        const fileName = String(manifest.filename || segs[2] || "package.apk").replace(/[^a-zA-Z0-9._-]/g, "_");
        const partIds = Array.isArray(manifest.partIds) ? manifest.partIds : [];

        const { readable, writable } = new TransformStream();
        (async () => {
          const writer = writable.getWriter();
          try {
            for (const pid of partIds) {
              const pRes = await fetch(baseAssetApi + pid, {
                headers: ghHeaders(env, { Accept: "application/octet-stream" }),
                redirect: "follow"
              });
              if (!pRes.ok || !pRes.body) throw new Error("Chunk missing");
              const reader = pRes.body.getReader();
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                await writer.write(value);
              }
            }
            await writer.close();
          } catch (e) {
            await writer.abort(e);
          }
        })();

        const mime = /\.apk$/i.test(fileName) ? "application/vnd.android.package-archive" : "application/octet-stream";
        const headers = new Headers();
        headers.set("Content-Type", mime);
        headers.set("Content-Disposition", 'attachment; filename="' + fileName + '"');
        if (manifest.totalSize) headers.set("Content-Length", String(manifest.totalSize));
        return new Response(readable, { status: 200, headers: headers });
      }

      // Public JSON Catalog API
      if (url.pathname === "/api/catalog" && request.method === "GET") {
        if (!env.FIREBASE_PROJECT_ID) return jsonResp({ error: "Not configured" }, 404, env);
        const fsUrl =
          "https://firestore.googleapis.com/v1/projects/" +
          encodeURIComponent(env.FIREBASE_PROJECT_ID) +
          "/databases/(default)/documents/apps?pageSize=50";
        const fsRes = await fetch(fsUrl);
        if (!fsRes.ok) return jsonResp({ apps: [] }, 200, env);
        const body = await fsRes.json();
        const apps = (body.documents || [])
          .map((d) => Object.assign({ id: d.name.split("/").pop() }, unwrapFirestoreFields(d.fields)))
          .filter((a) => a.status === "approved");
        return jsonResp({ count: apps.length, apps: apps }, 200, env);
      }

      if (url.pathname.startsWith("/api/update/") && request.method === "GET") {
        const appId = decodeURIComponent(url.pathname.replace("/api/update/", "").replace(/\.json$/i, ""));
        if (!env.FIREBASE_PROJECT_ID || !appId) return jsonResp({ error: "Not configured" }, 404, env);
        const fsUrl =
          "https://firestore.googleapis.com/v1/projects/" +
          encodeURIComponent(env.FIREBASE_PROJECT_ID) +
          "/databases/(default)/documents/apps/" + encodeURIComponent(appId);
        const fsRes = await fetch(fsUrl);
        if (!fsRes.ok) return jsonResp({ error: "App not found" }, 404, env);
        const doc = await fsRes.json();
        const data = unwrapFirestoreFields(doc.fields);
        if (data.status !== "approved") return jsonResp({ error: "Release unavailable" }, 404, env);
        return jsonResp({
          appId: appId,
          name: data.name || "",
          packageName: data.packageName || "",
          latestVersion: data.version || "v1.0",
          size: data.size || "",
          fileType: data.fileType || "APK",
          sha256: data.sha256 || "",
          changelog: data.changelog || "",
          downloadUrl: data.downloadUrl || ""
        }, 200, env);
      }

      if (url.pathname.startsWith("/run/") && request.method === "GET") {
        const appId = decodeURIComponent(url.pathname.replace("/run/", ""));
        if (!env.FIREBASE_PROJECT_ID || !appId) return new Response("# App not found\n", { status: 404 });
        const fsUrl =
          "https://firestore.googleapis.com/v1/projects/" +
          encodeURIComponent(env.FIREBASE_PROJECT_ID) +
          "/databases/(default)/documents/apps/" + encodeURIComponent(appId);
        const fsRes = await fetch(fsUrl);
        if (!fsRes.ok) return new Response("# Script not found\n", { status: 404 });
        const doc = await fsRes.json();
        const data = unwrapFirestoreFields(doc.fields);
        if (data.status !== "approved" || !data.downloadUrl) return new Response("# Unavailable\n", { status: 404 });
        const safeDl = String(data.downloadUrl).replace(/"/g, "");
        const script =
          "#!/usr/bin/env bash\nset -e\n" +
          'echo "[RK Studio Dev] Installing ' + String(data.name || appId).replace(/"/g, "") + ' (' + String(data.version || "") + ')..."\n' +
          'curl -fsSL "' + safeDl + '" | bash\n';
        return new Response(script, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }

      return jsonResp({ error: "Route not found" }, 404, env);
    } catch (err) {
      return jsonResp({ error: err.message || "Edge engine error" }, 500, env);
    }
  }
};