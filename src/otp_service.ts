import { z } from "zod";

const phoneRequest = z.object({
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  purpose: z.string().min(1),
  locale: z.string().min(2).max(10)
});

const verifyRequest = z.object({
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  code: z.string().regex(/^\d{4,8}$/),
  login: z.boolean()
});

type Envelope<T> = { ok: boolean; data?: T; error?: { code?: string; message?: string }; metadata?: unknown };
export type DonorReceipt = { donorEmail: string; amount: number; campaign: string };
export type VolunteerReminder = { volunteerEmail: string; shift: string };

export class InfraiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export class InfraiClient {
  private readonly key: string;
  private readonly baseUrl: string;

  constructor(key = process.env.INFRAI_API_KEY, baseUrl = "https://api.infrai.cc") {
    if (!key) throw new Error("INFRAI_API_KEY is required");
    this.key = key;
    this.baseUrl = baseUrl;
  }

  private async request<T>(path: string, body: Record<string, unknown>, idempotencyKey: string): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.key}`,
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey
        },
        body: JSON.stringify(body)
      });
      const envelope = await response.json() as Envelope<T>;
      if (!envelope.ok) {
        const error = envelope.error ?? {};
        if (response.status === 429 && attempt < 3) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? retryAfter * 1000 : 2 ** attempt * 250;
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new InfraiError(error.code ?? "REQUEST_REJECTED", error.message ?? "Infrai request rejected", response.status);
      }
      if (response.status >= 500) throw new InfraiError("UPSTREAM_RESPONSE", "Infrai request failed", response.status);
      return envelope.data as T;
    }
    throw new InfraiError("RETRY_EXHAUSTED", "Infrai request was not completed", 429);
  }

  async sendCode(input: z.input<typeof phoneRequest>): Promise<unknown> {
    const body = phoneRequest.parse(input);
    return this.request("/v1/auth/phone/send_code", body, `otp-send-${body.phone}-${body.purpose}`);
  }

  async verifyCode(input: z.input<typeof verifyRequest>): Promise<{ session_id?: string }> {
    const body = verifyRequest.parse(input);
    return this.request("/v1/auth/phone/verify", body, `otp-verify-${body.phone}-${body.code}`);
  }

  async sendEmail(to: string, subject: string, html: string, deliveryKey: string): Promise<unknown> {
    return this.request("/v1/email/send", { to, subject, html }, deliveryKey);
  }
}

export function receiptSummary(receipt: DonorReceipt): string {
  return `Receipt for ${receipt.campaign}: $${receipt.amount.toFixed(2)}`;
}

export function reminderSummary(reminder: VolunteerReminder): string {
  return `Volunteer shift reminder: ${reminder.shift}`;
}

export async function loginAndNotify(client: InfraiClient, input: z.input<typeof verifyRequest>, receipt: DonorReceipt, reminder: VolunteerReminder): Promise<string> {
  const session = await client.verifyCode(input);
  await client.sendEmail(receipt.donorEmail, receiptSummary(receipt), `<p>${receiptSummary(receipt)}</p>`, `receipt-${receipt.donorEmail}-${receipt.campaign}`);
  await client.sendEmail(reminder.volunteerEmail, "Volunteer reminder", `<p>${reminderSummary(reminder)}</p>`, `reminder-${reminder.volunteerEmail}-${reminder.shift}`);
  return session.session_id ?? "verified-phone-session";
}

export const infrai = {
  auth: { phone: { send_code: "POST /v1/auth/phone/send_code", verify: "POST /v1/auth/phone/verify" } },
  email: { send: "POST /v1/email/send" }
};

// Canonical call-site idiom: infrai.email.send
