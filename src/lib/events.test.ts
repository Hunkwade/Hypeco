import { describe, expect, it } from "vitest";

import { getNextEvent, lowestPrice, tierState, type HypeEvent, type Tier } from "./events";

const tier = (over: Partial<Tier>): Tier => ({
  tierId: "t",
  name: "General",
  price: 799,
  totalQty: 100,
  soldQty: 0,
  ...over,
});

const event = (over: Partial<HypeEvent>): HypeEvent => ({
  eventId: "e",
  slug: "e",
  title: "E",
  description: "",
  date: "2027-01-01T21:00:00+05:30",
  venue: "V",
  city: "Jaipur",
  category: "Techno",
  posterUrl: "",
  lineup: [],
  status: "live",
  tiers: [tier({})],
  ...over,
});

describe("ticket tiers", () => {
  it("marks a tier sold out when every ticket is sold", () => {
    expect(tierState(tier({ soldQty: 100 }))).toBe("sold_out");
  });

  it("marks a tier low when a tenth or less is left", () => {
    expect(tierState(tier({ soldQty: 90 }))).toBe("low");
    expect(tierState(tier({ soldQty: 89 }))).toBe("available");
  });

  it("quotes the cheapest tier that is still on sale", () => {
    const e = event({
      tiers: [tier({ price: 499, soldQty: 100 }), tier({ price: 799 }), tier({ price: 1999 })],
    });
    expect(lowestPrice(e)).toBe(799);
  });
});

describe("next event", () => {
  it("picks the soonest live event that has not started, skipping drafts and past dates", () => {
    const list = [
      event({ eventId: "later", date: "2027-02-01T21:00:00+05:30" }),
      event({ eventId: "draft", date: "2026-12-10T21:00:00+05:30", status: "draft" }),
      event({ eventId: "gone", date: "2026-12-01T21:00:00+05:30" }),
      event({ eventId: "soon", date: "2026-12-19T21:00:00+05:30" }),
    ];
    expect(getNextEvent(new Date("2026-12-08T10:00:00Z"), list)?.eventId).toBe("soon");
  });
});
