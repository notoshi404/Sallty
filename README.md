# ⚡ Sallty

Schedule recurring Lightning payments to multiple recipients, powered by **Nostr Wallet Connect (NWC)**.

## Features

- 🔐 **Nostr Login** — Sign in with your Nostr key (NIP-07 browser extension)
- 👛 **NWC Wallet** — Connect any NWC-compatible Lightning wallet
- 👥 **Multi-Recipient** — Pay multiple addresses in a single schedule
- 🔄 **Flexible Scheduling** — Interval-based or Cron expressions
- 📊 **Analytics Dashboard** — Track payments, success rates, and spending
- 📧 **Email Notifications** — Get notified when payments succeed or fail
- 📤 **Export** — Download payment history as CSV/JSON
- 🌙 **Dark/Light Mode** — Toggle theme to your preference

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) |
| Database | SQLite + Prisma ORM |
| Background Jobs | Inngest |
| Auth | Nostr NIP-07 + JWT |
| Wallet | Nostr Wallet Connect (NWC) via Alby SDK |
| Styling | Tailwind CSS + DaisyUI |
| Icons | Lucide React |
| Email | Nodemailer |

## Quick Start

### Prerequisites

- Node.js 18+
- npm or yarn

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and set the required secrets:

```env
# Required (generate random strings, min 32 chars)
JWT_SECRET="your-random-jwt-secret-here"
DATA_ENCRYPTION_KEY="your-random-encryption-key-here"

# Database
DATABASE_URL="postgresql://sallty:sallty@localhost:5432/sallty?schema=public"

# Inngest (use "local" for development)
INNGEST_EVENT_KEY="local"
INNGEST_SIGNING_KEY="local"
INNGEST_SERVE_HOST="http://localhost:8081"
```

### 3. Initialize database

```bash
npx prisma generate
npx prisma db push
```

### 4. Start development servers

```bash
# Terminal 1: Next.js dev server
npm run dev

# Terminal 2: Inngest dev server (background jobs)
npm run inngest:dev
```

Open [http://localhost:8081](http://localhost:8081) to access Sallty.

### Run with Docker Compose

The Compose stack includes both the Sallty app and a local Inngest dev server:

```bash
docker compose up --build
```

Open [http://localhost:8081](http://localhost:8081) for Sallty and
[http://localhost:8288](http://localhost:8288) for the Inngest dev dashboard.

## Cron Expression Guide

Sallty supports standard 5-field cron expressions for advanced scheduling:

```
┌───────── minute (0-59)
│ ┌─────── hour (0-23)
│ │ ┌───── day of month (1-31)
│ │ │ ┌─── month (1-12)
│ │ │ │ ┌─ day of week (0-6, Sun=0)
│ │ │ │ │
* * * * *
```

| Expression | Description |
|---|---|
| `0 9 * * *` | Daily at 09:00 |
| `0 0 1 * *` | 1st of every month at midnight |
| `0 10 * * 1` | Every Monday at 10:00 |
| `0 */6 * * *` | Every 6 hours |
| `0 0 1,15 * *` | 1st and 15th of each month |

## Email Notifications (Optional)

To enable email notifications when payments succeed or fail:

```env
EMAIL_SERVER_HOST="smtp.example.com"
EMAIL_SERVER_PORT="587"
EMAIL_SERVER_USER="your-user"
EMAIL_SERVER_PASSWORD="your-password"
EMAIL_FROM="noreply@yourdomain.com"
```

For local development, use [MailHog](https://github.com/mailhog/MailHog):

```env
EMAIL_SERVER_HOST="localhost"
EMAIL_SERVER_PORT="1025"
```

Then open `http://localhost:8025` to view sent emails.

## Project Structure

```
Sallty/
├── app/
│   ├── (authenticated)/       # Protected routes
│   │   ├── dashboard/         # Payment dashboard & analytics
│   │   ├── create/            # New payment form
│   │   ├── settings/          # Wallet & notification settings
│   │   └── subscriptions/     # Payment plan details
│   ├── api/                   # API routes
│   │   ├── auth/              # Login/logout/challenge
│   │   ├── subscriptions/     # CRUD for payment plans
│   │   ├── user/              # Profile & preferences
│   │   ├── export/            # CSV/JSON export
│   │   └── inngest/           # Inngest webhook
│   └── components/            # Shared UI components
├── inngest/                   # Background job functions
├── lib/                       # Utilities & helpers
├── prisma/                    # Database schema & migrations
└── public/                    # Static assets
```

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js dev server (port 8081) |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run inngest:dev` | Start Inngest dev server |
| `npm run db:generate` | Regenerate Prisma client |
| `npm run db:push` | Push schema changes to database |
| `npm run db:migrate` | Run database migrations |
| `npm run db:studio` | Open Prisma Studio (DB GUI) |

## License

MIT
