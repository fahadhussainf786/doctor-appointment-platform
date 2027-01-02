# Frontend UI — /book

New files only. Previous code and files were not changed.

## What patient can do

1. Search doctor or specialty, filter by specialty.
2. Pick appointment date.
3. See doctor cards and free slots.
4. Click a slot to hold it for 5 minutes.
5. Fill patient name, phone and reason, then confirm booking.
6. See My appointments and cancel a booking.
7. Join waitlist for the selected doctor and date.

## Live or demo mode

- With `DATABASE_URL` set and `db/schema.sql` run once, `/book` uses the API:
  doctors, holds, bookings, cancellations and waitlist are saved in PostgreSQL.
- Without a database, `/book` clearly shows demo mode and uses page memory only.

## New files

- `app/book/page.tsx` — booking page, simple code, one-line comment per line.
- `app/book/book.css` — booking page design.
- `app/api/holds/route.ts` — `POST /api/holds`.
- `app/api/waitlist/route.ts` — `GET` and `POST /api/waitlist`.
- `docs/frontend-ui.md` — this note.

## Not built yet

- Login roles, doctor dashboard, payments, reminders, deploy.
