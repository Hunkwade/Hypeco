import type { HypeEvent, Tier } from "../events";
import {
  HOLD_MINUTES,
  MAX_PER_ORDER,
  decideScan,
  discountFor,
  isEmail,
  normalizePhone,
} from "./rules";
import type {
  Action,
  ApiMap,
  ApiResponse,
  CartItem,
  EventInput,
  OrderStatus,
  OrderView,
  PayMethod,
  PublicConfig,
  Quote,
  Role,
  TicketStatus,
  TicketView,
} from "./types";

/**
 * The whole ticketing backend, independent of where rows are stored.
 * apps-script/main.ts runs it on Google Sheets; demo.ts runs it in the browser for previews.
 * Plain synchronous code only: Apps Script has no fetch, crypto or timers.
 */

/** Tab name → column headers. The first column is the row's key. */
export const SHEETS = {
  Events: [
    "event_id", "slug", "title", "description", "date", "doors_time", "venue", "city",
    "map_link", "poster_url", "lineup", "status", "category",
  ],
  Tiers: ["tier_id", "event_id", "name", "price", "total_qty", "sold_qty", "sale_start", "sale_end"],
  Orders: [
    "order_id", "event_id", "buyer_name", "email", "phone", "total", "payment_status",
    "razorpay_order_id", "razorpay_payment_id", "created_at", "items", "subtotal", "discount",
    "promo_code", "method", "payment_ref", "expires_at", "request_id",
  ],
  Tickets: [
    "ticket_id", "order_id", "event_id", "tier_id", "holder_name", "qr_token", "status",
    "entry_time", "exit_time", "scanned_by",
  ],
  ScanLog: ["timestamp", "ticket_id", "action", "reason", "gate", "scanner"],
  Promo: ["code", "discount", "usage_limit", "used", "expiry"],
  Admins: ["id", "role", "passcode_hash"],
  Settings: ["key", "value"],
  Newsletter: ["email", "created_at"],
  Inquiries: ["id", "kind", "name", "email", "company", "message", "created_at"],
} as const;

export type Tab = keyof typeof SHEETS;
export type Row = Record<string, string>;
type Patch = Record<string, string | number>;

export interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  status: string;
}

export interface Env {
  read(tab: Tab): Row[];
  append(tab: Tab, rows: Patch[]): void;
  update(tab: Tab, key: string, patch: Patch): void;
  now(): Date;
  uuid(): string;
  hmac(text: string, secret: string): string;
  secret(name: "QR_SECRET" | "RAZORPAY_KEY_ID" | "RAZORPAY_KEY_SECRET"): string;
  /** False once `limit` calls were made with this key inside the window. */
  allow(key: string, limit: number, seconds: number): boolean;
  sendTickets(order: OrderView, event: HypeEvent): void;
  notifyOwner(subject: string, body: string): void;
  createRazorpayOrder(rupees: number, receipt: string): string;
  razorpayPayments(orderId: string): RazorpayPayment[];
}

export class UserError extends Error {}
const fail = (message: string): never => {
  throw new UserError(message);
};

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const hex = (env: Env, n: number) => env.uuid().replace(/-/g, "").slice(0, n).toUpperCase();
const find = (rows: Row[], col: string, v: string) => rows.find((r) => r[col] === v);
const num = (v: string | undefined) => Number(v) || 0;

/* ---------- settings ---------- */

function setting(env: Env, key: string, fallback = "") {
  return find(env.read("Settings"), "key", key)?.["value"] || fallback;
}

function config(env: Env): PublicConfig {
  const methods = setting(env, "payment_methods", "upi,venue")
    .split(",")
    .map((m) => m.trim())
    .filter((m): m is PayMethod => m === "upi" || m === "venue" || m === "razorpay")
    .filter((m) => m !== "razorpay" || !!env.secret("RAZORPAY_KEY_SECRET"));
  return {
    reentry: setting(env, "reentry", "block") === "allow",
    upiId: setting(env, "upi_id"),
    upiName: setting(env, "upi_name", "HypeCo"),
    methods,
    razorpayKeyId: methods.includes("razorpay") ? env.secret("RAZORPAY_KEY_ID") : "",
  };
}

/* ---------- events and stock ---------- */

const orderItems = (o: Row): OrderView["items"] => JSON.parse(o["items"] || "[]");

/** Orders that hold stock without having tickets yet. */
function isHolding(env: Env, o: Row) {
  const s = o["payment_status"];
  if (s === "review" || s === "venue") return true;
  return s === "pending" && new Date(o["expires_at"] ?? 0) > env.now();
}

function reserved(env: Env): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of env.read("Orders"))
    if (isHolding(env, o))
      for (const i of orderItems(o)) out[i.tierId] = (out[i.tierId] ?? 0) + i.qty;
  return out;
}

function toEvents(env: Env): HypeEvent[] {
  const held = reserved(env);
  const tiers = env.read("Tiers");
  const now = env.now();
  return env.read("Events").map((e) => ({
    eventId: e["event_id"] ?? "",
    slug: e["slug"] ?? "",
    title: e["title"] ?? "",
    description: e["description"] ?? "",
    date: `${e["date"]}T${(e["doors_time"] || "20:00").padStart(5, "0")}:00+05:30`,
    venue: e["venue"] ?? "",
    city: e["city"] || "Jaipur",
    category: e["category"] || "Party",
    mapLink: e["map_link"] ?? "",
    posterUrl: e["poster_url"] ?? "",
    lineup: (e["lineup"] ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    status: (e["status"] || "draft") as HypeEvent["status"],
    tiers: tiers
      .filter((t) => t["event_id"] === e["event_id"])
      .map((t): Tier => ({
        tierId: t["tier_id"] ?? "",
        name: t["name"] ?? "",
        price: num(t["price"]),
        totalQty: num(t["total_qty"]),
        soldQty: num(t["sold_qty"]) + (held[t["tier_id"] ?? ""] ?? 0),
        onSale:
          (!t["sale_start"] || new Date(`${t["sale_start"]}T00:00:00+05:30`) <= now) &&
          (!t["sale_end"] || new Date(`${t["sale_end"]}T23:59:59+05:30`) >= now),
      })),
  }));
}

const eventById = (env: Env, id: string) =>
  toEvents(env).find((e) => e.eventId === id) ?? fail("Event not found");

function priceCart(env: Env, eventId: string, items: CartItem[], promo: string, comp = false) {
  const event = eventById(env, eventId);
  if (!comp && (event.status !== "live" || new Date(event.date) <= env.now()))
    fail("Tickets for this event are not on sale");
  const qty: Record<string, number> = {};
  for (const i of Array.isArray(items) ? items : []) {
    if (!Number.isInteger(i.qty) || i.qty < 1) fail("Choose how many tickets you want");
    qty[i.tierId] = (qty[i.tierId] ?? 0) + i.qty;
  }
  const count = Object.values(qty).reduce((a, b) => a + b, 0);
  if (!count) fail("Choose at least one ticket");
  if (count > MAX_PER_ORDER) fail(`You can book up to ${MAX_PER_ORDER} tickets at a time`);

  const lines = Object.entries(qty).map(([tierId, n]) => {
    const tier = event.tiers.find((t) => t.tierId === tierId) ?? fail("Ticket type not found");
    const left = tier.totalQty - tier.soldQty;
    if (left <= 0) fail(`${tier.name} is sold out`);
    if (n > left) fail(`Only ${left} ${tier.name} left`);
    if (!comp && tier.onSale === false) fail(`${tier.name} is not on sale right now`);
    return { tierId, name: tier.name, qty: n, price: comp ? 0 : tier.price };
  });
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const code = text(promo, 40).toUpperCase();
  const quote: Quote = { subtotal, discount: 0, total: subtotal, promo: "" };
  if (code) {
    const p = env.read("Promo").find((r) => (r["code"] ?? "").toUpperCase() === code);
    const held = env.read("Orders").filter((o) => o["promo_code"] === code && isHolding(env, o));
    if (
      !p ||
      (p["expiry"] && new Date(`${p["expiry"]}T23:59:59+05:30`) < env.now()) ||
      (p["usage_limit"] && num(p["used"]) + held.length >= num(p["usage_limit"]))
    )
      fail("That promo code is not valid");
    quote.discount = discountFor(p?.["discount"] ?? "", subtotal);
    quote.total = subtotal - quote.discount;
    quote.promo = code;
  }
  return { event, lines, quote };
}

/* ---------- orders and tickets ---------- */

function ticketView(env: Env, t: Row, withToken: boolean): TicketView {
  return {
    ticketId: t["ticket_id"] ?? "",
    orderId: t["order_id"] ?? "",
    eventId: t["event_id"] ?? "",
    tierName: find(env.read("Tiers"), "tier_id", t["tier_id"] ?? "")?.["name"] ?? "",
    holder: t["holder_name"] ?? "",
    qrToken: withToken ? (t["qr_token"] ?? "") : "",
    status: (t["status"] ?? "valid") as TicketStatus,
    entryTime: t["entry_time"] ?? "",
    exitTime: t["exit_time"] ?? "",
  };
}

function orderView(env: Env, o: Row, withTickets = true): OrderView {
  const stale = o["payment_status"] === "pending" && !isHolding(env, o);
  return {
    orderId: o["order_id"] ?? "",
    eventId: o["event_id"] ?? "",
    status: stale ? "expired" : ((o["payment_status"] ?? "pending") as OrderStatus),
    method: (o["method"] ?? "upi") as PayMethod,
    name: o["buyer_name"] ?? "",
    email: o["email"] ?? "",
    phone: o["phone"] ?? "",
    paymentRef: o["payment_ref"] ?? "",
    razorpayOrderId: o["razorpay_order_id"] ?? "",
    createdAt: o["created_at"] ?? "",
    expiresAt: o["expires_at"] ?? "",
    items: orderItems(o),
    subtotal: num(o["subtotal"]),
    discount: num(o["discount"]),
    total: num(o["total"]),
    promo: o["promo_code"] ?? "",
    tickets: withTickets
      ? env
          .read("Tickets")
          .filter((t) => t["order_id"] === o["order_id"])
          .map((t) => ticketView(env, t, true))
      : [],
  };
}

const orderRow = (env: Env, id: string) =>
  find(env.read("Orders"), "order_id", id) ?? fail("Order not found");

/** The order, only for someone who also knows its email or phone. */
function ownOrder(env: Env, orderId: string, contact: string): Row {
  const id = text(orderId, 40).toUpperCase();
  const who = text(contact, 254).toLowerCase();
  if (!env.allow(`lookup:${id}`, 60, 600)) fail("Too many tries. Wait a few minutes.");
  const o = find(env.read("Orders"), "order_id", id);
  const phone = normalizePhone(who);
  if (o && who && (o["email"] === who || (phone && o["phone"] === phone))) return o;
  return fail("No booking matches those details");
}

const signTicket = (env: Env, ticketId: string, eventId: string) =>
  env.hmac(`${ticketId}|${eventId}`, env.secret("QR_SECRET")).slice(0, 40);

/** Turns a verified order into tickets. Safe to call twice: the second call changes nothing. */
function issue(env: Env, orderId: string, extra: Patch = {}): OrderView {
  const o = orderRow(env, orderId);
  if (o["payment_status"] === "paid") return orderView(env, o);
  const items = orderItems(o);
  if (!isHolding(env, o)) {
    // The hold ran out, so its stock may have gone to someone else.
    const event = eventById(env, o["event_id"] ?? "");
    for (const i of items) {
      const t = event.tiers.find((x) => x.tierId === i.tierId);
      if (!t || t.totalQty - t.soldQty < i.qty) {
        if (extra["razorpay_payment_id"])
          env.update("Orders", orderId, { ...extra, payment_status: "refund_due" });
        fail(`${i.name} sold out after this booking expired`);
      }
    }
  }
  const rows: Patch[] = [];
  for (const i of items) {
    const tier = find(env.read("Tiers"), "tier_id", i.tierId);
    env.update("Tiers", i.tierId, { sold_qty: num(tier?.["sold_qty"]) + i.qty });
    for (let n = 0; n < i.qty; n++) {
      const ticketId = `T-${hex(env, 10)}`;
      rows.push({
        ticket_id: ticketId,
        order_id: orderId,
        event_id: o["event_id"] ?? "",
        tier_id: i.tierId,
        holder_name: o["buyer_name"] ?? "",
        qr_token: signTicket(env, ticketId, o["event_id"] ?? ""),
        status: "valid",
        entry_time: "",
        exit_time: "",
        scanned_by: "",
      });
    }
  }
  env.append("Tickets", rows);
  env.update("Orders", orderId, { ...extra, payment_status: "paid" });
  const promo = o["promo_code"] && find(env.read("Promo"), "code", o["promo_code"]);
  if (promo) env.update("Promo", promo["code"] ?? "", { used: num(promo["used"]) + 1 });
  const view = orderView(env, orderRow(env, orderId));
  mail(env, view);
  return view;
}

/** A failed email never undoes a booking: the ticket stays on the site and can be resent. */
function mail(env: Env, order: OrderView) {
  try {
    env.sendTickets(order, eventById(env, order.eventId));
    return true;
  } catch {
    return false;
  }
}

function placeOrder(env: Env, p: ApiMap["createOrder"]["in"], comp = false): OrderView {
  const name = text(p.name, 80);
  const email = text(p.email, 254).toLowerCase();
  const phone = normalizePhone(text(p.phone, 20));
  if (name.length < 2) fail("Enter your full name");
  if (!isEmail(email)) fail("Enter a valid email address");
  if (!phone) fail("Enter a valid 10-digit mobile number");
  if (!comp && !config(env).methods.includes(p.method)) fail("Choose a payment method");

  const requestId = text(p.requestId, 60);
  const again = requestId && find(env.read("Orders"), "request_id", requestId);
  if (again && again["email"] === email) return orderView(env, again);
  if (!comp && !(env.allow(`order:${email}`, 6, 600) && env.allow("orders", 120, 60)))
    fail("Too many bookings in a short time. Wait a few minutes.");

  const { lines, quote } = priceCart(env, p.eventId, p.items, p.promo, comp);
  const orderId = `HC-${hex(env, 8)}`;
  const free = quote.total === 0;
  const online = p.method === "razorpay" && !free;
  env.append("Orders", [
    {
      order_id: orderId,
      event_id: p.eventId,
      buyer_name: name,
      email,
      phone: phone ?? "",
      total: quote.total,
      payment_status: p.method === "venue" && !free ? "venue" : "pending",
      razorpay_order_id: online ? env.createRazorpayOrder(quote.total, orderId) : "",
      razorpay_payment_id: "",
      created_at: env.now().toISOString(),
      items: JSON.stringify(lines),
      subtotal: quote.subtotal,
      discount: quote.discount,
      promo_code: quote.promo,
      method: comp ? "comp" : p.method,
      payment_ref: "",
      expires_at: new Date(env.now().getTime() + HOLD_MINUTES * 60_000).toISOString(),
      request_id: requestId,
    },
  ]);
  return free ? issue(env, orderId) : orderView(env, orderRow(env, orderId));
}

/** Issues tickets for Razorpay orders whose buyer closed the page before we heard back. */
export function reconcile(env: Env) {
  const since = env.now().getTime() - 24 * 3600_000;
  for (const o of env.read("Orders")) {
    const id = o["order_id"] ?? "";
    if (o["payment_status"] !== "pending" || new Date(o["created_at"] ?? 0).getTime() < since)
      continue;
    if (o["razorpay_order_id"]) {
      const paid = env
        .razorpayPayments(o["razorpay_order_id"])
        .find((p) => p.status === "captured" && p.amount === num(o["total"]) * 100);
      if (paid) {
        try {
          issue(env, id, { razorpay_payment_id: paid.id });
        } catch {
          env.notifyOwner("Refund needed", `Order ${id} was paid after its tickets sold out.`);
        }
        continue;
      }
    }
    // Online orders stay open to a late payment for a day; everything else closes here.
    if (!isHolding(env, o) && !o["razorpay_order_id"])
      env.update("Orders", id, { payment_status: "expired" });
  }
}

/* ---------- staff ---------- */

export const hashPasscode = (env: Env, passcode: string) =>
  env.hmac(`passcode|${passcode}`, env.secret("QR_SECRET"));

const signStaff = (env: Env, body: string) => env.hmac(`staff|${body}`, env.secret("QR_SECRET"));

function staff(env: Env, token: string, need: Role): string {
  const [id = "", role = "", exp = "", sig = ""] = String(token ?? "").split(".");
  const known = find(env.read("Admins"), "id", id);
  if (
    sig !== signStaff(env, `${id}.${role}.${exp}`) ||
    Number(exp) < env.now().getTime() ||
    known?.["role"] !== role
  )
    fail("Your session ended. Log in again.");
  if (need === "admin" && role !== "admin") fail("Only an admin can do that");
  return id;
}

function cancelTicketRow(env: Env, t: Row) {
  if (t["status"] === "cancelled") return;
  env.update("Tickets", t["ticket_id"] ?? "", { status: "cancelled" });
  const tier = find(env.read("Tiers"), "tier_id", t["tier_id"] ?? "");
  if (tier)
    env.update("Tiers", tier["tier_id"] ?? "", { sold_qty: Math.max(0, num(tier["sold_qty"]) - 1) });
}

function saveEvent(env: Env, e: EventInput): string {
  const title = text(e.title, 120);
  if (title.length < 2) fail("Give the event a name");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) fail("Choose a date");
  if (!/^\d{2}:\d{2}$/.test(e.doors)) fail("Choose a door time");
  if (!text(e.venue, 200)) fail("Add the venue");
  for (const url of [e.mapLink, e.posterUrl])
    if (url && !/^(https:\/\/|\/)/.test(url)) fail("Links must start with https://");
  if (!["draft", "live", "sold_out", "past"].includes(e.status)) fail("Choose a status");
  if (!e.tiers.length) fail("Add at least one ticket type");
  const old = e.eventId ? find(env.read("Events"), "event_id", e.eventId) : undefined;
  if (e.eventId && !old) fail("Event not found");
  for (const t of e.tiers) {
    const row = t.tierId ? find(env.read("Tiers"), "tier_id", t.tierId) : undefined;
    if (t.tierId && row?.["event_id"] !== e.eventId) fail("Ticket type not found");
    if (!text(t.name, 60)) fail("Name every ticket type");
    if (!Number.isInteger(t.price) || t.price < 0) fail("Prices must be whole rupees");
    if (!Number.isInteger(t.totalQty) || t.totalQty < num(row?.["sold_qty"]))
      fail(`${t.name}: quantity can't go below the ${num(row?.["sold_qty"])} already sold`);
  }

  const eventId = e.eventId || `evt_${hex(env, 8).toLowerCase()}`;
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || eventId;
  const taken = env.read("Events").some((r) => r["slug"] === base && r["event_id"] !== eventId);
  const row = {
    title,
    description: text(e.description, 2000),
    date: e.date,
    doors_time: e.doors,
    venue: text(e.venue, 200),
    city: text(e.city, 80) || "Jaipur",
    map_link: text(e.mapLink, 500),
    poster_url: text(e.posterUrl, 500),
    lineup: e.lineup.map((l) => text(l, 80)).filter(Boolean).join(", "),
    status: e.status,
    category: text(e.category, 40) || "Party",
  };
  if (old) env.update("Events", eventId, row);
  else
    env.append("Events", [
      { event_id: eventId, slug: taken ? `${base}-${eventId.slice(4)}` : base, ...row },
    ]);
  for (const t of e.tiers) {
    const patch = { name: text(t.name, 60), price: t.price, total_qty: t.totalQty };
    if (t.tierId) env.update("Tiers", t.tierId, patch);
    else
      env.append("Tiers", [
        {
          tier_id: `tier_${hex(env, 8).toLowerCase()}`,
          event_id: eventId,
          ...patch,
          sold_qty: 0,
          sale_start: "",
          sale_end: "",
        },
      ]);
  }
  return eventId;
}

/* ---------- actions ---------- */

type Handlers = { [A in Action]: (env: Env, p: ApiMap[A]["in"]) => ApiMap[A]["out"] };

const handlers: Handlers = {
  events: (env) => ({
    events: toEvents(env).filter((e) => e.status !== "draft"),
    config: config(env),
  }),
  quote: (env, p) => {
    if (p.promo && !env.allow("promo", 120, 60)) fail("Too many tries. Wait a minute.");
    return priceCart(env, p.eventId, p.items, p.promo).quote;
  },
  createOrder: (env, p) => placeOrder(env, p),
  submitUpi: (env, p) => {
    const o = ownOrder(env, p.orderId, p.contact);
    const id = o["order_id"] ?? "";
    const ref = text(p.reference, 40).replace(/\s/g, "");
    if (o["method"] !== "upi") fail("This booking is not a UPI booking");
    if (o["payment_status"] === "review" || o["payment_status"] === "paid") return orderView(env, o);
    if (!/^\d{12}$/.test(ref)) fail("The UPI reference (UTR) is 12 digits");
    if (find(env.read("Orders"), "payment_ref", ref)) fail("That reference was already used");
    if (!isHolding(env, o)) fail("This booking expired. Message us if you already paid.");
    env.update("Orders", id, { payment_ref: ref, payment_status: "review" });
    env.notifyOwner("UPI payment to check", `Order ${id}, ₹${o["total"]}, UTR ${ref}`);
    return orderView(env, orderRow(env, id));
  },
  verifyRazorpay: (env, p) => {
    const o = ownOrder(env, p.orderId, p.contact);
    const rzp = o["razorpay_order_id"] ?? "";
    if (o["payment_status"] === "paid") return orderView(env, o);
    if (
      !rzp ||
      env.hmac(`${rzp}|${p.paymentId}`, env.secret("RAZORPAY_KEY_SECRET")) !== p.signature
    )
      fail("We could not verify that payment");
    const paid = env.razorpayPayments(rzp).find((x) => x.id === p.paymentId);
    if (paid?.status !== "captured" || paid.amount !== num(o["total"]) * 100)
      fail("Your payment is still processing. Your tickets will appear here shortly.");
    return issue(env, o["order_id"] ?? "", { razorpay_payment_id: p.paymentId });
  },
  lookup: (env, p) => orderView(env, ownOrder(env, p.orderId, p.contact)),
  newsletter: (env, p) => {
    const email = text(p.email, 254).toLowerCase();
    if (!isEmail(email)) fail("Enter a valid email address");
    if (!env.allow("newsletter", 60, 60)) fail("Try again in a minute.");
    if (!find(env.read("Newsletter"), "email", email))
      env.append("Newsletter", [{ email, created_at: env.now().toISOString() }]);
    return {};
  },
  inquiry: (env, p) => {
    const row = {
      id: `inq_${hex(env, 8).toLowerCase()}`,
      kind: p.kind === "partner" ? "partner" : "contact",
      name: text(p.name, 80),
      email: text(p.email, 254).toLowerCase(),
      company: text(p.company, 120),
      message: text(p.message, 3000),
      created_at: env.now().toISOString(),
    };
    if (!row.name) fail("Enter your name");
    if (!isEmail(row.email)) fail("Enter a valid email address");
    if (row.message.length < 10) fail("Tell us a little more");
    if (!env.allow("inquiry", 20, 60)) fail("Try again in a minute.");
    env.append("Inquiries", [row]);
    env.notifyOwner(`New ${row.kind} message`, `${row.name} <${row.email}>\n\n${row.message}`);
    return {};
  },
  login: (env, p) => {
    if (!env.allow("login", 20, 300)) fail("Too many tries. Wait 5 minutes.");
    const hash = hashPasscode(env, text(p.passcode, 100));
    const who = find(env.read("Admins"), "passcode_hash", hash) ?? fail("Wrong passcode");
    const expiresAt = env.now().getTime() + 12 * 3600_000;
    const body = `${who["id"]}.${who["role"]}.${expiresAt}`;
    return { token: `${body}.${signStaff(env, body)}`, role: who["role"] as Role, expiresAt };
  },
  scan: (env, p) => {
    const scanner = staff(env, p.token, "scanner");
    const code = text(p.code, 100);
    const mode = p.mode === "exit" ? "exit" : "entry";
    const tickets = env.read("Tickets");
    const t =
      find(tickets, "qr_token", code) ?? find(tickets, "ticket_id", code.toUpperCase());
    const id = t?.["ticket_id"] ?? "";
    const genuine = t && t["qr_token"] === signTicket(env, id, t["event_id"] ?? "");
    const view = t && ticketView(env, t, false);
    const result =
      genuine && view
        ? decideScan(view, mode, p.eventId, config(env).reentry)
        : ({ accepted: false, message: "Not a HypeCo ticket" } as const);
    const now = env.now().toISOString();
    if (result.accepted)
      env.update("Tickets", id, {
        status: result.next,
        [mode === "entry" ? "entry_time" : "exit_time"]: now,
        scanned_by: scanner,
      });
    env.append("ScanLog", [
      {
        timestamp: now,
        ticket_id: id || "unknown",
        action: result.accepted ? mode : "rejected",
        reason: result.message,
        gate: text(p.gate, 40),
        scanner,
      },
    ]);
    return {
      accepted: result.accepted,
      message: result.message,
      holder: view?.holder ?? "",
      tierName: view?.tierName ?? "",
      ticketId: id,
    };
  },
  counters: (env, p) => {
    staff(env, p.token, "scanner");
    const live = env
      .read("Tickets")
      .filter((t) => t["event_id"] === p.eventId && t["status"] !== "cancelled");
    return {
      sold: live.length,
      inside: live.filter((t) => t["status"] === "inside").length,
      exited: live.filter((t) => t["status"] === "exited").length,
    };
  },
  adminData: (env, p) => {
    staff(env, p.token, "admin");
    return {
      events: toEvents(env),
      orders: env.read("Orders").map((o) => orderView(env, o, false)).reverse(),
      tickets: env.read("Tickets").map((t) => ticketView(env, t, false)).reverse(),
    };
  },
  setOrder: (env, p) => {
    staff(env, p.token, "admin");
    const o = orderRow(env, p.orderId);
    if (p.decision === "approve") {
      if (o["payment_status"] === "cancelled") fail("This booking was cancelled");
      issue(env, p.orderId);
      return {};
    }
    env
      .read("Tickets")
      .filter((t) => t["order_id"] === p.orderId)
      .forEach((t) => cancelTicketRow(env, t));
    env.update("Orders", p.orderId, { payment_status: "cancelled" });
    return {};
  },
  saveEvent: (env, p) => {
    staff(env, p.token, "admin");
    return { eventId: saveEvent(env, p.event) };
  },
  issueComp: (env, p) => {
    staff(env, p.token, "admin");
    const order = placeOrder(
      env,
      {
        requestId: "",
        eventId: p.eventId,
        items: [{ tierId: p.tierId, qty: p.qty }],
        promo: "",
        name: p.name,
        email: p.email,
        phone: p.phone,
        method: "comp",
      },
      true,
    );
    return { orderId: order.orderId };
  },
  cancelTicket: (env, p) => {
    staff(env, p.token, "admin");
    cancelTicketRow(
      env,
      find(env.read("Tickets"), "ticket_id", p.ticketId) ?? fail("Ticket not found"),
    );
    return {};
  },
  resend: (env, p) => {
    staff(env, p.token, "admin");
    const o = orderRow(env, p.orderId);
    if (o["payment_status"] !== "paid") fail("This booking has no tickets yet");
    if (!mail(env, orderView(env, o))) fail("The email could not be sent. Try again later.");
    return {};
  },
};

/** Actions that never change a row, so they can run without the write lock. */
export const READ_ONLY: readonly string[] = [
  "events", "quote", "lookup", "login", "counters", "adminData", "resend",
];

export function handle<A extends Action>(
  env: Env,
  action: A,
  payload: ApiMap[A]["in"],
): ApiResponse<A> {
  try {
    if (!Object.prototype.hasOwnProperty.call(handlers, action)) fail("Unknown request");
    return { ok: true, data: handlers[action](env, payload ?? {}) };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
