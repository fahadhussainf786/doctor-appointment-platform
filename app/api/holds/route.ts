// Step 6 flow: API. POST /api/holds holds one slot for 5 minutes in database.
// Simple meaning: patient clicks a free slot, database keeps it for them.
import { NextResponse } from "next/server"; // Tool to send JSON answer back.
import { createHold, isValidDateText, isValidSlotText } from "../../../lib/store"; // Database hold function and input checks.

export async function POST(request: Request) { // Runs when patient clicks a free slot.
  try { // Try saving the hold in database.
    const body = await request.json(); // Read sent data: doctorId, date, slot, patientName.
    const doctorId = Number(body.doctorId); // Doctor number from sent data.
    const date = String(body.date ?? ""); // Booking date text from sent data.
    const slot = String(body.slot ?? ""); // Slot time text from sent data.
    if (!doctorId) return NextResponse.json({ error: "Write doctorId." }, { status: 400 }); // Doctor number is required.
    if (!isValidDateText(date)) return NextResponse.json({ error: "Write correct date, like 2026-12-29." }, { status: 400 }); // Date must be a real calendar date.
    if (!isValidSlotText(slot)) return NextResponse.json({ error: "Write correct slot time, like 09:40." }, { status: 400 }); // Slot must be a real clock time.
    const held = await createHold(doctorId, date, slot, String(body.patientName ?? "")); // Save 5-minute hold, false means slot already taken.
    if (!held) return NextResponse.json({ error: "This slot was just taken. Pick another time." }, { status: 409 }); // 409 means another patient holds this slot.
    return NextResponse.json({ message: "Slot held for 5 minutes." }, { status: 201 }); // 201 means hold created.
  } catch (error) { // Wrong slot, wrong doctor, or database missing.
    const message = error instanceof Error ? error.message : "Could not hold slot."; // Use clear error text.
    const status = message.includes("DATABASE_URL") ? 503 : 400; // 503 means database not connected, 400 means wrong input.
    return NextResponse.json({ error: message }, { status }); // Send error as JSON, no fake hold.
  } // End of try and catch.
} // End of POST function.
