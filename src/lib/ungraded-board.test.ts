import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PendingSettleLink } from "../components/board-state";
import { NoiseIndex, ReadoutCards } from "../components/market";
import { zonedToUtc } from "./calendar";
import {
  LABOR_DAY_UNGRADED_LINE,
  closedHorizonNote,
  marketClosedCard,
  pendingClosure,
  pendingHorizonsClause,
  readoutCallsHeading,
  type PendingClosure,
} from "./grades";
import type { ReadoutView } from "./queries";
import type { ReadoutKind } from "./scoring";

const dbReady = existsSync(path.join(process.cwd(), "prisma", "fintwittruth.db"));
const skipWithoutDb = dbReady ? false : "seeded demo database is missing; run npm run build";

const laborDay = {
  mondayAt: zonedToUtc(2026, 9, 7, 12, 0),
  wednesdayAt: zonedToUtc(2026, 9, 9, 16, 0),
  fridayAt: zonedToUtc(2026, 9, 11, 16, 0),
};

function readout(kind: ReadoutKind, status: "published" | "scheduled", at: Date): ReadoutView {
  return {
    kind,
    status,
    consensusBullish: 0.5,
    consensusBearish: 0.5,
    consensusDirection: "split",
    realizedDirection: status === "published" ? "flat" : "pending",
    benchmarkSymbol: "SPY+QQQ+DIA",
    benchmarkMovePct: 0,
    strongCutoff: status === "published" ? 70 : 0,
    narrative: "",
    at,
  };
}

function laborDayReadouts(): Record<ReadoutKind, ReadoutView> {
  return {
    "monday-gap": readout("monday-gap", "scheduled", zonedToUtc(2026, 9, 7, 9, 30)),
    monday: readout("monday", "scheduled", laborDay.mondayAt),
    wednesday: readout("wednesday", "published", laborDay.wednesdayAt),
    friday: readout("friday", "published", laborDay.fridayAt),
  };
}

test("a holiday readout never renders Scheduled or waiting", () => {
  const html = renderToStaticMarkup(
    createElement(ReadoutCards, { slug: "2026-09-07", readouts: laborDayReadouts(), active: "monday" }),
  );
  assert.match(html, /Market closed \(Labor Day\) · Not graded yet/);
  assert.match(html, /text-\[#9a9aa3\][^>]*>Market closed \(Labor Day\) · Not graded yet/);
  assert.doesNotMatch(html, /Scheduled/);
  assert.doesNotMatch(html, /waiting/i);
  assert.equal(marketClosedCard("Labor Day"), "Market closed (Labor Day) · Not graded yet");

  const closure = pendingClosure(["monday-gap", "monday"], laborDay);
  assert.deepEqual(closure, { closed: 2, upcoming: 0, name: "Labor Day" });
  const link = renderToStaticMarkup(
    createElement(PendingSettleLink, { href: "/weeks/2026-09-07/pending", waiting: 2, closure }),
  );
  assert.match(link, /2 horizons are not graded: the market was closed for Labor Day\./);
  assert.doesNotMatch(link, /until the tape prints/);
  assert.doesNotMatch(link, /Scheduled|waiting/i);

  assert.equal(
    readoutCallsHeading({ settled: false, count: 0, label: "Monday noon", holidayName: "Labor Day" }),
    "Market closed for Labor Day · not graded",
  );
  assert.equal(closedHorizonNote(true), "A horizon on this week is not graded: the market was closed.");
  assert.equal(html.includes("waiting"), false);
});

test("Labor Day Weekend Noise Index does not promise a Monday tape", () => {
  const holiday = renderToStaticMarkup(
    createElement(NoiseIndex, {
      calls: [],
      quotes: [],
      mondayAt: zonedToUtc(2026, 9, 7, 12, 0),
    }),
  );
  assert.match(holiday, /text-sm text-\[#9a9aa3\]">Market closed \(Labor Day\) · no Monday prices</);
  assert.doesNotMatch(holiday, /until the session settles/);
  assert.doesNotMatch(holiday, /until the open prints settle/);

  const open = renderToStaticMarkup(
    createElement(NoiseIndex, {
      calls: [],
      quotes: [],
      mondayAt: zonedToUtc(2026, 9, 21, 12, 0),
    }),
  );
  assert.match(open, /prices are not on this board until they are graded/);
  assert.doesNotMatch(open, /Market closed/);
});

test("a future trading day still says Scheduled and until the tape prints", () => {
  const friday = zonedToUtc(2026, 9, 25, 16, 0);
  const dates = {
    mondayAt: zonedToUtc(2026, 9, 21, 12, 0),
    wednesdayAt: zonedToUtc(2026, 9, 23, 16, 0),
    fridayAt: friday,
  };
  const html = renderToStaticMarkup(
    createElement(ReadoutCards, {
      slug: "2026-09-21",
      readouts: {
        "monday-gap": readout("monday-gap", "published", zonedToUtc(2026, 9, 21, 9, 30)),
        monday: readout("monday", "published", dates.mondayAt),
        wednesday: readout("wednesday", "published", dates.wednesdayAt),
        friday: readout("friday", "scheduled", friday),
      },
    }),
  );
  assert.match(html, /Scheduled · same week/);
  assert.doesNotMatch(html, /Market closed/);
  const closure: PendingClosure = pendingClosure(["friday"], dates);
  assert.equal(closure.closed, 0);
  assert.equal(
    pendingHorizonsClause(1, closure),
    "1 horizon is off this board until the prices are in.",
  );
  assert.equal(
    readoutCallsHeading({ settled: false, count: 0, label: "Fri close", holidayName: null }),
    "Fri close waiting",
  );
  assert.equal(closedHorizonNote(false), "A horizon on this week is still off the board.");
});

test("Friday September 25 uses the official close", { skip: skipWithoutDb }, async () => {
  const { default: FridayPage } = await import("../app/weeks/[slug]/[readout]/page");
  const html = renderToStaticMarkup(
    await FridayPage({ params: Promise.resolve({ slug: "2026-09-21", readout: "friday" }) }),
  );
  assert.ok(html.indexOf("<h1") !== -1 && html.indexOf("<h1") < html.indexOf("<h2"));
  assert.match(html, /What the market did/);
  assert.match(html, /771\.35/);
  assert.doesNotMatch(html, /had not reached the 45-minute post-close buffer/);
  assert.doesNotMatch(html, /Waiting on the clock/);
  assert.doesNotMatch(html, /aria-label="GC Scale, not graded yet"/);
  assert.doesNotMatch(html, /aria-label="0% GC Scale, EXIT LIQUIDITY"/);
});

test("live weeks list only the Christmas holiday as ungraded", { skip: skipWithoutDb }, async () => {
  const { default: PendingPage } = await import("../app/pending/page");
  const html = renderToStaticMarkup(await PendingPage());
  assert.doesNotMatch(html, /\/weeks\/2026-11-16\/pending/);
  assert.doesNotMatch(html, /\/weeks\/2026-11-09\/pending/);
  assert.doesNotMatch(html, /\/weeks\/2026-11-23\/pending/);
  assert.doesNotMatch(html, /\/weeks\/2026-11-30\/pending/);
  assert.match(html, /\/weeks\/2026-12-21\/pending/);
  assert.match(html, /Not graded yet · market closed for Christmas Day/);
  assert.doesNotMatch(html, /off the board until/);
  assert.equal((html.match(/href="\/weeks\/[^"]+\/pending"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /2 settled · 2 waiting/);
  assert.doesNotMatch(html, /aria-label="0% GC Scale, EXIT LIQUIDITY"/);
  assert.doesNotMatch(html, /NOT GRADED/);
  assert.doesNotMatch(html, />\s*\d+ not graded\s*</);
});

test("Labor Day Monday board tube stays ungraded and does not promise a print", { skip: skipWithoutDb }, async () => {
  const { default: FridayPage } = await import("../app/weeks/[slug]/[readout]/page");
  const { default: CohortPendingPage } = await import("../app/weeks/[slug]/pending/page");
  const html = renderToStaticMarkup(
    await FridayPage({ params: Promise.resolve({ slug: "2026-09-07", readout: "monday" }) }),
  );
  assert.match(html, /aria-label="GC Scale, not graded yet"/);
  assert.match(html, /Not graded yet · market closed for Labor Day/);
  assert.equal(html.includes(LABOR_DAY_UNGRADED_LINE), true);
  assert.match(html, /Market closed \(Labor Day\) · Not graded yet/);
  assert.match(html, /text-2xl text-\[#9a9aa3\]">Market closed for Labor Day</);
  assert.ok(html.indexOf("<h1") !== -1 && html.indexOf("<h1") < html.indexOf("<h2"));
  assert.doesNotMatch(html, /<h2 class="sr-only">Market closed for Labor Day · not graded<\/h2>/);
  assert.match(html, /Market closed \(Labor Day\) · no Monday prices/);
  assert.doesNotMatch(html, /until the session settles/);
  assert.match(html, /2 horizons are not graded: the market was closed for Labor Day\./);
  assert.match(html, /A horizon on this week is not graded: the market was closed\./);
  assert.doesNotMatch(html, /off the board until 12:00 PM ET/);
  assert.doesNotMatch(html, /Scheduled/);
  assert.doesNotMatch(html, /waiting/i);
  assert.doesNotMatch(html, /aria-label="0% GC Scale, EXIT LIQUIDITY"/);

  const gap = renderToStaticMarkup(
    await FridayPage({ params: Promise.resolve({ slug: "2026-09-07", readout: "monday-gap" }) }),
  );
  assert.ok(gap.indexOf("<h1") !== -1 && gap.indexOf("<h1") < gap.indexOf("<h2"));
  assert.doesNotMatch(gap, /<h2 class="sr-only">Market closed for Labor Day · not graded<\/h2>/);
  const wednesday = renderToStaticMarkup(
    await FridayPage({ params: Promise.resolve({ slug: "2026-09-07", readout: "wednesday" }) }),
  );
  assert.ok(wednesday.indexOf("<h1") !== -1 && wednesday.indexOf("<h1") < wednesday.indexOf("<h2"));
  assert.match(wednesday, /What the market did/);

  const pending = renderToStaticMarkup(
    await CohortPendingPage({ params: Promise.resolve({ slug: "2026-09-07" }) }),
  );
  assert.equal(pending.includes(LABOR_DAY_UNGRADED_LINE), true);
  assert.doesNotMatch(pending, /off the board until (9:30 AM ET|12:00 PM ET)/);
  assert.doesNotMatch(pending, /Scheduled/);
  assert.doesNotMatch(pending, /waiting/i);
});
