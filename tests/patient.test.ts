// Tests check patient form validation is correct.
import test from "node:test"; // Node built-in test tool.
import assert from "node:assert"; // Tool to check expected result.
import { validatePatient, cleanPatient } from "../lib/patient.ts"; // Our patient logic to test.

test("correct patient details pass", () => { // Test 1: good form.
  const patient = { name: "Ali Khan", phone: "+92 300 1234567", reason: "Fever" }; // Correct name, phone and reason.
  assert.equal(validatePatient(patient), null); // Null means no error, form is correct.
}); // End of test 1.

test("empty name is rejected", () => { // Test 2: missing name.
  const patient = { name: "  ", phone: "03001234567", reason: "Fever" }; // Name is only spaces.
  assert.equal(validatePatient(patient), "Write patient name."); // Error tells user to write name.
}); // End of test 2.

test("wrong phone is rejected", () => { // Test 3: bad phone.
  const short = { name: "Ali", phone: "12345", reason: "Fever" }; // Phone has only 5 digits.
  const letters = { name: "Ali", phone: "abcdefghij", reason: "Fever" }; // Phone has letters, no digits.
  assert.equal(validatePatient(short), "Write correct phone number, 10 to 15 digits."); // Short phone gives phone error.
  assert.equal(validatePatient(letters), "Write correct phone number, 10 to 15 digits."); // Letter phone gives phone error.
}); // End of test 3.

test("empty reason is rejected", () => { // Test 4: missing reason.
  const patient = { name: "Ali", phone: "03001234567", reason: "" }; // Reason is empty.
  assert.equal(validatePatient(patient), "Write reason for visit."); // Error tells user to write reason.
}); // End of test 4.

test("clean patient removes extra spaces", () => { // Test 5: clean saving.
  const patient = { name: "  Ali Khan  ", phone: " 03001234567 ", reason: " Fever " }; // Details with extra spaces.
  assert.deepEqual(cleanPatient(patient), { name: "Ali Khan", phone: "03001234567", reason: "Fever" }); // Saved details have no extra spaces.
}); // End of test 5.
