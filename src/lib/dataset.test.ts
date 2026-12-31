import assert from "node:assert/strict";
import test from "node:test";
import { zonedToUtc } from "./calendar";
import { ACCOUNTS, COHORTS, DEMO_OPEN_COHORT_SLUG, FEATURED_COHORT_SLUG, LATEST_COHORT_SLUG, SYMBOLS, VIRAL_CALLS } from "./demo-data";
import { liveFile } from "./live-book";
import { buildDataset } from "./dataset";
import {
  adjustedClose,
  assertHistoricalPrint,
  noonOpen,
  quotesForCohort,
  sessionClose,
  sessionOpen,
} from "./quotes";
import { STRONG_LINE, WEAK_LINE, CONVICTION_WEIGHT, EQUITY_TAPE, READOUTS, VIX_MAX, equityTapeMove, scoreToBadge } from "./scoring";
import { OCT19_X_SCOPE } from "./search-scope";

const data = buildDataset();

test("locked calendar for the latest readout week", () => {
  const latest = data.cohorts.find((cohort) => cohort.slug === LATEST_COHORT_SLUG);
  assert.ok(latest);
  assert.equal(latest.collectStart.toISOString(), zonedToUtc(2026, 9, 16, 12, 0).toISOString());
  assert.equal(latest.collectEnd.toISOString(), zonedToUtc(2026, 9, 20, 17, 0).toISOString());
  assert.equal(latest.mondayAt.toISOString(), zonedToUtc(2026, 9, 21, 12, 0).toISOString());
  assert.equal(latest.wednesdayAt.toISOString(), zonedToUtc(2026, 9, 23, 16, 0).toISOString());
  assert.equal(latest.fridayAt.toISOString(), zonedToUtc(2026, 9, 25, 16, 0).toISOString());
});

test("finished weeks publish every readout except the Labor Day Monday", () => {
  const historical = data.cohorts.filter(
    (cohort) => cohort.dataset === "demo" && cohort.slug !== DEMO_OPEN_COHORT_SLUG,
  );
  const finishedSpecs = COHORTS.filter((spec) => spec.slug !== DEMO_OPEN_COHORT_SLUG);
  assert.equal(historical.length, finishedSpecs.length);
  for (const cohort of historical) {
    for (const kind of READOUTS) {
      const board = cohort.readouts.find((item) => item.kind === kind);
      const holidayMonday = cohort.slug === FEATURED_COHORT_SLUG && (kind === "monday-gap" || kind === "monday");
      assert.equal(board?.status, holidayMonday ? "scheduled" : "published");
      const grades = cohort.grades.filter((grade) => grade.readout === kind);
      assert.equal(grades.length, holidayMonday ? 0 : cohort.calls.length);
    }
  }
});

test("September 21 publishes Monday, Wednesday, and Friday", () => {
  const latest = data.cohorts.find((cohort) => cohort.slug === LATEST_COHORT_SLUG);
  assert.ok(latest);
  assert.equal(latest.dataset, "live");
  assert.equal(latest.isLatest, false);
  assert.equal(latest.historySlug, LATEST_COHORT_SLUG);
  assert.ok(latest.calls.length > 0);
  assert.ok(latest.calls.every((call) => call.sourceUrl.startsWith("https://")));
  assert.equal(latest.calls.some((call) => call.handle === "doomscroll"), false);
  assert.equal(latest.readouts.find((item) => item.kind === "monday-gap")?.status, "published");
  assert.equal(latest.readouts.find((item) => item.kind === "monday")?.status, "published");
  assert.equal(latest.readouts.find((item) => item.kind === "wednesday")?.status, "published");
  assert.equal(latest.readouts.find((item) => item.kind === "friday")?.status, "published");
  assert.equal(latest.grades.length, latest.calls.length * 4);
  assert.ok(latest.grades.some((grade) => grade.readout === "friday"));
});

test("every demo post sits inside the Wednesday-to-Sunday collect window", () => {
  for (const cohort of data.cohorts) {
    for (const call of cohort.calls) {
      assert.ok(call.postedAt >= cohort.collectStart, `${call.id} is before the collect open`);
      assert.ok(call.postedAt <= cohort.collectEnd, `${call.id} is after Sunday 5:00 PM ET`);
    }
  }
});

test("November 9 and November 16 are graded through Friday", () => {
  const prior = data.cohorts.find((cohort) => cohort.slug === "2026-09-28");
  assert.ok(prior);
  assert.match(prior.summary, /Wednesday, September 23, 2026 at 12:00 PM ET through Sunday, September 27 at 5:00 PM ET/);
  assert.match(prior.summary, /X watchlist not covered this week; Substack only/);
  assert.doesNotMatch(prior.summary, /after the cash close/);
  const october5 = data.cohorts.find((cohort) => cohort.slug === "2026-10-05");
  assert.ok(october5);
  assert.equal(october5.isLatest, false);
  assert.equal(october5.calls.length, 2);
  assert.match(october5.summary, /Wednesday, September 30, 2026 at 12:00 PM ET through Sunday, October 4 at 5:00 PM ET/);
  assert.match(october5.summary, /X watchlist not covered this week; Substack only/);
  assert.equal(october5.grades.length, october5.calls.length * 4);
  const october19 = data.cohorts.find((cohort) => cohort.slug === "2026-10-19");
  assert.ok(october19);
  assert.equal(october19.isLatest, false);
  assert.equal(october19.dataset, "live");
  assert.equal(october19.calls.length, 1);
  assert.match(october19.summary, /Wednesday, October 14, 2026 at 12:00 PM ET through Sunday, October 18 at 5:00 PM ET/);
  assert.ok(october19.summary.includes(OCT19_X_SCOPE));
  assert.equal(october19.readouts.find((item) => item.kind === "wednesday")?.status, "published");
  assert.equal(october19.readouts.find((item) => item.kind === "friday")?.status, "published");
  assert.equal(october19.grades.length, october19.calls.length * 4);
  const november9 = data.cohorts.find((cohort) => cohort.slug === "2026-11-09");
  assert.ok(november9);
  assert.equal(november9.isLatest, false);
  assert.equal(november9.dataset, "live");
  assert.equal(november9.calls.length, 2);
  assert.equal(
    november9.calls.find((call) => call.handle === "AdamMancini4")?.sourceUrl,
    "https://x.com/AdamMancini4/status/2118073249837801477",
  );
  assert.match(november9.summary, /Wednesday, November 4, 2026 at 12:00 PM ET through Sunday, November 8 at 5:00 PM ET/);
  assert.match(november9.summary, /Wednesday, November 11 and Friday, November 13 are those days' official closes/);
  assert.doesNotMatch(november9.summary, /not fully verified/);
  assert.doesNotMatch(november9.summary, /after the cash close/);
  assert.equal(november9.readouts.find((item) => item.kind === "monday-gap")?.status, "published");
  assert.equal(november9.readouts.find((item) => item.kind === "monday")?.status, "published");
  assert.equal(november9.readouts.find((item) => item.kind === "wednesday")?.status, "published");
  assert.equal(november9.readouts.find((item) => item.kind === "friday")?.status, "published");
  assert.equal(november9.grades.length, november9.calls.length * 4);
  const latest = data.cohorts.find((cohort) => cohort.slug === "2026-11-16");
  assert.ok(latest);
  assert.equal(latest.isLatest, false);
  assert.equal(latest.dataset, "live");
  assert.equal(latest.calls.length, 2);
  assert.match(latest.summary, /Wednesday, November 11, 2026 at 12:00 PM ET through Sunday, November 15 at 5:00 PM ET/);
  assert.match(latest.summary, /Monday noon is recorded/);
  assert.match(latest.summary, /Wednesday, November 18 and Friday, November 20 are those days' official closes/);
  assert.doesNotMatch(latest.summary, /Friday, November 20 is not graded yet/);
  assert.equal(
    latest.calls.find((call) => call.handle === "TraderJonesy")?.sourceUrl,
    "https://x.com/TraderJonesy/status/2120935732151763129",
  );
  assert.equal(
    latest.calls.find((call) => call.handle === "AdamMancini4")?.sourceUrl,
    "https://x.com/AdamMancini4/status/2121602835984830822",
  );
  assert.equal(latest.readouts.find((item) => item.kind === "monday-gap")?.status, "published");
  assert.equal(latest.readouts.find((item) => item.kind === "monday")?.status, "published");
  assert.equal(latest.readouts.find((item) => item.kind === "wednesday")?.status, "published");
  assert.equal(latest.readouts.find((item) => item.kind === "friday")?.status, "published");
  assert.equal(latest.grades.length, latest.calls.length * 4);
  const fridayGrades = latest.grades.filter((grade) => grade.readout === "friday");
  assert.equal(fridayGrades.length, latest.calls.length);
  assert.ok(fridayGrades.every((grade) => grade.score < 40 && grade.score > 0));
});

test("November 23 is graded through the early close and November 30 is graded through Friday", () => {
  const november23 = data.cohorts.find((cohort) => cohort.slug === "2026-11-23");
  assert.ok(november23);
  assert.equal(november23.isLatest, false);
  assert.equal(november23.dataset, "live");
  assert.equal(november23.calls.length, 2);
  assert.match(november23.summary, /Wednesday, November 18, 2026 at 12:00 PM ET through Sunday, November 22 at 5:00 PM ET/);
  assert.match(november23.summary, /Friday, November 27 is the 1:00 PM ET early close/);
  assert.equal(
    november23.calls.find((call) => call.handle === "TraderJonesy")?.sourceUrl,
    "https://x.com/TraderJonesy/status/2123442140445340035",
  );
  assert.equal(
    november23.calls.find((call) => call.handle === "AdamMancini4")?.sourceUrl,
    "https://x.com/AdamMancini4/status/2124136426799235525",
  );
  for (const kind of ["monday-gap", "monday", "wednesday", "friday"] as const) {
    assert.equal(november23.readouts.find((item) => item.kind === kind)?.status, "published");
  }
  assert.equal(november23.grades.length, november23.calls.length * 4);
  const jonesy = november23.grades.find((grade) => grade.callId.endsWith("TraderJonesy") && grade.readout === "friday");
  const mancini = november23.grades.find((grade) => grade.callId.endsWith("AdamMancini4") && grade.readout === "friday");
  assert.equal(jonesy?.score, 74);
  assert.equal(mancini?.score, 9);

  const november30 = data.cohorts.find((cohort) => cohort.slug === "2026-11-30");
  assert.ok(november30);
  assert.equal(november30.isLatest, false);
  assert.equal(data.cohorts.find((cohort) => cohort.slug === "2026-12-21")?.isLatest, true);
  assert.equal(november30.calls.length, 2);
  assert.match(november30.summary, /Wednesday, November 25, 2026 at 12:00 PM ET through Sunday, November 29 at 5:00 PM ET/);
  assert.match(november30.summary, /Wednesday, December 2 and Friday, December 4 are those days' official closes/);
  assert.doesNotMatch(november30.summary, /not graded yet/);
  assert.equal(november30.readouts.find((item) => item.kind === "monday-gap")?.status, "published");
  assert.equal(november30.readouts.find((item) => item.kind === "monday")?.status, "published");
  assert.equal(november30.readouts.find((item) => item.kind === "wednesday")?.status, "published");
  assert.equal(november30.readouts.find((item) => item.kind === "friday")?.status, "published");
  assert.equal(
    november30.calls.find((call) => call.handle === "TraderJonesy")?.sourceUrl,
    "https://x.com/TraderJonesy/status/2127126184332865905",
  );
  assert.equal(
    november30.calls.find((call) => call.handle === "CheddarFlow")?.sourceUrl,
    "https://x.com/CheddarFlow/status/2127072982702882988",
  );
  assert.match(november30.summary, /Saturday, November 28 and Sunday, November 29/);
  const noon = november30.grades.filter((grade) => grade.readout === "monday");
  assert.equal(noon.length, 2);
  assert.equal(noon.find((grade) => grade.callId.endsWith("TraderJonesy"))?.score, 52);
  assert.equal(noon.find((grade) => grade.callId.endsWith("CheddarFlow"))?.score, 44);
  const wednesday = november30.grades.filter((grade) => grade.readout === "wednesday");
  const friday = november30.grades.filter((grade) => grade.readout === "friday");
  assert.equal(wednesday.length, 2);
  assert.equal(friday.length, 2);
  assert.equal(wednesday.find((grade) => grade.callId.endsWith("TraderJonesy"))?.score, 82);
  assert.equal(wednesday.find((grade) => grade.callId.endsWith("CheddarFlow"))?.score, 66);
  assert.equal(friday.find((grade) => grade.callId.endsWith("TraderJonesy"))?.score, 45);
  assert.equal(friday.find((grade) => grade.callId.endsWith("CheddarFlow"))?.score, 41);
  assert.equal(november30.grades.length, november30.calls.length * 4);
});

test("watchlist and viral posts share the weekly board", () => {
  const demo = data.cohorts.filter((cohort) => cohort.dataset === "demo");
  assert.ok(demo.length >= 4);
  for (const cohort of demo) {
    assert.ok(cohort.calls.some((call) => call.handle === "doomscroll"));
    const viral = cohort.calls.find((call) => call.handle === "doomsiren");
    assert.ok(viral);
    assert.equal(viral.sentiment, "panic");
    assert.equal(viral.engagement, 84000);
    const account = data.accounts.find((item) => item.handle === "doomsiren");
    assert.equal(account?.bucket, "viral");
  }
});

test("STRONG is 70 or more and WEAK is under 40 on every board", () => {
  for (const cohort of data.cohorts) {
    for (const kind of READOUTS) {
      const grades = cohort.grades.filter((grade) => grade.readout === kind);
      if (grades.length === 0) continue;
      const board = cohort.readouts.find((item) => item.kind === kind);
      if (board?.status === "published") assert.equal(board.strongCutoff, STRONG_LINE);
      for (const grade of grades) {
        assert.equal(grade.isStrong, grade.score >= STRONG_LINE);
        assert.equal(grade.isWeak, grade.score > 0 && grade.score < WEAK_LINE);
        if (grade.score >= WEAK_LINE && grade.score < STRONG_LINE) {
          assert.equal(grade.isStrong, false);
          assert.equal(grade.isWeak, false);
        }
      }
    }
  }
});

test("every published quote is the recorded Yahoo print", () => {
  for (const cohort of data.cohorts) {
    const recorded = quotesForCohort(cohort.historySlug, SYMBOLS);
    assert.equal(cohort.quotes.length, recorded.length);
    for (const quote of cohort.quotes) {
      const expected = recorded.find((item) => item.symbol === quote.symbol);
      assert.ok(expected);
      assert.equal(quote.ref, expected.ref);
      assert.equal(quote.mondayOpen, expected.mondayOpen);
      assert.equal(quote.monday, expected.monday);
      assert.equal(quote.wednesday, expected.wednesday);
      assert.equal(quote.friday, expected.friday);
      assert.notEqual(quote.ref, 552);
      assertHistoricalPrint(quote.symbol, expected.refDate, "close", quote.ref);
      for (const level of cohort.calls
        .filter((call) => call.primary === quote.symbol)
        .flatMap((call) => call.levels)) {
        assert.ok(Math.abs(level.price - quote.ref) / quote.ref <= 0.1);
      }
    }
  }
});

test("weekend reference is the Friday session close, not retrospectively rewritten adjclose", () => {
  for (const symbol of EQUITY_TAPE) {
    // Aug 21 has a dividend gap between Yahoo close and adjclose.
    const close = sessionClose(symbol, "2026-08-21");
    const adj = adjustedClose(symbol, "2026-08-21");
    if (symbol === "SPY" || symbol === "DIA") {
      assert.ok(Math.abs(close - adj) > 0.5, `${symbol} should show a close/adjclose gap on 2026-08-21`);
    }
  }
  const week = data.cohorts.find((cohort) => cohort.slug === "2026-08-24");
  assert.ok(week);
  const spy = week.quotes.find((quote) => quote.symbol === "SPY");
  assert.ok(spy);
  assert.equal(spy.ref, sessionClose("SPY", "2026-08-21"));
  assert.notEqual(spy.ref, adjustedClose("SPY", "2026-08-21"));
  assert.ok(spy.mondayOpen != null);
  const gap = (spy.mondayOpen! - spy.ref) / spy.ref;
  // Against the session close the Aug 24 open is slightly down, not a fake green gap.
  assert.ok(gap < 0, `expected SPY Aug 24 gap from session close to be negative, got ${gap}`);
});

test("Labor Day Monday stays ungraded and does not copy Friday's close", () => {
  const week = data.cohorts.find((cohort) => cohort.slug === FEATURED_COHORT_SLUG);
  assert.ok(week);
  for (const quote of week.quotes) {
    assert.equal(quote.ref, sessionClose(quote.symbol, "2026-09-04"));
    assert.equal(quote.mondayOpen, null);
    assert.equal(quote.monday, null);
    assert.throws(() => sessionOpen(quote.symbol, "2026-09-07"), /Refusing to invent/);
    assert.throws(() => noonOpen(quote.symbol, "2026-09-07"), /Refusing to invent/);
  }
  const mondayGap = week.readouts.find((item) => item.kind === "monday-gap");
  const mondayNoon = week.readouts.find((item) => item.kind === "monday");
  assert.equal(mondayGap?.status, "scheduled");
  assert.equal(mondayNoon?.status, "scheduled");
  assert.match(mondayGap?.narrative ?? "", /Labor Day/);
  assert.match(mondayNoon?.narrative ?? "", /Labor Day/);
});

test("the open week uses real Monday prints and the official Wednesday and Friday closes", () => {
  const latest = data.cohorts.find((cohort) => cohort.slug === LATEST_COHORT_SLUG);
  assert.ok(latest);
  for (const quote of latest.quotes) {
    assert.equal(quote.mondayOpen, sessionOpen(quote.symbol, "2026-09-21"));
    assert.equal(quote.monday, noonOpen(quote.symbol, "2026-09-21"));
    assert.equal(quote.wednesday, sessionClose(quote.symbol, "2026-09-23"));
    assert.notEqual(quote.wednesday, noonOpen(quote.symbol, "2026-09-23"));
    assert.equal(quote.friday, sessionClose(quote.symbol, "2026-09-25"));
  }
  assert.throws(() => noonOpen("SPY", "2026-09-25"), /Refusing to invent/);
  assert.throws(() => sessionOpen("SPY", "2026-09-07"), /Refusing to invent/);
});

test("doomscroll on the September 7 cohort is graded on real SPY prints in the 760s", () => {
  const week = data.cohorts.find((cohort) => cohort.slug === FEATURED_COHORT_SLUG);
  assert.ok(week);
  const spy = week.quotes.find((quote) => quote.symbol === "SPY");
  assert.ok(spy);
  assert.equal(spy.ref, sessionClose("SPY", "2026-09-04"));
  assert.ok(spy.ref > 740 && spy.ref < 800);
  assert.equal(spy.mondayOpen, null);
  assert.equal(spy.monday, null);
  assert.equal(spy.wednesday, sessionClose("SPY", "2026-09-09"));
  assert.equal(spy.friday, sessionClose("SPY", "2026-09-11"));
  assert.notEqual(spy.wednesday, noonOpen("SPY", "2026-09-09"));
  assert.notEqual(spy.friday, noonOpen("SPY", "2026-09-11"));
  for (const price of [spy.wednesday, spy.friday]) {
    assert.ok(price != null && price > 740 && price < 800);
  }
  const call = week.calls.find((item) => item.handle === "doomscroll");
  assert.ok(call);
  assert.equal(call.sentiment, "panic");
  assert.match(call.body, /WWIII|doomed|sell the open/i);
  assert.doesNotMatch(call.body, /\b552\b|\b547\b|\b546\b|\b558\b/);
  for (const level of call.levels) {
    assert.ok(level.price > 740 && level.price < 820);
  }
  const mondayBoard = week.readouts.find((item) => item.kind === "monday");
  assert.match(mondayBoard?.narrative ?? "", /Labor Day/);
  const friday = week.readouts.find((item) => item.kind === "friday");
  assert.match(friday?.narrative ?? "", /Weekend Noise Index/);
  assert.match(friday?.narrative ?? "", /Not a signal/);
});

test("September 23 Wednesday grades use the official close, not the noon bar", () => {
  const latest = data.cohorts.find((cohort) => cohort.slug === LATEST_COHORT_SLUG);
  assert.ok(latest);
  const expected = {
    SPY: 767.8099975585938,
    QQQ: 741.2100219726562,
    DIA: 514.2999877929688,
    VIX: 15.180000305175781,
  };
  for (const [symbol, close] of Object.entries(expected)) {
    const quote = latest.quotes.find((item) => item.symbol === symbol);
    assert.ok(quote);
    assert.equal(quote.wednesday, close);
    assert.equal(sessionClose(symbol, "2026-09-23"), close);
    assert.notEqual(close, noonOpen(symbol, "2026-09-23"));
  }
  const wednesday = latest.readouts.find((item) => item.kind === "wednesday");
  assert.equal(wednesday?.status, "published");
  assert.match(wednesday?.narrative ?? "", /Wednesday close/);
  const friday = latest.readouts.find((item) => item.kind === "friday");
  assert.equal(friday?.status, "published");
  assert.match(friday?.narrative ?? "", /Friday close/);
  assert.equal(latest.quotes.find((item) => item.symbol === "SPY")?.friday, sessionClose("SPY", "2026-09-25"));
});

test("September 21 Monday open and noon are distinct recorded prints", () => {
  const latest = data.cohorts.find((cohort) => cohort.slug === LATEST_COHORT_SLUG);
  assert.ok(latest);
  const spy = latest.quotes.find((quote) => quote.symbol === "SPY");
  assert.ok(spy);
  assert.ok(spy.ref > 740 && spy.ref < 800);
  assert.ok(spy.mondayOpen != null && spy.monday != null);
  assert.notEqual(spy.mondayOpen, spy.monday);
  assert.ok(spy.mondayOpen > 740 && spy.monday > 740);
  const gapBoard = latest.readouts.find((item) => item.kind === "monday-gap");
  assert.equal(gapBoard?.status, "published");
  assert.equal(gapBoard?.benchmarkSymbol, "SPY+QQQ+DIA");
  assert.notEqual(gapBoard?.benchmarkMovePct, 0);
});

test("selloff calls are not STRONG on a 1%+ up Monday", () => {
  const latest = data.cohorts.find((cohort) => cohort.slug === LATEST_COHORT_SLUG);
  assert.ok(latest);
  const bySymbol = Object.fromEntries(latest.quotes.map((quote) => [quote.symbol, quote]));
  for (const kind of ["monday-gap", "monday"] as const) {
    const moves = Object.fromEntries(
      EQUITY_TAPE.map((symbol) => {
        const quote = bySymbol[symbol];
        const now = kind === "monday-gap" ? quote.mondayOpen : quote.monday;
        assert.ok(now != null);
        return [symbol, (now! - quote.ref) / quote.ref];
      }),
    ) as Record<(typeof EQUITY_TAPE)[number], number>;
    const tape = equityTapeMove(moves);
    if (kind === "monday") {
      assert.ok(tape >= 0.01, `expected Sep 21 noon tape >= +1%, got ${(tape * 100).toFixed(2)}%`);
    } else {
      assert.ok(tape > 0, `expected Sep 21 gap tape up, got ${(tape * 100).toFixed(2)}%`);
    }
    const grades = latest.grades.filter((grade) => grade.readout === kind);
    for (const grade of grades) {
      const call = latest.calls.find((item) => item.id === grade.callId);
      assert.ok(call);
      if (call.direction === "bearish") {
        assert.equal(grade.isStrong, false, `${call.handle} bearish call is not STRONG on ${kind}`);
        assert.ok(grade.score < STRONG_LINE, `${call.handle} score ${grade.score} on up ${kind}`);
        assert.ok(grade.directionPoints <= 3, `${call.handle} direction points ${grade.directionPoints}`);
        assert.ok(grade.signedMovePct < 0);
      }
      if (call.direction === "bullish" && tape >= 0.01 && grade.score >= STRONG_LINE) {
        assert.ok(grade.directionPoints >= 34);
      }
    }
  }
});

test("the verified weekend book and the fictional doom book are both graded", () => {
  const live = data.cohorts.filter((cohort) => cohort.dataset === "live");
  const demo = data.cohorts.find((cohort) => cohort.slug === DEMO_OPEN_COHORT_SLUG);
  const liveSpecs = liveFile().cohorts;
  assert.equal(live.length, liveSpecs.length);
  assert.ok(demo);
  assert.equal(demo.dataset, "demo");
  assert.equal(demo.isLatest, false);
  assert.equal(demo.historySlug, LATEST_COHORT_SLUG);
  assert.ok(demo.calls.some((call) => call.handle === "doomscroll"));
  assert.ok(demo.calls.every((call) => call.sourceUrl === ""));
  const openSpec = COHORTS.find((spec) => spec.slug === DEMO_OPEN_COHORT_SLUG);
  assert.ok(openSpec);
  assert.equal(demo.calls.length, openSpec.calls.length + VIRAL_CALLS.length);
  const handles = new Set(data.accounts.map((account) => account.handle));
  const expectedHandles = new Set([
    ...ACCOUNTS.map((account) => account.handle),
    ...liveSpecs.flatMap((cohort) => cohort.calls.map((call) => call.handle)),
  ]);
  assert.equal(handles.size, expectedHandles.size);
  assert.ok(handles.has("smtraderca"));
  assert.ok(handles.has("piggostradingdesk"));
  assert.ok(handles.has("doomscroll"));
  assert.deepEqual(CONVICTION_WEIGHT, { high: 3, medium: 2, low: 1 });
  assert.deepEqual([...EQUITY_TAPE], ["SPY", "QQQ", "DIA"]);
  const monday = live[0].grades.filter((grade) => grade.readout === "monday");
  assert.equal(monday.length, live[0].calls.length);
  for (const grade of monday) {
    const call = live[0].calls.find((item) => item.id === grade.callId);
    assert.equal(call?.direction, "bearish");
    assert.equal(grade.isStrong, false);
    assert.ok(grade.score < STRONG_LINE);
    assert.ok(grade.vixPoints >= 0 && grade.vixPoints <= VIX_MAX);
    assert.match(grade.note, /SPY, QQQ, and DIA/);
    assert.match(grade.note, /VIX/);
  }
  const spy = live[0].quotes.find((quote) => quote.symbol === "SPY");
  assert.ok(spy);
  assert.ok(spy.ref > 740);
  assert.equal(spy.ref, demo.quotes.find((quote) => quote.symbol === "SPY")?.ref);
});

test("direction matches the tape on every published readout", () => {
  for (const cohort of data.cohorts) {
    for (const kind of READOUTS) {
      const board = cohort.readouts.find((item) => item.kind === kind);
      if (board?.status !== "published") continue;
      const grades = cohort.grades.filter((grade) => grade.readout === kind);
      assert.ok(grades.length > 0);
      const tape = grades[0].rawMovePct;
      for (const grade of grades) {
        assert.equal(grade.rawMovePct, tape);
        const call = cohort.calls.find((item) => item.id === grade.callId);
        assert.ok(call);
        const expectedSigned = call.direction === "bullish" ? tape : -tape;
        assert.ok(Math.abs(grade.signedMovePct - expectedSigned) < 1e-12);
        if (tape >= 0.01 && call.direction === "bearish") {
          assert.equal(grade.isStrong, false);
          assert.ok(grade.score < STRONG_LINE);
        }
        if (tape <= -0.01 && call.direction === "bullish") {
          assert.equal(grade.isStrong, false);
          assert.ok(grade.score < STRONG_LINE);
        }
      }
    }
  }
});

test("a hand-set price that misses the recorded print is rejected", () => {
  assert.throws(() => assertHistoricalPrint("SPY", "2026-09-18", "close", 552), /Refusing/);
  assert.throws(() => assertHistoricalPrint("SPY", "2026-09-18", "adjClose", 552), /Refusing/);
  assert.throws(() => assertHistoricalPrint("NVDA", "2026-08-24", "noonOpen", 126.4), /Refusing/);
});

test("badge maps stay on 1-10 and VIX stays inside its cap", () => {
  assert.equal(scoreToBadge(0), 1);
  assert.equal(scoreToBadge(89), 9);
  assert.equal(scoreToBadge(90), 10);
  assert.equal(VIX_MAX, 15);
});
