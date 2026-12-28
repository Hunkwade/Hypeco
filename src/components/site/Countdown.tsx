import { useEffect, useState } from "react";

function partsUntil(target: number, now: number) {
  const s = Math.max(0, Math.floor((target - now) / 1000));
  return [
    { label: "Days", value: Math.floor(s / 86400) },
    { label: "Hours", value: Math.floor((s % 86400) / 3600) },
    { label: "Mins", value: Math.floor((s % 3600) / 60) },
    { label: "Secs", value: s % 60 },
  ];
}

/** Ticks on the client only: the server cannot know the visitor's clock. */
export function Countdown({ to }: { to: string }) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const parts = partsUntil(target, now ?? target);

  return (
    <div
      role="timer"
      aria-label="Time until doors open"
      className="grid grid-cols-4 gap-px bg-border"
    >
      {parts.map((p) => (
        <div key={p.label} className="bg-background px-2 py-4 text-center sm:py-6">
          <div className="font-display text-4xl font-bold tabular-nums tracking-tighter sm:text-6xl lg:text-7xl">
            {now === null ? "--" : String(p.value).padStart(2, "0")}
          </div>
          <div className="eyebrow mt-1 text-muted-foreground">{p.label}</div>
        </div>
      ))}
    </div>
  );
}
