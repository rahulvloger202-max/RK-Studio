window.RKCodebase = (function () {
  const MAX_FILE_BYTES = 200 * 1024;
  const MAX_FILES = 12;

  function detectLang(name) {
    const ext = String(name || "").split(".").pop().toLowerCase();
    const map = {
      java: "Java",
      kt: "Kotlin",
      js: "JavaScript",
      ts: "TypeScript",
      py: "Python",
      sh: "Bash",
      html: "HTML",
      css: "CSS",
      xml: "XML",
      json: "JSON",
      md: "Markdown",
      c: "C",
      cpp: "C++",
      txt: "Text"
    };
    return map[ext] || "Code";
  }

  function formatKb(text) {
    const bytes = new Blob([String(text || "")]).size;
    if (bytes < 1024) return bytes + " B";
    return (bytes / 1024).toFixed(1) + " KB";
  }

  function readCodeFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error("File select karo.")); return; }
      if (file.size > MAX_FILE_BYTES) {
        reject(new Error(file.name + " 200 KB se badi hai. Source code files 200 KB ke andar rakho."));
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        resolve({
          name: String(file.name || "file.txt").replace(/[^\w.\-\/]/g, "_").slice(0, 80),
          lang: detectLang(file.name),
          content: String(reader.result || "").slice(0, 60000),
          updatedAt: Date.now()
        });
      };
      reader.onerror = function () { reject(new Error("File read fail hui.")); };
      reader.readAsText(file);
    });
  }

  function downloadSingleFile(fileObj) {
    const blob = new Blob([fileObj.content || ""], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = (fileObj.name || "source.txt").split("/").pop();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function openAddFileModal(app, callbacks) {
    const form = document.createElement("form");
    form.className = "form-stack";
    form.innerHTML =
      '<input type="file" id="cbPickInput" class="hidden" accept=".java,.kt,.js,.ts,.py,.sh,.html,.css,.xml,.json,.md,.c,.cpp,.txt" />' +
      '<button type="button" class="btn btn-secondary btn-full" id="cbPickBtn">' + RKIcons.get("upload") + "<span>Pick Source File from Phone</span></button>" +
      '<div class="field"><label>File Path / Name</label><input id="cbName" required placeholder="e.g. README.md or src/Main.java" /></div>' +
      '<div class="field"><label>Source Code</label><textarea id="cbCode" required style="min-height:190px;font-family:monospace;" placeholder="Paste or write code here..."></textarea></div>' +
      '<button type="submit" class="btn btn-primary btn-full">' + RKIcons.get("check") + "<span>Save to Codebase</span></button>";

    const pickIn = form.querySelector("#cbPickInput");
    form.querySelector("#cbPickBtn").addEventListener("click", function () { pickIn.click(); });
    pickIn.addEventListener("change", async function () {
      const f = pickIn.files && pickIn.files[0];
      if (!f) return;
      try {
        const obj = await readCodeFile(f);
        form.querySelector("#cbName").value = obj.name;
        form.querySelector("#cbCode").value = obj.content;
        RKUI.toast("File loaded into editor!", "success");
      } catch (e) {
        RKUI.toast(e.message, "danger");
      }
    });

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const name = form.querySelector("#cbName").value.trim().replace(/^\/+/, "");
      const content = form.querySelector("#cbCode").value;
      if (!name) return;
      try {
        await RKDB.addCodeFile(app.id, {
          name: name,
          lang: detectLang(name),
          content: content.slice(0, 60000),
          updatedAt: Date.now()
        });
        RKUI.toast(name + " saved to Codebase!", "success");
        await callbacks.refresh();
        callbacks.openDetails(app.id);
      } catch (err) {
        RKUI.toast(err.message, "danger");
      }
    });

    RKUI.openModal({ title: "Add Codebase File — " + app.name, content: form });
  }

  function renderViewer(container, app, canManage, callbacks) {
    const files = Array.isArray(app.codebase) ? app.codebase : [];
    let selectedName = files.length ? files[0].name : "";

    function paint() {
      const activeFile = files.find(function (f) { return f.name === selectedName; }) || files[0] || null;
      const numberedLines = activeFile
        ? String(activeFile.content || "").split("\n").map(function (ln, idx) {
            return '<div class="code-line"><span class="ln">' + (idx + 1) + '</span><span class="lc">' + RKUI.escapeHtml(ln || " ") + "</span></div>";
          }).join("")
        : "";

      container.innerHTML =
        '<div class="row-between" style="margin-bottom:10px;">' +
          '<strong>Repository Files (' + files.length + ")</strong>" +
          (canManage ? '<button type="button" class="btn btn-primary" id="cbAddBtn" style="padding:8px 12px;font-size:0.8rem;">' + RKIcons.get("plus") + "<span>Add File</span></button>" : "") +
        "</div>" +
        (files.length
          ? '<div class="cb-file-list">' +
              files.map(function (f) {
                const isAct = activeFile && activeFile.name === f.name;
                return (
                  '<button type="button" class="cb-file-pill ' + (isAct ? "active" : "") + '" data-cbfile="' + RKUI.escapeHtml(f.name) + '">' +
                    RKIcons.get("fileCode") + "<span>" + RKUI.escapeHtml(f.name) + '</span><small>' + RKUI.escapeHtml(f.lang || detectLang(f.name)) + "</small>" +
                  "</button>"
                );
              }).join("") +
            "</div>" +
            '<div class="cb-viewer-card">' +
              '<div class="cb-viewer-head">' +
                '<div><strong>' + RKUI.escapeHtml(activeFile.name) + '</strong> <span style="color:var(--text-muted);font-size:0.78rem;">(' + formatKb(activeFile.content) + ")</span></div>" +
                '<div class="action-row" style="margin-top:0;">' +
                  '<button type="button" class="btn btn-secondary" id="cbCopyCodeBtn" style="padding:6px 10px;font-size:0.78rem;">' + RKIcons.get("copy") + "<span>Copy</span></button>" +
                  '<button type="button" class="btn btn-secondary" id="cbDlCodeBtn" style="padding:6px 10px;font-size:0.78rem;">' + RKIcons.get("download") + "<span>Save</span></button>" +
                  (canManage ? '<button type="button" class="btn btn-danger" id="cbDelCodeBtn" style="padding:6px 10px;font-size:0.78rem;">' + RKIcons.get("trash") + "</button>" : "") +
                "</div>" +
              "</div>" +
              '<div class="cb-code-scroll">' + numberedLines + "</div>" +
            "</div>"
          : '<div class="comment-row"><p style="color:var(--text-muted);font-weight:600;">Is release mein abhi koi source file attach nahi hai.' + (canManage ? " Upar Add File dabakar README ya source code jodein." : "") + "</p></div>");

      const addBtn = container.querySelector("#cbAddBtn");
      if (addBtn) addBtn.addEventListener("click", function () { openAddFileModal(app, callbacks); });

      container.querySelectorAll("[data-cbfile]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          selectedName = btn.getAttribute("data-cbfile");
          paint();
        });
      });

      if (activeFile) {
        container.querySelector("#cbCopyCodeBtn").addEventListener("click", function () {
          RKExtras.copyText(activeFile.content || "", activeFile.name + " copied!");
        });
        container.querySelector("#cbDlCodeBtn").addEventListener("click", function () {
          downloadSingleFile(activeFile);
        });
        const delBtn = container.querySelector("#cbDelCodeBtn");
        if (delBtn) {
          delBtn.addEventListener("click", async function () {
            const ok = await RKUI.confirmDialog("Remove File?", activeFile.name + " ko codebase se hatayein?", "Remove", true);
            if (!ok) return;
            await RKDB.deleteCodeFile(app.id, activeFile.name);
            RKUI.toast("File removed.", "danger");
            await callbacks.refresh();
            callbacks.openDetails(app.id);
          });
        }
      }
    }

    paint();
  }

  return {
    MAX_FILES: MAX_FILES,
    detectLang: detectLang,
    readCodeFile: readCodeFile,
    renderViewer: renderViewer
  };
})();