import {
  formatEventDate,
  formatINR,
  isSoldOut,
  lowestPrice,
  tierState,
  type HypeEvent,
} from "@/lib/events";

export function EventCard({ event, eager = false }: { event: HypeEvent; eager?: boolean }) {
  const d = formatEventDate(event.date);
  const soldOut = isSoldOut(event);
  const from = lowestPrice(event);
  const low = !soldOut && event.tiers.some((t) => tierState(t) === "low");

  return (
    <article className="group flex h-full flex-col border border-border bg-surface transition-colors hover:border-primary">
      <div className="relative aspect-[4/5] overflow-hidden border-b border-border">
        <img
          src={event.posterUrl}
          alt={`${event.title} at ${event.venue}`}
          width={864}
          height={1080}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute left-0 top-0 bg-background px-3 py-2 text-center">
          <div className="font-display text-3xl font-bold leading-none">{d.day}</div>
          <div className="eyebrow mt-1 text-primary">{d.month}</div>
        </div>
        <div className="eyebrow absolute bottom-0 right-0 bg-background px-3 py-2">
          {event.category}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <h3 className="text-2xl font-bold uppercase leading-none sm:text-3xl">{event.title}</h3>
        <p className="text-sm text-muted-foreground">
          {d.weekday} · {d.time} · {event.venue}
        </p>
        <p className="text-sm text-muted-foreground">{event.lineup.join(" / ")}</p>

        <div className="mt-auto flex items-end justify-between border-t border-border pt-4">
          <div>
            <div className="eyebrow text-muted-foreground">{soldOut ? "Tickets" : "From"}</div>
            <div className="font-display text-2xl font-bold">
              {soldOut || from === null ? "Sold out" : formatINR(from)}
            </div>
          </div>
          {low && (
            <span className="eyebrow bg-primary px-2 py-1 text-primary-foreground">
              Selling fast
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
