import type { HypeEvent } from "../events";

/** Payloads and results of every backend action. The site and the Apps Script share these. */

export type OrderStatus =
  | "pending" // held for 10 minutes, waiting for payment
  | "review" // guest sent a UPI reference, waiting for a human to check it
  | "venue" // reserved, pays at the door
  | "paid" // verified, tickets issued
  | "refund_due" // paid after the hold ran out and the tier sold out
  | "cancelled"
  | "expired";

export type PayMethod = "upi" | "venue" | "razorpay" | "comp";
export type TicketStatus = "valid" | "inside" | "exited" | "cancelled";
export type ScanMode = "entry" | "exit";
export type Role = "admin" | "scanner";

export interface CartItem {
  tierId: string;
  qty: number;
}

export interface PublicConfig {
  reentry: boolean;
  upiId: string;
  upiName: string;
  methods: PayMethod[];
  razorpayKeyId: string;
}

export interface Quote {
  subtotal: number;
  discount: number;
  total: number;
  promo: string;
}

export interface TicketView {
  ticketId: string;
  orderId: string;
  eventId: string;
  tierName: string;
  holder: string;
  /** What the QR code encodes. Empty in staff lists. */
  qrToken: string;
  status: TicketStatus;
  entryTime: string;
  exitTime: string;
}

export interface OrderView extends Quote {
  orderId: string;
  eventId: string;
  status: OrderStatus;
  method: PayMethod;
  name: string;
  email: string;
  phone: string;
  paymentRef: string;
  razorpayOrderId: string;
  createdAt: string;
  expiresAt: string;
  items: { tierId: string; name: string; qty: number; price: number }[];
  tickets: TicketView[];
}

export interface ScanResult {
  accepted: boolean;
  message: string;
  holder: string;
  tierName: string;
  ticketId: string;
}

export interface Counters {
  sold: number;
  inside: number;
  exited: number;
}

export interface EventInput {
  eventId: string;
  title: string;
  description: string;
  date: string;
  doors: string;
  venue: string;
  city: string;
  category: string;
  mapLink: string;
  posterUrl: string;
  lineup: string[];
  status: HypeEvent["status"];
  tiers: { tierId: string; name: string; price: number; totalQty: number }[];
}

type Staff<T> = T & { token: string };

export interface ApiMap {
  events: { in: object; out: { events: HypeEvent[]; config: PublicConfig } };
  quote: { in: { eventId: string; items: CartItem[]; promo: string }; out: Quote };
  createOrder: {
    in: {
      requestId: string;
      eventId: string;
      items: CartItem[];
      promo: string;
      name: string;
      email: string;
      phone: string;
      method: PayMethod;
    };
    out: OrderView;
  };
  submitUpi: { in: { orderId: string; contact: string; reference: string }; out: OrderView };
  verifyRazorpay: {
    in: { orderId: string; contact: string; paymentId: string; signature: string };
    out: OrderView;
  };
  lookup: { in: { orderId: string; contact: string }; out: OrderView };
  newsletter: { in: { email: string }; out: object };
  inquiry: {
    in: { kind: "contact" | "partner"; name: string; email: string; company: string; message: string };
    out: object;
  };
  login: { in: { passcode: string }; out: { token: string; role: Role; expiresAt: number } };
  scan: {
    in: Staff<{ code: string; mode: ScanMode; eventId: string; gate: string }>;
    out: ScanResult;
  };
  counters: { in: Staff<{ eventId: string }>; out: Counters };
  adminData: {
    in: Staff<object>;
    out: { events: HypeEvent[]; orders: OrderView[]; tickets: TicketView[] };
  };
  setOrder: { in: Staff<{ orderId: string; decision: "approve" | "cancel" }>; out: object };
  saveEvent: { in: Staff<{ event: EventInput }>; out: { eventId: string } };
  issueComp: {
    in: Staff<{
      eventId: string;
      tierId: string;
      qty: number;
      name: string;
      email: string;
      phone: string;
    }>;
    out: { orderId: string };
  };
  cancelTicket: { in: Staff<{ ticketId: string }>; out: object };
  resend: { in: Staff<{ orderId: string }>; out: object };
}

export type Action = keyof ApiMap;
export type ApiResponse<A extends Action> =
  | { ok: true; data: ApiMap[A]["out"] }
  | { ok: false; error: string };
