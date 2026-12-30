// Tests check Step 5 database rules without a live database.
// Simple meaning: schema text and small logic helpers must be correct.
import test from "node:test"; // Node built-in test tool.
import assert from "node:assert"; // Tool to check expected result.
import { readFileSync } from "node:fs"; // Tool to read schema file as text.
import { isValidDateText, isValidSlotText, rowToDoctor, isUniqueViolation } from "../lib/store.ts"; // Small database helpers to test.

const schema = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"); // Read whole schema.sql file text.

test("schema makes all 5 tables", () => { // Test 1: tables exist in schema.
  for (const table of ["users", "doctors", "appointments", "holds", "waitlist"]) { // Check each table name one by one.
    assert.ok(schema.includes(`CREATE TABLE IF NOT EXISTS ${table}`), `missing table ${table}`); // Schema must create this table.
  } // End of table check loop.
}); // End of test 1.

test("schema stops double booking for same doctor date slot", () => { // Test 2: main safety rule.
  assert.ok(schema.includes("CREATE UNIQUE INDEX IF NOT EXISTS one_booking_per_slot")); // Unique rule name must exist.
  assert.ok(schema.includes("ON appointments (doctor_id, appointment_date, slot_time)")); // Rule must cover doctor, date and slot together.
  assert.ok(schema.includes("WHERE status = 'booked'")); // Cancelled booking must free the slot again.
}); // End of test 2.

test("schema stops duplicate hold and duplicate waitlist join", () => { // Test 3: hold and waitlist rules.
  assert.ok(schema.includes("CREATE UNIQUE INDEX IF NOT EXISTS one_hold_per_slot")); // One hold per slot rule must exist.
  assert.ok(schema.includes("UNIQUE (doctor_id, appointment_date, patient_name)")); // Same patient cannot join waitlist twice.
}); // End of test 3.

test("schema keeps roles and booking status safe", () => { // Test 4: allowed words only.
  assert.ok(schema.includes("CHECK (role IN ('patient', 'doctor', 'admin'))")); // Role must be patient, doctor or admin.
  assert.ok(schema.includes("CHECK (status IN ('booked', 'cancelled'))")); // Status must be booked or cancelled.
}); // End of test 4.

test("date and slot text checks are correct", () => { // Test 5: input shape logic.
  assert.equal(isValidDateText("2026-12-29"), true); // Real date passes.
  assert.equal(isValidDateText("2026-02-31"), false); // Fake calendar date fails.
  assert.equal(isValidDateText("29-12-2026"), false); // Wrong date order fails.
  assert.equal(isValidSlotText("09:40"), true); // Real slot time passes.
  assert.equal(isValidSlotText("25:00"), false); // Hour 25 fails.
  assert.equal(isValidSlotText("9:40"), false); // Slot must have two digit hour.
}); // End of test 5.

test("database doctor row becomes page doctor", () => { // Test 6: row shape change.
  const row = { id: 1, name: "Dr. Ayesha Khan", specialty: "Cardiologist", start_hour: 9, end_hour: 13, booked: ["09:40"] }; // Example database row.
  assert.deepEqual(rowToDoctor(row), { id: 1, name: "Dr. Ayesha Khan", specialty: "Cardiologist", startHour: 9, endHour: 13, booked: ["09:40"] }); // Hours renamed for page.
  assert.deepEqual(rowToDoctor({ ...row, booked: null }).booked, []); // No taken times becomes empty list.
}); // End of test 6.

test("unique violation code is recognised", () => { // Test 7: double booking error meaning.
  assert.equal(isUniqueViolation({ code: "23505" }), true); // PostgreSQL unique error means slot taken.
  assert.equal(isUniqueViolation({ code: "42P01" }), false); // Other database error is not slot taken.
  assert.equal(isUniqueViolation(new Error("boom")), false); // Normal error is not slot taken.
}); // End of test 7.
