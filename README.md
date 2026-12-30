# BBQ Cleaning Service

A booking website for a barbecue cleaning service. Customers describe their barbecue, add photos and pick an open time. The owner reviews each request on a private admin page, and both sides are kept up to date by email.

![Home page](docs/home.png)

## Features

**For customers**
- Choose a service: a regular barbecue, a charcoal barbecue, a gasket replacement or an outdoor kitchen
- Send a written request, with up to 5 photos
- Pick from times that are really open, based on how long the job should take
- Read the site and get emails in English or Quebec French
- Get an email when the request arrives, and another when it is confirmed, declined, cancelled or changed

**For the owner**
- See new requests, upcoming appointments and past ones in one list
- Confirm, decline or cancel a booking, with an optional note to the customer
- Change how long a cleaning takes after seeing the photos
- Block days off

| Choosing a time, in French | Reviewing requests |
| --- | --- |
| ![Calendar with open times, in French](docs/calendar.png) | ![Admin page with a request and its photos](docs/admin.png) |

## Tech stack

| Part | Tools |
| --- | --- |
| Website (`client`) | React, TypeScript, Vite, CSS Modules |
| Server (`server`) | Node.js, Express, Zod, Multer, Sharp, Nodemailer |
| Database | PostgreSQL, Drizzle |
| Local services | Docker Compose, Mailpit |

## How it works

**No double bookings.** A new booking holds its time right away, even before the owner confirms it. PostgreSQL itself refuses overlapping appointments through an [exclusion constraint](server/drizzle), so two customers who send the same time at the same moment cannot both get it. Customers pick an arrival window rather than an exact time, and each window takes one customer. The server also goes through the day in order, with 30 minutes of travel between jobs, and closes a window when the job before it could make the owner late.

**Correct times all year.** Opening hours are worked out in Montreal time with the `Temporal` API, including on days when the clocks change.

**Two languages.** The site starts in the browser's language and remembers the customer's choice. The language is saved with each request, so later emails match it. The texts are in [`client/src/i18n`](client/src/i18n), and TypeScript reports any that are missing in French. The admin page is in English.

**Emails are not lost.** Each email is saved in the same database transaction as the change it describes, then sent in the background. Failed emails are tried again for about a day. See [`outbox.ts`](server/src/email/outbox.ts).

**Private photos.** Uploads are checked and re-encoded, which removes hidden details such as GPS location. Only the signed-in owner can open them.

**Protection.** Passwords are hashed with scrypt, and sessions use HttpOnly cookies. Requests and sign-in attempts are limited, a hidden field catches spam programs, and a strict Content Security Policy covers every page.

## Run it locally

You need [Node.js](https://nodejs.org) 26 or newer and [Docker](https://docs.docker.com/get-docker/).

1. Install the packages and create your settings file:

   ```sh
   npm install
   cp .env.example .env
   ```

2. In `.env`, replace `change-me` with one password of your own in all three places. Use only letters and numbers, since it is part of a web address.

3. Start the database and the test inbox, create the tables, and choose a password for the admin page:

   ```sh
   npm run db:up
   npm run db:migrate
   npm run admin:password
   ```

4. Add sample customers if you like, then start the site:

   ```sh
   npm run sample:add
   npm run dev
   ```

| Page | Address |
| --- | --- |
| Website | http://127.0.0.1:5173 |
| Admin page | http://127.0.0.1:5173/admin |
| Test inbox, which catches every email | http://127.0.0.1:8025 |

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the website and the server |
| `npm test` | Runs the server tests against separate test databases |
| `npm run typecheck` | Checks the types |
| `npm run build` | Builds the website into `client/dist` |
| `npm run sample:add` | Adds sample customers, only if there are no requests yet |
| `npm run sample:clear` | Removes the sample customers with their bookings, photos and emails, and nothing else |
| `npm run mail:test` | Sends a test email |
| `npm run db:down` | Stops the database and the test inbox, and keeps the data |
