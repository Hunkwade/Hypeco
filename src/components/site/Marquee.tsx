import { cn } from "@/lib/utils";

/** Looping text strip. Decorative: hidden from assistive tech. */
export function Marquee({
  items,
  tone = "accent",
  className,
}: {
  items: string[];
  tone?: "accent" | "plain";
  className?: string;
}) {
  const half = (
    <div className="flex shrink-0 items-center">
      {items.map((item, i) => (
        <span key={i} className="flex items-center">
          <span className="px-5 font-display text-lg font-bold uppercase tracking-tight sm:text-2xl">
            {item}
          </span>
          <span className="text-lg sm:text-2xl">✦</span>
        </span>
      ))}
    </div>
  );
  return (
    <div
      aria-hidden="true"
      className={cn(
        "overflow-hidden border-y py-3",
        tone === "accent"
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-background text-foreground",
        className,
      )}
    >
      <div className="marquee-track">
        {half}
        {half}
      </div>
    </div>
  );
}
