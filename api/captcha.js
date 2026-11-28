/* GET /api/captcha -> { image, token }. A fresh CAPTCHA picture for the forms. */
const { create } = require("./_captcha");

const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 40;
}

module.exports = function handler(req, res) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") { res.statusCode = 405; return res.end('{"error":"Method not allowed."}'); }
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) { res.statusCode = 429; return res.end('{"error":"Too many requests. Please wait a few minutes."}'); }
  try {
    res.statusCode = 200;
    res.end(JSON.stringify(create()));
  } catch (e) {
    console.error("[captcha] could not create:", e.message);
    res.statusCode = 503;
    res.end('{"error":"The check is unavailable right now."}');
  }
};
