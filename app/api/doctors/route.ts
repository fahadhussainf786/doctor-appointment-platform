// Step 5 flow: API. GET /api/doctors?date=2026-12-29 gives doctors and free slots.
// Simple meaning: page asks here, database answers, makeSlots removes taken times.
import { NextResponse } from "next/server"; // Tool to send JSON answer back.
import { getDoctors } from "../../../lib/store"; // Get doctors with taken times from database.
import { makeSlots } from "../../../lib/slots"; // Reuse Step 1 free slot logic.

export async function GET(request: Request) { // Runs when page asks for doctors list.
  const date = new URL(request.url).searchParams.get("date") ?? new Date().toISOString().slice(0, 10); // Use asked date, or today if no date given.
  try { // Try reading doctors from database.
    const doctors = await getDoctors(date); // Doctors with booked and live-held times for this date.
    const answer = doctors.map((doctor) => ({ ...doctor, freeSlots: makeSlots(doctor.startHour, doctor.endHour, doctor.booked) })); // Add free slots, taken times removed by old logic.
    return NextResponse.json({ date, doctors: answer }); // Send date and doctors as JSON.
  } catch (error) { // Database missing or date wrong.
    const message = error instanceof Error ? error.message : "Could not load doctors."; // Use clear error text.
    const status = message.includes("DATABASE_URL") ? 503 : 400; // 503 means database not connected, 400 means wrong request.
    return NextResponse.json({ error: message }, { status }); // Send error as JSON, no fake doctors.
  } // End of try and catch.
} // End of GET function.
