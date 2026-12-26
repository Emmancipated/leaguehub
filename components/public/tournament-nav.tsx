"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Grid2X2,
  CalendarMinus2,
  ListOrdered,
  UserRoundGroup,
  ChartNoAxesCombined,
} from "lucide-react";

type TournamentNavProps = {
  slug: string;
};

const navigation = [
  {
    label: "Overview",
    path: "",
    icon: Grid2X2,
  },
  {
    label: "Fixtures & Results",
    path: "/fixtures",
    icon: CalendarMinus2,
  },
  {
    label: "Standings",
    path: "/standings",
    icon: ListOrdered,
  },
  {
    label: "Teams",
    path: "/teams",
    icon: UserRoundGroup,
  },
  {
    label: "Stats",
    path: "/stats",
    icon: ChartNoAxesCombined,
  },
];

export function TournamentNav({ slug }: TournamentNavProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Tournament navigation"
      className="sticky top-0 z-30 mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6 lg:px-6 lg:py-8"
    >
      <div className="p-3 border-[#E5E7EB] bg-white shadow-[0_4px_18px_rgba(16,42,67,0.06)] backdrop-blur rounded-xl w-full max-w-170">
        <div className="flex overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden">
          {navigation.map((item) => {
            const href = `/tournaments/${slug}${item.path}`;

            const isActive =
              item.path === ""
                ? pathname === `/tournaments/${slug}`
                : pathname.startsWith(href);

            const Icon = item.icon;

            return (
              <Link
                key={item.label}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex shrink-0 items-center gap-2 p-3 text-sm font-medium transition sm:px-5 rounded-[14px] ${
                  isActive
                    ? "text-white bg-app-primary border-2 border-[#BEDBFF] "
                    : "text-app-primary-dark hover:text-[#102a43]"
                }`}
              >
                <Icon className="h-4 w-4" />

                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
