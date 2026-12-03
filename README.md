This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Email and environment configuration

Registration OTPs and certificate emails use the shared `sendEmail` service and
Bowizzy Mail's verified `POST /api/sendmail` API. Its request fields are `from`,
`to`, `subject`, and `html`; successful responses include `success: true` and a
`messageId`. SMTP credentials remain configured only in the Bowizzy Mail
deployment. The application does not need SMTP variables or an API-key header.

Set `EMAIL_FROM` to a sender address accepted by Bowizzy Mail. Its API forwards
the supplied `from` value to the SMTP provider, so this application variable is
still required. The API endpoint is centrally configured in
`server/config/application.js`; `MAIL_API_URL` is not required.

For Vercel, configure the application's existing `DATABASE_URL`, `JWT_SECRET`,
and `EMAIL_FROM` variables. Vercel supplies `VERCEL_ENV`, `VERCEL_URL`, and
`VERCEL_PROJECT_PRODUCTION_URL` automatically. Email links use the production
domain for production deployments, the deployment URL for previews, and
`http://localhost:${PORT || 3000}` during local development. No `APP_BASE_URL`
setting is required. `PORT` is optional and defaults to `3000`.

The MariaDB adapter uses a five-connection pool and allows up to 10 seconds to
establish a database connection. If sign-in reports that the pool could not
retrieve a connection, check that the database is running and reachable from
the app, and verify the host, port, credentials, TLS certificate, and any
provider IP allowlist in `DATABASE_URL`/the database settings. Increasing the
pool size does not fix a database that cannot be reached.

To use environment-managed administrator credentials, configure
`ADMIN_FULL_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env.local` or Vercel.
On successful login with those credentials, the application creates the
matching admin account or synchronizes that existing admin account's name and
password. An email already assigned to a non-admin account is not promoted.
Changing the configured email creates a new admin account; existing admin
accounts are left unchanged.

The `.env.local` file is ignored by Git. Do not commit credentials or add SMTP
settings to application environment files.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
