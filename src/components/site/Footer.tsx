import { Link } from "@tanstack/react-router";

import { site } from "@/lib/site";

export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <div className="font-display text-5xl font-bold uppercase tracking-tighter sm:text-7xl">
            Hype<span className="text-primary">Co</span>
          </div>
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">
            Parties, club nights and events in Jaipur, Rajasthan.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-col gap-3 text-sm">
          <span className="eyebrow text-muted-foreground">Explore</span>
          <Link to="/events" className="hover:text-primary">
            Upcoming events
          </Link>
          <Link to="/" hash="gallery" className="hover:text-primary">
            Gallery
          </Link>
        </nav>
        <div className="flex flex-col gap-3 text-sm">
          <span className="eyebrow text-muted-foreground">Follow</span>
          <a
            href={site.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="hover:text-primary"
          >
            Instagram @{site.instagramHandle}
          </a>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="shell eyebrow flex flex-wrap justify-between gap-2 py-4 text-muted-foreground">
          <span>
            © {new Date().getFullYear()} {site.name}
          </span>
          <span>Jaipur, India</span>
        </div>
      </div>
    </footer>
  );
}
