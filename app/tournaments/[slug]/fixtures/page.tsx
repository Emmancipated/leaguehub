import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { AllRoundsToggle } from "@/components/public/all-rounds-toggle";
import { RoundStripBar } from "@/components/public/round-strip";
import { MatchTypeFilterBar } from "@/components/public/match-type-filter";

type Props = {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    round?: string;
    matchType?: string;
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

function formatDateHeader(date: Date | null) {
  if (!date) return "TBD";

  return new Intl.DateTimeFormat("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default async function PublicFixturesPage({
  params,
  searchParams,
}: Props) {
  const { slug } = await params;
  const { round: roundParam, matchType: matchTypeParam } = await searchParams;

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

  const matchList = tournament.matches;

  /*
   * Determine "All rounds" mode.
   * roundParam === "all" means toggle is ON (all rounds, strip disabled).
   * Missing or specific number means toggle is OFF (strip active).
   */
  const allRounds = roundParam === "all";

  /*
   * Collect all unique round numbers from matches.
   */
  const allRoundsList = Array.from(
    new Set(
      matchList
        .map((m) => m.roundNumber)
        .filter((r): r is number => r !== null && r !== undefined),
    ),
  ).sort((a, b) => a - b);

  /*
   * Filter matches based on round + match type selection.
   */
  let filteredMatches = matchList;

  // Round filter (only when a specific round is selected)
  if (!allRounds && roundParam) {
    const roundNum = parseInt(roundParam, 10);
    filteredMatches = filteredMatches.filter((m) => m.roundNumber === roundNum);
  }

  // Match type filter
  const showResults = matchTypeParam !== "fixtures";
  const showFixtures = matchTypeParam !== "results";
  let resultsMatches: typeof matchList = [];

  let fixturesMatches: typeof matchList = [];

  if (showResults) {
    resultsMatches = filteredMatches.filter((m) => m.status === "COMPLETED");
  }

  if (showFixtures) {
    fixturesMatches = filteredMatches.filter(
      (m) => m.status === "SCHEDULED" || m.status === "POSTPONED",
    );
  }

  /*
   * Group matches by round, then by date.
   */
  function groupByRoundAndDate(
    matches: typeof matchList,
  ): Map<number | string, Map<string, typeof matchList>> {
    const roundMap = new Map<number | string, Map<string, typeof matchList>>();

    for (const match of matches) {
      const round = match.roundNumber ?? "Unscheduled";
      const dateKey = match.scheduledAt
        ? match.scheduledAt.toDateString()
        : "unscheduled";

      const byDate = roundMap.get(round);
      if (byDate) {
        const existing = byDate.get(dateKey);
        if (existing) {
          existing.push(match);
        } else {
          byDate.set(dateKey, [match]);
        }
      } else {
        const newByDate = new Map<string, typeof matchList>();
        newByDate.set(dateKey, [match]);
        roundMap.set(round, newByDate);
      }
    }

    return roundMap;
  }

  const resultsByRoundAndDate = showResults
    ? groupByRoundAndDate(resultsMatches)
    : new Map<number | string, Map<string, typeof matchList>>();

  const fixturesByRoundAndDate = showFixtures
    ? groupByRoundAndDate(fixturesMatches)
    : new Map<number | string, Map<string, typeof matchList>>();

  const selectedRound = allRounds ? null : parseInt(roundParam!, 10);

  const hasResults = resultsMatches.length > 0;
  const hasFixtures = fixturesMatches.length > 0;

  return (
    <div className="space-y-10">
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

      {/* Filter controls */}
      <section className="flex justify-between items-center gap-4">
        <RoundStripBar
          rounds={allRoundsList}
          selectedRound={selectedRound}
          disabled={allRounds}
          className=""
        />
        <AllRoundsToggle allRounds={allRounds} />
      </section>

      <MatchTypeFilterBar
        filter={matchTypeParam ?? "all"}
        hideAll={allRounds}
        className="w-fit max-w-105"
      />

      {/* Empty state */}
      {!hasResults && !hasFixtures && (
        <section className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
            <CalendarDays className="h-7 w-7 text-slate-400" />
          </div>

          <h2 className="mt-5 text-lg font-semibold text-slate-900">
            No matches found
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
            {allRounds
              ? "There are no matches matching your filter selection."
              : "There are no matches for the selected round and filter."}
          </p>
        </section>
      )}

      {/* ===================== GAMES RESULTS ===================== */}
      {showResults && hasResults && (
        <>
          <section className="">
            <div className="py-1">
              <h4 className="text-3xl font-semibold text-app-primary-dark">
                Games Results
              </h4>
            </div>

            <div className="">
              {Array.from(resultsByRoundAndDate.entries()).map(
                ([round, byDate]) => (
                  <section key={String(round)}>
                    {/* Match day header */}
                    <div className="py-4">
                      <h3 className="text-base font-semibold text-app-primary-dark">
                        Match day {round === "Unscheduled" ? "-" : round}
                      </h3>
                    </div>

                    {/* Dates within this round */}
                    {Array.from(byDate.entries()).map(
                      ([dateKey, dateMatches]) => {
                        const firstDate = dateMatches[0]?.scheduledAt ?? null;

                        return (
                          <section key={dateKey}>
                            <div className="py-4">
                              <p className="text-sm font-medium text-app-primary-dark">
                                {formatDateHeader(firstDate)}
                              </p>
                            </div>

                            <div className="space-y-4 ">
                              {dateMatches.map((match) => {
                                const isLive =
                                  match.status === "LIVE" ||
                                  match.status === "HALF_TIME";
                                const isCompleted =
                                  match.status === "COMPLETED";

                                return (
                                  <Link
                                    key={match.id}
                                    href={`/tournaments/${tournament.slug}/matches/${match.id}`}
                                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] px-5 py-3 transition bg-white hover:bg-slate-50 border-[#E5E7EB] rounded-xl"
                                  >
                                    {/* Match meta */}
                                    <div className="text-xs md:text-base flex flex-col justify-center text-app-primary-dark font-semibold">
                                      {formatTime(match.scheduledAt)}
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
                                                  match.homeTeam.name.slice(
                                                    0,
                                                    2,
                                                  ),
                                              )}&background=4296f6&color=fff&bold=true`}
                                              alt={`${match.homeTeam.name} logo`}
                                              className="h-full w-full object-cover"
                                              loading="lazy"
                                            />
                                          )}
                                        </div>

                                        <span className="min-w-0 truncate text-right font-semibold leading-5 text-app-primary-dark">
                                          {match.homeTeam.name}
                                        </span>
                                      </div>

                                      {/* Score */}
                                      <div className="min-w-[40px] text-center sm:min-w-[72px]">
                                        {isCompleted || isLive ? (
                                          <div className="text-xs md:text-xl font-semibold tracking-tight">
                                            {
                                              <>
                                                <span className="text-app-primary-dark">
                                                  {match.homeScore}
                                                </span>
                                                <span className="mx-1 text-app-primary-dark sm:mx-2">
                                                  -
                                                </span>
                                                <span className="text-app-primary-dark">
                                                  {match.awayScore}
                                                </span>
                                              </>
                                            }
                                          </div>
                                        ) : (
                                          <div>
                                            <div className="font-semibold text-app-primary-dark">
                                              VS
                                            </div>
                                          </div>
                                        )}
                                      </div>

                                      {/* Away */}
                                      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                                        <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 sm:h-10 sm:w-10">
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
                                                  match.awayTeam.name.slice(
                                                    0,
                                                    2,
                                                  ),
                                              )}&background=4296f6&color=fff&bold=true`}
                                              alt={`${match.awayTeam.name} logo`}
                                              className="h-full w-full object-cover"
                                              loading="lazy"
                                            />
                                          )}
                                        </div>

                                        <span className="min-w-0 truncate font-semibold leading-5 text-app-primary-dark">
                                          {match.awayTeam.name}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Match meta */}
                                    <div className="text-xs md:text-base flex flex-col justify-center ">
                                      <span className="text-sm py-1 px-2 text-[#4A5565] bg-[#F9FAFB] rounded-lg border border-[#E5E7EB] shadow font-medium">
                                        See details
                                      </span>
                                    </div>
                                  </Link>
                                );
                              })}
                            </div>
                          </section>
                        );
                      },
                    )}
                  </section>
                ),
              )}
            </div>
          </section>
        </>
      )}

      {/* ===================== UPCOMING FIXTURES ===================== */}
      {showFixtures && hasFixtures && (
        <>
          <section className="">
            <div className="py-1">
              <h4 className="text-3xl font-semibold text-app-primary-dark">
                Upcoming Fixtures
              </h4>
            </div>

            <div className="">
              {Array.from(fixturesByRoundAndDate.entries()).map(
                ([round, byDate]) => (
                  <section key={String(round)}>
                    {/* Match day header */}
                    <div className="py-4">
                      <h3 className="text-base font-semibold text-app-primary-dark">
                        Match day {round === "Unscheduled" ? "-" : round}
                      </h3>
                    </div>

                    {/* Dates within this round */}
                    {Array.from(byDate.entries()).map(
                      ([dateKey, dateMatches]) => {
                        const firstDate = dateMatches[0]?.scheduledAt ?? null;

                        return (
                          <section key={dateKey}>
                            <div className="py-4">
                              <p className="text-sm font-medium text-app-primary-dark">
                                {formatDateHeader(firstDate)}
                              </p>
                            </div>

                            <div className="space-y-4 ">
                              {dateMatches.map((match) => {
                                return (
                                  <Link
                                    key={match.id}
                                    href={`/tournaments/${tournament.slug}/matches/${match.id}`}
                                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] px-5 py-3 transition bg-white hover:bg-slate-50 border-[#E5E7EB] rounded-xl"
                                  >
                                    {/* Match meta */}
                                    <div className="text-xs md:text-base flex flex-col justify-center text-app-primary-dark font-semibold">
                                      {formatTime(match.scheduledAt)}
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
                                                  match.homeTeam.name.slice(
                                                    0,
                                                    2,
                                                  ),
                                              )}&background=4296f6&color=fff&bold=true`}
                                              alt={`${match.homeTeam.name} logo`}
                                              className="h-full w-full object-cover"
                                              loading="lazy"
                                            />
                                          )}
                                        </div>

                                        <span className="min-w-0 truncate text-right font-semibold leading-5 text-app-primary-dark">
                                          {match.homeTeam.name}
                                        </span>
                                      </div>

                                      {/* Score */}
                                      <div className="min-w-[40px] text-center sm:min-w-[72px]">
                                        <div className="text-xs md:text-xl font-semibold tracking-tight">
                                          <span className="text-app-primary-dark">
                                            VS
                                          </span>
                                        </div>
                                      </div>

                                      {/* Away */}
                                      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                                        <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 sm:h-10 sm:w-10">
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
                                                  match.awayTeam.name.slice(
                                                    0,
                                                    2,
                                                  ),
                                              )}&background=4296f6&color=fff&bold=true`}
                                              alt={`${match.awayTeam.name} logo`}
                                              className="h-full w-full object-cover"
                                              loading="lazy"
                                            />
                                          )}
                                        </div>

                                        <span className="min-w-0 truncate font-semibold leading-5 text-app-primary-dark">
                                          {match.awayTeam.name}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Match meta */}
                                    <div className="text-xs md:text-base flex flex-col justify-center ">
                                      <span className="text-sm py-1 px-2 text-[#4A5565] bg-[#F9FAFB] rounded-lg border border-[#E5E7EB] shadow font-medium">
                                        Preview
                                      </span>
                                    </div>
                                  </Link>
                                );
                              })}
                            </div>
                          </section>
                        );
                      },
                    )}
                  </section>
                ),
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
