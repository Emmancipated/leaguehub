import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { TeamNav } from "@/components/public/team-nav";
import { TeamDatePicker } from "@/components/public/team-date-picker";
import { Trophy } from "lucide-react";

type Props = {
  params: Promise<{
    slug: string;
    teamId: string;
  }>;
  searchParams: Promise<{
    date?: string;
  }>;
};

function goalDifferenceLabel(goalDifference: number) {
  return goalDifference > 0 ? `+${goalDifference}` : String(goalDifference);
}

function positionClasses(position: number) {
  return position <= 3 ? "bg-[#ef806d]/15 text-[#c85d4e]" : "text-slate-400";
}

function avatarUrl(
  name: string,
  shortName?: string | null,
  logoUrl?: string | null,
) {
  return (
    logoUrl ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(shortName || name.slice(0, 2))}&background=4296f6&color=fff&bold=true`
  );
}

export default async function TeamStandingPage({
  params,
  searchParams,
}: Props) {
  const { slug, teamId } = await params;
  const { date: dateParam } = await searchParams;

  const selectedDate = dateParam ? new Date(dateParam) : null;

  const tournament = await prisma.tournament.findUnique({
    where: { slug },
    select: { id: true, slug: true },
  });

  if (!tournament) {
    notFound();
  }

  const team = await prisma.team.findFirst({
    where: { id: teamId, tournamentId: tournament.id },
    select: {
      id: true,
      name: true,
      shortName: true,
      logoUrl: true,
      _count: { select: { players: true } },
    },
  });

  if (!team) {
    notFound();
  }

  const data = await prisma.tournament.findUnique({
    where: { id: tournament.id },
    select: {
      settings: true,
      teams: {
        where: { isActive: true },
        select: { id: true, name: true, shortName: true, logoUrl: true },
      },
      matches: {
        where: {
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
      },
    },
  });

  const settings = data?.settings;
  const teams = data?.teams ?? [];

  const rows = new Map<
    string,
    {
      played: number;
      won: number;
      drawn: number;
      lost: number;
      gf: number;
      ga: number;
      points: number;
    }
  >();

  for (const t of teams) {
    rows.set(t.id, {
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    });
  }

  for (const m of data?.matches ?? []) {
    const home = rows.get(m.homeTeamId);
    const away = rows.get(m.awayTeamId);
    if (!home || !away) continue;

    home.played++;
    away.played++;
    home.gf += m.homeScore;
    home.ga += m.awayScore;
    away.gf += m.awayScore;
    away.ga += m.homeScore;

    if (m.homeScore > m.awayScore) {
      home.won++;
      away.lost++;
      home.points += settings?.winPoints ?? 3;
      away.points += settings?.lossPoints ?? 0;
    } else if (m.homeScore < m.awayScore) {
      away.won++;
      home.lost++;
      away.points += settings?.winPoints ?? 3;
      home.points += settings?.lossPoints ?? 0;
    } else {
      home.drawn++;
      away.drawn++;
      home.points += settings?.drawPoints ?? 1;
      away.points += settings?.drawPoints ?? 1;
    }
  }

  const ranked = Array.from(rows.entries())
    .map(([teamId, stats]) => ({
      teamId,
      ...stats,
      goalDifference: stats.gf - stats.ga,
    }))
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDifference !== a.goalDifference)
        return b.goalDifference - a.goalDifference;
      if (b.gf !== a.gf) return b.gf - a.gf;
      return a.teamId.localeCompare(b.teamId);
    });

  const rankedWithPosition = ranked.map((row, index) => ({
    position: index + 1,
    ...row,
  }));

  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const myIndex = rankedWithPosition.findIndex((r) => r.teamId === team.id);
  const myRow = myIndex >= 0 ? rankedWithPosition[myIndex] : null;

  const standings = rankedWithPosition.map((row) => ({
    teamId: row.teamId,
    position: row.position,
    teamName: teamMap.get(row.teamId)?.name ?? row.teamId,
    played: row.played,
    won: row.won,
    drawn: row.drawn,
    lost: row.lost,
    goalsFor: row.gf,
    goalsAgainst: row.ga,
    goalDifference: row.goalDifference,
    points: row.points,
  }));

const completedUpToDate = [...(data?.matches ?? [])].sort(
    (a, b) =>
      new Date(b.scheduledAt ?? 0).getTime() -
      new Date(a.scheduledAt ?? 0).getTime(),
  );

  const teamForm = new Map<string, string[]>();
  for (const t of teams) {
    const teamMatches = completedUpToDate
      .filter((m) => m.homeTeamId === t.id || m.awayTeamId === t.id)
      .slice(0, 5);

    const form = teamMatches.map((m) => {
      if (m.homeTeamId === t.id) {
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

    teamForm.set(t.id, form);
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
            >
              {result ?? ""}
            </span>
          );
        })}
      </div>
    );
  }

  return (
    // <>
    //   <TeamNav slug={slug} teamId={teamId} />

    //   <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
    //     <TeamDatePicker value={selectedDate} />
    //   </div>

    //   <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
    //     <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    //       <div className="border-b border-slate-100 bg-slate-50 px-6 py-4">
    //         <h2 className="text-lg font-semibold text-slate-950">Standing</h2>
    //         {myRow && (
    //           <p className="mt-1 text-sm text-slate-600">
    //             {team.name} — Position {myRow.position} of {rankedWithPosition.length}
    //           </p>
    //         )}
    //       </div>

    //       <div className="overflow-x-auto">
    //         <table className="w-full min-w-[640px] text-left text-sm">
    //           <thead>
    //             <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-400">
    //               <th className="px-4 py-3.5 text-center">Pos</th>
    //               <th className="px-4 py-3.5">Team</th>
    //               <th className="px-4 py-3.5 text-center">P</th>
    //               <th className="px-4 py-3.5 text-center">W</th>
    //               <th className="px-4 py-3.5 text-center">D</th>
    //               <th className="px-4 py-3.5 text-center">L</th>
    //               <th className="px-4 py-3.5 text-center">GF</th>
    //               <th className="px-4 py-3.5 text-center">GA</th>
    //               <th className="px-4 py-3.5 text-center">GD</th>
    //               <th className="px-4 py-3.5 text-center font-bold text-[#c85d4e]">Pts</th>
    //             </tr>
    //           </thead>
    //           <tbody className="divide-y divide-slate-100">
    //             {rankedWithPosition.map((row) => {
    //               const isMe = row.teamId === team.id;
    //               const teamInfo = teamMap.get(row.teamId);
    //               return (
    //                 <tr
    //                   key={row.teamId}
    //                   className={isMe ? "bg-app-primary/5 font-semibold" : undefined}
    //                 >
    //                   <td className="px-4 py-3.5 text-center">
    //                     <span
    //                       className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${positionClasses(
    //                         row.position,
    //                       )}`}
    //                     >
    //                       {row.position}
    //                     </span>
    //                   </td>
    //                   <td className="px-4 py-3.5">
    //                     <Link
    //                       href={`/tournaments/${slug}/teams/${row.teamId}`}
    //                       className="flex items-center gap-2 font-semibold text-slate-950 hover:text-[#c85d4e]"
    //                     >
    //                       {teamInfo && (
    //                         <img
    //                           src={avatarUrl(teamInfo.name, teamInfo.shortName, teamInfo.logoUrl)}
    //                           alt={teamInfo.name}
    //                           className="h-6 w-6 shrink-0 rounded-full object-cover"
    //                           loading="lazy"
    //                         />
    //                       )}
    //                       <span className="truncate">{teamInfo?.name ?? row.teamId}</span>
    //                     </Link>
    //                   </td>
    //                   <td className="px-4 py-3.5 text-center text-slate-600">{row.played}</td>
    //                   <td className="px-4 py-3.5 text-center font-semibold text-emerald-600">{row.won}</td>
    //                   <td className="px-4 py-3.5 text-center text-slate-600">{row.drawn}</td>
    //                   <td className="px-4 py-3.5 text-center font-semibold text-rose-500">{row.lost}</td>
    //                   <td className="px-4 py-3.5 text-center text-slate-600">{row.gf}</td>
    //                   <td className="px-4 py-3.5 text-center text-slate-600">{row.ga}</td>
    //                   <td className="px-4 py-3.5 text-center font-medium">
    //                     {goalDifferenceLabel(row.goalDifference)}
    //                   </td>
    //                   <td className="px-4 py-3.5 text-center">
    //                     <span className="font-bold text-slate-950">{row.points}</span>
    //                   </td>
    //                 </tr>
    //               );
    //             })}
    //           </tbody>
    //         </table>
    //       </div>
    //     </div>
    //   </section>
    // </>

    <>
      {/* Team header */}
      <div className="flex flex-col gap-5 rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-center gap-5">
          <div className="flex h-18 w-18 items-center justify-center rounded-2xl bg-[#fff0ed] text-3xl font-bold text-[#c85d4e]">
            {team.logoUrl ? (
              <img
                src={team.logoUrl}
                alt={team.name}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            ) : (
              <img
                src={`https://ui-avatars.com/api/?name=${encodeURIComponent(
                  team.shortName || team.name.slice(0, 2),
                )}&background=4296f6&color=fff&bold=true`}
                alt={`${team.name} logo`}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-app-primary-dark sm:text-3xl">
                {team.name}
              </h1>
            </div>
            <h5 className="font-semibold text-app-primary-dark">
              Team of {team._count.players}
            </h5>
          </div>
        </div>
      </div>

      {/* Team tab navigator */}
      <section className="flex items-center justify-between">
        <TeamNav slug={slug} teamId={teamId} />

        <div className="bg-white p-2 rounded-[20px]">
          <TeamDatePicker value={selectedDate} />
        </div>
      </section>

      <section className="">
        <h2 className="text-3xl font-semibold text-app-primary-dark mb-4">
          League Standing
        </h2>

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
                      className={`transition hover:bg-slate-50 ${team.teamId === teamId ? "bg-[#F4F4F4]" : ""}`}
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
    </>
  );
}
