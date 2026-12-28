import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

import type { HypeEvent } from "../events";
import { hashPasscode, SHEETS, type Env, type Row, type Tab } from "./engine";

export type Tables = Record<Tab, Row[]>;
export const DEMO_PASSCODE = "demo";

const strings = (row: Record<string, string | number>): Row =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v)]));

export function seedTables(events: HypeEvent[]): Tables {
  const t = Object.fromEntries(Object.keys(SHEETS).map((k) => [k, []])) as unknown as Tables;
  for (const e of events) {
    t.Events.push({
      event_id: e.eventId,
      slug: e.slug,
      title: e.title,
      description: e.description,
      date: e.date.slice(0, 10),
      doors_time: e.date.slice(11, 16),
      venue: e.venue,
      city: e.city,
      map_link: e.mapLink,
      poster_url: e.posterUrl,
      lineup: e.lineup.join(", "),
      status: e.status,
      category: e.category,
    });
    for (const x of e.tiers)
      t.Tiers.push(
        strings({
          tier_id: x.tierId,
          event_id: e.eventId,
          name: x.name,
          price: x.price,
          total_qty: x.totalQty,
          sold_qty: x.soldQty,
        }),
      );
  }
  t.Promo.push({ code: "HYPE20", discount: "20%", usage_limit: "", used: "0", expiry: "" });
  return t;
}

/** Runs the backend on plain objects: the in-browser preview and the tests use it. */
export function memoryEnv(tables: Tables, onChange: () => void = () => {}): Env {
  const env: Env = {
    read: (tab) => tables[tab].map((r) => ({ ...r })),
    append: (tab, rows) => {
      tables[tab].push(...rows.map(strings));
      onChange();
    },
    update: (tab, key, patch) => {
      const row = tables[tab].find((r) => r[SHEETS[tab][0]] === key);
      if (row) Object.assign(row, strings(patch));
      onChange();
    },
    now: () => new Date(),
    uuid: () => crypto.randomUUID(),
    hmac: (text, secret) => bytesToHex(hmac(sha256, utf8ToBytes(secret), utf8ToBytes(text))),
    secret: (name) => (name === "QR_SECRET" ? "preview-only" : ""),
    allow: () => true,
    sendTickets: () => {},
    notifyOwner: () => {},
    createRazorpayOrder: () => "",
    razorpayPayments: () => [],
  };
  if (!tables.Admins.length)
    tables.Admins.push({
      id: "demo",
      role: "admin",
      passcode_hash: hashPasscode(env, DEMO_PASSCODE),
    });
  return env;
}
