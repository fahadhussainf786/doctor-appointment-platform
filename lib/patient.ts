// Step 4 flow: LOGIC. This file checks patient details from the form.
// Simple meaning: name, phone and reason must be correct before booking.
export type Patient = { // Shape of one patient details.
  name: string; // Patient full name.
  phone: string; // Patient phone number.
  reason: string; // Reason for doctor visit.
}; // End of Patient shape.

export function validatePatient(patient: Patient): string | null { // Check patient details, return error text or null if correct.
  const name = patient.name.trim(); // Remove extra spaces from name.
  const phone = patient.phone.trim(); // Remove extra spaces from phone.
  const reason = patient.reason.trim(); // Remove extra spaces from reason.
  if (name.length < 2) return "Write patient name."; // Name must have at least 2 letters.
  const digits = phone.replace(/[^0-9]/g, ""); // Keep only numbers from phone, remove plus, spaces and dashes.
  if (digits.length < 10 || digits.length > 15) return "Write correct phone number, 10 to 15 digits."; // Phone must have 10 to 15 digits.
  if (reason.length < 3) return "Write reason for visit."; // Reason must have at least 3 letters.
  return null; // Null means all details are correct.
} // End of validatePatient function.

export function cleanPatient(patient: Patient): Patient { // Remove extra spaces before saving patient.
  return { name: patient.name.trim(), phone: patient.phone.trim(), reason: patient.reason.trim() }; // Give clean name, phone and reason.
} // End of cleanPatient function.
