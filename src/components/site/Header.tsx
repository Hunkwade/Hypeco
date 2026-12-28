import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { site } from "@/lib/site";

const plainLink = "eyebrow py-3 text-muted-foreground transition-colors hover:text-foreground";
const navLink = `${plainLink} data-[status=active]:text-foreground`;

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="shell flex h-14 items-center justify-between gap-4 sm:h-16">
        <Link
          to="/"
          className="font-display text-2xl font-bold uppercase tracking-tighter"
          aria-label={`${site.name} home`}
        >
          Hype<span className="text-primary">Co</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-4 sm:gap-8">
          <Link to="/events" className={navLink}>
            Events
          </Link>
          <Link to="/" hash="gallery" className={`${plainLink} hidden sm:block`}>
            Gallery
          </Link>
          <a
            href={site.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className={`${plainLink} hidden md:block`}
          >
            Instagram
          </a>
          <Button asChild size="sm" className="h-9 px-4">
            <Link to="/events">Tickets</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
