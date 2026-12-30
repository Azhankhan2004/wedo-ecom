/* ==========================================================================
   SITE SETTINGS — edit this file to update contact links and form settings.
   Anything marked TODO is a placeholder that should be replaced before launch.
   ========================================================================== */
window.WEDO = window.WEDO || {};

WEDO.config = {
  brand: "WeDo Ecom",
  tagline: "Ecommerce growth agency",
  email: "wedoecom0@gmail.com",

  // Meta Pixel: set META_PIXEL_ID in Vercel (preferred). This is only a fallback.
  metaPixelId: "",

  // Forms are checked for bots on the server (api/lead.js) and only real
  // submissions are emailed. The inbox address lives on the server, not here.
  leadEndpoint: "/api/lead",

  // Discord links are hidden until this is true (turn on for the international launch).
  showDiscord: false,

  // Cloudflare Turnstile "Site key" (public). Leave empty until you have one.
  // The matching Secret key goes in Vercel as TURNSTILE_SECRET, never here.
  turnstileSiteKey: "",

  // WhatsApp number in international format, digits only (no +, spaces or dashes).
  // Example for Pakistan: 923001234567
  whatsappNumber: "923000000000", // TODO
  whatsappMessage: "Hi WeDo Ecom, I'd like to talk about growing my store.",

  discordInvite: "https://discord.gg/your-invite", // TODO
  bookingUrl: "https://calendly.com/your-link/strategy-call", // TODO: Calendly, Cal.com or Google Calendar booking link

  /* Contact form → Google Form
     1. Create a Google Form with the same questions as the contact page.
     2. Open the form, click ⋮ → "Get pre-filled link", fill every answer, copy the link.
     3. Paste the form ID and each "entry.XXXXXXX" number below.
     While formId is empty, the form sends the inquiry to WhatsApp instead, so it always works. */
  googleForm: {
    formId: "", // e.g. "1FAIpQLSd...." (the part between /d/e/ and /viewform)
    fields: {
      name: "",          // e.g. "entry.123456789"
      business: "",
      email: "",
      website: "",
      services: "",
      budget: "",
      challenges: "",
      goals: ""
    }
  },

  socials: {
    instagram: "https://www.instagram.com/wedoecom0/",
    facebook: "",
    linkedin: "",
    tiktok: ""
  },

  // Client portal sign-in page. Leave empty to hide the "Client login" links
  // (the portal only works once the site runs on Cloudflare).
  portalLogin: "",

  // Currency shown next to package prices
  currency: "Rs "
};
