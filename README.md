# Montreal BBQ Cleaning Service

Website where customers send a cleaning request, upload photos of their BBQ, and book an appointment.

**Stack:** React, TypeScript, Vite and CSS Modules (`client`), Express, PostgreSQL and Drizzle (`server`).

## Development

Requires Node.js 26 or newer and Docker. Copy `.env.example` to `.env` and set a password first.

    npm install
    npm run db:up      # start PostgreSQL (port 5433) and the test inbox (http://127.0.0.1:8025)
    npm run db:migrate # create or update the tables
    npm run dev        # site at http://127.0.0.1:5173, API on port 3000
    npm run admin:password # choose the password for /admin
    npm run mail:test  # send a test email to OWNER_EMAIL
    npm test           # recreates separate *_test databases
    npm run typecheck
    npm run build
