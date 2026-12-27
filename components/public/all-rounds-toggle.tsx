"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

type AllRoundsToggleProps = {
  allRounds: boolean;
  className?: string;
};

export function AllRoundsToggle({
  allRounds,
  className,
}: AllRoundsToggleProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handleToggle = () => {
    const params = new URLSearchParams(searchParams.toString());

    if (allRounds) {
      params.delete("round");
    } else {
      params.set("round", "all");
    }

    params.set("matchType", "all");

    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={allRounds}
      onClick={handleToggle}
      className={`min-w-35 md:min-w-43 inline-flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-sm transition-opacity hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
        className ?? ""
      } `}
    >
      <span
        className={`text-xs md:text-base font-semibold ${allRounds ? "text-app-primary-dark" : "text-[#AEAEB2] "}`}
      >
        All Rounds:
      </span>

      <span
        className={`relative inline-flex h-7 w-10 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out ${
          allRounds ? "bg-app-primary" : "bg-[#AEAEB2]"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ease-in-out ${
            allRounds ? "translate-x-4" : "translate-x-1"
          }`}
        />
      </span>
    </button>
  );
}
