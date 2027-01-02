// New API file: POST /api/holds holds one slot for 5 minutes in database.
import { NextResponse } from "next/server"; // Tool to send JSON answer back.
import { createHold, isValidDateText, isValidSlotText } from "../../../lib/store"; // Reuse old database hold logic, old file unchanged.

export async function POST(request: Request) { // Runs when patient clicks a free slot.
  try { // Try saving hold in database.
    const body = await request.json(); // Read doctorId, date, slot and patientName from page.
    const doctorId = Number(body.doctorId); // Doctor number from page.
    const date = String(body.date ?? ""); // Appointment date text from page.
    const slot = String(body.slot ?? ""); // Slot time text from page.
    if (!doctorId) return NextResponse.json({ error: "Write doctorId." }, { status: 400 }); // Doctor number is required.
    if (!isValidDateText(date)) return NextResponse.json({ error: "Write correct date, like 2026-12-29." }, { status: 400 }); // Date must be real.
    if (!isValidSlotText(slot)) return NextResponse.json({ error: "Write correct slot time, like 09:40." }, { status: 400 }); // Slot must be real time.
    const held = await createHold(doctorId, date, slot, String(body.patientName ?? "")); // Save 5-minute hold in database.
    if (!held) return NextResponse.json({ error: "This slot was just taken. Pick another time." }, { status: 409 }); // 409 means slot already held.
    return NextResponse.json({ message: "Slot held for 5 minutes." }, { status: 201 }); // 201 means hold created.
  } catch (error) { // Database missing or wrong input comes here.
    const message = error instanceof Error ? error.message : "Could not hold slot."; // Make clear error text.
    const status = message.includes("DATABASE_URL") ? 503 : 400; // 503 means database not connected.
    return NextResponse.json({ error: message }, { status }); // Send error, no fake hold.
  } // End of try and catch.
} // End of POST function.
