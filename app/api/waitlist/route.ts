// Step 6 flow: API. GET lists waitlist, POST joins waitlist in database.
// Simple meaning: waiting patients are saved, first joined patient is first.
import { NextResponse } from "next/server"; // Tool to send JSON answer back.
import { addToWaitlist, getWaitlist, isValidDateText } from "../../../lib/store"; // Database waitlist functions and date check.

function errorAnswer(error: unknown) { // Make one clear error answer for both functions below.
  const message = error instanceof Error ? error.message : "Something went wrong."; // Use clear error text.
  const status = message.includes("DATABASE_URL") ? 503 : 400; // 503 means database not connected, 400 means wrong input.
  return NextResponse.json({ error: message }, { status }); // Send error as JSON.
} // End of errorAnswer function.

export async function GET(request: Request) { // Runs when page asks: show waitlist for doctor and date.
  const params = new URL(request.url).searchParams; // Read question parts from link, like ?doctorId=1&date=2026-12-29.
  const doctorId = Number(params.get("doctorId")); // Doctor number from link.
  const date = params.get("date") ?? new Date().toISOString().slice(0, 10); // Use asked date, or today if no date given.
  if (!doctorId) return NextResponse.json({ error: "Write doctorId, like ?doctorId=1&date=2026-12-29" }, { status: 400 }); // Doctor number is required.
  if (!isValidDateText(date)) return NextResponse.json({ error: "Write correct date, like 2026-12-29." }, { status: 400 }); // Date must be a real calendar date.
  try { // Try reading waitlist from database.
    const waitlist = await getWaitlist(doctorId, date); // Waiting patients in join order.
    return NextResponse.json({ doctorId, date, waitlist }); // Send waitlist as JSON.
  } catch (error) { // Database missing.
    return errorAnswer(error); // Send clear error, no fake waitlist.
  } // End of try and catch.
} // End of GET function.

export async function POST(request: Request) { // Runs when patient clicks Join waitlist.
  try { // Try saving waitlist entry in database.
    const body = await request.json(); // Read sent data: doctorId, date, patientName, patientPhone.
    const doctorId = Number(body.doctorId); // Doctor number from sent data.
    const date = String(body.date ?? ""); // Wanted date text from sent data.
    const patientName = String(body.patientName ?? ""); // Patient name from sent data.
    if (!doctorId) return NextResponse.json({ error: "Write doctorId." }, { status: 400 }); // Doctor number is required.
    if (!isValidDateText(date)) return NextResponse.json({ error: "Write correct date, like 2026-12-29." }, { status: 400 }); // Date must be a real calendar date.
    if (!patientName.trim()) return NextResponse.json({ error: "Write patient name." }, { status: 400 }); // Name is required to join waitlist.
    const joined = await addToWaitlist(doctorId, date, patientName, String(body.patientPhone ?? "")); // Save patient in line, false means already waiting.
    if (!joined) return NextResponse.json({ error: "You are already in this waitlist." }, { status: 409 }); // 409 means duplicate join stopped.
    return NextResponse.json({ message: "Joined waitlist." }, { status: 201 }); // 201 means waitlist entry created.
  } catch (error) { // Database missing or other problem.
    return errorAnswer(error); // Send clear error, nothing saved.
  } // End of try and catch.
} // End of POST function.
