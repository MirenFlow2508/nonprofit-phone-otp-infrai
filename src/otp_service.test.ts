import assert from "node:assert/strict";
import test from "node:test";
import { receiptSummary, reminderSummary } from "./otp_service.ts";

test("the nonprofit workflow keeps donor and volunteer messages separate", () => {
  assert.equal(receiptSummary({ donorEmail: "donor@example.org", amount: 42.5, campaign: "Food pantry" }), "Receipt for Food pantry: $42.50");
  assert.equal(reminderSummary({ volunteerEmail: "volunteer@example.org", shift: "Saturday 09:00" }), "Volunteer shift reminder: Saturday 09:00");
});
