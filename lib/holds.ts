// Step 2 flow: LOGIC. This file holds a slot for 5 minutes.
// Simple meaning: you pick a time, we keep it only for you for 5 minutes.
export type Hold = { // Shape of one hold.
  doctorId: number; // Which doctor this hold is for.
  slot: string; // Which time is held, like "09:00".
  expiresAt: number; // Time in milliseconds when hold ends.
}; // End of Hold shape.

export function makeHold(doctorId: number, slot: string, now: number): Hold { // Make a new 5-minute hold.
  const fiveMinutes = 5 * 60 * 1000; // 5 minutes changed to milliseconds.
  return { doctorId, slot, expiresAt: now + fiveMinutes }; // Hold ends 5 minutes from now.
} // End of makeHold function.

export function isHoldActive(hold: Hold, now: number): boolean { // Check if hold is still alive.
  return now < hold.expiresAt; // True if now is before end time, false if expired.
} // End of isHoldActive function.

export function takenSlots(booked: string[], holds: Hold[], doctorId: number, now: number): string[] { // Make list of times that cannot be picked.
  const held = holds.filter((hold) => hold.doctorId === doctorId && isHoldActive(hold, now)); // Keep only this doctor's live holds.
  return [...booked, ...held.map((hold) => hold.slot)]; // Booked times plus held times are taken.
} // End of takenSlots function.

export function confirmHold(booked: string[], hold: Hold, now: number): string[] { // Turn a live hold into a real booking.
  if (!isHoldActive(hold, now)) return booked; // Expired hold cannot book, booked list stays same.
  if (booked.includes(hold.slot)) return booked; // Already booked time cannot book again.
  return [...booked, hold.slot]; // Add held time to booked list.
} // End of confirmHold function.
