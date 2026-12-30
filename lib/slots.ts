// Step 1 flow: LOGIC second. This file makes free time slots.
// Rule: one visit = 30 minutes, then 10 minutes buffer gap.
export function makeSlots(startHour: number, endHour: number, booked: string[]): string[] { // Make free slots for one doctor.
  const slots: string[] = []; // Empty list, we add free times here.
  const visit = 30; // One visit takes 30 minutes.
  const buffer = 10; // Gap after each visit is 10 minutes.
  let time = startHour * 60; // Start time in minutes, 9*60 = 540.
  const end = endHour * 60; // End time in minutes, 13*60 = 780.
  while (time + visit <= end) { // Repeat while a full visit fits.
    const hour = Math.floor(time / 60); // Get hour part, 540/60 = 9.
    const minute = time % 60; // Get minute part, 540%60 = 0.
    const label = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`; // Make text like "09:00".
    if (!booked.includes(label)) slots.push(label); // Add slot only if not booked.
    time += visit + buffer; // Move to next slot, 30+10 = 40 minutes later.
  } // End of while loop.
  return slots; // Give free slots back to the page.
} // End of makeSlots function.
