# Doctor Appointment Platform

Simple project, built step by step. Less code, every line commented.

## Flow (start to end)

1. **Data** — `lib/doctors.ts` holds demo doctors and booked times for the page demo.
2. **Logic** — `lib/slots.ts` makes free slots: 30 min visit + 10 min buffer, booked times removed.
3. **Logic** — `lib/holds.ts` holds a clicked slot for 5 minutes, confirm turns hold into booking.
4. **Logic** — `lib/waitlist.ts` keeps waiting line per doctor, cancelled slot is offered to first patient for 5 minutes, accept books, decline/expire passes to next patient.
5. **Logic** — `lib/patient.ts` checks patient name, phone (10-15 digits) and reason before booking.
6. **Database** — `db/schema.sql` makes PostgreSQL tables: `users`, `doctors`, `appointments`, `holds`, `waitlist`. Unique rule on doctor + date + slot stops double booking in the database itself. Cancelled booking frees the slot.
7. **Database logic** — `lib/db.ts` connects with `DATABASE_URL`. `lib/store.ts` reads doctors with taken times, saves holds, bookings, cancellations and waitlist, reusing patient and slot logic.
8. **API** — `GET /api/doctors?date=2026-12-29` gives doctors + free slots. `POST /api/holds` holds a slot for 5 minutes. `GET /api/appointments?doctorId=1&date=2026-12-29` lists bookings. `POST /api/appointments` books. `DELETE /api/appointments?id=5` cancels. `GET`/`POST /api/waitlist` lists and joins the waitlist.
9. **UI** — `app/page.tsx` has a date picker, patient form, doctor cards, free slots, booked slots with patient details and Cancel, and waitlist names with Join. With `DATABASE_URL` set, the page uses the API for doctors, holds, bookings, cancellations and waitlist. Without a database, it clearly shows demo mode and uses page memory only (including waitlist offer Accept/Decline).
10. **Tests** — `tests/` checks slots, holds, waitlist, patient validation, schema rules, database helpers. Tests do not need a live database.

## Run

```bash
npm install
npm run dev
npm test
```

## Connect a real database (not connected yet)

1. Make a PostgreSQL database, for example on Neon or Supabase.
2. Copy `.env.example` to `.env.local` and write your real `DATABASE_URL` there. Never share it in chat or GitHub.
3. Run the schema once: `psql "$DATABASE_URL" -f db/schema.sql`
4. Restart `npm run dev`, then open `/api/doctors?date=2026-12-29`.

Without `DATABASE_URL`, API honestly answers `503 DATABASE_URL is not set` and shows no fake data.

## Next steps (later)

- Login roles (Patient / Doctor / Admin), then waitlist offer Accept/Decline in database mode
- Premium UI + deploy + portfolio
