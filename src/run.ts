import { InfraiClient, loginAndNotify } from "./otp_service.ts";

const client = new InfraiClient();
const donorEmail = process.env.DONOR_EMAIL;
const volunteerEmail = process.env.VOLUNTEER_EMAIL;

if (!donorEmail || !volunteerEmail) {
  throw new Error("DONOR_EMAIL and VOLUNTEER_EMAIL are required");
}

const sessionId = await loginAndNotify(
  client,
  { phone: "+15551234567", code: process.env.OTP_CODE ?? "000000", login: true },
  { donorEmail, amount: 42.5, campaign: "Food pantry" },
  { volunteerEmail, shift: "Saturday 09:00" }
);
console.log(JSON.stringify({ sessionId, status: "verified", reports: ["receipt sent", "reminder sent"] }));
