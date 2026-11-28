/* WeDo Ecom: server-side form checker (Vercel serverless function).
 *
 * Every form on the site posts here. A submission is emailed to the inbox
 * ONLY after it passes every check below. Anything that looks automated is
 * dropped silently (the sender sees a normal "sent" message, so bots learn
 * nothing), and no email is sent.
 *
 * Checks, in order:
 *   1. Method, content type and body size
 *   2. Origin: only this website may post
 *   3. Rate limits per IP and per email address
 *   4. Honeypot field must be empty
 *   5. Time on form: humans take more than a few seconds
 *   6. Field validation (required fields, lengths, email and link format)
 *   7. Spam content rules (too many links, spam words, gibberish)
 *   8. Human check: the self-hosted CAPTCHA on the inquiry form, or
 *      Cloudflare Turnstile on every form once TURNSTILE_SECRET is set
 *
 * Settings (Vercel > Project > Settings > Environment Variables):
 *   FORM_INBOX        where leads are emailed (default: wedoecom0@gmail.com)
 *   TURNSTILE_SECRET  Cloudflare Turnstile secret key (turns the human check on)
 *   ALLOWED_ORIGINS   extra allowed origins, comma separated (optional)
 *   CAPTCHA_SECRET    signs the self-hosted CAPTCHA (required)
 */
const captcha = require("./_captcha");
const log = (outcome, kind) => console.log("[lead] " + outcome + " (" + (kind || "?") + ")");

const INBOX = process.env.FORM_INBOX || "wedoecom0@gmail.com";
const SITE = "https://wedo-ecom.vercel.app";
const MIN_FILL_MS = 3000;          // faster than this is a bot
const MAX_BODY_BYTES = 12000;

const ALLOWED = new Set([SITE, "http://localhost:8811", "http://127.0.0.1:8811"]
  .concat((process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean)));

/* ---------- Rate limiting ----------
   Kept in the function's memory. Vercel keeps a warm copy running between
   requests, so this stops bursts; Turnstile stops slower automated runs. */
const hits = new Map();
function limited(key, max, windowMs) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < 3600000)) hits.delete(k);
  return list.length > max;
}

/* ---------- Validation ---------- */
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
const URL_RE = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i;
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max + 1) : "");

const SCHEMAS = {
  inquiry: {
    subject: (f) => "Growth inquiry: " + f.business,
    fields: {
      name: { max: 80, min: 2, required: true },
      business: { max: 120, min: 2, required: true },
      email: { max: 120, email: true, required: true },
      store: { max: 200, url: true },
      services: { max: 200, required: true },
      monthly_ad_budget: { max: 60, required: true },
      challenges: { max: 2000, min: 10, required: true },
      goals: { max: 2000 },
      suggested_package: { max: 80 }
    }
  },
  booking: {
    subject: (f) => "Strategy call request: " + f.name,
    fields: {
      name: { max: 80, min: 2, required: true },
      email: { max: 120, email: true, required: true },
      store: { max: 200, url: true },
      focus: { max: 80, required: true },
      preferred_time: { max: 120, required: true }
    }
  }
};

function validate(kind, input) {
  const schema = SCHEMAS[kind];
  const clean = {}, errors = {};
  for (const [name, rule] of Object.entries(schema.fields)) {
    const v = str(input[name], rule.max);
    if (!v) { if (rule.required) errors[name] = "This field is required."; continue; }
    if (v.length > rule.max) errors[name] = "This is too long.";
    else if (rule.min && v.length < rule.min) errors[name] = "This is too short.";
    else if (rule.email && !EMAIL_RE.test(v)) errors[name] = "Enter a valid email address.";
    else if (rule.url && !URL_RE.test(v)) errors[name] = "Enter a valid link, like yourstore.com.";
    clean[name] = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  }
  return { clean, errors };
}

/* ---------- Spam content rules ---------- */
const SPAM_WORDS = /\b(viagra|cialis|casino|crypto\s*invest|forex signal|bitcoin double|seo backlinks?|guest post|loan offer|porn|xxx|escort|telegram:?\s*@|whatsapp:?\s*\+\d{6,})\b/i;
function looksSpammy(f) {
  const text = Object.values(f).join(" ");
  const links = (text.match(/https?:\/\/|www\./gi) || []).length;
  if (links > 3) return "too many links";
  if (SPAM_WORDS.test(text)) return "spam words";
  if (/<\s*(a|script|iframe)\b|\[url=/i.test(text)) return "markup";
  if (f.name && (/https?:|www\.|\d{5,}/i.test(f.name))) return "odd name";
  const long = (f.challenges || "") + " " + (f.goals || "");
  if (long.length > 40 && !/[aeiou]/i.test(long.replace(/[^a-z]/gi, "").slice(0, 200))) return "gibberish";
  if (/(.)\1{9,}/.test(text)) return "repeated characters";
  return "";
}

/* ---------- Cloudflare Turnstile ---------- */
async function turnstileOk(token, ip) {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret) return true; // not switched on yet
  if (!token || typeof token !== "string" || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.append("remoteip", ip);
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const j = await r.json();
    return j.success === true;
  } catch (e) {
    return false;
  }
}

/* ---------- Email (FormSubmit) ---------- */
async function sendEmail(subject, fields) {
  const body = Object.assign({ _subject: subject, _template: "table", _captcha: "false", _replyto: fields.email }, fields);
  const r = await fetch("https://formsubmit.co/ajax/" + encodeURIComponent(INBOX), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Origin: SITE, Referer: SITE + "/contact.html" },
    body: JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  return { ok: String(j.success) === "true", why: "HTTP " + r.status + " " + String(j.message || "").slice(0, 160) };
}

/* ---------- Handler ---------- */
function reply(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}
// What a dropped bot submission gets back: looks like success, sends nothing.
const SILENT_OK = { ok: true };

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") return reply(res, 204, {});
  if (req.method !== "POST") return reply(res, 405, { error: "Method not allowed." });

  const origin = req.headers.origin || "";
  if (!ALLOWED.has(origin)) { log("blocked: origin " + origin); return reply(res, 403, { error: "Forbidden." }); }
  if (!String(req.headers["content-type"] || "").includes("application/json")) return reply(res, 415, { error: "Send JSON." });
  if (Number(req.headers["content-length"] || 0) > MAX_BODY_BYTES) return reply(res, 413, { error: "Too large." });

  let data = req.body;
  if (typeof data === "string") { try { data = JSON.parse(data); } catch (e) { data = null; } }
  if (!data || typeof data !== "object") return reply(res, 400, { error: "Bad request." });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited("ip:" + ip, 5, 10 * 60 * 1000) || limited("ipday:" + ip, 20, 24 * 3600 * 1000)) {
    log("blocked: rate limit ip", data.kind);
    return reply(res, 429, { error: "Too many messages from your connection. Please wait a few minutes and try again." });
  }

  const kind = data.kind;
  if (!SCHEMAS[kind]) return reply(res, 400, { error: "Bad request." });
  const input = data.fields && typeof data.fields === "object" ? data.fields : {};

  // Hidden bot traps: drop quietly, never email.
  if (typeof data.hp === "string" && data.hp.length) { log("dropped: honeypot", kind); return reply(res, 200, SILENT_OK); }
  const elapsed = Number(data.elapsed);
  if (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) { log("dropped: too fast", kind); return reply(res, 200, SILENT_OK); }

  const { clean, errors } = validate(kind, input);
  if (Object.keys(errors).length) { log("rejected: invalid fields", kind); return reply(res, 400, { error: "Please check the highlighted fields.", fields: errors }); }

  // The inquiry form needs the CAPTCHA (unless Cloudflare Turnstile is on).
  if (kind === "inquiry" && !process.env.TURNSTILE_SECRET) {
    let why;
    try { why = captcha.check(data.captchaToken, String(data.captchaAnswer || "")); } catch (e) { why = "unavailable"; }
    if (why) {
      log("rejected: captcha " + why, kind);
      const msg = why === "expired" ? "The check expired. Please type the new numbers." : "Those numbers didn't match. Please try the new ones.";
      return reply(res, 400, { error: msg, fields: { captcha: msg }, newCaptcha: true });
    }
  }

  if (limited("email:" + clean.email.toLowerCase(), 3, 60 * 60 * 1000)) {
    log("blocked: rate limit email", kind);
    return reply(res, 429, { error: "We already have your message. We'll reply soon, no need to send it again." });
  }

  const spam = looksSpammy(clean);
  if (spam) { log("dropped: spam (" + spam + ")", kind); return reply(res, 200, SILENT_OK); }

  if (!(await turnstileOk(data.token, ip))) {
    log("rejected: turnstile", kind);
    return reply(res, 400, { error: "We couldn't confirm you're human. Please try again.", retryCheck: true });
  }

  try {
    const sent = await sendEmail(SCHEMAS[kind].subject(clean), clean);
    if (!sent.ok) { log("error: email not accepted: " + sent.why, kind); return reply(res, 502, { error: "Our inbox didn't accept the message." }); }
    log("sent", kind);
    return reply(res, 200, { ok: true });
  } catch (e) {
    log("error: email failed: " + e.message, kind);
    return reply(res, 502, { error: "Our inbox didn't accept the message." });
  }
};

// Exposed for tests only.
module.exports._test = { validate, looksSpammy, limited };
