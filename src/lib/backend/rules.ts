import type { ScanMode, TicketStatus } from "./types";

export const HOLD_MINUTES = 10;
export const MAX_PER_ORDER = 6;

export const isEmail = (v: string) => v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

/** Indian mobile number reduced to its 10 digits, or null when it is not one. */
export function normalizePhone(v: string): string | null {
  const digits = v.replace(/\D/g, "").replace(/^(?:0|91)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** HH:MM in India, without relying on the host's time zone data. */
export function istTime(iso: string): string {
  return new Date(new Date(iso).getTime() + 330 * 60_000).toISOString().slice(11, 16);
}

export interface ScanTicket {
  eventId: string;
  status: TicketStatus;
  entryTime: string;
  exitTime: string;
}

export type ScanDecision =
  { accepted: true; next: TicketStatus; message: string } | { accepted: false; message: string };

/** valid → inside → exited. Every other move is refused, with the reason staff will read out. */
export function decideScan(
  t: ScanTicket,
  mode: ScanMode,
  eventId: string,
  reentry: boolean,
): ScanDecision {
  const no = (message: string): ScanDecision => ({ accepted: false, message });
  if (t.status === "cancelled") return no("Ticket cancelled");
  if (t.eventId !== eventId) return no("Ticket is for a different event");
  if (mode === "entry") {
    if (t.status === "inside") return no(`Already inside, scanned at ${istTime(t.entryTime)}`);
    if (t.status === "exited" && !reentry) return no("Already left. Re-entry is not allowed");
    return { accepted: true, next: "inside", message: "Welcome in" };
  }
  if (t.status === "valid") return no("Never scanned in");
  if (t.status === "exited") return no(`Already left at ${istTime(t.exitTime)}`);
  return { accepted: true, next: "exited", message: "Exit recorded" };
}

/** Promo discounts are "20%" or a flat rupee amount such as "200". Never below zero to pay. */
export function discountFor(rule: string, subtotal: number): number {
  const n = parseFloat(rule);
  if (!(n > 0)) return 0;
  const off = rule.trim().endsWith("%") ? Math.round((subtotal * n) / 100) : Math.round(n);
  return Math.min(off, subtotal);
}
