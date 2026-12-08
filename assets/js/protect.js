(function () {
  "use strict";

  /* ---- settings ---- */

  var coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  var hiddenNow = false;
  var holdTimer = null;

  document.body.classList.add("no-copy-page");

  /* ============ 1) pictures -> canvas (+ watermark) ============ */
  function drawWatermark(ctx, w, h) {
    if (!WATERMARK) return;
    ctx.save();
    ctx.globalAlpha = WATERMARK_OPACITY;
    ctx.fillStyle = "#1f2937";
    var size = Math.max(22, Math.round(w / 24));
    ctx.font = "700 " + size + "px Arial, Helvetica, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 6);
    var stepX = ctx.measureText(WATERMARK).width + size * 2.2;
    var stepY = size * 4.2;
    var reach = Math.sqrt(w * w + h * h);
    for (var y = -reach; y < reach; y += stepY) {
      var shift = (Math.abs(Math.round(y / stepY)) % 2) * (stepX / 2);
      for (var x = -reach; x < reach; x += stepX) {
        ctx.fillText(WATERMARK, x + shift, y);
      }
    }
    ctx.restore();
  }

  function protect(img) {
    function build() {
      try {
        var wrap = document.createElement("div");
        wrap.className = "protected-wrap " + (img.className || "");
        wrap.setAttribute("role", "img");
        wrap.setAttribute("aria-label", img.alt || "Quality policy page");

        var canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        drawWatermark(ctx, canvas.width, canvas.height);

        wrap.appendChild(canvas);
        img.parentNode.replaceChild(wrap, img);
        if (hiddenNow) wrap.classList.add("is-hidden");
      } catch (e) {
        // fallback: keep the normal image but still locked down by CSS + events
        img.draggable = false;
        img.classList.add("protected-wrap");
      }
    }
    if (img.complete && img.naturalWidth) build();
    else img.addEventListener("load", build, { once: true });
  }

  /* ============ 2) block menu / select / copy / drag ============ */
  ["contextmenu", "copy", "cut", "selectstart", "dragstart", "gesturestart"].forEach(function (evt) {
    document.addEventListener(evt, function (e) {
      var t = e.target;
      if (t && t.closest && t.closest("input, textarea")) return;
      e.preventDefault();
    }, true);
  });

  /* ============ 3) keyboard shortcuts ============ */
  function clearClipboard() {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(" ").catch(function () {});
      }
    } catch (e) {}
  }

  document.addEventListener("keydown", function (e) {
    var k = (e.key || "").toLowerCase();
    var ctrl = e.ctrlKey || e.metaKey;
    if (
      (ctrl && ["c", "x", "a", "s", "p", "u"].indexOf(k) !== -1) ||
      (ctrl && e.shiftKey && ["i", "j", "c", "s"].indexOf(k) !== -1) ||
      (e.metaKey && e.shiftKey && ["Digit3", "Digit4", "Digit5"].indexOf(e.code) !== -1) ||
      k === "f12" || k === "printscreen" || k === "snapshot"
    ) {
      e.preventDefault();
      hideFor(HOLD_MS);
      clearClipboard();
      return false;
    }
  }, true);
  document.addEventListener("keyup", function (e) {
    var k = (e.key || "").toLowerCase();
    if (k === "printscreen" || k === "snapshot" || (k === "s" && e.shiftKey && e.metaKey)) {
      hideFor(HOLD_MS);
      clearClipboard();
    }
  }, true);

  /* ============ 4) hide while the screen may be captured ============ */
  function wraps() { return document.querySelectorAll(".protected-wrap"); }

  function hide() {
    hiddenNow = true;
    wraps().forEach(function (w) { w.classList.add("is-hidden"); });
  }

  function pageIsActive() {
    // phones: document.hasFocus() is not reliable there, so only visibility is trusted
    return !document.hidden && (coarse || document.hasFocus());
  }

  function show() {
    if (holdTimer) return;                 // still inside the "hold" after a gesture / shortcut
    if (!pageIsActive()) return;
    hiddenNow = false;
    wraps().forEach(function (w) { w.classList.remove("is-hidden"); });
  }

  function hideFor(ms) {
    hide();
    clearTimeout(holdTimer);
    holdTimer = setTimeout(function () { holdTimer = null; show(); }, ms || HOLD_MS);
  }

  // window / tab / app loses focus or goes to the background
  window.addEventListener("blur", hide);
  window.addEventListener("focus", show);
  window.addEventListener("pagehide", hide);
  window.addEventListener("pageshow", show);
  document.addEventListener("freeze", hide);
  document.addEventListener("visibilitychange", function () { document.hidden ? hide() : show(); });

  // printing
  window.addEventListener("beforeprint", hide);
  window.addEventListener("afterprint", show);

  // phones / tablets: multi-finger or palm gestures used for screenshots
  function onTouch(e) {
    var touches = e.touches || [];
    var palm = false;
    for (var i = 0; i < touches.length; i++) {
      if ((touches[i].radiusX || 0) >= 45 || (touches[i].radiusY || 0) >= 45) palm = true;
    }
    if (touches.length >= 3 || palm) hideFor(HOLD_MS);
  }
  document.addEventListener("touchstart", onTouch, { passive: true, capture: true });
  document.addEventListener("touchmove", onTouch, { passive: true, capture: true });
  document.addEventListener("touchcancel", function () { hideFor(HOLD_MS); }, { passive: true, capture: true });

  // a normal tap brings the content back (e.g. after returning to the browser)
  document.addEventListener("pointerdown", function () {
    if (hiddenNow && !holdTimer) show();
  }, true);

  /* ============ start ============ */
  document.querySelectorAll("img.no-copy").forEach(protect);
})();
