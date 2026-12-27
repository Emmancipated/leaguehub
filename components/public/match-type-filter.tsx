"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

type MatchTypeFilterBarProps = {
  filter: string;
  hideAll?: boolean;
  className?: string;
};

export function MatchTypeFilterBar({
  filter,
  hideAll = false,
  className,
}: MatchTypeFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handleFilterChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("matchType", value);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const options = [
    { value: "all", label: "All matches" },
    { value: "results", label: "Results only" },
    { value: "fixtures", label: "Fixtures only" },
  ].filter((o) => !(hideAll && o.value === "all"));

  return (
    <div
      className={`flex items-center gap-2 rounded-4xl bg-white p-2 shadow-sm ${className ?? ""}`}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => handleFilterChange(option.value)}
          className={`shrink-0 snap-center whitespace-nowrap rounded-[20px] px-3 py-2 font-medium transition-colors ${
            filter === option.value
              ? "bg-app-primary text-white shadow-sm"
              : "text-app-primary-dark hover:bg-slate-100"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
