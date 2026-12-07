# Production setup on Vercel: environment variables

kisaanmela.com is the `web-frontend` app deployed on Vercel (region `bom1`). Its API routes
(`web-frontend/src/app/api`) talk to MongoDB Atlas directly, so sign-in, events, marketplace and
news all depend on the settings below.

**Where to add them:** Vercel → the project that serves kisaanmela.com
(`animalmela-monorepo-web-frontend`) → **Settings → Environment Variables**. Tick **Production**
(and Preview if preview deploys should work too). New values only apply to new deployments:
after changing them, go to **Deployments → ⋯ → Redeploy**.

Never commit real values. The examples in `web-frontend/.env.example` and
`web-frontend/.env.auth.example` are placeholders.

---

## 1. Required for the site to work

| Variable | What it does | Value |
|---|---|---|
| `MONGODB_URI` | Database for everything (users, OTP codes, events, listings, news). On Vercel, every request that needs the database fails with *"Missing MONGODB_URI or DATABASE_URL"* in the logs until it is set. | `mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/kisaanmela?retryWrites=true&w=majority` |
| `JWT_SECRET` | Signs session tokens. Also hashes OTP codes when `OTP_PEPPER` is not set. Without it, OTP sign-in fails with a 500 and password sign-in with 503 `JWT_NOT_CONFIGURED`. | Long random string: `openssl rand -hex 32` |

`DATABASE_URL` is accepted instead of `MONGODB_URI`, but only if it starts with `mongodb`.

### MongoDB Atlas must allow Vercel

Setting `MONGODB_URI` is not enough. Atlas only accepts connections from addresses on its access
list, and Vercel has no fixed outgoing IPs.

1. <https://cloud.mongodb.com> → your project → **Security → Network Access → Add IP Address**.
2. Add `0.0.0.0/0` (allow access from anywhere), or connect the project through the Vercel ↔ MongoDB
   Atlas integration.
3. With `0.0.0.0/0`, the database user's password is the only protection: make it long and random,
   and give that user access to this database only.

If this is missing, `/api/health` shows `"db": { "ok": false }` with *"Could not connect to any
servers in your MongoDB Atlas cluster…"*, and sign-in returns 503 `DATABASE_UNAVAILABLE`.

---

## 2. Sign-in with a one-time code

### Mobile (SMS): set one provider

The app uses `OTP_SMS_PROVIDER` if set (`fast2sms`, `msg91` or `twilio`), otherwise the first one in
this order whose keys are present. In production there is no fallback: with no provider, mobile
sign-in fails with *"We could not send the code right now"* (502 `OTP_DELIVERY_FAILED`).

| Provider | Variables |
|---|---|
| Fast2SMS | `FAST2SMS_API_KEY` (older name `SMS_SERVICE_AUTHORIZATION_KEY` also works) |
| MSG91 | `MSG91_AUTH_KEY` (or `MSG91_API_KEY`) and `MSG91_OTP_TEMPLATE_ID` (or `MSG91_TEMPLATE_ID`) |
| Twilio | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` (all three) |

Sending SMS to Indian numbers needs DLT registration. Fast2SMS's OTP route and MSG91 OTP templates
use pre-approved templates; with Twilio you register your own sender and template.

### Email: SMTP

Without `SMTP_HOST`, email sign-in fails in production (502 `OTP_DELIVERY_FAILED`).

| Variable | Example |
|---|---|
| `SMTP_HOST` | `smtp.gmail.com`, `smtp.zoho.in`, `email-smtp.ap-south-1.amazonaws.com` (Amazon SES), `smtp.sendgrid.net` |
| `SMTP_PORT` | `587` (STARTTLS) or `465` (TLS). Default `587` |
| `SMTP_USER` | SMTP username (Gmail: the address; SendGrid: `apikey`) |
| `SMTP_PASS` | SMTP password. Gmail needs an [app password](https://myaccount.google.com/apppasswords), not the account password |
| `SMTP_FROM` | `KisaanMela <no-reply@kisaanmela.com>`. Must be an address the SMTP account may send as. `FROM_EMAIL` also works |

### Optional sign-in settings

| Variable | Default | Purpose |
|---|---|---|
| `OTP_PEPPER` | `JWT_SECRET` | Separate secret for hashing OTP codes. Changing it invalidates codes already sent |
| `JWT_REFRESH_SECRET` | `JWT_SECRET` + suffix | Separate secret for "keep me signed in" tokens. Changing it signs everyone out |
| `JWT_ACCESS_SECRET` | `JWT_SECRET` | Separate secret for access tokens |
| `JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` / `JWT_EXPIRES_IN` | `15m` / `7d` / `24h` | Token lifetimes |
| `OTP_RATE_LIMIT_PER_HOUR` | `5` | Codes per mobile/email per hour |
| `OTP_IP_RATE_LIMIT_PER_HOUR` | `30` | Codes per IP address per hour |
| `LOGIN_RATE_LIMIT_PER_HOUR` / `LOGIN_IP_RATE_LIMIT_PER_HOUR` | `10` / `50` | Password sign-in attempts per account / per IP |

---

## 3. Other features (optional)

Each feature below is off or limited until its keys are set. The rest of the site works without them.

| Variable | Feature |
|---|---|
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Online payments. Use live keys in Production, test keys in Preview |
| `UPI_ID` | UPI ID shown for UPI payments (default `kisaanmela@paytm`) |
| `ANTHROPIC_API_KEY` | AI livestock assistant ("PashuGyan") on the livestock marketplace |
| `OPENWEATHER_API_KEY` | Weather widget |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Mela map. Public (sent to browsers): restrict it to kisaanmela.com in Google Cloud |
| `NEXT_PUBLIC_BASE_URL` | Site URL used to build absolute links, e.g. `https://www.kisaanmela.com` |
| `CMS_WEBHOOK_SECRET` | Shared secret for `/api/cms/webhook` (returns 503 until set) |

`NEXT_PUBLIC_*` values are built into the browser code: change them, then redeploy.

---

## 4. Must NOT be set in Production

These are for local development and testing. Leave them unset on Vercel Production.

| Variable | Why |
|---|---|
| `EXPOSE_OTP_IN_API` | Returns the code in the API response (ignored in production builds, but don't set it) |
| `ALLOW_DEMO_LOGIN` | Demo sign-in without a database (ignored in production builds) |
| `ALLOW_SEED_ENDPOINT` | `true` turns on the marketplace seed endpoint in production, letting an admin load mock listings into the live database |
| `MONGODB_URI=demo-mode` | Skips the database entirely |

---

## 5. Check it works

1. Redeploy, then open <https://www.kisaanmela.com/api/health>. Expect HTTP 200 and
   `"db": { "ok": true }`.
2. Try mobile and email sign-in. What the error means:

| Response | Missing |
|---|---|
| 503 `DATABASE_UNAVAILABLE` – *"cannot reach the database"* | Atlas Network Access (section 1), or a wrong `MONGODB_URI` |
| 500 *"Something went wrong"* on OTP sign-in, or 503 `JWT_NOT_CONFIGURED` on password sign-in | `JWT_SECRET`. Vercel → **Logs** shows *"OTP_PEPPER (or JWT_SECRET) must be set"* or *"JWT_SECRET … is not set"* |
| 502 `OTP_DELIVERY_FAILED` – *"We could not send the code right now"* | SMS provider keys (mobile) or SMTP settings (email), or the provider rejected the request. Vercel → **Logs** shows which (`[otp] SMS via … failed` / `[otp] email send failed`) |
| 429 `RATE_LIMITED` | Working as intended: too many codes requested; wait or raise the limits |
