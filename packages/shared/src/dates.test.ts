import assert from "node:assert/strict";
import test from "node:test";
import { dayEnd, daysInMonth, madridDay, madridMonth, monthLabel, monthStart, shiftMonth } from "./dates.js";

test("days and months are those of Madrid, not of UTC", () => {
  assert.equal(madridDay(new Date("2026-11-30T23:30:00Z")), "2026-12-01");
  assert.equal(madridDay(new Date("2026-07-14T22:30:00Z")), "2026-07-15");
  assert.equal(madridDay(new Date("2026-07-14T21:30:00Z")), "2026-07-14");
  assert.equal(madridMonth(new Date("2026-12-31T23:00:00Z")), "2027-01");
});

test("a month starts at midnight in Madrid, in winter and in summer time", () => {
  assert.equal(monthStart("2026-10").toISOString(), "2026-09-30T22:00:00.000Z");
  assert.equal(monthStart("2026-10", 1).toISOString(), "2026-10-31T23:00:00.000Z");
  assert.equal(monthStart("2026-03").toISOString(), "2026-02-28T23:00:00.000Z");
  assert.equal(monthStart("2026-03", 1).toISOString(), "2026-03-31T22:00:00.000Z");
  assert.equal(monthStart("2026-12", -11).toISOString(), "2025-12-31T23:00:00.000Z");
  assert.equal(monthLabel("2026-12"), "diciembre de 2026");
});

test("months shift across years and count their days", () => {
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-12", -5), "2026-07");
  assert.equal(daysInMonth("2028-02"), 29);
});

test("a day ends at midnight in Madrid, also when the clocks change", () => {
  assert.equal(dayEnd(new Date("2026-12-31T12:00:00Z")).toISOString(), "2026-12-31T23:00:00.000Z");
  assert.equal(dayEnd(new Date("2026-07-14T22:30:00Z")).toISOString(), "2026-07-15T22:00:00.000Z");
  assert.equal(dayEnd(new Date("2026-03-28T12:00:00Z")).toISOString(), "2026-03-28T23:00:00.000Z");
  assert.equal(dayEnd(new Date("2026-03-29T12:00:00Z")).toISOString(), "2026-03-29T22:00:00.000Z");
});
