import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { buildCohortWindow, parseCalendarDay } from "./calendar";
import {
  checkedWeekRows,
  emptyLiveWeeks,
  closedPendingFromSlugs,
  emptyWeeksFromSlugs,
  futureWeekFromSlugs,
  resolveWeekSlug,
  newestRealWeekSlug,
  parseCheckedWeekRows,
  parseCheckedWeeks,
  resolveLiveWeek,
} from "./empty-weeks";
import { formatScopeWhen } from "./format";
import { GRADED_PRINT_LIST, OCT19_X_SCOPE, X_SEARCH_START, emptyWeekHeading, emptyWeekSearchLine, methodologySourceLead, cohortDisplayStart, emptyWeekDisplayStart, weekendEmptyWeekStatus } from "./search-scope";

test("empty weeks come from the collect calendar and skip weeks that have calls", () => {
  const now = new Date("2026-10-20T16:00:00Z");
  const gaps = emptyWeeksFromSlugs(["2026-09-21", "2026-10-19"], [], now).map((week) => week.slug);
  assert.deepEqual(gaps, ["2026-09-28", "2026-10-05", "2026-10-12"]);

  const filled = emptyWeeksFromSlugs(
    ["2026-09-21", "2026-09-28", "2026-10-05", "2026-10-12", "2026-10-19"],
    [],
    now,
  );
  assert.deepEqual(filled, []);
});

test("a checked empty week counts for freshness and stays off the list once it has calls", () => {
  const text = "week,note\n2026-10-26,No qualifying calls\n";
  assert.deepEqual(parseCheckedWeeks(text), ["2026-10-26"]);
  const covered = "week,note,coverage\n2026-10-26,No qualifying calls,substack\n2026-11-02,Searched both,substack+x\n";
  assert.deepEqual(parseCheckedWeekRows(covered), [
    { slug: "2026-10-26", note: "No qualifying calls", coverage: "substack" },
    { slug: "2026-11-02", note: "Searched both", coverage: "substack+x" },
  ]);
  assert.equal(newestRealWeekSlug(["2026-10-19"], ["2026-10-26"]), "2026-10-26");
  assert.equal(newestRealWeekSlug(["2026-10-19"], []), "2026-10-19");

  const open = emptyWeeksFromSlugs(["2026-10-19"], ["2026-10-26"], new Date("2026-10-19T20:00:00Z"));
  assert.deepEqual(open, []);

  const closed = emptyWeeksFromSlugs(["2026-10-19"], ["2026-10-26"], new Date("2026-11-03T16:00:00Z"));
  assert.deepEqual(
    closed.map((week) => week.slug),
    ["2026-10-26"],
  );
  const laterCall = emptyWeeksFromSlugs(["2026-10-19", "2026-10-26"], ["2026-10-26"], new Date("2026-11-03T16:00:00Z"));
  assert.deepEqual(laterCall, []);
});

test("the next Monday is a future week only while its collect window is open", () => {
  const open = futureWeekFromSlugs(["2026-10-19"], [], new Date("2026-10-19T20:00:00Z"));
  assert.equal(open?.slug, "2026-10-26");
  const rolled = futureWeekFromSlugs(["2026-10-19"], [], new Date("2026-10-26T16:00:00Z"));
  assert.equal(rolled?.slug, "2026-11-02");
  assert.equal(resolveWeekSlug("2026-11-02", ["2026-10-19"], [], new Date("2026-11-01T21:59:00Z")).status, 200);
});

test("a closed week with no calls and no checked-empty row is not graded yet", () => {
  assert.deepEqual(closedPendingFromSlugs(["2026-10-19"], [], new Date("2026-10-19T20:00:00Z")), []);
  assert.deepEqual(
    closedPendingFromSlugs(["2026-10-19"], [], new Date("2026-10-26T16:00:00Z")).map((week) => week.slug),
    ["2026-10-26"],
  );
  assert.deepEqual(
    closedPendingFromSlugs(["2026-10-19"], [], new Date("2026-11-03T16:00:00Z")).map((week) => week.slug),
    ["2026-10-26", "2026-11-02"],
  );
  assert.deepEqual(
    closedPendingFromSlugs(["2026-10-19"], ["2026-10-26"], new Date("2026-11-03T16:00:00Z")).map((week) => week.slug),
    ["2026-11-02"],
  );
});

test("an empty week names recorded coverage and does not assume X for a later week", () => {
  const beforeWindow = buildCohortWindow(parseCalendarDay("2026-10-12"));
  const recorded = checkedWeekRows();
  const oct12 = recorded.find((row) => row.slug === "2026-10-12");
  assert.equal(oct12?.coverage, "substack");
  const before = emptyWeekSearchLine(beforeWindow, oct12?.coverage ?? "");
  assert.equal(formatScopeWhen(X_SEARCH_START), "Friday, October 16 at 10:22\u00a0AM\u00a0ET");
  assert.equal(formatScopeWhen(beforeWindow.collectEnd), "Sunday, October 11 at 5:00\u00a0PM\u00a0ET");
  assert.match(before, /^Searched Substack from Wednesday, October 7 at 12:00\u00a0PM\u00a0ET through Sunday, October 11 at 5:00\u00a0PM\u00a0ET\./);
  assert.match(before, /X was not searched\./);
  assert.doesNotMatch(before, /X was searched|EDT|EST|Sun, Oct/);
  const assumed = emptyWeekSearchLine(beforeWindow);
  assert.match(assumed, /No search coverage is recorded for this week, so there is nothing to grade\. This is not a 0% grade\./);
  assert.doesNotMatch(assumed, /Searched Substack|X was not searched|No post read|were read/);
  for (const name of ["SPX", "NDX", "ES", "NQ", "the S&P 500", "the Nasdaq 100", "the Dow"]) {
    assert.ok(before.includes(name), name);
  }
  assert.ok(before.includes(GRADED_PRINT_LIST));
  assert.match(before, /This is not a 0% grade\.$/);

  const overlapWindow = buildCohortWindow(parseCalendarDay("2026-10-19"));
  const oct19 = recorded.find((row) => row.slug === "2026-10-19");
  assert.equal(oct19?.coverage, "substack+x-from-2026-10-16T14:22:00.000Z");
  const uncovered = emptyWeekSearchLine(overlapWindow);
  assert.match(uncovered, /No search coverage is recorded for this week/);
  assert.doesNotMatch(uncovered, /X was searched|No post read|were read|EDT|EST/);
  const overlap = emptyWeekSearchLine(overlapWindow, oct19?.coverage ?? "");
  assert.match(
    overlap,
    /X was searched only from Friday, October 16 at 10:22\u00a0AM\u00a0ET through Sunday, October 18 at 5:00\u00a0PM\u00a0ET\./,
  );
  assert.doesNotMatch(overlap, /EDT|EST|Sun, Oct/);
  assert.ok(overlap.includes(GRADED_PRINT_LIST));
  assert.ok(OCT19_X_SCOPE.includes("Friday, October 16 at 10:22 AM ET"));
  assert.ok(OCT19_X_SCOPE.includes("Sunday, October 18 at 5:00 PM ET"));
  assert.doesNotMatch(OCT19_X_SCOPE, /EDT|EST|Sun, Oct/);

  const laterWindow = buildCohortWindow(parseCalendarDay("2026-11-02"));
  const later = emptyWeekSearchLine(laterWindow);
  assert.match(later, /No search coverage is recorded for this week/);
  assert.doesNotMatch(later, /X was searched|No post read|were read/);
  const start = formatScopeWhen(laterWindow.collectStart);
  const end = formatScopeWhen(laterWindow.collectEnd);
  const covered = emptyWeekSearchLine(laterWindow, "substack+x");
  assert.ok(covered.includes(`Searched Substack from ${start} through ${end}. X was searched from ${start} through ${end}.`));
  assert.match(
    covered,
    /No post was one forward call on a single graded print, so there is nothing to grade\. This is not a 0% grade\./,
  );
  assert.doesNotMatch(covered, /No post read named a direction/);
  assert.match(before, /No post read named a direction on /);
  assert.match(overlap, /No post read named a direction on /);
  assert.doesNotMatch(covered, /EDT|EST/);
});

test("the open week steps to the first Monday whose collect window is still open", () => {
  const beforeClose = new Date("2026-11-15T21:57:00.000Z");
  assert.equal(formatScopeWhen(beforeClose), "Sunday, November 15 at 4:57\u00a0PM\u00a0ET");
  // Weeks of November 16, 23, and 30 are loaded cohorts. December 7, 14, and 28 are checked empty weeks. December 21 has a graded call.
  assert.equal(resolveLiveWeek("2026-11-16", beforeClose).status, 404);
  assert.equal(resolveLiveWeek("2026-11-23", beforeClose).status, 404);
  assert.equal(resolveLiveWeek("2026-11-30", beforeClose).status, 404);
  assert.equal(resolveLiveWeek("2026-12-07", beforeClose).status, 404);
  assert.equal(resolveLiveWeek("2026-12-14", beforeClose).status, 404);
  assert.equal(resolveLiveWeek("2026-12-21", beforeClose).status, 404);
  assert.equal(resolveLiveWeek("2026-12-28", beforeClose).status, 404);
  const stillOpen = resolveLiveWeek("2027-01-04", beforeClose);
  assert.equal(stillOpen.status, 200);
  if (stillOpen.status === 200) assert.equal(stillOpen.kind, "future");

  const justClosed = new Date("2026-11-15T22:01:00.000Z");
  assert.equal(formatScopeWhen(justClosed), "Sunday, November 15 at 5:01\u00a0PM\u00a0ET");
  assert.equal(resolveLiveWeek("2026-11-16", justClosed).status, 404);
  assert.equal(resolveLiveWeek("2026-11-23", justClosed).status, 404);
  const rolled = resolveLiveWeek("2027-01-04", justClosed);
  assert.equal(rolled.status, 200);
  if (rolled.status === 200) assert.equal(rolled.kind, "future");
  assert.equal(resolveLiveWeek("2026-11-30", justClosed).status, 404);
  assert.equal(resolveLiveWeek("2026-12-07", justClosed).status, 404);
});

test("at Sunday November 15 5:01 PM ET, the loaded week is not an unloaded closed week", () => {
  const now = new Date("2026-11-15T22:01:00.000Z");
  assert.equal(formatScopeWhen(now), "Sunday, November 15 at 5:01\u00a0PM\u00a0ET");
  assert.equal(resolveLiveWeek("2026-11-16", now).status, 404);
  assert.equal(resolveLiveWeek("2026-11-17", now).status, 404);
  assert.equal(resolveLiveWeek("2026-11-23", now).status, 404);
  assert.equal(resolveLiveWeek("2026-11-30", now).status, 404);
  assert.equal(resolveLiveWeek("not-a-week", now).status, 404);
  assert.equal(resolveLiveWeek("2026-12-07", now).status, 404);
  assert.equal(resolveLiveWeek("2026-12-14", now).status, 404);
  assert.equal(resolveLiveWeek("2026-12-21", now).status, 404);
  assert.equal(resolveLiveWeek("2026-12-28", now).status, 404);
  const nextOpen = resolveLiveWeek("2027-01-04", now);
  assert.equal(nextOpen.status, 200);
  if (nextOpen.status === 200) assert.equal(nextOpen.kind, "future");
});

test("empty-week pages share one search line, and a future week revalidates", () => {
  const root = join(process.cwd(), "src");
  const week = readFileSync(join(root, "app/weeks/[slug]/page.tsx"), "utf8");
  const index = readFileSync(join(root, "app/weeks/page.tsx"), "utf8");
  const methodology = readFileSync(join(root, "app/methodology/page.tsx"), "utf8");
  const sitemap = readFileSync(join(root, "app/sitemap.ts"), "utf8");
  const readme = readFileSync(join(process.cwd(), "README.md"), "utf8");
  const csv = readFileSync(join(process.cwd(), "data/calls/calls.csv"), "utf8");
  const home = readFileSync(join(root, "app/page.tsx"), "utf8");
  const css = readFileSync(join(root, "app/globals.css"), "utf8");
  assert.match(week, /\{emptyWeekHeading\(resolved\.week\.coverage\)\} this week/);
  assert.match(week, /emptyWeekSearchLine\(resolved\.week\.window, resolved\.week\.coverage\)/);
  assert.match(week, /Closed, not graded yet/);
  assert.match(week, /export const dynamicParams = true/);
  assert.doesNotMatch(week, /formatWhen/);
  assert.match(week, /\{OCT19_X_SCOPE\}/);
  assert.match(week, /export const revalidate = 60/);
  assert.match(week, /This week has not closed yet/);
  assert.match(week, /\[text-wrap:balance\]/);
  assert.doesNotMatch(week, /EXIT LIQUIDITY/);
  assert.doesNotMatch(week, /so this week has no grade/);
  assert.match(index, /emptyWeekHeading\(row\.week\.coverage\)/);
  assert.match(index, /emptyWeekSearchLine\(row\.week\.window, row\.week\.coverage\)/);
  assert.match(index, /Closed, not graded yet/);
  assert.doesNotMatch(index, /formatWhen|EDT/);
  assert.match(index, /export const revalidate = 60/);
  assert.match(index, /This week has not closed yet/);
  assert.match(index, /\[text-wrap:balance\]/);
  assert.doesNotMatch(index, /so this week has no grade/);
  assert.match(methodology, /\{methodologySourceLead\(checkedWeekRows\(\)\)\} \{OCT19_X_SCOPE\}/);
  const lead = methodologySourceLead(checkedWeekRows());
  assert.equal(
    lead,
    "The weeks of September 28, October 5, and October 12 are Substack only (X not searched). For the week of October 19, 2026, Substack covers the whole Wednesday noon to Sunday 5:00 PM ET window.",
  );
  assert.equal(lead.split("For the week of October 19").length - 1, 1);
  assert.match(methodology, /\{GRADED_PRINT_LIST\}/);
  assert.match(sitemap, /export const revalidate = 60/);
  assert.doesNotMatch(sitemap, /futureLiveWeek/);
  assert.ok(readme.includes(OCT19_X_SCOPE));
  assert.ok(csv.includes(OCT19_X_SCOPE));
  assert.match(home, /latest collect window that has closed|No qualifying calls in the/);
  assert.match(css, /h1,\s*\n\s*h2,\s*\n\s*h3 \{\s*\n\s*text-wrap: balance;/);
});

test("an empty week's heading names a search result only when coverage is recorded", () => {
  assert.equal(emptyWeekHeading(""), "No search on record");
  assert.equal(emptyWeekHeading("substack"), "No qualifying calls");
  assert.equal(emptyWeekHeading("substack+x-from-2026-10-16T14:22:00.000Z"), "No qualifying calls");
});

test("late December empty weeks show the weekend search and their checkpoint status", () => {
  const now = new Date("2026-12-31T19:41:00.000Z");
  const weeks = emptyLiveWeeks(now);
  const dec7 = weeks.find((week) => week.slug === "2026-12-07");
  assert.ok(dec7);
  assert.equal(dec7.coverage, "substack+x");
  assert.match(emptyWeekSearchLine(dec7.window, dec7.coverage), /Searched Substack from Wednesday, December 2 at 12:00/);
  assert.equal(weekendEmptyWeekStatus(dec7.window, dec7.coverage, now), null);
  assert.equal(emptyWeekDisplayStart(dec7.window, dec7.coverage).getTime(), dec7.window.collectStart.getTime());

  const dec14 = weeks.find((week) => week.slug === "2026-12-14");
  const dec28 = weeks.find((week) => week.slug === "2026-12-28");
  assert.ok(dec14 && dec28);
  assert.equal(weeks.some((week) => week.slug === "2026-12-21"), false);
  assert.equal(emptyWeekDisplayStart(dec14.window, dec14.coverage).toISOString(), "2026-12-11T21:00:00.000Z");
  assert.equal(emptyWeekDisplayStart(dec28.window, dec28.coverage).toISOString(), "2026-12-25T21:00:00.000Z");
  for (const week of [dec14, dec28]) {
    assert.equal(week.coverage, "substack+x-weekend");
    assert.equal(emptyWeekHeading(week.coverage), "No qualifying calls");
    const line = emptyWeekSearchLine(week.window, week.coverage);
    assert.match(line, /^Searched Substack from Friday,/);
    assert.match(line, /X was searched from Friday,/);
    assert.doesNotMatch(line, /Wednesday/);
  }
  assert.equal(
    weekendEmptyWeekStatus(dec14.window, dec14.coverage, now),
    "Week completed. The market printed Mon Dec 14 noon, Wed Dec 16 close, and Fri Dec 18 close.",
  );
  assert.equal(
    weekendEmptyWeekStatus(dec28.window, dec28.coverage, now),
    "In progress. The market printed Mon Dec 28 noon and Wed Dec 30 close. The market is closed on Fri Jan 1 for New Year's Day, so that checkpoint stays ungraded.",
  );
  const dec21 = buildCohortWindow(parseCalendarDay("2026-12-21"));
  assert.equal(cohortDisplayStart(dec21.collectStart, dec21.mondayAt).toISOString(), "2026-12-18T21:00:00.000Z");
  assert.equal(cohortDisplayStart(dec7.window.collectStart, dec7.window.mondayAt).getTime(), dec7.window.collectStart.getTime());
});
