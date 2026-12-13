window.RKExtras = (function () {
  async function computeSha256(file) {
    if (!file || !window.crypto || !window.crypto.subtle) return "";
    try {
      const buf = await file.arrayBuffer();
      const digest = await window.crypto.subtle.digest("SHA-256", buf);
      return Array.from(new Uint8Array(digest))
        .map(function (b) { return b.toString(16).padStart(2, "0"); })
        .join("");
    } catch (e) {
      return "";
    }
  }

  function getAppShareUrl(appId) {
    return window.location.origin + window.location.pathname + "?app=" + encodeURIComponent(appId);
  }

  function getDevShareUrl(devName) {
    return window.location.origin + window.location.pathname + "?dev=" + encodeURIComponent(devName);
  }

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      RKUI.toast(successMsg || "Copied to clipboard!", "success");
    } catch (e) {
      RKUI.openModal({
        title: "Copy Link / Code",
        small: true,
        content: '<div class="code-box">' + RKUI.escapeHtml(text) + "</div>"
      });
    }
  }

  function openShareModal(app) {
    if (!app) return;
    const shareUrl = getAppShareUrl(app.id);
    const shareText = app.name + " (" + app.version + ") — Download directly on RK Studio Dev: " + shareUrl;
    const waUrl = "https://wa.me/?text=" + encodeURIComponent(shareText);
    const tgUrl = "https://t.me/share/url?url=" + encodeURIComponent(shareUrl) + "&text=" + encodeURIComponent(app.name + " (" + app.version + ") on RK Studio Dev");
    const embedHtml = '<a href="' + shareUrl + '" target="_blank" rel="noopener">Download ' + app.name + ' on RK Studio Dev</a>';

    const wrap = document.createElement("div");
    wrap.className = "form-stack";
    wrap.innerHTML =
      '<div class="detail-block">' +
        "<h4>Direct Share Link</h4>" +
        '<div class="code-box" style="margin-bottom:10px;">' + RKUI.escapeHtml(shareUrl) + "</div>" +
        '<div class="action-row" style="margin-top:0;">' +
          '<button type="button" class="btn btn-primary" id="shCopyBtn">' + RKIcons.get("copy") + "<span>Copy Link</span></button>" +
          (navigator.share ? '<button type="button" class="btn btn-secondary" id="shNativeBtn">' + RKIcons.get("share") + "<span>Share App</span></button>" : "") +
        "</div>" +
      "</div>" +
      '<div class="detail-block">' +
        "<h4>Quick Share on Social</h4>" +
        '<div class="action-row" style="margin-top:0;">' +
          '<a class="btn btn-success" href="' + RKUI.escapeHtml(waUrl) + '" target="_blank" rel="noopener noreferrer">' + RKIcons.get("send") + "<span>WhatsApp</span></a>" +
          '<a class="btn btn-secondary" href="' + RKUI.escapeHtml(tgUrl) + '" target="_blank" rel="noopener noreferrer">' + RKIcons.get("send") + "<span>Telegram</span></a>" +
        "</div>" +
      "</div>" +
      '<div class="detail-block">' +
        "<h4>Website / Blog Download Badge (HTML)</h4>" +
        '<div class="code-box" style="margin-bottom:10px;">' + RKUI.escapeHtml(embedHtml) + "</div>" +
        '<button type="button" class="btn btn-secondary btn-full" id="shEmbedBtn">' + RKIcons.get("code") + "<span>Copy Embed Code</span></button>" +
      "</div>";

    RKUI.openModal({ title: "Share " + app.name, content: wrap, small: true });

    wrap.querySelector("#shCopyBtn").addEventListener("click", function () {
      copyText(shareUrl, "App share link copied!");
    });
    wrap.querySelector("#shEmbedBtn").addEventListener("click", function () {
      copyText(embedHtml, "Embed HTML copied!");
    });
    const natBtn = wrap.querySelector("#shNativeBtn");
    if (natBtn) {
      natBtn.addEventListener("click", function () {
        navigator.share({ title: app.name + " — RK Studio Dev", text: app.description, url: shareUrl }).catch(function () {});
      });
    }
  }

  function exportCatalogJson(apps) {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), source: "RK Studio Dev", apps: apps || [] }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rk-studio-dev-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    RKUI.toast("Catalog JSON backup downloaded!", "success");
  }

  function parseBackupFile(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.apps) ? parsed.apps : null);
          if (!arr) throw new Error("Valid RK Studio Dev backup JSON select karo.");
          resolve(arr);
        } catch (err) {
          reject(new Error("Invalid JSON file: " + err.message));
        }
      };
      reader.onerror = function () { reject(new Error("Backup file read nahi ho payi.")); };
      reader.readAsText(file);
    });
  }

  function openPolicyModal(kind) {
    const pages = {
      about: {
        title: "About RK Studio Dev",
        html:
          '<div class="form-stack">' +
            '<div class="detail-block"><h4>Built for Mobile &amp; Indie Developers</h4>' +
              "<p><strong>RK Studio Dev</strong> (founded by Rahul Kumar) ek open, fast aur simple publishing hub hai jahan developers bina Git complexity ke apne Android APKs, IDEs, compilers, Termux scripts, aur web tools share kar sakte hain.</p>" +
            "</div>" +
            '<div class="detail-block"><h4>Official Channels</h4>' +
              '<div class="action-row" style="margin-top:0;">' +
                '<a class="btn btn-primary" href="https://www.youtube.com/@rkstudiodev-w4c" target="_blank" rel="noopener noreferrer">' + RKIcons.get("youtube") + "<span>YouTube (@rkstudiodev-w4c)</span></a>" +
              "</div>" +
            "</div>" +
          "</div>"
      },
      safety: {
        title: "Security & APK Verification",
        html:
          '<div class="form-stack">' +
            '<div class="detail-block"><h4>SHA-256 Package Integrity</h4>' +
              "<p>Upload hone wale har APK/ZIP ka cryptographic <strong>SHA-256 hash</strong> Details page par dikhaya jata hai taaki aap download ke baad file genuine hone ki tasalli kar sakein.</p>" +
            "</div>" +
            '<div class="detail-block"><h4>Moderation &amp; Official Badges</h4>' +
              "<p>Naye community submissions review queue se guzarte hain. <strong>Official</strong> badge sirf RK Studio Dev ke verified core releases par milta hai. Kisi bhi suspicious link ko 1-tap Report kiya ja sakta hai.</p>" +
            "</div>" +
          "</div>"
      },
      rules: {
        title: "Developer Publishing Rules",
        html:
          '<div class="form-stack">' +
            '<div class="detail-block"><h4>Allowed Content</h4>' +
              "<p>Original Android APKs, coding IDEs, compilers, Termux scripts, utility ZIP packages, aur open web tools welcome hain.</p>" +
            "</div>" +
            '<div class="detail-block"><h4>Strictly Prohibited</h4>' +
              "<p>Malware, modded/pirated paid apps, fake download redirects, aur spam listings bina notice ke permanently remove kar diye jayenge.</p>" +
            "</div>" +
          "</div>"
      }
    };
    const p = pages[kind] || pages.about;
    RKUI.openModal({ title: p.title, content: p.html });
  }

  return {
    computeSha256: computeSha256,
    getAppShareUrl: getAppShareUrl,
    getDevShareUrl: getDevShareUrl,
    copyText: copyText,
    openShareModal: openShareModal,
    exportCatalogJson: exportCatalogJson,
    parseBackupFile: parseBackupFile,
    openPolicyModal: openPolicyModal
  };
})();