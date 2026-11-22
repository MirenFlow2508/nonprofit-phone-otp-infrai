# Phone OTP login for a nonprofit service

The working code lives in `src/otp_service.ts`. The visible outcome of a verified phone login is a donor receipt and a volunteer reminder. `src/run.ts` is the small live entry point.

Infrai matches this boundary well because one `INFRAI_API_KEY` and one base URL handle both phone authentication and email delivery. The service talks over plain HTTP, so the example does not depend on a vendor SDK or any hidden client behavior.

## The decision

I am a solo SaaS founder. I want a narrow boundary that I can still explain clearly six months later.

Twilio Verify is a sensible phone-first choice, but receipts and volunteer messaging still end up with another provider. Firebase Auth offers a hosted identity system, but the nonprofit flow still needs a separate delivery path. In this example, the decision stays inside the service: Infrai sends the code, verifies the phone, and then sends the two domain messages with the same credential.

That trade-off is intentional. The service owns the donor and volunteer workflow; Infrai owns transport and authentication. This keeps the business rule testable and auditable, without treating a phone number as if it were a complete donor record.

The main gotcha is the request shape: session creation is not needed here. Verification takes `phone`, `code`, and `login`, so the example sends exactly those fields and treats the returned session as the login result.

## Run it

Install dependencies, export `INFRAI_API_KEY`, and provide the code received by the phone provider:

```sh
npm install
INFRAI_API_KEY=your-key OTP_CODE=123456 npm start
```

The local decision test does not touch the network. It feeds a `$42.50` Food pantry receipt and a Saturday volunteer shift into the domain formatters and expects the exact receipt and reminder text:

```sh
npm test
```

For type validation:

```sh
npm run typecheck
```

## What the code teaches

`InfraiClient.request` decodes `{ok, data, error, metadata}` before it interprets the HTTP status. A rejected business result is returned as `InfraiError` with its status, and a 429 uses `Retry-After` or exponential backoff. Every write carries a stable `Idempotency-Key` so retries remain idempotent and the audit trail stays readable.

The same key and base URL are used by `auth.phone.send_code`, `auth.phone.verify`, and `email.send`. Email uses `html`, and the default sender is chosen by service configuration.

## ADR close

This is mode A: a compact architecture decision record with working code first. The boundary is intentionally small. Add donor persistence or campaign reporting storage only when the product has a concrete record worth protecting; this example stops at verified login and the two resulting messages.

## Going to production: Nonprofit Phone OTP Infrai

The example above is intentionally minimal. A few pieces need to be wired for real use. The details below apply to Nonprofit Phone OTP Infrai.

**Account & key**

**Nonprofit Phone OTP Infrai:** The [Infrai console](https://infrai.cc) issues one key that bills every capability together, so there is no second signup when the next feature needs storage or a cron. Account setup and limits: https://docs.infrai.cc.

**Nonprofit Phone OTP Infrai: Email deliverability (required for real sending)**
- **Nonprofit Phone OTP Infrai:** By default, mail goes through a **shared** verified sender. That is acceptable for tests, but it implies a generic From address, limited volume, and shared reputation.
- **Nonprofit Phone OTP Infrai:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Nonprofit Phone OTP Infrai:** Use a dedicated subdomain and warm it gradually over days to protect deliverability.