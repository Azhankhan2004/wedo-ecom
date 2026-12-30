/* ==========================================================================
   CASE STUDIES
   How to add a new case study:
   1. Copy one object below and paste it at the TOP of the list (newest first).
   2. Give it a unique `slug` (lowercase, dashes) — it becomes the page link:
      case-study.html?slug=your-slug
   3. Put images in assets/media/case-studies/ and set `cover` (and optional
      `before` / `after`) to their paths. Leave them empty to show artwork.
   4. Set `sample: false` for real projects. Entries with `sample: true` show
      a "Sample" label — delete them once you add real work.
   `services` must use these ids: "shopify", "meta-ads", "ai-ugc".
   ========================================================================== */
window.WEDO = window.WEDO || {};

WEDO.caseStudies = [
  {
    slug: "legacy-wear-meta-ads-launch",
    sample: false,
    client: "Legacy Wear",
    industry: "Watches & accessories",
    title: "Meta ads launch: 118 shoppers sent to the store on day one",
    summary: "We launched a Facebook and Instagram sales campaign for Legacy Wear's watch collection. On day one the ads drew a 3.57% click-through rate at Rs 8.50 a click, and 97% of clicks reached the store.",
    services: ["meta-ads"],
    duration: "Live since 16 Dec 2026",
    cover: "assets/media/gallery/movado-collection.webp",
    stats: [
      { value: "3.57%", label: "Link click-through rate" },
      { value: "Rs 8.50", label: "Cost per link click" },
      { value: "97%", label: "Of clicks reached the store" }
    ],
    overview: "Legacy Wear sells watches online in Pakistan. We set up and run their Meta ads, and these are the results from the campaign's first day (16 December 2026), taken straight from Meta Ads Manager.",
    challenges: [
      "Put a new watch store in front of buyers on Facebook and Instagram",
      "Find out which ad and which audience respond, without a big testing budget",
      "Send people to the store, not just collect likes"
    ],
    strategy: "We launched a Sales campaign with a broad, open audience, so Meta's system could find likely buyers by itself instead of us guessing interests. Two ads were tested side by side, and Meta quickly put almost all of the budget behind the stronger one, \"Movado Premium Minimal\".",
    results: "On its first day the campaign spent Rs 1,003 and reached 2,786 people (3,309 impressions). It brought 118 link clicks at a 3.57% click-through rate and Rs 8.50 per click; 115 of those visitors loaded the store (97%), and 3 added a watch to cart and started checkout. The campaign is still in Meta's learning phase, and this page will be updated with sales results as they come in.",
    before: { image: "", caption: "" },
    after:  { image: "", caption: "" }
  }

];
