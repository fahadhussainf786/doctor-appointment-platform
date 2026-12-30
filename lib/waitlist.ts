// Step 3 flow: LOGIC. This file manages the waitlist queue.
// Simple meaning: patients wait in line, first patient gets cancelled slot first.
export type WaitlistEntry = { // Shape of one waiting patient.
  doctorId: number; // Which doctor this patient is waiting for.
  patientName: string; // Name of the waiting patient.
}; // End of WaitlistEntry shape.

export type Offer = { // Shape of one slot offer to a patient.
  doctorId: number; // Which doctor this offer is for.
  slot: string; // Which cancelled time is offered, like "09:40".
  patientName: string; // Which patient can accept this offer.
  expiresAt: number; // Time in milliseconds when offer ends.
}; // End of Offer shape.

export function joinWaitlist(list: WaitlistEntry[], doctorId: number, patientName: string): WaitlistEntry[] { // Add one patient to waitlist.
  const name = patientName.trim(); // Remove extra spaces from name.
  if (!name) return list; // Empty name cannot join, list stays same.
  const alreadyWaiting = list.some((entry) => entry.doctorId === doctorId && entry.patientName === name); // Check same patient already waiting for same doctor.
  if (alreadyWaiting) return list; // Same patient cannot join twice for same doctor.
  return [...list, { doctorId, patientName: name }]; // Add patient at end of line.
} // End of joinWaitlist function.

export function makeOffer(list: WaitlistEntry[], doctorId: number, slot: string, now: number): Offer | null { // Offer cancelled slot to first waiting patient.
  const first = list.find((entry) => entry.doctorId === doctorId); // Find first patient waiting for this doctor.
  if (!first) return null; // Nobody waiting means no offer.
  const fiveMinutes = 5 * 60 * 1000; // Accept window is 5 minutes in milliseconds.
  return { doctorId, slot, patientName: first.patientName, expiresAt: now + fiveMinutes }; // Offer ends 5 minutes from now.
} // End of makeOffer function.

export function isOfferActive(offer: Offer, now: number): boolean { // Check if offer is still alive.
  return now < offer.expiresAt; // True if now is before end time, false if expired.
} // End of isOfferActive function.

export function acceptOffer(booked: string[], offer: Offer, now: number): string[] { // Turn accepted offer into real booking.
  if (!isOfferActive(offer, now)) return booked; // Expired offer cannot book, booked list stays same.
  if (booked.includes(offer.slot)) return booked; // Already booked time cannot book again.
  return [...booked, offer.slot]; // Add offered time to booked list.
} // End of acceptOffer function.

export function removeFromWaitlist(list: WaitlistEntry[], doctorId: number, patientName: string): WaitlistEntry[] { // Remove one patient from waitlist.
  return list.filter((entry) => !(entry.doctorId === doctorId && entry.patientName === patientName)); // Keep everyone except this patient for this doctor.
} // End of removeFromWaitlist function.
