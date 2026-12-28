import { createFileRoute, Link } from "@tanstack/react-router";

import crowd from "@/assets/gallery-crowd.webp.asset.json";
import decks from "@/assets/gallery-decks.webp.asset.json";
import entrance from "@/assets/gallery-entrance.webp.asset.json";
import friends from "@/assets/gallery-friends.webp.asset.json";
import hero from "@/assets/hero.webp.asset.json";
import { Countdown } from "@/components/site/Countdown";
import { EventCard } from "@/components/site/EventCard";
import { Marquee } from "@/components/site/Marquee";
import { NewsletterForm } from "@/components/site/NewsletterForm";
import { Reveal } from "@/components/site/Reveal";
import { Button } from "@/components/ui/button";
import { formatEventDate, getUpcomingEvents } from "@/lib/events";
import { site } from "@/lib/site";

const title = "HypeCo — Parties, Nightlife & Club Events in Jaipur";
const description =
  "Find the best parties in Jaipur. HypeCo runs club nights, rooftop parties and nightlife events in Jaipur — see what's on and get your tickets.";

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": ["Organization", "LocalBusiness"],
  name: site.name,
  description,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Jaipur",
    addressRegion: "Rajasthan",
    addressCountry: "IN",
  },
  areaServed: "Jaipur",
  sameAs: [site.instagramUrl],
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(organizationSchema) }],
  }),
  // Resolved on the server so the list is in the HTML; the countdown ticks on the client.
  loader: () => ({ upcoming: getUpcomingEvents(new Date()) }),
  component: Index,
});

const gallery = [
  { src: crowd.url, alt: "Packed dance floor with phone lights up at a HypeCo night in Jaipur" },
  { src: friends.url, alt: "Group of friends laughing at the bar during a HypeCo party" },
  { src: decks.url, alt: "DJ's hands on the mixer under orange light" },
  { src: entrance.url, alt: "Two guests posing at the club entrance" },
];

const testimonials = [
  {
    quote: "Best sound I've heard in Jaipur. Didn't check my phone once.",
    name: "Aanya",
    detail: "After Dark Vol. 6",
  },
  {
    quote: "Got in within two minutes, QR scan and done. That never happens here.",
    name: "Kabir",
    detail: "Rooftop Sessions",
  },
  {
    quote: "Came with three friends, left with thirty. HypeCo crowd is different.",
    name: "Simran",
    detail: "Neon Bazaar",
  },
];

function SectionHeading({ eyebrow, children }: { eyebrow: string; children: string }) {
  return (
    <div>
      <p className="eyebrow text-primary">{eyebrow}</p>
      <h2 className="mt-2 text-[clamp(2.5rem,8vw,6rem)] font-bold uppercase leading-[0.9]">
        {children}
      </h2>
    </div>
  );
}

function Index() {
  const { upcoming } = Route.useLoaderData();
  const next = upcoming[0];
  const nextDate = next ? formatEventDate(next.date) : null;

  return (
    <>
      {/* Hero */}
      <section className="shell pb-8 pt-8 sm:pt-12 lg:pb-12">
        <p className="eyebrow text-primary">Parties in Jaipur</p>
        <h1 className="mt-3 text-[clamp(3.25rem,15vw,15rem)] font-bold uppercase leading-[0.82]">
          Jaipur
          <br />
          after <span className="text-primary">dark</span>
        </h1>
        <div className="mt-6 grid gap-6 lg:mt-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4">
            <p className="max-w-md text-base text-muted-foreground sm:text-lg">
              Club nights, rooftop parties and one-off events for people who actually dance. See
              what's on and lock in your ticket.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="xl">
                <Link to="/events">See events</Link>
              </Button>
              <Button asChild size="xl" variant="outline">
                <a href={site.instagramUrl} target="_blank" rel="noreferrer">
                  Instagram
                </a>
              </Button>
            </div>
          </div>
          <div className="border border-border lg:col-span-8">
            <img
              src={hero.url}
              alt="Crowd with hands raised facing the DJ booth at a HypeCo party in Jaipur"
              width={1792}
              height={1008}
              fetchPriority="high"
              decoding="async"
              className="aspect-[16/9] w-full object-cover"
            />
          </div>
        </div>
      </section>

      <Marquee
        items={[
          "Parties in Jaipur",
          "Club nights",
          "Rooftop sessions",
          "Nightlife Jaipur",
          "Tickets on sale",
        ]}
      />

      {/* Next event countdown */}
      {next && nextDate && (
        <section aria-labelledby="next-event" className="shell py-14 sm:py-20">
          <Reveal>
            <div className="grid border border-border bg-surface lg:grid-cols-2">
              <div className="flex flex-col gap-4 border-b border-border p-5 sm:p-8 lg:border-b-0 lg:border-r">
                <p className="eyebrow text-primary">Next up</p>
                <h2
                  id="next-event"
                  className="text-[clamp(2.5rem,7vw,5.5rem)] font-bold uppercase leading-[0.9]"
                >
                  {next.title}
                </h2>
                <p className="text-muted-foreground">{next.description}</p>
                <dl className="mt-auto grid grid-cols-2 gap-px border border-border bg-border text-sm">
                  <div className="bg-surface p-3">
                    <dt className="eyebrow text-muted-foreground">Date</dt>
                    <dd className="mt-1 font-medium">{nextDate.long}</dd>
                  </div>
                  <div className="bg-surface p-3">
                    <dt className="eyebrow text-muted-foreground">Doors</dt>
                    <dd className="mt-1 font-medium">{nextDate.time}</dd>
                  </div>
                  <div className="col-span-2 bg-surface p-3">
                    <dt className="eyebrow text-muted-foreground">Venue</dt>
                    <dd className="mt-1 font-medium">
                      {next.venue}, {next.city}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="flex flex-col justify-between gap-6 p-5 sm:p-8">
                <p className="eyebrow text-muted-foreground">Doors open in</p>
                <Countdown to={next.date} />
                <Button asChild size="xl" className="w-full">
                  <Link to="/events">Get tickets</Link>
                </Button>
              </div>
            </div>
          </Reveal>
        </section>
      )}

      {/* Featured events */}
      <section aria-labelledby="featured" className="shell pb-14 sm:pb-20">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div id="featured">
            <SectionHeading eyebrow="Events in Jaipur">Coming up</SectionHeading>
          </div>
          <Link
            to="/events"
            className="eyebrow border-b border-primary pb-1 text-foreground hover:text-primary"
          >
            All events →
          </Link>
        </Reveal>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.slice(0, 3).map((event, i) => (
            <li key={event.eventId}>
              <Reveal delay={i * 0.08} className="h-full">
                <Link
                  to="/events"
                  className="block h-full"
                  aria-label={`${event.title} — see tickets`}
                >
                  <EventCard event={event} />
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      <Marquee tone="plain" items={["Last night was", "Loud", "Sweaty", "Sold out", "Unreal"]} />

      {/* Gallery */}
      <section
        id="gallery"
        aria-labelledby="gallery-heading"
        className="shell scroll-mt-20 py-14 sm:py-20"
      >
        <Reveal>
          <div id="gallery-heading">
            <SectionHeading eyebrow="Past nights">The proof</SectionHeading>
          </div>
        </Reveal>
        <ul className="mt-8 grid grid-cols-2 gap-px border border-border bg-border lg:grid-cols-4">
          {gallery.map((photo, i) => (
            <li key={photo.src} className="overflow-hidden bg-background">
              <Reveal delay={i * 0.06}>
                <img
                  src={photo.src}
                  alt={photo.alt}
                  width={800}
                  height={800}
                  loading="lazy"
                  decoding="async"
                  className="aspect-square w-full object-cover"
                />
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* Testimonials */}
      <section aria-labelledby="words" className="shell pb-14 sm:pb-20">
        <Reveal>
          <div id="words">
            <SectionHeading eyebrow="Word on the street">They said it</SectionHeading>
          </div>
        </Reveal>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {testimonials.map((t, i) => (
            <li key={t.name}>
              <Reveal delay={i * 0.08} className="h-full">
                <figure className="flex h-full flex-col justify-between gap-8 border border-border bg-surface p-5 sm:p-6">
                  <blockquote className="font-display text-2xl font-medium leading-tight tracking-tight">
                    “{t.quote}”
                  </blockquote>
                  <figcaption className="eyebrow text-muted-foreground">
                    <span className="text-primary">{t.name}</span> · {t.detail}
                  </figcaption>
                </figure>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* Newsletter + Instagram */}
      <section aria-labelledby="list" className="border-t border-border">
        <div className="shell grid gap-px bg-border lg:grid-cols-2">
          <Reveal className="bg-background py-12 sm:py-16 lg:pr-10">
            <p className="eyebrow text-primary">The list</p>
            <h2
              id="list"
              className="mt-2 text-[clamp(2.25rem,6vw,4.5rem)] font-bold uppercase leading-[0.9]"
            >
              First to know.
              <br />
              First in.
            </h2>
            <p className="mt-4 max-w-md text-muted-foreground">
              Line-ups and early bird tickets land in your inbox before they go public.
            </p>
            <div className="mt-6 max-w-lg">
              <NewsletterForm />
            </div>
          </Reveal>
          <Reveal
            delay={0.08}
            className="flex flex-col justify-between gap-8 bg-background py-12 sm:py-16 lg:pl-10"
          >
            <div>
              <p className="eyebrow text-primary">Instagram</p>
              <p className="mt-2 break-all font-display text-[clamp(2.25rem,6vw,4.5rem)] font-bold uppercase leading-[0.9] tracking-tighter">
                @{site.instagramHandle}
              </p>
              <p className="mt-4 max-w-md text-muted-foreground">
                Aftermovies, line-up drops and the photos you'll want to be tagged in.
              </p>
            </div>
            <div>
              <Button asChild size="xl" variant="outline">
                <a href={site.instagramUrl} target="_blank" rel="noreferrer">
                  Follow us
                </a>
              </Button>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
