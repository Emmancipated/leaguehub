import Link from "next/link";
import { notFound } from "next/navigation";
import { Trophy, ChevronRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getStandings } from "@/server/tournaments/standings.service";
import LiveStandingsRefresh from "@/components/public/live-standings-refresh";
import { DateStripBar } from "@/components/public/date-strip";

type Props = {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    date?: string;
  }>;
};

function positionClasses(position: number) {
  return position <= 3 ? "bg-[#ef806d]/15 text-[#c85d4e]" : "text-slate-400";
}

function goalDifferenceLabel(goalDifference: number) {
  return goalDifference > 0 ? `+${goalDifference}` : String(goalDifference);
}

const FORM_LABELS = {
  W: "text-white bg-[#10E287]",
  D: "text-white bg-[#DFB837]",
  L: "text-white bg-[#C8291A]",
} as const;

function FormBadges({ form }: { form: (string | undefined)[] }) {
  return (
    <div className="flex items-center justify-end gap-1">
      {[0, 1, 2, 3, 4].map((idx) => {
        const result = form[idx];
        return (
          <span
            key={idx}
            className={`text-xs font-bold text-white rounded-3xl w-7 h-6 sm:w-8 sm:h-7 flex items-center justify-center ${
              result
                ? FORM_LABELS[result as keyof typeof FORM_LABELS]
                : "bg-slate-200 text-slate-400"
            }`}
            title={
              result === "W"
                ? "Win"
                : result === "D"
                  ? "Draw"
                  : result === "L"
                    ? "Loss"
                    : "No match"
            }
          >
            {result || "-"}
          </span>
        );
      })}
    </div>
  );
}

export default async function PublicStandingsPage({
  params,
  searchParams,
}: Props) {
  const { slug } = await params;
  const { date: dateParam } = await searchParams;

  const selectedDate = dateParam ? new Date(dateParam) : null;

  const tournament = await prisma.tournament.findUnique({
    where: {
      slug,
    },
    select: {
      id: true,
      slug: true,
      teams: {
        where: {
          isActive: true,
        },
        orderBy: {
          name: "asc",
        },
        select: {
          id: true,
          name: true,
          shortName: true,
          logoUrl: true,
        },
      },
    },
  });

  if (!tournament) {
    notFound();
  }

  let standings: Awaited<ReturnType<typeof getStandings>>;

  try {
    standings = await getStandings(tournament.id, selectedDate ?? undefined);
  } catch {
    standings = [];
  }

  /*
   * Last 5 games form per team (completed matches up to selected date)
   */
  const completedUpToDate = await prisma.match.findMany({
    where: {
      tournamentId: tournament.id,
      status: "COMPLETED",
      ...(selectedDate ? { scheduledAt: { lte: selectedDate } } : {}),
    },
    select: {
      homeTeamId: true,
      awayTeamId: true,
      homeScore: true,
      awayScore: true,
      scheduledAt: true,
    },
    orderBy: { scheduledAt: "desc" },
  });

  const teamForm = new Map<string, string[]>();
  for (const team of tournament.teams) {
    const teamMatches = completedUpToDate
      .filter((m) => m.homeTeamId === team.id || m.awayTeamId === team.id)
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
      <LiveStandingsRefresh interval={5000} />

      <section className="space-y-6">
        {/* Heading */}
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-semibold  text-app-primary-dark mb-3">
            League Standing
          </h2>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          {standings.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Trophy className="mx-auto h-8 w-8 text-slate-300" />

              <p className="mt-3 text-sm font-semibold text-slate-700">
                No teams yet
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Standings will appear once teams are added to the tournament.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <table className="hidden w-full min-w-[720px] text-left text-sm sm:table">
                <thead>
                  <tr className="font-semibold uppercase tracking-wider text-app-primary-dark">
                    <th className="px-4 py-3.5 text-center">S/N</th>
                    <th className="px-4 py-3.5">Teams</th>
                    <th className="px-4 py-3.5 text-center">GP</th>
                    <th className="px-4 py-3.5 text-center">W</th>
                    <th className="px-4 py-3.5 text-center">D</th>
                    <th className="px-4 py-3.5 text-center">L</th>
                    <th className="px-4 py-3.5 text-center">G</th>
                    {/* <th className="px-4 py-3.5 text-center">GA</th> */}
                    <th className="px-4 py-3.5 text-center">GD</th>
                    <th className="px-4 py-3.5 text-center font-bold ">Pts</th>
                    <th className="px-4 py-3.5 text-center">Form</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 text-app-primary-dark">
                  {standings.map((team) => (
                    <tr
                      key={team.teamId}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium `}
                        >
                          {team.position}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 font-medium">
                        {team.teamName}
                      </td>

                      <td className="px-4 py-3.5 text-center">{team.played}</td>

                      <td className="px-4 py-3.5 text-center font-semibold">
                        {team.won}
                      </td>

                      <td className="px-4 py-3.5 text-center">{team.drawn}</td>

                      <td className="px-4 py-3.5 text-center font-medium">
                        {team.lost}
                      </td>

                      <td className="px-4 py-3.5 text-center font-medium">
                        {team.goalsFor}:{team.goalsAgainst}
                      </td>
                      {/* 
                      <td className="px-4 py-3.5 text-center text-slate-600">
                        {team.goalsAgainst}
                      </td> */}

                      <td className="px-4 py-3.5 text-center font-medium">
                        <span className="">{team.goalDifference}</span>
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        <span className="font-bold">{team.points}</span>
                      </td>

                      <td className="px-4 py-3.5">
                        <FormBadges form={teamForm.get(team.teamId) ?? []} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Mobile cards */}
              <ul className="divide-y divide-slate-100 sm:hidden">
                {standings.map((team) => (
                  <li key={team.teamId} className="px-4 py-3.5 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${positionClasses(
                            team.position,
                          )}`}
                        >
                          {team.position}
                        </span>

                        <span className="min-w-0 font-semibold text-slate-950">
                          {team.teamName}
                        </span>
                      </div>

                      <span className="font-bold text-[#c85d4e]">
                        Pts {team.points}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>GP {team.played}</span>

                      <span className="text-emerald-600">W {team.won}</span>

                      <span>D {team.drawn}</span>

                      <span className="text-rose-500">L {team.lost}</span>

                      <span>
                        G {team.goalsFor}/{team.goalsAgainst}
                      </span>

                      {/* <span>GA {team.goalsAgainst}</span> */}

                      <span
                        className={
                          team.goalDifference > 0
                            ? "text-emerald-600"
                            : team.goalDifference < 0
                              ? "text-rose-500"
                              : "text-slate-400"
                        }
                      >
                        GD {goalDifferenceLabel(team.goalDifference)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Last 5
                      </span>
                      <FormBadges form={teamForm.get(team.teamId) ?? []} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500">
          <span>
            <strong className="text-slate-400">GP</strong> Played
          </span>

          <span>
            <strong className="text-slate-400">W</strong> Won
          </span>

          <span>
            <strong className="text-slate-400">D</strong> Drawn
          </span>

          <span>
            <strong className="text-slate-400">L</strong> Lost
          </span>

          <span>
            <strong className="text-slate-400">G</strong> Goals For / Goals
            Against
          </span>

          {/* <span>
            <strong className="text-slate-400">GA</strong> Goals Against
          </span> */}

          <span>
            <strong className="text-slate-400">GD</strong> Goal Difference
          </span>

          <span>
            <strong className="text-slate-400">Pts</strong> Points
          </span>
        </div>
      </section>
    </div>
  );
}
