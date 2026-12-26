import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, ChevronRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { DateStripBar } from "@/components/public/date-strip";
import { Tooltip } from "@/components/public/tooltip";

type Props = {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{ date?: string }>;
};

function formatDate(date: Date | null) {
  if (!date) return "TBD";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatMatchDate(date: Date | null) {
  if (!date) return null;

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatMatchDay(date: Date | null) {
  if (!date) return null;

  return new Intl.DateTimeFormat("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getMatchStatusLabel(status: string) {
  switch (status) {
    case "SCHEDULED":
      return "Upcoming";
    case "LIVE":
      return "Live";
    case "HALF_TIME":
      return "Half Time";
    case "COMPLETED":
      return "Full Time";
    case "POSTPONED":
      return "Postponed";
    case "CANCELLED":
      return "Cancelled";
    default:
      return status.replaceAll("_", " ");
  }
}

function getScoreClasses(homeScore: number, awayScore: number) {
  if (homeScore === awayScore) {
    return {
      home: "text-slate-950",
      away: "text-slate-950",
    };
  }

  return {
    home: homeScore > awayScore ? "text-emerald-600" : "text-rose-600",
    away: awayScore > homeScore ? "text-emerald-600" : "text-rose-600",
  };
}

export default async function PublicTournamentPage({
  params,
  searchParams,
}: Props) {
  const { slug } = await params;
  const { date: dateParam } = await searchParams;

  const selectedDate = dateParam ? new Date(dateParam) : null;

  const isOnOrBefore = (a: Date | null, b: Date | null) => {
    if (!a || !b) return false;
    return a.getTime() <= b.getTime();
  };

  const tournament = await prisma.tournament.findUnique({
    where: {
      slug,
    },
    include: {
      settings: true,

      teams: {
        where: {
          isActive: true,
        },
        orderBy: {
          name: "asc",
        },
      },

      matches: {
        include: {
          homeTeam: true,
          awayTeam: true,
        },
        orderBy: [
          {
            roundNumber: "asc",
          },
          {
            scheduledAt: "asc",
          },
          {
            matchNumber: "asc",
          },
        ],
      },
    },
  });

  if (!tournament) {
    notFound();
  }

  const liveMatches = tournament.matches.filter(
    (match) => match.status === "LIVE" || match.status === "HALF_TIME",
  );

  /*
   * Date filtering
   * When a date is selected from the DateStripBar, sections below
   * are filtered to matches on/around that date.
   */
  const matchesUpToDate = tournament.matches.filter((m) => {
    if (!selectedDate) return true;
    if (!m.scheduledAt) return false;
    return isOnOrBefore(new Date(m.scheduledAt), selectedDate);
  });

  const completedUpToDate = matchesUpToDate.filter(
    (m) => m.status === "COMPLETED",
  );

  const upcomingMatches = tournament.matches.filter((m) => {
    if (!selectedDate) return false;
    if (!m.scheduledAt) return false;
    const d = new Date(m.scheduledAt);
    const isSameDay =
      d.getFullYear() === selectedDate.getFullYear() &&
      d.getMonth() === selectedDate.getMonth() &&
      d.getDate() === selectedDate.getDate();
    return (m.status === "SCHEDULED" || m.status === "POSTPONED") && isSameDay;
  });

  const displayedMatches = completedUpToDate
    .sort(
      (a, b) =>
        new Date(b.scheduledAt!).getTime() - new Date(a.scheduledAt!).getTime(),
    )
    .slice(0, 6);

  const matchDayLabel = selectedDate
    ? (() => {
        const matchesOnDate = tournament.matches.filter((m) => {
          if (!m.scheduledAt) return false;
          const d = new Date(m.scheduledAt);
          return (
            d.getFullYear() === selectedDate.getFullYear() &&
            d.getMonth() === selectedDate.getMonth() &&
            d.getDate() === selectedDate.getDate()
          );
        });
        const matchWithRound = matchesOnDate.find((m) => m.roundNumber != null);
        const roundNumber = matchWithRound?.roundNumber ?? null;
        const formattedDay = formatMatchDay(selectedDate);
        return roundNumber != null
          ? `Match day ${roundNumber} - ${formattedDay}.`
          : formattedDay
            ? `${formattedDay}.`
            : null;
      })()
    : null;

  /*
   * Leaderboard: goal scorers + assists from matches up to selected date
   */
  const goalEvents = await prisma.matchEvent.findMany({
    where: {
      match: { tournamentId: tournament.id },
      type: "GOAL",
    },
    include: {
      player: {
        select: { id: true, firstName: true, lastName: true },
      },
      matchPlayer: {
        select: { id: true, name: true },
      },
      assistedByPlayer: {
        select: { id: true, firstName: true, lastName: true },
      },
      assistedByMatchPlayer: {
        select: { id: true, name: true },
      },
      match: {
        select: { scheduledAt: true },
      },
    },
  });

  const filteredGoalEvents = selectedDate
    ? goalEvents.filter(
        (e) =>
          e.match?.scheduledAt &&
          isOnOrBefore(new Date(e.match.scheduledAt), selectedDate),
      )
    : goalEvents;

  const scorerMap = new Map<
    string,
    { name: string; goals: number; assists: number }
  >();

  for (const e of filteredGoalEvents) {
    const playerName = e.player
      ? `${e.player.firstName} ${e.player.lastName}`
      : e.matchPlayer?.name;

    if (!playerName) continue;

    if (!scorerMap.has(playerName)) {
      scorerMap.set(playerName, { name: playerName, goals: 0, assists: 0 });
    }
    scorerMap.get(playerName)!.goals += 1;

    if (e.assistedByPlayer) {
      const assistName = `${e.assistedByPlayer.firstName} ${e.assistedByPlayer.lastName}`;
      if (!scorerMap.has(assistName)) {
        scorerMap.set(assistName, { name: assistName, goals: 0, assists: 0 });
      }
      scorerMap.get(assistName)!.assists += 1;
    } else if (e.assistedByMatchPlayer) {
      const assistName = e.assistedByMatchPlayer.name;
      if (!scorerMap.has(assistName)) {
        scorerMap.set(assistName, { name: assistName, goals: 0, assists: 0 });
      }
      scorerMap.get(assistName)!.assists += 1;
    }
  }

  const leaderboard = Array.from(scorerMap.values())
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists)
    .slice(0, 10);

  /*
   * Last 5 games form per team (completed matches up to selected date)
   */
  const teamForm = new Map<string, string[]>();
  for (const team of tournament.teams) {
    const teamMatches = completedUpToDate
      .filter((m) => m.homeTeamId === team.id || m.awayTeamId === team.id)
      .sort(
        (a, b) =>
          new Date(b.scheduledAt!).getTime() -
          new Date(a.scheduledAt!).getTime(),
      )
      .slice(0, 5);

    const form = teamMatches.map((m) => {
      if (m.homeTeamId === team.id) {
        return m.homeScore > m.awayScore
          ? "W"
          : m.homeScore < m.awayScore
            ? "L"
            : "D";
      }
      return m.awayScore > m.homeScore
        ? "W"
        : m.awayScore < m.homeScore
          ? "L"
          : "D";
    });

    teamForm.set(team.id, form);
  }

  const format =
    tournament.settings?.competitionFormat === "LEAGUE"
      ? "League"
      : tournament.settings?.competitionFormat === "GROUP_AND_KNOCKOUT"
        ? "Group & Knockout"
        : tournament.settings?.competitionFormat === "KNOCKOUT"
          ? "Knockout"
          : "Competition";

  return (
    <div className="space-y-10">
      {/* Date strip bar */}
      <DateStripBar value={selectedDate} className="" />

      {/* Tournament summary */}
      <section>
        <div>
          <h4 className="text-3xl font-semibold  text-app-primary-dark mb-3">
            Participating Teams{" "}
            {tournament.teams.length > 0 && `(${tournament.teams.length})`}
          </h4>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex-1">
              {tournament.teams.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  No teams registered yet.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8">
                  {tournament.teams.map((team) => (
                    <div
                      key={team.id}
                      className="flex flex-col items-center gap-2.5 p-2.5 transition"
                    >
                      <img
                        src={
                          team.logoUrl ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            team.shortName || team.name.slice(0, 2),
                          )}&background=4296f6&color=fff&bold=true`
                        }
                        alt={`${team.name} logo`}
                        className="h-20 w-20 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
                        loading="lazy"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xl font-semibold text-app-primary-dark">
                          {team.name}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Recent matches */}
      <section>
        <div>
          <h4 className="text-3xl font-semibold  text-app-primary-dark mb-3 flex justify-between items-center">
            Recent Games Results
            <Link
              href={`/tournaments/${tournament.slug}/fixtures`}
              className="inline-flex items-center gap-1 text-sm font-semibold text-app-primary-dark"
            >
              View all
            </Link>
          </h4>

          <h4 className="text-2xl font-normal  text-app-primary-dark mb-3 flex justify-between items-center">
            {matchDayLabel}
          </h4>
        </div>

        {displayedMatches.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />

            <p className="mt-3 text-sm font-semibold text-slate-700">
              No matches yet
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Fixtures will appear here once they are generated.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {displayedMatches.map((match) => (
              <Link
                key={match.id}
                href={`/tournaments/${tournament.slug}/matches/${match.id}`}
                className="block px-5 py-5 transition hover:bg-slate-50 sm:px-6 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
              >
                <div className="space-y-5">
                  {/* home team */}
                  <div className="flex justify-between items-center gap-2.5">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={
                          match.homeTeam.logoUrl ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            match.homeTeam.shortName ||
                              match.homeTeam.name.slice(0, 2),
                          )}&background=4296f6&color=fff&bold=true`
                        }
                        alt={`${match.homeTeam.name} logo`}
                        className="h-12 w-12 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
                        loading="lazy"
                      />
                      <p className=" text-lg font-semibold text-app-primary-dark">
                        {match.homeTeam.name}
                      </p>
                    </div>
                    <p className="text-lg font-semibold text-app-primary-dark">
                      {match.homeScore}
                    </p>
                  </div>

                  {/* away team */}
                  <div className="flex justify-between items-center gap-2.5">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={
                          match.awayTeam.logoUrl ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            match.awayTeam.shortName ||
                              match.awayTeam.name.slice(0, 2),
                          )}&background=4296f6&color=fff&bold=true`
                        }
                        alt={`${match.awayTeam.name} logo`}
                        className="h-12 w-12 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
                        loading="lazy"
                      />
                      <p className=" text-lg font-semibold text-app-primary-dark">
                        {match.awayTeam.name}
                      </p>
                    </div>
                    <p className="text-lg font-semibold text-app-primary-dark">
                      {match.awayScore}
                    </p>
                  </div>
                  <div className="text-sm font-medium text-[#4A5565] bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg px-3 py-2 w-fit">
                    View Details
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recent results */}
      <section>
        <div>
          <h4 className="text-3xl font-semibold  text-app-primary-dark mb-3 flex justify-between items-center">
            Upcoming Games Fixtures
            <Link
              href={`/tournaments/${tournament.slug}/fixtures`}
              className="inline-flex items-center gap-1 text-sm font-semibold text-app-primary-dark"
            >
              View all
            </Link>
          </h4>

          <h4 className="text-2xl font-normal  text-app-primary-dark mb-3 flex justify-between items-center">
            {matchDayLabel}
          </h4>
        </div>

        {upcomingMatches.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />

            <p className="mt-3 text-sm font-semibold text-slate-700">
              No upcoming fixtures
            </p>

            <p className="mt-1 text-sm text-slate-500">
              There are no matches scheduled for the selected date.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {upcomingMatches.map((match) => (
              <Link
                key={match.id}
                href={`/tournaments/${tournament.slug}/matches/${match.id}`}
                className=" px-5 py-5 transition hover:bg-slate-50 sm:px-6 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4 flex justify-between items-center"
              >
                <div className="space-y-5">
                  {/* home team */}
                  <div className="flex items-center gap-2.5">
                    <img
                      src={
                        match.homeTeam.logoUrl ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          match.homeTeam.shortName ||
                            match.homeTeam.name.slice(0, 2),
                        )}&background=4296f6&color=fff&bold=true`
                      }
                      alt={`${match.homeTeam.name} logo`}
                      className="h-12 w-12 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
                      loading="lazy"
                    />
                    <p className=" text-lg font-semibold text-app-primary-dark">
                      {match.homeTeam.name}
                    </p>
                  </div>

                  {/* away team */}
                  <div className="flex items-center gap-2.5">
                    <img
                      src={
                        match.awayTeam.logoUrl ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          match.awayTeam.shortName ||
                            match.awayTeam.name.slice(0, 2),
                        )}&background=4296f6&color=fff&bold=true`
                      }
                      alt={`${match.awayTeam.name} logo`}
                      className="h-12 w-12 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
                      loading="lazy"
                    />
                    <p className=" text-lg font-semibold text-app-primary-dark">
                      {match.awayTeam.name}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <ChevronRight className="h-6 w-6 text-app-primary-dark" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Standings, Leaderboard, Form */}
      <section className="grid gap-6 lg:grid-cols-3 h-[600px]">
        {/* Standings */}
        <div className="h-full flex flex-col">
          <h4 className="font-semibold text-app-primary-dark mb-3 flex justify-between items-center">
            Standings
            <Link
              href={`/tournaments/${tournament.slug}/fixtures`}
              className="inline-flex items-center gap-1 text-sm font-semibold text-app-primary-dark"
            >
              View all{" "}
              <div className="flex flex-col items-center gap-2">
                <ChevronRight className="h-6 w-6 text-app-primary-dark" />
              </div>
            </Link>
          </h4>
          <div className="flex-1 min-h-0 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm flex flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="text-[18px] font-bold tracking-wider ">
                    <th className="px-4 py-3 text-center"></th>
                    <th className="px-4 py-3">Teams</th>
                    <th className="px-4 py-3 text-center">
                      <Tooltip label="Games">G</Tooltip>
                    </th>
                    <th className="px-4 py-3 text-center">
                      <Tooltip label="Points">P</Tooltip>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(() => {
                    // Simple standings computed from completed matches up to date
                    const standingsMap = new Map<
                      string,
                      { teamName: string; played: number; points: number }
                    >();
                    for (const team of tournament.teams) {
                      standingsMap.set(team.id, {
                        teamName: team.name,
                        played: 0,
                        points: 0,
                      });
                    }

                    for (const m of completedUpToDate) {
                      const home = standingsMap.get(m.homeTeamId);
                      const away = standingsMap.get(m.awayTeamId);
                      if (!home || !away) continue;
                      home.played += 1;
                      away.played += 1;

                      if (m.homeScore > m.awayScore) {
                        home.points += 3;
                      } else if (m.homeScore < m.awayScore) {
                        away.points += 3;
                      } else {
                        home.points += 1;
                        away.points += 1;
                      }
                    }

                    return Array.from(standingsMap.values())
                      .sort(
                        (a, b) => b.points - a.points || b.played - a.played,
                      )
                      .slice(0, 8)
                      .map((s, i) => (
                        <tr
                          key={s.teamName}
                          className="transition hover:bg-slate-50"
                        >
                          <td className="px-4 py-2.5 text-center">{i + 1}</td>
                          <td className="px-4 py-2.5 font-semibold ">
                            {s.teamName}
                          </td>
                          <td className="px-4 py-2.5 text-center ">
                            {s.played}
                          </td>
                          <td className="px-4 py-2.5 text-center font-bold ">
                            {s.points}
                          </td>
                        </tr>
                      ));
                  })()}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500 text-right mt-2 px-4">
              {selectedDate
                ? `Up to ${selectedDate.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
                : "All matches"}
            </p>
          </div>
        </div>

        {/* Leaderboard */}
        <div className="h-full flex flex-col">
          <h4 className="font-semibold text-app-primary-dark mb-3 flex justify-between items-center">
            Leaderboard
            <Link
              href={`/tournaments/${tournament.slug}/fixtures`}
              className="inline-flex items-center gap-1 text-sm font-semibold text-app-primary-dark"
            >
              View all{" "}
              <div className="flex flex-col items-center gap-2">
                <ChevronRight className="h-6 w-6 text-app-primary-dark" />
              </div>
            </Link>
          </h4>
          <div className="flex-1 min-h-0 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm flex flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="text-[18px] font-bold tracking-wider">
                    <th className="px-4 py-3 text-center"></th>
                    <th className="px-4 py-3">Player</th>
                    <th className="px-4 py-3 text-center">
                      <Tooltip label="Goals">G</Tooltip>
                    </th>
                    <th className="px-4 py-3 text-center">
                      <Tooltip label="Assists">A</Tooltip>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaderboard.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center">
                        <p className="text-sm text-slate-500">No goals yet</p>
                      </td>
                    </tr>
                  ) : (
                    leaderboard.map((s, i) => (
                      <tr
                        key={s.name}
                        className="transition hover:bg-slate-50 text-app-primary-dark"
                      >
                        <td className="px-4 py-2.5 text-center">{i + 1}</td>
                        <td className="px-4 py-2.5 font-semibold">{s.name}</td>
                        <td className="px-4 py-2.5 text-center">
                          <span className="">{s.goals}</span>
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <span className="">{s.assists}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500 text-right mt-2 px-4">
              {selectedDate
                ? `Up to ${selectedDate.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
                : "All matches"}
            </p>
          </div>
        </div>
        {/* Last 5 Form */}
        <div className="h-full flex flex-col">
          <h4 className="font-semibold text-app-primary-dark mb-3 flex justify-between items-center">
            Last 5 Form
            <Link
              href={`/tournaments/${tournament.slug}/fixtures`}
              className="inline-flex items-center gap-1 text-sm font-semibold text-app-primary-dark"
            >
              View all{" "}
              <div className="flex flex-col items-center gap-2">
                <ChevronRight className="h-6 w-6 text-app-primary-dark" />
              </div>
            </Link>
          </h4>
          <div className="flex-1 min-h-0 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm flex flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#E5E7EB]">
              <div className="px-5 py-4 flex items-center justify-between hover:bg-slate-50 transition">
                <div className="flex items-center gap-3">
                  <div className="text-center min-w-[24px]">
                    <span className="text-xs font-bold text-slate-600"></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-app-primary-dark truncate min-w-0 text-[18px]">
                      Teams
                    </span>
                  </div>
                </div>
              </div>
              {tournament.teams.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-sm text-slate-500">No teams yet</p>
                </div>
              ) : (
                Array.from(teamForm.entries()).map(([teamId, form], i) => {
                  const team = tournament.teams.find((t) => t.id === teamId);
                  if (!team) return null;
                  const formLabels = {
                    W: "text-white bg-[#10E287] ",
                    D: "text-white bg-[#DFB837]",
                    L: "text-white bg-[#C8291A]",
                  };
                  return (
                    <div
                      key={teamId}
                      className="px-5 py-4 flex items-center justify-between hover:bg-slate-50 transition"
                    >
                      <div className="flex items-center gap-3">
                        <div className="text-center min-w-[24px]">
                          <span className="text-xs font-bold text-slate-600">
                            {i + 1}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {/* <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                            {team.shortName?.slice(0, 2).toUpperCase() ??
                              team.name.slice(0, 2).toUpperCase()}
                          </div> */}
                          <span className="font-semibold text-slate-900 truncate min-w-0">
                            {team.name}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {[0, 1, 2, 3, 4].map((idx) => {
                          const result = form[idx];
                          return (
                            <span
                              key={idx}
                              className={`text-xs font-bold text-white rounded-3xl w-8 h-7 flex items-center justify-center ${result ? formLabels[result as keyof typeof formLabels] : "bg-slate-200 text-slate-400"}`}
                            >
                              {result || "-"}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <p className="text-xs text-slate-500 text-right mt-2 px-4">
              {selectedDate
                ? `Up to ${selectedDate.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
                : "All matches"}
            </p>
          </div>
        </div>
      </section>

      {/* Live matches */}
      {/* {liveMatches.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-red-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-red-100 bg-red-50/50 px-5 py-4 sm:px-6">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />
                <h2 className="font-semibold text-slate-950">Live matches</h2>
              </div>

              <p className="mt-1 text-sm text-slate-500">
                Matches currently in progress
              </p>
            </div>

            <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
              LIVE
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {liveMatches.map((match) => (
              <Link
                key={match.id}
                href={`/tournaments/${tournament.slug}/matches/${match.id}`}
                className="block px-5 py-5 transition hover:bg-slate-50 sm:px-6"
              >
                <div className="mb-4 flex items-center justify-between text-xs text-slate-400">
                  <span>Round {match.roundNumber ?? "—"}</span>

                  <span className="font-semibold text-red-600">
                    {getMatchStatusLabel(match.status)}
                  </span>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                  <p className="text-right text-sm font-semibold text-slate-900">
                    {match.homeTeam.name}
                  </p>

                  <div className="rounded-xl bg-slate-100 px-4 py-2 text-lg font-bold">
                    {(() => {
                      const scoreClasses = getScoreClasses(
                        match.homeScore,
                        match.awayScore,
                      );

                      return (
                        <>
                          <span className={scoreClasses.home}>
                            {match.homeScore}
                          </span>
                          <span className="mx-1 text-slate-500">-</span>
                          <span className={scoreClasses.away}>
                            {match.awayScore}
                          </span>
                        </>
                      );
                    })()}
                  </div>

                  <p className="text-sm font-semibold text-slate-900">
                    {match.awayTeam.name}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )} */}

      {/* Tournament dates */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
          <h2 className="font-semibold text-slate-950">Tournament schedule</h2>

          <p className="mt-1 text-sm text-slate-500">Competition timeline</p>
        </div>

        <div className="grid gap-0 sm:grid-cols-2">
          <div className="border-b border-slate-100 px-5 py-5 sm:border-b-0 sm:border-r sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Start date
            </p>

            <p className="mt-2 text-lg font-bold text-slate-950">
              {formatDate(tournament.startDate)}
            </p>
          </div>

          <div className="px-5 py-5 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              End date
            </p>

            <p className="mt-2 text-lg font-bold text-slate-950">
              {formatDate(tournament.endDate)}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

// {/* Matches + teams */}
// <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
//   {/* Matches */}
//   <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
//     <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
//       <div>
//         <h2 className="font-semibold text-slate-950">Matches</h2>

//         <p className="mt-1 text-sm text-slate-500">
//           Recent results and upcoming fixtures
//         </p>
//       </div>

//       <Link
//         href={`/tournaments/${tournament.slug}/fixtures`}
//         className="inline-flex items-center gap-1 text-sm font-semibold text-slate-900 hover:text-slate-600"
//       >
//         View all
//         <ChevronRight className="h-4 w-4" />
//       </Link>
//     </div>

//     {displayedMatches.length === 0 ? (
//       <div className="px-6 py-14 text-center">
//         <CalendarDays className="mx-auto h-8 w-8 text-slate-300" />

//         <p className="mt-3 text-sm font-semibold text-slate-700">
//           No matches yet
//         </p>

//         <p className="mt-1 text-sm text-slate-500">
//           Fixtures will appear here once they are generated.
//         </p>
//       </div>
//     ) : (
//       <div className="divide-y divide-slate-100">
//         {displayedMatches.map((match) => (
//           <Link
//             key={match.id}
//             href={`/tournaments/${tournament.slug}/matches/${match.id}`}
//             className="block px-5 py-5 transition hover:bg-slate-50 sm:px-6"
//           >
//             <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
//               <span>
//                 Round {match.roundNumber ?? "—"}
//                 {match.matchNumber ? ` • Match ${match.matchNumber}` : ""}
//               </span>

//               <span
//                 className={
//                   match.status === "LIVE" || match.status === "HALF_TIME"
//                     ? "font-semibold text-red-600"
//                     : "font-medium"
//                 }
//               >
//                 {getMatchStatusLabel(match.status)}
//               </span>
//             </div>

//             <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
//               <p className="text-right text-sm font-semibold text-slate-900">
//                 {match.homeTeam.name}
//               </p>

//               <div className="min-w-19 text-center">
//                 {match.status === "SCHEDULED" ||
//                 match.status === "POSTPONED" ? (
//                   <span className="text-sm font-semibold text-slate-400">
//                     VS
//                   </span>
//                 ) : (
//                   <span className="text-lg font-bold">
//                     {(() => {
//                       const scoreClasses = getScoreClasses(
//                         match.homeScore,
//                         match.awayScore,
//                       );

//                       return (
//                         <>
//                           <span className={scoreClasses.home}>
//                             {match.homeScore}
//                           </span>
//                           <span className="mx-1 text-slate-400">-</span>
//                           <span className={scoreClasses.away}>
//                             {match.awayScore}
//                           </span>
//                         </>
//                       );
//                     })()}
//                   </span>
//                 )}
//               </div>

//               <p className="text-sm font-semibold text-slate-900">
//                 {match.awayTeam.name}
//               </p>
//             </div>

//             {match.scheduledAt && (
//               <p className="mt-3 text-center text-xs text-slate-500">
//                 {formatMatchDate(match.scheduledAt)}
//               </p>
//             )}
//           </Link>
//         ))}
//       </div>
//     )}
//   </section>

//   {/* Teams */}
//   <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
//     <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5">
//       <div>
//         <h2 className="font-semibold text-slate-950">Teams</h2>

//         <p className="mt-1 text-sm text-slate-500">Participating teams</p>
//       </div>

//       <Link
//         href={`/tournaments/${tournament.slug}/teams`}
//         className="text-sm font-semibold text-slate-900 hover:text-slate-600"
//       >
//         View all
//       </Link>
//     </div>

//     {tournament.teams.length === 0 ? (
//       <div className="px-5 py-8">
//         <p className="text-sm text-slate-500">No teams registered yet.</p>
//       </div>
//     ) : (
//       <div className="divide-y divide-slate-100">
//         {tournament.teams.slice(0, 6).map((team) => (
//           <Link
//             key={team.id}
//             href={`/tournaments/${tournament.slug}/teams/${team.id}`}
//             className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50"
//           >
//             <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
//               {team.logoUrl ? (
//                 <img
//                   src={team.logoUrl}
//                   alt={team.name}
//                   className="h-full w-full rounded-full object-cover"
//                 />
//               ) : (
//                 (team.shortName?.slice(0, 3).toUpperCase() ??
//                 team.name.slice(0, 2).toUpperCase())
//               )}
//             </div>

//             <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">
//               {team.name}
//             </span>

//             <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
//           </Link>
//         ))}
//       </div>
//     )}
//   </section>
// </div>
