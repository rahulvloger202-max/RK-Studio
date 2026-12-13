window.RK_MASTER_API = "https://rk-studio-api.onrender.com";

window.RKMasterHub = (function () {
  var API = window.RK_MASTER_API;
  var ADMIN_EMAIL = "r45774092@gmail.com";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg, type) {
    if (window.RKProUI && RKProUI.toast) return RKProUI.toast(msg, type);
    if (window.RKUI && RKUI.toast) return RKUI.toast(msg, type);
  }

  function openModal(opts) {
    if (window.RKProUI && RKProUI.openModal) return RKProUI.openModal(opts);
    if (window.RKUI && RKUI.openModal) return RKUI.openModal(opts);
  }

  function closeModal() {
    if (window.RKProUI && RKProUI.closeModal) return RKProUI.closeModal();
    if (window.RKUI && RKUI.closeModal) return RKUI.closeModal();
  }

  function getUser() {
    if (window.firebase && firebase.auth && firebase.apps && firebase.apps.length) {
      return firebase.auth().currentUser;
    }
    return null;
  }

  /* 1. DIRECT BROWSER APK / FILE UPLOADER + 1-TAP STORE PUBLISH */
  function openUploader() {
    var u = getUser();
    if (!u) {
      toast("Upload karne ke liye pehle Sign In karein.", "warn");
      return;
    }

    var box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="rk-sec-card">' +
        '<strong style="display:block;margin-bottom:6px;">Direct Cloud APK / Tool Uploader (Up to 100 MB)</strong>' +
        '<p style="color:#94a3b8;font-size:0.84rem;margin:0 0 12px;">Phone se seedha APK, ZIP, ya Script chuno. Master Server file host karke real Direct Download Link aur SHA-256 hash dega.</p>' +
        '<input type="file" id="rkUpFile" style="margin-bottom:10px;" />' +
        '<div id="rkUpProgWrap" class="hidden" style="margin:10px 0;">' +
          '<div style="display:flex;justify-content:space-between;font-size:0.8rem;font-weight:800;margin-bottom:6px;">' +
            '<span id="rkUpStatusTxt">Uploading...</span><span id="rkUpPct">0%</span>' +
          "</div>" +
          '<div style="height:10px;background:#162036;border-radius:99px;overflow:hidden;">' +
            '<div id="rkUpBar" style="height:100%;width:0%;background:linear-gradient(90deg,#2563eb,#ff6b1a);transition:width 0.15s;"></div>' +
          "</div>" +
        "</div>" +
        '<button type="button" class="btn btn-primary btn-full" id="rkStartUpBtn">Upload to RK Cloud Storage</button>' +
      "</div>" +
      '<div id="rkUpResultCard" class="rk-sec-card hidden">' +
        '<strong style="display:block;color:#4ade80;margin-bottom:8px;">Upload Complete! Direct Link Ready</strong>' +
        '<div id="rkUpMeta" style="color:#cbd5e1;font-size:0.82rem;margin-bottom:8px;"></div>' +
        '<div id="rkUpUrlBox" class="code-box" style="word-break:break-all;margin-bottom:10px;"></div>' +
        '<button type="button" class="btn btn-secondary btn-full" id="rkCopyUpUrl" style="margin-bottom:14px;">Copy Direct Download URL</button>' +
        '<strong style="display:block;margin-bottom:8px;">Publish Directly to RK Studio Store</strong>' +
        '<form id="rkFastPubForm" class="rk-gate-form">' +
          '<input type="text" id="rkPubName" required placeholder="App / Tool Name (e.g. PrimX-IDE)" />' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
            '<input type="text" id="rkPubVer" required value="v1.0" placeholder="Version" />' +
            '<select id="rkPubCat"><option value="Android IDE">Android IDE</option><option value="Developer Tool">Developer Tool</option><option value="Termux Utility">Termux Utility</option><option value="Android App">Android App</option><option value="Script / CLI">Script / CLI</option></select>' +
          "</div>" +
          '<textarea id="rkPubDesc" rows="3" required placeholder="Short description & changelog..."></textarea>' +
          '<button type="submit" class="btn btn-primary btn-full" id="rkFastPubBtn">Publish Release Live</button>' +
        "</form>" +
      "</div>";

    openModal({ title: "Master Cloud Uploader", content: box });

    var uploaded = null;
    var fileIn = box.querySelector("#rkUpFile");
    var startBtn = box.querySelector("#rkStartUpBtn");
    var progWrap = box.querySelector("#rkUpProgWrap");
    var statusTxt = box.querySelector("#rkUpStatusTxt");
    var pctTxt = box.querySelector("#rkUpPct");
    var barEl = box.querySelector("#rkUpBar");
    var resCard = box.querySelector("#rkUpResultCard");

    startBtn.addEventListener("click", async function () {
      var file = fileIn.files && fileIn.files[0];
      if (!file) {
        toast("Pehle phone se koi file select karo.", "warn");
        return;
      }
      if (file.size > 100 * 1024 * 1024) {
        toast("100 MB se badi file ke liye Termux rk-upload.sh use karein.", "danger");
        return;
      }

      startBtn.disabled = true;
      startBtn.textContent = "Uploading to Master Server...";
      progWrap.classList.remove("hidden");
      statusTxt.textContent = "Connecting to Render Server (wake-up me ~50s lag sakta hai)...";
      pctTxt.textContent = "0%";
      barEl.style.width = "4%";

      try {
        var idToken = await u.getIdToken();
        var xhr = new XMLHttpRequest();
        xhr.open("POST", API + "/api/v1/upload?filename=" + encodeURIComponent(file.name), true);
        xhr.setRequestHeader("Authorization", "Bearer " + idToken);
        xhr.setRequestHeader("Content-Type", "application/octet-stream");

        xhr.upload.onprogress = function (ev) {
          if (ev.lengthComputable) {
            var p = Math.round((ev.loaded / ev.total) * 100);
            pctTxt.textContent = p + "%";
            barEl.style.width = p + "%";
            statusTxt.textContent = p < 100 ? "Uploading file..." : "Saving to GitHub Release Storage...";
          }
        };

        xhr.onload = function () {
          startBtn.disabled = false;
          startBtn.textContent = "Upload Another File";
          var data = {};
          try { data = JSON.parse(xhr.responseText); } catch (e) {}
          if (xhr.status >= 200 && xhr.status < 300 && data.ok) {
            uploaded = data;
            statusTxt.textContent = "Hosted Successfully!";
            pctTxt.textContent = "100%";
            barEl.style.width = "100%";
            resCard.classList.remove("hidden");
            box.querySelector("#rkUpMeta").textContent = "Size: " + data.size + " | SHA-256: " + String(data.sha256 || "").slice(0, 18) + "...";
            box.querySelector("#rkUpUrlBox").textContent = data.downloadUrl;
            box.querySelector("#rkPubName").value = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
            toast("APK/File Cloud par host ho gayi!", "success");
          } else {
            statusTxt.textContent = "Upload failed";
            toast(data.error || ("Server error " + xhr.status), "danger");
          }
        };

        xhr.onerror = function () {
          startBtn.disabled = false;
          startBtn.textContent = "Retry Upload";
          statusTxt.textContent = "Network error — server wake up ho raha hoga, 10s baad retry karein.";
          toast("Upload interrupted. Dobara try karein.", "danger");
        };

        xhr.send(file);
      } catch (err) {
        startBtn.disabled = false;
        startBtn.textContent = "Retry Upload";
        toast((err && err.message) || "Auth error.", "danger");
      }
    });

    box.querySelector("#rkCopyUpUrl").addEventListener("click", function () {
      if (uploaded && navigator.clipboard) {
        navigator.clipboard.writeText(uploaded.downloadUrl);
        toast("Direct Download URL copied!", "success");
      }
    });

    box.querySelector("#rkFastPubForm").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      if (!uploaded) return;
      var btn = box.querySelector("#rkFastPubBtn");
      btn.disabled = true;
      btn.textContent = "Publishing...";
      try {
        var isAdmin = (u.email || "").toLowerCase() === ADMIN_EMAIL;
        var docData = {
          name: box.querySelector("#rkPubName").value.trim(),
          version: box.querySelector("#rkPubVer").value.trim() || "v1.0",
          category: box.querySelector("#rkPubCat").value,
          description: box.querySelector("#rkPubDesc").value.trim(),
          downloadUrl: uploaded.downloadUrl,
          size: uploaded.size,
          sha256: uploaded.sha256,
          fileType: uploaded.fileName.toLowerCase().endsWith(".apk") ? "APK" : "TOOL",
          authorUid: u.uid,
          authorName: u.displayName || (u.email || "Developer").split("@")[0],
          authorEmail: u.email || "",
          status: isAdmin ? "approved" : "pending",
          downloads: 0,
          stars: 0,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await firebase.firestore().collection("apps").add(docData);
        toast(isAdmin ? "Release Published Live!" : "Submitted for Admin approval!", "success");
        closeModal();
        setTimeout(function () { window.location.reload(); }, 600);
      } catch (err) {
        toast((err && err.message) || "Publish failed.", "danger");
        btn.disabled = false;
        btn.textContent = "Publish Release Live";
      }
    });
  }

  /* 2. GITHUB-STYLE CLOUD REPOSITORIES HUB */
  function openCreateRepoModal() {
    var u = getUser();
    if (!u) return toast("Pehle Sign In karein.", "warn");
    var form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<div class="rk-gate-field"><label>Repository Name</label><input type="text" id="rkRepoName" required placeholder="e.g. primx-compiler" /></div>' +
      '<div class="rk-gate-field"><label>Primary Language</label><select id="rkRepoLang"><option>Java</option><option>PrimX (.px)</option><option>JavaScript</option><option>Python</option><option>C/C++</option><option>Shell / Termux</option><option>HTML/CSS</option></select></div>' +
      '<div class="rk-gate-field"><label>Description</label><textarea id="rkRepoDesc" rows="3" required placeholder="Is repository mein kya banaya hai..."></textarea></div>' +
      '<button type="submit" class="btn btn-primary btn-full" id="rkCreateRepoBtn">Create Cloud Repository</button>';

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var btn = form.querySelector("#rkCreateRepoBtn");
      var name = form.querySelector("#rkRepoName").value.trim().replace(/\s+/g, "-");
      var lang = form.querySelector("#rkRepoLang").value;
      var desc = form.querySelector("#rkRepoDesc").value.trim();
      btn.disabled = true;
      btn.textContent = "Creating...";
      try {
        var ref = await firebase.firestore().collection("repos").add({
          name: name,
          language: lang,
          description: desc,
          ownerUid: u.uid,
          ownerName: u.displayName || (u.email || "dev").split("@")[0],
          stars: 0,
          forks: 0,
          files: [
            { name: "README.md", content: "# " + name + "\n\n" + desc + "\n\nHosted on RK Studio Dev." }
          ],
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
        toast("Repository created!", "success");
        openRepoDetail(ref.id);
      } catch (err) {
        toast((err && err.message) || "Repo create failed.", "danger");
        btn.disabled = false;
        btn.textContent = "Create Cloud Repository";
      }
    });

    openModal({ title: "New Cloud Repository", content: form, small: true });
  }

  async function openRepoDetail(repoId) {
    var u = getUser();
    var snap = await firebase.firestore().collection("repos").doc(repoId).get();
    if (!snap.exists) return toast("Repository nahi mili.", "danger");
    var repo = snap.data() || {};
    repo.id = snap.id;
    var files = Array.isArray(repo.files) ? repo.files : [];
    var isOwner = u && (u.uid === repo.ownerUid || (u.email || "").toLowerCase() === ADMIN_EMAIL);
    var activeIdx = 0;

    var box = document.createElement("div");
    box.className = "form-stack";

    function renderRepo() {
      var activeFile = files[activeIdx] || { name: "README.md", content: "" };
      box.innerHTML =
        '<div class="rk-sec-card">' +
          '<div class="rk-sec-row" style="margin-bottom:8px;">' +
            '<div><strong style="font-size:1.05rem;">' + esc(repo.ownerName) + " / " + esc(repo.name) + '</strong><div style="color:#94a3b8;font-size:0.82rem;">' + esc(repo.description) + "</div></div>" +
            '<span class="rk-status-pill ok">' + esc(repo.language || "Code") + "</span>" +
          "</div>" +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;">' +
            '<button type="button" class="btn btn-secondary" id="rkRepoStarBtn">Star (' + esc(repo.stars || 0) + ")</button>" +
            '<button type="button" class="btn btn-secondary" id="rkRepoApiBtn">Copy Live API</button>' +
            (isOwner ? '<button type="button" class="btn btn-primary" id="rkRepoAddFileBtn">+ Add / Edit File</button>' : "") +
          "</div>" +
        "</div>" +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">' +
          files.map(function (f, i) {
            return '<button type="button" class="btn ' + (i === activeIdx ? "btn-primary" : "btn-secondary") + '" data-fidx="' + i + '" style="min-height:38px;padding:6px 12px;font-size:0.82rem;">' + esc(f.name) + "</button>";
          }).join("") +
        "</div>" +
        '<div class="rk-sec-card">' +
          '<div class="rk-sec-row" style="margin-bottom:8px;"><strong>' + esc(activeFile.name) + '</strong><button type="button" class="btn btn-secondary" id="rkCopyCodeBtn" style="min-height:36px;padding:6px 12px;font-size:0.8rem;">Copy Code</button></div>' +
          '<pre style="margin:0;background:#080d1a;padding:14px;border-radius:12px;overflow:auto;max-height:300px;color:#e2e8f0;font-size:0.82rem;line-height:1.5;">' + esc(activeFile.content) + "</pre>" +
        "</div>";

      box.querySelectorAll("[data-fidx]").forEach(function (b) {
        b.addEventListener("click", function () {
          activeIdx = Number(b.getAttribute("data-fidx"));
          renderRepo();
        });
      });

      box.querySelector("#rkCopyCodeBtn").addEventListener("click", function () {
        if (navigator.clipboard) navigator.clipboard.writeText(activeFile.content || "");
        toast("File code copied!", "success");
      });

      box.querySelector("#rkRepoApiBtn").addEventListener("click", function () {
        var ep = API + "/api/v1/repos/" + encodeURIComponent(repo.id);
        if (navigator.clipboard) navigator.clipboard.writeText(ep);
        toast("Repo API URL copied!", "success");
      });

      box.querySelector("#rkRepoStarBtn").addEventListener("click", async function () {
        await firebase.firestore().collection("repos").doc(repo.id).update({
          stars: firebase.firestore.FieldValue.increment(1)
        });
        repo.stars = (repo.stars || 0) + 1;
        renderRepo();
        toast("Starred!", "success");
      });

      var addBtn = box.querySelector("#rkRepoAddFileBtn");
      if (addBtn) {
        addBtn.addEventListener("click", function () {
          var fForm = document.createElement("form");
          fForm.className = "form-stack";
          fForm.innerHTML =
            '<input type="text" id="rkFName" required placeholder="e.g. Main.java or app.px" />' +
            '<textarea id="rkFCode" rows="10" required placeholder="Paste source code here..."></textarea>' +
            '<button type="submit" class="btn btn-primary btn-full">Commit File to Cloud</button>';
          fForm.addEventListener("submit", async function (ev) {
            ev.preventDefault();
            var fn = fForm.querySelector("#rkFName").value.trim();
            var fc = fForm.querySelector("#rkFCode").value;
            var idx = files.findIndex(function (x) { return x.name === fn; });
            if (idx >= 0) files[idx].content = fc;
            else files.push({ name: fn, content: fc });
            await firebase.firestore().collection("repos").doc(repo.id).update({
              files: files,
              updatedAt: Date.now()
            });
            toast("Committed " + fn + "!", "success");
            openRepoDetail(repo.id);
          });
          openModal({ title: "Commit File to " + repo.name, content: fForm });
        });
      }
    }

    renderRepo();
    openModal({ title: repo.name || "Repository", content: box });
  }

  async function openReposHub() {
    var box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<div class="rk-sec-row" style="margin-bottom:12px;">' +
        '<span style="color:#94a3b8;font-size:0.86rem;">GitHub-style Cloud Code Repositories</span>' +
        '<button type="button" class="btn btn-primary" id="rkNewRepoTopBtn">+ New Repo</button>' +
      "</div>" +
      '<div id="rkReposList" class="rk-search-list"><p style="color:#94a3b8;">Loading repositories...</p></div>';

    openModal({ title: "RK Cloud Repositories", content: box });
    box.querySelector("#rkNewRepoTopBtn").addEventListener("click", openCreateRepoModal);

    var listEl = box.querySelector("#rkReposList");
    try {
      var snap = await firebase.firestore().collection("repos").get();
      var repos = [];
      snap.forEach(function (d) {
        var data = d.data() || {};
        data.id = d.id;
        repos.push(data);
      });
      repos.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });

      if (!repos.length) {
        listEl.innerHTML = '<div class="rk-sec-card"><p style="margin:0;color:#94a3b8;">Abhi koi repository nahi hai. Upar + New Repo dabakar pehli repo banao!</p></div>';
        return;
      }

      listEl.innerHTML = "";
      repos.forEach(function (r) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rk-search-item";
        btn.innerHTML =
          '<div><strong style="display:block;">' + esc(r.ownerName) + " / " + esc(r.name) + '</strong><span style="color:#94a3b8;font-size:0.78rem;">' + esc(r.description || "") + "</span></div>" +
          '<span class="rk-status-pill ok">' + esc(r.language || "Code") + " • " + esc((r.files || []).length) + " files</span>";
        btn.addEventListener("click", function () { openRepoDetail(r.id); });
        listEl.appendChild(btn);
      });
    } catch (e) {
      listEl.innerHTML = '<p style="color:#fca5a5;">Error: ' + esc(e.message) + "</p>";
    }
  }

  /* Wire Master Controls into Existing Circular FAB */
  function attachToFab() {
    var menu = document.querySelector("#rkFabWrap .rk-fab-menu");
    if (!menu || document.getElementById("rkFabCloudUp")) return;

    var upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "rk-fab-item";
    upBtn.id = "rkFabCloudUp";
    upBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 16V4"/><polyline points="7 9 12 4 17 9"/><path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25"/></svg>' +
      "<span>Cloud Upload APK</span>";
    upBtn.addEventListener("click", function () {
      var wrap = document.getElementById("rkFabWrap");
      if (wrap) wrap.classList.remove("open");
      openUploader();
    });

    var repoBtn = document.createElement("button");
    repoBtn.type = "button";
    repoBtn.className = "rk-fab-item";
    repoBtn.id = "rkFabRepos";
    repoBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>' +
      "<span>Code Repositories</span>";
    repoBtn.addEventListener("click", function () {
      var wrap = document.getElementById("rkFabWrap");
      if (wrap) wrap.classList.remove("open");
      openReposHub();
    });

    menu.insertBefore(repoBtn, menu.firstChild);
    menu.insertBefore(upBtn, menu.firstChild);
  }

  var timer = setInterval(function () {
    attachToFab();
    if (document.getElementById("rkFabCloudUp")) clearInterval(timer);
  }, 400);

  return {
    openUploader: openUploader,
    openReposHub: openReposHub,
    openCreateRepo: openCreateRepoModal
  };
})();
