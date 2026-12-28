"use client";

import { useEffect, useMemo, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarPicker } from "./calendar-picker";

type DateStripBarProps = {
  value: Date | null;
  onChange?: (date: Date) => void;
  stepDays?: number;
  rangeCount?: { before: number; after: number };
  dates?: Date[];
  className?: string;
};

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const formatStripDate = (date: Date) => {
  const day = date.getDate();
  const month = date.toLocaleString("en-GB", { month: "short" });
  const year = date.getFullYear();
  return `${day} ${month}. ${year}`;
};

export function DateStripBar({
  value: propValue,
  onChange,
  stepDays = 7,
  rangeCount = { before: 3, after: 4 },
  dates: customDates,
  className,
}: DateStripBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const urlDate = searchParams.get("date");
  const value = useMemo(
    () => propValue ?? (urlDate ? new Date(urlDate) : null),
    [propValue, urlDate],
  );

  const handleDateChange = (date: Date) => {
    const dateStr = date.toISOString().split("T")[0];
    const params = new URLSearchParams(searchParams.toString());
    params.set("date", dateStr);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    onChange?.(date);
  };

  const activeButtonRef = useRef<HTMLButtonElement>(null);

  const stripDates = useMemo(() => {
    const activeDate = value ?? new Date();

    if (customDates && customDates.length > 0) {
      return customDates;
    }

    const list: Date[] = [];
    for (let i = -rangeCount.before; i <= rangeCount.after; i++) {
      const d = new Date(activeDate);
      d.setDate(d.getDate() + i * stepDays);
      list.push(d);
    }
    return list;
  }, [value, customDates, rangeCount.before, rangeCount.after, stepDays]);

  // Keep the selected date centered/visible on mobile when changed via dropdown or pill
  useEffect(() => {
    activeButtonRef.current?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [value]);

  return (
    <div
      className={`flex w-full items-center gap-2 rounded-2xl border border-slate-100 bg-white p-2 shadow-sm sm:gap-3 ${className ?? ""}`}
    >
      {/* Calendar dropdown trigger — stays pinned left, dropdown never clipped */}
      <div className="shrink-0">
        <CalendarPicker
          value={value}
          iconOnly
          onChange={(date) => {
            if (date) handleDateChange(date);
          }}
        />
      </div>

      {/* Scrollable horizontal date strip */}
      <div className="min-w-0 flex-1 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center gap-1.5 sm:gap-2 snap-x snap-mandatory">
          {stripDates.map((date) => {
            const selected = value ? isSameDay(date, value) : false;

            return (
              <button
                key={date.toISOString()}
                ref={selected ? activeButtonRef : null}
                type="button"
                onClick={() => handleDateChange(date)}
                className={`shrink-0 snap-center whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium transition-colors sm:px-4 sm:text-sm ${
                  selected
                    ? "bg-app-primary text-white shadow-sm"
                    : "text-app-primary-dark hover:bg-slate-100"
                }`}
              >
                {formatStripDate(date)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
