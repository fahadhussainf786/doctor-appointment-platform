// New frontend UI file: patient books a doctor at /book, old page unchanged.
"use client"; // This page runs in browser because clicks need state.
import { useCallback, useEffect, useState } from "react"; // React tools to remember and update screen.
import { doctors, type Doctor } from "../../lib/doctors"; // Reuse old demo doctors, old file unchanged.
import { makeSlots } from "../../lib/slots"; // Reuse old free slot logic.
import { makeHold, takenSlots, confirmHold, type Hold } from "../../lib/holds"; // Reuse old 5-minute hold logic.
import { joinWaitlist, type WaitlistEntry } from "../../lib/waitlist"; // Reuse old waitlist logic.
import { validatePatient, cleanPatient } from "../../lib/patient"; // Reuse old patient form check.
import "./book.css"; // Load new booking page design.

type ApiDoctor = Doctor & { freeSlots: string[] }; // Doctor from API with free slots.
type ApiBooking = { id: number; slot: string; patient_name: string; patient_phone: string; reason: string }; // One booking row from API.
type ApiWaitlist = { id: number; patient_name: string }; // One waitlist row from API.
type MyBooking = { id: string; doctorId: number; doctorName: string; date: string; slot: string; name: string; phone: string; reason: string }; // One booking shown in My appointments.

export default function BookPage() { // New booking page function.
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10)); // Selected date, today first.
  const [search, setSearch] = useState(""); // Doctor search text typed by patient.
  const [specialty, setSpecialty] = useState(""); // Selected specialty filter, empty means all.
  const [selectedId, setSelectedId] = useState(doctors[0].id); // Selected doctor id, first doctor first.
  const [mode, setMode] = useState<"loading" | "api" | "demo">("loading"); // Api means database, demo means page memory.
  const [apiDoctors, setApiDoctors] = useState<ApiDoctor[]>([]); // Doctors loaded from API.
  const [apiBookings, setApiBookings] = useState<Record<number, ApiBooking[]>>({}); // API bookings grouped by doctor.
  const [apiWaitlist, setApiWaitlist] = useState<Record<number, ApiWaitlist[]>>({}); // API waitlist grouped by doctor.
  const [booked, setBooked] = useState<Record<number, string[]>>(() => Object.fromEntries(doctors.map((doctor) => [doctor.id, [...doctor.booked]]))); // Demo booked times by doctor.
  const [myBookings, setMyBookings] = useState<MyBooking[]>([]); // Demo bookings made by patient.
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]); // Demo waiting patients in order.
  const [hold, setHold] = useState<Hold | null>(null); // Current held slot, null means none.
  const [name, setName] = useState(""); // Patient name typed in form.
  const [phone, setPhone] = useState(""); // Patient phone typed in form.
  const [reason, setReason] = useState(""); // Visit reason typed in form.
  const [message, setMessage] = useState(""); // Message shown after every action.
  const [now, setNow] = useState(Date.now()); // Current time for hold countdown.

  const refresh = useCallback(async (selectedDate: string) => { // Load doctors, bookings and waitlist from API.
    try { // Try real database mode first.
      const doctorsResponse = await fetch(`/api/doctors?date=${selectedDate}`); // Ask API for doctors and free slots.
      if (!doctorsResponse.ok) throw new Error("Database not connected."); // No database means demo mode below.
      const doctorsData = await doctorsResponse.json(); // Read doctors answer.
      const loaded: ApiDoctor[] = doctorsData.doctors; // Doctors list from API.
      const bookings: Record<number, ApiBooking[]> = {}; // Empty bookings group to fill.
      const waiting: Record<number, ApiWaitlist[]> = {}; // Empty waitlist group to fill.
      for (const doctor of loaded) { // Load bookings and waitlist for each doctor.
        const bookingResponse = await fetch(`/api/appointments?doctorId=${doctor.id}&date=${selectedDate}`); // Ask API for doctor bookings.
        bookings[doctor.id] = (await bookingResponse.json()).appointments ?? []; // Save bookings, empty if none.
        const waitlistResponse = await fetch(`/api/waitlist?doctorId=${doctor.id}&date=${selectedDate}`); // Ask API for doctor waitlist.
        waiting[doctor.id] = (await waitlistResponse.json()).waitlist ?? []; // Save waitlist, empty if none.
      } // End of doctor loading loop.
      setApiDoctors(loaded); // Show API doctors on page.
      setApiBookings(bookings); // Show API bookings on page.
      setApiWaitlist(waiting); // Show API waitlist on page.
      setMode("api"); // Page is in live database mode.
    } catch { // Database missing comes here.
      setMode("demo"); // Use demo memory and say it clearly.
    } // End of try and catch.
  }, []); // Empty list means loader never changes.

  useEffect(() => { setHold(null); refresh(date); }, [date, refresh]); // Reload when date changes, clear old hold.
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []); // Update countdown every second.

  const allDoctors: Doctor[] = mode === "api" ? apiDoctors : doctors; // API doctors in live mode, demo doctors otherwise.
  const specialties = [...new Set(allDoctors.map((doctor) => doctor.specialty))]; // Unique specialty names for filter buttons.
  const visibleDoctors = allDoctors.filter((doctor) => `${doctor.name} ${doctor.specialty}`.toLowerCase().includes(search.toLowerCase()) && (!specialty || doctor.specialty === specialty)); // Doctors matching search and filter.
  const selected = allDoctors.find((doctor) => doctor.id === selectedId) ?? allDoctors[0]; // Selected doctor, first doctor as safe fallback.
  const holdExpired = hold !== null && now >= hold.expiresAt; // True when hold time finished.
  const holdSeconds = hold ? Math.max(0, Math.ceil((hold.expiresAt - now) / 1000)) : 0; // Seconds left in hold.
  const apiDoctor = apiDoctors.find((doctor) => doctor.id === selected?.id); // Selected doctor from API with free slots.
  const demoTaken = selected ? takenSlots(booked[selected.id] || [], hold && !holdExpired ? [hold] : [], selected.id, now) : []; // Demo taken times including live hold.
  const slots = !selected ? [] : mode === "api" && apiDoctor ? apiDoctor.freeSlots.filter((slot) => !(hold && !holdExpired && hold.doctorId === selected.id && hold.slot === slot)) : makeSlots(selected.startHour, selected.endHour, demoTaken); // Free slots from API or demo logic.
  const waitingNames = !selected ? [] : mode === "api" ? (apiWaitlist[selected.id] || []).map((entry) => entry.patient_name) : waitlist.filter((entry) => entry.doctorId === selected.id).map((entry) => entry.patientName); // Waiting names for selected doctor.
  const shownBookings: MyBooking[] = mode === "api" ? allDoctors.flatMap((doctor) => (apiBookings[doctor.id] || []).map((booking) => ({ id: String(booking.id), doctorId: doctor.id, doctorName: doctor.name, date, slot: booking.slot, name: booking.patient_name, phone: booking.patient_phone, reason: booking.reason }))) : myBookings; // Bookings list from API or demo memory.

  async function pickSlot(slot: string) { // Runs when patient clicks free slot.
    if (!selected) return; // No doctor means stop.
    if (mode === "api") { // Live mode saves hold in database first.
      const response = await fetch("/api/holds", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doctorId: selected.id, date, slot, patientName: name }) }); // Ask API to hold slot.
      const data = await response.json(); // Read hold answer.
      if (!response.ok) { setMessage(data.error ?? "Could not hold slot."); refresh(date); return; } // Taken slot shows error and reloads.
    } // End of live hold check.
    setHold(makeHold(selected.id, slot, Date.now())); // Start 5-minute countdown on page.
    setMessage(`Slot ${slot} held for 5 minutes. Fill form and confirm.`); // Tell patient slot is held.
    if (mode === "api") refresh(date); // Reload so held slot hides for everyone.
  } // End of pickSlot function.

  async function confirmBooking() { // Runs when patient confirms booking.
    if (!selected || !hold) return; // Doctor and hold are both required.
    const patient = { name, phone, reason }; // Patient details from form.
    const error = validatePatient(patient); // Check name, phone and reason.
    if (error) { setMessage(error); return; } // Wrong details show error, nothing saved.
    if (holdExpired) { setMessage("Hold expired. Pick a slot again."); setHold(null); refresh(date); return; } // Expired hold cannot book.
    if (mode === "api") { // Live mode saves booking in database.
      const response = await fetch("/api/appointments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doctorId: selected.id, date, slot: hold.slot, patient: cleanPatient(patient) }) }); // Ask API to save booking.
      const data = await response.json(); // Read booking answer.
      if (!response.ok) { setMessage(data.error ?? "Could not book."); refresh(date); return; } // Taken slot shows API error.
    } else { // Demo mode saves booking in page memory.
      const newBooked = confirmHold(booked[selected.id] || [], hold, Date.now()); // Turn live hold into booking.
      if (newBooked.length === (booked[selected.id] || []).length) { setMessage("Slot already booked. Pick another time."); return; } // Same length means booking failed.
      setBooked({ ...booked, [selected.id]: newBooked }); // Save booked time in demo memory.
      setMyBookings([...myBookings, { id: `${selected.id}-${date}-${hold.slot}`, doctorId: selected.id, doctorName: selected.name, date, slot: hold.slot, ...cleanPatient(patient) }]); // Add booking to My appointments.
    } // End of live or demo booking.
    setMessage(`Booked: ${cleanPatient(patient).name} with ${selected.name} on ${date} at ${hold.slot}.`); // Tell patient booking is done.
    setHold(null); setName(""); setPhone(""); setReason(""); // Clear hold and form for next patient.
    if (mode === "api") refresh(date); // Reload live bookings and slots.
  } // End of confirmBooking function.

  async function cancelBooking(booking: MyBooking) { // Runs when patient cancels booking.
    if (mode === "api") { // Live mode cancels in database.
      const response = await fetch(`/api/appointments?id=${booking.id}`, { method: "DELETE" }); // Ask API to cancel booking id.
      const data = await response.json(); // Read cancel answer.
      if (!response.ok) { setMessage(data.error ?? "Could not cancel."); return; } // Missing booking shows API error.
      refresh(date); // Reload free slots and bookings.
    } else { // Demo mode cancels in page memory.
      setBooked({ ...booked, [booking.doctorId]: (booked[booking.doctorId] || []).filter((slot) => slot !== booking.slot) }); // Remove booked time, slot becomes free.
      setMyBookings(myBookings.filter((item) => item.id !== booking.id)); // Remove booking from My appointments.
    } // End of live or demo cancel.
    setMessage(`Cancelled ${booking.slot} with ${booking.doctorName}. Slot is free again.`); // Tell patient cancel is done.
  } // End of cancelBooking function.

  async function joinSelectedWaitlist() { // Runs when patient joins waitlist.
    if (!selected) return; // No doctor means stop.
    if (!name.trim()) { setMessage("Write your name first."); return; } // Name is required for waitlist.
    if (mode === "api") { // Live mode saves waitlist in database.
      const response = await fetch("/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doctorId: selected.id, date, patientName: name, patientPhone: phone }) }); // Ask API to join waitlist.
      const data = await response.json(); // Read waitlist answer.
      if (!response.ok) { setMessage(data.error ?? "Could not join waitlist."); return; } // Duplicate join shows API error.
      refresh(date); // Reload waitlist names.
    } else { // Demo mode saves waitlist in page memory.
      const newList = joinWaitlist(waitlist, selected.id, name); // Try adding name to waiting line.
      if (newList.length === waitlist.length) { setMessage("You are already in this waitlist."); return; } // Same length means duplicate join.
      setWaitlist(newList); // Save updated waiting line.
    } // End of live or demo waitlist.
    setMessage(`${name.trim()} joined waitlist for ${selected.name} on ${date}.`); // Tell patient join is done.
    setName(""); // Clear name box.
  } // End of joinSelectedWaitlist function.

  return ( // Start showing new booking page.
    <div className="book-page"> {/* Full booking page wrapper. */}
      <header className="book-hero"> {/* Top heading area. */}
        <p className="book-logo">Doctor Appointment</p> {/* Small logo text. */}
        <h1>Book your doctor visit</h1> {/* Main page heading. */}
        <p>Choose a doctor, pick a free time, confirm in 5 minutes.</p> {/* Simple page instruction. */}
        <p className="book-mode">{mode === "api" ? `Live database mode · ${date}` : mode === "loading" ? "Loading doctors…" : "Demo mode · database not connected yet"}</p> {/* Honest live or demo label. */}
      </header> {/* End of top heading area. */}
      <section className="book-toolbar"> {/* Search, date and filter area. */}
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search doctor or specialty" /> {/* Doctor search box. */}
        <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setDate(event.target.value)} /> {/* Appointment date box. */}
        <button className={specialty === "" ? "book-chip active" : "book-chip"} onClick={() => setSpecialty("")}>All</button> {/* Show all specialties button. */}
        {specialties.map((item) => <button key={item} className={specialty === item ? "book-chip active" : "book-chip"} onClick={() => setSpecialty(item)}>{item}</button>)} {/* One filter button per specialty. */}
      </section> {/* End of toolbar area. */}
      {message && <p className="book-message">{message}</p>} {/* Show action message when present. */}
      <div className="book-layout"> {/* Doctors left, booking panel right. */}
        <section className="book-doctors"> {/* Doctor cards area. */}
          {visibleDoctors.map((doctor) => ( // Repeat one card per doctor.
            <article key={doctor.id} className={selected?.id === doctor.id ? "book-card selected" : "book-card"}> {/* One doctor card. */}
              <div className="book-avatar">{doctor.name.replace("Dr. ", "").split(" ").map((word) => word[0]).join("")}</div> {/* Doctor initials circle. */}
              <h2>{doctor.name}</h2> {/* Doctor name. */}
              <p className="book-specialty">{doctor.specialty}</p> {/* Doctor specialty. */}
              <p>{doctor.startHour}:00 – {doctor.endHour}:00 · 30 min visit</p> {/* Doctor working hours. */}
              <button className="book-button" onClick={() => { setSelectedId(doctor.id); setHold(null); }}>View free slots</button> {/* Select doctor button. */}
            </article> // End of doctor card.
          ))} {/* End of doctor cards repeat. */}
          {visibleDoctors.length === 0 && <p>No doctor matches your search.</p>} {/* Empty search message. */}
        </section> {/* End of doctor cards area. */}
        {selected && ( // Booking panel shows only when doctor exists.
          <section className="book-panel"> {/* Selected doctor booking panel. */}
            <h2>{selected.name}</h2> {/* Selected doctor name. */}
            <p className="book-specialty">{selected.specialty} · {date}</p> {/* Specialty and selected date. */}
            <h3>Free slots</h3> {/* Slots heading. */}
            <div className="book-slots"> {/* Free slot buttons area. */}
              {slots.map((slot) => <button key={slot} className={hold?.slot === slot ? "book-slot active" : "book-slot"} onClick={() => pickSlot(slot)}>{slot}</button>)} {/* One button per free slot. */}
              {slots.length === 0 && <p>No free slot. Join the waitlist below.</p>} {/* No slot message. */}
            </div> {/* End of free slot buttons. */}
            {hold && !holdExpired && <p className="book-message">Slot {hold.slot} held · {holdSeconds} seconds left</p>} {/* Hold countdown message. */}
            {holdExpired && <p className="book-message">Hold expired. Pick a slot again.</p>} {/* Hold expired message. */}
            <div className="book-form"> {/* Patient form area. */}
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Patient name" /> {/* Patient name box. */}
              <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone, like 03001234567" /> {/* Patient phone box. */}
              <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Reason for visit" /> {/* Visit reason box. */}
              <button className="book-button" disabled={!hold || holdExpired} onClick={confirmBooking}>Confirm booking</button> {/* Confirm booking button. */}
              <button className="book-button secondary" onClick={joinSelectedWaitlist}>Join waitlist</button> {/* Join waitlist button. */}
            </div> {/* End of patient form. */}
            <p>Waitlist: {waitingNames.length ? waitingNames.join(", ") : "empty"}</p> {/* Waiting names in order. */}
          </section> // End of booking panel.
        )} {/* End of selected doctor check. */}
      </div> {/* End of page layout. */}
      <section className="book-panel book-my"> {/* My appointments area. */}
        <h2>My appointments</h2> {/* My appointments heading. */}
        {shownBookings.map((booking) => ( // Repeat one row per booking.
          <div key={booking.id} className="book-booking"> {/* One booking row. */}
            <span>{booking.date} · {booking.slot} · {booking.doctorName} · {booking.name}</span> {/* Booking date, time, doctor and patient. */}
            <button className="book-cancel" onClick={() => cancelBooking(booking)}>Cancel</button> {/* Cancel booking button. */}
          </div> // End of booking row.
        ))} {/* End of bookings repeat. */}
        {shownBookings.length === 0 && <p>No appointment booked yet.</p>} {/* Empty bookings message. */}
      </section> {/* End of My appointments area. */}
    </div> // End of booking page wrapper.
  ); // End of page return.
} // End of BookPage function.
