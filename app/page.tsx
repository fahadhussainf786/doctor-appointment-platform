// Step 6 flow: UI wired to API. Real database when connected, demo memory otherwise.
"use client"; // This page runs in browser, because click needs state.
import { useCallback, useEffect, useState } from "react"; // React tools to remember and update screen.
import { doctors, type Doctor } from "../lib/doctors"; // Get demo doctor data for fallback mode.
import { makeSlots } from "../lib/slots"; // Get free slot logic.
import { makeHold, takenSlots, confirmHold, type Hold } from "../lib/holds"; // Get hold logic.
import { joinWaitlist, makeOffer, acceptOffer, removeFromWaitlist, type Offer, type WaitlistEntry } from "../lib/waitlist"; // Get waitlist logic.
import { validatePatient, cleanPatient, type Patient } from "../lib/patient"; // Get patient form check logic.

type ApiDoctor = Doctor & { freeSlots: string[] }; // Doctor from API, with free slots already made by server.
type ApiAppointment = { id: number; slot: string; patient_name: string; patient_phone: string; reason: string }; // One booking row from API.
type ApiWaitlistEntry = { id: number; patient_name: string }; // One waitlist row from API.

export default function HomePage() { // Home page function.
  const [booked, setBooked] = useState<Record<number, string[]>>(() => Object.fromEntries(doctors.map((doctor) => [doctor.id, [...doctor.booked]]))); // Booked times start from demo data, so cancel can remove them.
  const [hold, setHold] = useState<Hold | null>(null); // Current hold, null means no hold yet.
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]); // All waiting patients, in join order.
  const [offer, setOffer] = useState<Offer | null>(null); // Current waitlist offer, null means no offer yet.
  const [patientName, setPatientName] = useState(""); // Name typed in form, also used for waitlist.
  const [patientPhone, setPatientPhone] = useState(""); // Phone typed in patient form.
  const [patientReason, setPatientReason] = useState(""); // Reason typed in patient form.
  const [bookingDetails, setBookingDetails] = useState<Record<string, Patient>>({}); // Patient details for each booking, key is doctorId-slot.
  const [now, setNow] = useState(Date.now()); // Current time, used to check hold and offer expiry.
  const [message, setMessage] = useState(""); // Message shown to user after action.
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10)); // Selected appointment date, today first.
  const [mode, setMode] = useState<"loading" | "api" | "demo">("loading"); // Api means real database, demo means page memory only.
  const [apiDoctors, setApiDoctors] = useState<ApiDoctor[]>([]); // Doctors loaded from API for selected date.
  const [apiAppointments, setApiAppointments] = useState<Record<number, ApiAppointment[]>>({}); // Bookings from API, grouped by doctor id.
  const [apiWaitlist, setApiWaitlist] = useState<Record<number, ApiWaitlistEntry[]>>({}); // Waitlist from API, grouped by doctor id.

  const refreshFromApi = useCallback(async (selectedDate: string) => { // Load doctors, bookings and waitlist from API for one date.
    try { // Try real database mode first.
      const doctorsResponse = await fetch(`/api/doctors?date=${selectedDate}`); // Ask API for doctors and free slots.
      if (!doctorsResponse.ok) throw new Error("Database not connected."); // No database means use honest demo mode below.
      const doctorsData = await doctorsResponse.json(); // Read doctors answer as JSON.
      const loadedDoctors: ApiDoctor[] = doctorsData.doctors; // Doctors list from API.
      const appointmentsByDoctor: Record<number, ApiAppointment[]> = {}; // Empty bookings group, fill per doctor below.
      const waitlistByDoctor: Record<number, ApiWaitlistEntry[]> = {}; // Empty waitlist group, fill per doctor below.
      for (const doctor of loadedDoctors) { // Load bookings and waitlist for each doctor one by one.
        const appointmentsResponse = await fetch(`/api/appointments?doctorId=${doctor.id}&date=${selectedDate}`); // Ask API for this doctor bookings.
        const appointmentsData = await appointmentsResponse.json(); // Read bookings answer as JSON.
        appointmentsByDoctor[doctor.id] = appointmentsData.appointments ?? []; // Save bookings, empty list if none.
        const waitlistResponse = await fetch(`/api/waitlist?doctorId=${doctor.id}&date=${selectedDate}`); // Ask API for this doctor waitlist.
        const waitlistData = await waitlistResponse.json(); // Read waitlist answer as JSON.
        waitlistByDoctor[doctor.id] = waitlistData.waitlist ?? []; // Save waitlist, empty list if none.
      } // End of per-doctor loading loop.
      setApiDoctors(loadedDoctors); // Show API doctors on page.
      setApiAppointments(appointmentsByDoctor); // Show API bookings on page.
      setApiWaitlist(waitlistByDoctor); // Show API waitlist on page.
      setMode("api"); // Page is now in real database mode.
    } catch { // Database missing or API failed.
      setMode("demo"); // Fall back to demo memory, page says this clearly.
    } // End of try and catch.
  }, []); // Empty list means this loader function never changes.

  useEffect(() => { // Load API data when page opens and when date changes.
    setHold(null); // Old hold does not belong to new date.
    setOffer(null); // Old offer does not belong to new date.
    refreshFromApi(date); // Load doctors for selected date.
  }, [date, refreshFromApi]); // Run again when date changes.

  useEffect(() => { // Run timer when page opens.
    const timer = setInterval(() => setNow(Date.now()), 1000); // Update time every 1 second.
    return () => clearInterval(timer); // Stop timer when page closes.
  }, []); // Empty list means run only once on open.

  const holdExpired = hold !== null && now >= hold.expiresAt; // True when hold time is finished.
  const offerExpired = offer !== null && now >= offer.expiresAt; // True when offer time is finished.
  const holdSecondsLeft = hold ? Math.max(0, Math.ceil((hold.expiresAt - now) / 1000)) : 0; // Seconds left in hold.
  const offerSecondsLeft = offer ? Math.max(0, Math.ceil((offer.expiresAt - now) / 1000)) : 0; // Seconds left in offer.
  const visibleDoctors: Doctor[] = mode === "api" ? apiDoctors : doctors; // Show API doctors in database mode, demo doctors otherwise.

  async function pickSlot(doctorId: number, slot: string) { // Runs when user clicks a free slot.
    if (mode === "api") { // Real database mode: save hold in database first.
      const response = await fetch("/api/holds", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doctorId, date, slot, patientName }) }); // Ask API to hold slot for 5 minutes.
      const data = await response.json(); // Read hold answer as JSON.
      if (!response.ok) { setMessage(data.error ?? "Could not hold slot."); refreshFromApi(date); return; } // Slot taken means show error and reload free slots.
    } // End of database hold check.
    setHold(makeHold(doctorId, slot, Date.now())); // Hold this slot for 5 minutes on page countdown.
    setMessage(`Slot ${slot} held for you for 5 minutes. Confirm booking now.`); // Tell user slot is held.
    if (mode === "api") refreshFromApi(date); // Reload so held slot disappears for everyone.
  } // End of pickSlot function.

  async function confirmBooking() { // Runs when user clicks confirm button.
    if (!hold) return; // No hold means nothing to confirm.
    const patient = { name: patientName, phone: patientPhone, reason: patientReason }; // Take patient details from form boxes.
    const error = validatePatient(patient); // Check name, phone and reason are correct.
    if (error) { setMessage(error); return; } // Wrong details means show error, hold stays, booking not saved.
    const doctor = visibleDoctors.find((item) => item.id === hold.doctorId); // Find doctor of this hold.
    if (!doctor) return; // Doctor not found means stop.
    if (mode === "api") { // Real database mode: save booking through API.
      if (holdExpired) { setMessage("Hold expired. Please pick a slot again."); setHold(null); refreshFromApi(date); return; } // Expired hold cannot book.
      const response = await fetch("/api/appointments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doctorId: doctor.id, date, slot: hold.slot, patient: cleanPatient(patient) }) }); // Ask API to save booking safely.
      const data = await response.json(); // Read booking answer as JSON.
      if (!response.ok) { setMessage(data.error ?? "Could not book appointment."); refreshFromApi(date); return; } // Taken slot or wrong details means show API error.
      setMessage(`Booked: ${cleanPatient(patient).name} with ${doctor.name} on ${date} at ${hold.slot}.`); // Tell user database booking is done.
      setHold(null); // Clear hold after booking.
      setPatientName(""); setPatientPhone(""); setPatientReason(""); // Clear form boxes for next patient.
      refreshFromApi(date); // Reload doctors, bookings and waitlist from database.
      return; // Database booking finished, demo code below is not needed.
    } // End of database booking branch.
    const allBooked = booked[doctor.id] || []; // All booked times for this doctor.
    const newBooked = confirmHold(allBooked, hold, Date.now()); // Try to turn hold into booking.
    if (newBooked.length === allBooked.length) { // Same length means booking did not happen.
      setMessage("Hold expired. Please pick a slot again."); // Tell user hold expired.
      setHold(null); // Clear expired hold.
      return; // Stop here.
    } // End of failed booking check.
    setBooked({ ...booked, [doctor.id]: newBooked }); // Save new booking in page memory.
    setBookingDetails({ ...bookingDetails, [`${doctor.id}-${hold.slot}`]: cleanPatient(patient) }); // Save patient details with this booking.
    setMessage(`Booked: ${cleanPatient(patient).name} with ${doctor.name} at ${hold.slot}.`); // Tell user booking is done with patient name.
    setHold(null); // Clear hold after booking.
    setPatientName(""); setPatientPhone(""); setPatientReason(""); // Clear form boxes for next patient.
  } // End of confirmBooking function.

  async function joinDoctorWaitlist(doctorId: number) { // Runs when user clicks join waitlist for one doctor.
    const doctor = visibleDoctors.find((item) => item.id === doctorId); // Find doctor user wants to wait for.
    if (!doctor) return; // Doctor not found means stop.
    if (mode === "api") { // Real database mode: save waitlist entry through API.
      const response = await fetch("/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doctorId, date, patientName, patientPhone }) }); // Ask API to add patient to waiting line.
      const data = await response.json(); // Read waitlist answer as JSON.
      if (!response.ok) { setMessage(data.error ?? "Could not join waitlist."); return; } // Empty name or duplicate join means show API error.
      setMessage(`${patientName.trim()} joined waitlist for ${doctor.name} on ${date}.`); // Tell user database waitlist join is done.
      setPatientName(""); // Clear name box for next patient.
      refreshFromApi(date); // Reload waitlist from database.
      return; // Database waitlist finished, demo code below is not needed.
    } // End of database waitlist branch.
    const newList = joinWaitlist(waitlist, doctorId, patientName); // Try to add typed name to waitlist.
    if (newList.length === waitlist.length) { // Same length means name was empty or already waiting.
      setMessage("Write your name first, or you are already in this waitlist."); // Tell user why join failed.
      return; // Stop here.
    } // End of failed join check.
    setWaitlist(newList); // Save updated waitlist in page memory.
    const position = newList.filter((entry) => entry.doctorId === doctorId).length; // Count waiting patients for this doctor.
    setMessage(`${patientName.trim()} joined waitlist for ${doctor.name}. Position ${position}.`); // Tell user join is done with position.
    setPatientName(""); // Clear name box for next patient.
  } // End of joinDoctorWaitlist function.

  function passOfferToNext(currentOffer: Offer, currentList: WaitlistEntry[], reason: string) { // Remove offered patient and offer slot to next patient.
    const remaining = removeFromWaitlist(currentList, currentOffer.doctorId, currentOffer.patientName); // Remove patient who declined or expired.
    const nextOffer = makeOffer(remaining, currentOffer.doctorId, currentOffer.slot, Date.now()); // Offer same slot to next waiting patient.
    setWaitlist(remaining); // Save waitlist without removed patient.
    setOffer(nextOffer); // Save next offer, or null if nobody else is waiting.
    setMessage(nextOffer ? `${reason} Slot ${currentOffer.slot} now offered to ${nextOffer.patientName} for 5 minutes.` : `${reason} Nobody else is waiting, slot ${currentOffer.slot} is free again.`); // Tell user next patient or free slot.
  } // End of passOfferToNext function.

  async function cancelBooking(doctorId: number, slot: string, appointmentId?: number) { // Runs when user clicks cancel on a booked slot.
    if (mode === "api" && appointmentId) { // Real database mode: cancel booking through API.
      const response = await fetch(`/api/appointments?id=${appointmentId}`, { method: "DELETE" }); // Ask API to cancel this booking id.
      const data = await response.json(); // Read cancel answer as JSON.
      if (!response.ok) { setMessage(data.error ?? "Could not cancel appointment."); return; } // Missing booking means show API error.
      setMessage(`Booking cancelled. Slot ${slot} on ${date} is free again.`); // Tell user database cancel is done.
      refreshFromApi(date); // Reload free slots, bookings and waitlist.
      return; // Database cancel finished, demo code below is not needed.
    } // End of database cancel branch.
    if (offer && !offerExpired) { // One offer is already running.
      setMessage("Finish current waitlist offer first, then cancel another booking."); // Tell user to accept or decline current offer first.
      return; // Stop here, do not cancel yet.
    } // End of current offer check.
    const doctor = visibleDoctors.find((item) => item.id === doctorId); // Find doctor of cancelled booking.
    if (!doctor) return; // Doctor not found means stop.
    const newBooked = (booked[doctorId] || []).filter((time) => time !== slot); // Remove cancelled time from booked list.
    setBooked({ ...booked, [doctorId]: newBooked }); // Save booked list without cancelled slot.
    const detailsCopy = { ...bookingDetails }; delete detailsCopy[`${doctorId}-${slot}`]; setBookingDetails(detailsCopy); // Remove patient details of cancelled booking.
    const newOffer = makeOffer(waitlist, doctorId, slot, Date.now()); // Offer cancelled slot to first waiting patient.
    setOffer(newOffer); // Save offer, or null if nobody is waiting.
    setMessage(newOffer ? `Booking cancelled. Slot ${slot} offered to ${newOffer.patientName} for 5 minutes.` : `Booking cancelled. Slot ${slot} is free again.`); // Tell user offer or free slot.
  } // End of cancelBooking function.

  function acceptCurrentOffer() { // Runs when offered patient clicks accept.
    if (!offer) return; // No offer means nothing to accept.
    const doctor = visibleDoctors.find((item) => item.id === offer.doctorId); // Find doctor of this offer.
    if (!doctor) return; // Doctor not found means stop.
    const allBooked = booked[doctor.id] || []; // All booked times for this doctor.
    const newBooked = acceptOffer(allBooked, offer, Date.now()); // Try to turn offer into booking.
    if (newBooked.length === allBooked.length) { // Same length means offer expired or slot already booked.
      passOfferToNext(offer, waitlist, "Offer expired."); // Pass slot to next waiting patient.
      return; // Stop here.
    } // End of failed accept check.
    setBooked({ ...booked, [doctor.id]: newBooked }); // Save accepted slot as booking.
    setBookingDetails({ ...bookingDetails, [`${doctor.id}-${offer.slot}`]: { name: offer.patientName, phone: patientPhone.trim() || "From waitlist", reason: patientReason.trim() || "Waitlist booking" } }); // Save booking with waitlist patient name.
    setWaitlist(removeFromWaitlist(waitlist, offer.doctorId, offer.patientName)); // Remove accepted patient from waitlist.
    setMessage(`Booked from waitlist: ${offer.patientName} with ${doctor.name} at ${offer.slot}.`); // Tell user waitlist booking is done.
    setOffer(null); // Clear offer after booking.
  } // End of acceptCurrentOffer function.

  function declineCurrentOffer() { // Runs when offered patient clicks decline.
    if (!offer) return; // No offer means nothing to decline.
    passOfferToNext(offer, waitlist, `${offer.patientName} declined.`); // Remove this patient and offer to next patient.
  } // End of declineCurrentOffer function.

  useEffect(() => { // Watch offer expiry every second.
    if (offer && offerExpired) passOfferToNext(offer, waitlist, "Offer expired."); // Expired offer passes to next patient automatically.
  }, [now]); // Run again when current time changes.

  return ( // Start showing page.
    <main> {/* Main content area. */}
      <h1>Book a Doctor Appointment</h1> {/* Page heading. */}
      <p>Pick a date and free slot, fill patient name, phone and reason in 5 minutes, then confirm. Or join waitlist.</p> {/* Simple instruction. */}
      <p className="message">{mode === "api" ? `Live database mode for ${date}. Bookings are saved permanently.` : mode === "loading" ? "Loading doctors…" : "Demo mode: database is not connected yet, bookings stay in page memory only."}</p> {/* Honest mode banner, no fake live claim. */}
      <div className="form"> {/* Date and patient details form boxes. */}
        <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setDate(event.target.value)} /> {/* Appointment date box, past dates blocked. */}
        <input value={patientName} onChange={(event) => setPatientName(event.target.value)} placeholder="Patient name" /> {/* Name box, also used for waitlist. */}
        <input value={patientPhone} onChange={(event) => setPatientPhone(event.target.value)} placeholder="Phone, like 03001234567" /> {/* Phone box. */}
        <input value={patientReason} onChange={(event) => setPatientReason(event.target.value)} placeholder="Reason for visit" /> {/* Reason box. */}
      </div> {/* End of patient form boxes. */}
      {message && <p className="message">{message}</p>} {/* Show message only if message exists. */}
      {hold && !holdExpired && <p className="message">Slot {hold.slot} held, ends in {holdSecondsLeft} seconds. Fill form above, then <button onClick={confirmBooking}>Confirm booking</button></p>} {/* Show hold countdown and confirm button. */}
      {holdExpired && <p className="message">Hold expired. Slot is free again, please pick again.</p>} {/* Show hold expired message. */}
      {offer && !offerExpired && <p className="message">Offer for {offer.patientName}: slot {offer.slot}, ends in {offerSecondsLeft} seconds. <button onClick={acceptCurrentOffer}>Accept</button> <button onClick={declineCurrentOffer}>Decline</button></p>} {/* Show offer countdown with accept and decline buttons. */}
      {visibleDoctors.map((doctor) => { // Repeat card for each doctor.
        const allBooked = booked[doctor.id] || []; // Demo booked times for this doctor.
        const blocked = [...(hold && !holdExpired ? [hold] : []), ...(offer && !offerExpired ? [offer] : [])]; // Live hold and live offer both block their slot.
        const taken = takenSlots(allBooked, blocked, doctor.id, now); // Taken times: booked plus live hold and offer.
        const apiDoctor = mode === "api" ? apiDoctors.find((item) => item.id === doctor.id) : undefined; // Same doctor from API, with server free slots.
        const slots = apiDoctor ? apiDoctor.freeSlots.filter((slot) => !(hold && !holdExpired && hold.doctorId === doctor.id && hold.slot === slot)) : makeSlots(doctor.startHour, doctor.endHour, taken); // API free slots in database mode, demo slots otherwise.
        const waiting = waitlist.filter((entry) => entry.doctorId === doctor.id); // Demo waiting patients for this doctor, in order.
        const doctorAppointments = apiAppointments[doctor.id] || []; // Database bookings for this doctor and date.
        const doctorWaitlist = apiWaitlist[doctor.id] || []; // Database waitlist for this doctor and date.
        return ( // Show this doctor card.
          <section className="card" key={doctor.id}> {/* Card, key = unique doctor id. */}
            <h2>{doctor.name}</h2> {/* Doctor name. */}
            <p>{doctor.specialty}</p> {/* Doctor specialty. */}
            <div className="slots"> {/* Row of free slot buttons. */}
              {slots.map((slot) => ( // Repeat button for each free slot.
                <button className="slot" key={slot} onClick={() => pickSlot(doctor.id, slot)}>{slot}</button> // Click button to hold this slot.
              ))} {/* End of free slots repeat. */}
            </div> {/* End of free slots row. */}
            {mode === "api" ? ( // Database mode shows real bookings with real cancel ids.
              <div>Booked: {doctorAppointments.length ? doctorAppointments.map((appointment) => ( // Repeat each database booking.
                <p key={appointment.id}>{appointment.slot} — {appointment.patient_name}, {appointment.patient_phone}, {appointment.reason} <button className="booked" onClick={() => cancelBooking(doctor.id, appointment.slot, appointment.id)}>Cancel</button></p> // Show time, patient details and cancel button.
              )) : "none"}</div> // End of database booked list.
            ) : ( // Demo mode shows page-memory bookings.
              <div>Booked: {allBooked.length ? allBooked.map((slot) => { // Repeat each booked time.
                const details = bookingDetails[`${doctor.id}-${slot}`]; // Patient details of this booking, if saved.
                return <p key={slot}>{slot} — {details ? `${details.name}, ${details.phone}, ${details.reason}` : "Demo booking"} <button className="booked" onClick={() => cancelBooking(doctor.id, slot)}>Cancel</button></p>; // Show time, patient details and cancel button.
              }) : "none"}</div> // End of demo booked list.
            )} {/* End of booked list with patient details. */}
            <p>Waitlist: {mode === "api" ? (doctorWaitlist.length ? doctorWaitlist.map((entry) => entry.patient_name).join(", ") : "empty") : (waiting.length ? waiting.map((entry) => entry.patientName).join(", ") : "empty")} <button onClick={() => joinDoctorWaitlist(doctor.id)}>Join waitlist</button></p> {/* Waiting names in order plus join button. */}
          </section> // End of doctor card.
        ); // End of card return.
      })} {/* End of doctors repeat. */}
    </main> // End of main content.
  ); // End of page return.
} // End of home page function.
