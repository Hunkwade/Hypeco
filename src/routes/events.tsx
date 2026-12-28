import { createFileRoute } from "@tanstack/react-router";

import { EventCard } from "@/components/site/EventCard";
import { Reveal } from "@/components/site/Reveal";
import { getUpcomingEvents } from "@/lib/events";

const title = "Upcoming Events in Jaipur — HypeCo";
const description =
  "All upcoming HypeCo parties and club events in Jaipur: dates, venues, line-ups and ticket prices.";

export const Route = createFileRoute("/events")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: () => ({ upcoming: getUpcomingEvents(new Date()) }),
  component: EventsPage,
});

function EventsPage() {
  const { upcoming } = Route.useLoaderData();

  return (
    <section className="shell py-10 sm:py-16">
      <p className="eyebrow text-primary">Events in Jaipur</p>
      <h1 className="mt-3 text-[clamp(3rem,13vw,11rem)] font-bold uppercase leading-[0.85]">
        What's on
      </h1>
      <p className="mt-4 max-w-xl text-muted-foreground">
        Every upcoming HypeCo night. Online booking opens here soon.
      </p>

      {upcoming.length === 0 ? (
        <p className="mt-10 border border-border bg-surface p-6 font-display text-2xl font-bold uppercase">
          Nothing announced yet. Check back soon.
        </p>
      ) : (
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.map((event, i) => (
            <li key={event.eventId}>
              <Reveal delay={i * 0.08} className="h-full">
                <EventCard event={event} eager={i < 3} />
              </Reveal>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
