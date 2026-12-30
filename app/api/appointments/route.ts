// Step 5 flow: API. This file lists, books and cancels appointments in database.
// Simple meaning: GET reads bookings, POST saves booking, DELETE cancels booking.
import { NextResponse } from "next/server"; // Tool to send JSON answer back.
import { getAppointments, bookAppointment, cancelAppointment } from "../../../lib/store"; // Database functions for appointments.

function errorAnswer(error: unknown) { // Make one clear error answer for all functions below.
  const message = error instanceof Error ? error.message : "Something went wrong."; // Use clear error text.
  const status = message.includes("DATABASE_URL") ? 503 : 400; // 503 means database not connected, 400 means wrong request.
  return NextResponse.json({ error: message }, { status }); // Send error as JSON.
} // End of errorAnswer function.

export async function GET(request: Request) { // Runs when page asks: show bookings for doctor and date.
  const params = new URL(request.url).searchParams; // Read question parts from link, like ?doctorId=1&date=2026-12-29.
  const doctorId = Number(params.get("doctorId")); // Doctor number from link.
  const date = params.get("date") ?? new Date().toISOString().slice(0, 10); // Use asked date, or today if no date given.
  if (!doctorId) return NextResponse.json({ error: "Write doctorId, like ?doctorId=1&date=2026-12-29" }, { status: 400 }); // Doctor number is required.
  try { // Try reading bookings from database.
    const appointments = await getAppointments(doctorId, date); // Live bookings for this doctor and date.
    return NextResponse.json({ doctorId, date, appointments }); // Send bookings as JSON.
  } catch (error) { // Database missing or date wrong.
    return errorAnswer(error); // Send clear error, no fake bookings.
  } // End of try and catch.
} // End of GET function.

export async function POST(request: Request) { // Runs when patient confirms booking form.
  try { // Try saving booking in database.
    const body = await request.json(); // Read sent data: doctorId, date, slot, patient name, phone, reason.
    const id = await bookAppointment({ doctorId: Number(body.doctorId), date: String(body.date ?? ""), slot: String(body.slot ?? ""), patient: { name: String(body.patient?.name ?? ""), phone: String(body.patient?.phone ?? ""), reason: String(body.patient?.reason ?? "") } }); // Validate patient, then save booking safely.
    if (id === null) return NextResponse.json({ error: "This slot is already booked. Pick another time." }, { status: 409 }); // 409 means slot taken, no double booking.
    return NextResponse.json({ id, message: "Appointment booked." }, { status: 201 }); // 201 means new booking created.
  } catch (error) { // Wrong form, wrong date, or database missing.
    return errorAnswer(error); // Send clear error, nothing saved.
  } // End of try and catch.
} // End of POST function.

export async function DELETE(request: Request) { // Runs when booking Cancel is clicked with appointment id.
  const id = Number(new URL(request.url).searchParams.get("id")); // Appointment number from link, like ?id=5.
  if (!id) return NextResponse.json({ error: "Write appointment id, like ?id=5" }, { status: 400 }); // Appointment number is required.
  try { // Try cancelling booking in database.
    const cancelled = await cancelAppointment(id); // Mark booking cancelled, slot becomes free.
    if (!cancelled) return NextResponse.json({ error: "No live booking found with this id." }, { status: 404 }); // 404 means booking not found or already cancelled.
    return NextResponse.json({ id, message: "Appointment cancelled." }); // Send success as JSON.
  } catch (error) { // Database missing or other problem.
    return errorAnswer(error); // Send clear error.
  } // End of try and catch.
} // End of DELETE function.
