/* WeDo Ecom: Meta Conversions API helper (server side).
 *
 * Sends a server copy of an event to Meta, so leads still count when the
 * browser Pixel is blocked (ad blockers, iOS privacy, slow connections).
 * The browser fires the same event with the same event ID, and Meta keeps
 * only one of the two (deduplication).
 *
 * Only called for real visitors: api/lead.js calls it AFTER a submission
 * has passed every spam and bot check and the email went out.
 *
 * Settings (Vercel > Project > Settings > Environment Variables):
 *   META_PIXEL_ID         the Pixel / dataset ID from Events Manager
 *   META_CAPI_TOKEN       Conversions API access token (keep secret)
 *   META_TEST_EVENT_CODE  optional, only while testing in Events Manager
 *   META_API_VERSION      optional, default v25.0
 */
const crypto = require("crypto");

const sha256 = (v) => crypto.createHash("sha256").update(v).digest("hex");
const norm = (v) => String(v || "").trim().toLowerCase();

function cookie(req, name) {
  const m = String(req.headers.cookie || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : "";
}
const safeId = (v) => (typeof v === "string" && /^[A-Za-z0-9._-]{8,64}$/.test(v) ? v : "");
const safeCookie = (v) => (typeof v === "string" && /^fb\.\d\.\d+\.[A-Za-z0-9_-]+$/.test(v) && v.length < 300 ? v : "");

function enabled() { return Boolean(process.env.META_PIXEL_ID && process.env.META_CAPI_TOKEN); }

/* event: { name, id, sourceUrl, custom }  person: { email, name } */
async function sendEvent(req, event, person) {
  if (!enabled()) return { ok: false, why: "off" };
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const user = {
    client_user_agent: String(req.headers["user-agent"] || "").slice(0, 400) || undefined,
    client_ip_address: ip || undefined,
    fbp: safeCookie(event.fbp) || safeCookie(cookie(req, "_fbp")) || undefined,
    fbc: safeCookie(event.fbc) || safeCookie(cookie(req, "_fbc")) || undefined
  };
  if (person && person.email) user.em = [sha256(norm(person.email))];
  if (person && person.phone) { let ph = String(person.phone).replace(/\D/g, ""); if (ph.startsWith("0")) ph = "92" + ph.slice(1); if (ph.length >= 10) user.ph = [sha256(ph)]; }
  if (person && person.name) {
    const parts = norm(person.name).split(/\s+/);
    if (parts[0]) user.fn = [sha256(parts[0])];
    if (parts.length > 1) user.ln = [sha256(parts[parts.length - 1])];
  }
  const body = {
    data: [{
      event_name: event.name,
      event_time: Math.floor(Date.now() / 1000),
      event_id: safeId(event.id) || undefined,
      action_source: "website",
      event_source_url: typeof event.sourceUrl === "string" && /^https?:\/\//.test(event.sourceUrl) ? event.sourceUrl.slice(0, 500) : undefined,
      user_data: user,
      custom_data: event.custom || undefined
    }]
  };
  if (process.env.META_TEST_EVENT_CODE) body.test_event_code = process.env.META_TEST_EVENT_CODE;

  const url = "https://graph.facebook.com/" + (process.env.META_API_VERSION || "v25.0") + "/" +
    encodeURIComponent(process.env.META_PIXEL_ID) + "/events?access_token=" + encodeURIComponent(process.env.META_CAPI_TOKEN);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);   // never hold the visitor up
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal });
    if (!r.ok) return { ok: false, why: "http " + r.status };
    return { ok: true };
  } catch (e) {
    return { ok: false, why: e.name === "AbortError" ? "timeout" : "network" };
  } finally { clearTimeout(timer); }
}

module.exports = { sendEvent, enabled, _test: { sha256, norm, safeId, safeCookie } };
