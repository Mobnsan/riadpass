# RiadPass

Online guest check-in for riads and guest houses in Morocco. Guests fill in the official individual guest form (fiche de police) on their own phone, scan their passport or CNIE to pre-fill it, and sign on screen. Reception checks each form against the real document and confirms it.

## What works today

**Guest check-in (phone, no app)**
- Opened from a personal link (single use, expires) or the reception QR code (each scan is a new private form, rate limited)
- French, English, Spanish and Arabic (right-to-left)
- Passport / ID scan read on the phone (machine-readable zone, Tesseract.js). The photo is never uploaded or stored. Typing is always possible.
- Stay dates, several adults (each with their own form), children count, all official questions, one signature and sworn statement per adult
- Answers are saved on the phone at every step; if the connection drops, the form is sent automatically when it comes back
- Clear screens for expired, already used, cancelled and unknown links

**Reception (desktop, tablet and phone)**
- Login per staff member, sessions in a secure cookie
- Today: forms waiting for review, arrivals, departures, guests in house, recent activity
- Guest forms: search by name, document number or check-in code, filter by status
- Form detail: scanned fields marked, signature, group members; confirm (three checks + room), reject with a reason, edit, undo
- Share check-in: create personal links (copy or open in WhatsApp), see if they were opened or used, cancel them; reception QR code, printable poster, replace the QR code, check in a guest on the reception device

**Security**
- Every table is isolated per property with PostgreSQL row-level security; the web app connects with a role that cannot bypass it
- Long random link tokens, single-use personal links, QR rate limit, login throttling
- Audit log of submissions, views, confirmations, rejections, edits and links
- No ID images stored anywhere

## Not built yet

From the plan, still to do: STDN declaration file and signed PDF forms (waiting for the official STDN import template), property settings, staff management, data retention and deletion jobs, billing, platform admin, and the rest of the public website. Items marked VERIFY in the plan (official form fields and wording, STDN format and deadline, retention period, hosting and CNDP) must be confirmed before launch.

## Run it locally

Requirements: Node.js 20+, PostgreSQL 14+.

```bash
npm install
```

Create a `.env.local` file (git ignores it) with `APP_DATABASE_URL` (app role), `MIGRATION_DATABASE_URL` (owner role), `APP_DB_PASSWORD`, `SESSION_SECRET` (at least 32 random characters) and optionally `PLATFORM_ADMIN_EMAILS` (comma-separated emails that may open /admin; they must sign in with a verified email such as Google).

Create the database and two roles (the owner runs migrations, the app role is the one the website uses and is subject to row-level security):

```sql
create role riadpass_owner login password 'choose-one';
create role riadpass_app login password 'choose-another';
create database riadpass owner riadpass_owner;
```

Put the passwords in `.env.local`, then:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Open http://localhost:3000.

Demo data (password `riadpass-demo`):
- Receptionist: `salma@dar-zitoun.test`
- Manager: `karim@dar-zitoun.test`
- Another riad, to see isolation: `nadia@dar-lalla-fes.test`
- Guest links: `/c/demo-reception-qr-zitoun` (QR), `/c/demo-personal-link-emma` (personal), `/c/demo-expired-link-88213` (expired)

## Tests

```bash
npm test
npm run test:e2e
```

`npm test` runs unit tests (passport code reading, validation, codes) and the database isolation tests. `npm run test:e2e` drives a real browser through the whole guest check-in on a phone (including offline), Arabic, and reception on phone, tablet and desktop. It needs the app running on port 3000 with fresh demo data and Playwright installed.

## Stack

Next.js 15 (App Router, TypeScript), Tailwind CSS 4, PostgreSQL with row-level security (portable to Supabase), postgres.js, Zod, jose, bcrypt, Tesseract.js and mrz for document reading, qrcode.

## Photo credits

Demo photos from Wikimedia Commons, replace them with the riad's own photos:
- Courtyard pool, zellige pool: "Riad Maroc 033 / 034" by Arnaud 25, CC BY-SA 3.0
- Roof terrace at night, terrace lounge: "Riad Cinnamon roof terrace at night", "Magical Dar Habiba Marrakech" by Marrakechriads, CC BY-SA 3.0
- Lanterns: "Oriental hanging lanterns, Souk Haddadine" by Petar Milošević, CC BY-SA 4.0
