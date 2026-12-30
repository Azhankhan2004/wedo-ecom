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
  // Never open by itself: the welcome popup stays closed until the visitor taps the button.
  // A visitor who is already chatting keeps their window as it was.
  var keepClosed = function () {
    try {
      var engaged = Tawk_API.isVisitorEngaged && Tawk_API.isVisitorEngaged();
      if (!engaged && Tawk_API.isChatMaximized && Tawk_API.isChatMaximized()) Tawk_API.minimize();
    } catch (e) {}
  };
  var userOpened = false;
  Tawk_API.onLoad = function () {
    keepClosed();
    // the greeting can arrive a moment after load and pop the window open
    [600, 1500, 3000].forEach(function (ms) { setTimeout(function () { if (!userOpened) keepClosed(); }, ms); });
  };
  // A tap on the chat button lands inside tawk.to's frame, which takes focus away from the page:
  // that is a visitor opening the chat, so we leave it open.
  window.addEventListener("blur", function () {
    setTimeout(function () {
      var a = document.activeElement;
      if (a && a.tagName === "IFRAME" && /tawk/i.test((a.src || "") + (a.title || "") + (a.id || ""))) userOpened = true;
      else if (a && a.tagName === "IFRAME") userOpened = true;
    }, 0);
  });
  Tawk_API.onChatStarted = function () {
    if (window.WEDO && WEDO.track) WEDO.track("Contact", { content_name: "Live chat", content_category: "chat" });
  };

  var loaded = false;
  function load() {
    if (loaded) return; loaded = true;
    window.removeEventListener("scroll", onScroll);
    var s1 = document.createElement("script"), s0 = document.getElementsByTagName("script")[0];
    s1.async = true;
    s1.src = "https://embed.tawk.to/" + PROPERTY + "/" + WIDGET;
    s1.charset = "UTF-8";
    s1.setAttribute("crossorigin", "*");
    s0.parentNode.insertBefore(s1, s0);
  }
  // Keep the hero clear: load the chat only after the visitor has scrolled
  // past the first screen and a half, or after 20 seconds on the page.
  function onScroll() { if (window.scrollY > window.innerHeight * 1.5) load(); }
  window.addEventListener("scroll", onScroll, { passive: true });
  var later = function () { setTimeout(load, 20000); };
  if (document.readyState === "complete") later(); else window.addEventListener("load", later);
})();
