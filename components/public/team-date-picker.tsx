"use client";

import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarPicker } from "./calendar-picker";

type TeamDatePickerProps = {
  value: Date | null;
  className?: string;
};

export function TeamDatePicker({ value, className }: TeamDatePickerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const urlDate = searchParams.get("date");
  const selected = useMemo(
    () => value ?? (urlDate ? new Date(urlDate) : null),
    [value, urlDate],
  );

  const handleChange = (date: Date | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (date) {
      params.set("date", date.toISOString().split("T")[0]);
    } else {
      params.delete("date");
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  };

  return (
    <div className={`flex justify-center ${className ?? ""}`}>
      <CalendarPicker value={selected} onChange={handleChange} iconOnly />
    </div>
  );
}
