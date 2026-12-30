// Tests check our hold logic is correct.
import test from "node:test"; // Node built-in test tool.
import assert from "node:assert"; // Tool to check expected result.
import { makeHold, isHoldActive, takenSlots, confirmHold } from "../lib/holds.ts"; // Our hold logic to test.
import { makeSlots } from "../lib/slots.ts"; // Our slot logic, to check booked slot disappears.

test("hold is active for 5 minutes then expires", () => { // Test 1: hold life time.
  const now = 1000000; // Fake start time for test.
  const hold = makeHold(1, "09:00", now); // Hold doctor 1 at 09:00.
  assert.equal(isHoldActive(hold, now + 4 * 60 * 1000), true); // After 4 minutes hold is still alive.
  assert.equal(isHoldActive(hold, now + 6 * 60 * 1000), false); // After 6 minutes hold is expired.
}); // End of test 1.

test("held slot is taken, expired hold frees slot", () => { // Test 2: hold blocks then frees.
  const now = 1000000; // Fake start time for test.
  const hold = makeHold(1, "09:00", now); // Hold doctor 1 at 09:00.
  assert.deepEqual(takenSlots([], [hold], 1, now), ["09:00"]); // Live hold makes 09:00 taken.
  assert.deepEqual(takenSlots([], [hold], 1, now + 6 * 60 * 1000), []); // Expired hold frees 09:00 again.
}); // End of test 2.

test("confirm booking makes slot disappear", () => { // Test 3: confirm booking.
  const now = 1000000; // Fake start time for test.
  const hold = makeHold(1, "09:00", now); // Hold doctor 1 at 09:00.
  const booked = confirmHold([], hold, now); // Confirm hold into booking.
  assert.deepEqual(booked, ["09:00"]); // Booked list now has 09:00.
  assert.deepEqual(makeSlots(9, 11, booked), ["09:40", "10:20"]); // 09:00 disappears from free slots.
}); // End of test 3.

test("expired hold cannot confirm booking", () => { // Test 4: late confirm fails.
  const now = 1000000; // Fake start time for test.
  const hold = makeHold(1, "09:00", now); // Hold doctor 1 at 09:00.
  assert.deepEqual(confirmHold([], hold, now + 6 * 60 * 1000), []); // Expired hold adds nothing to booked.
}); // End of test 4.
