// Step 4 flow: UI last. Hold slot, fill patient form, confirm booking.
"use client"; // This page runs in browser, because click needs state.
import { useEffect, useState } from "react"; // React tools to remember and update screen.
import { doctors } from "../lib/doctors"; // Get doctor data.
import { makeSlots } from "../lib/slots"; // Get free slot logic.
import { makeHold, takenSlots, confirmHold, type Hold } from "../lib/holds"; // Get hold logic.
import { joinWaitlist, makeOffer, acceptOffer, removeFromWaitlist, type Offer, type WaitlistEntry } from "../lib/waitlist"; // Get waitlist logic.
import { validatePatient, cleanPatient, type Patient } from "../lib/patient"; // Get patient form check logic.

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

  useEffect(() => { // Run timer when page opens.
    const timer = setInterval(() => setNow(Date.now()), 1000); // Update time every 1 second.
    return () => clearInterval(timer); // Stop timer when page closes.
  }, []); // Empty list means run only once on open.

  const holdExpired = hold !== null && now >= hold.expiresAt; // True when hold time is finished.
  const offerExpired = offer !== null && now >= offer.expiresAt; // True when offer time is finished.
  const holdSecondsLeft = hold ? Math.max(0, Math.ceil((hold.expiresAt - now) / 1000)) : 0; // Seconds left in hold.
  const offerSecondsLeft = offer ? Math.max(0, Math.ceil((offer.expiresAt - now) / 1000)) : 0; // Seconds left in offer.

  function pickSlot(doctorId: number, slot: string) { // Runs when user clicks a free slot.
    setHold(makeHold(doctorId, slot, Date.now())); // Hold this slot for 5 minutes.
    setMessage(`Slot ${slot} held for you for 5 minutes. Confirm booking now.`); // Tell user slot is held.
  } // End of pickSlot function.

  function confirmBooking() { // Runs when user clicks confirm button.
    if (!hold) return; // No hold means nothing to confirm.
    const patient = { name: patientName, phone: patientPhone, reason: patientReason }; // Take patient details from form boxes.
    const error = validatePatient(patient); // Check name, phone and reason are correct.
    if (error) { setMessage(error); return; } // Wrong details means show error, hold stays, booking not saved.
    const doctor = doctors.find((item) => item.id === hold.doctorId); // Find doctor of this hold.
    if (!doctor) return; // Doctor not found means stop.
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

  function joinDoctorWaitlist(doctorId: number) { // Runs when user clicks join waitlist for one doctor.
    const doctor = doctors.find((item) => item.id === doctorId); // Find doctor user wants to wait for.
    if (!doctor) return; // Doctor not found means stop.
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

  function cancelBooking(doctorId: number, slot: string) { // Runs when user clicks cancel on a booked slot.
    if (offer && !offerExpired) { // One offer is already running.
      setMessage("Finish current waitlist offer first, then cancel another booking."); // Tell user to accept or decline current offer first.
      return; // Stop here, do not cancel yet.
    } // End of current offer check.
    const doctor = doctors.find((item) => item.id === doctorId); // Find doctor of cancelled booking.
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
    const doctor = doctors.find((item) => item.id === offer.doctorId); // Find doctor of this offer.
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
      <p>Pick a free slot, fill patient name, phone and reason in 5 minutes, then confirm. Or join waitlist.</p> {/* Simple instruction. */}
      <div className="form"> {/* Patient details form boxes. */}
        <input value={patientName} onChange={(event) => setPatientName(event.target.value)} placeholder="Patient name" /> {/* Name box, also used for waitlist. */}
        <input value={patientPhone} onChange={(event) => setPatientPhone(event.target.value)} placeholder="Phone, like 03001234567" /> {/* Phone box. */}
        <input value={patientReason} onChange={(event) => setPatientReason(event.target.value)} placeholder="Reason for visit" /> {/* Reason box. */}
      </div> {/* End of patient form boxes. */}
      {message && <p className="message">{message}</p>} {/* Show message only if message exists. */}
      {hold && !holdExpired && <p className="message">Slot {hold.slot} held, ends in {holdSecondsLeft} seconds. Fill form above, then <button onClick={confirmBooking}>Confirm booking</button></p>} {/* Show hold countdown and confirm button. */}
      {holdExpired && <p className="message">Hold expired. Slot is free again, please pick again.</p>} {/* Show hold expired message. */}
      {offer && !offerExpired && <p className="message">Offer for {offer.patientName}: slot {offer.slot}, ends in {offerSecondsLeft} seconds. <button onClick={acceptCurrentOffer}>Accept</button> <button onClick={declineCurrentOffer}>Decline</button></p>} {/* Show offer countdown with accept and decline buttons. */}
      {doctors.map((doctor) => { // Repeat card for each doctor.
        const allBooked = booked[doctor.id] || []; // Booked times for this doctor.
        const blocked = [...(hold && !holdExpired ? [hold] : []), ...(offer && !offerExpired ? [offer] : [])]; // Live hold and live offer both block their slot.
        const taken = takenSlots(allBooked, blocked, doctor.id, now); // Taken times: booked plus live hold and offer.
        const slots = makeSlots(doctor.startHour, doctor.endHour, taken); // Make free slots after removing taken times.
        const waiting = waitlist.filter((entry) => entry.doctorId === doctor.id); // Waiting patients for this doctor, in order.
        return ( // Show this doctor card.
          <section className="card" key={doctor.id}> {/* Card, key = unique doctor id. */}
            <h2>{doctor.name}</h2> {/* Doctor name. */}
            <p>{doctor.specialty}</p> {/* Doctor specialty. */}
            <div className="slots"> {/* Row of free slot buttons. */}
              {slots.map((slot) => ( // Repeat button for each free slot.
                <button className="slot" key={slot} onClick={() => pickSlot(doctor.id, slot)}>{slot}</button> // Click button to hold this slot.
              ))} {/* End of free slots repeat. */}
            </div> {/* End of free slots row. */}
            <div>Booked: {allBooked.length ? allBooked.map((slot) => { // Repeat each booked time.
              const details = bookingDetails[`${doctor.id}-${slot}`]; // Patient details of this booking, if saved.
              return <p key={slot}>{slot} — {details ? `${details.name}, ${details.phone}, ${details.reason}` : "Demo booking"} <button className="booked" onClick={() => cancelBooking(doctor.id, slot)}>Cancel</button></p>; // Show time, patient details and cancel button.
            }) : "none"}</div> {/* End of booked list with patient details. */}
            <p>Waitlist: {waiting.length ? waiting.map((entry) => entry.patientName).join(", ") : "empty"} <button onClick={() => joinDoctorWaitlist(doctor.id)}>Join waitlist</button></p> {/* Waiting names in order plus join button. */}
          </section> // End of doctor card.
        ); // End of card return.
      })} {/* End of doctors repeat. */}
    </main> // End of main content.
  ); // End of page return.
} // End of home page function.
