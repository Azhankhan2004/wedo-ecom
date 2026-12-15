/* WeDo Ecom: tells the browser which Meta Pixel to load, and whether this
 * visitor must opt in first. The Pixel ID lives in the META_PIXEL_ID
 * environment variable, so it can change without editing code.
 *
 * Consent: visitors from the EU/EEA, UK and Switzerland must say yes before
 * any tracking starts. Everyone else gets a small notice and can say no.
 * The country comes from Vercel's x-vercel-ip-country header. */
const OPT_IN = new Set("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH".split(" "));

module.exports = function handler(req, res) {
  const country = String(req.headers["x-vercel-ip-country"] || "").toUpperCase();
  const pixelId = /^\d{6,20}$/.test(process.env.META_PIXEL_ID || "") ? process.env.META_PIXEL_ID : "";
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "private, max-age=300");
  res.setHeader("Vary", "x-vercel-ip-country");
  res.end(JSON.stringify({ pixelId, optIn: OPT_IN.has(country) }));
};
