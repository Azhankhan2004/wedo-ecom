/* ==========================================================================
   WeDo Ecom: tawk.to live chat (account: wedoecom0@gmail.com).

   - Loads a few seconds after the page, or on the visitor's first scroll or
     tap, so it never slows the first view.
   - Sits just above our own WhatsApp button so the two never overlap.
   - Starting a chat counts as a Meta "Contact" (assets/js/track.js).
   To change the widget, edit it in the tawk.to dashboard; to remove it,
   delete this file's <script> tag from the pages.
   ========================================================================== */
(function () {
  "use strict";
  var PROPERTY = "6b21cde18e86e843e3130c01", WIDGET = "1k9u0oe8d";
  if (document.body && document.body.getAttribute("data-page") === "studio") return;

  var mobile = window.matchMedia("(max-width: 640px)").matches;
  // our WhatsApp button isn't shown on the contact page, so the chat can sit in the corner there
  var lift = document.body && document.body.getAttribute("data-page") === "contact" ? 0 : 1;
  window.Tawk_API = window.Tawk_API || {};
  window.Tawk_LoadStart = new Date();
  Tawk_API.customStyle = {
    visibility: {
      desktop: { position: "br", xOffset: 22, yOffset: lift ? 92 : 20 },
      mobile: { position: "br", xOffset: 14, yOffset: lift ? 78 : 14 }
    }
  };
  Tawk_API.onChatStarted = function () {
    if (window.WEDO && WEDO.track) WEDO.track("Contact", { content_name: "Live chat", content_category: "chat" });
  };

  var loaded = false;
  function load() {
    if (loaded) return; loaded = true;
    ["scroll", "pointerdown", "keydown", "touchstart"].forEach(function (e) { window.removeEventListener(e, load); });
    var s1 = document.createElement("script"), s0 = document.getElementsByTagName("script")[0];
    s1.async = true;
    s1.src = "https://embed.tawk.to/" + PROPERTY + "/" + WIDGET;
    s1.charset = "UTF-8";
    s1.setAttribute("crossorigin", "*");
    s0.parentNode.insertBefore(s1, s0);
  }
  ["scroll", "pointerdown", "keydown", "touchstart"].forEach(function (e) { window.addEventListener(e, load, { once: true, passive: true }); });
  var later = function () { setTimeout(load, mobile ? 4000 : 2500); };
  if (document.readyState === "complete") later(); else window.addEventListener("load", later);
})();
