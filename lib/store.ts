// Step 5 flow: LOGIC for database. This file reads and saves real data.
// Simple meaning: page/API asks here, this file talks to PostgreSQL tables.
import { getPool } from "./db.ts"; // Get shared database connection pool.
import { validatePatient, cleanPatient, type Patient } from "./patient.ts"; // Reuse Step 4 patient form check.
import { makeSlots } from "./slots.ts"; // Reuse Step 1 slot times, so only real working slots can book.

export type DoctorRow = { // Shape of one doctor coming from database query.
  id: number; // Unique doctor number.
  name: string; // Doctor name.
  specialty: string; // Doctor field.
  start_hour: number; // Work start hour from database column.
  end_hour: number; // Work end hour from database column.
  booked: string[] | null; // Booked and live-held times for one date, or null if none.
}; // End of DoctorRow shape.

export type DoctorWithBooked = { // Shape page already understands from Step 1.
  id: number; // Unique doctor number.
  name: string; // Doctor name.
  specialty: string; // Doctor field.
  startHour: number; // Work start hour in page style name.
  endHour: number; // Work end hour in page style name.
  booked: string[]; // Taken times, so makeSlots removes them from free slots.
}; // End of DoctorWithBooked shape.

export function isValidDateText(date: string): boolean { // Check date text is a real calendar date.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false; // Date must look like 2026-12-29.
  const parsed = new Date(`${date}T00:00:00Z`); // Turn date text into real date value.
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date; // Reject fake dates like 2026-02-31.
} // End of isValidDateText function.

export function isValidSlotText(slot: string): boolean { // Check slot text is a real clock time.
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(slot); // Time must look like 09:40, hour 00-23, minute 00-59.
  return match !== null; // True means time shape is correct.
} // End of isValidSlotText function.

export function rowToDoctor(row: DoctorRow): DoctorWithBooked { // Change database row into page style doctor.
  return { id: row.id, name: row.name, specialty: row.specialty, startHour: row.start_hour, endHour: row.end_hour, booked: row.booked ?? [] }; // Rename hours, empty list if no taken times.
} // End of rowToDoctor function.

export function isUniqueViolation(error: unknown): boolean { // Check database said: this slot already exists.
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "23505"; // PostgreSQL code 23505 means unique rule broke.
} // End of isUniqueViolation function.

function checkDateAndSlot(date: string, slot: string): void { // Stop early if date or slot is wrong.
  if (!isValidDateText(date)) throw new Error("Write correct date, like 2026-12-29."); // Wrong date gives clear error.
  if (!isValidSlotText(slot)) throw new Error("Write correct slot time, like 09:40."); // Wrong slot gives clear error.
} // End of checkDateAndSlot function.

async function checkDoctorSlot(doctorId: number, slot: string): Promise<void> { // Stop booking outside doctor working hours.
  const result = await getPool().query<{ start_hour: number; end_hour: number }>("SELECT start_hour, end_hour FROM doctors WHERE id = $1", [doctorId]); // Read doctor working hours from database.
  if (result.rows.length === 0) throw new Error("Doctor not found."); // Wrong doctor number gives clear error.
  const doctor = result.rows[0]; // First row is this doctor.
  if (!makeSlots(doctor.start_hour, doctor.end_hour, []).includes(slot)) throw new Error("Pick a slot inside doctor working hours."); // Slot must be one real generated slot time.
} // End of checkDoctorSlot function.

export async function getDoctors(date: string): Promise<DoctorWithBooked[]> { // Get all doctors with taken times for one date.
  if (!isValidDateText(date)) throw new Error("Write correct date, like 2026-12-29."); // Wrong date gives clear error before query.
  const result = await getPool().query<DoctorRow>( // Ask database for doctors and taken times together.
    `SELECT d.id, d.name, d.specialty, d.start_hour, d.end_hour, -- Doctor basic columns.
            COALESCE(ARRAY_AGG(DISTINCT taken.slot_text) FILTER (WHERE taken.slot_text IS NOT NULL), '{}') AS booked -- Taken times list, empty list if none.
     FROM doctors d -- Start from doctors table.
     LEFT JOIN ( -- Taken times come from bookings plus live holds.
       SELECT doctor_id, TO_CHAR(slot_time, 'HH24:MI') AS slot_text FROM appointments WHERE appointment_date = $1 AND status = 'booked' -- Booked times for this date.
       UNION -- Join both lists and remove duplicates.
       SELECT doctor_id, TO_CHAR(slot_time, 'HH24:MI') AS slot_text FROM holds WHERE appointment_date = $1 AND expires_at > NOW() -- Live held times for this date.
     ) taken ON taken.doctor_id = d.id -- Match taken times to correct doctor.
     GROUP BY d.id, d.name, d.specialty, d.start_hour, d.end_hour -- One result row per doctor.
     ORDER BY d.id`, // Doctors in number order.
    [date], // $1 in query means this date value, sent safely.
  ); // End of database query.
  return result.rows.map(rowToDoctor); // Change every database row into page style doctor.
} // End of getDoctors function.

export async function createHold(doctorId: number, date: string, slot: string, patientName = ""): Promise<boolean> { // Save 5-minute hold in database.
  checkDateAndSlot(date, slot); // Date and slot must be correct first.
  await checkDoctorSlot(doctorId, slot); // Slot must be inside doctor working hours.
  await getPool().query("DELETE FROM holds WHERE doctor_id = $1 AND appointment_date = $2 AND slot_time = $3 AND expires_at <= NOW()", [doctorId, date, slot]); // Remove expired hold for same slot first.
  try { // Try saving hold, unique rule may stop duplicate hold.
    await getPool().query("INSERT INTO holds (doctor_id, appointment_date, slot_time, patient_name, expires_at) VALUES ($1, $2, $3, $4, NOW() + INTERVAL '5 minutes')", [doctorId, date, slot, patientName.trim()]); // Save hold ending 5 minutes from now.
    return true; // True means hold saved, slot is yours for 5 minutes.
  } catch (error) { // Database stopped the insert.
    if (isUniqueViolation(error)) return false; // False means another patient already holds or booked this slot time in holds.
    throw error; // Other errors are real problems, show them to caller.
  } // End of try and catch.
} // End of createHold function.

export async function bookAppointment(input: { doctorId: number; date: string; slot: string; patient: Patient }): Promise<number | null> { // Save confirmed booking, give appointment id or null if slot taken.
  checkDateAndSlot(input.date, input.slot); // Date and slot must be correct first.
  const error = validatePatient(input.patient); // Reuse Step 4 check for name, phone and reason.
  if (error) throw new Error(error); // Wrong patient details give clear error, nothing saved.
  const patient = cleanPatient(input.patient); // Remove extra spaces before saving.
  await checkDoctorSlot(input.doctorId, input.slot); // Slot must be inside doctor working hours.
  try { // Try saving booking, unique rule may stop double booking.
    const result = await getPool().query<{ id: number }>("INSERT INTO appointments (doctor_id, patient_name, patient_phone, reason, appointment_date, slot_time) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id", [input.doctorId, patient.name, patient.phone, patient.reason, input.date, input.slot]); // Save booking and get new appointment number.
    await getPool().query("DELETE FROM holds WHERE doctor_id = $1 AND appointment_date = $2 AND slot_time = $3", [input.doctorId, input.date, input.slot]); // Booking done, hold for this slot is no longer needed.
    return result.rows[0].id; // Give new appointment number back.
  } catch (insertError) { // Database stopped the insert.
    if (isUniqueViolation(insertError)) return null; // Null means slot already booked, no double booking saved.
    throw insertError; // Other errors are real problems, show them to caller.
  } // End of try and catch.
} // End of bookAppointment function.

export async function getAppointments(doctorId: number, date: string) { // Get booked appointments for one doctor and date.
  if (!isValidDateText(date)) throw new Error("Write correct date, like 2026-12-29."); // Wrong date gives clear error before query.
  const result = await getPool().query("SELECT id, doctor_id, patient_name, patient_phone, reason, appointment_date::text AS appointment_date, TO_CHAR(slot_time, 'HH24:MI') AS slot, status FROM appointments WHERE doctor_id = $1 AND appointment_date = $2 AND status = 'booked' ORDER BY slot_time", [doctorId, date]); // Read live bookings in time order.
  return result.rows; // Give booking rows back to API.
} // End of getAppointments function.

export async function cancelAppointment(id: number): Promise<boolean> { // Cancel one booking, slot becomes free for waitlist or anyone.
  const result = await getPool().query("UPDATE appointments SET status = 'cancelled' WHERE id = $1 AND status = 'booked'", [id]); // Mark booking cancelled, keep row for history.
  return (result.rowCount ?? 0) > 0; // True means one live booking was cancelled.
} // End of cancelAppointment function.

export async function addToWaitlist(doctorId: number, date: string, patientName: string, patientPhone = ""): Promise<boolean> { // Add patient to waiting line in database.
  if (!isValidDateText(date)) throw new Error("Write correct date, like 2026-12-29."); // Wrong date gives clear error before query.
  const name = patientName.trim(); // Remove extra spaces from name.
  if (!name) throw new Error("Write patient name."); // Empty name cannot join waitlist.
  try { // Try saving waitlist entry, unique rule may stop duplicate join.
    await getPool().query("INSERT INTO waitlist (doctor_id, appointment_date, patient_name, patient_phone) VALUES ($1, $2, $3, $4)", [doctorId, date, name, patientPhone.trim()]); // Save patient at end of line, join time is automatic.
    return true; // True means patient joined waitlist.
  } catch (error) { // Database stopped the insert.
    if (isUniqueViolation(error)) return false; // False means same patient already waiting for same doctor and date.
    throw error; // Other errors are real problems, show them to caller.
  } // End of try and catch.
} // End of addToWaitlist function.

export async function getWaitlist(doctorId: number, date: string) { // Get waiting line for one doctor and date, first patient first.
  if (!isValidDateText(date)) throw new Error("Write correct date, like 2026-12-29."); // Wrong date gives clear error before query.
  const result = await getPool().query("SELECT id, doctor_id, appointment_date::text AS appointment_date, patient_name, patient_phone, created_at FROM waitlist WHERE doctor_id = $1 AND appointment_date = $2 ORDER BY created_at, id", [doctorId, date]); // Read waitlist in join order.
  return result.rows; // Give waitlist rows back, first row is first patient.
} // End of getWaitlist function.
