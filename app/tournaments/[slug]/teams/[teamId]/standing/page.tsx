import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { TeamNav } from "@/components/public/team-nav";
import { DateStripBar } from "@/components/public/date-strip";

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

function avatarUrl(name: string, shortName?: string | null, logoUrl?: string | null) {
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
    select: { id: true, name: true, shortName: true, logoUrl: true },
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
        },
      },
    },
  });

  const settings = data?.settings;
  const teams = data?.teams ?? [];

  const rows = new Map<
    string,
    { played: number; won: number; drawn: number; lost: number; gf: number; ga: number; points: number }
  >();

  for (const t of teams) {
    rows.set(t.id, { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 });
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

  return (
    <>
      <TeamNav slug={slug} teamId={teamId} />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <DateStripBar value={selectedDate} className="" />
      </div>

      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-slate-50 px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-950">Standing</h2>
            {myRow && (
              <p className="mt-1 text-sm text-slate-600">
                {team.name} — Position {myRow.position} of {rankedWithPosition.length}
              </p>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3.5 text-center">Pos</th>
                  <th className="px-4 py-3.5">Team</th>
                  <th className="px-4 py-3.5 text-center">P</th>
                  <th className="px-4 py-3.5 text-center">W</th>
                  <th className="px-4 py-3.5 text-center">D</th>
                  <th className="px-4 py-3.5 text-center">L</th>
                  <th className="px-4 py-3.5 text-center">GF</th>
                  <th className="px-4 py-3.5 text-center">GA</th>
                  <th className="px-4 py-3.5 text-center">GD</th>
                  <th className="px-4 py-3.5 text-center font-bold text-[#c85d4e]">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rankedWithPosition.map((row) => {
                  const isMe = row.teamId === team.id;
                  const teamInfo = teamMap.get(row.teamId);
                  return (
                    <tr
                      key={row.teamId}
                      className={isMe ? "bg-app-primary/5 font-semibold" : undefined}
                    >
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${positionClasses(
                            row.position,
                          )}`}
                        >
                          {row.position}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/tournaments/${slug}/teams/${row.teamId}`}
                          className="flex items-center gap-2 font-semibold text-slate-950 hover:text-[#c85d4e]"
                        >
                          {teamInfo && (
                            <img
                              src={avatarUrl(teamInfo.name, teamInfo.shortName, teamInfo.logoUrl)}
                              alt={teamInfo.name}
                              className="h-6 w-6 shrink-0 rounded-full object-cover"
                              loading="lazy"
                            />
                          )}
                          <span className="truncate">{teamInfo?.name ?? row.teamId}</span>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-center text-slate-600">{row.played}</td>
                      <td className="px-4 py-3.5 text-center font-semibold text-emerald-600">{row.won}</td>
                      <td className="px-4 py-3.5 text-center text-slate-600">{row.drawn}</td>
                      <td className="px-4 py-3.5 text-center font-semibold text-rose-500">{row.lost}</td>
                      <td className="px-4 py-3.5 text-center text-slate-600">{row.gf}</td>
                      <td className="px-4 py-3.5 text-center text-slate-600">{row.ga}</td>
                      <td className="px-4 py-3.5 text-center font-medium">
                        {goalDifferenceLabel(row.goalDifference)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="font-bold text-slate-950">{row.points}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}