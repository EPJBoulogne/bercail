"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HomeIcon,
  CalendarIcon,
  AvailabilityIcon,
  MusicIcon,
  ListIcon,
} from "./NavIcons";

const baseNav = [
  { href: "/", label: "Accueil", Icon: HomeIcon },
  { href: "/calendrier", label: "Calendrier", Icon: CalendarIcon },
  { href: "/disponibilite", label: "Dispo", Icon: AvailabilityIcon },
];

const worshipNav = [
  { href: "/repertoire", label: "Répertoire", Icon: MusicIcon },
  { href: "/listes", label: "Listes", Icon: ListIcon },
];

export function MobileNav({ isWorshipMember }: { isWorshipMember: boolean }) {
  const pathname = usePathname();
  const items = isWorshipMember ? [...baseNav, ...worshipNav] : baseNav;

  return (
    <div className="md:hidden fixed inset-x-0 bottom-0 z-40">
      <div className="h-[2px] bg-gradient-to-r from-accent to-gold" />
      <nav
        className="bg-white flex"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {items.map(({ href, label, Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className="flex-1 min-w-0 flex flex-col items-center justify-center gap-1 py-2 transition-colors duration-100 active:bg-gray-100"
            >
              <span
                className={`inline-flex items-center justify-center rounded-lg px-3 py-1 transition-colors duration-100 ${
                  active ? "bg-accent-soft text-accent" : "text-gray-400"
                }`}
              >
                <span className="w-5 h-5 inline-block">
                  <Icon />
                </span>
              </span>
              <span
                className={`text-[10.5px] leading-none truncate max-w-full px-0.5 mt-0.5 ${
                  active ? "text-accent font-medium" : "text-gray-400"
                }`}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}