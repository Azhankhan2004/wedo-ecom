/* ==========================================================================
   CREATIVE GALLERY
   How to add work:
   1. Put the file in assets/media/gallery/ (jpg, png, webp, or mp4 for video).
   2. Add an object to the list below.
      - type:     "image" or "video"
      - src:      path to the file, e.g. "assets/media/gallery/serum-ugc.mp4"
      - poster:   (videos only) a still image shown before playing
      - category: one of the keys in WEDO.galleryCategories
      - ratio:    "9:16", "3:4", "4:5", "1:1", "4:3" or "16:9" (match the file so nothing gets cropped)
   Items with an empty `src` show placeholder artwork — replace them with real work.
   ========================================================================== */
window.WEDO = window.WEDO || {};

WEDO.galleryCategories = {
  "ugc": "AI UGC videos",
  "ad-creative": "Ad creatives",
  "product": "Product ads",
  "shopify": "Shopify stores",
  "visuals": "Marketing visuals"
};

WEDO.gallery = [
  { title: "Cinematic AI commercials", client: "Showreel", category: "product", type: "video", ratio: "16:9", src: "assets/media/gallery/cinematic-ai-commercials.mp4", poster: "assets/media/gallery/cinematic-ai-commercials-poster.webp" },
  { title: "Unboxing my first Movado", client: "Legacy Wear", category: "ugc", type: "video", ratio: "9:16", src: "assets/media/gallery/movado-unboxing-ugc.mp4", poster: "assets/media/gallery/movado-unboxing-ugc-poster.webp" },
  { title: "Your next everyday icon", client: "Legacy Wear", category: "ad-creative", type: "image", ratio: "1:1", src: "assets/media/gallery/everyday-icon-static.webp" },
  { title: "Vitamin C serum routine", client: "Skincare", category: "ugc", type: "video", ratio: "9:16", src: "assets/media/gallery/vitamin-c-serum-ugc.mp4", poster: "assets/media/gallery/vitamin-c-serum-ugc-poster.webp" },
  { title: "Movado trio, after dark", client: "Legacy Wear", category: "product", type: "image", ratio: "3:4", src: "assets/media/gallery/movado-trio-dark.webp" },
  { title: "Movado honest review", client: "Legacy Wear", category: "ugc", type: "video", ratio: "9:16", src: "assets/media/gallery/movado-ugc-review.mp4", poster: "assets/media/gallery/movado-ugc-review-poster.webp" },
  { title: "Tank watch still life", client: "Legacy Wear", category: "product", type: "image", ratio: "1:1", src: "assets/media/gallery/tank-watch-still-life.webp" },
  { title: "Serum grooming routine", client: "Skincare", category: "ugc", type: "video", ratio: "9:16", src: "assets/media/gallery/serum-grooming-ugc.mp4", poster: "assets/media/gallery/serum-grooming-ugc-poster.webp" },
  { title: "Movado collection launch", client: "Legacy Wear", category: "ad-creative", type: "image", ratio: "3:4", src: "assets/media/gallery/movado-collection.webp" },
  { title: "PRX duo product shot", client: "Legacy Wear", category: "product", type: "image", ratio: "3:4", src: "assets/media/gallery/prx-duo-product.webp" },
  { title: "Creator gift-box opener", client: "Legacy Wear", category: "ugc", type: "image", ratio: "9:16", src: "assets/media/gallery/legacy-wear-ugc-still.webp" },
  { title: "Serum morning routine", client: "Skincare", category: "ugc", type: "video", ratio: "9:16", src: "", poster: "" },
  { title: "Summer sale carousel", client: "Fashion", category: "ad-creative", type: "image", ratio: "4:5", src: "" },
  { title: "Storefront redesign", client: "Home & living", category: "shopify", type: "image", ratio: "4:3", src: "" },
  { title: "Kitchen gadget hook test", client: "Home gadgets", category: "ugc", type: "video", ratio: "9:16", src: "", poster: "" },
  { title: "Hero product shot", client: "Fragrance", category: "product", type: "image", ratio: "1:1", src: "" },
  { title: "Launch announcement", client: "Streetwear", category: "visuals", type: "image", ratio: "4:5", src: "" },
  { title: "Unboxing reaction", client: "Tech accessories", category: "ugc", type: "video", ratio: "9:16", src: "", poster: "" },
  { title: "Mobile product page", client: "Skincare", category: "shopify", type: "image", ratio: "9:16", src: "" },
  { title: "Benefit-led static ad", client: "Supplements", category: "ad-creative", type: "image", ratio: "1:1", src: "" },
  { title: "Before and after product ad", client: "Cleaning", category: "product", type: "image", ratio: "4:5", src: "" },
  { title: "Eid campaign banner", client: "Modest fashion", category: "visuals", type: "image", ratio: "16:9", src: "" },
  { title: "Problem-solution UGC", client: "Pet care", category: "ugc", type: "video", ratio: "9:16", src: "", poster: "" }
];
