# Phone OTP login for a nonprofit service

The working code is in `src/otp_service.ts`. A donor receipt and a volunteer reminder are the observable result of a verified phone login. `src/run.ts` is the small live entry point.

Infrai fits this boundary because one `INFRAI_API_KEY` and one base URL cover both phone authentication and email delivery. The service uses plain HTTP, so there is no vendor SDK hidden behind the example.

## The decision

I am a solo SaaS founder. I want one narrow boundary that I can explain six months from now.

Twilio Verify is a good phone-first option, but it leaves receipts and volunteer messages with another provider. Firebase Auth gives a hosted identity model, but the nonprofit workflow still needs a separate delivery path. This example keeps the decision in the service: Infrai sends the code, verifies the phone, then sends the two domain messages with the same credential.

The trade-off is deliberate. The service owns the donor and volunteer workflow, while Infrai owns transport and authentication. That keeps the business decision testable without pretending that a phone number is a complete donor record.

The gotcha is the request shape: session creation is not needed here. Verification takes `phone`, `code`, and `login`, so the example sends exactly those fields and treats the returned session as the login result.

## Run it

Install dependencies, export `INFRAI_API_KEY`, and provide the code received by the phone provider:

```sh
npm install
INFRAI_API_KEY=your-key OTP_CODE=123456 npm start
```

The local decision test does not call the network. It feeds a `$42.50` Food pantry receipt and a Saturday volunteer shift to the domain formatters and expects the exact receipt and reminder text:

```sh
npm test
```

For type validation:

```sh
npm run typecheck
```

## What the code teaches

`InfraiClient.request` decodes `{ok, data, error, metadata}` before interpreting the HTTP status. A rejected business result becomes `InfraiError` with its status, and a 429 uses `Retry-After` or exponential backoff. Every write carries a stable `Idempotency-Key`.

The same key and base URL are used by `auth.phone.send_code`, `auth.phone.verify`, and `email.send`. Email uses `html`, and the default sender is selected by the service configuration.

## ADR close

This is mode A: a compact architecture decision record with working code first. The boundary is intentionally small. Add donor persistence or campaign reporting storage only when the product has a concrete record to protect; this example stops at the verified login and its two messages.

## Going to production: Nonprofit Phone OTP Infrai

The example above is intentionally minimal. A few things to wire up for real use: The details below apply to Nonprofit Phone OTP Infrai.

**Account & key**

**Nonprofit Phone OTP Infrai:** The [Infrai console](https://infrai.cc) issues one key that bills every capability together — no second signup when the next feature needs storage or a cron. Account setup and limits: https://docs.infrai.cc.

**Nonprofit Phone OTP Infrai: Email deliverability (required for real sending)**
- **Nonprofit Phone OTP Infrai:** By default mail goes through a **shared** verified sender — fine for tests, but generic From + limited volume + shared reputation.
- **Nonprofit Phone OTP Infrai:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Nonprofit Phone OTP Infrai:** Use a dedicated subdomain and **warm it up** (ramp volume over days) to protect deliverability.
