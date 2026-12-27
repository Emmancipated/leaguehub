"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

type RoundStripBarProps = {
  rounds: number[];
  selectedRound: number | null;
  disabled?: boolean;
  className?: string;
};

export function RoundStripBar({
  rounds,
  selectedRound,
  disabled = false,
  className,
}: RoundStripBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handleRoundChange = (round: number | null) => {
    const params = new URLSearchParams(searchParams.toString());

    if (round === null) {
      params.delete("round");
    } else {
      params.set("round", round.toString());
    }

    // Clear matchType when changing rounds so filter resets
    params.set("matchType", "all");

    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const isSelected = (round: number) => selectedRound === round;

  return (
    <div
      className={`flex items-center gap-2 rounded-xl bg-white p-2 shadow-sm overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden ${className ?? ""}`}
    >
      <span
        className={`font-semibold tracking-wider text-app-primary-dark bg-[#E5E7EB] border border-[#E5E7EB] rounded-sm p-1.5 ${disabled ? "text-white bg-[#AEAEB2]" : ""}`}
      >
        Rounds
      </span>

      {rounds.map((round) => (
        <button
          key={round}
          type="button"
          onClick={
            disabled
              ? undefined
              : () => handleRoundChange(isSelected(round) ? null : round)
          }
          disabled={disabled}
          className={`shrink-0 snap-center whitespace-nowrap rounded-lg px-3 py-2 font-medium transition-colors ${
            disabled
              ? "text-slate-400 bg-slate-50 cursor-not-allowed"
              : isSelected(round)
                ? "bg-app-primary text-white shadow-sm"
                : "text-app-primary-dark hover:bg-slate-100"
          }`}
        >
          Round {round}
        </button>
      ))}
    </div>
  );
}
