import afterdark from "@/assets/event-afterdark.webp.asset.json";
import neon from "@/assets/event-neon.webp.asset.json";
import rooftop from "@/assets/event-rooftop.webp.asset.json";

// Mirrors the Events and Tiers tabs of the Google Sheet (see roadmap.md, stage 2).
// Until the Apps Script API is wired in, these sample rows stand in for it.

export type EventStatus = "draft" | "live" | "sold_out" | "past";

export interface Tier {
  tierId: string;
  name: string;
  price: number;
  totalQty: number;
  soldQty: number;
}

export interface HypeEvent {
  eventId: string;
  slug: string;
  title: string;
  description: string;
  /** ISO timestamp of doors opening, with the IST offset. */
  date: string;
  venue: string;
  city: string;
  category: string;
  posterUrl: string;
  lineup: string[];
  status: EventStatus;
  tiers: Tier[];
}

export const events: HypeEvent[] = [
  {
    eventId: "evt_001",
    slug: "after-dark-vol-7",
    title: "After Dark Vol. 7",
    description: "House and techno until late. One room, one sound system, no phones on the floor.",
    date: "2026-12-19T21:00:00+05:30",
    venue: "The Warehouse, Sitapura",
    city: "Jaipur",
    category: "Techno",
    posterUrl: afterdark.url,
    lineup: ["KAVYA", "Noor b2b Ishaan", "DJ Rhea"],
    status: "live",
    tiers: [
      { tierId: "t_001a", name: "Early Bird", price: 499, totalQty: 100, soldQty: 100 },
      { tierId: "t_001b", name: "General", price: 799, totalQty: 300, soldQty: 212 },
      { tierId: "t_001c", name: "VIP", price: 1999, totalQty: 40, soldQty: 37 },
    ],
  },
  {
    eventId: "evt_002",
    slug: "pink-city-nye-2027",
    title: "Pink City NYE 2027",
    description: "Count down on a rooftop with the old city lit up behind you.",
    date: "2026-12-31T20:00:00+05:30",
    venue: "Skyline Terrace, C-Scheme",
    city: "Jaipur",
    category: "Rooftop",
    posterUrl: rooftop.url,
    lineup: ["Mehr", "The Sundown Collective", "Arjun K"],
    status: "live",
    tiers: [
      { tierId: "t_002a", name: "Early Bird", price: 1499, totalQty: 150, soldQty: 96 },
      { tierId: "t_002b", name: "General", price: 2499, totalQty: 400, soldQty: 58 },
      { tierId: "t_002c", name: "VIP", price: 4999, totalQty: 60, soldQty: 12 },
    ],
  },
  {
    eventId: "evt_003",
    slug: "neon-bazaar",
    title: "Neon Bazaar",
    description: "Hip-hop, Punjabi and Bollywood edits. Come loud, leave louder.",
    date: "2027-01-16T21:00:00+05:30",
    venue: "Club Oro, Malviya Nagar",
    city: "Jaipur",
    category: "Hip-Hop",
    posterUrl: neon.url,
    lineup: ["Zoya", "MC Veer", "DJ Tanmay"],
    status: "live",
    tiers: [
      { tierId: "t_003a", name: "Early Bird", price: 399, totalQty: 120, soldQty: 20 },
      { tierId: "t_003b", name: "General", price: 699, totalQty: 350, soldQty: 0 },
      { tierId: "t_003c", name: "VIP", price: 1799, totalQty: 50, soldQty: 0 },
    ],
  },
];

/** A tier is "low" once a tenth or less of its tickets are left. */
const LOW_STOCK_SHARE = 0.1;

export type TierState = "available" | "low" | "sold_out";

export function tierState(tier: Tier): TierState {
  const left = tier.totalQty - tier.soldQty;
  if (left <= 0) return "sold_out";
  if (left <= tier.totalQty * LOW_STOCK_SHARE) return "low";
  return "available";
}

export function isSoldOut(event: HypeEvent): boolean {
  return event.status === "sold_out" || event.tiers.every((t) => tierState(t) === "sold_out");
}

/** Cheapest tier that can still be bought, or null when nothing is left. */
export function lowestPrice(event: HypeEvent): number | null {
  const open = event.tiers.filter((t) => tierState(t) !== "sold_out").map((t) => t.price);
  return open.length ? Math.min(...open) : null;
}

/** Public events that have not started yet, soonest first. */
export function getUpcomingEvents(now: Date, list: HypeEvent[] = events): HypeEvent[] {
  return list
    .filter((e) => (e.status === "live" || e.status === "sold_out") && new Date(e.date) > now)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

export function getNextEvent(now: Date, list: HypeEvent[] = events): HypeEvent | null {
  return getUpcomingEvents(now, list)[0] ?? null;
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
export const formatINR = (amount: number) => inr.format(amount);

const IST = "Asia/Kolkata";
export function formatEventDate(iso: string) {
  const d = new Date(iso);
  const part = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-IN", { timeZone: IST, ...opts }).format(d);
  return {
    day: part({ day: "2-digit" }),
    month: part({ month: "short" }).toUpperCase(),
    weekday: part({ weekday: "short" }).toUpperCase(),
    year: part({ year: "numeric" }),
    time: part({ hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase(),
    long: part({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  };
}
