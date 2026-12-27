import { notFound } from "next/navigation";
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

function formatTime(date: Date | null) {
  if (!date) return "Time TBD";
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export default async function TeamFixturesPage({ params, searchParams }: Props) {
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

  const matches = await prisma.match.findMany({
    where: {
      tournamentId: tournament.id,
      status: { in: ["SCHEDULED", "POSTPONED"] },
      OR: [{ homeTeamId: team.id }, { awayTeamId: team.id }],
      ...(selectedDate ? { scheduledAt: selectedDate } : {}),
    },
    include: {
      homeTeam: { select: { id: true, name: true, shortName: true, logoUrl: true } },
      awayTeam: { select: { id: true, name: true, shortName: true, logoUrl: true } },
    },
    orderBy: { scheduledAt: "asc" },
  });

  return (
    <>
      <TeamNav slug={slug} teamId={teamId} />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <DateStripBar value={selectedDate} className="" />
      </div>

      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-950">Fixtures</h2>

          {matches.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No fixtures found for this team{selectedDate ? " on the selected date" : ""}.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {matches.map((match) => {
                const home = match.homeTeam.id === team.id;
                const opponent = home ? match.awayTeam : match.homeTeam;

                return (
                  <div
                    key={match.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-[#E5E7EB] px-4 py-3"
                  >
                    <div className="text-xs font-semibold text-app-primary-dark md:text-base">
                      {formatTime(match.scheduledAt)}
                    </div>

                    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                      <div className="flex min-w-0 items-center justify-end gap-2">
                        <span className="min-w-0 truncate text-right font-semibold text-slate-900">
                          {home ? team.name : opponent.name}
                        </span>
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100">
                          <img
                            src={
                              (home ? team.logoUrl : opponent.logoUrl) ||
                              `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                (home ? team.shortName : opponent.shortName) ||
                                  (home ? team.name : opponent.name).slice(0, 2),
                              )}&background=4296f6&color=fff&bold=true`
                            }
                            alt={`${(home ? team.name : opponent.name)} logo`}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        </div>
                      </div>

                      <div className="min-w-[40px] text-center sm:min-w-[72px]">
                        <div className="text-xs font-semibold tracking-tight text-slate-400 sm:text-base">
                          VS
                        </div>
                      </div>

                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100">
                          <img
                            src={
                              (home ? opponent.logoUrl : team.logoUrl) ||
                              `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                (home ? opponent.shortName : team.shortName) ||
                                  (home ? opponent.name : team.name).slice(0, 2),
                              )}&background=4296f6&color=fff&bold=true`
                            }
                            alt={`${(home ? opponent.name : team.name)} logo`}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        </div>
                        <span className="min-w-0 truncate font-semibold text-slate-700">
                          {home ? opponent.name : team.name}
                        </span>
                      </div>
                    </div>

                    <div className="text-center text-xs font-semibold text-slate-400">
                      {match.roundNumber != null ? `R${match.roundNumber}` : "—"}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}