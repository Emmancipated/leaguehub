"use client";

import { useMemo, useState } from "react";
import { DateStripBar } from "@/components/public/date-strip";

type FilteredFixturesProps = {
  matches: any[]; // use your actual match type here
  tournamentName: string;
  slug: string;
};

export function FilteredFixtures({
  matches,
  tournamentName,
  slug,
}: FilteredFixturesProps) {
  const [selectedDate, setSelectedDate] = useState<Date | null>(
    new Date(2026, 8, 27), // or null / new Date()
  );

  const handleDateChange = (date: Date) => {
    setSelectedDate(date);
    // Any client-side action (analytics, filtering, etc.)
  };

  // Optional: filter matches to the selected date
  const filteredMatches = useMemo(() => {
    if (!selectedDate) return matches;

    return matches.filter((match) => {
      if (!match.scheduledAt) return false;
      const d = new Date(match.scheduledAt);
      return (
        d.getFullYear() === selectedDate.getFullYear() &&
        d.getMonth() === selectedDate.getMonth() &&
        d.getDate() === selectedDate.getDate()
      );
    });
  }, [matches, selectedDate]);

  return (
    <div className="space-y-6">
      <DateStripBar
        value={selectedDate}
        onChange={handleDateChange}
        stepDays={7}
      />

      {/* Render your existing fixtures UI using filteredMatches */}
    </div>
  );
}
