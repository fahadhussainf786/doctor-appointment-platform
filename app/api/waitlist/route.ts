// New API file: GET lists waitlist, POST joins waitlist in database.
import { NextResponse } from "next/server"; // Tool to send JSON answer back.
import { addToWaitlist, getWaitlist, isValidDateText } from "../../../lib/store"; // Reuse old database waitlist logic, old file unchanged.

function errorAnswer(error: unknown) { // Make one clear error answer.
  const message = error instanceof Error ? error.message : "Something went wrong."; // Make clear error text.
  const status = message.includes("DATABASE_URL") ? 503 : 400; // 503 means database not connected.
  return NextResponse.json({ error: message }, { status }); // Send error as JSON.
} // End of errorAnswer function.

export async function GET(request: Request) { // Runs when page asks for waitlist.
  const params = new URL(request.url).searchParams; // Read doctorId and date from link.
  const doctorId = Number(params.get("doctorId")); // Doctor number from link.
  const date = params.get("date") ?? new Date().toISOString().slice(0, 10); // Asked date, or today.
  if (!doctorId) return NextResponse.json({ error: "Write doctorId." }, { status: 400 }); // Doctor number is required.
  if (!isValidDateText(date)) return NextResponse.json({ error: "Write correct date, like 2026-12-29." }, { status: 400 }); // Date must be real.
  try { // Try reading waitlist from database.
    const waitlist = await getWaitlist(doctorId, date); // Waiting patients in join order.
    return NextResponse.json({ doctorId, date, waitlist }); // Send waitlist to page.
  } catch (error) { // Database missing comes here.
    return errorAnswer(error); // Send clear error, no fake waitlist.
  } // End of try and catch.
} // End of GET function.

export async function POST(request: Request) { // Runs when patient joins waitlist.
  try { // Try saving waitlist entry in database.
    const body = await request.json(); // Read doctorId, date, name and phone from page.
    const doctorId = Number(body.doctorId); // Doctor number from page.
    const date = String(body.date ?? ""); // Wanted date text from page.
    const patientName = String(body.patientName ?? ""); // Patient name from page.
    if (!doctorId) return NextResponse.json({ error: "Write doctorId." }, { status: 400 }); // Doctor number is required.
    if (!isValidDateText(date)) return NextResponse.json({ error: "Write correct date, like 2026-12-29." }, { status: 400 }); // Date must be real.
    if (!patientName.trim()) return NextResponse.json({ error: "Write patient name." }, { status: 400 }); // Name is required.
    const joined = await addToWaitlist(doctorId, date, patientName, String(body.patientPhone ?? "")); // Save patient in waiting line.
    if (!joined) return NextResponse.json({ error: "You are already in this waitlist." }, { status: 409 }); // 409 means duplicate join.
    return NextResponse.json({ message: "Joined waitlist." }, { status: 201 }); // 201 means entry created.
  } catch (error) { // Database missing comes here.
    return errorAnswer(error); // Send clear error, nothing saved.
  } // End of try and catch.
} // End of POST function.
