/* Apple-style swipe rail for the Instagram posts (data in assets/js/data/instagram.js). */
(function () {
  var data = window.WEDO_INSTAGRAM;
  var rail = document.querySelector("[data-ig-rail]");
  if (!data || !rail || !data.posts || !data.posts.length) return;

  var section = rail.closest("section");
  var prev = section.querySelector("[data-ig-prev]");
  var next = section.querySelector("[data-ig-next]");
  var follow = section.querySelectorAll("[data-ig-follow]");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  var stack =
    '<svg class="ig-card__stack" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="14" height="14" rx="3"></rect><path d="M17 21H6a3 3 0 0 1-3-3V7"></path></svg>';

  rail.innerHTML = data.posts
    .map(function (p, i) {
      var label = p.alt + (p.carousel ? " (carousel)" : "") + ", see it on Instagram (opens in a new tab)";
      return (
        '<li class="ig-card">' +
        '<a href="' + esc(p.link || data.profile) + '" target="_blank" rel="noopener" aria-label="' + esc(label) + '">' +
        '<img src="' + esc(p.image) + '" alt="" width="720" height="900" loading="' + (i < 4 ? "eager" : "lazy") + '" decoding="async">' +
        (p.carousel ? stack : "") +
        "</a></li>"
      );
    })
    .join("");

  follow.forEach(function (a) {
    a.href = data.profile;
    a.target = "_blank";
    a.rel = "noopener";
  });

  function step() {
    var card = rail.querySelector(".ig-card");
    var gap = parseFloat(getComputedStyle(rail).columnGap) || 20;
    var per = Math.max(1, Math.floor((rail.clientWidth + gap) / (card.offsetWidth + gap)));
    return per * (card.offsetWidth + gap);
  }

  function update() {
    var max = rail.scrollWidth - rail.clientWidth - 2;
    prev.disabled = rail.scrollLeft <= 2;
    next.disabled = rail.scrollLeft >= max;
  }

  prev.addEventListener("click", function () {
    rail.scrollBy({ left: -step(), behavior: reduce ? "auto" : "smooth" });
  });
  next.addEventListener("click", function () {
    rail.scrollBy({ left: step(), behavior: reduce ? "auto" : "smooth" });
  });
  rail.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
})();
