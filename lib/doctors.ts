// Step 1 flow: DATA first. This file only holds doctor data.
export type Doctor = { // Shape of one doctor.
  id: number; // Unique number for this doctor.
  name: string; // Doctor name shown on screen.
  specialty: string; // Doctor field, like Cardiologist.
  startHour: number; // Work start hour, 9 means 9:00 AM.
  endHour: number; // Work end hour, 17 means 5:00 PM.
  booked: string[]; // Already booked times, like "10:00".
}; // End of Doctor shape.

export const doctors: Doctor[] = [ // Demo doctors list.
  { id: 1, name: "Dr. Ayesha Khan", specialty: "Cardiologist", startHour: 9, endHour: 13, booked: ["09:40"] }, // Doctor 1, morning.
  { id: 2, name: "Dr. Bilal Ahmed", specialty: "Dermatologist", startHour: 10, endHour: 14, booked: ["11:20"] }, // Doctor 2, midday.
  { id: 3, name: "Dr. Sara Malik", specialty: "Pediatrician", startHour: 14, endHour: 18, booked: [] }, // Doctor 3, evening.
]; // End of doctors list.
