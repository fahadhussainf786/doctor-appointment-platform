// Tests check our waitlist logic is correct.
import test from "node:test"; // Node built-in test tool.
import assert from "node:assert"; // Tool to check expected result.
import { joinWaitlist, makeOffer, isOfferActive, acceptOffer, removeFromWaitlist } from "../lib/waitlist.ts"; // Our waitlist logic to test.

test("join waitlist keeps order per doctor", () => { // Test 1: line order.
  let list = joinWaitlist([], 1, "Ali"); // Ali joins doctor 1 waitlist first.
  list = joinWaitlist(list, 1, "Sara"); // Sara joins doctor 1 waitlist second.
  list = joinWaitlist(list, 2, "Omar"); // Omar joins doctor 2 waitlist.
  assert.deepEqual(list, [ // Expected full waitlist.
    { doctorId: 1, patientName: "Ali" }, // Ali is first for doctor 1.
    { doctorId: 1, patientName: "Sara" }, // Sara is second for doctor 1.
    { doctorId: 2, patientName: "Omar" }, // Omar is waiting for doctor 2.
  ]); // End of expected waitlist.
}); // End of test 1.

test("empty name and duplicate cannot join", () => { // Test 2: bad joins rejected.
  const list = joinWaitlist([], 1, "Ali"); // Ali joins doctor 1.
  assert.deepEqual(joinWaitlist(list, 1, "  "), list); // Empty name adds nobody.
  assert.deepEqual(joinWaitlist(list, 1, "Ali"), list); // Same patient cannot join twice.
}); // End of test 2.

test("cancelled slot is offered to first patient only", () => { // Test 3: first patient gets offer.
  const now = 1000000; // Fake start time for test.
  let list = joinWaitlist([], 1, "Ali"); // Ali waits first for doctor 1.
  list = joinWaitlist(list, 1, "Sara"); // Sara waits second for doctor 1.
  const offer = makeOffer(list, 1, "09:40", now); // Cancelled 09:40 slot is offered.
  assert.equal(offer?.patientName, "Ali"); // Offer goes to Ali, not Sara.
  assert.equal(isOfferActive(offer!, now + 4 * 60 * 1000), true); // After 4 minutes offer is still alive.
  assert.equal(isOfferActive(offer!, now + 6 * 60 * 1000), false); // After 6 minutes offer is expired.
}); // End of test 3.

test("accept offer books the slot", () => { // Test 4: accept means booked.
  const now = 1000000; // Fake start time for test.
  const list = joinWaitlist([], 1, "Ali"); // Ali waits for doctor 1.
  const offer = makeOffer(list, 1, "09:40", now)!; // Offer cancelled slot to Ali.
  assert.deepEqual(acceptOffer([], offer, now), ["09:40"]); // Accept adds slot to booked list.
  assert.deepEqual(acceptOffer(["09:40"], offer, now), ["09:40"]); // Already booked slot cannot book twice.
}); // End of test 4.

test("decline passes offer to next patient", () => { // Test 5: decline means next person.
  const now = 1000000; // Fake start time for test.
  let list = joinWaitlist([], 1, "Ali"); // Ali waits first.
  list = joinWaitlist(list, 1, "Sara"); // Sara waits second.
  const firstOffer = makeOffer(list, 1, "09:40", now)!; // Offer goes to Ali first.
  list = removeFromWaitlist(list, firstOffer.doctorId, firstOffer.patientName); // Ali declines, so Ali leaves waitlist.
  const nextOffer = makeOffer(list, 1, "09:40", now); // Same slot is offered again.
  assert.equal(nextOffer?.patientName, "Sara"); // Now Sara gets the offer.
}); // End of test 5.

test("expired offer cannot book and passes to next patient", () => { // Test 6: expiry means next person.
  const now = 1000000; // Fake start time for test.
  let list = joinWaitlist([], 1, "Ali"); // Ali waits first.
  list = joinWaitlist(list, 1, "Sara"); // Sara waits second.
  const offer = makeOffer(list, 1, "09:40", now)!; // Offer goes to Ali first.
  const late = now + 6 * 60 * 1000; // Time after 5 minute window ends.
  assert.deepEqual(acceptOffer([], offer, late), []); // Expired offer adds nothing to booked.
  list = removeFromWaitlist(list, offer.doctorId, offer.patientName); // Expired patient leaves waitlist.
  assert.equal(makeOffer(list, 1, "09:40", late)?.patientName, "Sara"); // Next patient Sara gets new offer.
}); // End of test 6.

test("no waitlist means no offer", () => { // Test 7: empty line.
  assert.equal(makeOffer([], 1, "09:40", 1000000), null); // Nobody waiting means offer is null.
}); // End of test 7.
