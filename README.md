# BBQ Cleaning Service

A booking website for a barbecue cleaning service. Customers describe their barbecue, add photos and pick an arrival window. The owner reviews each request on a private admin page, and both sides are kept up to date by email.

![Home page](docs/home.png)

## Features

**For customers**
- Choose a service: a regular barbecue, a charcoal barbecue, a gasket replacement or an outdoor kitchen
- Send a written request, with up to 5 photos
- Pick a day and a two-hour arrival window, from those that are really open
- Read the site and get emails in English or Quebec French
- Get an email when the request arrives, and another when it is confirmed, declined, cancelled or changed

**For the owner**
- See new requests, upcoming appointments and past ones in one list
- Confirm, decline or cancel a booking, with an optional note to the customer
- Adjust the estimated length of a job after seeing the photos
- Search a contact list, and open a contact to see their address on a map, their requests and their photos
- Block days off
- See how many people visit the website, who is on it now, and how many go on to send a request

| Choosing an arrival window, in French | Reviewing requests |
| --- | --- |
| ![Calendar with arrival windows, in French](docs/calendar.png) | ![Admin page with a request and its photos](docs/admin.png) |

**A contact, with their address on a map and what they told us about their barbecue**

![Contact page with a map, the request and its photos](docs/contact.png)

## Tech stack

| Part | Tools |
| --- | --- |
| Website (`client`) | React, TypeScript, Vite, CSS Modules |
| Server (`server`) | Node.js, Express, Zod, Multer, Sharp, Nodemailer |
| Database | PostgreSQL, Drizzle |
| Local services | Docker Compose, Mailpit |

## How it works

**No double bookings.** A new booking holds its arrival window right away, even before the owner confirms it. PostgreSQL itself refuses overlapping windows through an [exclusion constraint](server/drizzle), so two customers who pick the same one at the same moment cannot both get it.

**Days that work.** The server goes through each day's jobs in order, using their estimated lengths and 30 minutes of travel in between. It only offers a window if the owner can reach every customer on time and finish by closing.

**Correct times all year.** Opening hours are worked out in Montreal time with the `Temporal` API, including on days when the clocks change.

**Two languages.** The site starts in the browser's language and remembers the customer's choice. The language is saved with each request, so later emails match it. The texts are in [`client/src/i18n`](client/src/i18n), and TypeScript reports any that are missing in French. The admin page is in English.

**Emails are not lost.** Each email is saved in the same database transaction as the change it describes, then sent in the background. Failed emails are tried again for about a day. See [`outbox.ts`](server/src/email/outbox.ts).

**Private photos.** Uploads are checked and re-encoded, which removes hidden details such as GPS location. Only the signed-in owner can open them.

**Customer map.** Opening a contact shows their address on an embedded Google map, which needs no account or key. The address is sent to Google only when the owner opens that contact.

**Anonymous visitor counts.** The website counts visits without cookies, IP addresses or outside services. Each browser tab makes up a random number that is gone once the tab closes, so the same person coming back later counts as a new visit. Known search engines and other bots are left out.

**Protection.** Passwords are hashed with scrypt, and sessions use HttpOnly cookies. Requests and sign-in attempts are limited, a hidden field catches spam programs, and a strict Content Security Policy covers every page. The only outside content it allows is the Google map.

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
| `npm run sample:add` | Adds sample customers and visits, only if there are no requests yet |
| `npm run sample:clear` | Removes the sample visits, and the sample customers with their bookings, photos and emails, and nothing else |
| `npm run mail:test` | Sends a test email |
| `npm run db:down` | Stops the database and the test inbox, and keeps the data |
