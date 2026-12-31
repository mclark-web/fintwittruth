import type { Metadata } from "next";
import { cohortDisplayStart } from "@/lib/search-scope";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PendingSettleLink } from "@/components/board-state";
import { FinTwitBoard } from "@/components/fintwit-board";
import { CohortWindow, ReadoutCards, TapeMark } from "@/components/market";
import { etYmd } from "@/lib/format";
import {
  LABOR_DAY_UNGRADED_LINE,
  marketHolidayName,
  pendingClosure,
  readoutCallsHeading,
  tapeStatusHeading,
  ungradedHorizonLine,
} from "@/lib/grades";
import { READOUT_META } from "@/lib/labels";
import { pendingReadoutKinds } from "@/lib/board";
import { getCohort, listCohortSlugs } from "@/lib/queries";
import { READOUTS, isReadoutKind, type ReadoutKind } from "@/lib/scoring";
import { pageMeta } from "@/lib/site-urls";

export async function generateStaticParams() {
  const slugs = await listCohortSlugs();
  return slugs.flatMap((slug) => READOUTS.map((readout) => ({ slug, readout })));
}

export const dynamicParams = false;

function asReadout(value: string): ReadoutKind | null {
  return isReadoutKind(value) ? value : null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; readout: string }>;
}): Promise<Metadata> {
  const { slug, readout } = await params;
  const kind = asReadout(readout);
  const cohort = await getCohort(slug);
  if (!cohort || !kind) return { title: "Readout" };
  return {
    title: `${cohort.title} · ${READOUT_META[kind].label}`,
    description: cohort.readouts[kind].narrative,
    ...pageMeta(`/weeks/${slug}/${kind}`),
  };
}

export default async function ReadoutPage({
  params,
}: {
  params: Promise<{ slug: string; readout: string }>;
}) {
  const { slug, readout: readoutParam } = await params;
  const kind = asReadout(readoutParam);
  if (!kind) notFound();
  const cohort = await getCohort(slug);
  if (!cohort) notFound();
  const readout = cohort.readouts[kind];
  const meta = READOUT_META[kind];
  const settled = readout.status === "published";
  const pendingKinds = pendingReadoutKinds(Object.values(cohort.readouts));
  const pendingCount = pendingKinds.length;
  const closure = pendingClosure(pendingKinds, cohort);
  const holidayName = marketHolidayName(etYmd(readout.at));
  const marketClosed = holidayName != null && !settled;
  const boardTitle = `${meta.label} board`;
  const calls = settled
    ? [...cohort.calls]
        .filter((call) => call.grades[kind] != null)
        .sort((a, b) => {
          const left = a.grades[kind]?.score ?? -1;
          const right = b.grades[kind]?.score ?? -1;
          if (right !== left) return right - left;
          return a.handle.localeCompare(b.handle);
        })
    : [];
  const callsHeading = readoutCallsHeading({
    settled,
    count: calls.length,
    label: meta.label,
    holidayName,
  });
  const duplicateHolidayHeading = !settled && holidayName != null && callsHeading.startsWith("Market closed for ");

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="sr-only">{boardTitle}</h1>
      <p className="text-sm text-muted">
        <Link href="/weeks" className="hover:underline">
          Weeks
        </Link>
        <span aria-hidden> / </span>
        <Link href={`/weeks/${cohort.slug}`} className="hover:underline">
          {cohort.title}
        </Link>
      </p>
      <div className="mt-4">
        <CohortWindow
          collectStart={cohort.dataset === "live" ? cohortDisplayStart(cohort.collectStart, cohort.mondayAt) : cohort.collectStart}
          collectEnd={cohort.collectEnd}
          mondayAt={cohort.mondayAt}
        />
      </div>

      <div className="mt-6">
        <ReadoutCards slug={cohort.slug} readouts={cohort.readouts} active={kind} />
      </div>

      <section className="panel mt-6 p-5">
        <h2 className={marketClosed ? "m-0 font-normal text-2xl text-[#9a9aa3]" : "m-0 font-normal text-2xl text-ink"}>
          {readout.status === "published" ? "What the market did" : tapeStatusHeading(holidayName)}
        </h2>
        <p className="mt-2 max-w-3xl text-ink/80">{readout.narrative}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Conviction-weighted consensus</p>
            <div
              className="mt-2 flex h-3 overflow-hidden rounded-full bg-line"
              role="img"
              aria-label={`${Math.round(readout.consensusBullish * 100)} percent bullish and ${Math.round(readout.consensusBearish * 100)} percent bearish`}
            >
              <div className="bg-[#3a342c]" style={{ width: `${readout.consensusBullish * 100}%` }} />
              <div className="bg-[#252a34]" style={{ width: `${readout.consensusBearish * 100}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted">
              {Math.round(readout.consensusBullish * 100)}% bullish · {Math.round(readout.consensusBearish * 100)}% bearish · crowd {readout.consensusDirection}
            </p>
          </div>
          <div className="font-mono text-sm text-ink">
            {readout.status === "published" ? (
              <>
                <TapeMark
                  direction={readout.consensusDirection}
                  move={readout.benchmarkMovePct}
                  label={readout.benchmarkSymbol}
                />{" "}
                from Friday&apos;s close
              </>
            ) : ungradedHorizonLine({
                kind,
                sessionYmd: etYmd(cohort.mondayAt),
                time: meta.time,
              }) === LABOR_DAY_UNGRADED_LINE ? (
              <p className="text-[#9a9aa3]">{LABOR_DAY_UNGRADED_LINE}</p>
            ) : (
              <p className="text-[#9a9aa3]">Prices publish with the grade</p>
            )}
          </div>
        </div>
      </section>

      <section className="mt-8" aria-labelledby={duplicateHolidayHeading ? undefined : "calls-heading"}>
        {duplicateHolidayHeading ? null : (
          <h2 id="calls-heading" className="sr-only">
            {callsHeading}
          </h2>
        )}
        <p className="mb-4 max-w-3xl text-sm text-muted">
          Watchlist and viral posts share this weekly board.
        </p>
        {pendingCount > 0 ? (
          <div className="mb-4">
            <PendingSettleLink href={`/weeks/${cohort.slug}/pending`} waiting={pendingCount} closure={closure} />
          </div>
        ) : null}
        <FinTwitBoard
          kicker={`${meta.role} · ${cohort.dataset === "demo" ? "demo" : "live"}`}
          title={boardTitle}
          titleHeading="p"
          lede={cohort.title}
          quotes={cohort.quotes}
          tapeKind={kind}
          calls={cohort.calls}
          feed={calls}
          readout={kind}
          pendingHref={pendingCount > 0 ? `/weeks/${cohort.slug}/pending` : undefined}
          marketClosed={marketClosed || (closure.closed > 0 && closure.upcoming === 0)}
          mondayAt={cohort.mondayAt}
        />
      </section>
    </div>
  );
}
