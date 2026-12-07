import type { Metadata } from "next";
import { pageMeta } from "@/lib/site-urls";
import Link from "next/link";
import { CalendarStrip } from "@/components/market";
import { ReadoutBubble, ReferenceLine } from "@/components/score";
import { settledReadoutKinds } from "@/lib/board";
import { FEATURED_COHORT_SLUG } from "@/lib/demo-data";
import { formatScopeWhen, formatScore } from "@/lib/format";
import { GC_GRADE_LABEL, UNGRADED_HORIZON, gcGrade } from "@/lib/grades";
import { GC_FACTOR, READOUT_META } from "@/lib/labels";
import { PRICE_CLOSED_RULE, PRICE_FETCHED_AT, PRICE_SOURCE } from "@/lib/quotes";
import { checkedWeekRows } from "@/lib/empty-weeks";
import { getCohort } from "@/lib/queries";
import { GRADED_PRINT_LIST, OCT19_X_SCOPE, methodologySourceLead } from "@/lib/search-scope";
import {
  STRONG_LINE,
  DIRECTION_BANDS,
  DIRECTION_MAX,
  LEVEL_MAX,
  SPECIFICITY_MAX,
  VIX_BANDS,
  VIX_MAX,
} from "@/lib/scoring";

export const metadata: Metadata = {
  title: "Methodology",
  description:
    "GradedCalls FinTwit v1 grades one Wednesday-to-Sunday cohort on the Monday gap, Monday noon, the Wednesday close, and the Friday close, with a VIX factor.",
  ...pageMeta("/methodology"),
};

export default async function MethodologyPage() {
  const featured = await getCohort(FEATURED_COHORT_SLUG);
  const examples = featured
    ? ["permapump", "doomscroll", "doomsiren"]
        .map((handle) => featured.calls.find((call) => call.handle === handle))
        .filter((call) => call != null)
    : [];
  const exampleKinds = featured ? settledReadoutKinds(Object.values(featured.readouts)) : [];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-xs uppercase tracking-wide text-muted">GradedCalls FinTwit v1</p>
      <h1 className="mt-2 font-serif text-4xl text-ink">How a week is graded</h1>
      <p className="mt-4 text-lg text-ink/80">
        GradedCalls FinTwit is a scorecard. The latest board grades verified public posts against recorded prints.
        Fictional weekend doom, crash, and melt-up calls stay on the demo weeks and age against the same prints.
        It does not tell anyone to buy or sell because the noise was loud.
      </p>

      <section className="mt-8" aria-labelledby="inclusion">
        <h2 id="inclusion" className="font-serif text-3xl text-ink">
          Who is in the book
        </h2>
        <p className="mt-3 text-ink/80">
          Each Wednesday 12:00 PM ET through Sunday 5:00 PM ET cohort has two buckets. Both feed the weekly
          board. Leaderboards stay separate.
        </p>
        <dl className="mt-4 grid gap-4">
          <div className="panel p-4">
            <dt className="font-medium text-ink">Named watchlist</dt>
            <dd className="mt-1 text-sm text-muted">
              Accounts we follow. A post joins the rank after it is verified and graded.
            </dd>
          </div>
          <div className="panel p-4">
            <dt className="font-medium text-ink">Viral doom and hype</dt>
            <dd className="mt-1 text-sm text-muted">
              Crash, war, sell-the-open, and melt-up posts. Fictional examples stay on the demo board. A
              verified post is ranked with the accounts we follow.
            </dd>
          </div>
        </dl>
      </section>

      <section className="mt-10" aria-labelledby="calendar">
        <h2 id="calendar" className="font-serif text-3xl text-ink">
          Collect once, read the tape four times
        </h2>
        <div className="mt-4">
          <CalendarStrip />
        </div>
        <dl className="mt-6 grid gap-4">
          <div className="panel p-4">
            <dt className="font-medium text-ink">Collect window</dt>
            <dd className="mt-1 text-sm text-muted">
              Wednesday 12:00 PM America/New_York through Sunday 5:00 PM America/New_York. The cohort does not
              grow after Sunday. One call per handle per cohort; a handle can appear in later weeks. The first
              forward-looking post covering the week that names a direction on a graded print ({GRADED_PRINT_LIST}) counts.
              An ambiguous direction is excluded. Midweek session updates are excluded. Only a weekend
              post covering the week counts as the graded call. Cohorts already graded before the week of
              December 7 stay as recorded. Weekend means after the Friday 4:00 PM ET close through Sunday
              5:00 PM ET. Posts from Wednesday noon until the Friday close are midweek session updates.{" "}
              {methodologySourceLead(checkedWeekRows())} {OCT19_X_SCOPE}
            </dd>
          </div>
          <div className="panel p-4">
            <dt className="font-medium text-ink">Weekend reference</dt>
            <dd className="mt-1 text-sm text-muted">
              There is no Sunday cash print. The reference is the prior trading-week close (Friday, or Thursday
              when Friday is a market holiday) for SPY, QQQ, DIA, and that day&apos;s VIX close. Equity index futures are shut from Friday 5:00 PM ET until
              Sunday 6:00 PM ET, so Sunday 5:00 PM only ends the book. Yahoo adjclose is stored for audit and is
              not used against the unadjusted open, the Monday noon bar, or the official close.
            </dd>
          </div>
          <div className="panel p-4">
            <dt className="font-medium text-ink">Monday open — 9:30 AM ET</dt>
            <dd className="mt-1 text-sm text-muted">
              Monday open is the move from Friday&apos;s close to the 9:30 AM ET open for SPY, QQQ, and DIA. Older notes
              called this the Monday gap. VIX uses Friday&apos;s close to Monday&apos;s regular-session open.
            </dd>
          </div>
          <div className="panel p-4">
            <dt className="font-medium text-ink [text-wrap:balance]">Monday 12:00 PM ET — weekend-noise grade</dt>
            <dd className="mt-1 text-sm text-muted">
              The primary score. It asks whether the weekend doom, war panic, sell-the-open calls, and melt-up
              calls were still there at noon. The print is the open of the Yahoo Finance 5-minute bar stamped
              12:00 PM America/New_York. VIX uses the same stamp.
            </dd>
          </div>
          <div className="panel p-4">
            <dt className="font-medium text-ink">Wed close and Fri close</dt>
            <dd className="mt-1 text-sm text-muted">
              The same calls, aged against the official regular-session close and VIX at that close. A regular
              session closes at 4:00 PM ET. An early-close day uses the 1:00 PM ET official close. There is no
              4:00 PM bar on those days. The grade waits 45 minutes after the close so Yahoo&apos;s daily bar and
              the VIX print are posted. A daily bar before that buffer is the last trade, not the close.
              Wednesday at noon still opens the next collect window. That new window is a different board.
              Wednesday&apos;s close still belongs to the cohort that closed the previous Sunday. Friday&apos;s
              close is the last score on the book.
            </dd>
          </div>
          <div className="panel p-4">
            <dt className="font-medium text-ink">Verified real calls</dt>
            <dd className="mt-1 text-sm text-muted">
              Demo and paste-intake calls use the same stamps. Monday is the open of the 12:00 PM ET 5-minute
              bar. Wednesday and Friday are the 4:00 PM ET regular-session close. Paste-intake calls skip the
              Monday gap.
            </dd>
          </div>
          <div className="panel p-4">
            <dt className="font-medium text-ink">Missing print</dt>
            <dd className="mt-1 text-sm text-muted">{PRICE_CLOSED_RULE}</dd>
          </div>
          <div className="panel p-4">
            <dt className="font-medium text-ink">Boards show settled grades only</dt>
            <dd className="mt-1 text-sm text-muted">
              The home tape, weekly rankings, leaderboards, and account scorecards list a call only after a
              readout has settled. Monday&apos;s open, Monday noon, the Wednesday close, and the Friday close are those horizons.
              Hit rate, STRONG rate, and WEAK rate use settled grades only. While a readout is still scheduled,
              the calls sit on{" "}
              <Link href="/pending" className="accent-link underline-offset-4 hover:underline">
                Not graded yet
              </Link>
              . That page is not part of the ranking.
            </dd>
          </div>
        </dl>
      </section>

      <section className="mt-10" aria-labelledby="score">
        <h2 id="score" className="font-serif text-3xl text-ink">
          How the percentage is built
        </h2>
        <p className="mt-3 text-ink/80">
          The board shows one GC Scale percent. Parts add to that percent: direction {DIRECTION_MAX}, levels{" "}
          {LEVEL_MAX}, specificity {SPECIFICITY_MAX}, VIX {VIX_MAX}.
        </p>
        <h3 className="mt-6 font-medium text-ink">Direction versus the equity tape</h3>
        <p className="mt-1 text-sm text-muted">
          The tape is the equal-weight percent move of SPY, QQQ, and DIA from Friday&apos;s regular-session
          close to the readout print. Each name counts one third. A bullish call is scored on that tape. A
          bearish call is scored on the inverse. Flat tape is a push. Numbered targets are still checked on the
          call&apos;s own symbol. Selloff calls only score well when the tape is down; melt-up calls only when
          the tape is up.
        </p>
        <ul className="mt-3 grid gap-3 min-[820px]:hidden">
          {DIRECTION_BANDS.map((band) => (
            <li key={band.label} className="panel p-4">
              <p className="text-sm">{band.label}</p>
              <p className="mt-1 font-mono text-sm">{band.points} points</p>
            </li>
          ))}
        </ul>
        <div className="mt-3 hidden min-[820px]:block">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Direction point bands</caption>
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="py-2 font-medium">Move versus the call</th>
                <th scope="col" className="py-2 font-medium">Points</th>
              </tr>
            </thead>
            <tbody>
              {DIRECTION_BANDS.map((band) => (
                <tr key={band.label} className="border-t border-line">
                  <td className="py-2">{band.label}</td>
                  <td className="py-2 font-mono">{band.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 className="mt-6 font-medium text-ink">VIX factor, {VIX_MAX} points</h3>
        <p className="mt-1 text-sm text-muted">
          VIX is always in the score. A panic, crash, or selloff call wants VIX higher. A melt-up or
          complacency call wants VIX lower. A spike hurts a melt-up call. A drop hurts a panic call. The move
          is Friday&apos;s VIX close to the VIX print at the same stamp as the equity readout.
        </p>
        <ul className="mt-3 grid gap-3 min-[820px]:hidden">
          {VIX_BANDS.map((band) => (
            <li key={band.label} className="panel p-4">
              <p className="text-sm">{band.label}</p>
              <p className="mt-1 font-mono text-sm">{band.points} points</p>
            </li>
          ))}
        </ul>
        <div className="mt-3 hidden min-[820px]:block">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">VIX point bands</caption>
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="py-2 font-medium">VIX versus the call</th>
                <th scope="col" className="py-2 font-medium">Points</th>
              </tr>
            </thead>
            <tbody>
              {VIX_BANDS.map((band) => (
                <tr key={band.label} className="border-t border-line">
                  <td className="py-2">{band.label}</td>
                  <td className="py-2 font-mono">{band.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 className="mt-6 font-medium text-ink">Levels</h3>
        <p className="mt-1 text-sm text-muted">
          A reached target scores {LEVEL_MAX}. A near miss scores less. Support and resistance score when they
          hold. If a stated invalidation is busted, level points cap at 2. A post with no level keeps a floor
          of 4.
        </p>
        <h3 className="mt-6 font-medium text-ink">Specificity</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          <li>Named ticker: 5</li>
          <li>Named target: 4</li>
          <li>Named invalidation: 3</li>
          <li>Named support or resistance: 3</li>
        </ul>
        <p className="mt-2 text-sm text-muted">
          A mood with no ticker cannot clear {STRONG_LINE}, even when the tape agrees.
        </p>
      </section>

      <section className="mt-10" aria-labelledby="marks">
        <h2 id="marks" className="font-serif text-3xl text-ink">
          {GC_FACTOR}
        </h2>
        <p className="mt-3 text-ink/80">
          {GC_FACTOR}: STRONG 70+, PROVISIONAL 40–69, WEAK under 40, EXIT LIQUIDITY at a graded 0. An ungraded
          horizon reads <span className="text-[#9a9aa3]">{UNGRADED_HORIZON}</span>.
        </p>
      </section>

      <section className="mt-10" aria-labelledby="wni">
        <h2 id="wni" className="font-serif text-3xl text-ink">
          Weekend Noise Index
        </h2>
        <p className="mt-3 text-ink/80">
          The index is the share of the cohort tagged panic, crash, or selloff, shown next to the melt-up
          share. The board plots that share against the equal-weight Monday gap and Monday noon equity return
          from Friday&apos;s close, and against the VIX change at those stamps. An engagement-weighted panic
          share is shown beside the count. The index describes the book. It is not a trading signal.
        </p>
      </section>

      <section className="mt-10" aria-labelledby="consensus">
        <h2 id="consensus" className="font-serif text-3xl text-ink">
          Consensus versus the tape
        </h2>
        <p className="mt-3 text-ink/80">
          Bullish and bearish weight uses conviction: high counts 3, medium 2, low 1. A crowd is bullish at 55%
          or more of that weight, bearish at 45% or less, and split in between. The realized tape uses the
          equal-weight SPY, QQQ, and DIA move: up at least 0.08% is bullish, down at least 0.08% is bearish,
          and the middle is flat. Agreement is a description, not a recommendation.
        </p>
      </section>

      {featured && examples.length > 0 ? (
        <section className="mt-10" aria-labelledby="example">
          <h2 id="example" className="font-serif text-3xl text-ink">
            Worked example: {featured.title}
          </h2>
          <p className="mt-3 text-ink/80">
            {featured.summary} Monday gap and Monday noon are off this board because the cash session did not
            settle. They are on{" "}
            <Link href={`/weeks/${featured.slug}/pending`} className="accent-link underline-offset-4 hover:underline">
              Not graded yet
            </Link>
            , not in the ranking.
          </p>
          <p className="text-ink/80">
            <Link href={`/weeks/${featured.slug}`} className="text-pine underline-offset-4 hover:underline">
              Open the graded cohort
            </Link>
            .
          </p>
          <ul className="mt-4 grid gap-3 min-[820px]:hidden">
            {examples.map((call) => (
              <li key={call.id} className="panel p-4">
                <p className="font-medium">
                  <Link href={`/calls/${call.id}`} className="hover:underline">
                    {call.displayName}
                  </Link>
                </p>
                <p className="text-xs text-muted">
                  {call.sentiment} {call.explicit ? call.primary : "no ticker"}
                </p>
                <ReferenceLine quotes={featured.quotes} primary={call.primary} />
                <div className="mt-3 grid gap-2">
                  {exampleKinds.map((kind) => {
                    const grade = call.grades[kind];
                    return (
                      <div key={kind}>
                        <p className="text-xs text-[#9a9aa3]">{READOUT_META[kind].short}</p>
                        {grade ? (
                          <ReadoutBubble
                            kind={kind}
                            quotes={featured.quotes}
                            primary={call.primary}
                            direction={call.direction}
                          />
                        ) : null}
                        <p className="font-mono text-sm">{grade ? `${formatScore(grade.score)}%` : "Not graded yet"}</p>
                        {grade ? (
                          <p className="text-xs text-muted">{GC_GRADE_LABEL[gcGrade(grade)]}</p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
          <div className="settled-grades mt-4 hidden min-[820px]:block">
            <table className="settled-table w-full table-fixed text-left text-sm">
              <caption className="sr-only">Settled grades in the worked example</caption>
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="py-2 font-medium">Call</th>
                  {exampleKinds.map((kind) => (
                    <th key={kind} scope="col" className="py-2 font-medium normal-case tracking-normal">
                      {READOUT_META[kind].short}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {examples.map((call) => (
                  <tr key={call.id} className="border-t border-line">
                    <th scope="row" className="py-3 pr-3 font-medium">
                      <Link href={`/calls/${call.id}`} className="hover:underline">
                        {call.displayName}
                      </Link>
                      <span className="mt-0.5 block text-xs font-normal text-muted">
                        {call.sentiment} {call.explicit ? call.primary : "no ticker"}
                      </span>
                      <ReferenceLine quotes={featured.quotes} primary={call.primary} />
                    </th>
                    {exampleKinds.map((kind) => {
                      const grade = call.grades[kind];
                      return (
                        <td key={kind} className="py-3 font-mono">
                          {grade ? (
                            <ReadoutBubble
                              kind={kind}
                              quotes={featured.quotes}
                              primary={call.primary}
                              direction={call.direction}
                            />
                          ) : null}
                          {grade ? `${formatScore(grade.score)}%` : "Not graded yet"}
                          {grade ? (
                            <span className="mt-1 block text-xs text-muted">{GC_GRADE_LABEL[gcGrade(grade)]}</span>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="mt-10" aria-labelledby="data">
        <h2 id="data" className="font-serif text-3xl text-ink">
          Where the prints come from
        </h2>
        <p className="mt-3 text-ink/80">
          Prints are recorded {PRICE_SOURCE} chart data. The seed refuses a missing quote and will not invent a
          level to fill a hole.
        </p>
        <p className="mt-3 text-ink/80">
          Weekend reference is the prior trading-week close (Friday, or Thursday when Friday is a market holiday)
          for SPY, QQQ, DIA, and VIX. That close is stored next to Yahoo adjclose for audit. Grades measure against
          the session close, not a dividend-rewritten adjclose. A holiday has no equity daily bar and stays ungraded.
        </p>
        <p className="mt-3 text-ink/80">
          The series is committed in <span className="font-mono text-xs">src/lib/market-history.json</span> and
          was fetched {formatScopeWhen(PRICE_FETCHED_AT)}. VIX is the Yahoo symbol ^VIX. Monday, September 7, 2026 was Labor Day.
          SPY, QQQ, and DIA have no session that day. A Yahoo VIX daily bar exists for that holiday and is not
          used as a Monday open or noon print. Wednesday, September 23 and Friday, September 25 are graded on
          those days&apos; official closes.
          GradedCalls FinTwit does not scrape X and does not draw a price when a print is missing.
        </p>
        <p className="mt-4 text-sm text-muted">
          Scores describe how posts lined up with those recorded prints. They are not investment advice.
          GradedCalls FinTwit is not affiliated with Yahoo Finance.{" "}
          <Link href="/disclaimer" className="text-pine underline-offset-4 hover:underline">
            Read the disclaimer
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
