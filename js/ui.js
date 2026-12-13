window.RKUI = (function () {
  const THEME_KEY = "rk_studio_theme_v1";

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url) {
    const raw = String(url || "").trim();
    if (/^https?:\/\//i.test(raw)) return raw;
    return "";
  }

  function safeIconSrc(url) {
    const raw = String(url || "").trim();
    if (raw === "builtin:primx") return raw;
    if (/^https?:\/\//i.test(raw)) return raw;
    if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(raw)) return raw;
    return "";
  }

  function compressIconFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//i.test(file.type || "")) {
        reject(new Error("Please choose a valid PNG/JPG/WebP image."));
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        const img = new Image();
        img.onload = function () {
          const canvas = document.createElement("canvas");
          canvas.width = 128;
          canvas.height = 128;
          const ctx = canvas.getContext("2d");
          const size = Math.min(img.width, img.height);
          const sx = (img.width - size) / 2;
          const sy = (img.height - size) / 2;
          ctx.drawImage(img, sx, sy, size, size, 0, 0, 128, 128);
          let dataUrl = canvas.toDataURL("image/webp", 0.85);
          if (!/^data:image\/webp/i.test(dataUrl)) {
            dataUrl = canvas.toDataURL("image/png");
          }
          resolve(dataUrl);
        };
        img.onerror = function () { reject(new Error("Image load nahi ho payi.")); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error("File read fail hui.")); };
      reader.readAsDataURL(file);
    });
  }

  function compressScreenshotFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//i.test(file.type || "")) {
        reject(new Error("Valid PNG/JPG/WebP screenshot choose karo."));
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        const img = new Image();
        img.onload = function () {
          const maxW = 720;
          const scale = img.width > maxW ? (maxW / img.width) : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          let dataUrl = canvas.toDataURL("image/webp", 0.78);
          if (!/^data:image\/webp/i.test(dataUrl)) {
            dataUrl = canvas.toDataURL("image/jpeg", 0.78);
          }
          resolve(dataUrl);
        };
        img.onerror = function () { reject(new Error("Screenshot load nahi ho paya.")); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error("Screenshot read fail hui.")); };
      reader.readAsDataURL(file);
    });
  }

  function toast(message, type) {
    const root = document.getElementById("toastRoot");
    if (!root) return;
    const item = document.createElement("div");
    item.className = "toast" + (type ? " toast-" + type : "");
    item.textContent = message;
    root.appendChild(item);
    setTimeout(function () {
      item.remove();
    }, 3200);
  }

  function closeModal() {
    const root = document.getElementById("modalRoot");
    if (root) root.innerHTML = "";
  }

  function openModal(options) {
    const root = document.getElementById("modalRoot");
    if (!root) return null;
    root.innerHTML = "";

    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";

    const card = document.createElement("div");
    card.className = "modal-card" + (options.small ? " modal-sm" : "");

    const header = document.createElement("div");
    header.className = "modal-header";

    const title = document.createElement("h3");
    title.className = "modal-title";
    title.textContent = options.title || "RK Studio Dev";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "modal-close-btn";
    closeBtn.setAttribute("aria-label", "Close dialog");
    closeBtn.innerHTML = RKIcons.get("close");
    closeBtn.addEventListener("click", closeModal);

    header.appendChild(title);
    header.appendChild(closeBtn);

    const body = document.createElement("div");
    if (typeof options.content === "string") {
      body.innerHTML = options.content;
    } else if (options.content instanceof Node) {
      body.appendChild(options.content);
    }

    card.appendChild(header);
    card.appendChild(body);
    backdrop.appendChild(card);

    backdrop.addEventListener("click", function (ev) {
      if (ev.target === backdrop) closeModal();
    });

    root.appendChild(backdrop);
    return card;
  }

  function confirmDialog(title, message, confirmText, dangerMode) {
    return new Promise(function (resolve) {
      const wrap = document.createElement("div");
      wrap.className = "form-stack";

      const p = document.createElement("p");
      p.textContent = message;
      p.style.color = "var(--text-muted)";
      p.style.fontWeight = "600";

      const row = document.createElement("div");
      row.className = "action-row";

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "btn btn-secondary";
      cancelBtn.textContent = "Cancel";
      cancelBtn.addEventListener("click", function () {
        closeModal();
        resolve(false);
      });

      const okBtn = document.createElement("button");
      okBtn.type = "button";
      okBtn.className = "btn " + (dangerMode ? "btn-danger" : "btn-primary");
      okBtn.textContent = confirmText || "Confirm";
      okBtn.addEventListener("click", function () {
        closeModal();
        resolve(true);
      });

      row.appendChild(cancelBtn);
      row.appendChild(okBtn);
      wrap.appendChild(p);
      wrap.appendChild(row);

      openModal({ title: title, content: wrap, small: true });
    });
  }

  function createCircularFAB(opts) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = opts.id || "";
    btn.title = opts.label || "";
    btn.setAttribute("aria-label", opts.label || "Action");
    btn.className = "circular-fab" + (opts.variant ? " fab-" + opts.variant : "");
    btn.innerHTML = RKIcons.get(opts.icon || "plus");

    if (opts.badgeCount && opts.badgeCount > 0) {
      const badge = document.createElement("span");
      badge.className = "fab-badge";
      badge.textContent = String(opts.badgeCount);
      btn.appendChild(badge);
    }

    if (typeof opts.onClick === "function") {
      btn.addEventListener("click", opts.onClick);
    }
    return btn;
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY) || "dark";
    document.documentElement.setAttribute("data-theme", saved);
    return saved;
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
    toast(next === "dark" ? "Dark Theme Active" : "Light Theme Active");
    return next;
  }

  return {
    escapeHtml: escapeHtml,
    safeUrl: safeUrl,
    safeIconSrc: safeIconSrc,
    compressIconFile: compressIconFile,
    compressScreenshotFile: compressScreenshotFile,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    confirmDialog: confirmDialog,
    createCircularFAB: createCircularFAB,
    initTheme: initTheme,
    toggleTheme: toggleTheme
  };
})();