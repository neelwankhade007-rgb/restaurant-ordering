import type { Context } from "hono";

export const PHONE_REGEX = /^[0-9+]+$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const TRIGGER_CONFLICT_MESSAGES = new Set([
  "bill is not open",
  "served item cannot be removed",
  "served item cannot be unserved",
  "served item is locked",
  "total would fall below amount already paid",
  "bill has an unpaid balance",
  "bill with payments cannot be cancelled",
  "cancelled bill cannot be reopened",
]);

const TRIGGER_BAD_REQUEST_MESSAGES = new Set(["payment exceeds balance due"]);

export function getIstToday(): string {
  // Format current UTC time in Asia/Kolkata (YYYY-MM-DD)
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

export function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

export function isNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export function parseIdParam(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export function isValidPhone(phone: string): boolean {
  return phone.length >= 10 && phone.length <= 15 && PHONE_REGEX.test(phone);
}

export function isValidDate(dateStr: string): boolean {
  if (!DATE_REGEX.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateStr;
}

export class HttpError extends Error {
  status: 400 | 404 | 409;
  constructor(status: 400 | 404 | 409, message: string) {
    super(message);
    this.status = status;
  }
}

export function handleRouteError(c: Context, err: unknown, fallbackMessage: string) {
  if (err instanceof HttpError) {
    return c.json({ error: err.message }, err.status);
  }

  if (err && typeof err === "object" && "message" in err && typeof err.message === "string") {
    const msg = err.message;
    if (TRIGGER_CONFLICT_MESSAGES.has(msg)) {
      return c.json({ error: msg.charAt(0).toUpperCase() + msg.slice(1) + "." }, 409);
    }
    if (TRIGGER_BAD_REQUEST_MESSAGES.has(msg)) {
      return c.json({ error: msg.charAt(0).toUpperCase() + msg.slice(1) + "." }, 400);
    }
    if (msg.includes("UNIQUE constraint failed")) {
      return c.json({ error: "A record with that unique value already exists." }, 409);
    }
    if (msg.includes("FOREIGN KEY constraint failed")) {
      return c.json(
        { error: "This record is referenced elsewhere and cannot be removed or updated." },
        409
      );
    }
    if (msg.includes("CHECK constraint failed")) {
      return c.json({ error: "Invalid data for database constraint." }, 400);
    }
  }

  return c.json({ error: fallbackMessage }, 500);
}
