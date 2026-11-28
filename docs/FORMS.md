# Form protection and email

All website forms (the contact form and the "Book a free strategy call" popup)
send to `/api/lead` (`api/lead.js`, a Vercel serverless function). Only
submissions that pass every check are emailed to the inbox.

## What blocks bots

| Layer | Where | What it does |
|---|---|---|
| Honeypot field | browser + server | A hidden field people never see. Filled in = bot, dropped silently. |
| Time on form | browser + server | Sent less than 3 seconds after the form appeared = bot, dropped silently. |
| Origin check | server | Only this website can post. |
| Rate limits | server | 5 messages per 10 minutes and 20 per day per connection; 3 per hour per email address. |
| Validation | server | Required fields, lengths, email and link format. Errors show next to the field. |
| Spam rules | server | Too many links, spam words, HTML, links in the name, gibberish. Dropped silently. |
| CAPTCHA (inquiry form) | browser + server | Visitors type 5 numbers from a distorted picture drawn on our own server. No Google or Cloudflare account needed. Each picture works once and expires after 10 minutes. |
| Cloudflare Turnstile | browser + server | Human check. Most visitors never see it. On once the keys are added (below). |

Dropped bot submissions get a normal "sent" message so bots learn nothing,
and **no email is sent**.

## Settings (Vercel > wedo-ecom > Settings > Environment Variables)

- `FORM_INBOX`: where leads go. Default `wedoecom0@gmail.com`.
- `CAPTCHA_SECRET`: signs the CAPTCHA. Already set; keep it private.
- `TURNSTILE_SECRET`: Cloudflare Turnstile **Secret key**. When set, Turnstile replaces the number CAPTCHA.

## Turning on Cloudflare Turnstile (free)

1. dash.cloudflare.com > Turnstile > Add widget. Name: WeDo Ecom forms.
   Hostname: `wedo-ecom.vercel.app`. Widget mode: Managed.
2. Copy the **Site key** into `assets/js/config.js` as `turnstileSiteKey`.
3. Add the **Secret key** in Vercel as `TURNSTILE_SECRET`, then redeploy.

## No pop-ups

The forms never open windows, email apps or other sites by themselves. If sending fails,
the visitor sees a message with buttons they can choose to click.
