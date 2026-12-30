-- Step 5 flow: DATA. This file makes PostgreSQL tables for permanent saving. -- Simple meaning: refresh or restart will not delete bookings.
-- Run once in your database: psql "$DATABASE_URL" -f db/schema.sql -- This command creates tables and demo doctors below.

CREATE TABLE IF NOT EXISTS users ( -- Table for login users: patient, doctor and admin.
  id SERIAL PRIMARY KEY, -- Unique number for each user, made automatically.
  name TEXT NOT NULL, -- User full name, cannot be empty in database.
  email TEXT NOT NULL UNIQUE, -- Login email, same email cannot register twice.
  password_hash TEXT NOT NULL, -- Saved password in hashed form, never plain password.
  role TEXT NOT NULL CHECK (role IN ('patient', 'doctor', 'admin')), -- Role must be patient, doctor or admin only.
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() -- Date and time when user was created.
); -- End of users table.

CREATE TABLE IF NOT EXISTS doctors ( -- Table for doctors shown to patients.
  id SERIAL PRIMARY KEY, -- Unique number for each doctor, made automatically.
  user_id INTEGER UNIQUE REFERENCES users(id), -- Optional login user for this doctor, one user is one doctor.
  name TEXT NOT NULL, -- Doctor name, like Dr. Ayesha Khan.
  specialty TEXT NOT NULL, -- Doctor field, like Cardiologist.
  start_hour INTEGER NOT NULL CHECK (start_hour >= 0 AND start_hour < 24), -- Work start hour, 9 means 9:00 AM.
  end_hour INTEGER NOT NULL CHECK (end_hour > start_hour AND end_hour <= 24), -- Work end hour, must be after start hour.
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() -- Date and time when doctor was added.
); -- End of doctors table.

CREATE TABLE IF NOT EXISTS appointments ( -- Table for confirmed patient bookings.
  id SERIAL PRIMARY KEY, -- Unique number for each appointment, made automatically.
  doctor_id INTEGER NOT NULL REFERENCES doctors(id), -- Which doctor is booked.
  patient_id INTEGER REFERENCES users(id), -- Optional logged-in patient, empty before login step.
  patient_name TEXT NOT NULL, -- Patient name from form.
  patient_phone TEXT NOT NULL, -- Patient phone from form.
  reason TEXT NOT NULL, -- Reason for doctor visit from form.
  appointment_date DATE NOT NULL, -- Booking date, like 2026-12-29.
  slot_time TIME NOT NULL, -- Booking time, like 09:40.
  status TEXT NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'cancelled')), -- Booking is either booked or cancelled.
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() -- Date and time when booking was made.
); -- End of appointments table.

CREATE UNIQUE INDEX IF NOT EXISTS one_booking_per_slot -- Rule name: one live booking for one doctor slot.
  ON appointments (doctor_id, appointment_date, slot_time) -- Same doctor, same date and same time cannot repeat.
  WHERE status = 'booked'; -- Rule applies to booked rows only, so cancelled slot can book again.

CREATE TABLE IF NOT EXISTS holds ( -- Table for 5-minute slot holds.
  id SERIAL PRIMARY KEY, -- Unique number for each hold, made automatically.
  doctor_id INTEGER NOT NULL REFERENCES doctors(id), -- Which doctor slot is held.
  appointment_date DATE NOT NULL, -- Held booking date, like 2026-12-29.
  slot_time TIME NOT NULL, -- Held booking time, like 09:40.
  patient_name TEXT NOT NULL DEFAULT '', -- Patient name if known, empty is allowed during form filling.
  expires_at TIMESTAMPTZ NOT NULL, -- Date and time when this hold ends.
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() -- Date and time when hold was made.
); -- End of holds table.

CREATE UNIQUE INDEX IF NOT EXISTS one_hold_per_slot -- Rule name: one hold for one doctor slot.
  ON holds (doctor_id, appointment_date, slot_time); -- Same doctor, same date and same time cannot hold twice.

CREATE TABLE IF NOT EXISTS waitlist ( -- Table for patients waiting in line.
  id SERIAL PRIMARY KEY, -- Unique number for each waiting patient, made automatically.
  doctor_id INTEGER NOT NULL REFERENCES doctors(id), -- Which doctor this patient is waiting for.
  appointment_date DATE NOT NULL, -- Date this patient wants appointment.
  patient_name TEXT NOT NULL, -- Waiting patient name.
  patient_phone TEXT NOT NULL DEFAULT '', -- Waiting patient phone, empty allowed for now.
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), -- Join time, first joined patient is first in line.
  UNIQUE (doctor_id, appointment_date, patient_name) -- Same patient cannot join same doctor and date twice.
); -- End of waitlist table.

INSERT INTO doctors (id, name, specialty, start_hour, end_hour) VALUES -- Add same 3 demo doctors from Step 1.
  (1, 'Dr. Ayesha Khan', 'Cardiologist', 9, 13), -- Doctor 1, morning.
  (2, 'Dr. Bilal Ahmed', 'Dermatologist', 10, 14), -- Doctor 2, midday.
  (3, 'Dr. Sara Malik', 'Pediatrician', 14, 18) -- Doctor 3, evening.
ON CONFLICT (id) DO NOTHING; -- If doctors already exist, do not add them again.

SELECT setval('doctors_id_seq', (SELECT MAX(id) FROM doctors)); -- Next new doctor number starts after last demo doctor.
