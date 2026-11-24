# Sallty

Self-hosted recurring Lightning payments to multiple recipients, using Nostr
Wallet Connect (NWC).

## Run with Docker Compose

1. Copy the environment template:

   ```bash
   cp .env.example .env
   ```

2. Set `POSTGRES_PASSWORD`, `JWT_SECRET`, and `DATA_ENCRYPTION_KEY` in `.env`.
   Use separate random values of at least 32 characters for the two secrets.
3. Start the app:

   ```bash
   docker compose up -d --build
   ```

Open Sallty at <http://localhost:8081> and the Inngest dashboard at
<http://localhost:8288>. Docker Compose starts PostgreSQL and applies pending
migrations. Database files persist in `./sallty-postgres`; do not delete that
directory unless you intend to remove the database.

## Telegram notifications

Set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, and a public HTTPS
`TELEGRAM_WEBHOOK_URL` in `.env`. For this deployment, the webhook URL is:

```text
https://sal.notoshi.win/api/telegram/webhook
```

The app registers the webhook when a signed-in user requests a Telegram
connection link. To register it manually after deployment or a URL change, run
once:

```bash
docker compose run --rm app node scripts/telegram-webhook.js
```

Then go to **Settings → Notifications → Connect Telegram** and tap **Start** in
the bot chat. Do not run `npm run telegram:poll` while the webhook is active.

## Admin

`ADMIN_PUBKEY` is optional. Set it to the admin's 64-character hexadecimal
Nostr public key; the account receives the admin role after a successful login.
The read-only Admin page is at `/admin`.

## Useful commands

```bash
docker compose ps
docker compose logs -f app
npm test
npm run type-check
```

## License

MIT
