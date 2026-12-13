window.RKStudioModals = (function () {
  const CATEGORIES = ["IDEs", "Compilers", "Terminals", "Apps", "Tools", "Scripts", "Web", "Games"];
  const FILE_TYPES = ["APK", "ZIP", "SCRIPT", "WEB", "JAR", "BIN"];

  function formatDate(ts) {
    if (!ts) return "";
    return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  }

  function renderIconHtml(app) {
    if (app.iconUrl === "builtin:primx" || app.id === "primx-ide-official") {
      if (!app.iconUrl || app.iconUrl === "builtin:primx") {
        return RKIcons.primxOfficialLogo();
      }
    }
    const safe = RKUI.safeIconSrc(app.iconUrl);
    if (safe && safe !== "builtin:primx") {
      return '<img src="' + RKUI.escapeHtml(safe) + '" alt="' + RKUI.escapeHtml(app.name) + ' icon" loading="lazy" />';
    }
    return RKIcons.generateAppLogo(app.name, app.category);
  }

  function openLightbox(imgSrc, title) {
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<img src="' + RKUI.escapeHtml(imgSrc) + '" alt="Screenshot" style="width:100%;max-height:72vh;object-fit:contain;border-radius:16px;background:#000;" />';
    RKUI.openModal({ title: title || "Screenshot Preview", content: box });
  }

  function openWebSandbox(app) {
    const url = RKUI.safeUrl(app.webPreviewUrl || app.downloadUrl);
    if (!url) {
      RKUI.toast("Valid web tool URL nahi mila.", "danger");
      return;
    }
    const box = document.createElement("div");
    box.className = "form-stack";
    box.innerHTML =
      '<iframe src="' + RKUI.escapeHtml(url) + '" sandbox="allow-scripts allow-forms allow-popups" style="width:100%;height:65vh;border:none;border-radius:16px;background:#fff;"></iframe>' +
      '<a href="' + RKUI.escapeHtml(url) + '" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-full">' +
      RKIcons.get("link") + "<span>Open Full Screen</span></a>";
    RKUI.openModal({ title: app.name + " — Live Sandbox", content: box });
  }

  function openInstallGuide() {
    const html =
      '<div class="form-stack">' +
        '<div class="detail-block"><h4>1. One-Tap Direct Install</h4>' +
          "<p>Kisi bhi app ya tool par bold <strong>Install</strong> button dabao. File direct RK Studio Dev gateway se download hogi.</p>" +
        "</div>" +
        '<div class="detail-block"><h4>2. Android APK Setup</h4>' +
          "<p>Downloaded <strong>.apk</strong> open karo. Agar Android puche toh <strong>Settings -&gt; Allow from this source</strong> ON karke Install dabao.</p>" +
        "</div>" +
        '<div class="detail-block"><h4>3. SHA-256 Security Verification</h4>' +
          "<p>Har uploaded package ka real SHA-256 hash Details page par milta hai taaki safe aur verified install mile.</p>" +
        "</div>" +
      "</div>";
    RKUI.openModal({ title: "Install & Security Guide", content: html });
  }

  function openPublishModal(callbacks) {
    const catOptions = CATEGORIES.map(function (c) { return '<option value="' + c + '">' + c + "</option>"; }).join("");
    const typeOptions = FILE_TYPES.map(function (t) { return '<option value="' + t + '">' + t + "</option>"; }).join("");
    const hasAi = Boolean(window.RKCloudHub && RKCloudHub.getAiKey());
    const edgeReady = Boolean(window.RKEdge && RKEdge.isEnabled());
    const ghReady = Boolean(window.RKGithub && RKGithub.loadConfig().connected);

    let sourceTab = "upload";
    let uploadedIconData = "";
    let screenshots = [];
    let codebaseFiles = [];
    let uploadedSha256 = "";

    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<div class="hub-tabs">' +
        '<button type="button" class="hub-tab active" data-srctab="upload">' + RKIcons.get("upload") + "<span>Upload File</span></button>" +
        '<button type="button" class="hub-tab" data-srctab="github">' + RKIcons.get("sync") + "<span>GitHub Sync</span></button>" +
        '<button type="button" class="hub-tab" data-srctab="link">' + RKIcons.get("link") + "<span>Direct Link</span></button>" +
      "</div>" +
      '<div class="sync-card" id="srcUploadPane">' +
        '<div class="row-between"><strong>Package File (APK / ZIP / Script)</strong><span class="badge badge-type">' + (edgeReady ? "CLOUD READY" : (ghReady ? "DIRECT PUSH" : "AUTO SHA-256")) + "</span></div>" +
        '<input type="file" id="pubPkgFile" class="hidden" />' +
        '<button type="button" class="btn btn-success btn-full" id="choosePkgBtn">' + RKIcons.get("upload") + "<span>Select APK / Tool from Phone</span></button>" +
        '<div id="upProgressWrap" class="progress-wrap hidden"><div id="upProgressBar" class="progress-bar"></div></div>' +
        '<div id="upStatusText" class="hint-box hidden"></div>' +
      "</div>" +
      '<div class="sync-card hidden" id="srcGithubPane">' +
        '<div class="row-between"><strong>1-Tap GitHub Release Import</strong><span class="badge badge-version">NO TOKEN</span></div>' +
        '<div class="sync-row">' +
          '<input id="ghImportSlug" type="text" placeholder="username/repo (e.g. rahulvloger202-max/RK-Studio)" />' +
          '<button type="button" class="btn btn-primary" id="ghImportBtn">' + RKIcons.get("sync") + "<span>Fetch</span></button>" +
        "</div>" +
      "</div>" +
      '<div class="field"><label>Direct Download URL (Auto-filled or Paste Drive / Dropbox / Direct URL)</label>' +
        '<input id="pubUrl" type="url" required placeholder="https://..." />' +
      "</div>" +
      '<div id="smartLinkHint" class="hint-box hidden"></div>' +
      '<div class="icon-upload-row">' +
        '<div class="icon-preview-slot" id="pubIconPreview">' + RKIcons.generateAppLogo("RK", "IDEs") + "</div>" +
        '<div style="flex:1;min-width:170px;">' +
          "<strong>App Icon (Gallery ya Auto Vector)</strong>" +
          '<p style="color:var(--text-muted);font-size:0.82rem;margin:2px 0 8px;">Asli icon choose karo — automatic HD square compress ho jayega.</p>' +
          '<div class="action-row" style="margin-top:0;">' +
            '<input type="file" id="pubIconFile" accept="image/*" class="hidden" />' +
            '<button type="button" class="btn btn-secondary" id="pickIconBtn">' + RKIcons.get("image") + "<span>Pick Icon</span></button>" +
            '<button type="button" class="btn btn-secondary hidden" id="clearIconBtn">Auto Logo</button>' +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="form-grid-2">' +
        '<div class="field"><label>App / Tool Name</label><input id="pubName" required placeholder="e.g. PrimX Compiler" /></div>' +
        '<div class="field"><label>Category</label><select id="pubCat">' + catOptions + "</select></div>" +
      "</div>" +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Package Type</label><select id="pubType">' + typeOptions + "</select></div>" +
        '<div class="field"><label>Version &amp; Size</label>' +
          '<div class="form-grid-2">' +
            '<input id="pubVer" required value="v1.0" placeholder="v1.0" />' +
            '<input id="pubSize" required placeholder="e.g. 12 MB" />' +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Package ID (Optional)</label><input id="pubPkg" placeholder="e.g. com.primx.app" /></div>' +
        '<div class="field"><label>Platform / Android</label><input id="pubPlat" value="Android 7.0+" placeholder="Android 7.0+ / Termux / Web" /></div>' +
      "</div>" +
      '<div id="webPreviewField" class="field hidden"><label>Live Web Tool URL (For Run Live Sandbox)</label>' +
        '<input id="pubWebUrl" type="url" placeholder="https://your-tool-demo-url..." />' +
      "</div>" +
      '<div class="sync-card">' +
        '<div class="row-between"><strong>App Screenshots (Up to 4 Images)</strong><span id="shotCountLabel" style="color:var(--text-muted);font-size:0.8rem;font-weight:800;">0 / 4</span></div>' +
        '<input type="file" id="pubShotsFile" accept="image/*" multiple class="hidden" />' +
        '<button type="button" class="btn btn-secondary btn-full" id="pickShotsBtn">' + RKIcons.get("image") + "<span>Add Screenshots from Gallery</span></button>" +
        '<div id="shotsPreviewStrip" class="shots-strip hidden"></div>' +
      "</div>" +
      '<div class="sync-card">' +
        '<div class="row-between"><strong>Attach Codebase / Source Files (Optional)</strong><span id="cbCountLabel" style="color:var(--text-muted);font-size:0.8rem;font-weight:800;">0 files</span></div>' +
        '<input type="file" id="pubCodeFiles" multiple accept=".java,.kt,.js,.ts,.py,.sh,.html,.css,.xml,.json,.md,.c,.cpp,.txt" class="hidden" />' +
        '<button type="button" class="btn btn-secondary btn-full" id="pickCodeFilesBtn">' + RKIcons.get("fileCode") + "<span>Add README / Source Code Files</span></button>" +
        '<div id="cbPreviewList" class="cb-file-list hidden"></div>' +
      "</div>" +
      '<div class="field">' +
        '<div class="row-between"><label>About &amp; Features</label>' +
          (hasAi ? '<button type="button" class="btn btn-secondary" id="aiAutoWriteBtn" style="padding:6px 12px;font-size:0.78rem;">AI Auto-Write</button>' : "") +
        "</div>" +
        '<textarea id="pubDesc" required placeholder="Explain what your app or tool does and its top features..."></textarea>' +
      "</div>" +
      '<div class="field"><label>Changelog / What\'s New</label><input id="pubLog" placeholder="Initial public release" /></div>' +
      '<button type="submit" class="btn btn-primary btn-full">' + RKIcons.get("rocket") + "<span>Publish to RK Studio Dev</span></button>";

    const nameInput = form.querySelector("#pubName");
    const catSelect = form.querySelector("#pubCat");
    const typeSelect = form.querySelector("#pubType");
    const urlInput = form.querySelector("#pubUrl");
    const hintBox = form.querySelector("#smartLinkHint");
    const previewSlot = form.querySelector("#pubIconPreview");
    const iconFileInput = form.querySelector("#pubIconFile");
    const clearIconBtn = form.querySelector("#clearIconBtn");
    const webField = form.querySelector("#webPreviewField");
    const shotsInput = form.querySelector("#pubShotsFile");
    const shotsStrip = form.querySelector("#shotsPreviewStrip");
    const shotCountLabel = form.querySelector("#shotCountLabel");

    function switchSourceTab(tab) {
      sourceTab = tab;
      form.querySelectorAll("[data-srctab]").forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-srctab") === tab);
      });
      form.querySelector("#srcUploadPane").classList.toggle("hidden", tab !== "upload");
      form.querySelector("#srcGithubPane").classList.toggle("hidden", tab !== "github");
      if (tab === "link") urlInput.focus();
    }

    form.querySelectorAll("[data-srctab]").forEach(function (btn) {
      btn.addEventListener("click", function () { switchSourceTab(btn.getAttribute("data-srctab")); });
    });

    function updateIconPreview() {
      if (uploadedIconData) {
        previewSlot.innerHTML = '<img src="' + RKUI.escapeHtml(uploadedIconData) + '" alt="Icon" />';
        clearIconBtn.classList.remove("hidden");
      } else {
        previewSlot.innerHTML = RKIcons.generateAppLogo(nameInput.value || "RK", catSelect.value);
        clearIconBtn.classList.add("hidden");
      }
    }

    function renderShotsPreview() {
      shotCountLabel.textContent = screenshots.length + " / 4";
      if (!screenshots.length) {
        shotsStrip.classList.add("hidden");
        shotsStrip.innerHTML = "";
        return;
      }
      shotsStrip.classList.remove("hidden");
      shotsStrip.innerHTML = "";
      screenshots.forEach(function (src, idx) {
        const item = document.createElement("div");
        item.className = "shot-thumb-wrap";
        item.innerHTML =
          '<img src="' + RKUI.escapeHtml(src) + '" alt="Shot" />' +
          '<button type="button" class="shot-remove-btn" aria-label="Remove screenshot">' + RKIcons.get("close") + "</button>";
        item.querySelector(".shot-remove-btn").addEventListener("click", function () {
          screenshots.splice(idx, 1);
          renderShotsPreview();
        });
        shotsStrip.appendChild(item);
      });
    }

    nameInput.addEventListener("input", updateIconPreview);
    catSelect.addEventListener("change", updateIconPreview);
    typeSelect.addEventListener("change", function () {
      webField.classList.toggle("hidden", typeSelect.value !== "WEB");
    });

    urlInput.addEventListener("input", function () {
      const raw = urlInput.value.trim();
      const converted = RKDB.convertDirectLink(raw);
      if (converted && converted !== raw) {
        hintBox.classList.remove("hidden");
        hintBox.textContent = "Smart Direct Link Ready: " + converted;
      } else {
        hintBox.classList.add("hidden");
      }
    });

    form.querySelector("#ghImportBtn").addEventListener("click", async function () {
      const btn = form.querySelector("#ghImportBtn");
      const slug = form.querySelector("#ghImportSlug").value;
      btn.disabled = true;
      try {
        const rel = await RKGithub.fetchLatestRelease(slug);
        if (!nameInput.value.trim()) nameInput.value = rel.name;
        form.querySelector("#pubVer").value = rel.version;
        form.querySelector("#pubSize").value = rel.size;
        typeSelect.value = rel.fileType;
        urlInput.value = rel.downloadUrl;
        form.querySelector("#pubLog").value = rel.changelog.slice(0, 220);
        updateIconPreview();
        RKUI.toast("Latest GitHub Release auto-filled (" + rel.version + ")!", "success");
      } catch (err) {
        RKUI.toast(err.message, "danger");
      } finally {
        btn.disabled = false;
      }
    });

    form.querySelector("#pickIconBtn").addEventListener("click", function () { iconFileInput.click(); });
    clearIconBtn.addEventListener("click", function () {
      uploadedIconData = "";
      iconFileInput.value = "";
      updateIconPreview();
    });

    iconFileInput.addEventListener("change", async function () {
      const f = iconFileInput.files && iconFileInput.files[0];
      if (!f) return;
      try {
        uploadedIconData = await RKUI.compressIconFile(f);
        updateIconPreview();
        RKUI.toast("App icon ready!", "success");
      } catch (err) {
        RKUI.toast(err.message, "danger");
      }
    });

    form.querySelector("#pickShotsBtn").addEventListener("click", function () { shotsInput.click(); });
    shotsInput.addEventListener("change", async function () {
      const files = Array.from(shotsInput.files || []);
      for (let i = 0; i < files.length && screenshots.length < 4; i++) {
        try {
          screenshots.push(await RKUI.compressScreenshotFile(files[i]));
        } catch (e) {
          RKUI.toast(e.message, "danger");
        }
      }
      shotsInput.value = "";
      renderShotsPreview();
    });

    const codeInput = form.querySelector("#pubCodeFiles");
    const cbListSlot = form.querySelector("#cbPreviewList");
    const cbCountLabel = form.querySelector("#cbCountLabel");
    function renderCodeList() {
      cbCountLabel.textContent = codebaseFiles.length + " files";
      cbListSlot.classList.toggle("hidden", !codebaseFiles.length);
      cbListSlot.innerHTML = "";
      codebaseFiles.forEach(function (f, idx) {
        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = "cb-file-pill";
        pill.innerHTML = RKIcons.get("fileCode") + "<span>" + RKUI.escapeHtml(f.name) + "</span><small>x</small>";
        pill.addEventListener("click", function () {
          codebaseFiles.splice(idx, 1);
          renderCodeList();
        });
        cbListSlot.appendChild(pill);
      });
    }
    form.querySelector("#pickCodeFilesBtn").addEventListener("click", function () { codeInput.click(); });
    codeInput.addEventListener("change", async function () {
      const picked = Array.from(codeInput.files || []);
      for (let i = 0; i < picked.length && codebaseFiles.length < 10; i++) {
        try { codebaseFiles.push(await RKCodebase.readCodeFile(picked[i])); }
        catch (e) { RKUI.toast(e.message, "danger"); }
      }
      codeInput.value = "";
      renderCodeList();
    });

    const pkgInput = form.querySelector("#pubPkgFile");
    const progWrap = form.querySelector("#upProgressWrap");
    const progBar = form.querySelector("#upProgressBar");
    const statusText = form.querySelector("#upStatusText");

    form.querySelector("#choosePkgBtn").addEventListener("click", function () { pkgInput.click(); });
    pkgInput.addEventListener("change", async function () {
      const file = pkgInput.files && pkgInput.files[0];
      if (!file) return;

      if (!nameInput.value.trim()) {
        nameInput.value = file.name.replace(/\.[^.]+$/, "");
        updateIconPreview();
      }
      if (/\.apk$/i.test(file.name)) typeSelect.value = "APK";
      else if (/\.zip$/i.test(file.name)) typeSelect.value = "ZIP";
      else if (/\.sh$/i.test(file.name)) typeSelect.value = "SCRIPT";
      else if (/\.jar$/i.test(file.name)) typeSelect.value = "JAR";
      form.querySelector("#pubSize").value = RKGithub.formatBytes(file.size);

      statusText.classList.remove("hidden");
      progWrap.classList.remove("hidden");
      progBar.style.width = "12%";
      statusText.textContent = "Calculating real SHA-256 security checksum...";

      uploadedSha256 = await RKExtras.computeSha256(file);

      try {
        if (edgeReady && RKDB.isCloudMode()) {
          statusText.textContent = "Uploading to RK Studio Dev Cloud...";
          const res = await RKEdge.uploadFile(
            file,
            { fileType: typeSelect.value, version: form.querySelector("#pubVer").value, appName: nameInput.value, sha256: uploadedSha256 },
            function (pct, msg) {
              progBar.style.width = pct + "%";
              statusText.textContent = msg || ("Uploading package... " + pct + "%");
            }
          );
          urlInput.value = res.downloadUrl;
          uploadedSha256 = res.sha256 || uploadedSha256;
          form.querySelector("#pubSize").value = res.sizeText || form.querySelector("#pubSize").value;
          statusText.textContent = "Upload Complete • SHA-256 verified!";
          RKUI.toast("Package uploaded cleanly!", "success");
        } else if (ghReady) {
          const res = await RKGithub.uploadReleaseFile(file, form.querySelector("#pubVer").value, function (msg) {
            statusText.textContent = msg;
            progBar.style.width = "65%";
          });
          progBar.style.width = "100%";
          urlInput.value = res.largeFile ? (res.releaseUrl || "") : res.downloadUrl;
          statusText.textContent = res.largeFile ? "Large release ready! Link filled." : "Direct Upload Complete • SHA-256 saved!";
          RKUI.toast("Package uploaded!", "success");
        } else {
          progWrap.classList.add("hidden");
          statusText.textContent = "Size (" + RKGithub.formatBytes(file.size) + ") & SHA-256 verified on device! Ab neeche direct download link paste karo (ya Admin Cloud Edge link karo).";
        }
      } catch (err) {
        progWrap.classList.add("hidden");
        statusText.textContent = "Upload Error: " + err.message;
        RKUI.toast(err.message, "danger");
      }
    });

    const aiBtn = form.querySelector("#aiAutoWriteBtn");
    if (aiBtn) {
      aiBtn.addEventListener("click", async function () {
        if (!nameInput.value.trim()) { RKUI.toast("Pehle App Name likho."); return; }
        aiBtn.disabled = true;
        aiBtn.textContent = "Writing...";
        try {
          const out = await RKCloudHub.generateAiCopy(nameInput.value.trim(), catSelect.value, typeSelect.value);
          form.querySelector("#pubDesc").value = out.description || "";
          form.querySelector("#pubLog").value = out.changelog || "";
          RKUI.toast("AI Copy ready!", "success");
        } catch (err) { RKUI.toast(err.message, "danger"); }
        finally { aiBtn.disabled = false; aiBtn.textContent = "AI Auto-Write"; }
      });
    }

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      try {
        const saved = await RKDB.submitApp({
          name: nameInput.value,
          packageName: form.querySelector("#pubPkg").value,
          minPlatform: form.querySelector("#pubPlat").value,
          category: catSelect.value,
          fileType: typeSelect.value,
          version: form.querySelector("#pubVer").value,
          size: form.querySelector("#pubSize").value,
          downloadUrl: urlInput.value,
          webPreviewUrl: form.querySelector("#pubWebUrl").value,
          sha256: uploadedSha256,
          iconUrl: uploadedIconData,
          screenshots: screenshots,
          codebase: codebaseFiles,
          description: form.querySelector("#pubDesc").value,
          changelog: form.querySelector("#pubLog").value
        });
        RKUI.closeModal();
        RKUI.toast(saved.status === "pending" ? "Submitted for quick review!" : (saved.name + " is now LIVE!"), "success");
        await callbacks.refresh();
      } catch (err) {
        RKUI.toast(err.message || "Publish failed.", "danger");
      }
    });

    RKUI.openModal({ title: "Publish to RK Studio Dev", content: form });
  }

  function openEditModal(app, callbacks) {
    const catOptions = CATEGORIES.map(function (c) {
      return '<option value="' + c + '"' + (c === app.category ? " selected" : "") + ">" + c + "</option>";
    }).join("");
    const typeOptions = FILE_TYPES.map(function (t) {
      return '<option value="' + t + '"' + (t === app.fileType ? " selected" : "") + ">" + t + "</option>";
    }).join("");

    let iconData = app.iconUrl || "";
    let screenshots = Array.isArray(app.screenshots) ? app.screenshots.slice(0, 4) : [];

    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<div class="icon-upload-row">' +
        '<div class="icon-preview-slot" id="edIconPreview">' + renderIconHtml(app) + "</div>" +
        '<div style="flex:1;min-width:170px;">' +
          "<strong>Change App Icon</strong>" +
          '<div class="action-row" style="margin-top:6px;">' +
            '<input type="file" id="edIconFile" accept="image/*" class="hidden" />' +
            '<button type="button" class="btn btn-secondary" id="edPickIcon">' + RKIcons.get("image") + "<span>New Icon</span></button>" +
            '<button type="button" class="btn btn-secondary" id="edResetIcon">Auto Vector</button>' +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="form-grid-2">' +
        '<div class="field"><label>App Name</label><input id="edName" required value="' + RKUI.escapeHtml(app.name) + '" /></div>' +
        '<div class="field"><label>Category</label><select id="edCat">' + catOptions + "</select></div>" +
      "</div>" +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Package Type</label><select id="edType">' + typeOptions + "</select></div>" +
        '<div class="field"><label>Platform</label><input id="edPlat" value="' + RKUI.escapeHtml(app.minPlatform || "Android 7.0+") + '" /></div>' +
      "</div>" +
      '<div class="form-grid-2">' +
        '<div class="field"><label>Package ID</label><input id="edPkg" value="' + RKUI.escapeHtml(app.packageName || "") + '" /></div>' +
        '<div class="field"><label>Live Web URL (Optional)</label><input id="edWebUrl" type="url" value="' + RKUI.escapeHtml(app.webPreviewUrl || "") + '" /></div>' +
      "</div>" +
      '<div class="sync-card">' +
        '<div class="row-between"><strong>Screenshots (Max 4)</strong><span id="edShotCount">' + screenshots.length + " / 4</span></div>" +
        '<input type="file" id="edShotsFile" accept="image/*" multiple class="hidden" />' +
        '<button type="button" class="btn btn-secondary btn-full" id="edPickShots">' + RKIcons.get("image") + "<span>Add Screenshots</span></button>" +
        '<div id="edShotsStrip" class="shots-strip"></div>' +
      "</div>" +
      '<div class="field"><label>About &amp; Features</label><textarea id="edDesc" required>' + RKUI.escapeHtml(app.description) + "</textarea></div>" +
      '<button type="submit" class="btn btn-primary btn-full">' + RKIcons.get("check") + "<span>Save Changes</span></button>";

    const iconSlot = form.querySelector("#edIconPreview");
    const iconFile = form.querySelector("#edIconFile");
    const shotsStrip = form.querySelector("#edShotsStrip");
    const shotsFile = form.querySelector("#edShotsFile");

    function renderShots() {
      form.querySelector("#edShotCount").textContent = screenshots.length + " / 4";
      shotsStrip.classList.toggle("hidden", !screenshots.length);
      shotsStrip.innerHTML = "";
      screenshots.forEach(function (src, idx) {
        const d = document.createElement("div");
        d.className = "shot-thumb-wrap";
        d.innerHTML = '<img src="' + RKUI.escapeHtml(src) + '" alt="Shot" /><button type="button" class="shot-remove-btn">' + RKIcons.get("close") + "</button>";
        d.querySelector(".shot-remove-btn").addEventListener("click", function () {
          screenshots.splice(idx, 1);
          renderShots();
        });
        shotsStrip.appendChild(d);
      });
    }
    renderShots();

    form.querySelector("#edPickIcon").addEventListener("click", function () { iconFile.click(); });
    form.querySelector("#edResetIcon").addEventListener("click", function () {
      iconData = app.id === "primx-ide-official" ? "builtin:primx" : "";
      iconSlot.innerHTML = renderIconHtml(Object.assign({}, app, { iconUrl: iconData }));
    });
    iconFile.addEventListener("change", async function () {
      const f = iconFile.files && iconFile.files[0];
      if (!f) return;
      try {
        iconData = await RKUI.compressIconFile(f);
        iconSlot.innerHTML = '<img src="' + RKUI.escapeHtml(iconData) + '" alt="Icon" />';
      } catch (e) { RKUI.toast(e.message, "danger"); }
    });

    form.querySelector("#edPickShots").addEventListener("click", function () { shotsFile.click(); });
    shotsFile.addEventListener("change", async function () {
      const files = Array.from(shotsFile.files || []);
      for (let i = 0; i < files.length && screenshots.length < 4; i++) {
        try { screenshots.push(await RKUI.compressScreenshotFile(files[i])); }
        catch (e) { RKUI.toast(e.message, "danger"); }
      }
      shotsFile.value = "";
      renderShots();
    });

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      try {
        await RKDB.updateApp(app.id, {
          name: form.querySelector("#edName").value,
          category: form.querySelector("#edCat").value,
          fileType: form.querySelector("#edType").value,
          minPlatform: form.querySelector("#edPlat").value,
          packageName: form.querySelector("#edPkg").value,
          webPreviewUrl: form.querySelector("#edWebUrl").value,
          description: form.querySelector("#edDesc").value,
          iconUrl: iconData,
          screenshots: screenshots
        });
        RKUI.toast("Listing updated!", "success");
        await callbacks.refresh();
        callbacks.openDetails(app.id);
      } catch (err) {
        RKUI.toast(err.message || "Update failed.", "danger");
      }
    });

    RKUI.openModal({ title: "Edit " + app.name, content: form });
  }

  function openUpdateVersionModal(app, callbacks) {
    const edgeReady = Boolean(window.RKEdge && RKEdge.isEnabled() && RKDB.isCloudMode());
    let newSha = "";
    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<div class="form-grid-2">' +
        '<div class="field"><label>New Version</label><input id="upVer" required placeholder="e.g. v6.2" /></div>' +
        '<div class="field"><label>File Size</label><input id="upSize" required value="' + RKUI.escapeHtml(app.size) + '" /></div>' +
      "</div>" +
      '<input type="file" id="upFile" class="hidden" />' +
      '<button type="button" class="btn btn-success btn-full" id="upFileBtn">' + RKIcons.get("upload") + "<span>" + (edgeReady ? "Upload New Package File" : "Pick File for Size &amp; SHA-256") + "</span></button>" +
      '<div class="field"><label>Direct Download URL</label><input id="upUrl" type="url" required placeholder="https://..." /></div>' +
      '<div class="field"><label>Changelog</label><textarea id="upLog" required placeholder="New features &amp; bug fixes..."></textarea></div>' +
      '<button type="submit" class="btn btn-primary btn-full">Push Update</button>';

    const upFileBtn = form.querySelector("#upFileBtn");
    const fInput = form.querySelector("#upFile");
    upFileBtn.addEventListener("click", function () { fInput.click(); });
    fInput.addEventListener("change", async function () {
      const f = fInput.files && fInput.files[0];
      if (!f) return;
      upFileBtn.disabled = true;
      form.querySelector("#upSize").value = RKGithub.formatBytes(f.size);
      newSha = await RKExtras.computeSha256(f);
      try {
        if (edgeReady) {
          const res = await RKEdge.uploadFile(f, { fileType: app.fileType, version: form.querySelector("#upVer").value || "vNext", appName: app.name });
          form.querySelector("#upUrl").value = res.downloadUrl;
          form.querySelector("#upSize").value = res.sizeText;
          newSha = res.sha256 || newSha;
          RKUI.toast("New package uploaded!", "success");
        } else {
          RKUI.toast("Size & SHA-256 calculated! Paste download link.", "success");
        }
      } catch (err) {
        RKUI.toast(err.message, "danger");
      } finally {
        upFileBtn.disabled = false;
      }
    });

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      try {
        await RKDB.addVersion(app.id, {
          version: form.querySelector("#upVer").value,
          size: form.querySelector("#upSize").value,
          sha256: newSha,
          downloadUrl: form.querySelector("#upUrl").value,
          changelog: form.querySelector("#upLog").value
        });
        RKUI.toast("Update pushed!", "success");
        await callbacks.refresh();
        callbacks.openDetails(app.id);
      } catch (err) {
        RKUI.toast(err.message || "Update failed.", "danger");
      }
    });

    RKUI.openModal({ title: "Push Update — " + app.name, content: form, small: true });
  }

  function openReportModal(app, callbacks) {
    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<div class="field"><label>Issue Type</label>' +
        '<select id="repReason">' +
          '<option value="Broken download link">Broken download link</option>' +
          '<option value="Suspicious or unsafe package">Suspicious or unsafe package</option>' +
          '<option value="Fake or spam listing">Fake or spam listing</option>' +
        "</select>" +
      "</div>" +
      '<div class="field"><label>Details (Optional)</label><textarea id="repExtra" placeholder="Describe the problem..."></textarea></div>' +
      '<button type="submit" class="btn btn-danger btn-full">' + RKIcons.get("flag") + "<span>Submit Report</span></button>";

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const base = form.querySelector("#repReason").value;
      const extra = form.querySelector("#repExtra").value.trim();
      try {
        await RKDB.reportApp(app.id, extra ? base + ": " + extra : base);
        RKUI.toast("Report sent to moderation.", "success");
        await callbacks.refresh();
        callbacks.openDetails(app.id);
      } catch (err) { RKUI.toast(err.message, "danger"); }
    });

    RKUI.openModal({ title: "Report " + app.name, content: form, small: true });
  }

  function openDetailsModal(app, callbacks) {
    if (!app) return;
    const user = RKDB.getUser();
    const canManage = Boolean(user && (user.isAdmin || user.uid === app.authorUid));
    const starred = RKDB.hasStarred(app.id);
    const saved = RKDB.isBookmarked(app.id);
    const updateApi = RKEdge.getUpdateApiUrl(app.id);
    const cliCmd = app.fileType === "SCRIPT" ? RKEdge.getCliInstallCommand(app) : "";

    let activeCommunityTab = "reviews";
    const wrap = document.createElement("div");
    wrap.className = "form-stack";

    const shotsHtml = (app.screenshots && app.screenshots.length)
      ? '<div class="detail-block"><h4>Screenshots</h4><div class="shots-gallery">' +
        app.screenshots.map(function (s, idx) {
          return '<img src="' + RKUI.escapeHtml(s) + '" data-shot-idx="' + idx + '" class="gallery-shot" alt="App screenshot" />';
        }).join("") + "</div></div>"
      : "";

    const versionsHtml = (app.versions || []).map(function (v, idx) {
      return (
        '<div class="version-row">' +
          '<div class="row-between"><strong>' + RKUI.escapeHtml(v.version) + (idx === 0 ? " (Latest)" : "") + " • " + RKUI.escapeHtml(v.size) + "</strong>" +
          '<span style="color:var(--text-muted);font-size:0.8rem;font-weight:700;">' + formatDate(v.date) + "</span></div>" +
          '<p style="color:var(--text-muted);margin:6px 0 10px;font-size:0.9rem;">' + RKUI.escapeHtml(v.changelog) + "</p>" +
          '<button type="button" class="btn btn-secondary" data-vurl="' + RKUI.escapeHtml(v.downloadUrl) + '">' + RKIcons.get("download") + "<span>Download " + RKUI.escapeHtml(v.version) + "</span></button>" +
        "</div>"
      );
    }).join("");

    wrap.innerHTML =
      '<div class="app-card-head">' +
        '<div class="app-icon-box">' + renderIconHtml(app) + "</div>" +
        '<div class="app-meta">' +
          '<div class="app-title-row">' +
            '<h3 class="app-title">' + RKUI.escapeHtml(app.name) + "</h3>" +
            '<span class="badge badge-version">' + RKUI.escapeHtml(app.version) + "</span>" +
            '<span class="badge badge-type">' + RKUI.escapeHtml(app.fileType) + "</span>" +
          "</div>" +
          '<p style="color:var(--text-muted);font-weight:700;margin-top:4px;">' + RKUI.escapeHtml(app.authorName) + " • " + RKUI.escapeHtml(app.minPlatform || "All Platforms") + "</p>" +
        "</div>" +
      "</div>" +
      '<div class="action-row" style="margin-top:0;">' +
        '<button type="button" class="btn btn-primary" id="detInstallBtn">' + RKIcons.get("download") + "<span>Install (" + RKUI.escapeHtml(app.size) + ")</span></button>" +
        (app.fileType === "WEB" ? '<button type="button" class="btn btn-success" id="detRunLiveBtn">' + RKIcons.get("play") + "<span>Run Live</span></button>" : "") +
        '<button type="button" class="btn btn-secondary" id="detStarBtn">' + RKIcons.get(starred ? "starFill" : "star") + "<span>" + (app.stars || 0) + "</span></button>" +
        '<button type="button" class="btn btn-secondary" id="detSaveBtn">' + RKIcons.get(saved ? "bookmarkFill" : "bookmark") + "<span>" + (saved ? "Saved" : "Save") + "</span></button>" +
        '<button type="button" class="btn btn-secondary" id="detShareBtn">' + RKIcons.get("share") + "<span>Share</span></button>" +
        '<button type="button" class="btn btn-secondary" id="detReportBtn">' + RKIcons.get("flag") + "</button>" +
        (canManage ? '<button type="button" class="btn btn-secondary" id="detEditBtn">' + RKIcons.get("edit") + "<span>Edit</span></button>" : "") +
        (canManage ? '<button type="button" class="btn btn-success" id="detUpdateBtn">' + RKIcons.get("upload") + "<span>Update</span></button>" : "") +
        (canManage ? '<button type="button" class="btn btn-danger" id="detDeleteBtn">' + RKIcons.get("trash") + "</button>" : "") +
      "</div>" +
      shotsHtml +
      '<div class="detail-block"><h4>About &amp; Features</h4><p>' + RKUI.escapeHtml(app.description) + "</p></div>" +
      '<div class="detail-block"><h4>Developer Specs &amp; Security</h4>' +
        '<div class="app-specs">' +
          (app.packageName ? '<span class="spec-pill">' + RKIcons.get("code") + "<span>" + RKUI.escapeHtml(app.packageName) + "</span></span>" : "") +
          '<span class="spec-pill">' + RKIcons.get("download") + "<span>" + (app.downloads || 0) + " installs</span></span>" +
          '<span class="spec-pill">' + RKUI.escapeHtml(app.category) + "</span>" +
        "</div>" +
        (app.sha256 ? '<div class="hint-box" style="margin-top:10px;">SHA-256: ' + RKUI.escapeHtml(app.sha256) + "</div>" : "") +
        (cliCmd ? '<div class="action-row"><button type="button" class="btn btn-secondary btn-full" id="copyCliBtn">' + RKIcons.get("terminal") + "<span>Copy 1-Line Termux Install Command</span></button></div>" : "") +
        (updateApi ? '<div class="action-row"><button type="button" class="btn btn-secondary btn-full" id="copyUpdateApiBtn">' + RKIcons.get("code") + "<span>Copy Auto-Update JSON API Endpoint</span></button></div>" : "") +
      "</div>" +
      '<div class="detail-block" id="detCodebaseBlock"></div>' +
      '<div class="detail-block"><h4>Versions &amp; Rollback</h4>' + versionsHtml + "</div>" +
      '<div class="detail-block">' +
        '<div class="hub-tabs" style="grid-template-columns:1fr 1fr;margin-bottom:14px;">' +
          '<button type="button" class="hub-tab active" data-ctab="reviews">Reviews (' + ((app.comments && app.comments.length) || 0) + ")</button>" +
          '<button type="button" class="hub-tab" data-ctab="issues">' + RKIcons.get("bug") + "<span>Bugs &amp; Ideas (" + ((app.issues && app.issues.length) || 0) + ")</span></button>" +
        "</div>" +
        '<div id="communityTabBody"></div>' +
      "</div>";

    function renderCommunityTab() {
      const box = wrap.querySelector("#communityTabBody");
      wrap.querySelectorAll("[data-ctab]").forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-ctab") === activeCommunityTab);
      });

      if (activeCommunityTab === "reviews") {
        const list = (app.comments && app.comments.length)
          ? app.comments.map(function (c) {
              return '<div class="comment-row"><div class="row-between"><strong>' + RKUI.escapeHtml(c.author) + '</strong><span style="color:var(--text-muted);font-size:0.78rem;">' + formatDate(c.date) + '</span></div><p style="margin-top:6px;color:var(--text-muted);">' + RKUI.escapeHtml(c.text) + "</p></div>";
            }).join("")
          : '<p style="color:var(--text-muted);font-weight:600;">No reviews yet.</p>';

        box.innerHTML =
          '<form id="commentForm" class="form-stack" style="margin-bottom:12px;">' +
            '<div class="field"><textarea id="commentInput" placeholder="Write your review..."></textarea></div>' +
            '<button type="submit" class="btn btn-primary">Post Review</button>' +
          "</form>" + list;

        box.querySelector("#commentForm").addEventListener("submit", async function (ev) {
          ev.preventDefault();
          if (!RKDB.getUser()) { RKUI.toast("Sign in first."); callbacks.openAuth(); return; }
          try {
            await RKDB.addComment(app.id, box.querySelector("#commentInput").value);
            RKUI.toast("Review posted!", "success");
            await callbacks.refresh();
            callbacks.openDetails(app.id);
          } catch (err) { RKUI.toast(err.message, "danger"); }
        });
      } else {
        const list = (app.issues && app.issues.length)
          ? app.issues.map(function (iss) {
              return (
                '<div class="comment-row"><div class="row-between">' +
                  '<div><span class="badge ' + (iss.status === "Fixed" ? "badge-type" : "badge-pending") + '">' + RKUI.escapeHtml(iss.kind + " • " + iss.status) + '</span> <strong style="margin-left:6px;">' + RKUI.escapeHtml(iss.author) + "</strong></div>" +
                  (canManage ? '<button type="button" class="btn btn-secondary" style="padding:6px 10px;font-size:0.76rem;" data-toggle-iss="' + RKUI.escapeHtml(iss.id) + '">' + (iss.status === "Fixed" ? "Reopen" : "Mark Fixed") + "</button>" : "") +
                '</div><p style="margin-top:8px;color:var(--text-muted);">' + RKUI.escapeHtml(iss.text) + "</p></div>"
              );
            }).join("")
          : '<p style="color:var(--text-muted);font-weight:600;">No bugs or feature requests yet.</p>';

        box.innerHTML =
          '<form id="issueForm" class="form-stack" style="margin-bottom:12px;">' +
            '<div class="form-grid-2">' +
              '<select id="issueKind" style="background:var(--surface);color:var(--text);border:none;border-radius:12px;padding:12px;font-weight:800;"><option value="Bug">Report Bug</option><option value="Idea">Feature Idea</option></select>' +
              '<button type="submit" class="btn btn-primary">Submit</button>' +
            "</div>" +
            '<div class="field"><textarea id="issueText" placeholder="Explain the bug or feature idea..."></textarea></div>' +
          "</form>" + list;

        box.querySelector("#issueForm").addEventListener("submit", async function (ev) {
          ev.preventDefault();
          if (!RKDB.getUser()) { RKUI.toast("Sign in first."); callbacks.openAuth(); return; }
          try {
            await RKDB.addIssue(app.id, box.querySelector("#issueKind").value, box.querySelector("#issueText").value);
            RKUI.toast("Submitted to developer tracker!", "success");
            await callbacks.refresh();
            callbacks.openDetails(app.id);
          } catch (err) { RKUI.toast(err.message, "danger"); }
        });

        box.querySelectorAll("[data-toggle-iss]").forEach(function (b) {
          b.addEventListener("click", async function () {
            await RKDB.toggleIssueStatus(app.id, b.getAttribute("data-toggle-iss"));
            await callbacks.refresh();
            callbacks.openDetails(app.id);
          });
        });
      }
    }

    RKUI.openModal({ title: app.name, content: wrap });
    RKCodebase.renderViewer(wrap.querySelector("#detCodebaseBlock"), app, canManage, callbacks);
    renderCommunityTab();

    wrap.querySelectorAll("[data-ctab]").forEach(function (btn) {
      btn.addEventListener("click", function () { activeCommunityTab = btn.getAttribute("data-ctab"); renderCommunityTab(); });
    });
    wrap.querySelectorAll("[data-shot-idx]").forEach(function (img) {
      img.addEventListener("click", function () { openLightbox(img.getAttribute("src"), app.name + " Screenshot"); });
    });

    wrap.querySelector("#detInstallBtn").addEventListener("click", function () { callbacks.download(app, app.downloadUrl); });
    const runBtn = wrap.querySelector("#detRunLiveBtn");
    if (runBtn) runBtn.addEventListener("click", function () { openWebSandbox(app); });

    wrap.querySelector("#detStarBtn").addEventListener("click", async function () {
      await RKDB.toggleStar(app.id);
      await callbacks.refresh();
      callbacks.openDetails(app.id);
    });
    wrap.querySelector("#detSaveBtn").addEventListener("click", async function () {
      const nowSaved = RKDB.toggleBookmark(app.id);
      RKUI.toast(nowSaved ? "Saved to your library!" : "Removed from Saved.");
      await callbacks.refresh();
      callbacks.openDetails(app.id);
    });
    wrap.querySelector("#detShareBtn").addEventListener("click", function () { RKExtras.openShareModal(app); });
    wrap.querySelector("#detReportBtn").addEventListener("click", function () { openReportModal(app, callbacks); });

    const cliBtn = wrap.querySelector("#copyCliBtn");
    if (cliBtn) cliBtn.addEventListener("click", function () { RKExtras.copyText(cliCmd, "Termux command copied!"); });
    const apiBtn = wrap.querySelector("#copyUpdateApiBtn");
    if (apiBtn) apiBtn.addEventListener("click", function () { RKExtras.copyText(updateApi, "Auto-Update JSON URL copied!"); });

    wrap.querySelectorAll("[data-vurl]").forEach(function (b) {
      b.addEventListener("click", function () { callbacks.download(app, b.getAttribute("data-vurl")); });
    });

    const editBtn = wrap.querySelector("#detEditBtn");
    if (editBtn) editBtn.addEventListener("click", function () { openEditModal(app, callbacks); });

    const upBtn = wrap.querySelector("#detUpdateBtn");
    if (upBtn) upBtn.addEventListener("click", function () { openUpdateVersionModal(app, callbacks); });

    const delBtn = wrap.querySelector("#detDeleteBtn");
    if (delBtn) {
      delBtn.addEventListener("click", async function () {
        const ok = await RKUI.confirmDialog("Delete Release?", "Permanently remove " + app.name + "?", "Delete", true);
        if (!ok) return;
        await RKDB.deleteApp(app.id);
        RKUI.toast("Release deleted.", "danger");
        await callbacks.refresh();
      });
    }
  }

  return {
    renderIconHtml: renderIconHtml,
    openInstallGuide: openInstallGuide,
    openPublishModal: openPublishModal,
    openEditModal: openEditModal,
    openDetailsModal: openDetailsModal
  };
})();