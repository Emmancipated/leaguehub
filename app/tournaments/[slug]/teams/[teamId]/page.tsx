import { notFound } from "next/navigation";
import { UserRound } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getTeam } from "@/server/tournaments/team.service";
import { TeamNav } from "@/components/public/team-nav";
import { TeamDatePicker } from "@/components/public/team-date-picker";
import { Tooltip } from "@/components/public/tooltip";

type Props = {
  params: Promise<{
    slug: string;
    teamId: string;
  }>;
  searchParams: Promise<{
    date?: string;
  }>;
};

export default async function PublicTeamPage({ params, searchParams }: Props) {
  const { slug, teamId } = await params;
  const { date: dateParam } = await searchParams;

  const selectedDate = dateParam ? new Date(dateParam) : null;

  const tournament = await prisma.tournament.findUnique({
    where: {
      slug,
    },
    select: {
      id: true,
      slug: true,
    },
  });

  if (!tournament) {
    notFound();
  }

  const team = await getTeam(tournament.id, teamId);

  if (!team) {
    notFound();
  }

  const players = team.players ?? [];
  const managers = team.managers ?? [];

  /*
   * Leaderboard: goals, assists, cards and clean sheets for this team's players
   * (matches up to selected date). "C" = Clean Sheets (team conceded 0 goals).
   */
  const goalEvents = await prisma.matchEvent.findMany({
    where: {
      type: "GOAL",
      teamId: team.id,
      match: selectedDate
        ? { tournamentId: tournament.id, scheduledAt: { lte: selectedDate } }
        : { tournamentId: tournament.id },
    },
    include: {
      player: {
        select: { id: true, firstName: true, lastName: true, position: true },
      },
      matchPlayer: { select: { id: true, name: true } },
      assistedByPlayer: {
        select: { id: true, firstName: true, lastName: true, position: true },
      },
      assistedByMatchPlayer: { select: { id: true, name: true } },
    },
  });

  const cardEvents = await prisma.matchEvent.findMany({
    where: {
      teamId: team.id,
      type: {
        in: ["YELLOW_CARD", "SECOND_YELLOW", "RED_CARD"],
      },
      match: selectedDate
        ? { tournamentId: tournament.id, scheduledAt: { lte: selectedDate } }
        : { tournamentId: tournament.id },
    },
    include: {
      player: {
        select: { id: true, firstName: true, lastName: true, position: true },
      },
      matchPlayer: { select: { id: true, name: true } },
    },
  });

  const cleanSheetMatches = await prisma.match.findMany({
    where: {
      status: "COMPLETED",
      ...(selectedDate ? { scheduledAt: { lte: selectedDate } } : {}),
      tournamentId: tournament.id,
      OR: [
        { homeTeamId: team.id, awayScore: 0 },
        { awayTeamId: team.id, homeScore: 0 },
      ],
    },
    select: { id: true },
  });
  const cleanSheetMatchIds = new Set(cleanSheetMatches.map((m) => m.id));

  const teamMatchPlayers = await prisma.matchPlayer.findMany({
    where: {
      teamId: team.id,
      matchId: { in: Array.from(cleanSheetMatchIds) },
      playerId: { not: null },
    },
    select: { playerId: true },
  });

  const cleanSheetMap = new Map<string, number>();
  for (const mp of teamMatchPlayers) {
    if (mp.playerId) {
      cleanSheetMap.set(mp.playerId, (cleanSheetMap.get(mp.playerId) ?? 0) + 1);
    }
  }

  type LeaderRow = {
    name: string;
    position: string | null;
    cleanSheets: number;
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
  };

  const scorerMap = new Map<string, LeaderRow>();

  const getOrCreate = (name: string, position: string | null): LeaderRow => {
    if (!scorerMap.has(name)) {
      scorerMap.set(name, {
        name,
        position,
        cleanSheets: 0,
        goals: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
      });
    }
    return scorerMap.get(name)!;
  };

  for (const tp of players) {
    if (tp.player) {
      getOrCreate(
        `${tp.player.firstName} ${tp.player.lastName}`,
        tp.player.position ?? null,
      );
    }
  }

  for (const e of goalEvents) {
    const playerName = e.player
      ? `${e.player.firstName} ${e.player.lastName}`
      : e.matchPlayer?.name;
    const playerPosition = e.player?.position ?? null;
    if (!playerName) continue;
    const row = getOrCreate(playerName, playerPosition);
    row.goals += 1;

    if (e.assistedByPlayer) {
      const assistName = `${e.assistedByPlayer.firstName} ${e.assistedByPlayer.lastName}`;
      const assistPosition = e.assistedByPlayer.position ?? null;
      const assistRow = getOrCreate(assistName, assistPosition);
      assistRow.assists += 1;
    } else if (e.assistedByMatchPlayer) {
      const assistRow = getOrCreate(e.assistedByMatchPlayer.name, null);
      assistRow.assists += 1;
    }
  }

  for (const e of cardEvents) {
    const playerName = e.player
      ? `${e.player.firstName} ${e.player.lastName}`
      : e.matchPlayer?.name;
    const playerPosition = e.player?.position ?? null;
    if (!playerName) continue;
    const row = getOrCreate(playerName, playerPosition);
    if (e.type === "RED_CARD") {
      row.redCards += 1;
    } else {
      row.yellowCards += 1;
    }
  }

  const cleanSheetPlayerIds = Array.from(cleanSheetMap.keys());
  const cleanSheetPlayers = await prisma.player.findMany({
    where: { id: { in: cleanSheetPlayerIds } },
    select: { id: true, firstName: true, lastName: true, position: true },
  });
  const cleanSheetPlayerById = new Map(
    cleanSheetPlayers.map((p) => [p.id, `${p.firstName} ${p.lastName}`]),
  );
  const cleanSheetPositionById = new Map(
    cleanSheetPlayers.map((p) => [p.id, p.position]),
  );

  for (const [playerId, count] of cleanSheetMap) {
    const name = cleanSheetPlayerById.get(playerId);
    const position = cleanSheetPositionById.get(playerId) ?? null;
    if (!name) continue;
    const row = getOrCreate(name, position);
    row.cleanSheets += count;
  }

  const leaderboard = Array.from(scorerMap.values()).sort(
    (a, b) =>
      b.goals - a.goals ||
      b.assists - a.assists ||
      b.cleanSheets - a.cleanSheets,
  );

  return (
    <>
      <section className="">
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
                Team of {players.length}
              </h5>
            </div>
          </div>
        </div>

        {/* Team tab navigator */}
        <section className="flex items-center justify-between">
          <TeamNav slug={slug} teamId={teamId} />
        </section>

        {/* Leaderboard */}
        <div className="h-full flex flex-col">
          <h4 className="text-3xl font-semibold text-app-primary-dark mb-3 flex justify-between items-center">
            Team Squad
          </h4>
          <div className="flex-1 min-h-0 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm flex flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="text-[18px] font-bold tracking-wider">
                    <th className="px-4 py-3 text-center w-[32px] min-w-[32px]">
                      S/N
                    </th>
                    <th className="px-4 py-3 min-w-0">Names</th>
                    <th className="px-2 py-3 text-center w-[40px] min-w-[40px]">
                      <Tooltip label="Clean Sheets">C</Tooltip>
                    </th>
                    <th className="px-2 py-3 text-center w-[40px] min-w-[40px]">
                      <Tooltip label="Goals">G</Tooltip>
                    </th>
                    <th className="px-2 py-3 text-center w-[40px] min-w-[40px]">
                      <Tooltip label="Assists">A</Tooltip>
                    </th>
                    <th className="px-2 py-3 text-center w-[44px] min-w-[44px]">
                      <Tooltip label="Yellow Cards">YC</Tooltip>
                    </th>
                    <th className="px-2 py-3 text-center w-[44px] min-w-[44px]">
                      <Tooltip label="Red Cards">RC</Tooltip>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaderboard.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center">
                        <p className="text-sm text-slate-500">No stats yet</p>
                      </td>
                    </tr>
                  ) : (
                    leaderboard.map((s, i) => (
                      <tr
                        key={s.name}
                        className="transition hover:bg-slate-50 text-app-primary-dark"
                      >
                        <td className="px-4 py-2.5 text-center w-8 min-w-8">
                          {i + 1}
                        </td>
                        <td className="px-4 py-2.5 min-w-0">
                          <span className="font-semibold truncate block">
                            {s.name} [{s.position ?? "—"}]
                          </span>
                        </td>
                        <td className="px-2 py-2.5 text-center w-[40px] min-w-[40px]">
                          <span className="">{s.cleanSheets}</span>
                        </td>
                        <td className="px-2 py-2.5 text-center w-[40px] min-w-[40px]">
                          <span className="">{s.goals}</span>
                        </td>
                        <td className="px-2 py-2.5 text-center w-[40px] min-w-[40px]">
                          <span className="">{s.assists}</span>
                        </td>
                        <td className="px-2 py-2.5 text-center w-[44px] min-w-[44px]">
                          <span className="">{s.yellowCards}</span>
                        </td>
                        <td className="px-2 py-2.5 text-center w-[44px] min-w-[44px]">
                          <span className="">{s.redCards}</span>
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

        {/* Staff */}
        {managers.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950">Staff</h2>

            <div className="mt-4 flex flex-wrap gap-3">
              {managers.map((manager) => (
                <span
                  key={manager.id}
                  className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3.5 py-1.5 text-sm text-slate-700"
                >
                  <UserRound className="h-4 w-4 text-slate-400" />
                  {manager.user?.name ?? "Staff"}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
