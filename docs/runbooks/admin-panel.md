# Admin panel runbook

The admin panel lives at `https://app.taybah-app.com/admin`. It has one admin, two-step login and the «What's new» page. The decision and its reasons are in `docs/adr/0103-admin-panel-and-announcements.md`.

## (a) Railway variables

Set these on the API service in Railway (Variables) before the first sign-in. Never put their values in the repo.

| Variable | Value |
| --- | --- |
| `ADMIN_EMAILS` | The admin's email. Comma-separate several. Only these emails can open the panel |
| `R2_ACCESS_KEY_ID` | The R2 API token's access key ID. Use a token scoped to the `quran` bucket |
| `R2_SECRET` | The same token's secret access key |
| `R2_ACCOUNT_ID` | The Cloudflare account ID. The upload endpoint is `https://<account>.r2.cloudflarestorage.com` |
| `SESSION_SECURE_COOKIE` | `true`. The session cookie is then only sent over HTTPS |

The panel uses the R2 variables only to upload announcement images under `announcements/` in bucket `quran`. The images are served from `https://audio.taybah-app.com/announcements/…`.

## (b) Create the admin, or reset a lost password or authenticator

1. Open an **interactive** shell in the API container:

   ```bash
   railway ssh
   ```

   Don't use the one-line form `railway ssh -- php artisan …`. In the interactive shell the password prompt hides what you type. In the one-liner it may not.

2. In that shell, run:

   ```bash
   php artisan taybah:admin <email>
   ```

   Enter a password of at least 12 characters at the `Password` prompt. The command does one of two things:
   - creates the account;
   - or, if the account exists, sets the new password and clears two-step login. This is how you recover from a lost authenticator.

   If it warns that the email is not in `ADMIN_EMAILS`, add the email to that variable first.

3. Sign in **right away** at `https://app.taybah-app.com/admin`. Until two-step login is set up, anyone with the password can enrol their own authenticator, so don't leave that gap open:
   - The first sign-in sends you to the two-step setup page.
   - Scan the QR code with an authenticator app and enter its 6-digit code.
   - Save the recovery codes somewhere safe, outside the repo.

## (c) Checks

```bash
curl -sI https://app.taybah-app.com/admin/login | grep -i x-robots-tag              # noindex
curl -si https://app.taybah-app.com/api/v1/announcements/current | head -1          # 204 when nothing is live
```

Asset URLs follow each request's scheme and host through Railway's proxy, so the logo and font load over `https://`.

## (d) Times

The panel's start and end times are in UTC (the form says so). Riyadh time is UTC+3.
