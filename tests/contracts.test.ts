import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeInPeriod, addMonths, contractCode, contractSignal, dateOnly, dayInPeriod, daysBetween, dueInPeriod, hoursToMinutes, hoursUsage, isoDate,
  noticeDeadline, noticeEffective, periodEnd, periodOf, periodStart,
} from "../src/lib/contracts";

const d = dateOnly;
const terms = (o: Partial<Parameters<typeof noticeEffective>[0]> = {}) => ({ startDate: d("2026-01-01"), endDate: d("2027-01-01"), noticeMonths: 1, autoRenew: true, renewalMonths: 12, ...o });

test("contractcode", () => { assert.equal(contractCode(3), "C-0003"); });

test("maanden optellen kapt af op de laatste dag van de maand", () => {
  assert.equal(isoDate(addMonths(d("2026-01-31"), 1)), "2026-02-28");
  assert.equal(isoDate(addMonths(d("2028-01-31"), 1)), "2028-02-29");
  assert.equal(isoDate(addMonths(d("2026-03-15"), -3)), "2025-12-15");
  assert.equal(isoDate(addMonths(d("2026-05-31"), 12)), "2027-05-31");
});

test("dagen en periodes", () => {
  assert.equal(daysBetween(d("2026-12-01"), d("2026-12-31")), 30);
  assert.equal(periodOf(d("2026-12-07")), "2026-12");
  assert.equal(isoDate(periodStart("2026-02")), "2026-02-01");
  assert.equal(isoDate(periodEnd("2026-02")), "2026-02-28");
  assert.equal(isoDate(dayInPeriod("2026-02", 31)), "2026-02-28");
  assert.equal(isoDate(dayInPeriod("2026-03", 0)), "2026-03-01");
});

test("opzegdeadline: einddatum min opzegtermijn; onbepaalde tijd heeft er geen", () => {
  assert.equal(isoDate(noticeDeadline(terms({ noticeMonths: 2 }))!), "2026-11-01");
  assert.equal(noticeDeadline(terms({ endDate: null })), null);
});

test("einde na opzegging", () => {
  // Onbepaalde tijd: opzegdatum + opzegtermijn
  assert.equal(isoDate(noticeEffective(terms({ endDate: null, noticeMonths: 1 }), d("2026-06-10"))), "2026-07-10");
  // Bepaalde tijd zonder verlenging: altijd de einddatum
  assert.equal(isoDate(noticeEffective(terms({ autoRenew: false }), d("2026-12-20"))), "2027-01-01");
  // Met verlenging, op tijd opgezegd: huidige einddatum
  assert.equal(isoDate(noticeEffective(terms(), d("2026-11-15"))), "2027-01-01");
  // Met verlenging, te laat opgezegd: einde van de volgende periode
  assert.equal(isoDate(noticeEffective(terms(), d("2026-12-15"))), "2028-01-01");
  // Verlengingsperiode van 6 maanden
  assert.equal(isoDate(noticeEffective(terms({ renewalMonths: 6 }), d("2026-12-15"))), "2027-07-01");
});

test("loopt in periode", () => {
  const t = terms({ startDate: d("2026-03-15"), endDate: d("2026-06-30") });
  assert.equal(activeInPeriod(t, "2026-02"), false);
  assert.equal(activeInPeriod(t, "2026-03"), true);
  assert.equal(activeInPeriod(t, "2026-06"), true);
  assert.equal(activeInPeriod(t, "2026-07"), false);
  assert.equal(activeInPeriod({ ...t, endDate: null, noticeEffectiveAt: d("2026-04-30") }, "2026-05"), false);
});

test("termijnen per frequentie vanaf de startmaand", () => {
  const start = d("2026-02-10");
  assert.equal(dueInPeriod("MONTHLY", start, "2026-01"), false);
  assert.equal(dueInPeriod("MONTHLY", start, "2026-07"), true);
  assert.equal(dueInPeriod("ONCE", start, "2026-02"), true);
  assert.equal(dueInPeriod("ONCE", start, "2026-03"), false);
  assert.deepEqual(["2026-02", "2026-03", "2026-05", "2026-08"].map((p) => dueInPeriod("QUARTERLY", start, p)), [true, false, true, true]);
  assert.deepEqual(["2026-02", "2026-12", "2027-02"].map((p) => dueInPeriod("YEARLY", start, p)), [true, false, true]);
});

test("signalen: opzegdeadline of einddatum binnen de signaleringstermijn", () => {
  const today = d("2026-11-01");
  assert.deepEqual(contractSignal({ ...terms({ noticeMonths: 1 }), status: "ACTIVE" }, today, 60), { kind: "notice", date: d("2026-12-01"), days: 30 });
  assert.equal(contractSignal({ ...terms(), status: "ACTIVE" }, today, 14), null);
  assert.equal(contractSignal({ ...terms({ autoRenew: false }), status: "ACTIVE" }, today, 90)?.kind, "end");
  assert.equal(contractSignal({ ...terms(), status: "DRAFT" }, today, 60), null);
  assert.equal(contractSignal({ ...terms({ endDate: null }), status: "ACTIVE" }, today, 60), null);
});

test("urengebruik en meerwerk", () => {
  assert.equal(hoursToMinutes(7.5), 450);
  assert.equal(hoursToMinutes(null), 0);
  const u = hoursUsage(600, 480, 9500);
  assert.equal(u.overMinutes, 120);
  assert.equal(u.remainingMinutes, 0);
  assert.equal(u.percent, 125);
  assert.equal(u.overCents, 19000);
  assert.equal(hoursUsage(120, 480, null).overCents, null);
  assert.equal(hoursUsage(120, 0, 9500).percent, 0);
});
