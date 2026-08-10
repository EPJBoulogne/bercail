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
  { href: "/disponibilite", label: "Disponibilité", Icon: AvailabilityIcon },
];

const worshipNav = [
  { href: "/repertoire", label: "Répertoire", Icon: MusicIcon },
  { href: "/listes", label: "Listes", Icon: ListIcon },
];

export function Sidebar({ isWorshipMember }: { isWorshipMember: boolean }) {
  const pathname = usePathname();
  const items = isWorshipMember ? [...baseNav, ...worshipNav] : baseNav;

  return (
    <nav className="hidden md:flex w-56 shrink-0 bg-ink text-white flex-col py-5">
      <div className="px-5 pb-5 mb-3 border-b border-white/10 font-display text-lg font-semibold">
        Bercail<span className="text-accent">.</span>
      </div>
      {items.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 px-5 py-3 text-sm border-l-[3px] transition-colors duration-100 active:bg-white/15 ${
              active
                ? "border-accent bg-white/5 text-white"
                : "border-transparent text-white/60 hover:text-white hover:bg-white/5"
            }`}
          >
            <span className="w-[22px] h-[22px] flex-shrink-0 inline-block">
              <Icon className={active ? "text-accent" : ""} />
            </span>
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}