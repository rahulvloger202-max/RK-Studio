#!/usr/bin/env python3
"""rkctl — Official RK-Studio CLI for Termux, PrimX-IDE & CI/CD (uses rk_pat_ tokens)"""
import argparse, getpass, json, os, sys, urllib.error, urllib.parse, urllib.request

DEFAULT_API = "https://rk-studio-api.onrender.com/api/v1"
CFG_PATH = os.path.expanduser("~/.rkstudio_pat.json")

def load_cfg():
    if os.path.isfile(CFG_PATH):
        try: return json.load(open(CFG_PATH, encoding="utf-8"))
        except Exception: pass
    return {}

def save_cfg(token, api_base, meta=None):
    data = {"token": token, "api": api_base, "meta": meta or {}}
    open(CFG_PATH, "w", encoding="utf-8").write(json.dumps(data, indent=2) + "\n")
    try: os.chmod(CFG_PATH, 0o600)
    except Exception: pass

def get_auth(args):
    cfg = load_cfg()
    tok = getattr(args, "token", None) or os.environ.get("RK_PAT") or cfg.get("token", "")
    api = (getattr(args, "api", None) or os.environ.get("RK_API") or cfg.get("api") or DEFAULT_API).rstrip("/")
    if not tok:
        sys.exit("Error: No PAT token found. Run: rkctl login")
    return tok, api

def api_req(api, path, token, method="GET", payload=None, raw_bytes=None, content_type=None):
    url = api + path
    headers = {"Authorization": "Bearer " + token, "User-Agent": "rkctl/1.0"}
    data = None
    if raw_bytes is not None:
        data = raw_bytes
        headers["Content-Type"] = content_type or "application/octet-stream"
    elif payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            txt = resp.read().decode("utf-8", "replace")
            return resp.status, (json.loads(txt) if txt.strip().startswith("{") else {"raw": txt})
    except urllib.error.HTTPError as e:
        txt = e.read().decode("utf-8", "replace")
        try: body = json.loads(txt)
        except Exception: body = {"error": txt[:200]}
        if e.code == 403:
            sys.exit(f"Permission Denied (HTTP 403): {body.get('error', 'Token lacks required scope')}")
        if e.code == 401:
            sys.exit(f"Unauthorized (HTTP 401): {body.get('error', 'Invalid, expired or revoked PAT token')}")
        sys.exit(f"HTTP {e.code}: {body.get('error', txt[:200])}")
    except Exception as e:
        sys.exit(f"Network Error: {e}")

def cmd_login(args):
    api = (args.api or os.environ.get("RK_API") or DEFAULT_API).rstrip("/")
    tok = (args.pat or getpass.getpass("Paste RK-Studio PAT (rk_pat_...): ")).strip()
    if not tok.startswith("rk_pat_"):
        sys.exit("Invalid token format. Expected rk_pat_...")
    print("Verifying PAT on RK-Studio API...")
    _, info = api_req(api, "/whoami", tok, method="POST")
    save_cfg(tok, api, info)
    scopes = ", ".join(info.get("scopes") or [])
    print(f"Logged in as: {info.get('name') or info.get('email') or 'Developer'}")
    print(f"Token Label : {info.get('label', 'PAT')}")
    print(f"Permissions : {scopes or 'default'}")

def cmd_whoami(args):
    tok, api = get_auth(args)
    _, info = api_req(api, "/whoami", tok, method="POST")
    print(json.dumps(info, indent=2))

def cmd_apps(args):
    tok, api = get_auth(args)
    q = "?mine=1" if args.mine else ""
    _, data = api_req(api, "/apps" + q, tok, method="GET")
    apps = data.get("apps") or []
    if not apps:
        print("No apps found.")
        return
    for a in apps:
        aid = a.get("id") or a.get("cloudId") or "-"
        print(f"{aid:<24} | {a.get('name','?'):<22} | {a.get('version',''):<10} | {a.get('downloadUrl','')}")

def upload_file(api, tok, fpath):
    if not os.path.isfile(fpath):
        sys.exit("File not found: " + fpath)
    fname = os.path.basename(fpath)
    sz = os.path.getsize(fpath)
    print(f"Uploading {fname} ({sz / 1048576:.2f} MB)...")
    raw = open(fpath, "rb").read()
    _, res = api_req(api, "/upload?filename=" + urllib.parse.quote(fname), tok, method="POST", raw_bytes=raw)
    return res

def cmd_upload(args):
    tok, api = get_auth(args)
    res = upload_file(api, tok, args.file)
    print("Direct URL:", res.get("downloadUrl", ""))
    print("SHA-256   :", res.get("sha256", ""))
    print("Size      :", res.get("size", ""))

def cmd_publish(args):
    tok, api = get_auth(args)
    dl_url = args.url or ""
    sha256 = ""
    size_txt = ""
    if args.file:
        up = upload_file(api, tok, args.file)
        dl_url = up.get("downloadUrl") or dl_url
        sha256 = up.get("sha256", "")
        size_txt = up.get("size", "")
    if not dl_url:
        sys.exit("Provide --file <apk/zip> or --url <direct_url>")
    payload = {
        "name": args.name,
        "version": args.version,
        "category": args.cat,
        "fileType": args.type or ("APK" if dl_url.lower().endswith(".apk") else "ZIP"),
        "downloadUrl": dl_url,
        "sha256": sha256,
        "size": size_txt,
        "packageId": args.pkg or "",
        "versionCode": int(args.vcode or 0),
        "authorName": args.author or "",
        "description": args.desc or "",
        "changelog": args.changelog or "",
        "githubRepo": args.repo or ""
    }
    if args.id:
        _, res = api_req(api, "/apps/" + urllib.parse.quote(args.id), tok, method="PATCH", payload=payload)
    else:
        _, res = api_req(api, "/apps", tok, method="POST", payload=payload)
    print("Published OK:", json.dumps(res, indent=2))

def cmd_delete(args):
    tok, api = get_auth(args)
    _, res = api_req(api, "/apps/" + urllib.parse.quote(args.app_id), tok, method="DELETE")
    print("Deleted:", json.dumps(res))

def cmd_repo(args):
    tok, api = get_auth(args)
    if args.action == "list":
        _, res = api_req(api, "/repos", tok, method="GET")
        for r in (res.get("repos") or []):
            print(f"{r.get('slug','?'):<36} | {r.get('category','OSS')}")
    elif args.action == "add":
        if not args.slug: sys.exit("Usage: rkctl repo add owner/repo")
        _, res = api_req(api, "/repos", tok, method="POST", payload={"slug": args.slug, "category": args.cat or "Open Source"})
        print("Repo Linked:", json.dumps(res))
    elif args.action == "rm":
        if not args.slug: sys.exit("Usage: rkctl repo rm owner/repo")
        _, res = api_req(api, "/repos/" + urllib.parse.quote(args.slug, safe=""), tok, method="DELETE")
        print("Repo Removed:", json.dumps(res))

def main():
    p = argparse.ArgumentParser(prog="rkctl", description="RK-Studio PAT CLI (Termux / PrimX)")
    p.add_argument("--api", help="Override RK-Studio API base URL")
    p.add_argument("--token", help="Override rk_pat_ token")
    sub = p.add_subparsers(dest="cmd", required=True)

    s_lo = sub.add_parser("login", help="Save & verify your rk_pat_ token")
    s_lo.add_argument("pat", nargs="?", help="rk_pat_... token")
    s_lo.set_defaults(func=cmd_login)

    s_wh = sub.add_parser("whoami", help="Show token owner & granted permissions")
    s_wh.set_defaults(func=cmd_whoami)

    s_ap = sub.add_parser("apps", help="List apps")
    s_ap.add_argument("--mine", action="store_true", help="Only my apps")
    s_ap.set_defaults(func=cmd_apps)

    s_up = sub.add_parser("upload", help="Upload APK/ZIP and get direct download link")
    s_up.add_argument("file", help="Path to local file")
    s_up.set_defaults(func=cmd_upload)

    s_pb = sub.add_parser("publish", help="Upload & publish or update an app")
    s_pb.add_argument("--file", help="Local APK/ZIP to upload")
    s_pb.add_argument("--url", help="Direct download URL (if already hosted)")
    s_pb.add_argument("--id", help="Existing app ID to update")
    s_pb.add_argument("--name", required=True, help="App / Tool Name")
    s_pb.add_argument("--version", default="v1.0", help="Version string")
    s_pb.add_argument("--cat", default="APKs", help="Category")
    s_pb.add_argument("--type", help="File type (APK, ZIP, JAR, DEB)")
    s_pb.add_argument("--pkg", help="Android Package ID (com.your.app)")
    s_pb.add_argument("--vcode", type=int, default=0, help="Version code")
    s_pb.add_argument("--author", help="Developer display name")
    s_pb.add_argument("--desc", default="", help="About description")
    s_pb.add_argument("--changelog", default="", help="Changelog")
    s_pb.add_argument("--repo", default="", help="GitHub owner/repo")
    s_pb.set_defaults(func=cmd_publish)

    s_dl = sub.add_parser("delete", help="Delete a published app")
    s_dl.add_argument("app_id", help="App cloudId")
    s_dl.set_defaults(func=cmd_delete)

    s_rp = sub.add_parser("repo", help="Link or unlink GitHub repos on RK-Studio")
    s_rp.add_argument("action", choices=["list", "add", "rm"])
    s_rp.add_argument("slug", nargs="?", help="owner/repo")
    s_rp.add_argument("--cat", help="Category")
    s_rp.set_defaults(func=cmd_repo)

    args = p.parse_args()
    args.func(args)

if __name__ == "__main__":
    main()
