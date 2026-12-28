import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { TeamNav } from "@/components/public/team-nav";
import { TeamDatePicker } from "@/components/public/team-date-picker";
import Link from "next/link";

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

function formatDate(date: Date | null) {
  if (!date) return "Date TBD";
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export default async function TeamFixturesPage({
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

  const matches = await prisma.match.findMany({
    where: {
      tournamentId: tournament.id,
      status: { in: ["SCHEDULED", "POSTPONED"] },
      OR: [{ homeTeamId: team.id }, { awayTeamId: team.id }],
      ...(selectedDate ? { scheduledAt: selectedDate } : {}),
    },
    include: {
      homeTeam: {
        select: { id: true, name: true, shortName: true, logoUrl: true },
      },
      awayTeam: {
        select: { id: true, name: true, shortName: true, logoUrl: true },
      },
    },
    orderBy: { scheduledAt: "asc" },
  });

  return (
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
          Fixtures
        </h2>

        {matches.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No fixtures found for this team
            {selectedDate ? " on the selected date" : ""}.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {matches.map((match) => {
              const home = match.homeTeam.id === team.id;

              return (
                <Link
                  key={match.id}
                  href={`/tournaments/${tournament.slug}/matches/${match.id}`}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] px-5 py-3 transition bg-white hover:bg-slate-50 border border-[#E5E7EB] rounded-xl"
                >
                  {/* Match meta */}
                  <div className="text-xs md:text-base flex text-app-primary-dark gap-x-2">
                    <div className="flex flex-col justify-center">
                      <span className="font-semibold">
                        {formatTime(match.scheduledAt)}
                      </span>
                      <span className="font-normal">
                        {formatDate(match.scheduledAt)}
                      </span>
                    </div>
                  </div>

                  {/* Teams / score */}
                  <div className="text-xs md:text-base grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4 mx-2">
                    {/* Home */}
                    <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
                      <div className="flex w-7 h-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 sm:h-10 sm:w-10">
                        {match.homeTeam.logoUrl ? (
                          <img
                            src={match.homeTeam.logoUrl}
                            alt={match.homeTeam.name}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <img
                            src={`https://ui-avatars.com/api/?name=${encodeURIComponent(
                              match.homeTeam.shortName ||
                                match.homeTeam.name.slice(0, 2),
                            )}&background=4296f6&color=fff&bold=true`}
                            alt={`${match.homeTeam.name} logo`}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        )}
                      </div>
                      <span className="min-w-0 truncate text-right font-semibold text-slate-900">
                        {match.homeTeam.name}
                      </span>
                    </div>

                    <div className="min-w-[40px] text-center sm:min-w-[72px]">
                      <div className="text-xs font-semibold tracking-tight text-slate-400 sm:text-base">
                        -
                      </div>
                    </div>

                    {/* Away */}
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                      <span className="min-w-0 truncate font-semibold text-slate-700">
                        {match.awayTeam.name}
                      </span>
                      <div className="flex w-7 h-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 sm:h-10 sm:w-10">
                        {match.awayTeam.logoUrl ? (
                          <img
                            src={match.awayTeam.logoUrl}
                            alt={match.awayTeam.name}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <img
                            src={`https://ui-avatars.com/api/?name=${encodeURIComponent(
                              match.awayTeam.shortName ||
                                match.awayTeam.name.slice(0, 2),
                            )}&background=4296f6&color=fff&bold=true`}
                            alt={`${match.awayTeam.name} logo`}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* <div className="text-center text-xs font-semibold text-slate-400">
                    {match.roundNumber != null ? `R${match.roundNumber}` : "—"}
                  </div> */}
                  <div className="text-xs md:text-base flex flex-col justify-center ">
                    <span className="text-sm py-1 px-2 text-[#4A5565] bg-[#F9FAFB] rounded-lg border border-[#E5E7EB] shadow font-medium">
                      See details
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
