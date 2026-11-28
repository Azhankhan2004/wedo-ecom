/* WeDo Ecom: self-hosted CAPTCHA (no Google, no third party, no pop-ups).
 *
 * The server draws 5 random digits as distorted lines (paths, not text, so a
 * bot can't just read them from the page), and signs the answer with a secret.
 * The browser never learns the answer. Each CAPTCHA works once and expires
 * after 10 minutes.
 *
 * Needs the CAPTCHA_SECRET environment variable in Vercel.
 */
const crypto = require("crypto");

const TTL_MS = 10 * 60 * 1000;
const used = new Map(); // nonce -> expiry, so each CAPTCHA works only once

// A small line font for the digits 0-9 on a 10 x 16 grid.
const GLYPHS = {
  0: [[[2, 1], [8, 1], [9.5, 4], [9.5, 12], [8, 15], [2, 15], [0.5, 12], [0.5, 4], [2, 1]], [[8, 3], [2, 13]]],
  1: [[[2.5, 4], [5.5, 1], [5.5, 15]], [[2, 15], [9, 15]]],
  2: [[[1, 4], [3, 1], [7, 1], [9, 3], [9, 6], [1, 15], [9.5, 15]]],
  3: [[[1, 1], [9, 1], [4.5, 7], [7.5, 7], [9.5, 10], [9.5, 13], [7.5, 15], [1, 15]]],
  4: [[[7, 15], [7, 1], [0.5, 10.5], [9.5, 10.5]]],
  5: [[[9, 1], [1.5, 1], [1, 7], [7, 7], [9.5, 9.5], [9.5, 13], [7.5, 15], [1, 15]]],
  6: [[[8.5, 1], [3.5, 1], [1, 4.5], [1, 13], [3, 15], [7.5, 15], [9.5, 13], [9.5, 9.5], [7.5, 7.5], [1, 8.5]]],
  7: [[[0.5, 1], [9.5, 1], [4, 15]], [[3, 8], [8, 8]]],
  8: [[[3, 1], [7, 1], [9, 3], [9, 5.5], [7, 7.5], [3, 7.5], [1, 9.5], [1, 13], [3, 15], [7, 15], [9, 13], [9, 9.5], [7, 7.5], [3, 7.5], [1, 5.5], [1, 3], [3, 1]]],
  9: [[[9.5, 8], [3, 8], [1, 6], [1, 3], [3, 1], [7, 1], [9.5, 3], [9.5, 12], [7, 15], [1.5, 15]]]
};

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function secret() {
  const s = process.env.CAPTCHA_SECRET;
  if (!s || s.length < 16) throw new Error("CAPTCHA_SECRET is not set");
  return s;
}
function sign(answer, exp, nonce) {
  return crypto.createHmac("sha256", secret()).update(answer + "." + exp + "." + nonce).digest("hex");
}

function drawSvg(digits) {
  const W = 230, H = 76;
  const inks = ["#FBF8F4", "#E5DDDB", "#D2C7C6"];
  let out = "";
  // background noise curves
  for (let i = 0; i < 5; i++) {
    out += `<path d="M${rnd(-10, 40).toFixed(1)} ${rnd(5, 70).toFixed(1)} C ${rnd(40, 100).toFixed(1)} ${rnd(-20, 90).toFixed(1)}, ${rnd(120, 190).toFixed(1)} ${rnd(-20, 90).toFixed(1)}, ${rnd(200, 240).toFixed(1)} ${rnd(5, 70).toFixed(1)}" fill="none" stroke="${pick(["#5E3C43", "#8C6F73", "#4F2A32"])}" stroke-width="${rnd(1, 2.4).toFixed(1)}"/>`;
  }
  for (let i = 0; i < 40; i++) {
    out += `<circle cx="${rnd(0, W).toFixed(1)}" cy="${rnd(0, H).toFixed(1)}" r="${rnd(0.6, 1.8).toFixed(1)}" fill="#8C6F73" opacity="${rnd(0.3, 0.8).toFixed(2)}"/>`;
  }
  // digits as jittered, rotated strokes
  digits.split("").forEach((d, i) => {
    const s = rnd(2.6, 3.2), x = 18 + i * 41 + rnd(-4, 4), y = 10 + rnd(-4, 6), rot = rnd(-22, 22).toFixed(1);
    const cx = x + 5 * s, cy = y + 8 * s;
    const paths = GLYPHS[d].map((line) => "M" + line.map(([px, py]) =>
      (x + (px + rnd(-0.45, 0.45)) * s).toFixed(1) + " " + (y + (py + rnd(-0.45, 0.45)) * s).toFixed(1)).join(" L")).join(" ");
    out += `<path d="${paths}" transform="rotate(${rot} ${cx.toFixed(1)} ${cy.toFixed(1)})" fill="none" stroke="${pick(inks)}" stroke-width="${rnd(3, 4.2).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  });
  // one strike line over the digits
  out += `<path d="M5 ${rnd(25, 50).toFixed(1)} Q ${rnd(80, 150).toFixed(1)} ${rnd(0, 76).toFixed(1)} 225 ${rnd(25, 50).toFixed(1)}" fill="none" stroke="#D2C7C6" stroke-width="1.6" opacity=".8"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" rx="10" fill="#271318"/>${out}</svg>`;
}

function create() {
  let digits = "";
  for (let i = 0; i < 5; i++) digits += crypto.randomInt(0, 10);
  const exp = Date.now() + TTL_MS;
  const nonce = crypto.randomBytes(12).toString("hex");
  const token = exp + "." + nonce + "." + sign(digits, exp, nonce);
  const image = "data:image/svg+xml;base64," + Buffer.from(drawSvg(digits)).toString("base64");
  return { token, image };
}

// Returns "" when correct, otherwise a short reason.
function check(token, answer) {
  if (typeof token !== "string" || typeof answer !== "string") return "missing";
  const parts = token.split(".");
  if (parts.length !== 3) return "invalid";
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return "expired";
  if (!/^[a-f0-9]{24}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(sig)) return "invalid";
  const now = Date.now();
  for (const [n, e] of used) if (e < now) used.delete(n);
  if (used.has(nonce)) return "used";
  used.set(nonce, exp); // one attempt per CAPTCHA, right or wrong
  const clean = answer.replace(/\s+/g, "");
  if (!/^\d{5}$/.test(clean)) return "wrong";
  const want = Buffer.from(sign(clean, exp, nonce), "hex");
  const got = Buffer.from(sig, "hex");
  return want.length === got.length && crypto.timingSafeEqual(want, got) ? "" : "wrong";
}

module.exports = { create, check };
