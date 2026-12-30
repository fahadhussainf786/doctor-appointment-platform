// Tests check our slot logic is correct.
import test from "node:test"; // Node built-in test tool.
import assert from "node:assert"; // Tool to check expected result.
import { makeSlots } from "../lib/slots.ts"; // Our slot logic to test.

test("makes slots with 10 minute buffer", () => { // Test 1: buffer gap.
  const slots = makeSlots(9, 11, []); // Doctor works 9 to 11, nothing booked.
  assert.deepEqual(slots, ["09:00", "09:40", "10:20"]); // 30 visit + 10 buffer each time.
}); // End of test 1.

test("removes booked slot", () => { // Test 2: booked time hidden.
  const slots = makeSlots(9, 11, ["09:40"]); // 09:40 is already booked.
  assert.deepEqual(slots, ["09:00", "10:20"]); // Booked slot is not shown.
}); // End of test 2.

test("no slot if visit does not fit", () => { // Test 3: short work time.
  const slots = makeSlots(9, 9, []); // Start and end same, no time.
  assert.deepEqual(slots, []); // No slots should come.
}); // End of test 3.
