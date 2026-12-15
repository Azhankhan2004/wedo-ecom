/* ==========================================================================
   WeDo Ecom: Meta Pixel tracking + visitor consent.

   What it tracks (Meta standard events), and when:
     PageView     every page load
     ViewContent  opening the Services, a case study, Case studies or Gallery page
     Contact      clicking a WhatsApp link; sending the "Email us" message
     Lead         sending the project inquiry form or a strategy-call request
   Form events (Lead, Contact from the message form) fire only after the
   server has accepted the submission as genuine, with the same event ID the
   server sends through the Conversions API, so Meta counts each one once.

   The Pixel ID comes from the META_PIXEL_ID environment variable through
   /api/track-config. With no ID set, nothing loads and nothing is tracked.

   Consent: visitors in the EU/EEA, UK and Switzerland must opt in first.
   Everyone else sees a small notice and can turn tracking off. The choice is
   remembered in this browser and can be changed from "Cookie settings" in
   the footer.
   ========================================================================== */
(function () {
  "use strict";
  var W = window.WEDO = window.WEDO || {};
  var KEY = "wedo-consent";            // "granted" | "denied"
  var state = { pixelId: "", optIn: false, loaded: false, ready: false };
  var queue = [];                      // events waiting for config
  var page = document.body ? document.body.getAttribute("data-page") : "";
  if (page === "studio") { W.track = function () {}; W.track.newId = newId; W.track.meta = function () { return {}; }; return; }

  function stored() { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function allowed() { var c = stored(); return c === "granted" || (!state.optIn && c !== "denied"); }
  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function cookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
    return m ? decodeURIComponent(m[1]) : "";
  }

  /* Meta's standard base code, loaded only when allowed */
  function loadPixel() {
    if (state.loaded || !state.pixelId) return;
    state.loaded = true;
    /* eslint-disable */
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
    document,'script','https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    window.fbq("init", state.pixelId);
    window.fbq("track", "PageView");
    var vc = {
      services: { content_name: "Services and packages", content_category: "services" },
      cases: { content_name: "Case studies", content_category: "proof" },
      "case": { content_name: "Case study: " + (new URLSearchParams(location.search).get("slug") || "detail"), content_category: "proof" },
      gallery: { content_name: "Creative gallery", content_category: "portfolio" }
    }[page];
    if (vc) window.fbq("track", "ViewContent", vc);
  }

  function send(name, params, eventId) {
    if (!state.ready) { queue.push([name, params, eventId]); return; }
    if (!state.pixelId || !allowed()) return;
    loadPixel();
    window.fbq("track", name, params || {}, eventId ? { eventID: eventId } : undefined);
  }

  /* public API used by main.js */
  W.track = function (name, params, eventId) { send(name, params, eventId); };
  W.track.newId = newId;
  // Extra details the form sends to the server for the Conversions API copy.
  W.track.meta = function () {
    return { consent: Boolean(state.pixelId) && allowed(), page: location.href.split("#")[0], fbp: cookie("_fbp"), fbc: cookie("_fbc") };
  };
  W.track.openSettings = function () { showNotice(true); };

  /* ---------- consent notice ---------- */
  function showNotice(force) {
    if (!state.pixelId) return;
    var c = stored();
    if (!force && c) return;
    if (!document.body) { document.addEventListener("DOMContentLoaded", function () { showNotice(force); }); return; }
    var old = document.querySelector(".consent"); if (old) old.remove();
    var box = document.createElement("div");
    box.className = "consent";
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", "Cookie choices");
    box.innerHTML =
      "<p>We use Meta cookies to measure which of our ads bring visitors here, and to show our ads again to people who visited. " +
      '<a href="privacy.html">Privacy policy</a></p>' +
      '<div class="consent-btns">' +
        '<button type="button" class="btn btn--ghost btn--sm" data-c="denied">' + (state.optIn ? "No thanks" : "Turn off") + "</button>" +
        '<button type="button" class="btn btn--primary btn--sm" data-c="granted">' + (state.optIn ? "Allow" : "Okay") + "</button>" +
      "</div>";
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-c]"); if (!b) return;
      var v = b.getAttribute("data-c");
      store(v);
      if (v === "granted") loadPixel();
      if (v === "denied" && window.fbq) window.fbq("consent", "revoke");
      box.classList.add("is-leaving");
      setTimeout(function () { box.remove(); }, 400);
    });
    document.body.appendChild(box);
  }

  /* ---------- WhatsApp clicks count as Contact ---------- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[data-link="whatsapp"]');
    if (a && a.getAttribute("href") && /wa\.me|whatsapp/.test(a.getAttribute("href"))) {
      send("Contact", { content_name: "WhatsApp", content_category: "chat" });
    }
  }, true);

  /* ---------- start ---------- */
  function ready(cfg) {
    state.pixelId = cfg && /^\d{6,20}$/.test(cfg.pixelId || "") ? cfg.pixelId : "";
    state.optIn = Boolean(cfg && cfg.optIn);
    state.ready = true;
    // "Cookie settings" in the footer only makes sense once tracking exists.
    var showBtn = function () { Array.prototype.forEach.call(document.querySelectorAll("[data-cookie-settings]"), function (b) { b.hidden = !state.pixelId; }); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showBtn); else showBtn();
    if (state.pixelId) {
      if (allowed()) loadPixel();
      showNotice(false);
    }
    queue.splice(0).forEach(function (q) { send(q[0], q[1], q[2]); });
  }
  var local = (W.config && W.config.metaPixelId) || "";
  if (!window.fetch || location.protocol === "file:") { ready({ pixelId: local }); return; }
  fetch("/api/track-config", { credentials: "same-origin" })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (j) { ready({ pixelId: j.pixelId || local, optIn: j.optIn }); })
    .catch(function () { ready({ pixelId: local }); });
})();
