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
 *   4b. Vercel BotID: the browser proves it is a real visitor (assets/js/vendor/botid.js)
 *       and checkBotId() verifies it here. If the BotID service itself is down
 *       we carry on with the other checks rather than lose a real lead.
 *   8. Human check: the self-hosted CAPTCHA on the inquiry form, or
 *      Cloudflare Turnstile on every form once TURNSTILE_SECRET is set
 *
 * Settings (Vercel > Project > Settings > Environment Variables):
 *   FORM_INBOX        where leads are emailed (default: wedoecom0@gmail.com)
 *   GMAIL_APP_PASSWORD  Google "App password" for the inbox account: sends
 *                     straight through Gmail (most reliable). Without it,
 *                     FormSubmit is used.
 *   RESEND_API_KEY    alternative to Gmail: a Resend (resend.com) API key
 *   TURNSTILE_SECRET  Cloudflare Turnstile secret key (turns the human check on)
 *   ALLOWED_ORIGINS   extra allowed origins, comma separated (optional)
 *   CAPTCHA_SECRET    signs the self-hosted CAPTCHA (required)
 *   META_PIXEL_ID, META_CAPI_TOKEN  turn on the Meta Conversions API (see api/_meta.js)
 *
 * Meta tracking: only a submission that passed every check and was emailed
 * is reported to Meta (as Lead or Contact), and only if the visitor allowed
 * tracking. The reply then carries "tracked: true" so the browser Pixel
 * fires the matching event with the same event ID (Meta keeps one).
 */

// Which Meta event each form counts as.
const META_EVENT = {
  inquiry: { name: "Lead", custom: { content_name: "Project inquiry", content_category: "lead_form" } },
  booking: { name: "Lead", custom: { content_name: "Strategy call request", content_category: "booking" } },
  message: { name: "Contact", custom: { content_name: "Email message", content_category: "contact_form" } }
};
const captcha = require("./_captcha");
const meta = require("./_meta");
const { checkBotId } = require("botid/server");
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
      whatsapp: { max: 30, min: 10, phone: true, required: true },
      email: { max: 120, email: true },
      store: { max: 200, url: true },
      services: { max: 200, required: true },
      monthly_ad_budget: { max: 60, required: true },
      challenges: { max: 2000 },
      goals: { max: 2000 },
      suggested_package: { max: 80 }
    }
  },
  message: {
    subject: (f) => "Website message: " + f.name,
    fields: {
      name: { max: 80, min: 2, required: true },
      email: { max: 120, email: true, required: true },
      message: { max: 2000, min: 10, required: true }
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
    else if (rule.phone && !/^\+?[\d\s()-]{10,30}$/.test(v)) errors[name] = "Enter a valid WhatsApp number.";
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
  const long = (f.challenges || "") + " " + (f.goals || "") + " " + (f.message || "");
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

/* ---------- Email ----------
   Preferred: Gmail directly (set GMAIL_APP_PASSWORD, a Google "App password"
   for the inbox account). Fallback: FormSubmit. */
const LABELS = {
  name: "Name", business: "Business", whatsapp: "WhatsApp", email: "Email", store: "Store", services: "Services",
  monthly_ad_budget: "Monthly ad budget", challenges: "Challenges", goals: "Goals",
  suggested_package: "Suggested package", focus: "Main focus", preferred_time: "Preferred time", message: "Message"
};
const escHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function sendViaGmail(subject, fields) {
  const nodemailer = require("nodemailer");
  const user = process.env.GMAIL_USER || INBOX;
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com", port: 465, secure: true,
    auth: { user, pass: String(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, "") }
  });
  const rows = Object.keys(fields).filter((k) => fields[k]).map((k) =>
    `<tr><td style="padding:8px 12px;border:1px solid #ddd;background:#f6f1ee;font-weight:600;vertical-align:top">${escHtml(LABELS[k] || k)}</td>` +
    `<td style="padding:8px 12px;border:1px solid #ddd;white-space:pre-wrap">${escHtml(fields[k])}</td></tr>`).join("");
  const text = Object.keys(fields).filter((k) => fields[k]).map((k) => (LABELS[k] || k) + ": " + fields[k]).join("\n");
  await transport.sendMail({
    from: { name: "WeDo Ecom website", address: user },
    to: INBOX,
    replyTo: fields.email ? { name: fields.name || "", address: fields.email } : undefined,
    subject,
    text,
    html: `<p style="font-family:Arial,sans-serif">New message from the WeDo Ecom website. Press Reply to answer the sender.</p><table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">${rows}</table>`
  });
  return { ok: true, why: "gmail" };
}

async function sendViaFormSubmit(subject, fields) {
  const body = Object.assign({ _subject: subject, _template: "table", _captcha: "false", _replyto: fields.email }, fields);
  const r = await fetch("https://formsubmit.co/ajax/" + encodeURIComponent(INBOX), {
    method: "POST",
    headers: {
      "Content-Type": "application/json", Accept: "application/json", Origin: SITE, Referer: SITE + "/contact.html",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
    },
    body: JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  return { ok: String(j.success) === "true", why: "formsubmit HTTP " + r.status + " " + String(j.message || "").slice(0, 160) };
}

// Resend (resend.com): free plan. Without your own domain it sends from
// onboarding@resend.dev, and only to the email address you signed up with,
// so sign up with the inbox address (wedoecom0@gmail.com).
async function sendViaResend(subject, fields) {
  const rows = Object.keys(fields).filter((k) => fields[k]).map((k) =>
    `<tr><td style="padding:8px 12px;border:1px solid #ddd;background:#f6f1ee;font-weight:600;vertical-align:top">${escHtml(LABELS[k] || k)}</td>` +
    `<td style="padding:8px 12px;border:1px solid #ddd;white-space:pre-wrap">${escHtml(fields[k])}</td></tr>`).join("");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.RESEND_FROM || "WeDo Ecom website <onboarding@resend.dev>",
      to: [INBOX],
      reply_to: fields.email || undefined,
      subject,
      text: Object.keys(fields).filter((k) => fields[k]).map((k) => (LABELS[k] || k) + ": " + fields[k]).join("\n"),
      html: `<p style="font-family:Arial,sans-serif">New message from the WeDo Ecom website. Press Reply to answer the sender.</p><table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">${rows}</table>`
    })
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok && !!j.id, why: "resend HTTP " + r.status + " " + String(j.message || j.name || "").slice(0, 160) };
}

async function sendEmail(subject, fields) {
  if (process.env.GMAIL_APP_PASSWORD) return sendViaGmail(subject, fields);
  if (process.env.RESEND_API_KEY) return sendViaResend(subject, fields);
  return sendViaFormSubmit(subject, fields);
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

  // Vercel BotID (only on Vercel; local runs skip it)
  if (process.env.VERCEL) {
    let v = null;
    try { v = await checkBotId({ advancedOptions: { headers: req.headers } }); }
    catch (e) { log("botid unavailable: " + e.message, kind); }
    // BotID flagged real visitors (phones, in-app browsers) too, so it no longer
    // blocks on its own: the CAPTCHA, honeypot, timing and rate limits below
    // still stop bots. Only a known crawler is turned away here.
    if (v && v.isBot) {
      log("botid flagged" + (v.isVerifiedBot ? " (verified bot " + (v.verifiedBotName || "?") + ")" : "") + ", continuing to captcha", kind);
      if (v.isVerifiedBot) return reply(res, 403, { error: "We couldn't confirm you're a real visitor. Please message us on WhatsApp." });
    }
  }
  const input = data.fields && typeof data.fields === "object" ? data.fields : {};

  // Hidden bot traps: drop quietly, never email.
  if (typeof data.hp === "string" && data.hp.length) { log("dropped: honeypot", kind); return reply(res, 200, SILENT_OK); }
  const elapsed = Number(data.elapsed);
  if (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) { log("dropped: too fast", kind); return reply(res, 200, SILENT_OK); }

  const { clean, errors } = validate(kind, input);
  if (Object.keys(errors).length) { log("rejected: invalid fields", kind); return reply(res, 400, { error: "Please check the highlighted fields.", fields: errors }); }

  // The inquiry form and the email popup need the CAPTCHA (unless Cloudflare Turnstile is on).
  if ((kind === "inquiry" || kind === "message") && !process.env.TURNSTILE_SECRET) {
    let why;
    try { why = captcha.check(data.captchaToken, String(data.captchaAnswer || "")); } catch (e) { why = "unavailable"; }
    if (why) {
      log("rejected: captcha " + why, kind);
      const msg = why === "expired" ? "The check expired. Please type the new numbers." : "Those numbers didn't match. Please try the new ones.";
      return reply(res, 400, { error: msg, fields: { captcha: msg }, newCaptcha: true });
    }
  }

  const who = (clean.email || clean.whatsapp || "").toLowerCase().replace(/\s+/g, "");
  if (who && limited("who:" + who, 3, 60 * 60 * 1000)) {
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
    // Genuine lead: report it to Meta (server copy) if the visitor allowed tracking.
    const ev = META_EVENT[kind];
    const consent = data.consent === true;
    if (ev && consent && meta.enabled()) {
      const t = await meta.sendEvent(req, {
        name: ev.name, id: data.eid, custom: ev.custom,
        sourceUrl: data.page, fbp: data.fbp, fbc: data.fbc
      }, { email: clean.email, phone: clean.whatsapp, name: clean.name });
      log("meta " + ev.name + ": " + (t.ok ? "sent" : t.why), kind);
    }
    return reply(res, 200, { ok: true, tracked: Boolean(ev && consent) });
  } catch (e) {
    log("error: email failed: " + e.message, kind);
    return reply(res, 502, { error: "Our inbox didn't accept the message." });
  }
};

// Exposed for tests only.
module.exports._test = { validate, looksSpammy, limited };
