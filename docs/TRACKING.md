# Meta Pixel + Conversions API

## What is tracked
| Event | When it fires | Browser Pixel | Server (Conversions API) |
|---|---|---|---|
| PageView | every page load | yes | no |
| ViewContent | Services, Case studies, a case study, Gallery | yes | no |
| Contact | WhatsApp link click | yes | no |
| Contact | "Email us" message accepted by the server | yes, same event ID | yes |
| Lead | Project inquiry form accepted | yes, same event ID | yes |
| Lead | Strategy call request accepted | yes, same event ID | yes |

CompleteRegistration is not used: the site has no accounts or sign-ups.
Form events are only sent after `api/lead.js` passes every spam/bot check and emails the lead, so bots never become "Leads" in Ads Manager.
Browser and server copies share `event_id`, so Meta keeps one (deduplication).

## Consent
`/api/track-config` reads the visitor's country (Vercel header).
- EU/EEA, UK, Switzerland: nothing loads until the visitor clicks Allow.
- Everyone else: tracking runs, with a small notice and a "Turn off" button.
- The choice is saved in the browser (`localStorage: wedo-consent`), changeable from "Cookie settings" in the footer.
- The server only sends Conversions API events when the browser says consent is given.

## Set up (Vercel > Project > Settings > Environment Variables)
| Name | Value | Secret? |
|---|---|---|
| META_PIXEL_ID | Dataset/Pixel ID from Events Manager | no |
| META_CAPI_TOKEN | Events Manager > dataset > Settings > Conversions API > Generate access token | YES, type it in Vercel yourself |
| META_TEST_EVENT_CODE | Events Manager > Test events code (remove after testing) | no |
| META_API_VERSION | optional, default v25.0 | no |

After saving, redeploy. With no META_PIXEL_ID, nothing loads at all.

## Test
1. Events Manager > your dataset > Test events. Copy the test code into META_TEST_EVENT_CODE, redeploy.
2. Open the site with Meta Pixel Helper (Chrome extension). Expect PageView; ViewContent on Services.
3. Click a WhatsApp button: Contact.
4. Send ONE real inquiry yourself: Lead from Browser and Server, marked "Deduplicated".
5. Remove META_TEST_EVENT_CODE and redeploy.
